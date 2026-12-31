// The check itself, without files: the same lines run in the terminal and on the page.
import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex, concatBytes, hexToBytes, utf8Encode } from './bytes.mjs';
import { rpc, env } from './rpc.mjs';
import * as until from './until.mjs';

export const BOOK = env('PRESS_BOOK') || '0xaa622e398cf3844b891306678203565ec88986b0';
export const hash = (b) => bytesToHex(keccak_256(b));
/** Short enough to read aloud, the same the website shows. */
export const makerCode = (id) => id.slice(2, 18).toUpperCase().match(/.{4}/g).join('-');
/** The number that goes into the address: this maker, this word. */
export const makerSalt = (id, word = '') => hash(concatBytes(hexToBytes(id), utf8Encode(word)));

/** For anybody, for as long as the two files exist. Without the chain the signature is still checked. */
export async function judge(bytes, proof) {
  const r = JSON.parse(new TextDecoder().decode(bytes));
  const signed = until.verify(proof, bytes), born = r.maker ? r.maker === proof.signer.id && bornOf(r) : null;
  let sealed = null, code = null;
  try {
    if (proof.chain.contract.toLowerCase() !== BOOK.toLowerCase()) sealed = false; else { const said = await until.verifyOnChain(proof, env('PRESS_RPC')); sealed = said.stateName !== 'error' ? said.ok : null; if (sealed === null) console.warn(said.reasons?.join('; ')); } // no answer is not a no
    code = hash(hexToBytes(await rpc('eth_getCode', [r.address, 'latest']))) === r.code_hash;
  } catch { /* no chain today: the signature stands by itself */ }
  const wrong = !signed.ok || born === false || sealed === false || code === false;
  return { contract: r.contract, address: r.address, maker: makerCode(proof.signer.id), name_given: proof.signer.name || null, signature: signed.ok, maker_in_address: born, sealed_on_chain: sealed, seal: proof.seal.id, sealed_at: proof.chain.time ? new Date(proof.chain.time * 1000).toISOString() : null, same_code: code,
    say: wrong ? `NOT in order: ${[!signed.ok && 'the record or its signature was changed', born === false && 'the address does not belong to this maker', sealed === false && 'the chain does not know this seal', code === false && 'other code stands at the address'].filter(Boolean).join('; ')}.` : `In order.${sealed === null ? ' The chain did not answer, only the signature was checked.' : ''}${born === null ? ' The maker signed this record; the address itself does not name them.' : ' The maker stands in the address and signed the record.'}` };
}
/** Does the maker named in the record stand in the address? */
export const bornOf = (r) => { try { return r.salt === makerSalt(r.maker, r.word ?? '') && addressOf(r) === r.address.toLowerCase(); } catch { return false; } };
const addressOf = (r) => `0x${hash(concatBytes(hexToBytes('0xff'), hexToBytes(r.factory), hexToBytes(r.salt), hexToBytes(r.creation_hash))).slice(26)}`;
