"""Rule-based stand-in for a real LLM so the whole service works without an API key.

It reads the same prompt a real model would get (a `TASK:` line and a one-line
`INPUT:` JSON), and answers with JSON in the shape each task expects.
"""

import json
import re

from app.llm.base import LLMError, LLMResult

FREE_EMAIL_DOMAINS = {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "proton.me", "icloud.com"}
SENIOR = (
    "ceo",
    "cto",
    "coo",
    "cfo",
    "founder",
    "owner",
    "president",
    "chief",
    "vp",
    "vice president",
    "director",
    "head",
)
MID = ("manager", "lead", "principal")
INTENT = ("demo", "pricing", "price", "quote", "trial", "buy", "purchase", "call", "meeting", "proposal")

UNSUBSCRIBE = (
    "unsubscribe",
    "stop emailing",
    "stop sending",
    "remove me",
    "do not contact",
    "don't contact",
    "opt out",
    "take me off",
)
NOT_NOW = (
    "not now",
    "next quarter",
    "next year",
    "later",
    "busy",
    "not a good time",
    "maybe next",
    "not interested",
    "no thanks",
    "no thank you",
)
INTERESTED = (
    "interested",
    "sounds good",
    "let's talk",
    "lets talk",
    "tell me more",
    "send details",
    "schedule",
    "demo",
    "call",
    "yes",
)


def _first(name: str) -> str:
    return name.strip().split()[0] if name.strip() else "there"


def _has(text: str, words: tuple[str, ...]) -> bool:
    return any(w in text for w in words)


class MockLLM:
    provider = "mock"
    model = "mock-rules-1"

    def complete(self, system: str, prompt: str) -> LLMResult:
        task = re.search(r"^TASK: (\w+)$", prompt, re.MULTILINE)
        payload = re.search(r"^INPUT: (.*)$", prompt, re.MULTILINE)
        if not task or not payload:
            raise LLMError("Mock LLM could not find TASK/INPUT in the prompt.")
        data = json.loads(payload.group(1))

        handlers = {
            "generate_followup": self._generate,
            "score_lead": self._score,
            "classify_reply": self._classify,
        }
        handler = handlers.get(task.group(1))
        if handler is None:
            raise LLMError(f"Mock LLM does not know the task {task.group(1)!r}.")
        return LLMResult(text=json.dumps(handler(data)))

    # ---- tasks ----------------------------------------------------------

    def _generate(self, d: dict) -> dict:
        lead = d["lead"]
        first = _first(lead["name"])
        company = lead.get("company") or "your team"
        sender = d["from_name"]
        n = d.get("sequence_number", 0)
        tone = d.get("tone", "friendly")
        previous = d.get("previous_emails") or []

        greeting = {"friendly": f"Hi {first},", "professional": f"Dear {first},", "direct": f"{first},"}[tone]
        closing = {"friendly": "Best,", "professional": "Kind regards,", "direct": "Thanks,"}[tone]

        if n == 0:
            subject = f"Quick idea for {company}"
            ask = "Would a 15-minute call this week work?"
            middle = (
                f"Thanks for getting in touch. Teams like {company} usually come to us when "
                "follow-ups start slipping through the cracks. We make sure every lead gets a "
                "timely, personal reply."
            )
            if lead.get("message"):
                middle = f"Thanks for your note: \u201c{lead['message'][:120].strip()}\u201d. " + middle
        elif n == 1:
            subject = f"Re: {previous[-1]['subject']}" if previous else f"Following up for {company}"
            middle = f"Just checking you saw my last note about {company}. Happy to keep this short."
            ask = "Is a quick call this week realistic?"
        else:
            subject = f"Last note for {company}"
            middle = "I will not keep filling your inbox. If timing is off, no problem at all."
            ask = "If it is useful later, just reply and I will pick it back up."

        body = f"{greeting}\n\n{middle}\n\n{ask}\n\n{closing}\n{sender}"
        why = f"Written as email {n + 1} in a {tone} tone for {company}."
        if lead.get("title"):
            why += f" Addressed to a {lead['title']}, so it stays brief."
        if lead.get("message"):
            why += " It refers to what the lead wrote in the form."
        return {"subject": subject, "body": body, "rationale": why}

    def _score(self, d: dict) -> dict:
        lead = d["lead"]
        score = 40
        reasons: list[str] = []

        title = (lead.get("title") or "").lower()
        if _has(title, SENIOR):
            score += 25
            reasons.append("Senior decision-maker title")
        elif _has(title, MID):
            score += 12
            reasons.append("Manager-level title")

        if lead.get("company"):
            score += 8
            reasons.append("Company is known")

        email = (lead.get("email") or "").lower()
        if "@" in email:
            if email.split("@")[-1] in FREE_EMAIL_DOMAINS:
                score -= 5
                reasons.append("Personal email address, not a company one")
            else:
                score += 7
                reasons.append("Company email address")

        message = (lead.get("message") or "").lower()
        if _has(message, INTENT):
            score += 15
            reasons.append("Message shows buying intent")
        elif len(message) > 20:
            score += 5
            reasons.append("Wrote a message, so some engagement")

        return {"score": max(0, min(100, score)), "reasons": reasons[:4] or ["Very little information provided"]}

    def _classify(self, d: dict) -> dict:
        text = d["reply_text"].lower()
        if _has(text, UNSUBSCRIBE):
            label, confidence = "unsubscribe", 0.95
        elif _has(text, NOT_NOW):
            label, confidence = "not_now", 0.85
        elif "out of office" in text or "automatic reply" in text:
            label, confidence = "other", 0.9
        elif _has(text, INTERESTED):
            label, confidence = "interested", 0.85
        else:
            label, confidence = "other", 0.5
        snippet = " ".join(d["reply_text"].split())[:140]
        return {"label": label, "confidence": confidence, "summary": f"Reply says: {snippet}"}
