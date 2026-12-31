// The birth certificate. The maker's key is post-quantum (ML-DSA-65, with an SLH-DSA key on 24 words). Two things name the maker:
// the contract's own address, because the number in it is made from the maker's key, and a seal over the record, kept by UNTIL's
// contract on X Layer. Neither can be added later by somebody else.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex, concatBytes, hexToBytes, utf8Encode } from './bytes.mjs';
import { rpc } from './rpc.mjs';
import * as until from './until.mjs';

const BOOK = process.env.PRESS_BOOK || '0xaa622e398cf3844b891306678203565ec88986b0', RELAY = process.env.PRESS_RELAY || 'https://until.ereboslab.com';
const HOME = process.env.PRESS_HOME || join(homedir(), '.until-press'), KEY = join(HOME, 'maker.json');
const hash = (b) => bytesToHex(keccak_256(b)), read = (what, id) => rpc('eth_call', [{ to: BOOK, data: hash(utf8Encode(what)).slice(0, 10) + id.slice(2) }, 'latest']);
const words = (hex) => hex.slice(2).match(/.{64}/g) ?? [];
/** Short enough to read aloud, the same the website shows. */
export const makerCode = (id) => id.slice(2, 18).toUpperCase().match(/.{4}/g).join('-');

export function maker(name) {
  if (existsSync(KEY)) return until.importSigner(readFileSync(KEY, 'utf8'));
  const m = until.newSigner(String(name || 'a maker').slice(0, 60));
  mkdirSync(HOME, { recursive: true, mode: 0o700 }); writeFileSync(KEY, until.exportSigner(m), { mode: 0o600, flag: 'wx' });
  return m;
}
export const hasMaker = () => existsSync(KEY);
/** The number that goes into the address: this maker, this word. */
export const makerSalt = (id, word = '') => hash(concatBytes(hexToBytes(id), utf8Encode(word)));

async function carry(message, what) {
  const post = async () => { const r = await fetch(`${RELAY}/v1/send`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(message), signal: AbortSignal.timeout(40000) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`UNTIL did not take the ${what}: ${j.error || r.status}`); return j; };
  for (let i = 0, s = await post(); i < 60; i++) { // the same message again gets the same answer, never a second seal
    if (s.state === 'confirmed') return s; if (s.state === 'failed') throw new Error(`the ${what} was refused: ${s.error || 'by the chain'}`);
    await new Promise((r) => setTimeout(r, 1500)); s = await post();
  }
  throw new Error(`the ${what} is still on its way. Run certify again in a minute, nothing is lost.`);
}

/** Seals the record of a published contract. Refuses a record that is not true. */
export async function certify({ record: path, name }) {
  const bytes = new Uint8Array(readFileSync(path)), r = JSON.parse(new TextDecoder().decode(bytes)), out = `${path}.until`;
  if (existsSync(out)) return { ...(await check({ record: path })), certificate: out };
  if (!/^0x[0-9a-fA-F]{40}$/.test(r.address ?? '') || !r.code_hash) throw new Error('This is not a record of until-press.');
  if (hash(hexToBytes(await rpc('eth_getCode', [r.address, 'latest']))) !== r.code_hash) throw new Error('The code at this address is not the code in the record. Nothing was sealed.');
  if (r.maker && !bornOf(r)) throw new Error('The address does not belong to the maker in this record. Nothing was sealed.');
  const m = maker(name); if (r.maker && r.maker !== m.signerId) throw new Error('This contract was made with another maker key than the one on this computer.');
  const at = { contract: BOOK, chainId: 196 }; let info = words(await read('signerInfo(bytes32)', m.signerId));
  if (BigInt(`0x${info[2]}`) === 0n) { await carry(until.prepareEnroll(m, at).call, 'maker'); info = words(await read('signerInfo(bytes32)', m.signerId)); }
  const proof = until.sealOne(m, bytes, { ...at, name: basename(path), nonce: Number(BigInt(`0x${info[3]}`)) }), done = await carry(until.proofToCall(proof), 'seal');
  const receipt = await rpc('eth_getTransactionReceipt', [done.tx]), block = await rpc('eth_getBlockByNumber', [receipt.blockNumber, false]);
  writeFileSync(out, `${JSON.stringify(until.applyReceipt(proof, { id: done.sealId, tx: done.tx, block: Number(receipt.blockNumber), time: Number(block.timestamp) }), null, 1)}\n`);
  return { ...(await check({ record: path })), certificate: out };
}

/** For anybody, for as long as the two files exist. Without the chain the signature is still checked. */
export async function check({ record: path, certificate = `${path}.until` }) {
  const bytes = new Uint8Array(readFileSync(path)), r = JSON.parse(new TextDecoder().decode(bytes)), proof = JSON.parse(readFileSync(certificate, 'utf8'));
  const signed = until.verify(proof, bytes), born = r.maker ? r.maker === proof.signer.id && bornOf(r) : null;
  let sealed = null, code = null;
  try {
    if (proof.chain.contract.toLowerCase() !== BOOK.toLowerCase()) sealed = false; else { const said = await until.verifyOnChain(proof, process.env.PRESS_RPC || undefined); sealed = said.stateName === 'error' ? null : said.ok; } // no answer is not a no
    code = hash(hexToBytes(await rpc('eth_getCode', [r.address, 'latest']))) === r.code_hash;
  } catch { /* no chain today: the signature stands by itself */ }
  const wrong = !signed.ok || born === false || sealed === false || code === false;
  return { contract: r.contract, address: r.address, maker: makerCode(proof.signer.id), name_given: proof.signer.name || null, signature: signed.ok, maker_in_address: born, sealed_on_chain: sealed, seal: proof.seal.id, sealed_at: proof.chain.time ? new Date(proof.chain.time * 1000).toISOString() : null, same_code: code,
    say: wrong ? `NOT in order: ${[!signed.ok && 'the record or its signature was changed', born === false && 'the address does not belong to this maker', sealed === false && 'the chain does not know this seal', code === false && 'other code stands at the address'].filter(Boolean).join('; ')}.` : `In order.${sealed === null ? ' The chain did not answer, only the signature was checked.' : ''}${born === null ? ' The maker signed this record; the address itself does not name them.' : ' The maker stands in the address and signed the record.'}` };
}
/** Does the maker named in the record stand in the address? */
const bornOf = (r) => { try { return r.salt === makerSalt(r.maker, r.word ?? '') && addressOf(r) === r.address.toLowerCase(); } catch { return false; } };
const addressOf = (r) => `0x${hash(concatBytes(hexToBytes('0xff'), hexToBytes(r.factory), hexToBytes(r.salt), hexToBytes(r.creation_hash))).slice(26)}`;
