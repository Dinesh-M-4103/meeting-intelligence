from pathlib import Path

import pytest

from app.ingest.chunker import Chunk, chunk_utterances
from app.ingest.parser import Utterance, format_timestamp, parse_transcript

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"
SAMPLE_NAMES = ["sprint-planning.txt", "incident-postmortem.txt", "product-launch-sync.txt"]
MAX_CHARS = 800


def utt(idx: int, speaker: str, start_s: int, text: str) -> Utterance:
    return Utterance(idx=idx, speaker=speaker, start_s=start_s, text=text)


def line_of(u: Utterance) -> str:
    return f"[{format_timestamp(u.start_s)}] {u.speaker}: {u.text}"


def many(count: int, chars: int = 100) -> list[Utterance]:
    """`count` utterances alternating between two speakers, each with about `chars` of text."""
    return [
        utt(i, "Ana" if i % 2 == 0 else "Ben", i * 10, f"{i:03d} " + "x" * (chars - 4))
        for i in range(count)
    ]


def lines_of(chunk: Chunk) -> list[str]:
    return chunk.text.split("\n")


def load_sample(name: str) -> tuple[str, list[Utterance]]:
    parsed = parse_transcript((SAMPLES_DIR / name).read_text(encoding="utf-8"), name)
    return parsed.title, parsed.utterances


def sample_chunks(name: str, max_chars: int = MAX_CHARS, overlap: int = 1) -> list[Chunk]:
    title, utterances = load_sample(name)
    return chunk_utterances("m1", title, utterances, max_chars, overlap)


# --- the three sample transcripts -------------------------------------------------------


@pytest.mark.parametrize("name", SAMPLE_NAMES)
def test_sample_chunk_statistics(name: str) -> None:
    _, utterances = load_sample(name)
    chunks = sample_chunks(name)
    sizes = [len(c.embed_text) for c in chunks]
    per_chunk = [c.utterance_end - c.utterance_start + 1 for c in chunks]

    print(
        f"\n{name:26} utterances={len(utterances):3d}  chunks={len(chunks):2d}  "
        f"avg_chars={sum(sizes) / len(sizes):6.1f}  max_chars={max(sizes):3d}  "
        f"avg_utterances_per_chunk={sum(per_chunk) / len(per_chunk):.1f}"
    )

    assert len(chunks) > 1


@pytest.mark.parametrize("name", SAMPLE_NAMES)
def test_sample_embed_text_never_exceeds_max_chars(name: str) -> None:
    assert all(len(c.embed_text) <= MAX_CHARS for c in sample_chunks(name))


@pytest.mark.parametrize("name", SAMPLE_NAMES)
def test_sample_every_utterance_is_in_a_chunk_in_order(name: str) -> None:
    _, utterances = load_sample(name)
    chunks = sample_chunks(name)

    covered = [i for c in chunks for i in range(c.utterance_start, c.utterance_end + 1)]
    assert set(covered) == {u.idx for u in utterances}
    assert [c.utterance_start for c in chunks] == sorted(c.utterance_start for c in chunks)
    # Reading the chunks one after another (skipping repeated lines) gives the transcript back.
    seen: list[str] = []
    for chunk in chunks:
        seen += [line for line in lines_of(chunk) if line not in seen]
    assert seen == [line_of(u) for u in utterances]


@pytest.mark.parametrize("name", SAMPLE_NAMES)
def test_sample_chunks_never_cut_an_utterance(name: str) -> None:
    _, utterances = load_sample(name)
    whole_lines = {line_of(u) for u in utterances}

    for chunk in sample_chunks(name):
        assert set(lines_of(chunk)) <= whole_lines


@pytest.mark.parametrize("name", SAMPLE_NAMES)
def test_sample_next_chunk_starts_with_the_last_utterance_of_the_previous_one(name: str) -> None:
    chunks = sample_chunks(name)

    for before, after in zip(chunks, chunks[1:], strict=False):
        assert lines_of(after)[0] == lines_of(before)[-1]


@pytest.mark.parametrize("name", SAMPLE_NAMES)
def test_sample_every_chunk_moves_forward(name: str) -> None:
    chunks = sample_chunks(name)

    ends = [c.utterance_end for c in chunks]
    assert all(later > earlier for earlier, later in zip(ends, ends[1:], strict=False))


