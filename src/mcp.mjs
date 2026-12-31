// The Model Context Protocol over standard input and output: one JSON message a line. No framework.
import { createInterface } from 'node:readline';
import { look, send, prove, walletState, clean } from './press.mjs';
import { certify, check } from './maker.mjs';

const file = { type: 'string', description: 'Path of the compiled contract: Foundry out/X.sol/X.json, Hardhat artifacts/.../X.json or solc output' };
const args = { type: 'array', description: 'Constructor arguments in order. Large numbers as text.', items: {} }, salt = { type: 'string', description: 'A word; another word gives another address. Leave out for the first time.' };
const certificate = { type: 'boolean', description: 'true: the maker\'s post-quantum key goes into the address and UNTIL seals the birth. Offer it. Use the same value for look and send.' }, maker_name = { type: 'string', description: 'The name the maker wants to be known by. Public for ever, so ask.' }, record = { type: 'string', description: 'The record press_send wrote, press/X-1a2b3c4d.json' };
const TOOLS = {
  press_look: { run: async (a) => clean(await look(a)), annotations: { readOnlyHint: true }, description: 'Before publishing a contract on X Layer: says the exact address it will get, its size, whether the chain would take it, and the traps (such as an owner that would be lost). Changes nothing. Always first.', inputSchema: { type: 'object', properties: { artifact: file, args, salt, certificate, maker_name }, required: ['artifact'] } },
  press_send: { run: send, annotations: { destructiveHint: true, idempotentHint: true }, description: 'Publishes the contract on the X Layer main network through the person\'s own OKX wallet, at no gas cost, then compares every byte. PERMANENT: it can never be deleted. Show the person the address, the contract and the traps from press_look, and call this only after they clearly said yes, with the yes_code of press_look.', inputSchema: { type: 'object', properties: { artifact: file, args, salt, certificate, maker_name, yes: { type: 'string', description: 'yes_code from press_look, given after the person said yes' } }, required: ['artifact', 'yes'] } },
  press_prove: { run: prove, annotations: { readOnlyHint: true }, description: 'Is the code at this X Layer address the code of this file, byte for byte? Needs no wallet.', inputSchema: { type: 'object', properties: { artifact: file, address: { type: 'string' } }, required: ['artifact', 'address'] } },
  press_certify: { run: certify, annotations: { idempotentHint: true }, description: 'Seals the record of a contract that already stands: a birth certificate signed with the maker\'s post-quantum key and kept on X Layer. Permanent and public (a fingerprint and the name). Ask first.', inputSchema: { type: 'object', properties: { record, name: maker_name }, required: ['record'] } },
  press_check: { run: check, annotations: { readOnlyHint: true }, description: 'Checks a birth certificate: who made this contract, when it was sealed, is the code still the same.', inputSchema: { type: 'object', properties: { record }, required: ['record'] } },
  press_wallet: { run: walletState, annotations: { readOnlyHint: true }, description: 'Is the OKX wallet installed and signed in? If not, says what the person has to do. Never ask the person for the sign-in code.', inputSchema: { type: 'object', properties: {} } },
};
const say = (m) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);

createInterface({ input: process.stdin }).on('line', async (line) => {
  let m; try { m = JSON.parse(line); } catch { return say({ id: null, error: { code: -32700, message: 'not JSON' } }); }
  if (m.id === undefined) return;
  if (m.method === 'initialize') return say({ id: m.id, result: { protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'until-press', version: '0.2.0' }, instructions: 'Puts contracts on X Layer for free. Order: press_look, then the person\'s yes, then press_send. Compile first (forge build). Publishing is permanent.' } });
  if (m.method === 'ping') return say({ id: m.id, result: {} });
  if (m.method === 'tools/list') return say({ id: m.id, result: { tools: Object.entries(TOOLS).map(([name, { run, ...t }]) => ({ name, ...t })) } });
  if (m.method !== 'tools/call') return say({ id: m.id, error: { code: -32601, message: `no ${m.method}` } });
  const tool = TOOLS[m.params?.name];
  if (!tool) return say({ id: m.id, error: { code: -32602, message: `no tool ${m.params?.name}` } });
  try { say({ id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(await tool.run(m.params.arguments ?? {}), null, 1) }] } }); }
  catch (e) { say({ id: m.id, result: { isError: true, content: [{ type: 'text', text: e.message }] } }); }
});
