from typing import List, Literal, Optional
from pydantic import BaseModel


class CfProblemOut(BaseModel):
    contestId: int
    index: str
    name: str
    rating: Optional[int] = None
    tags: List[str]
    solvedCount: int
    url: str


class CfProblemsResponse(BaseModel):
    source: Literal["live", "cache", "none"]
    fetchedAt: Optional[str] = None
    problems: List[CfProblemOut]


class CfTagCount(BaseModel):
    tag: str
    count: int


class CfUserResponse(BaseModel):
    handle: str
    rating: Optional[int] = None
    maxRating: Optional[int] = None
    rank: Optional[str] = None
    solvedCount: int
    solved: List[str]
    byTag: List[CfTagCount]
