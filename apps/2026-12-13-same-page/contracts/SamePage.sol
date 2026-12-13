// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Same Page: a spoiler-safe read-along for a book club.
/// Anyone can start a club for one book and share its link. Each reader keeps one bookmark
/// (the number of chapters they have finished) and can leave short notes on chapters.
/// The rule that keeps it spoiler-safe is enforced here: you can only write about a chapter
/// you have reached. Notes stay public on Paseo; the site folds the ones past your bookmark.
/// Nobody can move anyone else's bookmark or touch anyone else's notes.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract SamePage {
    uint256 public constant MAX_TITLE = 60; // bytes
    uint256 public constant MAX_AUTHOR = 48;
    uint256 public constant MAX_NAME = 24;
    uint256 public constant MAX_NOTE = 280;
    uint16 public constant MAX_CHAPTERS = 150;
    uint32 public constant MAX_READERS = 40; // per club, so every view loop stays bounded
    uint32 public constant MAX_NOTES = 600; // per club
    uint256 public constant MAX_PAGE = 60;
    uint256 public constant MAX_MY_CLUBS = 20;

    struct Club {
        string title;
        string author;
        uint16 chapters;
        uint64 finishBy; // unix seconds, 0 = no date
        address starter;
        uint64 startedAt;
    }

    struct Reader {
        string name;
        uint16 at; // chapters finished, 0..chapters
        uint64 joinedAt;
        uint64 movedAt;
    }

    struct ReaderView {
        address who;
        string name;
        uint16 at;
        uint64 joinedAt;
        uint64 movedAt;
    }

    struct Note {
        address who;
        uint16 chapter;
        uint64 at;
        bool gone; // removed by its writer
        string text;
    }

    struct ClubView {
        string title;
        string author;
        uint16 chapters;
        uint64 finishBy;
        address starter;
        uint64 startedAt;
        uint32 readers;
        uint32 notes;
        uint64 nowTs;
    }

    struct ClubRow {
        uint256 id;
        string title;
        string author;
        uint16 chapters;
        uint16 myAt;
        uint32 readers;
        uint64 finishBy;
    }

    Club[] private clubs; // id = index + 1
    mapping(uint256 => address[]) private readerList;
    mapping(uint256 => mapping(address => Reader)) private readers;
    mapping(uint256 => mapping(address => bool)) private isReader;
    mapping(uint256 => Note[]) private notes;
    mapping(address => uint256[]) private joined;

    error NoSuchClub();
    error TitleEmpty();
    error TitleTooLong();
    error AuthorTooLong();
    error ChaptersOutOfRange();
    error FinishByPassed();
    error NameEmpty();
    error NameTooLong();
    error ClubFull();
    error ChapterOutOfRange();
    error NotInClub();
    error NotThereYet();
    error NoteEmpty();
    error NoteTooLong();
    error NotesFull();
    error NoSuchNote();
    error NotYourNote();

    event ClubStarted(uint256 indexed id, address indexed starter);
    event Joined(uint256 indexed id, address indexed who);
    event PlaceSet(uint256 indexed id, address indexed who, uint16 at);
    event NoteAdded(uint256 indexed id, uint256 index, address indexed who, uint16 chapter);
    event NoteRemoved(uint256 indexed id, uint256 index, address indexed who);

    // ── Writes ──

    /// Starts a club for one book. The starter joins with the bookmark at the start.
    function startClub(string calldata title, string calldata author, uint16 chapters, uint64 finishBy, string calldata name)
        external
        returns (uint256 id)
    {
        if (bytes(title).length == 0) revert TitleEmpty();
        if (bytes(title).length > MAX_TITLE) revert TitleTooLong();
        if (bytes(author).length > MAX_AUTHOR) revert AuthorTooLong();
        if (chapters == 0 || chapters > MAX_CHAPTERS) revert ChaptersOutOfRange();
        if (finishBy != 0 && finishBy <= block.timestamp) revert FinishByPassed();
        _checkName(name);
        clubs.push(Club(title, author, chapters, finishBy, msg.sender, uint64(block.timestamp)));
        id = clubs.length;
        emit ClubStarted(id, msg.sender);
        _join(id, name);
    }

    /// Moves your bookmark (joining the club first if you are new). `name` may be empty to keep yours.
    function setPlace(uint256 id, uint16 at, string calldata name) external {
        Club storage c = _club(id);
        if (at > c.chapters) revert ChapterOutOfRange();
        if (!isReader[id][msg.sender]) {
            _checkName(name);
            _join(id, name);
        } else if (bytes(name).length != 0) {
            if (bytes(name).length > MAX_NAME) revert NameTooLong();
            readers[id][msg.sender].name = name;
        }
        Reader storage r = readers[id][msg.sender];
        r.at = at;
        r.movedAt = uint64(block.timestamp);
        emit PlaceSet(id, msg.sender, at);
    }

    /// Leaves a note on a chapter you have finished.
    function addNote(uint256 id, uint16 chapter, string calldata text) external {
        Club storage c = _club(id);
        if (!isReader[id][msg.sender]) revert NotInClub();
        if (chapter == 0 || chapter > c.chapters) revert ChapterOutOfRange();
        if (chapter > readers[id][msg.sender].at) revert NotThereYet();
        if (bytes(text).length == 0) revert NoteEmpty();
        if (bytes(text).length > MAX_NOTE) revert NoteTooLong();
        if (notes[id].length >= MAX_NOTES) revert NotesFull();
        notes[id].push(Note(msg.sender, chapter, uint64(block.timestamp), false, text));
        emit NoteAdded(id, notes[id].length - 1, msg.sender, chapter);
    }

    /// Removes one of your own notes. Paseo's history still holds the text.
    function removeNote(uint256 id, uint256 index) external {
        _club(id);
        if (index >= notes[id].length) revert NoSuchNote();
        Note storage n = notes[id][index];
        if (n.who != msg.sender) revert NotYourNote();
        if (n.gone) revert NoSuchNote();
        n.gone = true;
        n.text = "";
        emit NoteRemoved(id, index, msg.sender);
    }

    // ── Views ──

    function clubCount() external view returns (uint256) {
        return clubs.length;
    }

    function getClub(uint256 id) external view returns (ClubView memory v) {
        Club storage c = _club(id);
        v = ClubView(
            c.title,
            c.author,
            c.chapters,
            c.finishBy,
            c.starter,
            c.startedAt,
            uint32(readerList[id].length),
            uint32(notes[id].length),
            uint64(block.timestamp)
        );
    }

    /// Every reader in the club, in the order they joined (at most MAX_READERS).
    function getReaders(uint256 id) external view returns (ReaderView[] memory out) {
        _club(id);
        address[] storage list = readerList[id];
        out = new ReaderView[](list.length);
        for (uint256 i = 0; i < list.length; i++) {
            Reader storage r = readers[id][list[i]];
            out[i] = ReaderView(list[i], r.name, r.at, r.joinedAt, r.movedAt);
        }
    }

    /// Notes from index `from` (0-based), at most `count` (capped at MAX_PAGE).
    function getNotes(uint256 id, uint256 from, uint256 count) external view returns (Note[] memory out) {
        _club(id);
        Note[] storage all = notes[id];
        if (count > MAX_PAGE) count = MAX_PAGE;
        if (from >= all.length) return new Note[](0);
        uint256 end = from + count;
        if (end > all.length) end = all.length;
        out = new Note[](end - from);
        for (uint256 i = from; i < end; i++) out[i - from] = all[i];
    }

    /// The newest clubs this account has joined (at most MAX_MY_CLUBS), newest first.
    function clubsOf(address who) external view returns (ClubRow[] memory out) {
        uint256[] storage ids = joined[who];
        uint256 n = ids.length < MAX_MY_CLUBS ? ids.length : MAX_MY_CLUBS;
        out = new ClubRow[](n);
        for (uint256 i = 0; i < n; i++) {
            uint256 id = ids[ids.length - 1 - i];
            Club storage c = clubs[id - 1];
            out[i] = ClubRow(id, c.title, c.author, c.chapters, readers[id][who].at, uint32(readerList[id].length), c.finishBy);
        }
    }

    // ── Internals ──

    function _club(uint256 id) private view returns (Club storage) {
        if (id == 0 || id > clubs.length) revert NoSuchClub();
        return clubs[id - 1];
    }

    function _checkName(string calldata name) private pure {
        if (bytes(name).length == 0) revert NameEmpty();
        if (bytes(name).length > MAX_NAME) revert NameTooLong();
    }

    function _join(uint256 id, string calldata name) private {
        if (readerList[id].length >= MAX_READERS) revert ClubFull();
        readerList[id].push(msg.sender);
        isReader[id][msg.sender] = true;
        readers[id][msg.sender] = Reader(name, 0, uint64(block.timestamp), uint64(block.timestamp));
        joined[msg.sender].push(id);
        emit Joined(id, msg.sender);
    }
}
