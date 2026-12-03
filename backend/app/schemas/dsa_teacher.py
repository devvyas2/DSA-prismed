from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class CreateClassRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Class name cannot be blank")
        return s


class CreateClassResponse(BaseModel):
    code: str
    name: str
    teacherKey: str


class ClassExistsResponse(BaseModel):
    ok: bool
    name: Optional[str] = None


class DsaEventIn(BaseModel):
    eventId: str = Field(..., min_length=4, max_length=64)
    studentId: str = Field(..., min_length=2, max_length=64)
    kind: Literal["attempt", "prediction"]
    problemId: str = Field(..., min_length=1, max_length=64)
    passed: Optional[bool] = None
    failedTestIndex: Optional[int] = Field(default=None, ge=0, le=100)
    errorType: Optional[str] = Field(default=None, max_length=64)
    errorLine: Optional[int] = Field(default=None, ge=0, le=5000)
    lineText: Optional[str] = Field(default=None, max_length=200)
    hintsUsed: Optional[int] = Field(default=None, ge=0, le=20)
    predictTotal: Optional[int] = Field(default=None, ge=0, le=500)
    predictCorrect: Optional[int] = Field(default=None, ge=0, le=500)
    predictValueTotal: Optional[int] = Field(default=None, ge=0, le=500)
    predictValueCorrect: Optional[int] = Field(default=None, ge=0, le=500)
    predictBranchTotal: Optional[int] = Field(default=None, ge=0, le=500)
    predictBranchCorrect: Optional[int] = Field(default=None, ge=0, le=500)
    ts: int = Field(..., ge=0)

    @field_validator("lineText")
    @classmethod
    def trim_line_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return v.strip()[:80]


class PostEventsRequest(BaseModel):
    classCode: str = Field(..., min_length=4, max_length=16)
    events: List[DsaEventIn] = Field(..., min_length=1, max_length=50)


class PostEventsResponse(BaseModel):
    accepted: int
    duplicates: int


class TopErrorItem(BaseModel):
    errorType: str
    count: int
    share: float


class TopLineItem(BaseModel):
    line: int
    lineText: str
    count: int


class PerProblemSummary(BaseModel):
    problemId: str
    students: int
    attempts: int
    passRate: float
    errorRate: float
    avgHints: float
    topErrors: List[TopErrorItem]
    topLines: List[TopLineItem]


class PredictionSummary(BaseModel):
    total: int
    correct: int
    valueAccuracy: Optional[float] = None
    branchAccuracy: Optional[float] = None


class ClassSummaryResponse(BaseModel):
    code: str
    name: str
    students: int
    attempts: int
    passRate: float
    perProblem: List[PerProblemSummary]
    prediction: PredictionSummary
    hintsHistogram: Dict[str, int]
    hasDemo: bool
    demoSeedEnabled: bool
    lastEventAt: Optional[int] = None
