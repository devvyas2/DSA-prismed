import json
from datetime import datetime, timezone, date, timedelta
from typing import List, Tuple
from sqlmodel import Session, select
from app.models.progress import (
    SessionModel, QuizAttemptModel, TopicMasteryModel, UserLoyaltyModel, LoyaltyTransactionModel
)
from app.schemas.progress import (
    AttemptRecordRequest, AttemptRecordResponse, TopicMasteryItem, ProgressSummaryResponse,
    LoyaltyStatusResponse, LoyaltyActionRequest, LoyaltyActionResponse, TierInfo, BadgeItem,
    PerkUnlockRequest
)

TIERS = [
    {"rankIndex": 1, "title": "Apprentice Drafter", "badge": "📐", "minSparks": 0, "nextSparks": 150},
    {"rankIndex": 2, "title": "Junior Bench Analyst", "badge": "⚙️", "minSparks": 150, "nextSparks": 450},
    {"rankIndex": 3, "title": "Systems Technologist", "badge": "⚡", "minSparks": 450, "nextSparks": 950},
    {"rankIndex": 4, "title": "Senior CAD Specialist", "badge": "🔬", "minSparks": 950, "nextSparks": 1700},
    {"rankIndex": 5, "title": "Lead Instrumentation Engineer", "badge": "🚀", "minSparks": 1700, "nextSparks": 2800},
    {"rankIndex": 6, "title": "Chief Systems Architect", "badge": "👑", "minSparks": 2800, "nextSparks": None},
]

ALL_BADGES = [
    {"id": "first_spark", "title": "First Spark", "description": "Earned your first engineering sparks on the bench", "icon": "⚡"},
    {"id": "quiz_pass", "title": "Verified Tech", "description": "Passed a technical quiz with 80% or higher", "icon": "🎯"},
    {"id": "perfect_score", "title": "Flawless Spec", "description": "Scored a perfect 100% on an engineering quiz", "icon": "💯"},
    {"id": "streak_3", "title": "Momentum", "description": "Maintained a 3-day active bench streak", "icon": "🔥"},
    {"id": "streak_7", "title": "Habit Master", "description": "Maintained a 7-day engineering streak", "icon": "🏆"},
    {"id": "hotspot_explorer", "title": "Spatial Inspector", "description": "Inspected 10 coordinate-calibrated 3D hotspots", "icon": "🔍"},
    {"id": "tutor_curious", "title": "Deep Grounding", "description": "Consulted the AI Tutor on 5 physics principles", "icon": "🧠"},
    {"id": "scanner_pro", "title": "Optical Analyst", "description": "Matched a diagram using OpenCV SIFT & RANSAC", "icon": "📷"},
]

def calculate_tier(sparks: int) -> TierInfo:
    for tier in reversed(TIERS):
        if sparks >= tier["minSparks"]:
            min_s = tier["minSparks"]
            next_s = tier["nextSparks"]
            if next_s is None:
                percent = 100.0
            else:
                span = next_s - min_s
                progress = max(0, min(sparks - min_s, span))
                percent = round((progress / span) * 100, 1)
            return TierInfo(
                rankIndex=tier["rankIndex"],
                title=tier["title"],
                badge=tier["badge"],
                minSparks=tier["minSparks"],
                nextSparks=tier["nextSparks"],
                progressPercent=percent
            )
    # Fallback to rank 1
    t1 = TIERS[0]
    return TierInfo(
        rankIndex=t1["rankIndex"],
        title=t1["title"],
        badge=t1["badge"],
        minSparks=0,
        nextSparks=150,
        progressPercent=0.0
    )

