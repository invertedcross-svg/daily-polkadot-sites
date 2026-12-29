// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// One Each: anyone gives things out, one to a person. Too many people is settled by a draw, and
// whoever missed out goes first the next time.
//
// Who can call what:
//   give     anyone. Says what, how many, where, who may take one, when the draw is, and whether it
//            repeats. The first round opens at once.
//   more     the giver. Adds to a round, before the draw or after it. It can never take away.
//   again    the giver. Opens the next round once the last one is drawn.
//   stop     the giver. Ends the repeating and calls off a round that has not been drawn.
//   join     anyone the round is for, once. After the draw, only while something is left over.
//   seal     anyone, once the time for joining is over. With enough for everyone there is no draw.
//            Otherwise it fixes a block that does not exist yet, and that block decides.
//   draw     anyone, once that block exists.
//   collect  the person who got one, standing at the counter. It works once.
//   pass     the person who got one. The next in line gets it.
//   post     the giver. The fingerprint of the sealed codes, one for each person who got one.
// There is no owner. Nobody can pick who gets one, the giver included.

/// The one call this contract makes to the personhood precompile, as Parity published it
/// (host-playground, evm/src/interfaces/IPersonhood.sol, Apache-2.0).
interface IPersonhood {
    struct ProofVerificationRequest {
        uint8 expectedStatus;
        bytes proof;
        bytes32 expectedAlias;
        uint32 ringIndex;
        bytes32 context;
        uint32 revision;
        bytes message;
    }

    function personhoodInfoByProof(ProofVerificationRequest calldata request) external view returns (bool ok);
}

