// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// One crossword at a time, sold by the person who made it.
//
// Who can call what, and what it changes:
// - publish: anyone. Adds a puzzle. Its price, its split, its file's fingerprint and its grid key
//   never change afterwards, for anybody.
// - buy: anyone but the maker and the helper, once per puzzle. Moves the whole price from the buyer
//   to the maker, less the helper's share, which goes to the helper. This contract never holds CASH.
// - sign: a buyer, once per puzzle. Adds a name to the finishers. It needs a signature made by the
//   key that only the finished grid gives (see `grid` below).
// - shelve: the maker. Takes a puzzle off sale or puts it back. Buyers keep what they opened.
// There is no owner.
//
// `lockKey` opens the rest of the puzzle's file. keyOf gives it to people who may have it, but
// everything a chain stores can be read by somebody who digs for it: this is a shop door, not a safe.

/// The part of CASH's ERC20 address this contract uses.
interface ICash {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract FiftyAcross {
    struct Draft {
        string title;
        string by;
        /// The file's fingerprint (blake2b-256): the content ID on Bulletin is made from it.
        bytes32 file;
        bytes32 lockKey;
        /// The address of the key that the finished grid gives. Signing with it shows the grid is
        /// finished without showing a letter of it.
        address grid;
        /// CASH units, 6 decimals.
        uint64 price;
        /// Someone who gets `share` of every sale, or the zero address.
        address helper;
        uint64 share;
    }

    struct Puzzle {
        address maker;
        uint64 price;
        bool shelved;
        address helper;
        uint64 share;
        address grid;
        uint32 sold;
        uint32 finished;
        uint64 published;
        bytes32 file;
        string title;
        string by;
    }

    struct Finisher {
        address who;
        uint64 opened;
        uint64 finished;
        /// Letters the solver had shown to them, by their own app's count.
        uint16 shown;
        string name;
    }

    uint64 public constant MIN_PRICE = 10_000; // 1 cent
    uint64 public constant MAX_PRICE = 20_000_000; // $20
    uint256 public constant MAX_TITLE = 48;
    uint256 public constant MAX_NAME = 32;

    /// Passed in, so tests can use a mock token. On Paseo: 0x02faf21d00000000000000000000000001200000.
    ICash public immutable cash;
    uint256 public puzzleCount;
    /// When an account opened a puzzle, in seconds. 0 when it has not.
    mapping(uint256 id => mapping(address who => uint256 at)) public openedAt;

    mapping(uint256 id => Puzzle) private puzzles;
    mapping(uint256 id => bytes32) private lockKeys;
    mapping(uint256 id => Finisher[]) private lists;
    mapping(uint256 id => mapping(address who => bool)) public signed;
    mapping(address who => uint256[]) private openedBy;
    mapping(address who => uint256[]) private madeBy;

    event Published(uint256 indexed id, address indexed maker, string title, uint64 price);
    event Opened(uint256 indexed id, address indexed who, uint64 price);
    event Signed(uint256 indexed id, address indexed who, string name, uint256 place);
    event Shelved(uint256 indexed id, bool shelved);

    error BadTitle();
    error BadPrice();
    error BadShare();
    error BadFile();
    error BadName();
    error NoSuchPuzzle();
    error OffTheShelf();
    error YoursAlready();
    error NoCash();
    error NotOpened();
    error NotYours();
    error SignedAlready();
    error GridNotFinished();

    constructor(ICash cash_) {
        cash = cash_;
    }

    /// Puts a puzzle on sale. Returns its number, from 1.
    function publish(Draft calldata d) external returns (uint256 id) {
        if (!_fits(d.title, MAX_TITLE) || !_fits(d.by, MAX_NAME)) revert BadTitle();
        if (d.price < MIN_PRICE || d.price > MAX_PRICE) revert BadPrice();
        if (d.helper == address(0) ? d.share != 0 : (d.share == 0 || d.share >= d.price || d.helper == msg.sender)) revert BadShare();
        if (d.file == 0 || d.lockKey == 0 || d.grid == address(0)) revert BadFile();
        id = ++puzzleCount;
        Puzzle storage p = puzzles[id];
        (p.maker, p.price, p.helper, p.share) = (msg.sender, d.price, d.helper, d.share);
        (p.grid, p.published, p.file) = (d.grid, uint64(block.timestamp), d.file);
        (p.title, p.by) = (d.title, d.by);
        lockKeys[id] = d.lockKey;
        madeBy[msg.sender].push(id);
        emit Published(id, msg.sender, d.title, d.price);
    }