# --- fields, header, ids ----------------------------------------------------------------


def test_empty_utterance_list_gives_no_chunks() -> None:
    assert chunk_utterances("m1", "Title", [], MAX_CHARS, 1) == []


def test_chunk_fields_are_correct() -> None:
    utterances = [
        utt(0, "Ana", 10, "Hello."),
        utt(1, "Ben", 20, "Hi."),
        utt(2, "Ana", 35, "Ready?"),
        utt(3, "Cy", 50, "Yes."),
    ]

    [chunk] = chunk_utterances("m1", "Sprint Planning", utterances, MAX_CHARS, 1)

    assert chunk.id == "m1-0000"
    assert chunk.meeting_id == "m1"
    assert chunk.seq == 0
    assert (chunk.utterance_start, chunk.utterance_end) == (0, 3)
    assert (chunk.start_s, chunk.end_s) == (10, 50)
    assert chunk.speakers == ["Ana", "Ben", "Cy"]
    assert chunk.text == "\n".join(line_of(u) for u in utterances)


def test_embed_text_is_a_context_header_plus_the_text() -> None:
    utterances = [utt(0, "Ana", 10, "Hello."), utt(1, "Ben", 3725, "Hi.")]

    [chunk] = chunk_utterances("m1", "Sprint Planning", utterances, MAX_CHARS, 1)

    header = "Meeting: Sprint Planning | 00:10–1:02:05 | Speakers: Ana, Ben"
    assert chunk.embed_text == f"{header}\n{chunk.text}"


def test_chunk_range_and_times_follow_the_lines_in_the_chunk() -> None:
    chunks = chunk_utterances("m1", "T", many(12), 450, 0)

    assert len(chunks) > 1
    for chunk in chunks:
        covered = [u for u in many(12) if chunk.utterance_start <= u.idx <= chunk.utterance_end]
        assert chunk.start_s == covered[0].start_s
        assert chunk.end_s == covered[-1].start_s
        assert len(lines_of(chunk)) == len(covered)


def test_speakers_are_unique_and_in_order_of_appearance() -> None:
    utterances = [utt(i, name, i, "ok") for i, name in enumerate(["B", "A", "B", "C", "A"])]

    [chunk] = chunk_utterances("m1", "T", utterances, MAX_CHARS, 1)

    assert chunk.speakers == ["B", "A", "C"]


def test_ids_are_deterministic_and_unique() -> None:
    first = chunk_utterances("m1", "T", many(30), 450, 1)
    second = chunk_utterances("m1", "T", many(30), 450, 1)

    assert [c.id for c in first] == [c.id for c in second]
    assert len({c.id for c in first}) == len(first)
    assert first[0].id == "m1-0000"
    assert first[10].id == "m1-0010"
    assert [c.seq for c in first] == list(range(len(first)))


def test_a_long_title_is_shortened_in_the_header_only() -> None:
    title = "Very long meeting title " * 20

    [chunk] = chunk_utterances("m1", title, [utt(0, "Ana", 0, "Hi.")], MAX_CHARS, 1)

    header = chunk.embed_text.split("\n")[0]
    assert header.startswith("Meeting: Very long meeting title")
    assert "…" in header
    assert len(header) < 160


# --- packing and overlap ----------------------------------------------------------------


def test_chunks_stay_within_max_chars_and_cut_no_utterance() -> None:
    utterances = many(40, chars=90)
    chunks = chunk_utterances("m1", "Planning", utterances, 400, 1)

    assert len(chunks) > 3
    assert all(len(c.embed_text) <= 400 for c in chunks)
    assert all(set(lines_of(c)) <= {line_of(u) for u in utterances} for c in chunks)


def test_overlap_repeats_the_last_utterances_of_the_previous_chunk() -> None:
    for turns in (1, 2):
        chunks = chunk_utterances("m1", "T", many(20), 500, turns)

        assert len(chunks) > 2
        for before, after in zip(chunks, chunks[1:], strict=False):
            assert lines_of(after)[:turns] == lines_of(before)[-turns:]


def test_without_overlap_no_utterance_is_repeated() -> None:
    chunks = chunk_utterances("m1", "T", many(20), 500, 0)

    all_lines = [line for c in chunks for line in lines_of(c)]
    assert len(all_lines) == len(set(all_lines)) == 20


