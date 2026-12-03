import asyncio
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException

from app.core.logging import logger
from app.schemas.dsa_practice import (
    CfProblemOut,
    CfProblemsResponse,
    CfTagCount,
    CfUserResponse,
)

CF_API_BASE = "https://codeforces.com/api"
CF_PROBLEM_URL = "https://codeforces.com/problemset/problem/{contestId}/{index}"
HANDLE_RE = re.compile(r"^[A-Za-z0-9_.-]{3,24}$")
USER_AGENT = "PrismEd-DSA-Lab/1.0 (+https://prismed.local)"

PROBLEMS_TTL_SECONDS = 6 * 3600
USER_TTL_SECONDS = 5 * 60
MIN_OUTBOUND_INTERVAL = 2.0
CACHE_PATH = Path(__file__).resolve().parent.parent / "data" / "cf_cache.json"


class CodeforcesService:
    def __init__(self, cache_path: Path = CACHE_PATH):
        self.cache_path = cache_path
        self._lock: Optional[asyncio.Lock] = None
        self._last_outbound_mono: float = 0.0

        self._problems_cache: List[dict] = []
        self._problems_fetched_at: Optional[str] = None
        self._problems_cached_mono: float = 0.0

        self._user_cache: Dict[str, tuple[float, CfUserResponse]] = {}
        self._load_disk_cache()

    def _get_lock(self) -> asyncio.Lock:
        if self._lock is None:
            self._lock = asyncio.Lock()
        return self._lock

    def _load_disk_cache(self) -> None:
        if not self.cache_path.exists():
            return
        try:
            raw = json.loads(self.cache_path.read_text(encoding="utf-8"))
            problems = raw.get("problems", [])
            if isinstance(problems, list) and problems:
                self._problems_cache = problems
                self._problems_fetched_at = raw.get("fetchedAt")
                # Loaded from disk; keep _problems_cached_mono = 0 so live refresh is attempted when online
        except Exception as exc:
            logger.warning(f"Failed to load Codeforces disk cache: {exc}")

    def _save_disk_cache(self, fetched_at: str, problems: List[dict]) -> None:
        try:
            self.cache_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {"fetchedAt": fetched_at, "problems": problems}
            self.cache_path.write_text(json.dumps(payload), encoding="utf-8")
        except Exception as exc:
            logger.warning(f"Failed to write Codeforces disk cache: {exc}")

    async def _cf_get(self, path: str, params: Optional[dict] = None) -> Any:
        lock = self._get_lock()
        async with lock:
            now = time.monotonic()
            elapsed = now - self._last_outbound_mono
            if self._last_outbound_mono > 0 and elapsed < MIN_OUTBOUND_INTERVAL:
                await asyncio.sleep(MIN_OUTBOUND_INTERVAL - elapsed)

            self._last_outbound_mono = time.monotonic()
            async with httpx.AsyncClient(
                timeout=8.0,
                headers={"User-Agent": USER_AGENT},
            ) as client:
                resp = await client.get(f"{CF_API_BASE}/{path}", params=params)
                resp.raise_for_status()
                data = resp.json()
                if data.get("status") != "OK":
                    raise RuntimeError(data.get("comment") or "Codeforces API error")
                return data.get("result")

    def _filter_problems(
        self,
        items: List[dict],
        tag: str,
        min_rating: Optional[int],
        max_rating: Optional[int],
        limit: int,
    ) -> List[CfProblemOut]:
        tag_norm = tag.strip().lower()
        out: List[CfProblemOut] = []
        for p in items:
            if tag_norm and tag_norm not in [t.lower() for t in p.get("tags", [])]:
                continue
            r = p.get("rating")
            if min_rating is not None and (r is None or r < min_rating):
                continue
            if max_rating is not None and (r is None or r > max_rating):
                continue
            out.append(
                CfProblemOut(
                    contestId=p["contestId"],
                    index=p["index"],
                    name=p["name"],
                    rating=r,
                    tags=p.get("tags", []),
                    solvedCount=p.get("solvedCount", 0),
                    url=CF_PROBLEM_URL.format(
                        contestId=p["contestId"], index=p["index"]
                    ),
                )
            )
            if len(out) >= limit:
                break
        return out

    async def get_problems(
        self,
        tag: str = "",
        min_rating: Optional[int] = None,
        max_rating: Optional[int] = None,
        limit: int = 30,
    ) -> CfProblemsResponse:
        now = time.monotonic()
        if (
            self._problems_cache
            and self._problems_cached_mono > 0
            and (now - self._problems_cached_mono) < PROBLEMS_TTL_SECONDS
        ):
            filtered = self._filter_problems(
                self._problems_cache, tag, min_rating, max_rating, limit
            )
            return CfProblemsResponse(
                source="cache",
                fetchedAt=self._problems_fetched_at,
                problems=filtered,
            )

        try:
            result = await self._cf_get("problemset.problems")
            raw_problems = result.get("problems", [])
            raw_stats = result.get("problemStatistics", [])
            solved_map = {
                (s.get("contestId"), s.get("index")): int(s.get("solvedCount", 0))
                for s in raw_stats
                if s.get("contestId") is not None and s.get("index") is not None
            }

            slim: List[dict] = []
            for p in raw_problems:
                cid = p.get("contestId")
                idx = p.get("index")
                name = p.get("name")
                if cid is None or idx is None or not name:
                    continue
                slim.append(
                    {
                        "contestId": int(cid),
                        "index": str(idx),
                        "name": str(name),
                        "rating": int(p["rating"]) if p.get("rating") is not None else None,
                        "tags": [str(t) for t in p.get("tags", [])],
                        "solvedCount": solved_map.get((cid, idx), 0),
                    }
                )

            slim.sort(key=lambda item: (-item["solvedCount"], item["rating"] or 0))
            fetched_at = datetime.now(timezone.utc).isoformat()
            self._problems_cache = slim
            self._problems_fetched_at = fetched_at
            self._problems_cached_mono = time.monotonic()
            self._save_disk_cache(fetched_at, slim)

            filtered = self._filter_problems(slim, tag, min_rating, max_rating, limit)
            return CfProblemsResponse(
                source="live",
                fetchedAt=fetched_at,
                problems=filtered,
            )
        except Exception as exc:
            logger.warning(f"Codeforces problemset fetch failed, using cache: {exc}")
            if not self._problems_cache:
                self._load_disk_cache()
            if self._problems_cache:
                filtered = self._filter_problems(
                    self._problems_cache, tag, min_rating, max_rating, limit
                )
                return CfProblemsResponse(
                    source="cache",
                    fetchedAt=self._problems_fetched_at,
                    problems=filtered,
                )
            return CfProblemsResponse(source="none", fetchedAt=None, problems=[])

    async def get_user(self, handle: str) -> CfUserResponse:
        if not HANDLE_RE.match(handle):
            raise HTTPException(
                status_code=422,
                detail="Handle must be 3-24 characters using letters, numbers, '_', '.', or '-'.",
            )

        key = handle.lower()
        now = time.monotonic()
        cached = self._user_cache.get(key)
        if cached and (now - cached[0]) < USER_TTL_SECONDS:
            return cached[1]

        try:
            info_list = await self._cf_get("user.info", params={"handles": handle})
            if not info_list:
                raise HTTPException(
                    status_code=404,
                    detail=f"Codeforces handle '{handle}' was not found.",
                )
            info = info_list[0]
            submissions = await self._cf_get(
                "user.status", params={"handle": handle, "from": 1, "count": 1000}
            )
        except HTTPException:
            raise
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in (400, 404):
                raise HTTPException(
                    status_code=404,
                    detail=f"Codeforces handle '{handle}' was not found.",
                )
            raise HTTPException(
                status_code=503,
                detail="Codeforces is temporarily unavailable. Please try again soon.",
            )
        except RuntimeError as exc:
            msg = str(exc)
            if "not found" in msg.lower():
                raise HTTPException(
                    status_code=404,
                    detail=f"Codeforces handle '{handle}' was not found.",
                )
            raise HTTPException(
                status_code=503,
                detail="Codeforces returned an error. Please try again soon.",
            )
        except Exception:
            raise HTTPException(
                status_code=503,
                detail="Could not reach Codeforces. Please try again soon.",
            )

        solved_set = set()
        tag_counts: Dict[str, int] = {}
        for sub in submissions or []:
            if sub.get("verdict") != "OK":
                continue
            prob = sub.get("problem") or {}
            cid = prob.get("contestId")
            idx = prob.get("index")
            if cid is None or idx is None:
                continue
            pid = f"{cid}{idx}"
            if pid in solved_set:
                continue
            solved_set.add(pid)
            for tag in prob.get("tags", []):
                tag_counts[tag] = tag_counts.get(tag, 0) + 1

        by_tag = [
            CfTagCount(tag=t, count=c)
            for t, c in sorted(tag_counts.items(), key=lambda x: (-x[1], x[0]))[:12]
        ]
        response = CfUserResponse(
            handle=info.get("handle", handle),
            rating=info.get("rating"),
            maxRating=info.get("maxRating"),
            rank=info.get("rank"),
            solvedCount=len(solved_set),
            solved=sorted(solved_set),
            byTag=by_tag,
        )
        self._user_cache[key] = (time.monotonic(), response)
        return response


codeforces_service = CodeforcesService()
