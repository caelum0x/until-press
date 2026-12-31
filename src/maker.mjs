// The birth certificate. The maker's key is post-quantum (ML-DSA-65, with an SLH-DSA key on 24 words). Two things name the maker:
// the contract's own address, because the number in it is made from the maker's key, and a seal over the record, kept by UNTIL's
// contract on X Layer. Neither can be added later by somebody else.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { hexToBytes, utf8Encode } from './bytes.mjs';
import { BOOK, bornOf, hash, judge, makerCode, makerSalt } from './judge.mjs';
import { rpc } from './rpc.mjs';
import * as until from './until.mjs';

const RELAY = process.env.PRESS_RELAY || 'https://until.ereboslab.com';
const HOME = process.env.PRESS_HOME || join(homedir(), '.until-press'), KEY = join(HOME, 'maker.json');
const read = (what, id) => rpc('eth_call', [{ to: BOOK, data: hash(utf8Encode(what)).slice(0, 10) + id.slice(2) }, 'latest']);
const words = (hex) => hex.slice(2).match(/.{64}/g) ?? [];
export { makerCode, makerSalt };

export function maker(name) {
  if (existsSync(KEY)) return until.importSigner(readFileSync(KEY, 'utf8'));
  const m = until.newSigner(String(name || 'a maker').slice(0, 60));
  mkdirSync(HOME, { recursive: true, mode: 0o700 }); writeFileSync(KEY, until.exportSigner(m), { mode: 0o600, flag: 'wx' });
  return m;
}
export const hasMaker = () => existsSync(KEY);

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

/** For anybody, for as long as the two files exist. */
export const check = async ({ record: path, certificate = `${path}.until` }) => judge(new Uint8Array(readFileSync(path)), JSON.parse(readFileSync(certificate, 'utf8')));
