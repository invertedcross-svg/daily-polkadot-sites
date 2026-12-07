// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Smoke-test contract for the contracts pipeline: a public counter per topic.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract Tally {
    mapping(bytes32 => uint256) public count;

    event Counted(bytes32 indexed topic, address indexed by, uint256 total);

    function bump(bytes32 topic) external returns (uint256 total) {
        total = ++count[topic];
        emit Counted(topic, msg.sender, total);
    }
}
