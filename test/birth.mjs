// A contract is born with its maker in the address, UNTIL seals the record, and forgers fail. Local chain, real signatures.
//   UNTIL_CORE=/path/to/until/until-core node test/birth.mjs      (github.com/caelum0x/until, after npm ci and forge build there)
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, chmodSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { createServer } from 'node:net';
const CORE = process.env.UNTIL_CORE; if (!CORE) { console.log('UNTIL_CORE is not set'); process.exit(2); }
const dir = mkdtempSync(join(tmpdir(), 'birth-')), free = () => new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), A = await free(), R = await free(), RPC = `http://127.0.0.1:${A}`;
execFileSync('forge', ['build', '--root', 'test', '--contracts', 'contracts', '--out', join(dir, 'out'), '--cache-path', join(dir, 'cache')], { stdio: 'pipe' });
const rpc = async (method, params) => { const j = await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json(); if (j.error) throw new Error(j.error.message); return j.result; };
const anvil = spawn('anvil', ['--port', String(A), '--chain-id', '196', '--silent'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1500));
const [from] = await rpc('eth_accounts', []), FACTORY = '0x4e59b44847b379578588920cA78FbF26c0B4956C', BOOK = '0xaa622e398cf3844b891306678203565ec88986b0';
for (const n of ['0100', '0101']) await rpc('anvil_setCode', [`0x786c617965720000000000000000000000000000`.slice(0, -4) + n, '0x600160005260206000f3']); // the chain's two built-in checks: here they always say yes, the tool checks by itself
await rpc('eth_sendTransaction', [{ from, to: FACTORY, data: `0x${'00'.repeat(32)}${JSON.parse(readFileSync(join(CORE, 'build/SealBook.sol/SealBook.json'))).bytecode.object.slice(2)}`, gas: '0x5b8d80' }]);
const relay = spawn('node', ['relay/relay.mjs'], { cwd: CORE, stdio: 'ignore', env: { ...process.env, UNTIL_RELAY_KEY: '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d', UNTIL_CONTRACT: BOOK, UNTIL_RPC_URL: RPC, UNTIL_PORT: String(R), UNTIL_RELAY_DATA: join(dir, 'relay'), UNTIL_MAX_PER_IP_HOUR: '500' } }); // anvil's second public test account
const fake = join(dir, 'wallet.mjs'); writeFileSync(fake, `#!/usr/bin/env node
const a=process.argv.slice(2),r=(m,p)=>fetch('${RPC}',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})}).then(x=>x.json()),f=(n)=>a[a.indexOf(n)+1];
console.log(JSON.stringify(a[1]==='status'?{ok:true,data:{loggedIn:true}}:{ok:true,data:{txHash:(await r('eth_sendTransaction',[{from:'${from}',to:f('--to'),data:f('--input-data'),gas:'0x5b8d80'}])).result}}))`); chmodSync(fake, 0o755);
const env = { ...process.env, PRESS_RPC: RPC, PRESS_WALLET: fake, PRESS_RELAY: `http://127.0.0.1:${R}`, PRESS_HOME: join(dir, 'home') }, art = (n) => join(dir, 'out', 'Cases.sol', `${n}.json`);
const press = (args, more = {}) => { const r = spawnSync('node', [join(process.cwd(), 'src/cli.mjs'), ...args], { encoding: 'utf8', cwd: dir, env: { ...env, ...more } }); return { text: r.stdout + r.stderr, code: r.status, get: (k) => new RegExp(`^${k}\\s+(.+)$`, 'm').exec(r.stdout)?.[1] }; };
let good = 0, bad = 0; const ok = (c, name, more = '') => { c ? good++ : bad++; console.log(c ? 'ok   ' : 'FAIL ', name, c ? '' : more); };
try {
  const C = ['--certificate', '--name', 'Ada']; let r = press(['look', art('AsksLater'), ...C]); const code = r.get('maker'), told = r.get('address'); ok(code && r.get('yes code'), 'looks, and makes a maker key', r.text);
  ok((statSync(join(dir, 'home', 'maker.json')).mode & 0o777) === 0o600, 'only this person can read the key'); ok(press(['look', art('AsksLater')]).get('address') !== told, 'without the maker it would be another address');
  r = press(['send', art('AsksLater'), ...C, '--yes', r.get('yes code')]); const record = join(dir, r.get('record') ?? ''), cert = `${record}.until`; ok(r.get('address') === told && /In order. The maker stands in the address and signed the record/.test(r.text), 'born, sealed, in order', r.text);
  r = press(['check', record]); ok(r.code === 0 && r.get('maker') === code && r.get('name given') === 'Ada' && r.get('sealed on chain') === 'true', 'anybody can check it', r.text);
  r = press(['check', record], { PRESS_RPC: 'http://127.0.0.1:9' }); ok(r.code === 0 && /did not answer, only the signature/.test(r.text), 'and without the chain the signature still speaks', r.text);
  const keep = readFileSync(record, 'utf8'); writeFileSync(record, keep.replace('"AsksLater"', '"Something"')); r = press(['check', record]); ok(r.code === 1 && /was changed/.test(r.text), 'one changed word: not in order', r.text); writeFileSync(record, keep);
  // a thief takes the same contract and wants to be its maker
  const thief = { PRESS_HOME: join(dir, 'thief') }, stolen = join(dir, 'stolen.json'); writeFileSync(stolen, keep); r = press(['certify', stolen, '--name', 'Ada'], thief); ok(r.code === 1 && /another maker key/.test(r.text), 'a thief cannot seal the record of somebody else', r.text);
  const mine = press(['maker'], thief).get('maker'), id = JSON.parse(readFileSync(join(dir, 'thief', 'maker.json'))).signerId; writeFileSync(stolen, JSON.stringify({ ...JSON.parse(keep), maker: id }, null, 2)); r = press(['certify', stolen], thief); ok(r.code === 1 && /does not belong to the maker in this record. Nothing was sealed/.test(r.text) && mine !== code && !existsSync(`${stolen}.until`), 'and with their own name in it the address says no', r.text);
  const { maker: _, salt: __, ...plain } = JSON.parse(keep), lie = join(dir, 'lie.json'); writeFileSync(lie, JSON.stringify({ ...plain, code_hash: `0x${'11'.repeat(32)}` })); r = press(['certify', lie], thief); ok(r.code === 1 && /not the code in the record/.test(r.text) && !existsSync(`${lie}.until`), 'a record that is not true is not sealed', r.text);
  writeFileSync(lie, JSON.stringify(plain)); r = press(['certify', lie, '--name', 'Ada'], thief); ok(r.code === 0 && /the address itself does not name them/.test(r.text) && r.get('maker') !== code, 'with the maker cut out a stranger can only sign as themselves, and the check says so', r.text);
  // a second contract of the same maker, and one that stood before the tool existed
  r = press(['look', art('GivenOwner'), '--args', `["${from}","5","t"]`, ...C]); r = press(['send', art('GivenOwner'), '--args', `["${from}","5","t"]`, ...C, '--yes', r.get('yes code')]); ok(r.get('seal') && r.get('maker') === code, 'the second child has the same maker', r.text);
  r = press(['prove', join(CORE, 'build/SealBook.sol/SealBook.json'), BOOK, '--write', join(dir, 'book.json')]); r = press(['certify', join(dir, 'book.json')]); ok(r.code === 0 && /the address itself does not name them/.test(r.text), 'an older contract: signed, and it is said that the address does not name the maker', r.text);
  r = press(['maker']); ok(!/(\b[a-z]{3,8}\b ){23}/.test(r.text) && /24 words for paper/.test(r.text), 'the words are never shown unasked', r.text);
} finally { relay.kill(); anvil.kill(); }
console.log(`\n${good} good, ${bad} bad`); process.exit(bad ? 1 : 0);
