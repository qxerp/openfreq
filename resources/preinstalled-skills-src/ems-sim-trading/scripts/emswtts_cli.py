#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
import ssl
import sys
import time
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any, Iterable
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DEFAULT_BASE_URL = "https://m.wind.com.cn/aims.agent"
DEFAULT_TIMEOUT = 30.0
DEFAULT_PORTFOLIO_PREFIX = "OpenClaw-EMS-Sim"
REVOCABLE_ORDER_STATUS = {300201, 300202, 300204, 300205, 300206, 300207, 300209}
PENDING_CANCEL_STATUS = {400201, 400202, 400203, 400204, 322392}
SIDE_CODES = {"buy": "0201", "sell": "0202"}


class CliError(RuntimeError):
    pass


class ApiError(RuntimeError):
    pass


def configure_stdio() -> None:
    for stream_name in ("stdout", "stderr"):
        stream = getattr(sys, stream_name, None)
        if stream is None:
            continue
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except OSError:
                pass


@dataclass
class ClientConfig:
    base_url: str
    session_id: str
    timeout: float
    insecure: bool = False


class EmsWttsClient:
    def __init__(self, config: ClientConfig) -> None:
        self.config = config

    def _request(
        self,
        method: str,
        path: str,
        *,
        query: dict[str, Any] | None = None,
        body: Any | None = None,
    ) -> Any:
        started_at = time.perf_counter()
        url = self.config.base_url.rstrip("/") + path
        if query:
            items: list[tuple[str, str]] = []
            for key, value in query.items():
                if value is None:
                    continue
                if isinstance(value, (list, tuple)):
                    for item in value:
                        items.append((key, str(item)))
                else:
                    items.append((key, str(value)))
            if items:
                url += "?" + urlencode(items)

        headers = {"Accept": "application/json", "wind.sessionid": self.config.session_id}
        payload = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            payload = json.dumps(body, ensure_ascii=False).encode("utf-8")

        request_log = {
            "timestamp": datetime.now().isoformat(timespec="seconds"),
            "method": method,
            "path": path,
            "url": url,
            "query": query,
            "requestHeaders": sanitize_headers_for_log(headers),
            "requestBody": body,
        }
        request = Request(url, data=payload, headers=headers, method=method)
        context = ssl._create_unverified_context() if self.config.insecure else None

        try:
            if context is None:
                with urlopen(request, timeout=self.config.timeout) as response:
                    status_code = response.getcode()
                    raw = response.read()
            else:
                with urlopen(request, timeout=self.config.timeout, context=context) as response:
                    status_code = response.getcode()
                    raw = response.read()
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            write_http_log(
                {
                    **request_log,
                    "ok": False,
                    "durationMs": round((time.perf_counter() - started_at) * 1000, 2),
                    "statusCode": exc.code,
                    "errorType": "HTTPError",
                    "errorMessage": str(exc),
                    "responseText": detail,
                }
            )
            raise ApiError(f"HTTP {exc.code} calling {path}: {detail}") from exc
        except URLError as exc:
            write_http_log(
                {
                    **request_log,
                    "ok": False,
                    "durationMs": round((time.perf_counter() - started_at) * 1000, 2),
                    "errorType": "URLError",
                    "errorMessage": str(exc.reason),
                }
            )
            raise ApiError(f"Network error calling {path}: {exc.reason}") from exc

        response_text = raw.decode("utf-8", errors="replace")
        try:
            data = json.loads(response_text)
        except json.JSONDecodeError as exc:
            write_http_log(
                {
                    **request_log,
                    "ok": False,
                    "durationMs": round((time.perf_counter() - started_at) * 1000, 2),
                    "statusCode": status_code,
                    "errorType": "NonJsonResponse",
                    "errorMessage": str(exc),
                    "responseText": response_text,
                }
            )
            raise ApiError(f"Non-JSON response from {path}") from exc

        error_code = data.get("errorCode")
        if error_code != 0:
            write_http_log(
                {
                    **request_log,
                    "ok": False,
                    "durationMs": round((time.perf_counter() - started_at) * 1000, 2),
                    "statusCode": status_code,
                    "errorType": "EmsApiError",
                    "emsErrorCode": error_code,
                    "emsErrorMessage": data.get("errorMessage"),
                    "responseText": response_text,
                    "responseJson": data,
                }
            )
            raise ApiError(f"EMS error {error_code}: {data.get('errorMessage')}")
        write_http_log(
            {
                **request_log,
                "ok": True,
                "durationMs": round((time.perf_counter() - started_at) * 1000, 2),
                "statusCode": status_code,
                "responseText": response_text,
                "responseJson": data,
            }
        )
        return data.get("data")

    def create_account(self, portfolio_name: str) -> Any:
        return self._request("POST", "/api/emswtts/create-account", body={"PortfolioName": portfolio_name})

    def list_accounts(self) -> Any:
        return self._request("GET", "/api/emswtts/query-wtts-account-group")

    def funds(self, account_id: int) -> Any:
        return self._request("GET", "/api/emswtts/query-acc-funds", query={"AccountID": account_id})

    def holdings(self, account_id: int) -> Any:
        return self._request("GET", "/api/emswtts/query-holding", query={"AccountID": account_id})

    def orders(self, account_id: int, begin_date: str, end_date: str, order_ids: list[int] | None = None) -> Any:
        return self._request(
            "POST",
            "/api/emswtts/query-orders-by-ids",
            query={"AccountID": account_id, "beginDate": begin_date, "endDate": end_date},
            body=order_ids or [],
        )

    def executions(self, account_id: int, begin_date: str, end_date: str) -> Any:
        return self._request(
            "GET",
            "/api/emswtts/query-execute",
            query={"AccountID": account_id, "beginDate": begin_date, "endDate": end_date},
        )

    def order_history(
        self,
        account_ids: list[int],
        begin_date: str | None,
        end_date: str | None,
        asset_cls_codes: list[int] | None,
        keyword: str,
    ) -> Any:
        return self._request(
            "POST",
            "/api/emswtts/query-order-history",
            body={
                "accountIDs": account_ids,
                "beginDate": begin_date,
                "endDate": end_date,
                "assetClsCodes": asset_cls_codes,
                "keyWord": keyword,
            },
        )

    def deal_history(
        self,
        account_ids: list[int],
        begin_date: str | None,
        end_date: str | None,
        asset_cls_codes: list[int] | None,
        keyword: str,
        display_mode: int,
    ) -> Any:
        return self._request(
            "POST",
            "/api/emswtts/query-deal-history",
            body={
                "accountIDs": account_ids,
                "beginDate": begin_date,
                "endDate": end_date,
                "assetClsCodes": asset_cls_codes,
                "keyWord": keyword,
                "displayMode": display_mode,
            },
        )

    def create_orders(self, orders: list[dict[str, Any]]) -> Any:
        return self._request("POST", "/api/emswtts/create-orders", body=orders)

    def cancel_orders(self, order_ids: list[int]) -> Any:
        return self._request("POST", "/api/emswtts/cancel-orders", body=order_ids)


