// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// Finished things whose cost is split by everyone who uses them.
//
// A maker posts a file with what it cost to make. The first people to join pay the asking share each,
// straight to the maker, until the cost is covered. From then on each new person pays an equal share
// of the same cost, and that money goes back to the people before them, so everyone has always paid
// the same. When a share is down to 50 cents the thing is free for everybody.
//
// Who can call what, and what it changes:
//   post      anyone. Its cost, share and file never change afterwards, for anybody.
//   join      anyone but the maker, once per post. Pays share() and gets the key to the file.
//   collect   anyone, for themselves: the money that came back to them, from up to 40 posts at once.
//   doubt     someone who joined: says the file is not what was shown, or takes that back.
//   close     the maker. Nobody new can join. Those who did keep the key and what comes back.
// Nobody has special powers, and the maker can never receive more than the cost they posted.
//
// The key opens the file. keyOf gives it to people who may have it, but everything a chain stores can
// be read by somebody who digs for it: this is a shop door, not a safe.

/// The part of CASH's ERC20 address this contract uses.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

contract GoingDutch {
    /// A share this small ends the paying: 50 cents.
    uint128 public constant FREE_AT = 500_000;
    /// The asking share: $1 to $25.
    uint128 public constant MIN_ASK = 1_000_000;
    uint128 public constant MAX_ASK = 25_000_000;
    /// How many people cover the cost: 1 to 500.
    uint32 public constant MAX_FIRST = 500;

    struct Draft {
        string title;
        string by;
        string what; // one line on what is in the file
        string bill; // what the cost is made of, in the maker's words
        uint128 ask;
        uint32 first; // ask * first is the cost
        bytes32 file; // the file's fingerprint (blake2b-256)
        bytes32 key;
    }

    struct Post {
        address maker;
        uint64 at;
        uint32 first;
        uint32 count; // people in
        uint32 doubts;
        bool closed;
        uint128 ask;
        bytes32 file;
        string title;
        string by;
        string what;
        string bill;
    }

    struct Person {
        address who;
        uint64 at;
        uint128 paid;
        string name;
    }

    struct Stand {
        bool joined;
        bool doubts;
        uint128 paid;
        uint128 taken;
    }

    ICash public immutable cash;
    Post[] private _posts; // ids start at 1
    mapping(uint32 => bytes32) private _keys;
    mapping(uint32 => Person[]) private _people;
    mapping(uint32 => mapping(address => Stand)) private _stand;
    mapping(address => uint32[]) private _joined;
    mapping(address => uint32[]) private _made;

    event Posted(uint32 indexed id, address indexed maker, uint128 cost);
    event Joined(uint32 indexed id, address indexed who, uint128 paid, uint128 share, uint32 count);
    event Freed(uint32 indexed id);
    event Collected(address indexed who, uint256 amount);
    event Doubted(uint32 indexed id, address indexed who, bool doubts);
    event Closed(uint32 indexed id);

    error BadText();
    error BadShare();
    error BadFile();
    error NoSuchPost();
    error NotYours();
    error YoursAlready();
    error AlreadyIn();
    error NotIn();
    error IsFree();
    error IsClosed();
    error ShareMoved();
    error NothingBack();
    error TooMany();
    error NoCash();
    error TransferFailed();

    constructor(ICash cash_) {
        cash = cash_;
        _posts.push();
    }

    // ------------------------------------------------------------ the maker

    function post(Draft calldata d) external returns (uint32 id) {
        _text(d.title, 48);
        _text(d.by, 24);
        _text(d.what, 90);
        _text(d.bill, 200);
        if (d.ask < MIN_ASK || d.ask > MAX_ASK || d.first == 0 || d.first > MAX_FIRST) revert BadShare();
        if (d.file == 0 || d.key == 0) revert BadFile();
        id = uint32(_posts.length);
        Post storage p = _posts.push();
        p.maker = msg.sender;
        p.at = uint64(block.timestamp);
        p.first = d.first;
        p.ask = d.ask;
        p.file = d.file;
        p.title = d.title;
        p.by = d.by;
        p.what = d.what;
        p.bill = d.bill;
        _keys[id] = d.key;
        _made[msg.sender].push(id);
        emit Posted(id, msg.sender, d.ask * d.first);
    }

    function close(uint32 id) external {
        Post storage p = _post(id);
        if (p.maker != msg.sender) revert NotYours();
        if (p.closed) revert IsClosed();
        p.closed = true;
        emit Closed(id);
    }

    // ------------------------------------------------------------ the people who use it

    /// Joins the split. `most` is what the person saw: if the share went up since, nothing happens.
    /// It can only go down, so this guards against joining the wrong thing.
    function join(uint32 id, string calldata name, uint128 most) external returns (uint128 paid) {
        Post storage p = _post(id);
        if (p.closed) revert IsClosed();
        if (_isFree(p)) revert IsFree();
        if (p.maker == msg.sender) revert YoursAlready();
        Stand storage s = _stand[id][msg.sender];
        if (s.joined) revert AlreadyIn();
        _text(name, 24);
        uint32 n = p.count + 1;
        paid = _share(p, n);
        if (paid > most) revert ShareMoved();
        p.count = n;
        s.joined = true;
        s.paid = paid;
        _people[id].push(Person(msg.sender, uint64(block.timestamp), paid, name));
        _joined[msg.sender].push(id);
        _pull(n <= p.first ? p.maker : address(this), paid);
        emit Joined(id, msg.sender, paid, _share(p, n), n);
        if (_isFree(p)) emit Freed(id);
    }

    /// Sends the caller everything that came back to them from these posts.
    function collect(uint32[] calldata ids) external returns (uint256 total) {
        if (ids.length > 40) revert TooMany();
        for (uint256 i; i < ids.length; ++i) {
            uint128 some = _back(ids[i], msg.sender);
            _stand[ids[i]][msg.sender].taken += some;
            total += some;
        }
        if (total == 0) revert NothingBack();
        if (!_call(abi.encodeCall(ICash.transfer, (msg.sender, total)))) revert TransferFailed();
        emit Collected(msg.sender, total);
    }

    function doubt(uint32 id, bool doubts) external {
        Post storage p = _post(id);
        Stand storage s = _stand[id][msg.sender];
        if (!s.joined) revert NotIn();
        if (s.doubts == doubts) return;
        s.doubts = doubts;
        if (doubts) p.doubts += 1;
        else p.doubts -= 1;
        emit Doubted(id, msg.sender, doubts);
    }

    // ------------------------------------------------------------ views

    function postCount() external view returns (uint256) {
        return _posts.length - 1;
    }

    /// A post, what the next person would pay, and whether it is free.
    function get(uint32 id) external view returns (Post memory p, uint128 next, bool free) {
        p = _post(id);
        next = _share(_posts[id], p.count + 1);
        free = _isFree(_posts[id]);
    }

    /// Newest first.
    function shelf(uint256 skip, uint256 max) external view returns (uint32[] memory ids, Post[] memory list) {
        uint256 all = _posts.length - 1;
        uint256 n = all > skip ? all - skip : 0;
        if (n > max) n = max;
        ids = new uint32[](n);
        list = new Post[](n);
        for (uint256 i; i < n; ++i) {
            ids[i] = uint32(all - skip - i);
            list[i] = _posts[ids[i]];
        }
    }

    /// Newest first.
    function people(uint32 id, uint256 skip, uint256 max) external view returns (Person[] memory list) {
        Person[] storage all = _people[id];
        uint256 n = all.length > skip ? all.length - skip : 0;
        if (n > max) n = max;
        list = new Person[](n);
        for (uint256 i; i < n; ++i) list[i] = all[all.length - 1 - skip - i];
    }

    /// What someone paid for a post, and what has come back and not been collected.
    function standing(uint32 id, address who) external view returns (Stand memory s, uint128 back) {
        s = _stand[id][who];
        back = _back(id, who);
    }

    function joinedBy(address who) external view returns (uint32[] memory) {
        return _joined[who];
    }

    function madeBy(address who) external view returns (uint32[] memory) {
        return _made[who];
    }

    /// The key to the file, for the maker, for people who joined, and for everybody once it is free.
    function keyOf(uint32 id, address who) external view returns (bytes32) {
        Post storage p = _post(id);
        if (p.maker != who && !_stand[id][who].joined && !_isFree(p)) revert NotIn();
        return _keys[id];
    }

    // ------------------------------------------------------------ inside

    /// What each of `n` people has paid once everything is even. Rounded up, so that what goes back
    /// is never more than what came in.
    function _share(Post storage p, uint32 n) private view returns (uint128) {
        if (n <= p.first) return p.ask;
        uint256 cost = uint256(p.ask) * p.first;
        return uint128((cost + n - 1) / n);
    }

    function _isFree(Post storage p) private view returns (bool) {
        return p.count > p.first && _share(p, p.count) <= FREE_AT;
    }

    function _back(uint32 id, address who) private view returns (uint128) {
        Stand storage s = _stand[id][who];
        if (!s.joined) return 0;
        Post storage p = _posts[id];
        return s.paid - _share(p, p.count) - s.taken;
    }

    function _post(uint32 id) private view returns (Post storage) {
        if (id == 0 || id >= _posts.length) revert NoSuchPost();
        return _posts[id];
    }

    function _text(string calldata s, uint256 max) private pure {
        uint256 n = bytes(s).length;
        if (n == 0 || n > max) revert BadText();
    }

    function _pull(address to, uint128 amount) private {
        uint256 before = cash.balanceOf(to);
        if (!_call(abi.encodeCall(ICash.transferFrom, (msg.sender, to, amount)))) revert NoCash();
        if (cash.balanceOf(to) != before + amount) revert NoCash();
    }

    /// False when the token reverts, answers false, or answers nothing.
    function _call(bytes memory data) private returns (bool) {
        (bool ok, bytes memory out) = address(cash).call(data);
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
