// The certificate as a picture. Its engraving is worked out from the contract's address: another address, other lines.
import { keccak_256 } from '@noble/hashes/sha3.js';

const TAU = Math.PI * 2, esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// through a hash, so that one other digit is a whole other drawing
const bytes = (a) => [...keccak_256(Uint8Array.from(a.replace(/^0x/, '').match(/../g), (x) => parseInt(x, 16)))];

/** One line of a rosette as an engraving machine turns it. Many of them, each a little further on, weave the pattern. */
function turned(b, cx, cy, size, k, of, ring = 0, n = 540) {
  const at = (i) => b[(i + ring * 6) % b.length], p = 6 + (at(0) % 9), q = p * (2 + (at(1) % 2)), w1 = 0.09 + (at(2) / 255) * 0.07, w2 = 0.03 + (at(3) / 255) * 0.045, twist = (at(4) / 255) * TAU, step = (k / of) * TAU, out = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * TAU, r = size * (1 - w1 - w2 + w1 * Math.cos(p * t + twist + step) + w2 * Math.cos(q * t - step * (1 + (at(5) % 2))));
    out.push(`${i ? 'L' : 'M'}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`);
  }
  return out.join('');
}
/** The woven edge. */
function band(b, x0, x1, y, h, k, upright = false) {
  const f = 9 + (b[(k * 3) % 20] % 9), g = f * 2 + (b[(k + 7) % 20] % 5), ph = (b[(k + 11) % 20] / 255) * TAU, n = 380, out = [];
  for (let i = 0; i <= n; i++) { const u = i / n, v = h * (0.62 * Math.sin(u * TAU * f + ph + k * 0.52) + 0.38 * Math.sin(u * TAU * g - k * 0.8)), a = x0 + (x1 - x0) * u; out.push(`${i ? 'L' : 'M'}${(upright ? y + v : a).toFixed(1)} ${(upright ? a : y + v).toFixed(1)}`); }
  return out.join('');
}

export function certificate(c) {
  const W = 720, H = 940, b = bytes(c.address), ink = '#0d5a3c', lines = [];
  for (const [ring, size] of [[0, 246], [1, 190], [2, 140]]) for (let k = 0; k < 14; k++) lines.push(`<path d="${turned(b, W / 2, 470, size, k, 14, ring)}" opacity=".2"/>`);
  for (let k = 0; k < 6; k++) lines.push(`<path d="${band(b, 44, W - 44, 44, 13, k)}" opacity=".5"/><path d="${band(b, 44, W - 44, H - 44, 13, k + 6)}" opacity=".5"/><path d="${band(b, 44, H - 44, 44, 13, k + 3, true)}" opacity=".5"/><path d="${band(b, 44, H - 44, W - 44, 13, k + 9, true)}" opacity=".5"/>`);
  for (const [x, y] of [[44, 44], [W - 44, 44], [44, H - 44], [W - 44, H - 44]]) { lines.push(`<circle cx="${x}" cy="${y}" r="27" fill="#f8f7ee" stroke="none"/>`); for (const [ring, size] of [[0, 27], [1, 16]]) for (let k = 0; k < 8; k++) lines.push(`<path d="${turned(b, x, y, size, k, 8, ring, 200)}" opacity=".5"/>`); }
  const row = (y, name, value, mono) => `<text x="104" y="${y}" class="k">${esc(name)}</text><text x="616" y="${y}" text-anchor="end" class="${mono ? 'm' : 'v'}">${esc(value)}</text><path d="M104 ${y + 15}H616" stroke="${ink}" stroke-width=".7" opacity=".28"/>`;
  const when = c.sealed_at ? new Date(c.sealed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }) : 'not sealed', size = c.contract.length > 13 ? 720 / c.contract.length : 58;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Birth certificate of ${esc(c.contract)}">
<style>.k{font:500 17px Newsreader,Georgia,serif;fill:#4d6257}.v{font:500 20px Newsreader,Georgia,serif;fill:#14221b}.m{font:500 17px ui-monospace,"SF Mono",Menlo,monospace;fill:#14221b}</style>
<rect width="${W}" height="${H}" rx="7" fill="#f8f7ee"/><g fill="none" stroke="${ink}" stroke-width=".85">${lines.join('')}</g>
<text x="360" y="150" text-anchor="middle" style="font:500 21px Newsreader,Georgia,serif;fill:${ink};letter-spacing:.02em">Certificate of birth</text>
<text x="360" y="${238 + (58 - size) / 4}" text-anchor="middle" style="font:500 ${size}px Newsreader,Georgia,serif;fill:#14221b;letter-spacing:-.02em">${esc(c.contract)}</text>
<text x="360" y="276" text-anchor="middle" style="font:italic 400 20px Newsreader,Georgia,serif;fill:#4d6257">${c.born ? 'was born on X Layer' : 'stands on X Layer'}</text>
<text x="360" y="336" text-anchor="middle" style="font:500 17.5px ui-monospace,'SF Mono',Menlo,monospace;fill:${ink}">${esc(c.address.slice(0, 22))}</text><text x="360" y="360" text-anchor="middle" style="font:500 17.5px ui-monospace,'SF Mono',Menlo,monospace;fill:${ink}">${esc(c.address.slice(22))}</text>
${row(566, 'Signed by', c.name_given || 'no name given')}${row(612, 'Maker’s key', c.maker, true)}${row(658, 'Sealed on', when)}${row(704, 'Seal in the book', c.seal ? `No. ${c.seal}` : 'none')}${row(750, 'Maker in the address', c.maker_in_address ? 'yes' : 'no')}
<text x="360" y="836" text-anchor="middle" style="font:italic 400 17px Newsreader,Georgia,serif;fill:#4d6257">Signed with ML-DSA-65, made to hold after 2035</text></svg>`;
}

/** What stands on the paper, taken from the record (as text) and its seal. */
export function facts(text, p) { const r = JSON.parse(text); return { contract: r.contract, address: r.address, maker: p.signer.id.slice(2, 18).toUpperCase().match(/.{4}/g).join('-'), name_given: p.signer.name, seal: p.seal.id, sealed_at: p.chain.time ? p.chain.time * 1000 : null, maker_in_address: !!r.maker, born: !!r.maker }; }
/** The stamp. */
export const stampOf = (good) => { const c = good ? '#0d5a3c' : '#a5321f'; return `<svg viewBox="0 0 200 200" fill="none" stroke="${c}"><circle cx="100" cy="100" r="95" stroke-width="5"/><circle cx="100" cy="100" r="84" stroke-width="1.6"/><path d="${good ? 'm76 66 17 17 32-36' : 'm82 46 36 36m0-36-36 36'}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><text x="100" y="${good ? 128 : 130}" text-anchor="middle" fill="${c}" stroke="none" style="font:600 ${good ? 28 : 33}px Newsreader,Georgia,serif;letter-spacing:.03em">${good ? 'IN ORDER' : 'FORGED'}</text></svg>`; };