def today_yyyymmdd() -> str:
    return date.today().strftime("%Y%m%d")


def decimal_value(raw: str, field_name: str) -> Decimal:
    try:
        return Decimal(raw)
    except InvalidOperation as exc:
        raise CliError(f"{field_name} must be a decimal number") from exc


def csv_ints(raw: str) -> list[int]:
    values = [part.strip() for part in raw.split(",") if part.strip()]
    if not values:
        raise CliError("Expected a comma-separated integer list")
    try:
        return [int(value) for value in values]
    except ValueError as exc:
        raise CliError(f"Invalid integer list: {raw}") from exc


def price_model_value(raw: str) -> int:
    aliases = {"limit": 100301, "unlimited": 100303, "market": 100304}
    normalized = raw.strip().lower()
    if normalized in aliases:
        return aliases[normalized]
    try:
        return int(raw)
    except ValueError as exc:
        raise CliError(f"Unknown price model: {raw}") from exc


def make_config(args: argparse.Namespace) -> ClientConfig:
    session_id = args.session_id or os.getenv("LANFENG_SESSION_ID") or os.getenv("CLAWX_AIGW_SESSION_ID")
    if not session_id:
        raise CliError("Missing session id. Ensure the app has injected LANFENG_SESSION_ID after login.")
    base_url = args.base_url or DEFAULT_BASE_URL
    return ClientConfig(base_url=base_url.rstrip("/"), session_id=session_id, timeout=args.timeout, insecure=args.insecure)


