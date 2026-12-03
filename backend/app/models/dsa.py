from datetime import datetime, timezone
from typing import Optional
from sqlmodel import SQLModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DsaClassModel(SQLModel, table=True):
    __tablename__ = "dsa_class"

    id: Optional[int] = Field(default=None, primary_key=True)
    code: str = Field(unique=True, index=True, max_length=16)
    name: str = Field(max_length=60)
    key_hash: str = Field(max_length=64)
    created_at: datetime = Field(default_factory=utc_now)


class DsaEventModel(SQLModel, table=True):
    __tablename__ = "dsa_event"

    id: Optional[int] = Field(default=None, primary_key=True)
    event_id: str = Field(unique=True, index=True, max_length=64)
    class_code: str = Field(index=True, max_length=16)
    student_id: str = Field(index=True, max_length=64)
    kind: str = Field(index=True, max_length=16)  # "attempt" | "prediction"
    problem_id: str = Field(index=True, max_length=64)
    passed: Optional[bool] = Field(default=None)
    failed_test_index: Optional[int] = Field(default=None)
    error_type: Optional[str] = Field(default=None, max_length=64)
    error_line: Optional[int] = Field(default=None)
    line_text: Optional[str] = Field(default=None, max_length=80)
    hints_used: Optional[int] = Field(default=None)
    predict_total: Optional[int] = Field(default=None)
    predict_correct: Optional[int] = Field(default=None)
    predict_value_total: Optional[int] = Field(default=None)
    predict_value_correct: Optional[int] = Field(default=None)
    predict_branch_total: Optional[int] = Field(default=None)
    predict_branch_correct: Optional[int] = Field(default=None)
    is_demo: bool = Field(default=False, index=True)
    ts: int = Field(index=True)
