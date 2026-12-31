// The tool against contracts that would go wrong, on a local chain that calls itself 196, with a pretended wallet. node test/try.mjs
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { createServer } from 'node:net'; import { createInterface } from 'node:readline';
const dir = mkdtempSync(join(tmpdir(), 'press-')), port = await new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
execFileSync('forge', ['build', '--root', 'test', '--contracts', 'contracts', '--out', join(dir, 'out'), '--cache-path', join(dir, 'cache')], { stdio: 'pipe' });
const anvil = spawn('anvil', ['--port', String(port), '--chain-id', '196', '--silent'], { stdio: 'ignore' }), RPC = `http://127.0.0.1:${port}`;
const fake = join(dir, 'wallet.mjs'); // says what onchainos says, and sends from the local chain's first account
writeFileSync(fake, `#!/usr/bin/env node
const a=process.argv.slice(2),r=(m,p)=>fetch('${RPC}',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})}).then(x=>x.json());
if(a[1]==='status')console.log(JSON.stringify({ok:true,data:{loggedIn:process.env.OUT!=='1'}}));else{const f=(n)=>a[a.indexOf(n)+1],from=(await r('eth_accounts',[])).result[0],j=await r('eth_sendTransaction',[{from,to:f('--to'),data:f('--input-data'),gas:'0x5b8d80'}]);console.log(JSON.stringify(j.result?{ok:true,data:{txHash:j.result}}:{ok:false,error:j.error.message}))}`); chmodSync(fake, 0o755);
const env = { ...process.env, PRESS_RPC: RPC, PRESS_WALLET: fake }, art = (n) => join(dir, 'out', 'Cases.sol', `${n}.json`);
const { encodeArguments } = await import('../src/abi.mjs'); const { bytesToHex } = await import('../src/bytes.mjs');
const press = (args, more = {}) => { const r = spawnSync('node', ['src/cli.mjs', ...args], { encoding: 'utf8', env: { ...env, ...more } }); return { text: r.stdout + r.stderr, code: r.status, yes: /yes code\s+(\w{8})/.exec(r.stdout)?.[1], address: /address\s+(0x\w{40})/.exec(r.stdout)?.[1] }; };
const call = async (to, data) => (await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }) })).json()).result;
let good = 0, bad = 0; const ok = (c, name, more = '') => { c ? good++ : bad++; console.log(c ? 'ok   ' : 'FAIL ', name, c ? '' : more); };
await new Promise((r) => setTimeout(r, 1500)); const ME = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
try {
  // our encoder beside Foundry's
  const T = (type, components) => ({ type, ...(components ? { components } : {}) }), cases = [
    [[T('address'), T('uint256'), T('string')], [ME, '1000000000000000000000000', 'Çağrı'], 'f(address,uint256,string)', [ME, '1000000000000000000000000', 'Çağrı']],
    [[T('int8'), T('bytes4'), T('bool'), T('bytes')], [-5, '0x12345678', true, '0xabcdef'], 'f(int8,bytes4,bool,bytes)', ['-5', '0x12345678', 'true', '0xabcdef']],
    [[T('uint8[3]'), T('address[]'), T('string[]')], [[1, 2, 3], [ME, ME], ['a', 'a longer text that needs more than one word of space']], 'f(uint8[3],address[],string[])', ['[1,2,3]', `[${ME},${ME}]`, '["a","a longer text that needs more than one word of space"]']],
    [[T('tuple', [T('uint256'), T('string')]), T('uint256[][]')], [[7, 'seven'], [[1], [2, 3], []]], 'f((uint256,string),uint256[][])', ['(7,"seven")', '[[1],[2,3],[]]']],
  ];
  for (const [inputs, values, sig, said] of cases) { const theirs = execFileSync('cast', ['abi-encode', sig, '--', ...said], { encoding: 'utf8' }).trim(), ours = bytesToHex(encodeArguments(inputs, values)); ok(ours === theirs, `encodes as Foundry does: ${sig}`, `\n${ours}\n${theirs}`); }
  for (const [t, v] of [['uint8', 256], ['int8', -129], ['address', '0x12'], ['uint256', 1e21], ['uint256', '1.5'], ['bool', 'yes'], ['uint8[2]', [1]]]) { let said = ''; try { encodeArguments([T(t)], [v]); } catch (e) { said = e.message; } ok(said.startsWith(t), `${t} refuses ${JSON.stringify(v)}`, said || 'took it'); }
  let r = press(['look', art('LostOwner')]); ok(/STOP: The constructor reads msg.sender/.test(r.text) && !r.yes, 'an owner that would be lost: stopped, no yes code', r.text);
  r = press(['send', art('LostOwner'), '--yes', '12345678']); ok(/Not sent/.test(r.text) && r.code === 1, 'and cannot be sent', r.text);
  r = press(['look', art('AsksLater')]); ok(r.yes && !/STOP/.test(r.text), 'msg.sender in ordinary functions is no trap', r.text);
  r = press(['look', art('GivenOwner')]); ok(/wants 3: address o, uint256 c, string t/.test(r.text), 'missing constructor arguments are named', r.text);
  const args = ['--args', JSON.stringify([ME, '1000000000000000000000000', 'Çağrı']) ]; r = press(['look', art('GivenOwner'), ...args]); const told = r.address; ok(r.yes, 'with arguments it is ready', r.text);
  const wrong = press(['send', art('GivenOwner'), ...args, '--yes', 'ffffffff']); ok(/Not sent/.test(wrong.text), 'a wrong yes code sends nothing', wrong.text);
  const off = press(['send', art('GivenOwner'), ...args, '--yes', r.yes], { OUT: '1' }); ok(/not signed in/.test(off.text) && !/STANDS|It stands/.test(off.text), 'signed out: says what the person has to do', off.text);
  r = press(['send', art('GivenOwner'), ...args, '--yes', r.yes]); ok(/It stands/.test(r.text) && r.address === told && /same code\s+true/.test(r.text), 'sent once, at the address told before, byte for byte', r.text);
  ok((await call(told, '0x8da5cb5b')).toLowerCase().endsWith(ME.slice(2).toLowerCase()), 'and the owner is the one that was given');
  ok(/already stands there, byte for byte/.test(press(['send', art('GivenOwner'), ...args, '--yes', 'x']).text), 'a second time: already there, not sent again');
  r = press(['look', art('FixedAtBirth'), '--args', JSON.stringify([ME])]); r = press(['send', art('FixedAtBirth'), '--args', JSON.stringify([ME]), '--yes', r.yes]); ok(/same code\s+true/.test(r.text), 'values fixed at creation do not disturb the comparison', r.text);
  ok(/NOT the same/.test(press(['prove', art('AsksLater'), told]).text), 'another file for the same address: not the same'); ok(/Nothing stands/.test(press(['prove', art('AsksLater'), ME]).text), 'an empty address: nothing stands there');
  ok(/STOP: The chain says creating it would fail/.test(press(['look', art('RefusesToBeBorn'), '--args', '[3]']).text), 'a constructor that refuses is found before sending'); ok(/interface or an abstract/.test(press(['look', art('OnlyWords')]).text), 'an interface is told apart');
  // the way Claude and Codex speak to it
  const mcp = spawn('node', ['src/cli.mjs', 'mcp'], { env, stdio: ['pipe', 'pipe', 'inherit'] }), wait = new Map(); createInterface({ input: mcp.stdout }).on('line', (l) => { const m = JSON.parse(l); wait.get(m.id)?.(m); });
  let id = 0; const ask = (method, params) => new Promise((res) => { wait.set(++id, res); mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
  ok((await ask('initialize', { protocolVersion: '2025-06-18' })).result.serverInfo.name === 'until-press', 'MCP: greets'); ok((await ask('tools/list')).result.tools.length === 4, 'MCP: four tools');
  const seen = JSON.parse((await ask('tools/call', { name: 'press_look', arguments: { artifact: art('AsksLater') } })).result.content[0].text); ok(seen.yes_code && !seen.secret, 'MCP: looks, and hands out no bytecode');
  const no = JSON.parse((await ask('tools/call', { name: 'press_send', arguments: { artifact: art('AsksLater'), yes: 'yes' } })).result.content[0].text); ok(no.sent === false && /after they said yes/.test(no.say), 'MCP: an agent that made up a yes is refused');
  const done = JSON.parse((await ask('tools/call', { name: 'press_send', arguments: { artifact: art('AsksLater'), yes: seen.yes_code, folder: join(dir, 'press') } })).result.content[0].text); ok(done.stands && done.same_code, 'MCP: sends and proves', JSON.stringify(done));
  ok((await ask('tools/call', { name: 'press_look', arguments: { artifact: '/nowhere.json' } })).result.isError === true, 'MCP: a missing file is an answer, not a crash'); mcp.kill();
} finally { anvil.kill(); }
console.log(`\n${good} good, ${bad} bad`); process.exit(bad ? 1 : 0);