def skill_state_dir() -> Path:
    state_root = os.getenv("OPENCLAW_STATE_DIR")
    if state_root:
        return Path(state_root) / "skills" / "ems-sim-trading"
    return Path.home() / ".openclaw-lanfeng" / "skills" / "ems-sim-trading"


def account_cache_path() -> Path:
    return skill_state_dir() / "account-cache.json"


def http_log_path() -> Path:
    return skill_state_dir() / "logs" / "emswtts-http.jsonl"


def mask_secret(value: str | None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    if not trimmed:
        return ""
    if len(trimmed) <= 8:
        return "[redacted]"
    return f"{trimmed[:4]}...{trimmed[-4:]}"


def sanitize_headers_for_log(headers: dict[str, Any]) -> dict[str, Any]:
    sanitized: dict[str, Any] = {}
    for key, value in headers.items():
        if key.lower() in {"wind.sessionid", "windsessionid"}:
            sanitized[key] = mask_secret(str(value))
        else:
            sanitized[key] = value
    return sanitized


def write_http_log(entry: dict[str, Any]) -> None:
    path = http_log_path()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("a", encoding="utf-8") as handle:
            json.dump(entry, handle, ensure_ascii=False)
            handle.write("\n")
    except OSError:
        return


def load_account_cache() -> dict[str, Any] | None:
    path = account_cache_path()
    if not path.exists():
        return None
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    if not isinstance(raw, dict):
        return None
    account_id = raw.get("accountId")
    if account_id is None:
        return None
    try:
        raw["accountId"] = int(account_id)
    except (TypeError, ValueError):
        return None
    return raw


def save_account_cache(record: dict[str, Any]) -> None:
    path = account_cache_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "accountId": int(record["accountId"]),
        "accountName": record.get("accountName"),
        "portfolioName": record.get("portfolioName"),
        "assetAccount": record.get("assetAccount"),
        "cachedAt": datetime.now().isoformat(timespec="seconds"),
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def first_row(rows: Any) -> dict[str, Any] | None:
    if isinstance(rows, list) and rows and isinstance(rows[0], dict):
        return rows[0]
    return None


def emit(data: Any) -> None:
    json.dump(data, sys.stdout, ensure_ascii=False, indent=2)
    sys.stdout.write("\n")


def generate_portfolio_name() -> str:
    return f"{DEFAULT_PORTFOLIO_PREFIX}-{datetime.now().strftime('%Y%m%d%H%M%S')}"


def account_record_from_row(row: dict[str, Any], cached: dict[str, Any] | None = None) -> dict[str, Any]:
    return {
        "accountId": int(row["AccountID"]),
        "accountName": row.get("AccountName") or (cached or {}).get("accountName"),
        "portfolioName": (cached or {}).get("portfolioName") or row.get("AccountName"),
        "assetAccount": (cached or {}).get("assetAccount"),
    }


def account_record_from_create_response(data: dict[str, Any]) -> dict[str, Any]:
    return {
        "accountId": int(data["AccountId"]),
        "accountName": data.get("AccountName"),
        "portfolioName": data.get("PortfolioName"),
        "assetAccount": data.get("AssetAccount"),
    }


def pick_default_account(accounts: list[dict[str, Any]], cached: dict[str, Any] | None) -> dict[str, Any]:
    normalized = [row for row in accounts if isinstance(row, dict) and row.get("AccountID") is not None]
    if not normalized:
        raise CliError("WTTS account list returned no usable account rows.")
    if cached:
        cached_id = int(cached["accountId"])
        for row in normalized:
            if int(row["AccountID"]) == cached_id:
                return account_record_from_row(row, cached)
    selected = min(normalized, key=lambda row: int(row["AccountID"]))
    return account_record_from_row(selected, cached)


def refresh_default_account(client: EmsWttsClient) -> dict[str, Any]:
    cached = load_account_cache()
    accounts = client.list_accounts()
    rows = [row for row in accounts if isinstance(row, dict)]
    if rows:
        record = pick_default_account(rows, cached)
        save_account_cache(record)
        return record
    record = account_record_from_create_response(client.create_account(generate_portfolio_name()))
    save_account_cache(record)
    return record


def resolve_default_account(client: EmsWttsClient) -> dict[str, Any]:
    cached = load_account_cache()
    if cached:
        return cached
    return refresh_default_account(client)


def is_account_related_error(exc: ApiError) -> bool:
    message = str(exc).lower()
    markers = (
        "accountid",
        "account id",
        "account",
        "portfolio",
        "账号",
        "账户",
        "无效",
        "不存�?,
    )
    return any(marker in message for marker in markers)


def execute_with_default_account(
    client: EmsWttsClient,
    operation: Any,
) -> tuple[dict[str, Any], Any]:
    account = resolve_default_account(client)
    try:
        return account, operation(int(account["accountId"]))
    except ApiError as exc:
        if not is_account_related_error(exc):
            raise
        refreshed = refresh_default_account(client)
        refreshed_id = int(refreshed["accountId"])
        if refreshed_id == int(account["accountId"]):
            raise
        return refreshed, operation(refreshed_id)


def build_order(args: argparse.Namespace, side: str, account_id: int) -> dict[str, Any]:
    if args.qty is None and args.amount is None:
        raise CliError("Provide --qty or --amount.")
    if args.qty is not None and args.qty <= 0:
        raise CliError("--qty must be positive.")

    price_model = price_model_value(args.price_model)
    if price_model == 100301 and args.price is None:
        raise CliError("Limit orders require --price.")

    order: dict[str, Any] = {
        "AssetCode": args.asset_code.upper(),
        "AssetName": args.asset_name or "",
        "AccountID": account_id,
        "TransactTypeCode": SIDE_CODES[side],
        "PriceModel": price_model,
    }
    if args.price is not None:
        order["OrderPrice"] = float(decimal_value(args.price, "--price"))
    if args.qty is not None:
        order["OrderQty"] = args.qty
    if args.amount is not None:
        order["OrderAmount"] = float(decimal_value(args.amount, "--amount"))
    return order


def precheck_buy(client: EmsWttsClient, order: dict[str, Any]) -> dict[str, Any]:
    estimated: Decimal | None = None
    if "OrderAmount" in order:
        estimated = Decimal(str(order["OrderAmount"]))
    elif "OrderQty" in order and "OrderPrice" in order:
        estimated = Decimal(str(order["OrderQty"])) * Decimal(str(order["OrderPrice"]))

    funds = client.funds(int(order["AccountID"]))
    row = first_row(funds)
    available = Decimal(str(row.get("AvailableFunds", "0"))) if row else Decimal("0")
    if estimated is not None and estimated > available:
        raise CliError(
            f"Estimated buy amount {estimated} exceeds available funds {available}. "
            "Disable precheck only if the user explicitly wants to submit anyway."
        )
    return {"estimatedAmount": float(estimated) if estimated is not None else None, "availableFunds": float(available)}


def precheck_sell(client: EmsWttsClient, order: dict[str, Any]) -> dict[str, Any]:
    holdings = client.holdings(int(order["AccountID"]))
    asset_code = str(order["AssetCode"]).upper()
    matched = [row for row in holdings if isinstance(row, dict) and str(row.get("AssetCode", "")).upper() == asset_code]
    if not matched:
        raise CliError(f"No holding found for {asset_code} in account {order['AccountID']}.")

    available = Decimal(str(matched[0].get("AvailableQty", "0")))
    required = Decimal(str(order.get("OrderQty", "0")))
    if required and required > available:
        raise CliError(f"Sell quantity {required} exceeds available quantity {available} for {asset_code}.")
    return {"assetCode": asset_code, "availableQty": float(available)}


def prepare_trade(client: EmsWttsClient, args: argparse.Namespace, side: str) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any] | None]:
    account = resolve_default_account(client)
    order = build_order(args, side, int(account["accountId"]))
    precheck: dict[str, Any] | None = None
    if not args.precheck:
        return account, order, None
    try:
        precheck = precheck_buy(client, order) if side == "buy" else precheck_sell(client, order)
        return account, order, precheck
    except ApiError as exc:
        if not is_account_related_error(exc):
            raise
        refreshed = refresh_default_account(client)
        if int(refreshed["accountId"]) == int(account["accountId"]):
            raise
        order = build_order(args, side, int(refreshed["accountId"]))
        precheck = precheck_buy(client, order) if side == "buy" else precheck_sell(client, order)
        return refreshed, order, precheck


