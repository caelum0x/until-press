// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
contract LostOwner { address public owner; constructor() { owner = msg.sender; } }
contract GivenOwner { address public owner; uint256 public cap; string public title; constructor(address o, uint256 c, string memory t) { owner = o; cap = c; title = t; } }
contract FixedAtBirth { uint256 public immutable born; address public immutable who; constructor(address w) { born = block.number; who = w; } }
contract RefusesToBeBorn { constructor(uint256 n) { require(n > 10, "too small"); } }
contract AsksLater { mapping(address => uint256) public seen; function hello() external { seen[msg.sender]++; } }
interface OnlyWords { function a() external; }
