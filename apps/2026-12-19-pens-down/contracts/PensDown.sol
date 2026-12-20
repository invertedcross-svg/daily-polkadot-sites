// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// The ERC20 face of CASH (pUSD, asset 50000413) on Asset Hub.
interface ICash {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/// Pens Down: a weekly pub quiz with a CASH pot.
///
/// A host creates a quiz night. Teams join and pay an entry per player into the pot. Each round
/// every team hands in an answer sheet sealed to the host's key (this contract only stores the
/// bytes). The host says "pens down", which seals the round so no sheet can change, then marks it
/// by publishing which questions each team got right. After the last round the pot goes to the
/// top teams by the split fixed when the quiz was created.
///
/// What the quiz promises, whoever writes to it:
/// - nobody can hand in or change a sheet after pens down, or hand in for another team;
/// - the host can't give points to a team that handed in nothing, mark a round twice or out of
///   order, or change the split, the entry or the number of rounds;
/// - the payouts always add up to exactly the pot; tied teams share their places equally;
/// - if the host walks away, anyone can cancel once the finish-by time has passed and every team
///   takes its own entry back; the host can cancel only before the first pens down;
/// - money is paid by withdrawal (pull payments): each team withdraws what it's owed.
/// There is no owner or admin of the contract.
contract PensDown {
    uint8 public constant MAX_TEAMS = 24;
    uint8 public constant MAX_ROUNDS = 10;
    uint8 public constant MAX_QUESTIONS = 16;
    uint8 public constant MAX_PLAYERS = 10;
    uint16 public constant MAX_SHEET = 1024; // bytes, sealed
    uint64 public constant MIN_AHEAD = 1 hours; // finishBy at least this far ahead
    uint64 public constant MAX_AHEAD = 7 days; // ... and at most this far

    enum State {
        Open,
        Finished,
        Cancelled
    }

    struct Quiz {
        address host;
        bytes32 name;
        uint64 entryPerHead; // CASH base units per player
        uint8 rounds;
        uint8 questions; // per round
        uint16[3] splitBps; // 1st, 2nd, 3rd place
        bytes32 hostKey; // the host's X25519 public key: teams seal their sheets to it
        uint64 finishBy; // unix seconds; after it anyone may cancel an unfinished quiz
        uint8 currentRound; // 0 before the first round opens
        bool roundOpen; // currentRound is open (pens not down yet)
        uint8 markedRounds;
        State state;
        uint256 pot;
        uint8 teamCount;
    }

    struct Team {
        address who;
        bytes32 name;
        uint8 players;
        uint16 score;
        uint256 paid;
        bool paper; // playing on paper: the host paid its entry in and marks it by hand
    }

    struct Sheet {
        bytes data; // sealed to the host's key
        bytes32 commitment;
    }

    ICash public immutable cash;
    uint256 public quizCount; // ids run 1..quizCount

    mapping(uint256 => Quiz) internal quizzes;
    mapping(uint256 => Team[]) internal teamsOf;
    mapping(uint256 => mapping(address => uint8)) public teamOf; // index + 1, 0 when not a team
    mapping(uint256 => mapping(uint8 => mapping(uint8 => Sheet))) internal sheets; // quiz => round => team index
    mapping(uint256 => mapping(uint8 => uint8)) internal sheetCount; // quiz => round => sheets in
    mapping(uint256 => mapping(uint8 => uint16[])) internal masksOf; // quiz => round => masks in join order
    mapping(address => uint256) public owed; // CASH to withdraw, across quizzes

    event Created(uint256 indexed id, address indexed host);
    event Joined(uint256 indexed id, address indexed team, bytes32 teamName, uint8 players, uint256 paid);
    event RoundOpened(uint256 indexed id, uint8 round);
    event HandedIn(uint256 indexed id, uint8 indexed round, address indexed team);
    event Sealed(uint256 indexed id, uint8 round, uint8 handedIn);
    event Marked(uint256 indexed id, uint8 round);
    event Finished(uint256 indexed id);
    event Won(uint256 indexed id, address indexed team, uint256 amount, uint8 place);
    event Cancelled(uint256 indexed id);
    event Withdrawn(address indexed who, uint256 amount);

    error NoQuiz(); // no quiz with that number
    error NotHost(); // only the quiz's host can do that
    error BadSplit(); // the prize split must add up to 100% and not grow from 1st to 3rd
    error BadDeadline(); // the finish-by time must be 1 hour to 7 days ahead
    error BadSize(); // a number, a sheet or a list is out of range
    error Closed(); // the quiz is finished or cancelled
    error TooLate(); // joining closed at the first pens down (or the finish-by time passed), or a round is already sealed
    error TooEarly(); // only the host can cancel before the finish-by time
    error AlreadyJoined(); // this account already has a team in this quiz
    error Full(); // the quiz already has 24 teams
    error NotTeam(); // this account has no team in this quiz
    error NoTeams(); // nobody has joined yet
    error WrongRound(); // not the round being played (or marked next), or no rounds left
    error RoundNotOpen(); // pens are down (or the round hasn't opened)
    error RoundStillOpen(); // say pens down before opening the next round
    error NotSealed(); // that round isn't sealed yet
    error AlreadyMarked(); // that round is already marked
    error BadMask(); // a mark uses a question the round doesn't have
    error NoSheet(); // a team that handed in nothing can't score
    error NotAllMarked(); // mark every round before finishing
    error NoCash(); // the entry didn't arrive (approve CASH first)
    error NothingOwed(); // nothing to withdraw
    error TransferFailed(); // the CASH transfer failed

    constructor(ICash cash_) {
        cash = cash_;
    }

    // ------------------------------------------------------------------ writes

    function create(
        bytes32 name,
        uint64 entryPerHead,
        uint8 rounds,
        uint8 questions,
        uint16[3] calldata splitBps,
        bytes32 hostKey,
        uint64 finishBy
    ) external returns (uint256 id) {
        if (rounds == 0 || rounds > MAX_ROUNDS || questions == 0 || questions > MAX_QUESTIONS) revert BadSize();
        _checkSplit(splitBps);
        if (finishBy < block.timestamp + MIN_AHEAD || finishBy > block.timestamp + MAX_AHEAD) revert BadDeadline();
        id = ++quizCount;
        Quiz storage q = quizzes[id];
        q.host = msg.sender;
        q.name = name;
        q.entryPerHead = entryPerHead;
        q.rounds = rounds;
        q.questions = questions;
        q.splitBps = splitBps;
        q.hostKey = hostKey;
        q.finishBy = finishBy;
        emit Created(id, msg.sender);
    }

    function join(uint256 id, bytes32 teamName, uint8 players) external {
        Quiz storage q = _quiz(id);
        if (q.state != State.Open) revert Closed();
        if (_sealed(q) > 0 || block.timestamp > q.finishBy) revert TooLate();
        if (players == 0 || players > MAX_PLAYERS) revert BadSize();
        if (teamOf[id][msg.sender] != 0) revert AlreadyJoined();
        if (q.teamCount >= MAX_TEAMS) revert Full();
        uint256 paid = uint256(q.entryPerHead) * players;
        q.pot += paid;
        teamsOf[id].push(Team(msg.sender, teamName, players, 0, paid, false));
        q.teamCount += 1;
        teamOf[id][msg.sender] = q.teamCount;
        if (paid > 0) _pull(paid);
        emit Joined(id, msg.sender, teamName, players, paid);
    }

    /// A team playing on paper, without the Polkadot app. The host pays its entry in (taking the
    /// team's cash at the door) and marks its sheet by hand; anything it wins is owed to the host,
    /// who hands it over. Same deadline as joining.
    function joinPaper(uint256 id, bytes32 teamName, uint8 players) external {
        Quiz storage q = _hosted(id);
        if (_sealed(q) > 0 || block.timestamp > q.finishBy) revert TooLate();
        if (players == 0 || players > MAX_PLAYERS) revert BadSize();
        if (q.teamCount >= MAX_TEAMS) revert Full();
        uint256 paid = uint256(q.entryPerHead) * players;
        q.pot += paid;
        teamsOf[id].push(Team(msg.sender, teamName, players, 0, paid, true));
        q.teamCount += 1;
        if (paid > 0) _pull(paid);
        emit Joined(id, msg.sender, teamName, players, paid);
    }

    function openRound(uint256 id) external {
        Quiz storage q = _hosted(id);
        if (q.roundOpen) revert RoundStillOpen();
        if (q.currentRound >= q.rounds) revert WrongRound();
        if (q.teamCount == 0) revert NoTeams();
        q.currentRound += 1;
        q.roundOpen = true;
        emit RoundOpened(id, q.currentRound);
    }

    function handIn(uint256 id, uint8 round, bytes calldata sheet, bytes32 commitment) external {
        Quiz storage q = _quiz(id);
        if (q.state != State.Open) revert Closed();
        uint8 t = teamOf[id][msg.sender];
        if (t == 0) revert NotTeam();
        if (round != q.currentRound) revert WrongRound();
        if (!q.roundOpen) revert RoundNotOpen();
        if (sheet.length == 0 || sheet.length > MAX_SHEET) revert BadSize();
        Sheet storage s = sheets[id][round][t - 1];
        if (s.data.length == 0) sheetCount[id][round] += 1;
        s.data = sheet;
        s.commitment = commitment;
        emit HandedIn(id, round, msg.sender);
    }

    function pensDown(uint256 id) external {
        Quiz storage q = _hosted(id);
        if (!q.roundOpen) revert RoundNotOpen();
        q.roundOpen = false;
        emit Sealed(id, q.currentRound, sheetCount[id][q.currentRound]);
    }

    function mark(uint256 id, uint8 round, uint16[] calldata masks) external {
        Quiz storage q = _hosted(id);
        if (round == 0) revert WrongRound();
        if (round <= q.markedRounds) revert AlreadyMarked();
        if (round != q.markedRounds + 1) revert WrongRound();
        if (round > _sealed(q)) revert NotSealed();
        if (masks.length != q.teamCount) revert BadSize();
        uint8 questions = q.questions;
        for (uint256 i; i < masks.length; i++) {
            _score(id, round, uint8(i), masks[i], questions);
        }
        masksOf[id][round] = masks;
        q.markedRounds = round;
        emit Marked(id, round);
    }

    function finish(uint256 id) external {
        Quiz storage q = _hosted(id);
        if (q.markedRounds < q.rounds) revert NotAllMarked();
        q.state = State.Finished;
        (uint8[] memory order, uint16[] memory sc) = _order(id);
        uint256[3] memory bps = _placeBps(q.splitBps, order.length);
        uint256 cum; // the split paid out so far, in basis points
        uint256 s;
        while (s < 3 && s < order.length) {
            uint256 e = _groupEnd(sc, s);
            uint256 add = _bpsIn(bps, s, e);
            if (add > 0) {
                _payGroup(id, order, s, e, _cut(q.pot, cum, add));
                cum += add;
            }
            s = e;
        }
        emit Finished(id);
    }

    function cancel(uint256 id) external {
        Quiz storage q = _quiz(id);
        if (q.state != State.Open) revert Closed();
        if (block.timestamp <= q.finishBy) {
            if (msg.sender != q.host) revert TooEarly();
            if (_sealed(q) > 0) revert TooLate();
        }
        q.state = State.Cancelled;
        Team[] storage t = teamsOf[id];
        for (uint256 i; i < t.length; i++) {
            owed[t[i].who] += t[i].paid;
        }
        emit Cancelled(id);
    }

    function withdraw() external {
        uint256 amount = owed[msg.sender];
        if (amount == 0) revert NothingOwed();
        owed[msg.sender] = 0;
        _send(amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ------------------------------------------------------------------ views

    function getQuiz(uint256 id) external view returns (Quiz memory) {
        return _quiz(id);
    }

    function getTeams(uint256 id)
        external
        view
        returns (address[] memory who, bytes32[] memory names, uint8[] memory players, uint16[] memory scores)
    {
        Team[] storage t = teamsOf[id];
        uint256 n = t.length;
        who = new address[](n);
        names = new bytes32[](n);
        players = new uint8[](n);
        scores = new uint16[](n);
        for (uint256 i; i < n; i++) {
            who[i] = t[i].who;
            names[i] = t[i].name;
            players[i] = t[i].players;
            scores[i] = t[i].score;
        }
    }

    /// A team's sheet for a round (empty when it handed in nothing or isn't a team).
    function getSheet(uint256 id, uint8 round, address team) external view returns (bytes memory sheet, bytes32 commitment) {
        uint8 t = teamOf[id][team];
        if (t == 0) return (sheet, commitment);
        Sheet storage s = sheets[id][round][t - 1];
        return (s.data, s.commitment);
    }

    /// The marks of a round in join order (empty until it's marked). Bit q is question q+1.
    function getMasks(uint256 id, uint8 round) external view returns (uint16[] memory) {
        return masksOf[id][round];
    }

    /// Which teams play on paper, in join order.
    function paperTeams(uint256 id) external view returns (bool[] memory paper) {
        Team[] storage t = teamsOf[id];
        paper = new bool[](t.length);
        for (uint256 i; i < t.length; i++) {
            paper[i] = t[i].paper;
        }
    }

    /// Which teams have handed in a sheet for a round, in join order.
    function sheetsIn(uint256 id, uint8 round) external view returns (bool[] memory got) {
        uint256 n = teamsOf[id].length;
        got = new bool[](n);
        for (uint256 i; i < n; i++) {
            got[i] = sheets[id][round][uint8(i)].data.length > 0;
        }
    }

    // ------------------------------------------------------------------ internals

    function _quiz(uint256 id) internal view returns (Quiz storage q) {
        if (id == 0 || id > quizCount) revert NoQuiz();
        q = quizzes[id];
    }

    /// The quiz, checked open and called by its host.
    function _hosted(uint256 id) internal view returns (Quiz storage q) {
        q = _quiz(id);
        if (msg.sender != q.host) revert NotHost();
        if (q.state != State.Open) revert Closed();
    }

    /// Rounds whose pens are down.
    function _sealed(Quiz storage q) internal view returns (uint8) {
        return q.roundOpen ? q.currentRound - 1 : q.currentRound;
    }

    function _checkSplit(uint16[3] calldata b) internal pure {
        if (uint256(b[0]) + b[1] + b[2] != 10000 || b[1] > b[0] || b[2] > b[1]) revert BadSplit();
    }

    function _score(uint256 id, uint8 round, uint8 i, uint16 m, uint8 questions) internal {
        if (m >> questions != 0) revert BadMask();
        if (m != 0 && !teamsOf[id][i].paper && sheets[id][round][i].data.length == 0) revert NoSheet();
        teamsOf[id][i].score += _popcount(m);
    }

    function _popcount(uint16 m) internal pure returns (uint16 c) {
        while (m != 0) {
            m &= m - 1;
            c++;
        }
    }

    /// Team indices by score, highest first; ties keep join order (insertion sort, at most 24).
    function _order(uint256 id) internal view returns (uint8[] memory order, uint16[] memory sc) {
        Team[] storage t = teamsOf[id];
        uint256 n = t.length;
        order = new uint8[](n);
        sc = new uint16[](n);
        for (uint256 i; i < n; i++) {
            uint16 v = t[i].score;
            uint256 j = i;
            while (j > 0 && sc[j - 1] < v) {
                sc[j] = sc[j - 1];
                order[j] = order[j - 1];
                j--;
            }
            sc[j] = v;
            order[j] = uint8(i);
        }
    }

    /// The split by place, with places that no team fills rolled up to 1st.
    function _placeBps(uint16[3] storage split, uint256 n) internal view returns (uint256[3] memory b) {
        b[0] = split[0];
        b[1] = split[1];
        b[2] = split[2];
        for (uint256 p = n; p < 3; p++) {
            b[0] += b[p];
            b[p] = 0;
        }
    }

    /// The end (exclusive) of the run of teams tied with the one at position s.
    function _groupEnd(uint16[] memory sc, uint256 s) internal pure returns (uint256 e) {
        e = s + 1;
        while (e < sc.length && sc[e] == sc[s]) e++;
    }

    /// The combined split of positions s..e-1.
    function _bpsIn(uint256[3] memory b, uint256 s, uint256 e) internal pure returns (uint256 sum) {
        for (uint256 p = s; p < e && p < 3; p++) sum += b[p];
    }

    /// The pot's share for `add` basis points after `cum` were paid. Cutting the running total, not
    /// each share, makes the shares add up to exactly the pot once the split reaches 10000.
    function _cut(uint256 pot, uint256 cum, uint256 add) internal pure returns (uint256) {
        return (pot * (cum + add)) / 10000 - (pot * cum) / 10000;
    }

    /// Shares `amount` equally between the tied teams at positions s..e-1; the remainder goes to
    /// the first of them, which is the first to have joined (the order keeps join order in ties).
    function _payGroup(uint256 id, uint8[] memory order, uint256 s, uint256 e, uint256 amount) internal {
        uint256 each = amount / (e - s);
        for (uint256 i = s; i < e; i++) {
            address who = teamsOf[id][order[i]].who;
            uint256 pay = i == s ? amount - each * (e - s - 1) : each;
            owed[who] += pay;
            emit Won(id, who, pay, uint8(s + 1));
        }
    }

    /// Takes an entry from the team; they approve it first. A token that answers false or nothing,
    /// or moves less (or more) than asked, all fail the same way.
    function _pull(uint256 value) internal {
        uint256 before = cash.balanceOf(address(this));
        (bool ok, bytes memory out) =
            address(cash).call(abi.encodeWithSelector(ICash.transferFrom.selector, msg.sender, address(this), value));
        if (!ok || out.length < 32 || !abi.decode(out, (bool))) revert NoCash();
        if (cash.balanceOf(address(this)) != before + value) revert NoCash();
    }

    /// Pays msg.sender. A token that answers false or nothing fails.
    function _send(uint256 value) internal {
        (bool ok, bytes memory out) = address(cash).call(abi.encodeWithSelector(ICash.transfer.selector, msg.sender, value));
        if (!ok || out.length < 32 || !abi.decode(out, (bool))) revert TransferFailed();
    }
}
