# until-press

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

## Limits, plainly

X Layer's main network only. Foundry, Hardhat and solc files. The comparison says that the code is the same, not that the code is good. This tool is not audited, and not made by OKX. It was made for [UNTIL](https://until.ereboslab.com), which seals letters and papers with signatures made to outlast quantum computers.

`node test/try.mjs` runs 32 checks on a local chain, with contracts that would go wrong. It needs Foundry.
