import csv
import hashlib
import hmac
import io
import os
import random
import secrets
import time
import uuid
from typing import Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import case, func
from sqlmodel import Session, select

from app.models.dsa import DsaClassModel, DsaEventModel
from app.schemas.dsa_teacher import (
    ClassExistsResponse,
    ClassSummaryResponse,
    CreateClassResponse,
    DsaEventIn,
    PerProblemSummary,
    PostEventsResponse,
    PredictionSummary,
    TopErrorItem,
    TopLineItem,
)

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _hash_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def _short_student_hash(student_id: str) -> str:
    digest = hashlib.sha256(student_id.encode("utf-8")).hexdigest()[:4]
    return f"S-{digest}"


class DsaTeacherService:
    def _get_class_or_404(self, session: Session, code: str) -> DsaClassModel:
        norm = code.strip().upper()
        cls = session.exec(select(DsaClassModel).where(DsaClassModel.code == norm)).first()
        if not cls:
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Class not found"})
        return cls

    def verify_key(self, session: Session, code: str, key: str) -> DsaClassModel:
        cls = self._get_class_or_404(session, code)
        if not key or not hmac.compare_digest(_hash_key(key), cls.key_hash):
            raise HTTPException(status_code=403, detail={"code": "FORBIDDEN", "message": "Invalid teacher key"})
        return cls

    def create_class(self, session: Session, name: str) -> CreateClassResponse:
        for _ in range(10):
            suffix = "".join(secrets.choice(CODE_ALPHABET) for _ in range(4))
            code = f"DSA-{suffix}"
            existing = session.exec(select(DsaClassModel).where(DsaClassModel.code == code)).first()
            if not existing:
                raw_key = secrets.token_urlsafe(20)
                cls = DsaClassModel(code=code, name=name, key_hash=_hash_key(raw_key))
                session.add(cls)
                session.commit()
                return CreateClassResponse(code=code, name=name, teacherKey=raw_key)
        raise RuntimeError("Could not generate unique class code")

    def class_exists(self, session: Session, code: str) -> ClassExistsResponse:
        norm = code.strip().upper()
        cls = session.exec(select(DsaClassModel).where(DsaClassModel.code == norm)).first()
        if not cls:
            return ClassExistsResponse(ok=False, name=None)
        return ClassExistsResponse(ok=True, name=cls.name)

    def ingest_events(self, session: Session, class_code: str, events: List[DsaEventIn]) -> PostEventsResponse:
        cls = self._get_class_or_404(session, class_code)
        event_ids = [e.eventId for e in events]
        existing_rows = session.exec(
            select(DsaEventModel.event_id).where(DsaEventModel.event_id.in_(event_ids))
        ).all()
        existing_set = set(existing_rows)

        accepted = 0
        duplicates = 0
        seen_in_batch = set()

        for e in events:
            if e.eventId in existing_set or e.eventId in seen_in_batch:
                duplicates += 1
                continue
            seen_in_batch.add(e.eventId)
            row = DsaEventModel(
                event_id=e.eventId,
                class_code=cls.code,
                student_id=e.studentId,
                kind=e.kind,
                problem_id=e.problemId,
                passed=e.passed,
                failed_test_index=e.failedTestIndex,
                error_type=e.errorType,
                error_line=e.errorLine,
                line_text=e.lineText[:80] if e.lineText else None,
                hints_used=e.hintsUsed,
                predict_total=e.predictTotal,
                predict_correct=e.predictCorrect,
                predict_value_total=e.predictValueTotal,
                predict_value_correct=e.predictValueCorrect,
                predict_branch_total=e.predictBranchTotal,
                predict_branch_correct=e.predictBranchCorrect,
                is_demo=False,
                ts=e.ts,
            )
            session.add(row)
            accepted += 1

        if accepted > 0:
            session.commit()
        return PostEventsResponse(accepted=accepted, duplicates=duplicates)

    def get_summary(
        self, session: Session, code: str, key: str, include_demo: bool = True
    ) -> ClassSummaryResponse:
        cls = self.verify_key(session, code, key)

        demo_count = session.exec(
            select(func.count(DsaEventModel.id)).where(
                DsaEventModel.class_code == cls.code,
                DsaEventModel.is_demo == True,  # noqa: E712
            )
        ).one()
        has_demo = bool(demo_count and demo_count > 0)

        filters = [DsaEventModel.class_code == cls.code]
        if not include_demo:
            filters.append(DsaEventModel.is_demo == False)  # noqa: E712

        # Overall SQL aggregates
        overall = session.exec(
            select(
                func.count(func.distinct(DsaEventModel.student_id)),
                func.sum(case((DsaEventModel.kind == "attempt", 1), else_=0)),
                func.sum(
                    case(
                        ((DsaEventModel.kind == "attempt") & (DsaEventModel.passed == True), 1),  # noqa: E712
                        else_=0,
                    )
                ),
                func.max(DsaEventModel.ts),
            ).where(*filters)
        ).one()

        total_students = int(overall[0] or 0)
        total_attempts = int(overall[1] or 0)
        total_passed = int(overall[2] or 0)
        last_event_at = int(overall[3]) if overall[3] is not None else None
        overall_pass_rate = round((total_passed / total_attempts) * 100, 1) if total_attempts > 0 else 0.0

        # Per-problem SQL aggregates
        prob_rows = session.exec(
            select(
                DsaEventModel.problem_id,
                func.count(func.distinct(DsaEventModel.student_id)),
                func.count(DsaEventModel.id),
                func.sum(case((DsaEventModel.passed == True, 1), else_=0)),  # noqa: E712
                func.sum(case((DsaEventModel.error_type.is_not(None), 1), else_=0)),
                func.avg(func.coalesce(DsaEventModel.hints_used, 0)),
            )
            .where(*filters, DsaEventModel.kind == "attempt")
            .group_by(DsaEventModel.problem_id)
        ).all()

        per_problem: List[PerProblemSummary] = []
        for p_id, p_students, p_attempts, p_passed, p_errors, p_avg_hints in prob_rows:
            p_att = int(p_attempts or 0)
            p_pass = int(p_passed or 0)
            p_err = int(p_errors or 0)
            p_fail = max(0, p_att - p_pass)

            # Top errors for this problem
            err_rows = session.exec(
                select(DsaEventModel.error_type, func.count(DsaEventModel.id))
                .where(
                    *filters,
                    DsaEventModel.kind == "attempt",
                    DsaEventModel.problem_id == p_id,
                    DsaEventModel.error_type.is_not(None),
                )
                .group_by(DsaEventModel.error_type)
                .order_by(func.count(DsaEventModel.id).desc())
                .limit(3)
            ).all()

            denom = p_fail if p_fail > 0 else max(p_err, 1)
            top_errors = [
                TopErrorItem(
                    errorType=str(et),
                    count=int(cnt),
                    share=round((int(cnt) / denom) * 100, 1),
                )
                for et, cnt in err_rows
            ]

            # Top failing lines for this problem
            line_rows = session.exec(
                select(
                    DsaEventModel.error_line,
                    func.max(func.coalesce(DsaEventModel.line_text, "")),
                    func.count(DsaEventModel.id),
                )
                .where(
                    *filters,
                    DsaEventModel.kind == "attempt",
                    DsaEventModel.problem_id == p_id,
                    DsaEventModel.error_line.is_not(None),
                )
                .group_by(DsaEventModel.error_line)
                .order_by(func.count(DsaEventModel.id).desc())
                .limit(3)
            ).all()

            top_lines = [
                TopLineItem(line=int(ln), lineText=str(txt or ""), count=int(cnt))
                for ln, txt, cnt in line_rows
            ]

            per_problem.append(
                PerProblemSummary(
                    problemId=str(p_id),
                    students=int(p_students or 0),
                    attempts=p_att,
                    passRate=round((p_pass / p_att) * 100, 1) if p_att > 0 else 0.0,
                    errorRate=round((p_err / p_att) * 100, 1) if p_att > 0 else 0.0,
                    avgHints=round(float(p_avg_hints or 0.0), 2),
                    topErrors=top_errors,
                    topLines=top_lines,
                )
            )

        # Prediction aggregates
        pred_agg = session.exec(
            select(
                func.sum(func.coalesce(DsaEventModel.predict_total, 0)),
                func.sum(func.coalesce(DsaEventModel.predict_correct, 0)),
                func.sum(func.coalesce(DsaEventModel.predict_value_total, 0)),
                func.sum(func.coalesce(DsaEventModel.predict_value_correct, 0)),
                func.sum(func.coalesce(DsaEventModel.predict_branch_total, 0)),
                func.sum(func.coalesce(DsaEventModel.predict_branch_correct, 0)),
            ).where(*filters, DsaEventModel.kind == "prediction")
        ).one()

        p_tot = int(pred_agg[0] or 0)
        p_cor = int(pred_agg[1] or 0)
        pv_tot = int(pred_agg[2] or 0)
        pv_cor = int(pred_agg[3] or 0)
        pb_tot = int(pred_agg[4] or 0)
        pb_cor = int(pred_agg[5] or 0)

        prediction = PredictionSummary(
            total=p_tot,
            correct=p_cor,
            valueAccuracy=round((pv_cor / pv_tot) * 100, 1) if pv_tot > 0 else None,
            branchAccuracy=round((pb_cor / pb_tot) * 100, 1) if pb_tot > 0 else None,
        )

        # Hints histogram (0, 1, 2, 3) via SQL aggregate
        hist_agg = session.exec(
            select(
                func.sum(case((func.coalesce(DsaEventModel.hints_used, 0) == 0, 1), else_=0)),
                func.sum(case((DsaEventModel.hints_used == 1, 1), else_=0)),
                func.sum(case((DsaEventModel.hints_used == 2, 1), else_=0)),
                func.sum(case((DsaEventModel.hints_used >= 3, 1), else_=0)),
            ).where(*filters, DsaEventModel.kind == "attempt")
        ).one()

        hints_histogram = {
            "0": int(hist_agg[0] or 0),
            "1": int(hist_agg[1] or 0),
            "2": int(hist_agg[2] or 0),
            "3": int(hist_agg[3] or 0),
        }

        return ClassSummaryResponse(
            code=cls.code,
            name=cls.name,
            students=total_students,
            attempts=total_attempts,
            passRate=overall_pass_rate,
            perProblem=per_problem,
            prediction=prediction,
            hintsHistogram=hints_histogram,
            hasDemo=has_demo,
            demoSeedEnabled=os.getenv("DSA_DEMO_SEED") == "1",
            lastEventAt=last_event_at,
        )

    def export_csv(self, session: Session, code: str, key: str, include_demo: bool = True) -> str:
        cls = self.verify_key(session, code, key)
        filters = [DsaEventModel.class_code == cls.code]
        if not include_demo:
            filters.append(DsaEventModel.is_demo == False)  # noqa: E712

        rows = session.exec(
            select(DsaEventModel).where(*filters).order_by(DsaEventModel.ts.asc())
        ).all()

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "event_id", "student_hash", "kind", "problem_id", "passed",
            "failed_test_index", "error_type", "error_line", "line_text",
            "hints_used", "predict_total", "predict_correct", "is_demo", "ts",
        ])
        for r in rows:
            writer.writerow([
                r.event_id,
                _short_student_hash(r.student_id),
                r.kind,
                r.problem_id,
                r.passed,
                r.failed_test_index,
                r.error_type or "",
                r.error_line or "",
                r.line_text or "",
                r.hints_used if r.hints_used is not None else "",
                r.predict_total if r.predict_total is not None else "",
                r.predict_correct if r.predict_correct is not None else "",
                r.is_demo,
                r.ts,
            ])
        return buf.getvalue()

    def seed_demo(self, session: Session, code: str, key: str) -> Dict[str, int]:
        if os.getenv("DSA_DEMO_SEED") != "1":
            raise HTTPException(status_code=404, detail={"code": "NOT_FOUND", "message": "Demo seed disabled"})

        cls = self.verify_key(session, code, key)
        rng = random.Random(42)
        now_ms = int(time.time() * 1000)
        students = [f"demo-stu-{i:02d}" for i in range(1, 26)]
        inserted = 0

        for s_idx, stu in enumerate(students):
            ts_base = now_ms - (25 - s_idx) * 180000

            # Binary search attempts (IndexError on if arr[mid] == target, plus lo=mid timeouts)
            for _ in range(rng.randint(1, 2)):
                roll = rng.random()
                if roll < 0.45:
                    session.add(DsaEventModel(
                        event_id=f"demo-{uuid.uuid4().hex[:12]}",
                        class_code=cls.code,
                        student_id=stu,
                        kind="attempt",
                        problem_id="binary-search",
                        passed=False,
                        failed_test_index=6,
                        error_type="IndexError",
                        error_line=5,
                        line_text="if arr[mid] == target:",
                        hints_used=rng.choice([1, 2]),
                        is_demo=True,
                        ts=ts_base,
                    ))
                elif roll < 0.65:
                    session.add(DsaEventModel(
                        event_id=f"demo-{uuid.uuid4().hex[:12]}",
                        class_code=cls.code,
                        student_id=stu,
                        kind="attempt",
                        problem_id="binary-search",
                        passed=False,
                        failed_test_index=3,
                        error_type="Timeout",
                        error_line=8,
                        line_text="lo = mid",
                        hints_used=rng.choice([2, 3]),
                        is_demo=True,
                        ts=ts_base + 5000,
                    ))
                else:
                    session.add(DsaEventModel(
                        event_id=f"demo-{uuid.uuid4().hex[:12]}",
                        class_code=cls.code,
                        student_id=stu,
                        kind="attempt",
                        problem_id="binary-search",
                        passed=True,
                        hints_used=rng.choice([0, 0, 1]),
                        is_demo=True,
                        ts=ts_base + 15000,
                    ))
                inserted += 1

            # Bubble sort & find_max & fibonacci
            for prob_id, err_t, err_l, l_txt in [
                ("bubble-sort", "IndexError", 5, "if arr[j] > arr[j + 1]:"),
                ("find-max", "WrongOutput", 4, "best = 0"),
                ("fibonacci", "RecursionError", 4, "return fib(n - 1) + fib(n - 2)"),
            ]:
                passed = rng.random() < 0.68
                session.add(DsaEventModel(
                    event_id=f"demo-{uuid.uuid4().hex[:12]}",
                    class_code=cls.code,
                    student_id=stu,
                    kind="attempt",
                    problem_id=prob_id,
                    passed=passed,
                    failed_test_index=None if passed else 2,
                    error_type=None if passed else err_t,
                    error_line=None if passed else err_l,
                    line_text=None if passed else l_txt,
                    hints_used=0 if passed else rng.choice([1, 2, 3]),
                    is_demo=True,
                    ts=ts_base + 30000,
                ))
                inserted += 1

            # Prediction event: value accuracy higher (~75%) than branch accuracy (~45%)
            v_tot = 3
            v_cor = rng.choice([2, 2, 3])
            b_tot = 2
            b_cor = rng.choice([0, 1, 1])
            session.add(DsaEventModel(
                event_id=f"demo-{uuid.uuid4().hex[:12]}",
                class_code=cls.code,
                student_id=stu,
                kind="prediction",
                problem_id="binary-search",
                predict_total=v_tot + b_tot,
                predict_correct=v_cor + b_cor,
                predict_value_total=v_tot,
                predict_value_correct=v_cor,
                predict_branch_total=b_tot,
                predict_branch_correct=b_cor,
                is_demo=True,
                ts=ts_base + 45000,
            ))
            inserted += 1

        session.commit()
        return {"inserted": inserted}


dsa_teacher_service = DsaTeacherService()
