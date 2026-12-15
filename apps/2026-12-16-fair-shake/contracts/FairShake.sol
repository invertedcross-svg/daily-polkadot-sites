// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// The personhood precompile's proof check, as published in Parity's host-playground
/// (evm/src/interfaces/IPersonhood.sol, Apache-2.0, Parity Technologies), trimmed to the
/// one call Fair Shake makes.
interface IPersonhood {
    struct ProofVerificationRequest {
        uint8 expectedStatus; // 1 = Lite, 2 = Full
        bytes proof; // SCALE-encoded ring-VRF proof
        bytes32 expectedAlias; // the alias the proof must derive in `context`
        uint32 ringIndex;
        bytes32 context;
        uint32 revision;
        bytes message; // bound into the proof; we force it to the caller's address
    }

    function personhoodInfoByProof(ProofVerificationRequest calldata request) external view returns (bool ok);
}

/// Fair Shake: fair sign-ups for weekly drop-in team games.
///
/// Instead of a sign-up sheet that fills in seconds, entries stay open until a deadline and
/// then one draw decides the places. The order is: whoever has missed the most weeks of this
/// game goes first, and ties are broken by a ticket hashed from a block hash that nobody knew
/// while entries were open. Everyone pays the court fee into this contract when they enter;
/// anyone who doesn't get a place is refunded, a dropout's place goes to the next person
/// waiting, and the organiser is paid when the game starts. In a "one place per person" game,
/// each entry carries a personhood proof that the precompile checks, so nobody can enter twice
/// with two accounts. No one, the organiser included, can choose who plays.
contract FairShake {
    IPersonhood internal constant PERSONHOOD = IPersonhood(0x000000000000000000000000000000000a010000);
    uint256 internal constant MAX_ENTRIES = 48;
    uint256 internal constant MAX_CAPACITY = 32;
    uint256 internal constant MAX_AHEAD = 60 days;

    /// The ring-VRF proof context every Fair Shake proof must be made in:
    /// blake2b-256("product/" ++ productId ++ "/" ++ Index(0) bytes), fixed at deploy.
    bytes32 public immutable personContext;

    enum Phase { None, Open, Sealed, Drawn, Settled, Cancelled }
    enum Status { None, Entered, In, Waiting, Left, Forfeited }

    struct Game {
        address organiser;
        uint128 fee; // per player, in the contract's value units (planck x NativeToEthRatio)
        uint8 capacity;
        uint8 teams;
        bool personOnly;
        uint64 live; // the session that is not yet settled or cancelled, or 0
        string title;
        string place;
    }

    struct Session {
        uint64 gameId;
        uint64 closesAt; // entries close and the draw may run
        uint64 cutoff; // a player may drop out with a refund until here
        uint64 startsAt; // the game; the organiser can be paid from here
        uint64 drawBlock;
        Phase phase;
        uint8 inCount;
        bool fromBlockhash;
        bytes32 acc; // rolling hash of every entry
        bytes32 seed;
    }

    struct Entry {
        address account;
        bytes32 key; // personhood alias in person-only games, else the account
        uint128 paid;
        uint16 missesBefore;
        uint8 level; // self-rated 1..5, used to balance teams
        Status status;
        uint8 rank; // 1-based place in the draw order, 0 before the draw
        bytes32 ticket;
        string nick;
    }

    uint256 public nextGameId = 1;
    uint256 public nextSessionId = 1;
    mapping(uint256 => Game) internal games;
    mapping(uint256 => Session) internal sessions;
    mapping(uint256 => Entry[]) internal entries;
    mapping(uint256 => uint8[]) internal order;
    mapping(uint256 => mapping(bytes32 => uint256)) internal slotOfKey; // index + 1
    mapping(uint256 => mapping(address => uint256)) internal slotOfAccount; // index + 1
    mapping(uint256 => mapping(bytes32 => uint16)) public misses; // game => key => weeks missed in a row
    mapping(uint256 => uint256[]) internal sessionIds;
    mapping(address => uint256[]) internal organised;
    mapping(address => uint256) public credit;

    event GameCreated(uint256 indexed gameId, address indexed organiser);
    event SessionOpened(uint256 indexed gameId, uint256 indexed sessionId);
    event Entered(uint256 indexed sessionId, uint256 index, bytes32 key);
    event Left(uint256 indexed sessionId, uint256 index, bool refunded);
    event Promoted(uint256 indexed sessionId, uint256 index);
    event Sealed(uint256 indexed sessionId, uint256 drawBlock);
    event Drawn(uint256 indexed sessionId, bytes32 seed, bool fromBlockhash);
    event Settled(uint256 indexed sessionId, uint256 toOrganiser);
    event Cancelled(uint256 indexed sessionId);
    event Withdrawn(address indexed who, uint256 amount);

    error NoGame();
    error NoSession();
    error NotOrganiser();
    error WrongState();
    error TooEarly();
    error TooLate();
    error BadInput();
    error Full();
    error AlreadyEntered();
    error NotEntered();
    error WrongFee();
    error NotAPerson();
    error WrongContext();
    error NothingToWithdraw();
    error TransferFailed();

    constructor(bytes32 context) {
        personContext = context;
    }

    // ---------------------------------------------------------------- organiser

    function createGame(string calldata title, string calldata place, uint8 capacity, uint8 teams, uint128 fee, bool personOnly)
        external
        returns (uint256 id)
    {
        uint256 t = bytes(title).length;
        if (t == 0 || t > 64 || bytes(place).length > 64) revert BadInput();
        if (capacity < 2 || capacity > MAX_CAPACITY || teams == 0 || teams > 4 || teams > capacity) revert BadInput();
        id = nextGameId++;
        Game storage g = games[id];
        g.organiser = msg.sender;
        g.fee = fee;
        g.capacity = capacity;
        g.teams = teams;
        g.personOnly = personOnly;
        g.title = title;
        g.place = place;
        organised[msg.sender].push(id);
        emit GameCreated(id, msg.sender);
    }

    function openSession(uint256 gameId, uint64 closesAt, uint64 cutoff, uint64 startsAt) external returns (uint256 sid) {
        Game storage g = _game(gameId);
        if (msg.sender != g.organiser) revert NotOrganiser();
        if (g.live != 0) revert WrongState(); // one week at a time keeps the misses ledger exact
        if (closesAt <= block.timestamp || cutoff < closesAt || startsAt < cutoff || startsAt > block.timestamp + MAX_AHEAD) {
            revert BadInput();
        }
        sid = nextSessionId++;
        Session storage s = sessions[sid];
        s.gameId = uint64(gameId);
        s.closesAt = closesAt;
        s.cutoff = cutoff;
        s.startsAt = startsAt;
        s.phase = Phase.Open;
        g.live = uint64(sid);
        sessionIds[gameId].push(sid);
        emit SessionOpened(gameId, sid);
    }

    /// Calls the game off before it starts: everyone who paid is refunded in full and the
    /// misses ledger goes back to how it was before this week's draw.
    function cancel(uint256 sid) external {
        Session storage s = _session(sid);
        Game storage g = games[s.gameId];
        if (msg.sender != g.organiser) revert NotOrganiser();
        if (s.phase != Phase.Open && s.phase != Phase.Sealed && s.phase != Phase.Drawn) revert WrongState();
        if (block.timestamp >= s.startsAt) revert TooLate();
        Entry[] storage list = entries[sid];
        bool drawn = s.phase == Phase.Drawn;
        for (uint256 i = 0; i < list.length; i++) {
            Entry storage e = list[i];
            if (e.paid > 0) {
                credit[e.account] += e.paid;
                e.paid = 0;
            }
            if (drawn && e.rank > 0) misses[s.gameId][e.key] = e.missesBefore;
        }
        s.phase = Phase.Cancelled;
        g.live = 0;
        emit Cancelled(sid);
    }

    // ------------------------------------------------------------------ players

    function enter(uint256 sid, string calldata nick, uint8 level) external payable {
        Session storage s = _session(sid);
        if (games[s.gameId].personOnly) revert NotAPerson();
        _enter(s, sid, bytes32(uint256(uint160(msg.sender))), nick, level);
    }

    /// Enters a person-only game. The proof must be made over the caller's own address, so a
    /// copied proof is useless to anyone else, and its alias becomes the entry's key, so the
    /// same person can't enter twice from two accounts.
    function enterAsPerson(uint256 sid, string calldata nick, uint8 level, IPersonhood.ProofVerificationRequest memory req)
        external
        payable
    {
        Session storage s = _session(sid);
        if (!games[s.gameId].personOnly) revert BadInput();
        if (req.context != personContext) revert WrongContext();
        if (req.expectedStatus != 1 && req.expectedStatus != 2) revert BadInput();
        req.message = abi.encodePacked(msg.sender);
        if (!PERSONHOOD.personhoodInfoByProof(req)) revert NotAPerson();
        _enter(s, sid, req.expectedAlias, nick, level);
    }

    /// Drops out. Before the draw, or from the waiting list: a full refund. With a place: the
    /// place goes to the first person waiting and the fee comes back; with nobody waiting, the
    /// fee comes back only before the cutoff, and after it goes to the organiser at settle.
    function leave(uint256 sid) external {
        Session storage s = _session(sid);
        uint256 slot = slotOfAccount[sid][msg.sender];
        if (slot == 0) revert NotEntered();
        Entry storage e = entries[sid][slot - 1];
        Status st = e.status;
        if (st == Status.Entered) {
            if (s.phase != Phase.Open) revert WrongState(); // the draw is running
            _refund(e);
            e.status = Status.Left;
            emit Left(sid, slot - 1, true);
        } else if (st == Status.Waiting) {
            if (s.phase != Phase.Drawn) revert WrongState();
            _refund(e);
            e.status = Status.Left;
            emit Left(sid, slot - 1, true);
        } else if (st == Status.In) {
            if (s.phase != Phase.Drawn) revert WrongState();
            if (block.timestamp >= s.startsAt) revert TooLate();
            uint256 next = _firstWaiting(sid);
            if (next != type(uint256).max) {
                Entry storage w = entries[sid][next];
                w.status = Status.In;
                misses[s.gameId][w.key] = 0;
                emit Promoted(sid, next);
                _refund(e);
                e.status = Status.Left;
                emit Left(sid, slot - 1, true);
            } else if (block.timestamp < s.cutoff) {
                _refund(e);
                e.status = Status.Left;
                s.inCount--;
                emit Left(sid, slot - 1, true);
            } else {
                e.status = Status.Forfeited; // the fee stays and goes to the organiser
                s.inCount--;
                emit Left(sid, slot - 1, false);
            }
        } else {
            revert NotEntered();
        }
    }

    // ---------------------------------------------------------- the draw (anyone)

    /// Closes entries. If everyone fits, everyone is in at once; otherwise the draw is sealed to
    /// a block two ahead, whose hash nobody can know yet.
    function close(uint256 sid) external {
        Session storage s = _session(sid);
        if (s.phase != Phase.Open) revert WrongState();
        if (block.timestamp < s.closesAt) revert TooEarly();
        Game storage g = games[s.gameId];
        Entry[] storage list = entries[sid];
        uint256 active = 0;
        for (uint256 i = 0; i < list.length; i++) if (list[i].status == Status.Entered) active++;
        if (active <= g.capacity) {
            uint8[] storage ord = order[sid];
            for (uint256 i = 0; i < list.length; i++) {
                Entry storage e = list[i];
                if (e.status != Status.Entered) continue;
                e.missesBefore = misses[s.gameId][e.key];
                e.status = Status.In;
                ord.push(uint8(i));
                e.rank = uint8(ord.length);
                misses[s.gameId][e.key] = 0;
            }
            s.inCount = uint8(active);
            s.phase = Phase.Drawn;
            emit Drawn(sid, bytes32(0), false);
        } else {
            s.drawBlock = uint64(block.number + 2);
            s.phase = Phase.Sealed;
            emit Sealed(sid, s.drawBlock);
        }
    }

    /// Runs the draw: most weeks missed first, then by ticket = keccak256(seed, key), where the
    /// seed mixes the sealed block's hash with every entry. The first `capacity` are in, the rest
    /// wait in order. Being in resets your misses; missing adds one.
    function draw(uint256 sid) external {
        Session storage s = _session(sid);
        if (s.phase != Phase.Sealed) revert WrongState();
        if (block.number <= s.drawBlock) revert TooEarly();
        bytes32 bh = blockhash(s.drawBlock);
        s.fromBlockhash = bh != bytes32(0);
        if (bh == bytes32(0)) bh = keccak256(abi.encodePacked(block.number, block.timestamp)); // liveness fallback
        bytes32 seed = keccak256(abi.encodePacked(bh, s.acc, sid));
        s.seed = seed;
        (uint256[] memory idx, uint256 n) = _rankEntries(sid, s.gameId, seed);
        uint256 cap = games[s.gameId].capacity;
        _place(sid, s.gameId, idx, n, cap);
        s.inCount = uint8(n < cap ? n : cap);
        s.phase = Phase.Drawn;
        emit Drawn(sid, seed, s.fromBlockhash);
    }

    /// Once the game has started: the organiser is credited the fees of everyone who played (and
    /// of anyone who dropped out too late), and anyone still waiting is refunded.
    function settle(uint256 sid) external {
        Session storage s = _session(sid);
        if (s.phase != Phase.Drawn) revert WrongState();
        if (block.timestamp < s.startsAt) revert TooEarly();
        Game storage g = games[s.gameId];
        Entry[] storage list = entries[sid];
        uint256 toOrganiser = 0;
        for (uint256 i = 0; i < list.length; i++) {
            Entry storage e = list[i];
            if (e.paid == 0) continue;
            if (e.status == Status.In || e.status == Status.Forfeited) {
                toOrganiser += e.paid;
                e.paid = 0;
            } else {
                _refund(e);
            }
        }
        if (toOrganiser > 0) credit[g.organiser] += toOrganiser;
        s.phase = Phase.Settled;
        g.live = 0;
        emit Settled(sid, toOrganiser);
    }

    function withdraw() external {
        uint256 amount = credit[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        credit[msg.sender] = 0;
        (bool ok,) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit Withdrawn(msg.sender, amount);
    }

    // -------------------------------------------------------------------- views

    function getGame(uint256 id) external view returns (Game memory) {
        return _game(id);
    }

    function getSession(uint256 sid) external view returns (Session memory) {
        return _session(sid);
    }

    function getEntries(uint256 sid) external view returns (Entry[] memory) {
        return entries[sid];
    }

    function getOrder(uint256 sid) external view returns (uint8[] memory) {
        return order[sid];
    }

    function sessionsOf(uint256 gameId) external view returns (uint256[] memory) {
        return sessionIds[gameId];
    }

    function gamesOf(address organiser) external view returns (uint256[] memory) {
        return organised[organiser];
    }

    /// 0 when `who` has no entry in the session, else index + 1.
    function slotOf(uint256 sid, address who) external view returns (uint256) {
        return slotOfAccount[sid][who];
    }

    // ----------------------------------------------------------------- internal

    function _enter(Session storage s, uint256 sid, bytes32 key, string calldata nick, uint8 level) internal {
        uint256 nl = bytes(nick).length;
        if (nl == 0 || nl > 24 || level == 0 || level > 5) revert BadInput();
        if (msg.value != uint256(games[s.gameId].fee)) revert WrongFee();
        Phase p = s.phase;
        if (p == Phase.Open) {
            if (block.timestamp >= s.closesAt) revert TooLate();
        } else if (p == Phase.Drawn) {
            if (block.timestamp >= s.startsAt) revert TooLate();
        } else if (p == Phase.Sealed) {
            revert TooLate();
        } else {
            revert WrongState();
        }
        uint256 back = slotOfAccount[sid][msg.sender];
        if (back != 0) {
            _comeBack(s, sid, back - 1, key, nick, level, p);
            return;
        }
        if (slotOfKey[sid][key] != 0) revert AlreadyEntered();
        if (entries[sid].length >= MAX_ENTRIES) revert Full();
        uint256 i = _push(s, sid, key, nick, level);
        if (p == Phase.Open) {
            entries[sid][i].status = Status.Entered;
        } else {
            _seatLate(s, sid, i, key);
        }
        emit Entered(sid, i, key);
    }

    /// Changed your mind before the draw: come back in on the same entry.
    function _comeBack(Session storage s, uint256 sid, uint256 i, bytes32 key, string calldata nick, uint8 level, Phase p)
        internal
    {
        Entry storage b = entries[sid][i];
        if (p != Phase.Open || b.status != Status.Left || b.key != key) revert AlreadyEntered();
        b.paid = uint128(msg.value);
        b.level = level;
        b.nick = nick;
        b.status = Status.Entered;
        s.acc = keccak256(abi.encodePacked(s.acc, key, msg.sender));
        emit Entered(sid, i, key);
    }

    function _push(Session storage s, uint256 sid, bytes32 key, string calldata nick, uint8 level)
        internal
        returns (uint256 i)
    {
        Entry[] storage list = entries[sid];
        list.push();
        i = list.length - 1;
        Entry storage e = list[i];
        e.account = msg.sender;
        e.key = key;
        e.paid = uint128(msg.value);
        e.level = level;
        e.nick = nick;
        e.missesBefore = misses[s.gameId][key];
        slotOfKey[sid][key] = i + 1;
        slotOfAccount[sid][msg.sender] = i + 1;
        s.acc = keccak256(abi.encodePacked(s.acc, key, msg.sender));
    }

    /// After the draw: a free place goes straight to the latecomer, else the end of the queue.
    function _seatLate(Session storage s, uint256 sid, uint256 i, bytes32 key) internal {
        Entry storage e = entries[sid][i];
        uint8[] storage ord = order[sid];
        ord.push(uint8(i));
        e.rank = uint8(ord.length);
        if (s.inCount < games[s.gameId].capacity) {
            e.status = Status.In;
            s.inCount++;
            misses[s.gameId][key] = 0;
        } else {
            e.status = Status.Waiting;
        }
    }

    /// Tickets every entry still in and sorts them: misses descending, then ticket ascending.
    function _rankEntries(uint256 sid, uint256 gid, bytes32 seed) internal returns (uint256[] memory idx, uint256 n) {
        Entry[] storage list = entries[sid];
        idx = new uint256[](list.length);
        for (uint256 i = 0; i < list.length; i++) {
            Entry storage e = list[i];
            if (e.status != Status.Entered) continue;
            e.missesBefore = misses[gid][e.key];
            e.ticket = keccak256(abi.encodePacked(seed, e.key));
            uint256 j = n++;
            while (j > 0 && _before(e, list[idx[j - 1]])) {
                idx[j] = idx[j - 1];
                j--;
            }
            idx[j] = i;
        }
    }

    function _place(uint256 sid, uint256 gid, uint256[] memory idx, uint256 n, uint256 cap) internal {
        Entry[] storage list = entries[sid];
        uint8[] storage ord = order[sid];
        for (uint256 r = 0; r < n; r++) {
            Entry storage e = list[idx[r]];
            ord.push(uint8(idx[r]));
            e.rank = uint8(r + 1);
            if (r < cap) {
                e.status = Status.In;
                misses[gid][e.key] = 0;
            } else {
                e.status = Status.Waiting;
                uint16 m = e.missesBefore;
                misses[gid][e.key] = m == type(uint16).max ? m : m + 1;
            }
        }
    }

    function _before(Entry storage a, Entry storage b) internal view returns (bool) {
        if (a.missesBefore != b.missesBefore) return a.missesBefore > b.missesBefore;
        return uint256(a.ticket) < uint256(b.ticket);
    }

    function _firstWaiting(uint256 sid) internal view returns (uint256) {
        uint8[] storage ord = order[sid];
        Entry[] storage list = entries[sid];
        for (uint256 r = 0; r < ord.length; r++) {
            if (list[ord[r]].status == Status.Waiting) return ord[r];
        }
        return type(uint256).max;
    }

    function _refund(Entry storage e) internal {
        uint128 p = e.paid;
        if (p > 0) {
            e.paid = 0;
            credit[e.account] += p;
        }
    }

    function _game(uint256 id) internal view returns (Game storage g) {
        g = games[id];
        if (g.organiser == address(0)) revert NoGame();
    }

    function _session(uint256 sid) internal view returns (Session storage s) {
        s = sessions[sid];
        if (s.phase == Phase.None) revert NoSession();
    }
}
