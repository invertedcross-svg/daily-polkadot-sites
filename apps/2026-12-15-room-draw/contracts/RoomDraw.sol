// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Room Draw: a fair way for a group to pick rooms and split the rent.
///
/// Everyone in the group says privately what each room is worth to them, as a split of the
/// whole rent. The site then gives each room to the person who values it most (as a group)
/// and sets prices so that nobody would rather swap with anyone else (envy-free), with the
/// spare value shared out as evenly as possible (maximin). The maths runs in each member's
/// site, the same way for everyone; this contract keeps the process honest:
///
/// 1. Invite gate. A draw has a gate address, whose private key only lives in the invite
///    link. To join, a person signs their own address with that key, so only people with the
///    link can join and a copied signature only lets that same person in.
/// 2. Sealed bids. Each member first posts only a hash of their encrypted bids. Once the whole
///    group has sealed, everyone reveals the ciphertext, which must match the hash. Nobody can
///    change their bids after seeing anyone else's, and a copied hash is refused.
/// 3. Sign-off. Each member's site works out the result and posts its hash. When every hash
///    matches, the draw is signed. Anyone can object instead, which marks it disputed.
///
/// Titles, room names, the rent, names and bids are encrypted with a key from the invite link,
/// so the chain only sees ciphertext. Paseo is public, so who joined which draw is visible.
/// There is no owner and no admin, because the deployer key is a public testnet key.
contract RoomDraw {
    uint8 public constant MIN_ROOMS = 2;
    uint8 public constant MAX_ROOMS = 8; // every loop below is bounded by this
    uint256 public constant MAX_META = 1200; // bytes of ciphertext
    uint256 public constant MAX_NAME = 120;
    uint256 public constant MAX_BID = 400;
    uint32 public constant MIN_WINDOW = 10 minutes;
    uint32 public constant MAX_WINDOW = 30 days;
    uint256 public constant MAX_MY_DRAWS = 40;

    enum Phase { None, Sealing, Revealing, Agreeing, Signed, Disputed, Lapsed }

    struct Draw {
        address host;
        address gate;
        uint64 createdAt;
        uint64 sealBy;
        uint64 revealBy; // set when the last seal lands
        uint32 revealWindow;
        uint16 round; // goes up each time the host reopens the draw
        uint8 rooms;
        uint8 count;
        uint8 sealedCount;
        uint8 revealedCount;
        uint8 agreedCount;
        bool disputed;
        bytes32 resultHash; // the first hash agreed in this round
        bytes meta; // encrypted title, rooms, rent and currency
    }

    struct Member {
        bytes name; // encrypted
        bytes32 seal;
        bytes bid; // encrypted bids, once revealed
        bytes32 agreed;
        uint64 joinedAt;
        bool revealed;
    }

    struct DrawView {
        uint256 id;
        address host;
        address gate;
        uint64 createdAt;
        uint64 sealBy;
        uint64 revealBy;
        uint32 revealWindow;
        uint16 round;
        uint8 rooms;
        uint8 count;
        uint8 sealedCount;
        uint8 revealedCount;
        uint8 agreedCount;
        Phase phase;
        bytes32 resultHash;
        bytes meta;
    }

    struct MemberView {
        address who;
        bytes name;
        bool hasSealed;
        bool revealed;
        bytes bid;
        bytes32 agreed;
        uint64 joinedAt;
    }

    uint256 public nextId = 1;
    mapping(uint256 => Draw) private draws;
    mapping(uint256 => address[]) private memberList;
    mapping(uint256 => mapping(address => Member)) private members;
    mapping(uint256 => mapping(address => uint8)) private slot; // index + 1, 0 when not a member
    mapping(address => uint256[]) private mine;

    event Created(uint256 indexed id, address indexed host, uint8 rooms);
    event Joined(uint256 indexed id, address indexed who);
    event Left(uint256 indexed id, address indexed who);
    event Sealed(uint256 indexed id, address indexed who, uint16 round);
    event AllSealed(uint256 indexed id, uint64 revealBy);
    event Revealed(uint256 indexed id, address indexed who);
    event Agreed(uint256 indexed id, address indexed who, bytes32 resultHash);
    event Signed(uint256 indexed id, bytes32 resultHash);
    event Objected(uint256 indexed id, address indexed who);
    event Reopened(uint256 indexed id, uint16 round, uint64 sealBy);

    error NoDraw();
    error WrongPhase(Phase phase);
    error NotHost();
    error NotMember();
    error AlreadyMember();
    error Full();
    error BadInvite();
    error BadInput();
    error TooBig();
    error SealTaken();
    error SealMismatch();
    error AlreadyDone();
    error TooManyDraws();

    // ---------------------------------------------------------------- writes

    /// Start a draw. The caller hosts it and is its first member.
    function create(
        address gate,
        uint8 rooms,
        uint64 sealBy,
        uint32 revealWindow,
        bytes calldata meta,
        bytes calldata name
    ) external returns (uint256 id) {
        if (gate == address(0) || rooms < MIN_ROOMS || rooms > MAX_ROOMS) revert BadInput();
        if (revealWindow < MIN_WINDOW || revealWindow > MAX_WINDOW) revert BadInput();
        if (sealBy < block.timestamp + MIN_WINDOW || sealBy > block.timestamp + MAX_WINDOW) revert BadInput();
        if (meta.length == 0 || meta.length > MAX_META || name.length > MAX_NAME) revert TooBig();
        id = nextId++;
        Draw storage d = draws[id];
        d.host = msg.sender;
        d.gate = gate;
        d.createdAt = uint64(block.timestamp);
        d.sealBy = sealBy;
        d.revealWindow = revealWindow;
        d.rooms = rooms;
        d.meta = meta;
        emit Created(id, msg.sender, rooms);
        _add(id, d, msg.sender, name);
    }

    /// Join with the invite: (v, r, s) is the gate key's signature over inviteHash(id, you).
    function join(uint256 id, bytes calldata name, uint8 v, bytes32 r, bytes32 s) external {
        Draw storage d = _draw(id);
        _need(id, Phase.Sealing);
        if (slot[id][msg.sender] != 0) revert AlreadyMember();
        if (d.count >= d.rooms) revert Full();
        if (name.length > MAX_NAME) revert TooBig();
        if (!checkInvite(id, msg.sender, v, r, s)) revert BadInvite();
        _add(id, d, msg.sender, name);
    }

    /// Leave before the bids open. The host can't leave; they can remove others instead.
    function leave(uint256 id) external {
        Draw storage d = _draw(id);
        _need(id, Phase.Sealing);
        if (msg.sender == d.host) revert BadInput();
        _remove(id, d, msg.sender);
    }

    /// The host removes someone who joined by mistake, before the bids open.
    function remove(uint256 id, address who) external {
        Draw storage d = _draw(id);
        if (msg.sender != d.host) revert NotHost();
        _need(id, Phase.Sealing);
        if (who == d.host) revert BadInput();
        _remove(id, d, who);
    }

    function rename(uint256 id, bytes calldata name) external {
        _draw(id);
        if (slot[id][msg.sender] == 0) revert NotMember();
        if (name.length > MAX_NAME) revert TooBig();
        members[id][msg.sender].name = name;
    }

    /// The host changes the title, rooms or rent before anyone has sealed.
    function updateMeta(uint256 id, uint8 rooms, bytes calldata meta) external {
        Draw storage d = _draw(id);
        if (msg.sender != d.host) revert NotHost();
        _need(id, Phase.Sealing);
        if (d.sealedCount != 0) revert AlreadyDone();
        if (rooms < MIN_ROOMS || rooms > MAX_ROOMS || rooms < d.count) revert BadInput();
        if (meta.length == 0 || meta.length > MAX_META) revert TooBig();
        d.rooms = rooms;
        d.meta = meta;
    }

    /// The host moves the sealing deadline while bids are still coming in.
    function extend(uint256 id, uint64 sealBy) external {
        Draw storage d = _draw(id);
        if (msg.sender != d.host) revert NotHost();
        Phase p = phaseOf(id);
        if (p != Phase.Sealing && !(p == Phase.Lapsed && d.revealBy == 0)) revert WrongPhase(p);
        if (sealBy < block.timestamp + MIN_WINDOW || sealBy > block.timestamp + MAX_WINDOW) revert BadInput();
        d.sealBy = sealBy;
    }

    /// Post (or replace) a sealed bid: keccak256 of the encrypted bids you will reveal later.
    function seal(uint256 id, bytes32 commitment) external {
        Draw storage d = _draw(id);
        _need(id, Phase.Sealing);
        if (slot[id][msg.sender] == 0) revert NotMember();
        if (commitment == bytes32(0)) revert BadInput();
        address[] storage list = memberList[id];
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i] != msg.sender && members[id][list[i]].seal == commitment) revert SealTaken();
        }
        Member storage m = members[id][msg.sender];
        if (m.seal == bytes32(0)) d.sealedCount++;
        m.seal = commitment;
        emit Sealed(id, msg.sender, d.round);
        if (d.sealedCount == d.rooms && d.count == d.rooms) {
            d.revealBy = uint64(block.timestamp) + d.revealWindow;
            emit AllSealed(id, d.revealBy);
        }
    }

    /// Reveal the encrypted bids. They must hash to the seal posted earlier.
    function reveal(uint256 id, bytes calldata bid) external {
        Draw storage d = _draw(id);
        _need(id, Phase.Revealing);
        if (slot[id][msg.sender] == 0) revert NotMember();
        if (bid.length == 0 || bid.length > MAX_BID) revert TooBig();
        Member storage m = members[id][msg.sender];
        if (m.revealed) revert AlreadyDone();
        if (keccak256(bid) != m.seal) revert SealMismatch();
        m.bid = bid;
        m.revealed = true;
        d.revealedCount++;
        emit Revealed(id, msg.sender);
    }

    /// Sign off on the result your site worked out. A hash that differs from the first one
    /// agreed marks the draw disputed, because every site should get the same answer.
    function agree(uint256 id, bytes32 resultHash) external {
        Draw storage d = _draw(id);
        _need(id, Phase.Agreeing);
        if (slot[id][msg.sender] == 0) revert NotMember();
        if (resultHash == bytes32(0)) revert BadInput();
        Member storage m = members[id][msg.sender];
        if (m.agreed != bytes32(0)) revert AlreadyDone();
        m.agreed = resultHash;
        d.agreedCount++;
        emit Agreed(id, msg.sender, resultHash);
        if (d.resultHash == bytes32(0)) {
            d.resultHash = resultHash;
        } else if (d.resultHash != resultHash) {
            d.disputed = true;
            emit Objected(id, msg.sender);
            return;
        }
        if (d.agreedCount == d.rooms) emit Signed(id, resultHash);
    }

    /// Object to the result instead of signing it. The draw is marked disputed; the host can
    /// reopen it for a new round.
    function object(uint256 id) external {
        Draw storage d = _draw(id);
        _need(id, Phase.Agreeing);
        if (slot[id][msg.sender] == 0) revert NotMember();
        d.disputed = true;
        emit Objected(id, msg.sender);
    }

    /// The host starts a new round after a dispute or a missed deadline. Members stay;
    /// every seal, bid and sign-off is cleared.
    function reopen(uint256 id, uint64 sealBy) external {
        Draw storage d = _draw(id);
        if (msg.sender != d.host) revert NotHost();
        Phase p = phaseOf(id);
        if (p != Phase.Disputed && p != Phase.Lapsed) revert WrongPhase(p);
        if (sealBy < block.timestamp + MIN_WINDOW || sealBy > block.timestamp + MAX_WINDOW) revert BadInput();
        address[] storage list = memberList[id];
        for (uint256 i = 0; i < list.length; i++) {
            Member storage m = members[id][list[i]];
            m.seal = bytes32(0);
            m.agreed = bytes32(0);
            m.revealed = false;
            delete m.bid;
        }
        d.round++;
        d.sealBy = sealBy;
        d.revealBy = 0;
        d.sealedCount = 0;
        d.revealedCount = 0;
        d.agreedCount = 0;
        d.disputed = false;
        d.resultHash = bytes32(0);
        emit Reopened(id, d.round, sealBy);
    }

    // ---------------------------------------------------------------- views

    function phaseOf(uint256 id) public view returns (Phase) {
        Draw storage d = draws[id];
        if (d.host == address(0)) return Phase.None;
        if (d.disputed) return Phase.Disputed;
        if (d.agreedCount == d.rooms) return Phase.Signed;
        if (d.revealedCount == d.rooms) return Phase.Agreeing;
        if (d.revealBy != 0) return block.timestamp > d.revealBy ? Phase.Lapsed : Phase.Revealing;
        return block.timestamp > d.sealBy ? Phase.Lapsed : Phase.Sealing;
    }

    /// What the gate key signs (as an Ethereum signed message) to let `who` join draw `id`.
    function inviteHash(uint256 id, address who) public view returns (bytes32) {
        return keccak256(abi.encodePacked("room-draw/v1/join", block.chainid, address(this), id, who));
    }

    function checkInvite(uint256 id, address who, uint8 v, bytes32 r, bytes32 s) public view returns (bool) {
        address gate = draws[id].gate;
        if (gate == address(0)) return false;
        bytes32 digest = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", inviteHash(id, who)));
        address signer = ecrecover(digest, v, r, s);
        return signer != address(0) && signer == gate;
    }

    function getDraw(uint256 id) external view returns (DrawView memory v) {
        Draw storage d = _draw(id);
        v.id = id;
        v.host = d.host;
        v.gate = d.gate;
        v.createdAt = d.createdAt;
        v.sealBy = d.sealBy;
        v.revealBy = d.revealBy;
        v.revealWindow = d.revealWindow;
        v.round = d.round;
        v.rooms = d.rooms;
        v.count = d.count;
        v.sealedCount = d.sealedCount;
        v.revealedCount = d.revealedCount;
        v.agreedCount = d.agreedCount;
        v.phase = phaseOf(id);
        v.resultHash = d.resultHash;
        v.meta = d.meta;
    }

    /// Members in the order they joined. `bid` is empty until that member reveals.
    function getMembers(uint256 id) external view returns (MemberView[] memory out) {
        _draw(id);
        address[] storage list = memberList[id];
        out = new MemberView[](list.length);
        for (uint256 i = 0; i < list.length; i++) {
            Member storage m = members[id][list[i]];
            out[i] = MemberView(list[i], m.name, m.seal != bytes32(0), m.revealed, m.bid, m.agreed, m.joinedAt);
        }
    }

    function isMember(uint256 id, address who) external view returns (bool) {
        return slot[id][who] != 0;
    }

    /// Draws `who` hosts or has joined, oldest first.
    function drawsOf(address who) external view returns (uint256[] memory) {
        return mine[who];
    }

    // ---------------------------------------------------------------- internals

    function _draw(uint256 id) private view returns (Draw storage d) {
        d = draws[id];
        if (d.host == address(0)) revert NoDraw();
    }

    function _need(uint256 id, Phase want) private view {
        Phase p = phaseOf(id);
        if (p != want) revert WrongPhase(p);
    }

    function _add(uint256 id, Draw storage d, address who, bytes calldata name) private {
        if (mine[who].length >= MAX_MY_DRAWS) revert TooManyDraws();
        memberList[id].push(who);
        slot[id][who] = uint8(memberList[id].length);
        Member storage m = members[id][who];
        m.name = name;
        m.joinedAt = uint64(block.timestamp);
        d.count++;
        mine[who].push(id);
        emit Joined(id, who);
    }

    function _remove(uint256 id, Draw storage d, address who) private {
        uint8 s = slot[id][who];
        if (s == 0) revert NotMember();
        address[] storage list = memberList[id];
        uint256 last = list.length - 1;
        if (s - 1 != last) {
            address moved = list[last];
            list[s - 1] = moved;
            slot[id][moved] = s;
        }
        list.pop();
        slot[id][who] = 0;
        if (members[id][who].seal != bytes32(0)) d.sealedCount--;
        delete members[id][who];
        d.count--;
        uint256[] storage ids = mine[who];
        for (uint256 i = 0; i < ids.length; i++) {
            if (ids[i] == id) {
                ids[i] = ids[ids.length - 1];
                ids.pop();
                break;
            }
        }
        emit Left(id, who);
    }
}
