// Every picture is a pure function of t. window.renderAt(t) draws it; nothing here runs by a clock.
import { certificate, facts, stampOf } from '../site/paper.mjs';
import record from '../examples/SealBook.json' with { type: 'text' };
import seal from '../examples/SealBook.json.until' with { type: 'text' };
const clip = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, p) => a + (b - a) * p, p01 = (t, a, d) => clip((t - a) / d);
const out = (x) => 1 - (1 - x) ** 4, io = (x) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2), land = (x) => x ** 3;
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); const n = d.firstChild; document.getElementById('s').append(n); return n; };
/** in at a, out at b */
const show = (n, t, a, b, { y = 26, d = .55, o = .3 } = {}) => { const i = out(p01(t, a, d)), e = p01(t, b - o, o); n.style.opacity = i * (1 - e); n.style.transform = `translateY(${lerp(y, 0, i) - 14 * e}px)`; n.style.visibility = t < a || t >= b ? 'hidden' : 'visible'; };
const say = (top, ...lines) => el(`<div class="abs say" style="top:${top}px">${lines.map((l) => `<span>${l}</span>`).join('')}</div>`);
export const T = { code: 1.75, stop: 3.9, fix: 8.6, gas: 14.6, draw: 18.6, stamp: 24.2, forge: 26.7, bad: 29.1, end: 31.8, all: 36.2 };

const ask = el('<div class="abs ask" style="top:150px"></div>'), ASK = '“Put this contract on X Layer.”';
const s1 = say(420, 'It finds the', 'owner you', 'would lose.'), s2 = say(420, 'It shows you', 'the address,', 'and asks.');
const sheet = el(`<div class="abs sheet" style="left:930px;width:870px;top:150px;height:780px">
<div>contract Treasury {</div><div id="l1">  &nbsp;constructor() {</div><div>&nbsp;&nbsp;&nbsp;&nbsp;<mark id="own"></mark></div><div>&nbsp;&nbsp;}</div>
<hr id="hr"><div style="position:relative"><div id="stop" class="abs" style="left:0;right:0;color:#a5321f"></div><div id="look" class="abs" style="left:0;right:0"></div></div></div>`), $ = (i) => document.getElementById(i);
const STOP = 'STOP: The constructor reads msg.sender. Sent through the factory, msg.sender is the factory and not you: an owner set that way is lost for ever.'.split(' ');
$('stop').innerHTML = STOP.map((w) => `<span>${w} </span>`).join('');
$('look').innerHTML = [['address', '0x902d938513bb7537fec7<br>2f76fb66704101946e21'], ['gas', '208755'], ['you pay', '0 OKB'], ['yes code', '86cec1d6']].map(([a, b]) => `<div class="row"><span>${a}</span><div>${b}</div></div>`).join('');

const g0 = say(150, 'Ours went up on 31 December.'), g1 = el('<div class="abs" style="left:130px;top:400px"><b class="n" id="gas"></b><div class="cap">gas used</div></div>'), g2 = el('<div class="abs" style="left:1230px;top:400px"><b class="n">0 OKB</b><div class="cap">paid</div></div>');
g0.style.width = '1500px';

// the engraving: every line of the paper is drawn by the pen
const P = JSON.parse(seal), true_ = facts(record, P), at = 12, d = true_.address[at], false_ = { ...true_, address: true_.address.slice(0, at) + (d === '7' ? '4' : '7') + true_.address.slice(at + 1) };
const paper = el('<div class="abs paper" style="left:1020px;top:62px;width:732px;height:956px"></div>'); paper.innerHTML = certificate(true_) + certificate(false_);
const [A, B] = [...paper.querySelectorAll('svg')].map((svg) => { const g = svg.querySelector('g'), lines = [...g.querySelectorAll('path')]; lines.forEach((l) => { l.setAttribute('pathLength', 1); l.style.strokeDasharray = '1 1.02'; }); return { svg, lines, dots: [...g.querySelectorAll('circle')], words: [...svg.querySelectorAll(':scope > text, :scope > path')], bg: svg.querySelector('rect') }; });
B.bg.remove(); { const w = B.words.find((x) => x.textContent.startsWith('0xaa')), a = w.textContent; w.innerHTML = `${a.slice(0, at)}<tspan fill="#a5321f" font-weight="800">${a[at]}</tspan>${a.slice(at + 1)}`; }
const pen = (L, t, a, span, back = false) => L.lines.forEach((l, i) => { const k = i / L.lines.length, p = io(clip((t - a - k * span * .55) / (span * .45))); l.style.strokeDashoffset = back ? -p * 1.01 : 1.01 * (1 - p); l.style.visibility = (back ? p >= 1 : p <= 0) ? 'hidden' : 'visible'; });
const mk = (good) => { const n = el('<div class="abs stamp" style="left:1289px;top:440px;width:194px;height:194px;mix-blend-mode:multiply"></div>'); n.innerHTML = stampOf(good); return n; }, okay = mk(true), bad = mk(false);
const hit = (n, t, a, b) => { const p = land(p01(t, a - .2, .2)); n.style.visibility = t < a - .2 || t >= b ? 'hidden' : 'visible'; n.style.opacity = clip(p * 1.6) * .94; n.style.transform = `rotate(${lerp(-22, -11, p)}deg) scale(${lerp(1.9, 1, p)})`; };
const c1 = say(330, 'It gets a', 'certificate', 'of birth.'), c2 = say(330, 'Change', 'one digit.'), c3 = say(330, 'Everybody', 'can see it.');
const small = el('<div class="abs ask" style="top:680px;width:740px;font-style:normal;line-height:1.28;font-size:42px"></div>');
const e1 = say(280, 'Your contract on', 'X Layer, for free.'), e2 = el('<div class="abs" style="left:130px;top:610px"><code>claude mcp add until-press -- npx -y github:caelum0x/until-press mcp</code></div>'), e3 = el('<div class="abs cap" style="left:130px;top:760px;color:#0d5a3c">press.ereboslab.com</div>'); e1.style.width = '1600px'; e1.style.fontSize = '132px';

