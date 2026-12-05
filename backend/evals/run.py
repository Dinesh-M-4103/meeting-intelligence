"""Evaluation CLI. From backend/:  python -m evals.run [--answers]

Retrieval only by default (real embedding model, no LLM, no API key needed). `--answers` also
ingests the samples with the real LLM and checks the answers (needs GEMINI_API_KEY).
Results are written to docs/eval-report.md.
"""

import argparse
import logging
import tempfile
from pathlib import Path

from app.config import get_settings
from app.rag.embeddings import MiniLMEmbedder
from app.rag.vector_store import ChromaVectorStore
from evals.answers import AnswerOutcome, run_answers
from evals.dataset import load_questions
from evals.metrics import summarize
from evals.report import render_report
from evals.retrieval import evaluate_retrieval, index_samples

ROOT = Path(__file__).resolve().parents[2]


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)
    logging.basicConfig(level=logging.WARNING)
    settings = get_settings()
    questions = load_questions(args.questions)
    answers: list[AnswerOutcome] | None = None

    # ignore_cleanup_errors: Chroma can keep a file open for a moment on Windows.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as scratch:
        embedder = MiniLMEmbedder(settings.embedding_model)
        embedder.warm_up()
        store = ChromaVectorStore(Path(scratch) / "retrieval-chroma", settings.embedding_model)
        chunk_count = index_samples(args.samples, settings, embedder, store)
        outcomes = evaluate_retrieval(questions, embedder, store, settings)
        if args.answers:
            answers = run_answers(questions, args.samples, settings, Path(scratch) / "answers")

    summary = summarize(outcomes)
    existing = args.report.read_text(encoding="utf-8") if args.report.exists() else ""
    meeting_count = len(list(args.samples.glob("*.txt")))
    report = render_report(
        outcomes, summary, settings, chunk_count, meeting_count, answers, existing
    )
    args.report.write_text(report, encoding="utf-8")
    print(report)
    print(f"Written to {args.report}")
    return 0


def _parse_args(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="python -m evals.run", description=__doc__)
    parser.add_argument(
        "--answers", action="store_true", help="also call Gemini and check the answers"
    )
    parser.add_argument(
        "--questions", type=Path, default=Path(__file__).with_name("questions.jsonl")
    )
    parser.add_argument("--samples", type=Path, default=ROOT / "samples")
    parser.add_argument("--report", type=Path, default=ROOT / "docs" / "eval-report.md")
    return parser.parse_args(argv)


if __name__ == "__main__":
    raise SystemExit(main())
