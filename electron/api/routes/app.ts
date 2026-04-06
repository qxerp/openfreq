import type { IncomingMessage, ServerResponse } from 'http';
import { shell } from 'electron';
import type { HostApiContext } from '../context';
import { parseJsonBody, sendJson } from '../route-utils';
import { runOpenClawDoctor, runOpenClawDoctorFix } from '../../utils/openclaw-doctor';
import { getLanfengFinancialConfig, saveLanfengFinancialConfig, type LanfengFinancialConfigInput } from '../../utils/lanfeng-financial-config';
import { isLanfengGuideChannel, resolveLanfengGuidePath } from '../../utils/lanfeng-guides';

export async function handleAppRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  ctx: HostApiContext,
): Promise<boolean> {
  if (url.pathname === '/api/events' && req.method === 'GET') {
    // CORS headers are already set by the server middleware.
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write(': connected\n\n');
    ctx.eventBus.addSseClient(res);
    // Send a current-state snapshot immediately so renderer subscribers do not
    // miss lifecycle transitions that happened before the SSE connection opened.
    res.write(`event: gateway:status\ndata: ${JSON.stringify(ctx.gatewayManager.getStatus())}\n\n`);
    return true;
  }

  if (url.pathname === '/api/app/openclaw-doctor' && req.method === 'POST') {
    const body = await parseJsonBody<{ mode?: 'diagnose' | 'fix' }>(req);
    const mode = body.mode === 'fix' ? 'fix' : 'diagnose';
    sendJson(res, 200, mode === 'fix' ? await runOpenClawDoctorFix() : await runOpenClawDoctor());
    return true;
  }

  if ((url.pathname === '/api/app/lanfeng-financial-config' || url.pathname === '/api/app/lanfeng-financial-config') && req.method === 'GET') {
    sendJson(res, 200, { success: true, config: await getLanfengFinancialConfig() });
    return true;
  }

  if ((url.pathname === '/api/app/lanfeng-financial-config' || url.pathname === '/api/app/lanfeng-financial-config') && req.method === 'POST') {
    const body = await parseJsonBody<LanfengFinancialConfigInput>(req);
    sendJson(res, 200, { success: true, config: await saveLanfengFinancialConfig(body) });
    return true;
  }

  if ((url.pathname === '/api/app/lanfeng-guide/open' || url.pathname === '/api/app/lanfeng-guide/open') && req.method === 'POST') {
    const body = await parseJsonBody<{ channel?: string }>(req);
    if (!body.channel || !isLanfengGuideChannel(body.channel)) {
      sendJson(res, 400, { success: false, error: 'Invalid Lanfeng guide channel' });
      return true;
    }

    const filePath = resolveLanfengGuidePath(body.channel);
    const error = await shell.openPath(filePath);
    if (error) {
      sendJson(res, 500, { success: false, error });
      return true;
    }

    sendJson(res, 200, { success: true, filePath });
    return true;
  }

  // OPTIONS is handled by the server middleware; no route-level handler needed.

  return false;
}


