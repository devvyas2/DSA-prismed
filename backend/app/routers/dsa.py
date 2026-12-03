from fastapi import APIRouter, Request
from app.core.security import limiter
from app.schemas.dsa import DsaHintRequest, DsaHintResponse
from app.services.dsa_hint import dsa_hint_service

router = APIRouter(prefix="/dsa", tags=["DSA"])


@router.post("/hint", response_model=DsaHintResponse)
@limiter.limit("20/minute")
async def request_dsa_hint(req: DsaHintRequest, request: Request):
    return await dsa_hint_service.get_hint(req)
