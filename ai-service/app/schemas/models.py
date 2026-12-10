from typing import Literal

from pydantic import BaseModel, Field

Tone = Literal["friendly", "professional", "direct"]
ReplyLabel = Literal["interested", "not_now", "unsubscribe", "other"]


class LeadIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=320)
    company: str | None = Field(default=None, max_length=200)
    title: str | None = Field(default=None, max_length=200)
    # What the lead wrote in the form, if anything.
    message: str | None = Field(default=None, max_length=2000)


class PreviousEmail(BaseModel):
    subject: str = Field(max_length=300)
    body: str = Field(max_length=5000)


# ---- /generate-followup -------------------------------------------------


class GenerateFollowupRequest(BaseModel):
    lead: LeadIn
    tone: Tone = "friendly"
    from_name: str = Field(min_length=1, max_length=100)
    # 0 = first email, 1 = day 3 follow-up, 2 = day 7 follow-up
    sequence_number: int = Field(default=0, ge=0, le=5)
    previous_emails: list[PreviousEmail] = Field(default_factory=list, max_length=5)


class GenerateFollowupResponse(BaseModel):
    subject: str = Field(min_length=1, max_length=300)
    body: str = Field(min_length=1, max_length=5000)
    # Short note for the human reviewer: why the email was written this way.
    rationale: str = Field(max_length=1000)


# ---- /score-lead --------------------------------------------------------


class ScoreLeadRequest(BaseModel):
    lead: LeadIn


class ScoreLeadResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    reasons: list[str] = Field(min_length=1, max_length=5)


# ---- /classify-reply ----------------------------------------------------


class ClassifyReplyRequest(BaseModel):
    reply_text: str = Field(min_length=1, max_length=5000)
    lead_name: str | None = Field(default=None, max_length=200)


class ClassifyReplyResponse(BaseModel):
    label: ReplyLabel
    confidence: float = Field(ge=0, le=1)
    summary: str = Field(max_length=500)
