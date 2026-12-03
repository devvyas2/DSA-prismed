from typing import Optional
from fastapi import APIRouter, Query, Request

from app.core.security import limiter
from app.schemas.dsa_practice import CfProblemsResponse, CfUserResponse
from app.services.codeforces import codeforces_service

router = APIRouter(prefix="/dsa/practice", tags=["DSA Practice"])


@router.get("/cf/problems", response_model=CfProblemsResponse)
@limiter.limit("30/minute")
async def get_cf_problems(
    request: Request,
    tag: str = Query(default=""),
    minRating: Optional[int] = Query(default=None, ge=0, le=5000),
    maxRating: Optional[int] = Query(default=None, ge=0, le=5000),
    limit: int = Query(default=30, ge=1, le=100),
):
    return await codeforces_service.get_problems(
        tag=tag,
        min_rating=minRating,
        max_rating=maxRating,
        limit=limit,
    )


@router.get("/cf/user/{handle}", response_model=CfUserResponse)
@limiter.limit("20/minute")
async def get_cf_user(handle: str, request: Request):
    return await codeforces_service.get_user(handle)
