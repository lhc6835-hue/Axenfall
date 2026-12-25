// Entry: routes WebSocket upgrades to the matchmaker or to a room, and hands out room codes.
//   GET  /ws/match?world=1                  quick match: answers with a room code once two to four are gathered
//   GET  /ws/room/CODE?v=..&token=..&load=..&n=..     sit in (or return to) a room
//   GET  /ws/lobby                          who is online, friends' whereabouts, invitations
//   GET  /time                               this clock, for what opens at a set hour
//   POST /room                               a fresh room code
export { Room } from './room';
export { Matchmaker } from './matchmaker';
export { Lobby } from './lobby';

export interface Env {
  ROOMS: DurableObjectNamespace;
  MATCH: DurableObjectNamespace;
  LOBBY: DurableObjectNamespace;
  /** the account API (worker/) */
  API: Fetcher;
  /** rehearsal only (wrangler dev --var): ms added to this clock */
  CLOCK_SKEW?: string;
}

import { newCode, validCode } from '../../src/net/coop/room';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const colo = String((req as Request & { cf?: { colo?: string } }).cf?.colo ?? 'LOCAL');
    if (url.pathname === '/room' && req.method === 'POST') {
      return new Response(JSON.stringify({ code: newCode() }), { headers: { 'content-type': 'application/json', ...cors } });
    }
    if (url.pathname === '/time') {
      return new Response(JSON.stringify({ t: Date.now() + (Number(env.CLOCK_SKEW) || 0) }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors } });
    }
    // the account API on this address too, so that one port is enough when developing
    if (url.pathname.startsWith('/api/')) return env.API.fetch(req);
    const upgrade = req.headers.get('Upgrade') === 'websocket';
    if (url.pathname === '/ws/match' && upgrade) {
      const stub = env.MATCH.get(env.MATCH.idFromName('main'));
      return stub.fetch(withColo(req, colo));
    }
    if (url.pathname === '/ws/lobby' && upgrade) return env.LOBBY.get(env.LOBBY.idFromName('main')).fetch(req);
    const m = url.pathname.match(/^\/ws\/room\/([A-Za-z0-9]+)$/);
    if (m && upgrade) {
      const code = m[1].toUpperCase();
      if (!validCode(code)) return new Response('bad room code', { status: 400 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(withColo(req, colo, code));
    }
    return new Response('PARRY CUBE co-op server', { headers: { 'content-type': 'text/plain; charset=utf-8', ...cors } });
  },
};

function withColo(req: Request, colo: string, code = '') {
  const h = new Headers(req.headers);
  h.set('x-colo', colo);
  if (code) h.set('x-room', code);
  return new Request(req.url, { headers: h, method: req.method });
}