def handle_funds(client: EmsWttsClient, args: argparse.Namespace) -> None:
    account, funds = execute_with_default_account(client, client.funds)
    emit({"resolvedAccount": account, "funds": funds})


def handle_holdings(client: EmsWttsClient, args: argparse.Namespace) -> None:
    account, holdings = execute_with_default_account(client, client.holdings)
    emit({"resolvedAccount": account, "holdings": holdings})


def handle_orders(client: EmsWttsClient, args: argparse.Namespace) -> None:
    begin_date = args.begin_date or today_yyyymmdd()
    end_date = args.end_date or begin_date
    account, orders = execute_with_default_account(
        client,
        lambda account_id: client.orders(account_id, begin_date, end_date, args.order_id),
    )
    emit({"resolvedAccount": account, "beginDate": begin_date, "endDate": end_date, "orders": orders})


def handle_executions(client: EmsWttsClient, args: argparse.Namespace) -> None:
    begin_date = args.begin_date or today_yyyymmdd()
    end_date = args.end_date or begin_date
    account, executions = execute_with_default_account(
        client,
        lambda account_id: client.executions(account_id, begin_date, end_date),
    )
    emit({"resolvedAccount": account, "beginDate": begin_date, "endDate": end_date, "executions": executions})


def handle_history(client: EmsWttsClient, args: argparse.Namespace) -> None:
    account, result = execute_with_default_account(
        client,
        lambda account_id: {
            "orderHistory": client.order_history([account_id], args.begin_date, args.end_date, args.asset_cls_codes, args.keyword),
            "dealHistory": client.deal_history(
                [account_id],
                args.begin_date,
                args.end_date,
                args.asset_cls_codes,
                args.keyword,
                args.display_mode,
            ),
        },
    )
    emit(
        {
            "resolvedAccount": account,
            "beginDate": args.begin_date,
            "endDate": args.end_date,
            "assetClsCodes": args.asset_cls_codes,
            "keyword": args.keyword,
            "displayMode": args.display_mode,
            **result,
        }
    )


