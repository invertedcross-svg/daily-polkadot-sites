// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Square Off: a slow game of dots and boxes between two to four friends.
/// Players take turns drawing one line between two neighbouring dots. Whoever closes a box
/// claims it and draws again. When every line is drawn, the most boxes wins.
/// The contract enforces every rule: seats, turn order, one line per move, the extra turn,
/// and a turn clock: when the player to move has been quiet for longer than the game's turn
/// time, any other player may pass the turn on, so a game never gets stuck.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract SquareOff {
    uint8 public constant MIN_SIZE = 3; // boxes per side
    uint8 public constant MAX_SIZE = 6; // 6 x 6 boxes = 84 lines, fits one uint256 bitmap
    uint8 public constant MIN_SEATS = 2;
    uint8 public constant MAX_SEATS = 4;
    uint32 public constant MIN_TURN_SECONDS = 1 hours;
    uint32 public constant MAX_TURN_SECONDS = 7 days;
    uint256 public constant MAX_NAME_BYTES = 20;
    uint256 public constant MAX_PAGE = 20;
    uint16 public constant NO_LINE = type(uint16).max;

    uint8 public constant OPEN = 0; // waiting for players
    uint8 public constant PLAYING = 1;
    uint8 public constant OVER = 2;

    struct Game {
        uint8 size;
        uint8 seats;
        uint8 status;
        uint8 turn; // index into players of whoever moves next
        uint32 turnSeconds;
        uint64 lastMoveAt; // when the current turn started
        uint16 moves; // lines drawn so far
        uint16 lastLine; // most recent line, NO_LINE before the first move
        uint256 lines; // bit i set when line i is drawn
        uint256 boxes; // 3 bits per box: 0 empty, else owner's player index + 1
        address[] players;
        string[] names;
    }

    struct Row {
        uint256 id;
        uint8 size;
        uint8 seats;
        uint8 status;
        uint8 turn;
        uint8 me;
        uint16 moves;
        uint64 lastMoveAt;
        uint32 turnSeconds;
        uint256 boxes;
        string[] names;
    }

    Game[] private games;
    /// account => ids of the games it started or joined, oldest first.
    mapping(address => uint256[]) private joined;

    error BadSize();
    error BadSeats();
    error BadTurnTime();
    error NameEmpty();
    error NameTooLong();
    error NoSuchGame();
    error GameStarted();
    error AlreadyIn();
    error NotPlaying();
    error NotYourTurn();
    error NoSuchLine();
    error LineTaken();
    error NotAPlayer();
    error MoveInstead();
    error TurnNotLate();

    event GameCreated(uint256 indexed id, address indexed creator, uint8 size, uint8 seats, uint32 turnSeconds);
    event PlayerJoined(uint256 indexed id, address indexed player, uint8 seat);
    event GameStartedPlaying(uint256 indexed id);
    event LineDrawn(uint256 indexed id, address indexed player, uint16 line, uint8 claimed);
    event TurnPassed(uint256 indexed id, address indexed by, uint8 skipped);
    event GameOver(uint256 indexed id);

    /// Seconds since 1970. pallet-revive versions differ on whether block.timestamp is in
    /// seconds or milliseconds, so normalise it here: seconds now are about 1.8e9.
    function _now() internal view returns (uint64) {
        uint256 t = block.timestamp;
        return uint64(t > 1e11 ? t / 1000 : t);
    }

    function clock() external view returns (uint64) {
        return _now();
    }

    function gameCount() external view returns (uint256) {
        return games.length;
    }

    function _checkName(string calldata name) internal pure {
        uint256 n = bytes(name).length;
        if (n == 0) revert NameEmpty();
        if (n > MAX_NAME_BYTES) revert NameTooLong();
    }

    function _game(uint256 id) internal view returns (Game storage g) {
        if (id == 0 || id > games.length) revert NoSuchGame();
        g = games[id - 1];
    }

    function _seatOf(Game storage g, address who) internal view returns (uint8) {
        for (uint8 i = 0; i < g.players.length; i++) {
            if (g.players[i] == who) return i;
        }
        return type(uint8).max;
    }

    /// Start a game and take the first seat. Returns the new game's id.
    function createGame(uint8 size, uint8 seats, uint32 turnSeconds, string calldata name)
        external
        returns (uint256 id)
    {
        if (size < MIN_SIZE || size > MAX_SIZE) revert BadSize();
        if (seats < MIN_SEATS || seats > MAX_SEATS) revert BadSeats();
        if (turnSeconds < MIN_TURN_SECONDS || turnSeconds > MAX_TURN_SECONDS) revert BadTurnTime();
        _checkName(name);

        Game storage g = games.push();
        g.size = size;
        g.seats = seats;
        g.status = OPEN;
        g.turnSeconds = turnSeconds;
        g.lastMoveAt = _now();
        g.lastLine = NO_LINE;
        g.players.push(msg.sender);
        g.names.push(name);
        id = games.length;
        joined[msg.sender].push(id);
        emit GameCreated(id, msg.sender, size, seats, turnSeconds);
        emit PlayerJoined(id, msg.sender, 0);
    }

    /// Take a free seat in a game that hasn't started. The game starts when the last seat fills;
    /// the player who started the game moves first.
    function join(uint256 id, string calldata name) external {
        Game storage g = _game(id);
        if (g.status != OPEN) revert GameStarted();
        if (_seatOf(g, msg.sender) != type(uint8).max) revert AlreadyIn();
        _checkName(name);
        g.players.push(msg.sender);
        g.names.push(name);
        joined[msg.sender].push(id);
        emit PlayerJoined(id, msg.sender, uint8(g.players.length - 1));
        if (g.players.length == g.seats) {
            g.status = PLAYING;
            g.turn = 0;
            g.lastMoveAt = _now();
            emit GameStartedPlaying(id);
        }
    }

    /// Lines are numbered horizontal first, row by row: line r*n + c joins dot (r, c) to (r, c+1),
    /// for rows r = 0..n and columns c = 0..n-1. Then vertical: line n*(n+1) + r*(n+1) + c joins
    /// dot (r, c) to (r+1, c), for r = 0..n-1 and c = 0..n.
    function lineCount(uint8 size) public pure returns (uint16) {
        return uint16(2) * size * (size + 1);
    }

    function _closed(uint256 lines, uint256 n, uint256 r, uint256 c) internal pure returns (bool) {
        uint256 h = n * (n + 1);
        uint256 top = r * n + c;
        uint256 bottom = (r + 1) * n + c;
        uint256 left = h + r * (n + 1) + c;
        uint256 right = left + 1;
        return (lines >> top) & 1 == 1 && (lines >> bottom) & 1 == 1 && (lines >> left) & 1 == 1
            && (lines >> right) & 1 == 1;
    }

    /// Draw one line. Closing one or two boxes claims them and keeps the turn.
    function move(uint256 id, uint16 line) external {
        Game storage g = _game(id);
        if (g.status != PLAYING) revert NotPlaying();
        if (g.players[g.turn] != msg.sender) revert NotYourTurn();
        uint256 n = g.size;
        if (line >= lineCount(g.size)) revert NoSuchLine();
        uint256 lines = g.lines;
        if ((lines >> line) & 1 == 1) revert LineTaken();
        lines |= uint256(1) << line;
        g.lines = lines;

        // The boxes on either side of the line.
        uint256 h = n * (n + 1);
        uint256 boxes = g.boxes;
        uint256 owner = uint256(g.turn) + 1;
        uint8 claimed = 0;
        uint256[2] memory rr;
        uint256[2] memory cc;
        uint256 k = 0;
        if (line < h) {
            uint256 r = line / n;
            uint256 c = line % n;
            if (r > 0) { rr[k] = r - 1; cc[k] = c; k++; }
            if (r < n) { rr[k] = r; cc[k] = c; k++; }
        } else {
            uint256 v = line - h;
            uint256 r = v / (n + 1);
            uint256 c = v % (n + 1);
            if (c > 0) { rr[k] = r; cc[k] = c - 1; k++; }
            if (c < n) { rr[k] = r; cc[k] = c; k++; }
        }
        for (uint256 i = 0; i < k; i++) {
            if (_closed(lines, n, rr[i], cc[i])) {
                uint256 b = rr[i] * n + cc[i];
                boxes |= owner << (3 * b);
                claimed++;
            }
        }
        g.boxes = boxes;
        g.moves += 1;
        g.lastLine = line;
        g.lastMoveAt = _now();
        emit LineDrawn(id, msg.sender, line, claimed);

        if (g.moves == lineCount(g.size)) {
            g.status = OVER;
            emit GameOver(id);
        } else if (claimed == 0) {
            g.turn = uint8((uint256(g.turn) + 1) % g.players.length);
        }
    }

    /// When the player to move has let their turn run past the game's turn time, any other
    /// player in the game can pass the turn to the next player.
    function passTurn(uint256 id) external {
        Game storage g = _game(id);
        if (g.status != PLAYING) revert NotPlaying();
        uint8 seat = _seatOf(g, msg.sender);
        if (seat == type(uint8).max) revert NotAPlayer();
        if (seat == g.turn) revert MoveInstead();
        if (_now() <= g.lastMoveAt + g.turnSeconds) revert TurnNotLate();
        uint8 skipped = g.turn;
        g.turn = uint8((uint256(g.turn) + 1) % g.players.length);
        g.lastMoveAt = _now();
        emit TurnPassed(id, msg.sender, skipped);
    }

    /// Everything one game screen shows.
    function getGame(uint256 id)
        external
        view
        returns (
            uint8 size,
            uint8 seats,
            uint8 status,
            uint8 turn,
            uint32 turnSeconds,
            uint64 lastMoveAt,
            uint16 moves,
            uint16 lastLine,
            uint256 lines,
            uint256 boxes,
            address[] memory players,
            string[] memory names,
            uint64 now_
        )
    {
        Game storage g = _game(id);
        return (
            g.size, g.seats, g.status, g.turn, g.turnSeconds, g.lastMoveAt, g.moves, g.lastLine,
            g.lines, g.boxes, g.players, g.names, _now()
        );
    }

    /// The games an account started or joined, newest first, a page at a time.
    function gamesOf(address who, uint256 offset, uint256 limit)
        external
        view
        returns (Row[] memory rows, uint256 total)
    {
        uint256[] storage ids = joined[who];
        total = ids.length;
        if (limit > MAX_PAGE) limit = MAX_PAGE;
        if (offset >= total) return (new Row[](0), total);
        uint256 count = total - offset;
        if (count > limit) count = limit;
        rows = new Row[](count);
        for (uint256 i = 0; i < count; i++) {
            uint256 id = ids[total - 1 - offset - i];
            Game storage g = games[id - 1];
            rows[i] = Row({
                id: id,
                size: g.size,
                seats: g.seats,
                status: g.status,
                turn: g.turn,
                me: _seatOf(g, who),
                moves: g.moves,
                lastMoveAt: g.lastMoveAt,
                turnSeconds: g.turnSeconds,
                boxes: g.boxes,
                names: g.names
            });
        }
    }
}
