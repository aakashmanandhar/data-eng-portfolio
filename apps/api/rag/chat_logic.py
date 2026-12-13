"""
Pure, dependency-free helpers for the chat assistant: input cleaning,
small-talk handling, and curated follow-up suggestions.

Nothing here imports Django, the database or the Gemini client, so it is
cheap to unit test and cannot fail because of an upstream outage.
"""
import re

from .site_guide import CAPABILITIES_REPLY, GREETING_REPLY, THANKS_REPLY, GOODBYE_REPLY

MAX_QUESTION_CHARS = 500
MAX_HISTORY_MESSAGES = 6
MAX_HISTORY_CHARS = 600


# --------------------------------------------------------------------------
# Input cleaning
# --------------------------------------------------------------------------

def clean_question(raw):
    """Collapse whitespace and cap the length. Returns '' for non-strings."""
    if not isinstance(raw, str):
        return ""
    text = re.sub(r"\s+", " ", raw).strip()
    return text[:MAX_QUESTION_CHARS]


def clean_history(raw):
    """
    Validate the conversation history sent by the browser.
    Keeps only well-formed {'role': 'user'|'assistant', 'text': str} items,
    truncates each one, and returns the most recent MAX_HISTORY_MESSAGES.
    """
    if not isinstance(raw, list):
        return []
    cleaned = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        role = item.get("role")
        text = item.get("text")
        if role not in ("user", "assistant") or not isinstance(text, str):
            continue
        text = re.sub(r"\s+", " ", text).strip()
        if not text:
            continue
        cleaned.append({"role": role, "text": text[:MAX_HISTORY_CHARS]})
    return cleaned[-MAX_HISTORY_MESSAGES:]


def history_as_text(history):
    if not history:
        return ""
    lines = []
    for m in history:
        who = "Visitor" if m["role"] == "user" else "Assistant"
        lines.append(f"{who}: {m['text']}")
    return "\n".join(lines)


# --------------------------------------------------------------------------
# Small talk (answered without any LLM call)
# --------------------------------------------------------------------------

_GREETING = re.compile(
    r"^(hi|hello|hey|hiya|howdy|yo|hola|namaste|good (morning|afternoon|evening)|greetings)( there| assistant| bot)?[!. ]*$",
    re.I,
)
_THANKS = re.compile(r"^(thanks|thank you|thx|ty|cheers|great|awesome|perfect|nice|cool|ok|okay|got it)( a lot| so much| very much)?[!. ]*$", re.I)
_GOODBYE = re.compile(r"^(bye|goodbye|see you|see ya|cya|good night)[!. ]*$", re.I)
_CAPABILITIES = re.compile(
    r"^(what can you (do|help( me)? with)|how can you help( me)?|what do you do|help|what (is|are) you|who are you|what can i ask( you)?|how do(es)? (this|it) work|how do i use (this|you))\??[!. ]*$",
    re.I,
)


def smalltalk_reply(question):
    """Return {'answer','kind'} for greetings / thanks / 'what can you do', else None."""
    q = question.strip()
    if len(q.split()) > 9:
        return None
    if _GREETING.match(q):
        return {"answer": GREETING_REPLY, "kind": "greeting"}
    if _THANKS.match(q):
        return {"answer": THANKS_REPLY, "kind": "thanks"}
    if _GOODBYE.match(q):
        return {"answer": GOODBYE_REPLY, "kind": "goodbye"}
    if _CAPABILITIES.match(q):
        return {"answer": CAPABILITIES_REPLY, "kind": "capabilities"}
    return None


# --------------------------------------------------------------------------
# Follow-up detection (is the question a continuation of the conversation?)
# --------------------------------------------------------------------------

_REFERENCE_WORDS = re.compile(
    r"\b(it|its|that|this|those|these|they|them|their|he|his|him|she|her|there|"
    r"one|ones|more|same|also|too|instead|else|other|another|why|"
    r"how about|what about|and what|and how|and why)\b",
    re.I,
)


def looks_like_followup(question, history):
    """True when the question probably depends on earlier turns."""
    if not history:
        return False
    words = question.split()
    if len(words) <= 6:
        return True
    return len(words) <= 16 and bool(_REFERENCE_WORDS.search(question))