window.renderAt = (t) => {
  const n = Math.round(clip((t - .15) / 1.15) * ASK.length); ask.textContent = ASK.slice(0, n); ask.style.visibility = t < T.gas ? 'visible' : 'hidden'; ask.style.opacity = 1 - p01(t, T.gas - .3, .3); const go = io(p01(t, 1.45, .75)); ask.style.transformOrigin = '0 0'; ask.style.transform = `translateY(${lerp(310, 0, go)}px) scale(${lerp(2.5, 1, go)})`; ask.style.whiteSpace = 'nowrap';
  show(sheet, t, T.code, T.gas, { y: 60, d: .7 }); show(s1, t, T.stop, T.fix); show(s2, t, T.fix + .45, T.gas); sheet.style.height = `${lerp(330, 780, io(p01(t, T.stop - .45, .7)))}px`;
  const fixed = t >= T.fix + .35, warn = p01(t, T.stop - .25, .25) * (fixed ? 0 : 1), ok = p01(t, T.fix + .35, .35) * (1 - p01(t, T.fix + 2.4, .6)), own = $('own');
  const from = 'owner = msg.sender;', to = 'owner = me;', cutp = p01(t, T.fix, .35), put = p01(t, T.fix + .35, .35);
  own.textContent = fixed ? to.slice(0, 8 + Math.round(put * (to.length - 8))) : from.slice(0, from.length - Math.round(cutp * (from.length - 8)));
  own.style.background = warn ? `rgba(165,50,31,${.13 * warn})` : `rgba(13,90,60,${.14 * ok})`; own.style.color = warn > .5 ? '#a5321f' : ok > .3 ? '#0d5a3c' : '';
  $('l1').innerHTML = `&nbsp;&nbsp;constructor(${fixed ? 'address me' : ''}) {`; $('hr').style.transformOrigin = '0 0'; $('hr').style.transform = `scaleX(${out(p01(t, T.stop - .2, .5))})`;
  [...$('stop').children].forEach((w, i) => { w.style.opacity = p01(t, T.stop + .1 + i * .045, .16) * (1 - p01(t, T.fix - .1, .25)); });
  [...$('look').children].forEach((r, i) => { const p = out(p01(t, T.fix + 1.1 + i * .3, .45)); r.style.opacity = p; r.style.transform = `translateY(${lerp(16, 0, p)}px)`; });
  show(g0, t, T.gas, T.draw); show(g1, t, T.gas + .3, T.draw); show(g2, t, T.gas + 1.5, T.draw); $('gas').textContent = Math.round(3385753 * out(p01(t, T.gas + .3, 1.3))).toLocaleString('en-US');
  const up = out(p01(t, T.draw, .8)), gone = io(p01(t, T.end - .35, .5)), shake = t > T.stamp && t < T.stamp + .3 ? T.stamp : t > T.bad && t < T.bad + .3 ? T.bad : 0, dip = shake ? 9 * Math.sin(Math.PI * (t - shake) / .3) * (1 - (t - shake) / .3) : 0;
  paper.style.display = t < T.draw || t >= T.end + .15 ? 'none' : ''; paper.style.transform = `translate(${gone * 900}px,${lerp(120, 0, up) + dip}px) rotate(${gone * 5}deg)`; paper.style.opacity = up;
  const forging = t >= T.forge + .4; pen(A, t, forging ? T.forge + .4 : T.draw + .45, forging ? 1.1 : 4.4, forging); pen(B, t, T.forge + .75, 1.35); B.dots.forEach((c) => { c.style.visibility = 'hidden'; });
  A.words.forEach((w, i) => { const p = p01(t, T.draw + 2.3 + i * .09, .5), addr = w.textContent.startsWith('0xaa'); w.style.opacity = addr && forging ? 0 : p; }); B.words.forEach((w) => { w.style.visibility = forging && w.textContent.startsWith('0xaa') ? 'visible' : 'hidden'; });
  hit(okay, t, T.stamp, T.forge); hit(bad, t, T.bad, T.end + .15); for (const s of [okay, bad]) if (gone) s.style.transform += '', s.style.opacity = .94 * (1 - gone * 3 > 0 ? 1 - gone * 3 : 0);
  show(c1, t, T.draw + .3, T.forge - .1); show(c2, t, T.forge, T.bad); show(c3, t, T.bad + .1, T.end - .1);
  small.textContent = t < T.forge ? 'Signed for the time after quantum computers. The pattern is drawn from its address.' : 'Another address, another pattern. The signature is broken.'; if (t < T.forge) show(small, t, T.draw + 1.6, T.forge - .1); else show(small, t, T.bad + .35, T.end - .1);
  show(e1, t, T.end + .2, 99); show(e2, t, T.end + .75, 99); show(e3, t, T.end + 1.1, 99);
};
window.LENGTH = T.all; window.renderAt(0);