contract OneEach {
    enum Who {
        Account, // one to an account: no proof
        Person, // the app has vouched for a real user (the lite ring)
        Scanned // the full check: a scan, and showing up again since (the full ring)

    }
    enum Phase {
        None,
        Open,
        Sealed,
        Drawn,
        Off
    }
    enum State {
        None,
        In,
        Passed,
        Collected
    }

    /// What the giver sets. All of it is theirs to choose.
    struct Offer {
        /// Who is giving, in their own words: nothing here checks it.
        string from;
        string what;
        string place;
        uint32 count;
        Who who;
        uint64 closesAt;
        uint32 every;
        uint8 shape;
        uint8 color;
    }

    struct Giveaway {
        address giver;
        Who who;
        /// The shape and the color the page draws it in. Nothing here depends on it.
        uint8 shape;
        uint8 color;
        /// Seconds between rounds, or 0 for one at a time.
        uint32 every;
        /// How many each new round starts with.
        uint32 count;
        uint32 rounds;
        string from;
        string what;
        string place;
    }

    struct Round {
        Phase phase;
        uint32 count;
        /// People in each part of the line: missed out last time, everyone else, came after the draw.
        uint32[3] size;
        uint32 passed;
        uint32 collected;
        uint64 closesAt;
        uint64 drawBlock;
        uint64 drawnAt;
        bytes32 seed;
        /// The fingerprint of the sealed codes, or 0.
        bytes32 codes;
    }

    struct Entry {
        address account;
        State state;
        /// Where a code for this person is sealed to.
        bytes32 box;
        /// The person, as only this site knows them: the proof's alias, or the account.
        bytes32 key;
    }

    /// What the page shows about one person in one round.
    struct Mine {
        State state;
        uint8 part;
        uint32 index;
        /// Place in line, from 1. 0 before the draw.
        uint32 rank;
        bool got;
        /// Missed out last time, so goes first in this one.
        bool first;
    }

    IPersonhood internal constant PERSONHOOD = IPersonhood(0x000000000000000000000000000000000a010000);
    uint32 public constant MOST = 100_000;
    uint64 public constant LONGEST = 100 days;

    /// Every proof is made for this site alone, so its alias means nothing anywhere else.
    bytes32 public immutable context;
    uint256 public total;

    mapping(uint256 => Giveaway) private gives;
    mapping(uint256 => mapping(uint256 => Round)) private rounds;
    mapping(uint256 => mapping(uint256 => mapping(uint256 => Entry[]))) private line; // id, round, part
    mapping(uint256 => mapping(uint256 => mapping(bytes32 => uint256))) private spotOf; // id, round, key: part << 32 | index + 1
    mapping(uint256 => mapping(address => bytes32)) private keyOf; // id, account: the key it last joined with
    mapping(uint256 => mapping(bytes32 => uint256)) private lastRound; // id, key
    mapping(address => uint256[]) private mine;

    event Given(uint256 indexed id, address indexed giver);
    event Opened(uint256 indexed id, uint256 round, uint32 count, uint64 closesAt);
    event More(uint256 indexed id, uint256 round, uint32 extra);
    event Joined(uint256 indexed id, uint256 round, address indexed account, bool first);
    event Sealed(uint256 indexed id, uint256 round, uint64 drawBlock);
    event Drawn(uint256 indexed id, uint256 round, bytes32 seed);
    event Collected(uint256 indexed id, uint256 round, address indexed account, uint32 rank);
    event Passed(uint256 indexed id, uint256 round, address indexed account);
    event Posted(uint256 indexed id, uint256 round, bytes32 codes);
    event Stopped(uint256 indexed id, uint256 round);

    error BadWords();
    error BadCount();
    error BadTime();
    error NoGiveaway();
    error NotYours();
    error NotOpen();
    error NotDrawn();
    error TooEarly(uint256 opensAt);
    error AlreadyIn();
    error NoneLeft();
    error NotAPerson();
    error NotIn();
    error DidNotGet();
    error AlreadyDone();

    constructor(bytes32 context_) {
        context = context_;
    }

    // ------------------------------------------------------------ the giver

    function give(Offer calldata o) external returns (uint256 id) {
        if (bytes(o.what).length == 0 || bytes(o.what).length > 60 || bytes(o.place).length > 120 || bytes(o.from).length > 40) revert BadWords();
        if (o.every != 0 && o.every < 1 hours) revert BadTime();
        id = ++total;
        Giveaway storage g = gives[id];
        (g.giver, g.who, g.shape, g.color) = (msg.sender, o.who, o.shape, o.color);
        (g.every, g.count) = (o.every, o.count);
        g.from = o.from;
        g.what = o.what;
        g.place = o.place;
        mine[msg.sender].push(id);
        emit Given(id, msg.sender);
        _start(id, g, o.count, o.closesAt);
    }

    function again(uint256 id, uint32 count, uint64 closesAt) external {
        Giveaway storage g = _yours(id);
        Phase p = rounds[id][g.rounds].phase;
        if (p != Phase.Drawn && p != Phase.Off) revert NotDrawn();
        g.count = count;
        _start(id, g, count, closesAt);
    }

    function more(uint256 id, uint256 round, uint32 extra) external {
        _yours(id);
        Round storage r = _round(id, round);
        if (r.phase == Phase.Off) revert NotOpen();
        if (extra == 0 || uint256(r.count) + extra > MOST) revert BadCount();
        r.count += extra;
        emit More(id, round, extra);
    }

    function stop(uint256 id) external {
        Giveaway storage g = _yours(id);
        g.every = 0;
        Round storage r = rounds[id][g.rounds];
        if (r.phase == Phase.Open) r.phase = Phase.Off;
        emit Stopped(id, g.rounds);
    }

    function post(uint256 id, uint256 round, bytes32 codes) external {
        _yours(id);
        Round storage r = _round(id, round);
        if (r.phase != Phase.Drawn) revert NotDrawn();
        r.codes = codes;
        emit Posted(id, round, codes);
    }

    // ------------------------------------------------------------ taking one

    /// `box` is the public key a code can be sealed to, or 0. `proof` is read only when the giveaway
    /// asks for a person, and its message is always the caller, so a copied proof is worth nothing.
    function join(uint256 id, uint256 round, bytes32 box, IPersonhood.ProofVerificationRequest memory proof) external {
        Giveaway storage g = _give(id);
        Round storage r = _round(id, round);
        bytes32 key = g.who == Who.Account ? bytes32(uint256(uint160(msg.sender))) : _person(g.who, proof);
        if (spotOf[id][round][key] != 0 || spotOf[id][round][keyOf[id][msg.sender]] != 0) revert AlreadyIn();
        uint256 part = 1;
        if (r.phase == Phase.Open) {
            if (block.timestamp >= r.closesAt) revert NotOpen();
            if (_missed(id, key, round)) part = 0;
        } else if (r.phase == Phase.Drawn) {
            if (left(id, round) == 0) revert NoneLeft();
            part = 2;
        } else {
            revert NotOpen();
        }
        if (keyOf[id][msg.sender] == 0 && msg.sender != g.giver) mine[msg.sender].push(id);
        keyOf[id][msg.sender] = key;
        // A round joined late must not hide what happened in a later one.
        if (round > lastRound[id][key]) lastRound[id][key] = round;
        line[id][round][part].push(Entry(msg.sender, State.In, box, key));
        spotOf[id][round][key] = (part << 32) | ++r.size[part];
        emit Joined(id, round, msg.sender, part == 0);
    }

    function collect(uint256 id, uint256 round) external {
        (Round storage r, Entry storage e, uint32 rank) = _got(id, round);
        e.state = State.Collected;
        r.collected++;
        emit Collected(id, round, msg.sender, rank);
    }

    function pass(uint256 id, uint256 round) external {
        (Round storage r, Entry storage e,) = _got(id, round);
        e.state = State.Passed;
        r.passed++;
        emit Passed(id, round, msg.sender);
    }

    // ------------------------------------------------------------ the draw

    function seal(uint256 id, uint256 round) external {
        Round storage r = _round(id, round);
        if (r.phase != Phase.Open) revert NotOpen();
        if (block.timestamp < r.closesAt) revert TooEarly(r.closesAt);
        if (uint256(r.size[0]) + r.size[1] <= r.count) {
            _drawn(id, round, r, bytes32(0));
        } else {
            r.phase = Phase.Sealed;
            _wait(id, round, r);
        }
    }

    function draw(uint256 id, uint256 round) external {
        Round storage r = _round(id, round);
        if (r.phase != Phase.Sealed) revert NotOpen();
        if (block.number <= r.drawBlock) revert TooEarly(r.drawBlock);
        bytes32 found = blockhash(r.drawBlock);
        // Nobody came for so long that the chain forgot the block. Another one is fixed.
        if (found == 0) _wait(id, round, r);
        else _drawn(id, round, r, keccak256(abi.encode(found, id, round)));
    }

    // ------------------------------------------------------------ views

    function giveaway(uint256 id) external view returns (Giveaway memory) {
        return _give(id);
    }

    function roundOf(uint256 id, uint256 round) external view returns (Round memory) {
        return _round(id, round);
    }

    /// How many a drawn round could still hand to someone who comes now.
    function left(uint256 id, uint256 round) public view returns (uint256) {
        Round storage r = _round(id, round);
        uint256 out = uint256(r.size[0]) + r.size[1] + r.size[2];
        uint256 cut = uint256(r.count) + r.passed;
        return cut > out ? cut - out : 0;
    }

    function mineIn(uint256 id, uint256 round, address who) external view returns (Mine memory m) {
        bytes32 key = keyOf[id][who];
        uint256 spot = key == 0 ? 0 : spotOf[id][round][key];
        if (spot == 0) {
            m.first = key != 0 && _missed(id, key, round);
            return m;
        }
        Entry storage e = line[id][round][spot >> 32][uint32(spot) - 1];
        // The same person from another account does not see it here.
        if (e.account != who) return m;
        Round storage r = rounds[id][round];
        (m.state, m.part, m.index, m.first) = (e.state, uint8(spot >> 32), uint32(spot) - 1, spot >> 32 == 0);
        if (r.phase == Phase.Drawn) {
            m.rank = _rank(r, m.part, m.index);
            m.got = m.rank <= uint256(r.count) + r.passed;
        }
    }

    /// The people in one part of the line, in the order they came, each with a place once it is drawn.
    function people(uint256 id, uint256 round, uint256 part, uint256 from, uint256 most)
        external
        view
        returns (Entry[] memory list, uint32[] memory ranks)
    {
        Round storage r = _round(id, round);
        Entry[] storage all = line[id][round][part];
        uint256 n = from >= all.length ? 0 : all.length - from;
        if (n > most) n = most;
        list = new Entry[](n);
        ranks = new uint32[](n);
        for (uint256 i = 0; i < n; i++) {
            list[i] = all[from + i];
            if (r.phase == Phase.Drawn) ranks[i] = _rank(r, uint8(part), uint32(from + i));
        }
    }

    /// The giveaways someone runs or has joined, newest first.
    function giveawaysOf(address who, uint256 skip, uint256 most) external view returns (uint256[] memory ids) {
        uint256 all = mine[who].length;
        uint256 n = skip >= all ? 0 : all - skip;
        if (n > most) n = most;
        ids = new uint256[](n);
        for (uint256 i = 0; i < n; i++) ids[i] = mine[who][all - 1 - skip - i];
    }

    /// Where the person at `index` of `n` lands: every place is taken exactly once, and which one
    /// depends on every bit of `seed`. A four-step Feistel network over the smallest square that holds
    /// n, walked until it lands inside (Black and Rogaway, "Ciphers with Arbitrary Finite Domains",
    /// 2002). So no one has to sort a crowd: each place is worked out alone, however many came.
    function placeOf(bytes32 seed, uint256 index, uint256 n) public pure returns (uint256) {
        if (n < 2) return index;
        uint256 side = n;
        for (uint256 next = (n + 1) / 2; next < side; next = (side + n / side) / 2) side = next;
        if (side * side < n) side++;
        do {
            (uint256 a, uint256 b) = (index / side, index % side);
            for (uint256 k = 0; k < 4; k++) (a, b) = (b, (a + uint256(keccak256(abi.encode(seed, k, b))) % side) % side);
            index = a * side + b;
        } while (index >= n);
        return index;
    }

    // ------------------------------------------------------------ inside

    function _start(uint256 id, Giveaway storage g, uint32 count, uint64 closesAt) private {
        if (count == 0 || count > MOST) revert BadCount();
        if (closesAt <= block.timestamp || closesAt > block.timestamp + LONGEST) revert BadTime();
        Round storage r = rounds[id][++g.rounds];
        (r.phase, r.count, r.closesAt) = (Phase.Open, count, closesAt);
        emit Opened(id, g.rounds, count, closesAt);
    }

    function _wait(uint256 id, uint256 round, Round storage r) private {
        r.drawBlock = uint64(block.number + 2);
        emit Sealed(id, round, r.drawBlock);
    }

    function _drawn(uint256 id, uint256 round, Round storage r, bytes32 seed) private {
        (r.phase, r.seed, r.drawnAt) = (Phase.Drawn, seed, uint64(block.timestamp));
        emit Drawn(id, round, seed);
        Giveaway storage g = gives[id];
        if (g.every == 0) return;
        // The next one, on the same rhythm. Times that went by while nobody drew are left out.
        uint256 gone = block.timestamp - r.closesAt;
        _start(id, g, g.count, uint64(r.closesAt + (gone / g.every + 1) * g.every));
    }

    function _rank(Round storage r, uint8 part, uint32 index) private view returns (uint32) {
        if (part == 2) return r.size[0] + r.size[1] + index + 1;
        uint256 at = r.seed == 0 ? index : placeOf(keccak256(abi.encode(r.seed, part)), index, r.size[part]);
        return uint32((part == 0 ? 0 : r.size[0]) + at + 1);
    }

    /// Whether this person was in line last time and went home without one.
    function _missed(uint256 id, bytes32 key, uint256 round) private view returns (bool) {
        uint256 last = lastRound[id][key];
        if (last == 0 || last >= round) return false;
        uint256 spot = spotOf[id][last][key];
        uint8 part = uint8(spot >> 32);
        Round storage r = rounds[id][last];
        if (r.phase == Phase.Off) return part == 0; // called off: the turn it promised still stands
        if (r.phase != Phase.Drawn || line[id][last][part][uint32(spot) - 1].state != State.In) return false;
        return _rank(r, part, uint32(spot) - 1) > uint256(r.count) + r.passed;
    }

    function _got(uint256 id, uint256 round) private view returns (Round storage r, Entry storage e, uint32 rank) {
        r = _round(id, round);
        if (r.phase != Phase.Drawn) revert NotDrawn();
        bytes32 key = keyOf[id][msg.sender];
        uint256 spot = key == 0 ? 0 : spotOf[id][round][key];
        if (spot == 0) revert NotIn();
        e = line[id][round][spot >> 32][uint32(spot) - 1];
        if (e.account != msg.sender) revert NotIn();
        if (e.state != State.In) revert AlreadyDone();
        rank = _rank(r, uint8(spot >> 32), uint32(spot) - 1);
        if (rank > uint256(r.count) + r.passed) revert DidNotGet();
    }

    function _person(Who who, IPersonhood.ProofVerificationRequest memory proof) private view returns (bytes32) {
        proof.expectedStatus = uint8(who);
        proof.context = context;
        proof.message = abi.encodePacked(msg.sender);
        if (proof.expectedAlias == 0) revert NotAPerson();
        try PERSONHOOD.personhoodInfoByProof(proof) returns (bool ok) {
            if (!ok) revert NotAPerson();
        } catch {
            revert NotAPerson();
        }
        return proof.expectedAlias;
    }

    function _give(uint256 id) private view returns (Giveaway storage g) {
        g = gives[id];
        if (g.giver == address(0)) revert NoGiveaway();
    }

    function _yours(uint256 id) private view returns (Giveaway storage g) {
        g = _give(id);
        if (msg.sender != g.giver) revert NotYours();
    }

    function _round(uint256 id, uint256 round) private view returns (Round storage r) {
        r = rounds[id][round];
        if (r.phase == Phase.None) revert NoGiveaway();
    }
}
