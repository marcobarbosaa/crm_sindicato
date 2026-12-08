import { smartOwner } from './smart-send-auth';
import { SmartSendError } from './smart-send-policy';
import { loginEnabled } from './session';

// The CRM routes outside Envios Inteligentes read and write this single workspace.
const WORKSPACE_OWNER = 'local-preview-user';
// Machine callers; each route checks its own Bearer secret.
const SECRET_ROUTES = ['/api/attachments/cleanup', '/api/email-campaigns/runner'];

// Vinext decodes and normalizes the path before matching. Instead of copying
// those rules, protect any path with an "api" segment after decoding: no public
// page or asset has one, so a false positive costs nothing.
function decodePath(pathname: string) {
  return pathname.split('/').map(segment => {
    try { return decodeURIComponent(segment); } catch { return segment; }
  }).join('/');
}
function isApi(pathname: string) {
  const decoded = decodePath(pathname);
  return /(^|[/\\])api($|[/\\.])/i.test(decoded);
}

export async function guardApi(request: Request): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  if (!isApi(pathname)) return null;
  if (request.method === 'POST' && SECRET_ROUTES.includes(pathname)) return null;
  // This route authenticates itself and resolves its own owner.
  if (!pathname.includes('%') && (pathname === '/api/smart-sends' || pathname.startsWith('/api/smart-sends/'))) return null;
  try {
    if (await smartOwner(request) !== WORKSPACE_OWNER) throw new SmartSendError('Usuário sem acesso ao CRM.', 403);
    return null;
  } catch (error) {
    if (!(error instanceof SmartSendError)) throw error;
    return Response.json({ error: error.message }, { status: error.status, headers: { 'cache-control': 'no-store' } });
  }
}

// Sends visitors without a session to the login screen. The page holds no data;
// the API guard above is what protects it.
export async function guardPage(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (!loginEnabled() || !/^[/\\]+workspace($|[/\\.])/i.test(decodePath(url.pathname))) return null;
  try {
    if (await smartOwner(new Request(url, { headers: request.headers })) === WORKSPACE_OWNER) return null;
  } catch (error) {
    if (!(error instanceof SmartSendError)) throw error;
  }
  return Response.redirect(url.origin + '/login', 302);
}
