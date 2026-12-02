from datetime import datetime, timezone
from typing import Optional
from sqlmodel import SQLModel, Field

def utc_now() -> datetime:
    return datetime.now(timezone.utc)

class SessionModel(SQLModel, table=True):
    __tablename__ = "sessions"

    id: str = Field(primary_key=True)  # UUID string
    created_at: datetime = Field(default_factory=utc_now)
    last_seen_at: datetime = Field(default_factory=utc_now)

class QuizAttemptModel(SQLModel, table=True):
    __tablename__ = "quiz_attempts"

    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: str = Field(index=True)
    topic_id: str = Field(index=True)
    score: int
    total: int
    created_at: datetime = Field(default_factory=utc_now)

class TopicMasteryModel(SQLModel, table=True):
    __tablename__ = "topic_mastery"

    session_id: str = Field(primary_key=True, index=True)
    topic_id: str = Field(primary_key=True, index=True)
    best_percentage: float = Field(default=0.0)
    attempts: int = Field(default=0)

class AICacheModel(SQLModel, table=True):
    __tablename__ = "ai_cache"

    key: str = Field(primary_key=True)
    payload: str  # JSON-serialized cache item
    expires_at: datetime

class UserLoyaltyModel(SQLModel, table=True):
    __tablename__ = "user_loyalty"

    session_id: str = Field(primary_key=True, index=True)
    sparks: int = Field(default=0)
    current_streak: int = Field(default=1)
    longest_streak: int = Field(default=1)
    last_active_date: str = Field(default="")
    daily_target_completed: bool = Field(default=False)
    daily_target_date: str = Field(default="")
    hotspots_inspected_count: int = Field(default=0)
    tutor_queries_count: int = Field(default=0)
    scanner_matches_count: int = Field(default=0)
    unlocked_badges: str = Field(default="[]")
    unlocked_perks: str = Field(default='["studio_cleanroom"]')
    updated_at: datetime = Field(default_factory=utc_now)

class LoyaltyTransactionModel(SQLModel, table=True):
    __tablename__ = "loyalty_transactions"

    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: str = Field(index=True)
    action: str = Field(index=True)
    sparks_awarded: int
    details: str = Field(default="")
    created_at: datetime = Field(default_factory=utc_now)
