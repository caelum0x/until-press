import { certificate } from './paper.mjs';
import { judge } from '../src/judge.mjs';
import { bytesToHex, utf8Encode } from '../src/bytes.mjs';
import record from '../examples/SealBook.json' with { type: 'text' };
import seal from '../examples/SealBook.json.until' with { type: 'text' };

const $ = (id) => document.getElementById(id), COPY = '<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/></svg>', DONE = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#9fd8b4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 10.500 4 4 8-9"/></svg>';
const ways = [
  ['claude mcp add until-press -- npx -y github:caelum0x/until-press mcp', 'Then say: put this contract on X Layer.'],
  ['codex mcp add until-press -- npx -y github:caelum0x/until-press mcp', 'Then say: put this contract on X Layer.'],
  ['npx github:caelum0x/until-press look out/Thing.sol/Thing.json', 'It answers with the address and a yes code.'],
];
const tabs = [...document.querySelectorAll('[role=tab]')];
const pick = (i) => { tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; }); $('cmd').textContent = ways[i][0]; $('say').textContent = ways[i][1]; $('copy').innerHTML = COPY; };
tabs.forEach((t, i) => { t.onclick = () => pick(i); t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = (i + d + tabs.length) % tabs.length; pick(n); tabs[n].focus(); } }; }); pick(0);
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('cmd').textContent); $('copy').innerHTML = DONE; setTimeout(() => { $('copy').innerHTML = COPY; }, 1600); } catch { getSelection().selectAllChildren($('cmd')); } };

// what lies on the desk: the record as text, and the seal beside it
let desk = { record, seal: JSON.parse(seal), forged: false }, turn = 0;
const facts = ({ record: text, seal: p }) => { const r = JSON.parse(text); return { contract: r.contract, address: r.address, maker: p.signer.id.slice(2, 18).toUpperCase().match(/.{4}/g).join('-'), name_given: p.signer.name, seal: p.seal.id, sealed_at: p.chain.time ? p.chain.time * 1000 : null, maker_in_address: !!r.maker, born: !!r.maker }; };
function lay(next) { desk = next; turn++; $('stamp').className = 'stamp'; $('paper').classList.remove('hit', 'new'); $('sheet').innerHTML = certificate(facts(next)); void $('paper').offsetWidth; $('paper').classList.add('new'); $('fake').textContent = next.forged ? 'Take it back' : 'Forge it'; tell('A real one. Check it, then change one digit.'); }
const tell = (text, bad = false) => { $('found').textContent = text; $('found').classList.toggle('bad', bad); };
function stamp(good) {
  const c = good ? '#0d5a3c' : '#a5321f', word = good ? 'IN ORDER' : 'FORGED';
  $('stamp').innerHTML = `<svg viewBox="0 0 200 200" fill="none" stroke="${c}"><circle cx="100" cy="100" r="95" stroke-width="5"/><circle cx="100" cy="100" r="84" stroke-width="1.6"/><path d="${good ? 'm76 66 17 17 32-36' : 'm82 46 36 36m0-36-36 36'}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><text x="100" y="${good ? 128 : 130}" text-anchor="middle" fill="${c}" stroke="none" style="font:600 ${good ? 28 : 33}px Newsreader,Georgia,serif;letter-spacing:.03em">${word}</text></svg>`;
  $('stamp').className = 'stamp down'; $('paper').classList.add('hit');
}
$('check').onclick = async () => {
  const mine = ++turn; $('check').disabled = true; $('stamp').className = 'stamp'; $('paper').classList.remove('hit'); tell('Asking the chain…');
  try {
    const t = performance.now(), a = await judge(utf8Encode(desk.record), desk.seal), s = ((performance.now() - t) / 1000).toFixed(1); if (mine !== turn) return;
    const good = a.signature && a.maker_in_address !== false && a.sealed_on_chain !== false && a.same_code !== false; stamp(good);
    if (!good) tell(`${[!a.signature && 'The signature does not fit any more', a.maker_in_address === false && 'the address is not this maker’s', a.sealed_on_chain === false && 'the book has no such seal', a.same_code === false && 'no such code stands at this address'].filter(Boolean).join(', and ')}.`, true);
    else tell(a.sealed_on_chain ? `Signature, seal and code all hold. Checked in this browser in ${s} s.` : 'The signature holds. The chain did not answer just now.');
  } catch (e) { console.error(e); if (mine === turn) tell('These two files cannot be read.', true); } finally { $('check').disabled = false; }
};
const original = desk;
$('fake').onclick = () => {
  if (desk.forged) return lay(original);
  const r = JSON.parse(desk.record), at = 12, d = r.address[at], other = d === '7' ? '4' : '7'; // one digit, the rest stays
  lay({ record: desk.record.replaceAll(r.address, r.address.slice(0, at) + other + r.address.slice(at + 1)), seal: desk.seal, forged: true }); tell('One digit is different, and so is the pattern. Now check it.');
};
// your own certificate: drop both files on the page
addEventListener('dragover', (e) => { e.preventDefault(); $('paper').classList.add('drop'); }); addEventListener('dragleave', () => $('paper').classList.remove('drop'));
addEventListener('drop', async (e) => {
  e.preventDefault(); $('paper').classList.remove('drop'); const all = [...e.dataTransfer.files], s = all.find((f) => f.name.endsWith('.until')), r = all.find((f) => f !== s && f.name.endsWith('.json'));
  if (!s || !r || s.size > 2e5 || r.size > 2e5) return tell('Drop both files together: the record and its .until.', true);
  try { lay({ record: await r.text(), seal: JSON.parse(await s.text()), forged: false }); $('fake').hidden = true; $('check').click(); } catch { lay(original); tell('These two files cannot be read.', true); }
});
if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) { const st = document.querySelector('.stand'); st.onpointermove = (e) => { const b = st.getBoundingClientRect(); $('paper').style.transform = `rotateY(${(((e.clientX - b.left) / b.width - .5) * 7).toFixed(2)}deg) rotateX(${((.5 - (e.clientY - b.top) / b.height) * 5).toFixed(2)}deg)`; }; st.onpointerleave = () => { $('paper').style.transform = ''; }; }
lay(desk);
