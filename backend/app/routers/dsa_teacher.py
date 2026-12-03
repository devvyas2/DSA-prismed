from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import PlainTextResponse
from sqlmodel import Session

from app.core.database import get_session
from app.core.security import limiter
from app.schemas.dsa_teacher import (
    ClassExistsResponse,
    ClassSummaryResponse,
    CreateClassRequest,
    CreateClassResponse,
    PostEventsRequest,
    PostEventsResponse,
)
from app.services.dsa_teacher import dsa_teacher_service

router = APIRouter(prefix="/dsa", tags=["DSA Teacher"])


@router.post("/classes", response_model=CreateClassResponse)
@limiter.limit("10/hour")
def create_class(req: CreateClassRequest, request: Request, session: Session = Depends(get_session)):
    return dsa_teacher_service.create_class(session, req.name)


@router.get("/classes/{code}/exists", response_model=ClassExistsResponse)
def check_class_exists(code: str, session: Session = Depends(get_session)):
    return dsa_teacher_service.class_exists(session, code)


@router.post("/events", response_model=PostEventsResponse)
@limiter.limit("60/minute")
def post_events(req: PostEventsRequest, request: Request, session: Session = Depends(get_session)):
    return dsa_teacher_service.ingest_events(session, req.classCode, req.events)


@router.get("/classes/{code}/summary", response_model=ClassSummaryResponse)
def get_class_summary(
    code: str,
    key: str = Query(...),
    includeDemo: bool = Query(True),
    session: Session = Depends(get_session),
):
    return dsa_teacher_service.get_summary(session, code, key, include_demo=includeDemo)


@router.get("/classes/{code}/export.csv")
def export_class_csv(
    code: str,
    key: str = Query(...),
    includeDemo: bool = Query(True),
    session: Session = Depends(get_session),
):
    csv_text = dsa_teacher_service.export_csv(session, code, key, include_demo=includeDemo)
    return PlainTextResponse(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="dsa-class-{code.upper()}.csv"'},
    )


@router.post("/classes/{code}/seed-demo")
def seed_demo_data(
    code: str,
    key: str = Query(...),
    session: Session = Depends(get_session),
):
    return dsa_teacher_service.seed_demo(session, code, key)