class ProgressService:
    def get_or_create_loyalty(self, session_id: str, db: Session) -> UserLoyaltyModel:
        loyalty = db.exec(
            select(UserLoyaltyModel).where(UserLoyaltyModel.session_id == session_id)
        ).first()

        today_str = date.today().isoformat()

        if not loyalty:
            loyalty = UserLoyaltyModel(
                session_id=session_id,
                sparks=50,  # Welcome bonus
                current_streak=1,
                longest_streak=1,
                last_active_date=today_str,
                daily_target_completed=False,
                daily_target_date=today_str,
                unlocked_badges=json.dumps(["first_spark"]),
                unlocked_perks=json.dumps(["studio_cleanroom"])
            )
            db.add(loyalty)
            db.commit()
            db.refresh(loyalty)
        else:
            # Check streak logic
            last_date_str = loyalty.last_active_date
            if last_date_str != today_str:
                if last_date_str:
                    try:
                        last_d = date.fromisoformat(last_date_str)
                        today_d = date.today()
                        delta = (today_d - last_d).days
                        if delta == 1:
                            loyalty.current_streak += 1
                            if loyalty.current_streak > loyalty.longest_streak:
                                loyalty.longest_streak = loyalty.current_streak
                        elif delta > 1:
                            loyalty.current_streak = 1
                    except Exception:
                        loyalty.current_streak = 1
                loyalty.last_active_date = today_str
                # Reset daily target if on a new date
                if loyalty.daily_target_date != today_str:
                    loyalty.daily_target_completed = False
                    loyalty.daily_target_date = today_str
                db.add(loyalty)
                db.commit()

        return loyalty

    def record_attempt(
        self,
        session_id: str,
        req: AttemptRecordRequest,
        db: Session
    ) -> AttemptRecordResponse:
        now = datetime.now(timezone.utc)

        # 1. Update or create session
        session_obj = db.exec(select(SessionModel).where(SessionModel.id == session_id)).first()
        if not session_obj:
            session_obj = SessionModel(id=session_id, created_at=now, last_seen_at=now)
            db.add(session_obj)
        else:
            session_obj.last_seen_at = now
            db.add(session_obj)

        # 2. Record Quiz Attempt
        percentage = round((req.score / req.total) * 100, 1) if req.total > 0 else 0.0
        attempt = QuizAttemptModel(
            session_id=session_id,
            topic_id=req.topicId,
            score=req.score,
            total=req.total,
            created_at=now
        )
        db.add(attempt)
        db.commit()
        db.refresh(attempt)

        # 3. Update Topic Mastery
        mastery = db.exec(
            select(TopicMasteryModel).where(
                TopicMasteryModel.session_id == session_id,
                TopicMasteryModel.topic_id == req.topicId
            )
        ).first()

        if not mastery:
            mastery = TopicMasteryModel(
                session_id=session_id,
                topic_id=req.topicId,
                best_percentage=percentage,
                attempts=1
            )
            db.add(mastery)
        else:
            mastery.attempts += 1
            if percentage > mastery.best_percentage:
                mastery.best_percentage = percentage
            db.add(mastery)

        db.commit()

        # 4. Loyalty points for quiz completion
        loyalty = self.get_or_create_loyalty(session_id, db)
        awarded = 15  # baseline for taking quiz
        if percentage >= 80.0:
            awarded += 35  # total 50 for pass
            self._unlock_badge_if_needed(loyalty, "quiz_pass")
        if percentage >= 100.0:
            awarded += 25  # total 75 for perfect
            self._unlock_badge_if_needed(loyalty, "perfect_score")

        loyalty.sparks += awarded
        loyalty.daily_target_completed = True
        self._check_streak_badges(loyalty)
        db.add(loyalty)

        tx = LoyaltyTransactionModel(
            session_id=session_id,
            action="quiz_attempt",
            sparks_awarded=awarded,
            details=f"Topic: {req.topicId}, Score: {req.score}/{req.total} ({percentage}%)"
        )
        db.add(tx)
        db.commit()

        return AttemptRecordResponse(
            id=attempt.id or 0,
            sessionId=attempt.session_id,
            topicId=attempt.topic_id,
            score=attempt.score,
            total=attempt.total,
            percentage=percentage,
            createdAt=attempt.created_at.isoformat()
        )

    def get_summary(self, session_id: str, db: Session) -> ProgressSummaryResponse:
        mastery_records = db.exec(
            select(TopicMasteryModel).where(TopicMasteryModel.session_id == session_id)
        ).all()

        total_attempts = sum(m.attempts for m in mastery_records)

        mastery_items = [
            TopicMasteryItem(
                topicId=m.topic_id,
                bestPercentage=m.best_percentage,
                attempts=m.attempts
            )
            for m in mastery_records
        ]

        return ProgressSummaryResponse(
            sessionId=session_id,
            totalAttempts=total_attempts,
            mastery=mastery_items
        )

    def get_loyalty_summary(self, session_id: str, db: Session) -> LoyaltyStatusResponse:
        loyalty = self.get_or_create_loyalty(session_id, db)
        tier = calculate_tier(loyalty.sparks)

        unlocked_ids = set()
        try:
            unlocked_ids = set(json.loads(loyalty.unlocked_badges or "[]"))
        except Exception:
            pass

        unlocked_perks = []
        try:
            unlocked_perks = json.loads(loyalty.unlocked_perks or "[]")
        except Exception:
            pass

        badge_items = [
            BadgeItem(
                id=b["id"],
                title=b["title"],
                description=b["description"],
                icon=b["icon"],
                isUnlocked=b["id"] in unlocked_ids
            )
            for b in ALL_BADGES
        ]

        return LoyaltyStatusResponse(
            sessionId=session_id,
            sparks=loyalty.sparks,
            streak=loyalty.current_streak,
            longestStreak=loyalty.longest_streak,
            tier=tier,
            dailyTargetCompleted=loyalty.daily_target_completed,
            hotspotsInspected=loyalty.hotspots_inspected_count,
            tutorQueries=loyalty.tutor_queries_count,
            scannerMatches=loyalty.scanner_matches_count,
            badges=badge_items,
            unlockedPerks=unlocked_perks
        )

    def handle_action(self, session_id: str, req: LoyaltyActionRequest, db: Session) -> LoyaltyActionResponse:
        loyalty = self.get_or_create_loyalty(session_id, db)
        prev_tier = calculate_tier(loyalty.sparks).title

        sparks_to_add = 0
        message = ""
        action = req.action

        if action == "inspect_hotspot":
            sparks_to_add = req.sparks if req.sparks is not None else 10
            loyalty.hotspots_inspected_count += 1
            if loyalty.hotspots_inspected_count >= 10:
                self._unlock_badge_if_needed(loyalty, "hotspot_explorer")
            message = "Hotspot inspected! +10 Sparks"
        elif action == "tutor_query":
            sparks_to_add = req.sparks if req.sparks is not None else 15
            loyalty.tutor_queries_count += 1
            if loyalty.tutor_queries_count >= 5:
                self._unlock_badge_if_needed(loyalty, "tutor_curious")
            message = "AI Tutor inquiry! +15 Sparks"
        elif action == "scanner_match":
            sparks_to_add = req.sparks if req.sparks is not None else 35
            loyalty.scanner_matches_count += 1
            self._unlock_badge_if_needed(loyalty, "scanner_pro")
            message = "Diagram recognized! +35 Sparks"
        elif action == "daily_checkin":
            sparks_to_add = req.sparks if req.sparks is not None else 20
            message = "Daily streak bonus! +20 Sparks"
        else:
            sparks_to_add = req.sparks or 5
            message = f"Activity logged! +{sparks_to_add} Sparks"

        loyalty.sparks += sparks_to_add
        self._check_streak_badges(loyalty)
        db.add(loyalty)

        tx = LoyaltyTransactionModel(
            session_id=session_id,
            action=action,
            sparks_awarded=sparks_to_add,
            details=req.details or ""
        )
        db.add(tx)
        db.commit()
        db.refresh(loyalty)

        curr_tier = calculate_tier(loyalty.sparks).title
        new_tier_name = curr_tier if curr_tier != prev_tier else None

        unlocked_ids = []
        try:
            unlocked_ids = json.loads(loyalty.unlocked_badges or "[]")
        except Exception:
            pass

        return LoyaltyActionResponse(
            success=True,
            sparksEarned=sparks_to_add,
            totalSparks=loyalty.sparks,
            newTier=new_tier_name,
            newBadges=unlocked_ids,
            message=message
        )

    def unlock_perk(self, session_id: str, req: PerkUnlockRequest, db: Session) -> LoyaltyStatusResponse:
        loyalty = self.get_or_create_loyalty(session_id, db)
        perks = []
        try:
            perks = json.loads(loyalty.unlocked_perks or "[]")
        except Exception:
            pass

        if req.perkId not in perks:
            if loyalty.sparks >= req.cost:
                loyalty.sparks -= req.cost
                perks.append(req.perkId)
                loyalty.unlocked_perks = json.dumps(perks)
                db.add(loyalty)

                tx = LoyaltyTransactionModel(
                    session_id=session_id,
                    action="perk_unlock",
                    sparks_awarded=-req.cost,
                    details=f"Unlocked perk: {req.perkId}"
                )
                db.add(tx)
                db.commit()

        return self.get_loyalty_summary(session_id, db)

    def _unlock_badge_if_needed(self, loyalty: UserLoyaltyModel, badge_id: str):
        try:
            badges = json.loads(loyalty.unlocked_badges or "[]")
        except Exception:
            badges = []
        if badge_id not in badges:
            badges.append(badge_id)
            loyalty.unlocked_badges = json.dumps(badges)

    def _check_streak_badges(self, loyalty: UserLoyaltyModel):
        if loyalty.current_streak >= 3:
            self._unlock_badge_if_needed(loyalty, "streak_3")
        if loyalty.current_streak >= 7:
            self._unlock_badge_if_needed(loyalty, "streak_7")

progress_service = ProgressService()