# --------------------------------------------------------------------------
# Curated follow-up suggestions
# --------------------------------------------------------------------------
# Every suggestion below is a question the assistant can really answer
# (it maps to a documented table, the career data, or the site guide), so a
# visitor who clicks one never hits a dead end.

FOLLOWUP_TOPICS = [
    {
        "name": "career",
        "match": r"experience|career|worked|work history|employer|company|role|position|since 20|years of",
        "questions": [
            "Which certifications does Aakash hold or is he pursuing?",
            "Where did Aakash study?",
            "Which cloud platforms and tools does Aakash work with?",
            "Which languages does Aakash speak?",
        ],
    },
    {
        "name": "education",
        "match": r"degree|university|studied|education|msc|thesis|certification|certified|certificate|speak|spoken|fluen",
        "questions": [
            "Give me a quick summary of Aakash's career",
            "What technologies is Aakash most experienced with?",
            "How can I get in touch with Aakash?",
        ],
    },
    {
        "name": "skills",
        "match": r"technolog|expert|azure|databricks|fabric|snowflake|dbt|airflow|spark",
        "questions": [
            "What did Aakash build in his current role?",
            "How is this site built, end to end?",
            "Which skill's salary is growing the fastest?",
        ],
    },
    {
        "name": "lab",
        "match": r"pipeline lab|simulat|fault|quarantine|self-healing|anomaly guard|schema drift|theme|palette|colou?r|dark mode|command palette",
        "questions": [
            "What is the Pipeline Lab and what can I try in it?",
            "What happens in the Pipeline Lab when schema drift hits with no safeguards?",
            "Can I change the site's colour theme?",
            "How is this site built, end to end?",
        ],
    },
    {
        "name": "visitors",
        "match": r"visitor|analytics page|audience|globe|do not track|ip address|continent|highlights?",
        "questions": [
            "What does the visitor analytics page show?",
            "How does the site track visitors without storing IP addresses?",
            "How does the 7-day visitor forecast work, and how accurate is it?",
            "What are the Highlights on the visitor analytics page?",
        ],
    },
    {
        "name": "site",
        "match": r"this site|the site|portfolio|focus view|classic view|one screen|non-scrolling|architecture|pipeline|medallion|bronze|silver|gold|terraform|docker|nginx|cloudflare|deploy|stack|rag|assistant|jenkins",
        "questions": [
            "What are the 8 data pipelines and what does each one do?",
            "How does this assistant work?",
            "Why does the site use both Airflow and Jenkins?",
            "Which research sources does the AI & DE Research pipeline track?",
            "What is the Pipeline Lab and what can I try in it?",
            "What does the visitor analytics page show?",
            "What is Focus view, and how do I switch to the classic scrolling page?",
        ],
    },
    {
        "name": "salary",
        "match": r"salary|salaries|pay\b|paid|paying|compensation|earn|remote|seniority|job title",
        "questions": [
            "How much do salaries differ by experience level?",
            "What will senior-level salaries look like in 2027?",
            "Which job title paid the most in the latest year?",
            "Which skill's salary is growing the fastest?",
        ],
    },
    {
        "name": "github",
        "match": r"github|stars?\b|repo|repositor|open[- ]source|momentum|cohort|traditional|ai tooling|ai-native|langchain|forecast",
        "questions": [
            "Is AI tooling on GitHub growing faster than traditional tools?",
            "Which open-source tool has the strongest momentum right now?",
            "Which GitHub repos have the most stars?",
            "Which countries are AI-Leaning Hubs?",
        ],
    },
    {
        "name": "country",
        "match": r"countr|region|map|archetype|hub|geograph|germany|india|united states|nepal",
        "questions": [
            "Which country is the most AI-leaning on GitHub?",
            "Which countries are AI-Leaning Hubs?",
            "What is the most used database worldwide?",
        ],
    },
    {
        "name": "survey",
        "match": r"survey|stack overflow|respondent|adoption|usage|decade|years|python|postgres|database|language",
        "questions": [
            "How has Python's adoption changed over the last decade?",
            "What is the most used database worldwide?",
            "What are the most common organizational archetypes for data teams?",
        ],
    },
    {
        "name": "news",
        "match": r"news|sentiment|coverage|article|headline|breakout",
        "questions": [
            "Which data engineering topics get the most news coverage?",
            "How does the news sentiment model work?",
            "What is the overall tone of data engineering news coverage?",
        ],
    },
    {
        "name": "research",
        "match": r"research|paper|arxiv|semantic scholar|openalex|crossref|dblp|zenodo|hugging|hacker news|pypi|download|package|agent|self-heal|diagnos|data quality",
        "questions": [
            "What are the most cited recent papers on AI and data engineering?",
            "Which Python packages were downloaded the most last month?",
            "Has the self-healing pipeline diagnosed any failures?",
            "How do the self-healing agents work?",
        ],
    },
]

