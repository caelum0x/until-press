// Look, send, prove. X Layer main network, through the public factory, by the person's own OKX Agentic Wallet, which pays no gas there.
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { hexToBytes, bytesToHex, concatBytes, utf8Encode } from './bytes.mjs';
import { readArtifact, withArguments, traps, sameCode } from './artifact.mjs';
import { rpc } from './rpc.mjs';
import { maker, makerCode, makerSalt, certify } from './maker.mjs';

export const FACTORY = '0x4e59b44847b379578588920cA78FbF26c0B4956C', CHAIN = 196;
const WALLET = process.env.PRESS_WALLET || 'onchainos';
const EXPLORER = 'https://www.okx.com/web3/explorer/xlayer', NOBODY = '0x0000000000000000000000000000000000000001';
const hash = (h) => bytesToHex(keccak_256(typeof h === 'string' ? hexToBytes(h) : h));

const wallet = (args) => new Promise((resolve) => execFile(WALLET, args, { encoding: 'utf8', timeout: 90000, maxBuffer: 1 << 26 }, (err, out, bad) => {
  try { resolve(JSON.parse(out)); } catch { resolve({ ok: false, missing: err?.code === 'ENOENT', error: String(bad || err?.message || 'no answer').trim().slice(0, 200) }); }
}));

export async function walletState() {
  const s = await wallet(['wallet', 'status']);
  if (s.missing) return { ready: false, say: 'The OKX wallet program is not installed. Its maker describes it here: https://web3.okx.com/onchainos . Then: onchainos wallet login <your email>, onchainos wallet verify <code>.' };
  return s.data?.loggedIn ? { ready: true, say: 'The wallet is signed in.' } : { ready: false, say: 'The wallet is not signed in. The person does this themselves, in their own terminal: onchainos wallet login <email>, then onchainos wallet verify <code>. Never ask for the code.' };
}

/** Everything one can know before sending. Changes nothing anywhere. */
export async function look({ artifact: path, args = [], salt = '', certificate = false, maker_name: name }) {
  const artifact = readArtifact(path), init = withArguments(artifact, args), who = certificate ? maker(name) : null;
  const saltHex = who ? makerSalt(who.signerId, salt) : salt ? hash(utf8Encode(salt)) : `0x${'00'.repeat(32)}`;
  const address = `0x${hash(concatBytes(hexToBytes('0xff'), hexToBytes(FACTORY), hexToBytes(saltHex), hexToBytes(hash(init)))).slice(26)}`, data = saltHex + init.slice(2);
  if (Number(await rpc('eth_chainId', [])) !== CHAIN) throw new Error('This is not X Layer.');
  const there = await rpc('eth_getCode', [address, 'latest']), found = traps(artifact, init);
  let gas = null;
  if (there === '0x' && !found.some((t) => t.stop)) {
    try {
      const answer = await rpc('eth_call', [{ from: NOBODY, to: FACTORY, data }, 'latest']);
      if (answer.toLowerCase() !== address) throw new Error('nothing');
      gas = Number(await rpc('eth_estimateGas', [{ from: NOBODY, to: FACTORY, data }]));
    } catch (e) { found.push({ stop: true, say: `The chain says creating it would fail (${e.message}). Look at what the constructor checks.` }); }
  }
  const stands = there !== '0x', stop = found.some((t) => t.stop);
  return { contract: artifact.name, network: 'X Layer, main network', address, ...(who ? { maker: makerCode(who.signerId), birth_certificate: 'yes: the maker goes into the address, and UNTIL seals the record' } : {}), already_there: stands, same_code: stands ? sameCode(there, artifact) : null, size_bytes: artifact.runtime ? (artifact.runtime.length - 2) / 2 : null, gas, you_pay: '0 OKB, as long as OKX keeps X Layer free for its wallet',
    traps: found.map((t) => `${t.stop ? 'STOP' : 'note'}: ${t.say}`), yes_code: stands || stop ? null : hash(utf8Encode(`press ${CHAIN} ${address} ${hash(init)}`)).slice(2, 10), secret: { data, artifact, init, saltHex, who } };
}

