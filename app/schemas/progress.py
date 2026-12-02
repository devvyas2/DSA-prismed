from typing import List, Optional
from pydantic import BaseModel

class AttemptRecordRequest(BaseModel):
    topicId: str
    score: int
    total: int

class AttemptRecordResponse(BaseModel):
    id: int
    sessionId: str
    topicId: str
    score: int
    total: int
    percentage: float
    createdAt: str

class TopicMasteryItem(BaseModel):
    topicId: str
    bestPercentage: float
    attempts: int

class ProgressSummaryResponse(BaseModel):
    sessionId: str
    totalAttempts: int
    mastery: List[TopicMasteryItem]

class BadgeItem(BaseModel):
    id: str
    title: str
    description: str
    icon: str
    isUnlocked: bool
    unlockedAt: Optional[str] = None

class TierInfo(BaseModel):
    rankIndex: int
    title: str
    badge: str
    minSparks: int
    nextSparks: Optional[int]
    progressPercent: float

class LoyaltyStatusResponse(BaseModel):
    sessionId: str
    sparks: int
    streak: int
    longestStreak: int
    tier: TierInfo
    dailyTargetCompleted: bool
    hotspotsInspected: int
    tutorQueries: int
    scannerMatches: int
    badges: List[BadgeItem]
    unlockedPerks: List[str]

class LoyaltyActionRequest(BaseModel):
    action: str
    details: Optional[str] = ""
    sparks: Optional[int] = None

class LoyaltyActionResponse(BaseModel):
    success: bool
    sparksEarned: int
    totalSparks: int
    newTier: Optional[str] = None
    newBadges: List[str] = []
    message: str

class PerkUnlockRequest(BaseModel):
    perkId: str
    cost: int
