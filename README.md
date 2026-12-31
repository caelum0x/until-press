# until-press

[![Your contract on X Layer, for free](site/card.png)](https://press.ereboslab.com)

**[press.ereboslab.com](https://press.ereboslab.com)**: check a real certificate in your browser, then forge it. [The film, 36 seconds](https://press.ereboslab.com/film.mp4).

**Puts your contract on X Layer for free, tells you its address before it exists, and compares every byte after.** For people, for Claude and for Codex.

    claude mcp add until-press -- npx -y github:caelum0x/until-press mcp
    codex mcp add until-press -- npx -y github:caelum0x/until-press mcp

Then say: *"put this contract on X Layer"*. Your agent compiles it, looks for traps, shows you the address and asks. You say yes. It stands.

Without an agent:

    npx github:caelum0x/until-press look out/Thing.sol/Thing.json
    npx github:caelum0x/until-press send out/Thing.sol/Thing.json --yes CODE

## Why it costs nothing

The call is sent by **your own** [OKX Agentic Wallet](https://web3.okx.com/onchainos), and OKX charges that wallet no gas on X Layer. Our first contract used 3,385,753 gas at a price of 0, from a wallet that held 0 OKB before and after: [look at it](https://www.okx.com/web3/explorer/xlayer/tx/0x81214712fde47f4c7fd2f76d1b1b88d134e8327aedae68e558193e1973c7c8da). OKX decides how long that stays so, and how much one wallet may send; we found no published limit.

You need that wallet's program once, and to sign in once with your email. Your agent never sees the code from the mail and should never ask for it.

## What it does before anything is sent

- **Finds the owner that would be lost.** The contract is created by a public factory, so in a constructor `msg.sender` is the factory and not you. `Ownable(msg.sender)` would give your contract to nobody, for ever. It stops there and says what to write instead.
- **Asks the real chain** whether the constructor would go through, and says the gas.
- **Says the address.** It follows from the code, so it is the same whoever sends.
- Names missing constructor arguments, unlinked libraries, contracts that are too large.
- **Gives a yes code.** Nothing is sent without it, so an agent that has not looked, or made up a yes, is turned away. A contract can never be deleted.

## What it does afterwards

Compares the code on the chain with your file, byte for byte, and writes a small record into `press/`. Anybody can repeat that later without a wallet:

    npx github:caelum0x/until-press prove out/Thing.sol/Thing.json 0xADDRESS

## A birth certificate that is made to last

    npx github:caelum0x/until-press look out/Thing.sol/Thing.json --certificate --name "Ada"
    npx github:caelum0x/until-press send out/Thing.sol/Thing.json --certificate --yes CODE

Who made this contract? Today a wallet says so, with a signature that the [American standards office](https://doi.org/10.6028/NIST.IR.8547) gives up after 2030. With `--certificate` two things name the maker, and nobody can add either of them later:

1. **The address.** The number that goes into it is made from the maker's post-quantum key (ML-DSA-65). Another maker, another address.
2. **A seal.** The record is signed with that key, and [UNTIL](https://github.com/caelum0x/until)'s contract on X Layer keeps its fingerprint and the time.

Anybody checks it with the two small files, also without the chain and without us. In the terminal, or by dropping both on the [page](https://press.ereboslab.com):

    npx github:caelum0x/until-press check press/Thing-1a2b3c4d.json

The first contract born with one is [`Hello2027`](examples/src/Hello2027.sol), put up in the first night of 2027 ([look at it](https://www.okx.com/web3/explorer/xlayer/tx/0xf045b12cf341f9758ecdb37de33787934f0da262356bdf868c0101d098307482)). Its record and seal lie in [`examples/`](examples), beside those of UNTIL's own contract, which was sealed after it stood. The pattern on the paper is drawn from the address: one other digit, another drawing.

The maker's key lies in `~/.until-press`, readable by you alone. `until-press maker --words` shows its 24 words once you ask, for paper. A contract that stands already can be sealed too (`prove --write`, then `certify`); the check then says that the address itself does not name the maker. A name is what somebody typed, not who they are.

## Limits, plainly

X Layer's main network only. Foundry, Hardhat and solc files. The comparison says that the code is the same, not that the code is good. This tool is not audited, and not made by OKX. It was made for [UNTIL](https://until.ereboslab.com), which seals letters and papers with signatures made to outlast quantum computers.

`node test/try.mjs` runs 32 checks on a local chain, with contracts that would go wrong. `node test/birth.mjs` runs 14 more, with thieves who want to be the maker. They need Foundry.
