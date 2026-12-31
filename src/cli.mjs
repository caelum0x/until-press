#!/usr/bin/env node
import { look, send, prove, walletState, clean } from './press.mjs';
const [what, ...rest] = process.argv.slice(2), flag = (n) => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; }, plain = rest.filter((x, i) => !x.startsWith('--') && !(rest[i - 1] ?? '').startsWith('--'));
const HELP = `until-press: puts a contract on X Layer, for free, and proves it.

  until-press look  out/Thing.sol/Thing.json [--args '["0x...", 5]'] [--salt word]   says the address, the size and the traps. Changes nothing.
  until-press send  out/Thing.sol/Thing.json --yes CODE [--args ...] [--salt ...]    sends once and compares every byte. CODE comes from look.
  until-press prove out/Thing.sol/Thing.json 0xADDRESS                               for anybody, later
  until-press wallet                                                                 is your OKX wallet signed in?
  until-press mcp                                                                    the same for Claude and Codex
`;
const args = () => { const a = flag('args'); if (a === undefined) return []; const v = JSON.parse(a); if (!Array.isArray(v)) throw new Error('--args wants a list, for example \'["0x...", 5]\''); return v; };
const show = (r) => { for (const [k, v] of Object.entries(r)) if (v !== null && v !== undefined && !(Array.isArray(v) && !v.length)) console.log(`${k.replace(/_/g, ' ').padEnd(14)} ${Array.isArray(v) ? v.join(`\n${' '.repeat(15)}`) : v}`); };
try {
  if (what === 'mcp') await import('./mcp.mjs');
  else if (what === 'look') show(clean(await look({ artifact: plain[0], args: args(), salt: flag('salt') })));
  else if (what === 'send') { const r = await send({ artifact: plain[0], args: args(), salt: flag('salt'), yes: flag('yes') }); show(r); process.exitCode = r.sent || r.same_code ? 0 : 1; }
  else if (what === 'prove') { const r = await prove({ artifact: plain[0], address: plain[1] }); show(r); process.exitCode = r.same_code ? 0 : 1; }
  else if (what === 'wallet') show(await walletState());
  else console.log(HELP);
} catch (e) { console.error(e.message); process.exitCode = 1; }
