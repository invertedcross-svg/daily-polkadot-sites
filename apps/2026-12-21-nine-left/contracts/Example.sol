// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// EXAMPLE, replace it: a jar that holds CASH. Anyone puts some in, and takes only their own out.
// It shows the rules every contract here follows: no owner, custom errors, an event per change,
// CASH pulled through the token's address, state changed before CASH moves, no loop over people.

/// The part of CASH's ERC20 address this contract uses.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract Example {
    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;
    uint256 public total;
    mapping(address => uint256) public held;

    event Put(address indexed who, uint256 amount);
    event Taken(address indexed who, uint256 amount);

    error NothingToPut();
    error NothingToTake();
    error NoCash();
    error TransferFailed();

    constructor(ICash cash_) {
        cash = cash_;
    }

    /// Puts `amount` CASH units in. The sender must have allowed this contract to take them.
    function put(uint256 amount) external {
        if (amount == 0) revert NothingToPut();
        held[msg.sender] += amount;
        total += amount;
        uint256 before = cash.balanceOf(address(this));
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, address(this), amount)))) revert NoCash();
        // A token that answers "true" and moves nothing must not count.
        if (cash.balanceOf(address(this)) != before + amount) revert NoCash();
        emit Put(msg.sender, amount);
    }

    /// Takes out everything the sender holds.
    function take() external {
        uint256 amount = held[msg.sender];
        if (amount == 0) revert NothingToTake();
        held[msg.sender] = 0;
        total -= amount;
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, amount)))) revert TransferFailed();
        emit Taken(msg.sender, amount);
    }

    /// False when the token reverts, answers false, or answers nothing.
    function _call(bytes memory data) private returns (bool) {
        (bool ok, bytes memory out) = address(cash).call(data);
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
