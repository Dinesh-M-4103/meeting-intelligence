from pathlib import Path

import pytest

from app.ingest.parser import (
    DEFAULT_TITLE,
    MAX_LISTED_WARNINGS,
    ParseError,
    format_timestamp,
    parse_timestamp,
    parse_transcript,
    title_from_filename,
)

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"

# file name -> (expected title, utterances, speakers, first start_s, last start_s)
SAMPLES = {
    "sprint-planning.txt": ("Sprint Planning", 34, 4, 8, 1018),
    "incident-postmortem.txt": ("Incident Postmortem", 35, 5, 12, 850),
    "product-launch-sync.txt": ("Product Launch Sync", 30, 5, 10, 715),
}


@pytest.mark.parametrize(("name", "expected"), SAMPLES.items())
def test_sample_transcripts_parse(name: str, expected: tuple[str, int, int, int, int]) -> None:
    title, lines, speakers, first_start, last_start = expected
    text = (SAMPLES_DIR / name).read_text(encoding="utf-8")

    parsed = parse_transcript(text, name)

    assert parsed.title == title
    assert len(parsed.utterances) == lines
    assert len({u.speaker for u in parsed.utterances}) == speakers
    assert parsed.utterances[0].start_s == first_start
    assert parsed.utterances[-1].start_s == last_start
    assert [u.idx for u in parsed.utterances] == list(range(lines))
    assert parsed.warnings == []


def test_sample_timestamps_never_go_backwards() -> None:
    for name in SAMPLES:
        parsed = parse_transcript((SAMPLES_DIR / name).read_text(encoding="utf-8"), name)
        starts = [u.start_s for u in parsed.utterances]
        assert starts == sorted(starts)


def test_both_timestamp_formats_work() -> None:
    parsed = parse_transcript(
        "[01:23] Ana: short form\n[01:02:03] Ben: long form\n[1:02:04] Ana: one digit hour"
    )

    assert [u.start_s for u in parsed.utterances] == [83, 3723, 3724]
    assert [u.speaker for u in parsed.utterances] == ["Ana", "Ben", "Ana"]


def test_text_after_the_first_colon_belongs_to_the_text() -> None:
    parsed = parse_transcript("[00:00:05] Ana: the ratio is 3:1 and [S1] stays")

    assert parsed.utterances[0].speaker == "Ana"
    assert parsed.utterances[0].text == "the ratio is 3:1 and [S1] stays"


def test_continuation_lines_are_appended_to_the_previous_utterance() -> None:
    text = "[00:00:01] Ana: first part\nsecond part\n\nthird part\n[00:00:09] Ben: next speaker"

    parsed = parse_transcript(text)

    assert len(parsed.utterances) == 2
    assert parsed.utterances[0].text == "first part second part third part"
    assert parsed.utterances[1].text == "next speaker"


def test_each_line_stays_its_own_utterance_even_for_the_same_speaker() -> None:
    parsed = parse_transcript("[00:00:01] Ana: one\n[00:00:04] Ana: two\n[00:00:09] Ana: three")

    assert [u.text for u in parsed.utterances] == ["one", "two", "three"]


def test_title_line_sets_the_title_and_is_not_an_utterance() -> None:
    parsed = parse_transcript(
        "\n  title: Q4 Roadmap Review \n[00:00:01] Ana: hi", "ignored-name.txt"
    )

    assert parsed.title == "Q4 Roadmap Review"
    assert len(parsed.utterances) == 1


def test_title_falls_back_to_the_file_name_then_to_a_default() -> None:
    line = "[00:00:01] Ana: hi"

    assert parse_transcript(line, "sprint-planning.txt").title == "Sprint Planning"
    assert parse_transcript(line, "C:\\docs\\weekly_sync_notes.txt").title == "Weekly Sync Notes"
    assert parse_transcript(line).title == DEFAULT_TITLE
    assert parse_transcript(line, ".txt").title == DEFAULT_TITLE
    assert parse_transcript("Title:\n" + line).title == DEFAULT_TITLE


def test_title_from_filename_keeps_existing_capitals() -> None:
    assert title_from_filename("INC-2291-review.txt") == "INC 2291 Review"
    assert title_from_filename(None) is None


def test_bom_crlf_and_extra_spaces_are_cleaned() -> None:
    text = (
        "\ufeff[00:00:01]   Ana   Smith :  hello    there  \r\n"
        "\r\n"
        "   [00:00:05] Ben:\ttabbed \t text\r\n"
    )

    parsed = parse_transcript(text)

    assert [(u.speaker, u.text) for u in parsed.utterances] == [
        ("Ana Smith", "hello there"),
        ("Ben", "tabbed text"),
    ]
    assert parsed.warnings == []


def test_speaker_names_keep_their_casing() -> None:
    parsed = parse_transcript("[00:00:01] DJ McKay: hi\n[00:00:02] dr. o'Neil: hello")

    assert [u.speaker for u in parsed.utterances] == ["DJ McKay", "dr. o'Neil"]


@pytest.mark.parametrize("text", ["", "   ", "\n\n\r\n", "\ufeff", "\ufeff \n"])
def test_empty_input_raises_empty_transcript(text: str) -> None:
    with pytest.raises(ParseError) as error:
        parse_transcript(text)

    assert error.value.code == "empty_transcript"
    assert error.value.message


@pytest.mark.parametrize(
    "text",
    [
        "just some random text\nwith two lines",
        "Title: Only a title",
        "[00:00:01] no speaker colon here",
        "Ana: missing the timestamp",
    ],
)
def test_text_without_valid_lines_raises_invalid_format(text: str) -> None:
    with pytest.raises(ParseError) as error:
        parse_transcript(text)

    assert error.value.code == "invalid_format"
    assert "[00:01:23] Speaker: text" in error.value.message


