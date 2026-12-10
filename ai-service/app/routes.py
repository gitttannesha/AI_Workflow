import logging
from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.deps import LLMDep, LogDep, require_service_key
from app.llm import LLMClient, LLMError
from app.schemas import (
    ClassifyReplyRequest,
    ClassifyReplyResponse,
    GenerateFollowupRequest,
    GenerateFollowupResponse,
    ScoreLeadRequest,
    ScoreLeadResponse,
)
from app.services import ai
from app.services.ai import AIOutputError, CallMeta

logger = logging.getLogger("leadflow.routes")

router = APIRouter(dependencies=[Depends(require_service_key)])


def _run(
    kind: str,
    task: Callable[[LLMClient, Any], tuple[BaseModel, CallMeta]],
    llm: LLMClient,
    log: Any,
    req: BaseModel,
) -> BaseModel:
    request_doc = req.model_dump()
    try:
        result, meta = task(llm, req)
    except AIOutputError as exc:
        log.record(kind, request_doc, None, None, error=str(exc))
        logger.warning("%s: %s", kind, exc)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The AI returned an unusable answer. Try again.") from exc
    except LLMError as exc:
        log.record(kind, request_doc, None, None, error=str(exc))
        logger.warning("%s: %s", kind, exc)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The AI provider request failed.") from exc

    log.record(kind, request_doc, result.model_dump(), meta)
    return result


@router.post("/generate-followup", response_model=GenerateFollowupResponse)
def generate_followup(req: GenerateFollowupRequest, llm: LLMDep, log: LogDep):
    return _run("generate_followup", ai.generate_followup, llm, log, req)


@router.post("/score-lead", response_model=ScoreLeadResponse)
def score_lead(req: ScoreLeadRequest, llm: LLMDep, log: LogDep):
    return _run("score_lead", ai.score_lead, llm, log, req)


@router.post("/classify-reply", response_model=ClassifyReplyResponse)
def classify_reply(req: ClassifyReplyRequest, llm: LLMDep, log: LogDep):
    return _run("classify_reply", ai.classify_reply, llm, log, req)