    /// Opens the rest of a puzzle for the caller. The caller must have allowed this contract to
    /// move the price in CASH.
    function buy(uint256 id) external {
        Puzzle storage p = _puzzle(id);
        if (p.shelved) revert OffTheShelf();
        if (openedAt[id][msg.sender] != 0 || msg.sender == p.maker || msg.sender == p.helper) revert YoursAlready();
        openedAt[id][msg.sender] = block.timestamp;
        openedBy[msg.sender].push(id);
        p.sold++;
        emit Opened(id, msg.sender, p.price);
        _pay(p.maker, p.price - p.share);
        if (p.share != 0) _pay(p.helper, p.share);
    }

    /// Puts the caller's name on the finishers' list. `v`, `r` and `s` sign `toSign(id, caller)`
    /// with the finished grid's key.
    function sign(uint256 id, string calldata name, uint16 shown, uint8 v, bytes32 r, bytes32 s) external {
        Puzzle storage p = _puzzle(id);
        uint256 opened = openedAt[id][msg.sender];
        if (opened == 0) revert NotOpened();
        if (signed[id][msg.sender]) revert SignedAlready();
        if (!_fits(name, MAX_NAME)) revert BadName();
        if (ecrecover(toSign(id, msg.sender), v, r, s) != p.grid) revert GridNotFinished();
        signed[id][msg.sender] = true;
        p.finished++;
        lists[id].push(Finisher(msg.sender, uint64(opened), uint64(block.timestamp), shown, name));
        emit Signed(id, msg.sender, name, p.finished);
    }

    function shelve(uint256 id, bool shelved) external {
        Puzzle storage p = _puzzle(id);
        if (msg.sender != p.maker) revert NotYours();
        p.shelved = shelved;
        emit Shelved(id, shelved);
    }

    // ------------------------------------------------------------------ views

    /// What a finished grid signs. It names the account, so a signature seen on its way cannot be
    /// used by anyone else.
    function toSign(uint256 id, address who) public view returns (bytes32) {
        return keccak256(abi.encode("Fifty Across", address(this), id, who));
    }

    function puzzle(uint256 id) external view returns (Puzzle memory) {
        return _puzzle(id);
    }

    /// Up to `max` puzzles, newest first, starting `skip` from the newest, with their numbers.
    function newest(uint256 skip, uint256 max) external view returns (uint256[] memory ids, Puzzle[] memory found) {
        uint256 left = puzzleCount > skip ? puzzleCount - skip : 0;
        uint256 n = left < max ? left : max;
        ids = new uint256[](n);
        found = new Puzzle[](n);
        for (uint256 i = 0; i < n; i++) {
            ids[i] = left - i;
            found[i] = puzzles[left - i];
        }
    }

    /// The key to the rest of the file, for someone who opened, made or helped with the puzzle.
    function keyOf(uint256 id, address who) external view returns (bytes32) {
        Puzzle storage p = _puzzle(id);
        if (openedAt[id][who] == 0 && who != p.maker && who != p.helper) revert NotOpened();
        return lockKeys[id];
    }

    /// Up to `max` finishers, in the order they finished, starting at `from`.
    function finishers(uint256 id, uint256 from, uint256 max) external view returns (Finisher[] memory out) {
        Finisher[] storage all = lists[id];
        uint256 left = all.length > from ? all.length - from : 0;
        out = new Finisher[](left < max ? left : max);
        for (uint256 i = 0; i < out.length; i++) out[i] = all[from + i];
    }

    /// The puzzles an account opened, and the ones it made, oldest first.
    function shelfOf(address who) external view returns (uint256[] memory opened, uint256[] memory made) {
        return (openedBy[who], madeBy[who]);
    }

    // ------------------------------------------------------------------ inside

    function _puzzle(uint256 id) private view returns (Puzzle storage p) {
        p = puzzles[id];
        if (p.maker == address(0)) revert NoSuchPuzzle();
    }

    function _fits(string calldata s, uint256 max) private pure returns (bool) {
        return bytes(s).length != 0 && bytes(s).length <= max;
    }

    /// Moves CASH from the caller and checks that it arrived. A token that reverts, answers false,
    /// answers nothing, or moves less must not count.
    function _pay(address to, uint256 amount) private {
        uint256 before = cash.balanceOf(to);
        (bool ok, bytes memory out) = address(cash).call(abi.encodeCall(ICash.transferFrom, (msg.sender, to, amount)));
        if (!ok || out.length != 32 || abi.decode(out, (uint256)) != 1 || cash.balanceOf(to) != before + amount) revert NoCash();
    }
}
