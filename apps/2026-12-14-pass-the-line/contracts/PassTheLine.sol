// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Pass the Line: a folded poem written by turns, like the parlour game the Surrealists
/// played as "exquisite corpse".
/// Anyone can start a poem with a title, a length and its first line, then share the link.
/// Each person adds one line while seeing only the line before it. Nobody can write two
/// lines in a row, and a line can only follow the line its writer was shown, so two people
/// can never answer the same line. When the last line is in, the whole poem opens up and
/// everyone can pick one favourite line written by someone else.
/// The full text is only returned by getLines once the poem is finished. Paseo itself is
/// public, so the fold is a rule of the game kept by this contract and the site, not secrecy.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract PassTheLine {
    uint256 public constant MAX_TITLE = 60; // bytes
    uint256 public constant MAX_LINE = 140;
    uint256 public constant MAX_NAME = 24;
    uint8 public constant MIN_LINES = 4;
    uint8 public constant MAX_LINES = 36; // every loop below is bounded by this
    uint256 public constant MAX_MY_POEMS = 20;

    struct Poem {
        string title;
        uint8 length;
        address starter;
        uint64 startedAt;
        uint64 finishedAt; // 0 while lines are still being written
    }

    struct Line {
        address who;
        uint64 at;
        string text;
        uint32 favs;
    }

    struct PoemView {
        string title;
        uint8 length;
        uint8 written;
        address starter;
        uint64 startedAt;
        uint64 finishedAt;
        address lastWriter;
        uint64 nowTs;
    }

    struct LastLine {
        uint8 number; // 1-based
        address who;
        string name;
        uint64 at;
        string text;
    }

    struct WriterView {
        address who;
        string name;
        uint8 lines;
        uint64 lastAt;
        uint8 favourite; // line number this writer picked, 0 = none
    }

    struct LineView {
        uint8 number;
        address who;
        string name;
        uint64 at;
        string text;
        uint32 favs;
    }

    struct PoemRow {
        uint256 id;
        string title;
        uint8 length;
        uint8 written;
        uint64 finishedAt;
        address lastWriter;
        uint8 myLines;
        uint8 myFavourite;
    }

    Poem[] private poems; // id = index + 1
    mapping(uint256 => Line[]) private lines;
    mapping(uint256 => address[]) private writerList;
    mapping(uint256 => mapping(address => string)) private names;
    mapping(uint256 => mapping(address => uint8)) private linesBy;
    mapping(uint256 => mapping(address => uint64)) private lastAtBy;
    mapping(uint256 => mapping(address => uint8)) private favOf;
    mapping(address => uint256[]) private joined;

    error NoSuchPoem();
    error TitleEmpty();
    error TitleTooLong();
    error LengthOutOfRange();
    error LineEmpty();
    error LineTooLong();
    error NameEmpty();
    error NameTooLong();
    error PoemFinished();
    error NotTwiceInARow();
    error LineTaken();
    error StillFolded();
    error NotFinishedYet();
    error NoSuchLine();
    error OwnLine();

    event PoemStarted(uint256 indexed id, address indexed starter, uint8 length);
    event LineAdded(uint256 indexed id, uint8 number, address indexed who);
    event PoemCompleted(uint256 indexed id);
    event FavouritePicked(uint256 indexed id, address indexed who, uint8 number);

    // ── Writes ──

    /// Starts a poem and writes its first line.
    function startPoem(string calldata title, uint8 length, string calldata firstLine, string calldata name)
        external
        returns (uint256 id)
    {
        if (bytes(title).length == 0) revert TitleEmpty();
        if (bytes(title).length > MAX_TITLE) revert TitleTooLong();
        if (length < MIN_LINES || length > MAX_LINES) revert LengthOutOfRange();
        _checkLine(firstLine);
        if (bytes(name).length == 0) revert NameEmpty();
        if (bytes(name).length > MAX_NAME) revert NameTooLong();
        poems.push(Poem(title, length, msg.sender, uint64(block.timestamp), 0));
        id = poems.length;
        emit PoemStarted(id, msg.sender, length);
        _write(id, firstLine, name);
    }

    /// Adds line `number` (1-based). It must be the next line, so a line written against an
    /// older view of the poem is turned down instead of answering the wrong line.
    /// `name` may be empty to keep the name you used before in this poem.
    function addLine(uint256 id, uint8 number, string calldata text, string calldata name) external {
        Poem storage p = _poem(id);
        if (p.finishedAt != 0) revert PoemFinished();
        Line[] storage ls = lines[id];
        if (number != ls.length + 1) revert LineTaken();
        if (ls[ls.length - 1].who == msg.sender) revert NotTwiceInARow();
        _checkLine(text);
        if (bytes(name).length > MAX_NAME) revert NameTooLong();
        if (bytes(name).length == 0 && linesBy[id][msg.sender] == 0) revert NameEmpty();
        _write(id, text, name);
    }

    /// Picks your favourite line once the poem is finished. Pick again to move it.
    function pickFavourite(uint256 id, uint8 number) external {
        Poem storage p = _poem(id);
        if (p.finishedAt == 0) revert NotFinishedYet();
        Line[] storage ls = lines[id];
        if (number == 0 || number > ls.length) revert NoSuchLine();
        if (ls[number - 1].who == msg.sender) revert OwnLine();
        uint8 old = favOf[id][msg.sender];
        if (old == number) return;
        if (old != 0) ls[old - 1].favs -= 1;
        ls[number - 1].favs += 1;
        favOf[id][msg.sender] = number;
        emit FavouritePicked(id, msg.sender, number);
    }

    // ── Views ──

    function poemCount() external view returns (uint256) {
        return poems.length;
    }

    function getPoem(uint256 id) external view returns (PoemView memory v) {
        Poem storage p = _poem(id);
        Line[] storage ls = lines[id];
        v.title = p.title;
        v.length = p.length;
        v.written = uint8(ls.length);
        v.starter = p.starter;
        v.startedAt = p.startedAt;
        v.finishedAt = p.finishedAt;
        v.lastWriter = ls[ls.length - 1].who;
        v.nowTs = uint64(block.timestamp);
    }

    /// The newest line: the only one shown while the poem is still being written.
    function getLastLine(uint256 id) external view returns (LastLine memory l) {
        _poem(id);
        Line[] storage ls = lines[id];
        Line storage last = ls[ls.length - 1];
        l = LastLine(uint8(ls.length), last.who, names[id][last.who], last.at, last.text);
    }

    /// Everyone who has written, in the order they first wrote, without their words.
    function getWriters(uint256 id) external view returns (WriterView[] memory out) {
        _poem(id);
        address[] storage list = writerList[id];
        out = new WriterView[](list.length);
        for (uint256 i = 0; i < list.length; i++) {
            address w = list[i];
            out[i] = WriterView(w, names[id][w], linesBy[id][w], lastAtBy[id][w], favOf[id][w]);
        }
    }

    /// The whole poem, only once its last line is in.
    function getLines(uint256 id) external view returns (LineView[] memory out) {
        Poem storage p = _poem(id);
        if (p.finishedAt == 0) revert StillFolded();
        Line[] storage ls = lines[id];
        out = new LineView[](ls.length);
        for (uint256 i = 0; i < ls.length; i++) {
            Line storage l = ls[i];
            out[i] = LineView(uint8(i + 1), l.who, names[id][l.who], l.at, l.text, l.favs);
        }
    }

    /// The newest poems this account has written in (at most MAX_MY_POEMS), newest first.
    function poemsOf(address who) external view returns (PoemRow[] memory out) {
        uint256[] storage ids = joined[who];
        uint256 n = ids.length < MAX_MY_POEMS ? ids.length : MAX_MY_POEMS;
        out = new PoemRow[](n);
        for (uint256 i = 0; i < n; i++) {
            uint256 id = ids[ids.length - 1 - i];
            Poem storage p = poems[id - 1];
            Line[] storage ls = lines[id];
            PoemRow memory r = out[i];
            r.id = id;
            r.title = p.title;
            r.length = p.length;
            r.written = uint8(ls.length);
            r.finishedAt = p.finishedAt;
            r.lastWriter = ls[ls.length - 1].who;
            r.myLines = linesBy[id][who];
            r.myFavourite = favOf[id][who];
        }
    }

    // ── Internals ──

    function _poem(uint256 id) private view returns (Poem storage) {
        if (id == 0 || id > poems.length) revert NoSuchPoem();
        return poems[id - 1];
    }

    function _checkLine(string calldata text) private pure {
        if (bytes(text).length == 0) revert LineEmpty();
        if (bytes(text).length > MAX_LINE) revert LineTooLong();
    }

    function _write(uint256 id, string calldata text, string calldata name) private {
        if (linesBy[id][msg.sender] == 0) {
            writerList[id].push(msg.sender);
            joined[msg.sender].push(id);
        }
        if (bytes(name).length != 0) names[id][msg.sender] = name;
        linesBy[id][msg.sender] += 1;
        lastAtBy[id][msg.sender] = uint64(block.timestamp);
        lines[id].push(Line(msg.sender, uint64(block.timestamp), text, 0));
        uint8 number = uint8(lines[id].length);
        emit LineAdded(id, number, msg.sender);
        Poem storage p = poems[id - 1];
        if (number == p.length) {
            p.finishedAt = uint64(block.timestamp);
            emit PoemCompleted(id);
        }
    }
}