# When a question matches several topics, data and site topics win over career ones.
_TOPIC_PRIORITY = ["visitors", "lab", "site", "salary", "github", "country", "survey", "news", "research", "career", "education", "skills"]
FOLLOWUP_TOPICS.sort(key=lambda t: _TOPIC_PRIORITY.index(t["name"]))

DEFAULT_FOLLOWUPS = [
    "Give me a quick summary of Aakash's career",
    "How is this site built, end to end?",
    "Is AI tooling on GitHub growing faster than traditional tools?",
    "How has Python's adoption changed over the last decade?",
]


def suggest_followups(question, answer, asked, limit=3):
    """
    Pick up to `limit` relevant follow-up questions.

    Topics matched by the visitor's own question rank first, then topics
    matched only by the answer. Questions already asked are skipped.
    """
    asked_norm = {re.sub(r"\W+", " ", a).strip().lower() for a in asked}
    q_text = (question or "").lower()
    a_text = (answer or "").lower()

    def unseen(text):
        return re.sub(r"\W+", " ", text).strip().lower() not in asked_norm

    by_question, by_answer = [], []
    for topic in FOLLOWUP_TOPICS:
        # Anchor to word starts so "rag" matches "RAG" but not "average".
        pattern = re.compile(r"\b(?:" + topic["match"] + r")", re.I)
        if pattern.search(q_text):
            by_question.append(topic)
        elif pattern.search(a_text):
            by_answer.append(topic)

    picked = []

    def fresh(text):
        return unseen(text) and text not in picked

    # Pass 1: one suggestion per topic the visitor's own question matched.
    for topic in by_question:
        if len(picked) >= limit:
            break
        choice = next((t for t in topic["questions"] if fresh(t)), None)
        if choice:
            picked.append(choice)

    # Pass 2: top up from the question's topics, then answer-only topics, then defaults.
    pools = [t["questions"] for t in by_question] + [t["questions"] for t in by_answer] + [DEFAULT_FOLLOWUPS]
    for pool in pools:
        for text in pool:
            if len(picked) >= limit:
                break
            if fresh(text):
                picked.append(text)

    return picked[:limit]


# --------------------------------------------------------------------------
# Misc
# --------------------------------------------------------------------------

_QUALIFIED_TABLE_RE = re.compile(r"\bdbt_dev_(?:gold|silver)\.([a-z_][a-z0-9_]*)", re.I)
_PLAIN_TABLE_RE = re.compile(r"\b(analytics_[a-z_]+)\b", re.I)


def tables_in_sql(sql):
    """Table names referenced in a generated query, in order, de-duplicated."""
    if not sql:
        return []
    found = []
    for m in list(_QUALIFIED_TABLE_RE.finditer(sql)) + list(_PLAIN_TABLE_RE.finditer(sql)):
        name = m.group(1).lower()
        if name not in found:
            found.append(name)
    return found


_NO_INFO = re.compile(
    r"(don'?t|do not|doesn'?t|does not|can'?t|cannot|unable to|no) (have|find|know|provide|answer|contain|include|see)|"
    r"not (available|documented|covered|in the (context|data))|isn'?t (available|documented|covered)",
    re.I,
)


def answer_admits_no_info(answer):
    """Heuristic: did the model say it could not find the answer?"""
    return bool(_NO_INFO.search((answer or "")[:400]))


def client_ip(meta):
    """
    Best-effort real visitor IP from a WSGI META dict.

    The site sits behind Cloudflare and nginx, so REMOTE_ADDR is the proxy.
    Prefer headers set by the edge, then the first X-Forwarded-For entry.
    """
    for header in ("HTTP_CF_CONNECTING_IP", "HTTP_X_REAL_IP"):
        value = (meta.get(header) or "").strip()
        if value:
            return value
    forwarded = (meta.get("HTTP_X_FORWARDED_FOR") or "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    return (meta.get("REMOTE_ADDR") or "unknown").strip()
