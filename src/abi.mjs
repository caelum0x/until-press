// Constructor arguments as Solidity's abi.encode writes them. Every type, structs and nested lists too; a value that does not
// fit is refused by name, never cut. Compared with Foundry's own encoder in test/try.mjs.
import { hexToBytes, concatBytes, utf8Encode } from './bytes.mjs';

const word = (v) => hexToBytes(`0x${(v < 0n ? v + (1n << 256n) : v).toString(16).padStart(64, '0')}`), pad = (b) => { const out = new Uint8Array(Math.ceil(b.length / 32) * 32); out.set(b); return out; };
const list = (t) => /^(.*)\[(\d*)\]$/.exec(t);
const dynamic = (p) => { const l = list(p.type); if (l) return l[2] === '' || dynamic({ ...p, type: l[1] }); return p.type === 'string' || p.type === 'bytes' || (p.type === 'tuple' && p.components.some(dynamic)); };

function one(p, v) {
  const t = p.type, where = `${t} ${p.name || ''}`.trim(), no = (why) => { throw new Error(`${where}: ${JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? String(x) : x))} ${why}`); };
  const l = list(t);
  if (l) {
    if (!Array.isArray(v)) no('is not a list');
    if (l[2] !== '' && v.length !== Number(l[2])) no(`has ${v.length} entries, wanted are ${l[2]}`);
    const body = many(v.map((_, i) => ({ ...p, type: l[1], name: `${p.name || ''}[${i}]` })), v);
    return l[2] === '' ? concatBytes(word(BigInt(v.length)), body) : body;
  }
  if (t === 'tuple') { const vs = Array.isArray(v) ? v : p.components.map((c) => { if (!(c.name in Object(v))) no(`lacks ${c.name}`); return v[c.name]; }); return many(p.components, vs); }
  if (t === 'string') { if (typeof v !== 'string') no('is not text'); const b = utf8Encode(v); return concatBytes(word(BigInt(b.length)), pad(b)); }
  const hex = (n) => { if (!/^0x([0-9a-fA-F]{2})*$/.test(String(v))) no('is not a 0x number'); const b = hexToBytes(v); if (n !== undefined && b.length !== n) no(`has ${b.length} bytes, wanted are ${n}`); return b; };
  if (t === 'bytes') { const b = hex(); return concatBytes(word(BigInt(b.length)), pad(b)); }
  if (t === 'address') return concatBytes(new Uint8Array(12), hex(20));
  if (t === 'bool') { if (![true, false, 'true', 'false'].includes(v)) no('is neither true nor false'); return word(String(v) === 'true' ? 1n : 0n); }
  const fixed = /^bytes(\d+)$/.exec(t); if (fixed) return pad(hex(Number(fixed[1])));
  const num = /^(u?)int(\d*)$/.exec(t); if (!num) no('is of a type that is not known here');
  if (typeof v === 'number' && !Number.isSafeInteger(v)) no('is too large for a plain number, write it as text');
  let n; try { n = BigInt(v); } catch { no('is not a whole number'); }
  const bits = BigInt(num[2] || 256), min = num[1] ? 0n : -(1n << (bits - 1n)), max = num[1] ? (1n << bits) - 1n : (1n << (bits - 1n)) - 1n;
  if (n < min || n > max) no('does not fit');
  return word(n);
}

function many(params, values) {
  if (params.length !== values.length) throw new Error(`${values.length} values for ${params.length} places`);
  const parts = params.map((p, i) => ({ d: dynamic(p), b: one(p, values[i]) })), head = parts.reduce((n, { d, b }) => n + (d ? 32 : b.length), 0);
  let at = head; const heads = [], tails = [];
  for (const { d, b } of parts) { if (d) { heads.push(word(BigInt(at))); tails.push(b); at += b.length; } else heads.push(b); }
  return concatBytes(...heads, ...tails);
}

export const encodeArguments = (inputs, values) => many(inputs, values);