def test_overlap_is_dropped_when_it_leaves_no_room_for_new_text() -> None:
    utterances = [utt(i, "Ana", i, "y" * 300) for i in range(3)]

    chunks = chunk_utterances("m1", "T", utterances, 450, 1)

    assert [lines_of(c) for c in chunks] == [[line_of(u)] for u in utterances]


def test_overlap_larger_than_the_chunk_still_terminates_and_covers_everything() -> None:
    utterances = many(15)

    chunks = chunk_utterances("m1", "T", utterances, 400, 100)

    assert 1 < len(chunks) <= len(utterances)
    ends = [c.utterance_end for c in chunks]
    assert all(later > earlier for earlier, later in zip(ends, ends[1:], strict=False))
    assert {i for c in chunks for i in range(c.utterance_start, c.utterance_end + 1)} == set(
        range(15)
    )
    assert all(len(c.embed_text) <= 400 for c in chunks)


def test_invalid_settings_are_rejected() -> None:
    with pytest.raises(ValueError, match="max_chars"):
        chunk_utterances("m1", "T", many(2), 0, 1)
    with pytest.raises(ValueError, match="overlap_turns"):
        chunk_utterances("m1", "T", many(2), 400, -1)


# --- utterances longer than a chunk -----------------------------------------------------

SENTENCES = [f"This is sentence number {i} of a long answer." for i in range(12)]


def test_a_long_utterance_is_split_on_sentences_and_keeps_speaker_and_time() -> None:
    long_one = utt(3, "Priya", 65, " ".join(SENTENCES))

    chunks = chunk_utterances("m1", "T", [long_one], 250, 0)

    assert len(chunks) > 1
    prefix = "[01:05] Priya: "
    parts = []
    for chunk in chunks:
        assert len(chunk.embed_text) <= 250
        assert chunk.speakers == ["Priya"]
        assert (chunk.utterance_start, chunk.utterance_end) == (3, 3)
        assert (chunk.start_s, chunk.end_s) == (65, 65)
        [line] = lines_of(chunk)
        assert line.startswith(prefix)
        assert line.endswith(".")  # every cut is at the end of a sentence
        parts.append(line.removeprefix(prefix))
    assert " ".join(parts) == long_one.text


def test_a_long_utterance_between_short_ones_leaves_the_neighbours_whole() -> None:
    utterances = [
        utt(0, "Ana", 0, "Before."),
        utt(1, "Ben", 10, " ".join(SENTENCES)),
        utt(2, "Ana", 20, "After."),
    ]

    chunks = chunk_utterances("m1", "T", utterances, 250, 1)

    ends = [c.utterance_end for c in chunks]
    assert ends == sorted(ends)
    assert any(line_of(utterances[0]) in lines_of(c) for c in chunks)
    assert any(line_of(utterances[2]) in lines_of(c) for c in chunks)
    assert all(len(c.embed_text) <= 250 for c in chunks)


def test_with_overlap_a_long_utterance_still_loses_no_sentence() -> None:
    chunks = chunk_utterances("m1", "T", [utt(0, "Ana", 0, " ".join(SENTENCES))], 250, 1)

    joined = "\n".join(c.text for c in chunks)
    assert all(sentence in joined for sentence in SENTENCES)


def test_a_sentence_longer_than_a_chunk_is_split_on_word_boundaries() -> None:
    text = " ".join(f"word{i}" for i in range(120))  # one sentence, no punctuation

    chunks = chunk_utterances("m1", "T", [utt(0, "Ana", 0, text)], 200, 0)

    assert len(chunks) > 1
    prefix = "[00:00] Ana: "
    parts = [lines_of(c)[0].removeprefix(prefix) for c in chunks]
    assert " ".join(parts) == text  # no word was cut
    assert all(len(c.embed_text) <= 200 for c in chunks)


def test_a_single_word_longer_than_a_chunk_is_kept_whole() -> None:
    giant = "x" * 500

    chunks = chunk_utterances("m1", "T", [utt(0, "Ana", 0, f"before {giant} after")], 200, 0)

    assert any(giant in c.text for c in chunks)
    too_long = [c for c in chunks if len(c.embed_text) > 200]
    assert len(too_long) == 1
    assert giant in too_long[0].text
