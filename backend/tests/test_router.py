import pytest

from app.rag.router import route


@pytest.mark.parametrize(
    ("question", "reason"),
    [
        ("What was decided?", "decisions"),
        ("What did we decide about Postgres?", "decisions"),
        ("Which decisions were made in the postmortem?", "decisions"),
        ("Was it agreed?", "decisions"),
        ("List the action items", "action items"),
        ("Action items for Rahul?", "action items"),
        ("What's on my to-do list?", "action items"),
        ("any TODOs left?", "action items"),
        ("Who has which tasks?", "action items"),
        ("What are the next steps?", "action items"),
        ("Any follow-ups?", "action items"),
        ("What are the risks?", "risks"),
        ("Any concerns raised?", "risks"),
        ("Is there a blocker?", "risks"),
        ("What open questions remain?", "risks"),
        ("Summarize the meeting", "summary"),
        ("Give me a summary.", "summary"),
        ("overview please", "summary"),
        ("Quick recap?", "summary"),
        ("Which topics came up?", "topics"),
    ],
)
def test_insight_keywords_route_to_insights(question: str, reason: str) -> None:
    decision = route(question)

    assert decision.route == "insights"
    assert decision.reason == f"keyword: {reason}"


@pytest.mark.parametrize(
    "message",
    [
        "hi",
        "Hello!",
        "hey there",
        "Thanks",
        "thank you",
        "Thank you so much!",
        "good morning",
        "bye",
    ],
)
def test_a_message_that_is_only_a_greeting_or_thanks_is_smalltalk(message: str) -> None:
    assert route(message).route == "smalltalk"


@pytest.mark.parametrize(
    "question",
    [
        "hi, who owns PLAT-412?",
        "thanks, what did Priya say about the export?",
        "good",
        "you",
        "",
        "   ",
    ],
)
def test_greetings_mixed_with_a_question_or_without_a_greeting_are_not_smalltalk(
    question: str,
) -> None:
    assert route(question).route != "smalltalk"


@pytest.mark.parametrize(
    "question",
    [
        "Who owns PLAT-412?",
        "What did Priya say about the Postgres upgrade?",
        "How long was the outage?",
        "What is the weather in Paris?",
    ],
)
def test_other_questions_use_rag(question: str) -> None:
    decision = route(question)

    assert decision.route == "rag"
    assert decision.reason


def test_keywords_match_whole_words_only() -> None:
    assert route("Is the riskiest part the migration?").route == "rag"
    assert route("Who is the summarizer bot?").route == "rag"
    assert route("topics").route == "insights"


def test_punctuation_and_case_are_ignored() -> None:
    assert route("WHAT WAS DECIDED???").route == "insights"
    assert route("to-do's?").route == "insights"
    assert route("Hello!!!").route == "smalltalk"
