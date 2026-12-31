// Reads what Foundry, Hardhat or solc wrote and finds what would go wrong before anything is sent.
import { readFileSync } from 'node:fs';
import { encodeArguments } from './abi.mjs';
import { hexToBytes, bytesToHex } from './bytes.mjs';

const MAX_RUNTIME = 24576, MAX_CREATION = 49152; // EIP-170, EIP-3860
const hexOf = (x) => { const h = typeof x === 'string' ? x : x?.object; return h ? (h.startsWith('0x') ? h : `0x${h}`) : null; };

export function readArtifact(path) {
  const j = JSON.parse(readFileSync(path, 'utf8')), evm = j.evm ?? {};
  const creation = hexOf(j.bytecode ?? evm.bytecode), runtime = hexOf(j.deployedBytecode ?? evm.deployedBytecode);
  if (!creation || creation === '0x') throw new Error(`${path} holds no bytecode. An interface or an abstract contract cannot be published.`);
  if (/__\$|__[A-Za-z]/.test(creation)) throw new Error('This contract needs a library that is not linked yet. Link it first, then come again.');
  if (!/^0x([0-9a-fA-F]{2})+$/.test(creation)) throw new Error('The bytecode is not readable.');
  const immutables = Object.values(j.deployedBytecode?.immutableReferences ?? evm.deployedBytecode?.immutableReferences ?? j.immutableReferences ?? {}).flat();
  return { name: j.contractName ?? path.split('/').pop().replace(/\.json$/, ''), abi: j.abi ?? [], creation: creation.toLowerCase(), runtime: runtime?.toLowerCase() ?? null, immutables };
}

/** Does the part that runs once, before the contract exists, ask who is calling? PUSH data is stepped over. */
export function constructorAsks(creation, runtime) {
  const code = hexToBytes(creation), start = runtime ? creation.indexOf(runtime.slice(2, 82)) : -1, end = start > 2 ? (start - 2) / 2 : code.length;
  const found = new Set();
  for (let i = 0; i < end; i++) { const op = code[i]; if (op === 0x33) found.add('msg.sender'); if (op === 0x32) found.add('tx.origin'); if (op >= 0x60 && op <= 0x7f) i += op - 0x5f; }
  return { found: [...found], sure: start > 2 };
}

export function withArguments(artifact, args = []) {
  const want = artifact.abi.find((x) => x.type === 'constructor')?.inputs ?? [];
  if (want.length !== args.length) throw new Error(want.length ? `The constructor wants ${want.length}: ${want.map((x) => `${x.type} ${x.name || ''}`.trim()).join(', ')}. You gave ${args.length}.` : `The constructor takes nothing, you gave ${args.length}.`);
  if (!want.length) return artifact.creation;
  return artifact.creation + bytesToHex(encodeArguments(want, args)).slice(2);
}

export function traps(artifact, init) {
  const out = [], asks = constructorAsks(artifact.creation, artifact.runtime), stop = (say) => out.push({ stop: true, say }), warn = (say) => out.push({ stop: false, say });
  if (asks.found.length) (asks.sure ? stop : warn)(`The constructor reads ${asks.found.join(' and ')}. Sent through the factory, msg.sender is the factory and not you: an owner set that way is lost for ever. Take the owner as a constructor argument instead.`);
  if (artifact.runtime && (artifact.runtime.length - 2) / 2 > MAX_RUNTIME) stop(`The contract has ${(artifact.runtime.length - 2) / 2} bytes, the chain takes ${MAX_RUNTIME}.`);
  if ((init.length - 2) / 2 > MAX_CREATION) stop(`Creating it takes ${(init.length - 2) / 2} bytes, the chain takes ${MAX_CREATION}.`);
  if (!artifact.runtime) warn('The file does not hold the finished code, so it cannot be compared byte for byte afterwards.');
  if (artifact.immutables.length) warn('It has values set at creation (immutable). They are left out when the code is compared.');
  return out;
}

/** The code on the chain against the code in the file. Places filled at creation are blanked on both sides. */
export function sameCode(onChain, artifact) {
  if (!artifact.runtime) return null;
  const blank = (h) => { const b = hexToBytes(h); for (const { start, length } of artifact.immutables) b.fill(0, start, start + length); return bytesToHex(b); };
  return onChain.length === artifact.runtime.length && blank(onChain) === blank(artifact.runtime);
}