def handle_summary(client: EmsWttsClient, args: argparse.Namespace) -> None:
    day = args.date or today_yyyymmdd()
    account, result = execute_with_default_account(
        client,
        lambda account_id: {
            "funds": client.funds(account_id),
            "holdings": client.holdings(account_id),
            "orders": client.orders(account_id, day, day, []),
        },
    )
    emit({"resolvedAccount": account, "date": day, **result})


def handle_trade(client: EmsWttsClient, args: argparse.Namespace, side: str) -> None:
    account, order, precheck = prepare_trade(client, args, side)

    if args.dry_run:
        emit({"dryRun": True, "resolvedAccount": account, "precheck": precheck, "orders": [order]})
        return

    try:
        submit_result = client.create_orders([order])
    except ApiError as exc:
        if not is_account_related_error(exc):
            raise
        refreshed = refresh_default_account(client)
        if int(refreshed["accountId"]) == int(account["accountId"]):
            raise
        account = refreshed
        order = build_order(args, side, int(account["accountId"]))
        submit_result = client.create_orders([order])

    created_order_ids = [
        int(item["OrderID"])
        for item in submit_result
        if isinstance(item, dict) and item.get("OrderID") is not None
    ]
    queried_orders = None
    if created_order_ids:
        day = today_yyyymmdd()
        queried_orders = client.orders(int(account["accountId"]), day, day, created_order_ids)

    emit({"resolvedAccount": account, "precheck": precheck, "submitResult": submit_result, "queriedOrders": queried_orders})