def test_backwards_timestamp_is_kept_with_a_warning() -> None:
    parsed = parse_transcript("[00:01:00] Ana: one\n[00:00:30] Ben: two\n[00:02:00] Ana: three")

    assert [u.start_s for u in parsed.utterances] == [60, 30, 120]
    assert len(parsed.warnings) == 1
    assert "Line 2" in parsed.warnings[0]
    assert "earlier" in parsed.warnings[0]


def test_equal_timestamps_are_not_a_warning() -> None:
    parsed = parse_transcript("[00:00:10] Ana: one\n[00:00:10] Ben: two")

    assert parsed.warnings == []


def test_lines_before_the_first_utterance_are_skipped_with_a_warning() -> None:
    parsed = parse_transcript("Weekly sync\nAttendees: Ana, Ben\n[00:00:01] Ana: hi")

    assert len(parsed.utterances) == 1
    assert parsed.warnings == ["Skipped 2 line(s) before the first utterance (first one: line 1)."]


def test_invalid_timestamp_lines_are_skipped_not_glued_to_the_previous_line() -> None:
    parsed = parse_transcript("[00:00:01] Ana: hi\n[75:10] Ben: bad minutes\n[00:00:09] Ana: bye")

    assert [u.text for u in parsed.utterances] == ["hi", "bye"]
    assert len(parsed.warnings) == 1
    assert "Line 2" in parsed.warnings[0]


def test_lines_with_a_timestamp_but_no_speaker_or_text_are_skipped_with_warnings() -> None:
    text = "[00:00:01] Ana: hi\n[00:00:02] Ben:\n[00:00:03] just words\n[00:00:04] Ana: bye"

    parsed = parse_transcript(text)

    assert [u.text for u in parsed.utterances] == ["hi", "bye"]
    assert len(parsed.warnings) == 2


def test_warnings_of_one_kind_are_capped() -> None:
    extra = 5
    count = MAX_LISTED_WARNINGS + extra + 1  # the first line cannot go backwards
    # Every line is one minute earlier than the line before it.
    lines = [f"[00:{count - i:02d}:00] Ana: back {i}" for i in range(count)]

    parsed = parse_transcript("\n".join(lines))

    assert len(parsed.utterances) == count
    assert len(parsed.warnings) == MAX_LISTED_WARNINGS + 1
    assert parsed.warnings[-1] == f"... and {extra} more backwards warning(s)."


def test_timestamp_helpers_match_the_frontend() -> None:
    assert parse_timestamp("01:02:03") == 3723
    assert parse_timestamp("1:02:03") == 3723
    assert parse_timestamp("04:12") == 252
    assert format_timestamp(3723) == "1:02:03"
    assert format_timestamp(252) == "04:12"
    assert format_timestamp(0) == "00:00"
    assert format_timestamp(3599) == "59:59"
    assert format_timestamp(3600) == "1:00:00"
    assert format_timestamp(61.9) == "01:01"
    assert format_timestamp(-4) == "00:00"


@pytest.mark.parametrize("seconds", [0, 5, 59, 60, 252, 3599, 3600, 3723, 36000, 86399])
def test_timestamp_helpers_round_trip(seconds: int) -> None:
    assert parse_timestamp(format_timestamp(seconds)) == seconds


@pytest.mark.parametrize(
    "value", ["", "12", "1:75", "75:10", "ab:cd", "1:2:3:4", "-1:30", "1.5:30", "１２:３０"]
)
def test_parse_timestamp_rejects_invalid_values(value: str) -> None:
    with pytest.raises(ValueError, match="Not a timestamp"):
        parse_timestamp(value)


def test_words_on_the_next_line_belong_to_a_speaker_line_with_an_empty_body() -> None:
    parsed = parse_transcript("[00:01] A: hi\n[00:02] B:\nwrapped text for B\n[00:03] A: ok")

    assert [(u.speaker, u.text) for u in parsed.utterances] == [
        ("A", "hi"),
        ("B", "wrapped text for B"),
        ("A", "ok"),
    ]
    assert parsed.warnings == []


def test_continuation_of_a_skipped_line_is_not_glued_to_the_previous_speaker() -> None:
    text = "[00:01] A: hi\n[00:02] B: x\n[00:75] C: bad time\nwrapped text of C\n[00:09] A: ok"

    parsed = parse_transcript(text)

    assert [(u.speaker, u.text) for u in parsed.utterances] == [
        ("A", "hi"),
        ("B", "x"),
        ("A", "ok"),
    ]
    assert len(parsed.warnings) == 2
    assert "Line 3" in parsed.warnings[0]
    assert "Line 4" in parsed.warnings[1]


def test_bom_and_zero_width_characters_are_removed_anywhere() -> None:
    text = "[00:01] A: x\n\ufeff[00:02] B: y\n  \ufeff[00:03] A\u200b: z"

    parsed = parse_transcript(text)

    assert [(u.speaker, u.text) for u in parsed.utterances] == [("A", "x"), ("B", "y"), ("A", "z")]
    assert parsed.warnings == []


def test_unicode_line_separators_start_a_new_line() -> None:
    text = "[00:01] A: hi\u2028[00:02] B: x\x0c[00:03] A: y\x85[00:04] B: z"

    parsed = parse_transcript(text)

    assert [u.text for u in parsed.utterances] == ["hi", "x", "y", "z"]
