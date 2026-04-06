---
name: 模拟交易
description: Operate Wind EMS WTTS simulation trading through REST APIs. Use when Codex needs to create or select a mock trading account, query funds, holdings, orders, or deals, place buy or sell orders, or cancel EMS WTTS orders with a `wind.sessionid`.
---

# 模拟交易

## Overview
Use this skill to run EMS WTTS mock trading from Codex with the bundled CLI.
Prefer the script for all network calls. Read references only when a field, status code, or integration detail is unclear.

## Quick Start
1. Ensure the app has already injected `LANFENG_SESSION_ID` after login.
2. The CLI targets the WTTS Shanghai main site by default: `https://m.wind.com.cn/aims.agent`.
3. The CLI automatically resolves and caches the current logged-in user's default EMS account in `OPENCLAW_STATE_DIR`.
4. Run the CLI from the skill directory with `py -3 scripts/emswtts_cli.py ...`.

Examples:

```powershell
py -3 scripts/emswtts_cli.py summary
py -3 scripts/emswtts_cli.py funds
py -3 scripts/emswtts_cli.py buy --asset-code 159980.SZ --qty 1000 --price-model limit --price 2.124
py -3 scripts/emswtts_cli.py cancel --all-open
```

## Workflow
### 1. Resolve the account
- The CLI does not accept a user-supplied `AccountID`.
- It first loads the current logged-in user's cached EMS account.
- If no cached account exists, it queries `query-wtts-account-group`.
- If no EMS account exists for the current user, it creates one automatically and caches the returned `AccountId`.
- When the logged-in app user changes, the CLI reads the other user's `OPENCLAW_STATE_DIR`, so the cached EMS account naturally changes with that login scope.

### 2. Query before acting
- Use `summary` for the normal pre-trade snapshot.
- Use `funds`, `holdings`, `orders`, `executions`, or `history` for narrower requests.
- Treat `query-execute` and `query-orders-by-ids` as same-day queries unless the user asks for history.

### 3. Place orders
- Use `buy` for `TransactTypeCode=0201`.
- Use `sell` for `TransactTypeCode=0202`.
- Prefer `--price-model limit --price <value>` unless the user explicitly wants market-style behavior.
- Pass either `--qty` or `--amount`. The CLI accepts both, but quantity is the default path.
- Keep the CLI precheck enabled unless the user explicitly wants to bypass it.

### 4. Cancel orders
- Use `cancel <order-id> ...` when the target IDs are known.
- Use `cancel --all-open` to auto-select revocable same-day orders from the current logged-in user's default EMS account.
- When using `--all-open`, summarize the target orders before cancellation and use `--dry-run` first if the intent is not explicit.

## Operating Rules
- Do not place or cancel orders without explicit approval in the current turn.
- Use the WTTS Shanghai main site by default: `https://m.wind.com.cn/aims.agent`.
- After any write operation, query the resulting order state and report `OrderID`, `OrderStatus`, `Errcode`, `Errtext`, and `TransactQty`.
- Treat `Errcode=-1` with `OrderStatus=300203` as EMS risk rejection.
- Treat `Errcode=1` with `OrderStatus=300208` as exchange rejection.
- For ETF orders, remember the documented quantity constraint: `100` to `1,000,000`, in multiples of `100`.
- Handle nullable quote fields in holdings outside market hours.
- Do not ask the user to supply or switch `AccountID`; account resolution is automatic and user-scoped.
- When the CLI auto-creates an account, it relies on the WTTS service default initial cash documented by the API, which is `10,000,000`.
- When summarizing holdings or orders, use `AssetCode` and `AssetName` exactly as returned by the CLI output. Do not infer, normalize, truncate leading zeros, or substitute another security name.

## Read When Needed
- `references/ems-wtts-rest.md`
  Main execution API summary, status codes, and order constraints.
- `references/a2a-history-notes.md`
  Historical Agent UI payloads if the user wants to wire this skill into A2A-style frontends.
- `references/pms-and-etf-context.md`
  PMS query context and ETF ranking notes. Use only for analytics or portfolio context, not for order execution.