def filter_cancel_targets(
    orders: Iterable[dict[str, Any]],
    *,
    asset_code: str | None,
    side: str | None,
) -> list[dict[str, Any]]:
    normalized_code = asset_code.upper() if asset_code else None
    side_code = SIDE_CODES.get(side) if side else None
    selected: list[dict[str, Any]] = []
    for row in orders:
        if row.get("OrderStatus") not in REVOCABLE_ORDER_STATUS:
            continue
        if row.get("OrderCancelStat") in PENDING_CANCEL_STATUS:
            continue
        if normalized_code and str(row.get("AssetCode", "")).upper() != normalized_code:
            continue
        if side_code and row.get("TransactTypeCode") != side_code:
            continue
        selected.append(row)
    return selected


def handle_cancel(client: EmsWttsClient, args: argparse.Namespace) -> None:
    account = resolve_default_account(client)
    order_ids = list(args.order_ids)
    selected_orders: list[dict[str, Any]] | None = None

    if args.all_open:
        day = args.date or today_yyyymmdd()
        try:
            all_orders = client.orders(int(account["accountId"]), day, day, [])
        except ApiError as exc:
            if not is_account_related_error(exc):
                raise
            refreshed = refresh_default_account(client)
            if int(refreshed["accountId"]) == int(account["accountId"]):
                raise
            account = refreshed
            all_orders = client.orders(int(account["accountId"]), day, day, [])
        selected_orders = filter_cancel_targets(
            [row for row in all_orders if isinstance(row, dict)],
            asset_code=args.asset_code,
            side=args.side,
        )
        order_ids = [int(row["EMSOrderID"]) for row in selected_orders if row.get("EMSOrderID") is not None]

    if not order_ids:
        raise CliError("No order IDs to cancel. Provide explicit IDs or use --all-open.")

    if args.dry_run:
        emit({"dryRun": True, "resolvedAccount": account, "orderIds": order_ids, "selectedOrders": selected_orders})
        return

    cancel_result = client.cancel_orders(order_ids)
    queried_orders = None
    day = args.date or today_yyyymmdd()
    try:
        queried_orders = client.orders(int(account["accountId"]), day, day, order_ids)
    except ApiError as exc:
        if not is_account_related_error(exc):
            raise
        refreshed = refresh_default_account(client)
        if int(refreshed["accountId"]) != int(account["accountId"]):
            account = refreshed
            queried_orders = client.orders(int(account["accountId"]), day, day, order_ids)

    emit({"resolvedAccount": account, "orderIds": order_ids, "selectedOrders": selected_orders, "cancelResult": cancel_result, "queriedOrders": queried_orders})


