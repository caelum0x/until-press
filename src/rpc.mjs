export const env = (name) => globalThis.process?.env?.[name] || undefined;
const RPC = env('PRESS_RPC') || 'https://rpc.xlayer.tech';

export async function rpc(method, params) {
  for (let i = 0; ; i++) {
    try {
      const j = await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000) })).json();
      if (j.error) throw Object.assign(new Error(j.error.message), { said: true });
      return j.result;
    } catch (e) { if (e.said || i >= 2) throw e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); }
  }
}
