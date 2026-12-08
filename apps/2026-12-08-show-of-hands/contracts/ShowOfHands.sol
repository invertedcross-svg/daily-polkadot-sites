// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Show of Hands: quick group decisions. Anyone can ask a question with two to six
/// answers and a closing time; every account gets one hand per poll and may move it
/// until the poll closes. Counts are public and nobody, including the deployer or the
/// poll's creator, can change them or close a poll early.
/// No owner and no admin functions, because the deployer key is a public testnet key.
contract ShowOfHands {
    uint256 public constant MAX_QUESTION_BYTES = 140;
    uint256 public constant MAX_OPTION_BYTES = 60;
    uint256 public constant MIN_OPTIONS = 2;
    uint256 public constant MAX_OPTIONS = 6;
    uint256 public constant MIN_MINUTES = 5;
    uint256 public constant MAX_MINUTES = 30 days / 1 minutes;
    uint256 public constant MAX_PAGE = 20;

    struct Poll {
        address creator;
        uint64 opensAt;
        uint64 closesAt;
        uint32 voters;
        string question;
        string[] options;
        uint32[] counts;
    }

    Poll[] private polls;
    /// poll id => voter => chosen option + 1 (0 means no hand raised).
    mapping(uint256 => mapping(address => uint8)) private hands;

    error QuestionEmpty();
    error QuestionTooLong();
    error TooFewOptions();
    error TooManyOptions();
    error OptionEmpty();
    error OptionTooLong();
    error DuplicateOption();
    error DurationOutOfRange();
    error NoSuchPoll();
    error PollClosed();
    error NoSuchOption();
    error SameChoice();

    event PollCreated(uint256 indexed id, address indexed creator, uint64 closesAt);
    event HandRaised(uint256 indexed id, address indexed voter, uint8 option, uint8 previous);

    /// Seconds since 1970. pallet-revive versions differ on whether block.timestamp is in
    /// seconds or milliseconds, so normalise it here: seconds now are about 1.8e9.
    function _now() internal view returns (uint64) {
        uint256 t = block.timestamp;
        return uint64(t > 1e11 ? t / 1000 : t);
    }

    function clock() external view returns (uint64) {
        return _now();
    }

    function pollCount() external view returns (uint256) {
        return polls.length;
    }

    function createPoll(string calldata question, string[] calldata options, uint32 durationMinutes)
        external
        returns (uint256 id)
    {
        uint256 qLen = bytes(question).length;
        if (qLen == 0) revert QuestionEmpty();
        if (qLen > MAX_QUESTION_BYTES) revert QuestionTooLong();
        uint256 n = options.length;
        if (n < MIN_OPTIONS) revert TooFewOptions();
        if (n > MAX_OPTIONS) revert TooManyOptions();
        for (uint256 i = 0; i < n; i++) {
            uint256 len = bytes(options[i]).length;
            if (len == 0) revert OptionEmpty();
            if (len > MAX_OPTION_BYTES) revert OptionTooLong();
            bytes32 h = keccak256(bytes(options[i]));
            for (uint256 j = 0; j < i; j++) {
                if (keccak256(bytes(options[j])) == h) revert DuplicateOption();
            }
        }
        if (durationMinutes < MIN_MINUTES || durationMinutes > MAX_MINUTES) revert DurationOutOfRange();

        uint64 start = _now();
        Poll storage p = polls.push();
        p.creator = msg.sender;
        p.opensAt = start;
        p.closesAt = start + uint64(durationMinutes) * 60;
        p.question = question;
        for (uint256 i = 0; i < n; i++) {
            p.options.push(options[i]);
            p.counts.push(0);
        }
        id = polls.length; // ids start at 1
        emit PollCreated(id, msg.sender, p.closesAt);
    }

    /// Raise your hand for `option` (0-based), or move it there from another answer.
    function vote(uint256 id, uint8 option) external {
        Poll storage p = _poll(id);
        if (_now() >= p.closesAt) revert PollClosed();
        if (option >= p.options.length) revert NoSuchOption();
        uint8 prev = hands[id][msg.sender];
        if (prev == option + 1) revert SameChoice();
        if (prev == 0) {
            p.voters += 1;
        } else {
            p.counts[prev - 1] -= 1;
        }
        p.counts[option] += 1;
        hands[id][msg.sender] = option + 1;
        emit HandRaised(id, msg.sender, option, prev);
    }

    /// Everything the poll screen shows, plus the chain's clock so the site can count down.
    function getPoll(uint256 id)
        external
        view
        returns (
            address creator,
            uint64 opensAt,
            uint64 closesAt,
            uint64 nowTs,
            uint32 voters,
            string memory question,
            string[] memory options,
            uint32[] memory counts
        )
    {
        Poll storage p = _poll(id);
        return (p.creator, p.opensAt, p.closesAt, _now(), p.voters, p.question, p.options, p.counts);
    }

    /// The answer `voter` chose, plus one; 0 means they haven't raised a hand.
    function handOf(uint256 id, address voter) external view returns (uint8) {
        _poll(id);
        return hands[id][voter];
    }

    /// Newest polls first: up to `limit` (at most 20) polls with ids below `beforeId`.
    /// Pass 0 for `beforeId` to start from the newest.
    function recent(uint256 beforeId, uint256 limit)
        external
        view
        returns (
            uint256[] memory ids,
            string[] memory questions,
            uint64[] memory closesAt,
            uint32[] memory voters,
            address[] memory creators,
            uint64 nowTs
        )
    {
        uint256 top = beforeId == 0 || beforeId > polls.length + 1 ? polls.length + 1 : beforeId;
        if (limit > MAX_PAGE) limit = MAX_PAGE;
        uint256 n = top - 1 < limit ? top - 1 : limit;
        ids = new uint256[](n);
        questions = new string[](n);
        closesAt = new uint64[](n);
        voters = new uint32[](n);
        creators = new address[](n);
        for (uint256 k = 0; k < n; k++) {
            uint256 id = top - 1 - k;
            Poll storage p = polls[id - 1];
            ids[k] = id;
            questions[k] = p.question;
            closesAt[k] = p.closesAt;
            voters[k] = p.voters;
            creators[k] = p.creator;
        }
        nowTs = _now();
    }

    function _poll(uint256 id) internal view returns (Poll storage) {
        if (id == 0 || id > polls.length) revert NoSuchPoll();
        return polls[id - 1];
    }
}