def add_common_date_args(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--begin-date", help="Begin date in yyyyMMdd.")
    parser.add_argument("--end-date", help="End date in yyyyMMdd.")


def add_trade_args(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--asset-code", required=True, help="Asset code, for example 159980.SZ.")
    parser.add_argument("--asset-name", help="Optional asset name.")
    parser.add_argument("--qty", type=int, help="Order quantity.")
    parser.add_argument("--amount", help="Order amount.")
    parser.add_argument("--price-model", default="limit", help="Price model code or alias. Default: limit.")
    parser.add_argument("--price", help="Order price. Required for limit orders.")
    parser.add_argument("--dry-run", action="store_true", help="Print the order payload without submitting it.")
    parser.add_argument("--no-precheck", dest="precheck", action="store_false", help="Skip the built-in funds or holdings precheck.")
    parser.set_defaults(precheck=True)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="CLI for EMS WTTS simulation trading.")
    parser.add_argument("--base-url", help=f"EMS WTTS base URL. Default: {DEFAULT_BASE_URL}")
    parser.add_argument("--session-id", help="Override the injected wind.sessionid for debugging.")
    parser.add_argument("--timeout", type=float, default=DEFAULT_TIMEOUT, help="HTTP timeout in seconds.")
    parser.add_argument("--insecure", action="store_true", help="Disable TLS certificate verification for HTTPS.")
    subparsers = parser.add_subparsers(dest="command", required=True)

    funds = subparsers.add_parser("funds", help="Query funds for the current user's default EMS account.")
    funds.set_defaults(func=handle_funds)

    holdings = subparsers.add_parser("holdings", help="Query holdings for the current user's default EMS account.")
    holdings.set_defaults(func=handle_holdings)

    orders = subparsers.add_parser("orders", help="Query same-day orders for the current user's default EMS account.")
    add_common_date_args(orders)
    orders.add_argument("--order-id", type=int, action="append", help="Specific EMS order ID. Repeatable.")
    orders.set_defaults(func=handle_orders)

    executions = subparsers.add_parser("executions", help="Query same-day executions for the current user's default EMS account.")
    add_common_date_args(executions)
    executions.set_defaults(func=handle_executions)

    history = subparsers.add_parser("history", help="Query historical orders and deals for the current user's default EMS account.")
    add_common_date_args(history)
    history.add_argument("--asset-cls-codes", type=csv_ints, help="Comma-separated asset class codes.")
    history.add_argument("--keyword", default="", help="Keyword filter.")
    history.add_argument("--display-mode", type=int, default=4, help="Deal history display mode. Default: 4.")
    history.set_defaults(func=handle_history)

    summary = subparsers.add_parser("summary", help="Query funds, holdings, and same-day orders for the current user's default EMS account.")
    summary.add_argument("--date", help="Date in yyyyMMdd. Default: today.")
    summary.set_defaults(func=handle_summary)

    buy = subparsers.add_parser("buy", help="Create a buy order on the current user's default EMS account.")
    add_trade_args(buy)
    buy.set_defaults(func=lambda client, args: handle_trade(client, args, "buy"))

    sell = subparsers.add_parser("sell", help="Create a sell order on the current user's default EMS account.")
    add_trade_args(sell)
    sell.set_defaults(func=lambda client, args: handle_trade(client, args, "sell"))

    cancel = subparsers.add_parser("cancel", help="Cancel explicit IDs or auto-select open orders on the current user's default EMS account.")
    cancel.add_argument("order_ids", nargs="*", type=int, help="Explicit EMS order IDs to cancel.")
    cancel.add_argument("--all-open", action="store_true", help="Auto-select revocable same-day orders.")
    cancel.add_argument("--date", help="Date in yyyyMMdd for --all-open. Default: today.")
    cancel.add_argument("--asset-code", help="Optional asset code filter for --all-open.")
    cancel.add_argument("--side", choices=sorted(SIDE_CODES), help="Optional side filter for --all-open.")
    cancel.add_argument("--dry-run", action="store_true", help="Print selected order IDs without cancelling.")
    cancel.set_defaults(func=handle_cancel)

    return parser


def main() -> int:
    configure_stdio()
    parser = build_parser()
    args = parser.parse_args()
    try:
        client = EmsWttsClient(make_config(args))
        args.func(client, args)
        return 0
    except (CliError, ApiError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        print(f"HTTP log: {http_log_path()}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())