/** Sends once. `yes` is the code look() gave: whoever has not looked cannot send, and an agent has to show it to its person. */
export async function send({ yes, folder = 'press', ...what }) {
  const seen = await look(what), { data, artifact, init, saltHex, who } = seen.secret;
  if (seen.already_there) return { ...clean(seen), sent: false, say: seen.same_code ? 'It already stands there, byte for byte.' : 'Something already stands at this address.' };
  if (!seen.yes_code) return { ...clean(seen), sent: false, say: 'Not sent. Read the traps.' };
  if (yes !== seen.yes_code) return { ...clean(seen), sent: false, say: `Not sent. A contract can never be deleted. Show the person the address and what it does, and send with yes_code ${seen.yes_code} only after they said yes.` };
  const state = await walletState();
  if (!state.ready) return { ...clean(seen), sent: false, say: state.say };
  const said = await wallet(['wallet', 'contract-call', '--to', FACTORY, '--chain', String(CHAIN), '--input-data', data]), tx = said.data?.txHash;
  if (!tx) return { ...clean(seen), sent: false, say: `The wallet did not send: ${String(said.error || said.msg || JSON.stringify(said)).slice(0, 300)}` };
  let code = '0x';
  for (let i = 0; i < 45 && code === '0x'; i++) { await new Promise((r) => setTimeout(r, 1500)); code = await rpc('eth_getCode', [seen.address, 'latest']).catch(() => '0x'); }
  if (code === '0x') return { ...clean(seen), sent: true, tx, say: 'Sent, but nothing stands there yet. Look at the transaction before doing anything else, do not send again.' };
  const same = sameCode(code, artifact), record = { contract: artifact.name, chain: CHAIN, address: seen.address, tx, factory: FACTORY, salt: saltHex, creation_hash: hash(init), code_hash: hash(code), same_code: same, args: what.args ?? [], ...(who ? { maker: who.signerId, word: what.salt ?? '' } : {}), at: new Date().toISOString() };
  mkdirSync(folder, { recursive: true }); const file = `${folder}/${artifact.name}-${seen.address.slice(2, 10)}.json`; writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  let birth = {}; // the contract stands whatever happens now, so a missing certificate is said, not thrown
  if (who && same !== false) try { const c = await certify({ record: file }); birth = { certificate: c.certificate, seal: c.seal, certificate_says: c.say }; } catch (e) { birth = { certificate_says: `Not sealed yet: ${e.message} Later: until-press certify ${file}` }; }
  return { ...clean(seen), sent: true, stands: true, same_code: same, ...birth, tx, see: `${EXPLORER}/tx/${tx}`, record: file, say: same === false ? 'It stands, but the code is NOT the code of your file. Do not use it.' : 'It stands.' };
}

/** For anybody, later, without a wallet: is what stands there what this file says? */
export async function prove({ artifact: path, address, write }) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(String(address))) throw new Error('This is not an address.');
  const artifact = readArtifact(path), code = await rpc('eth_getCode', [address, 'latest']);
  if (code === '0x') return { address, stands: false, same_code: null, say: 'Nothing stands there.' };
  const same = sameCode(code, artifact);
  if (write && same) writeFileSync(write, `${JSON.stringify({ contract: artifact.name, chain: CHAIN, address: address.toLowerCase(), code_hash: hash(code), same_code: true, at: new Date().toISOString() }, null, 2)}\n`);
  return { address, ...(write && same ? { record: write } : {}), stands: true, same_code: same, code_hash: hash(code), say: same === null ? 'Something stands there, but the file does not hold the finished code to compare.' : same ? 'The same, byte for byte.' : 'NOT the same.' };
}

export const clean = ({ secret, ...seen }) => seen;
