"""Measure MiniLM token counts of chunk embed_text for the sample transcripts.

Run from backend/: python -m app.scripts.measure_chunks
Needs the MiniLM tokenizer (downloaded once from Hugging Face).
"""

from pathlib import Path

from transformers import AutoTokenizer

from app.config import get_settings
from app.ingest.chunker import chunk_utterances
from app.ingest.parser import parse_transcript

SAMPLES_DIR = Path(__file__).resolve().parents[3] / "samples"
MODEL_TOKEN_LIMIT = 256


def main() -> None:
    settings = get_settings()
    tokenizer = AutoTokenizer.from_pretrained(f"sentence-transformers/{settings.embedding_model}")
    print(f"chunk_max_chars={settings.chunk_max_chars}, limit={MODEL_TOKEN_LIMIT} tokens")
    print(f"{'file':<28}{'chunks':>7}{'min':>6}{'avg':>7}{'max':>6}{'>256':>6}")
    total_over = 0
    for path in sorted(SAMPLES_DIR.glob("*.txt")):
        parsed = parse_transcript(path.read_text(encoding="utf-8"), path.name)
        chunks = chunk_utterances(
            path.stem,
            parsed.title,
            parsed.utterances,
            settings.chunk_max_chars,
            settings.chunk_overlap_turns,
        )
        counts = [len(tokenizer(c.embed_text)["input_ids"]) for c in chunks]
        over = sum(1 for n in counts if n > MODEL_TOKEN_LIMIT)
        total_over += over
        print(
            f"{path.name:<28}{len(counts):>7}{min(counts):>6}"
            f"{sum(counts) / len(counts):>7.1f}{max(counts):>6}{over:>6}"
        )
    print(f"chunks over {MODEL_TOKEN_LIMIT} tokens: {total_over}")


if __name__ == "__main__":
    main()
