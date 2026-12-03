import json
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class DsaHintRequest(BaseModel):
    level: Literal[1, 2, 3]
    problemTitle: Optional[str] = Field(default=None, max_length=200)
    statement: Optional[str] = Field(default=None, max_length=1000)
    code: str = Field(..., min_length=1, max_length=6000)
    evidence: Dict[str, Any]
    previousHints: List[str] = Field(default_factory=list, max_length=3)
    templateHint: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("evidence")
    @classmethod
    def check_evidence_size(cls, v: Dict[str, Any]) -> Dict[str, Any]:
        serialized = json.dumps(v)
        if len(serialized) > 3000:
            raise ValueError("evidence must be at most 3000 characters")
        return v


class DsaHintResponse(BaseModel):
    hint: str
    level: Literal[1, 2, 3]
    source: Literal["ai", "template"]


class DsaNotesRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=6000)
    sampleTitle: Optional[str] = Field(default=None, max_length=200)
    measuredComplexity: Optional[str] = Field(default=None, max_length=100)
    errorsSeen: List[str] = Field(default_factory=list, max_length=10)


class DsaNotesResponse(BaseModel):
    pattern: str
    intuition: str
    commonMistakes: List[str] = Field(..., min_length=3, max_length=3)
    edgeCases: List[str] = Field(..., min_length=3, max_length=3)
    revision: List[str] = Field(..., min_length=5, max_length=5)
    source: Literal["ai", "template"]
