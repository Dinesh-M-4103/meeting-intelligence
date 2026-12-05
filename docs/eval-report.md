# Evaluation report

Written by `python -m evals.run` on 2026-12-05. Every number is measured, none is estimated.

## Setup

| Setting | Value |
|---|---|
| Embedding model | `all-MiniLM-L6-v2` |
| Chunking | 800 characters, 1 turn(s) of overlap |
| Search | top 5 of 32 chunks from 4 meetings, searched together |
| MIN_RELEVANCE | 0.22 |
| Questions | 16: 10 specific, 3 aggregate, 3 unanswerable |

## Retrieval and routing (no LLM)

| Metric | Value |
|---|---|
| hit@1 | 0.60 (6/10) |
| hit@3 | 0.90 (9/10) |
| hit@5 | 0.90 (9/10) |
| MRR | 0.733 |
| Not-found accuracy | 11/13 (85%) |
| Router accuracy | 16/16 (100%) |
| Retrieval latency, average | 20.7 ms (embed the question + search) |
| Retrieval latency, slowest | 37.9 ms |

hit@k: a chunk from the expected meeting whose time span overlaps the expected range is among the top k (specific questions only). Not-found: the relevance gate says "not found" exactly for the unanswerable questions.

## Per question

| id | type | question | rank | top sim. | gate | route | top chunk |
|---|---|---|---|---|---|---|---|
| S1 | specific | Who is out on December 10th? | miss | 0.34 | answer | rag (want rag) | product-launch-sync 02:52-04:58 (0.34) |
| S2 | specific | Why did PLAT-412 roll over from the last sprint? | 1 | 0.49 | answer | rag (want rag) | sprint-planning 00:08-01:47 (0.49) |
| S3 | specific | How long should the CSV export download link stay valid? | 1 | 0.51 | answer | rag (want rag) | sprint-planning 04:15-06:12 (0.51) |
| S4 | specific | What caused the checkout outage? | 3 | 0.69 | answer | rag (want rag) | incident-postmortem 03:20-04:38 (0.69) |
| S5 | specific | How much revenue was lost in the incident? | 1 | 0.55 | answer | rag (want rag) | incident-postmortem 03:20-04:38 (0.55) |
| S6 | specific | At what error rate will the new checkout alert page someone? | 2 | 0.59 | answer | rag (want rag) | incident-postmortem 03:20-04:38 (0.59) |
| S7 | specific | Why can't Pulse 2.0 launch on January 5th? | 2 | 0.61 | answer | rag (want rag) | product-launch-sync 10:45-11:55 (0.61) |
| S8 | specific | What is wrong with CSV exports in the beta? | 1 | 0.42 | answer | rag (want rag) | product-launch-sync 00:10-01:28 (0.42) |
| S9 | specific | Why was read-only offline mode chosen over full sync? | 1 | 0.65 | answer | rag (want rag) | mobile-app-roadmap-review 02:55-04:20 (0.65) |
| S10 | specific | Who owns the push notification service? | 1 | 0.51 | answer | rag (want rag) | mobile-app-roadmap-review 05:40-06:47 (0.51) |
| A1 | aggregate | What decisions were made across the meetings? | - | - | - | insights (want insights) | - |
| A2 | aggregate | List all action items | - | - | - | insights (want insights) | - |
| A3 | aggregate | What risks were raised? | - | - | - | insights (want insights) | - |
| U1 | unanswerable | What is the company vacation policy? | - | 0.25 | answer | rag (want rag) | incident-postmortem 07:30-09:20 (0.25) |
| U2 | unanswerable | Who won the football match last night? | - | 0.15 | not found | rag (want rag) | incident-postmortem 03:20-04:38 (0.15) |
| U3 | unanswerable | What is the budget for the launch webinar? | - | 0.48 | answer | rag (want rag) | product-launch-sync 02:52-04:58 (0.48) |

## Where it fails

- **S1** "Who is out on December 10th?": expected sprint-planning 00:01:22-00:01:34, not in the top results; top chunk was product-launch-sync 02:52-04:58 (0.34).
- **S4** "What caused the checkout outage?": expected incident-postmortem 00:01:25-00:02:15, found at rank 3; top chunk was incident-postmortem 03:20-04:38 (0.69).
- **S6** "At what error rate will the new checkout alert page someone?": expected incident-postmortem 00:06:08-00:06:42, found at rank 2; top chunk was incident-postmortem 03:20-04:38 (0.59).
- **S7** "Why can't Pulse 2.0 launch on January 5th?": expected product-launch-sync 00:02:15-00:03:10, found at rank 2; top chunk was product-launch-sync 10:45-11:55 (0.61).
- **U1** "What is the company vacation policy?": the relevance gate let an unanswerable question through (top similarity 0.25).
- **U3** "What is the budget for the launch webinar?": the relevance gate let an unanswerable question through (top similarity 0.48).

## Answers (with the LLM)

<!-- answers:start -->
Passed 14/16 (0 failed with an error). Focus line inside the expected range: 8/10 specific questions.

| id | type | route | not found | citations | focus in range | total | result |
|---|---|---|---|---|---|---|---|
| S1 | specific | rag | true | 0 | no | 1413 ms | FAIL |
| S2 | specific | rag | false | 1 | yes | 1457 ms | pass |
| S3 | specific | rag | false | 1 | no | 1129 ms | FAIL |
| S4 | specific | rag | false | 3 | yes | 1183 ms | pass |
| S5 | specific | rag | false | 1 | yes | 980 ms | pass |
| S6 | specific | rag | false | 1 | yes | 777 ms | pass |
| S7 | specific | rag | false | 1 | yes | 1701 ms | pass |
| S8 | specific | rag | false | 2 | yes | 2141 ms | pass |
| S9 | specific | rag | false | 1 | yes | 3898 ms | pass |
| S10 | specific | rag | false | 1 | yes | 1420 ms | pass |
| A1 | aggregate | insights | false | 17 | - | 2570 ms | pass |
| A2 | aggregate | insights | false | 24 | - | 2646 ms | pass |
| A3 | aggregate | insights | false | 18 | - | 1784 ms | pass |
| U1 | unanswerable | rag | true | 0 | - | 588 ms | pass |
| U2 | unanswerable | rag | true | 0 | - | 103 ms | pass |
| U3 | unanswerable | rag | true | 0 | - | 5668 ms | pass |
<!-- answers:end -->

## Notes

<!-- notes: written by hand, kept when the script rewrites this file -->

Observations from the `--answers` run (one run, `gemini-3.5-flash-lite`; LLM output can vary between runs):

- **Second guardrail layer works for U1 and U3.** Both passed the relevance gate (top similarity 0.25 and 0.48), the LLM was called, and both ended as "not found" with no citations. U2 was stopped by the gate before any LLM call (103 ms). Cost of the second layer: U3 took 5.7 s.
- **S1 (known hard case) fails end to end.** Retrieval missed the right chunk, so the answer was "not found". This is a retrieval problem, not an answer problem.
- **S3 passes retrieval (rank 1) but its focus line is outside the expected range.** The answer packs two facts into one sentence ("proposed ... an email with a download link, and ... would expire the link after 24 hours") with a single citation. The focus line is picked by word overlap with that sentence, and "download link" matches the 04:40 line better than the 05:49 line that holds the 24 hours. The cited chunk is right; the highlighted line is not.
- **Aggregate questions** (A1-A3) use the insights path and cite one source per extracted item (17, 24 and 18 citations); they pass because the route is `insights` and the answer is not "not found".
