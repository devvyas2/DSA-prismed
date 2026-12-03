# PrismEd DSA Lab — Friend Setup, Testing & Integration Guide

Welcome! This guide explains **everything added in DSA Lab**, which **API keys** to set up, **how to test every feature**, and **what to run after integrating your own changes**.

---

## 1. Quick Setup & API Keys

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and add your keys:

```env
# Required for AI Hint Ladder (/api/v1/dsa/hint) & AI Notes (/api/v1/dsa/notes) + Topic AI Tutor
GROQ_API_KEY=your_groq_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: enables "Load demo data" button in Teacher View (/dsa/teacher/:code)
DSA_DEMO_SEED=1
```

> **Good to know:**
> - **Groq** is primary and **Gemini** is automatic fallback.
> - Even **without** `GROQ_API_KEY` / `GEMINI_API_KEY`, the **Hint Ladder** and **Notes Studio** still work via built-in deterministic templates (no crash).
> - **Codeforces Practice Hub** uses the public Codeforces API (no API key needed) and already includes a bundled `backend/app/data/cf_cache.json` fallback for offline use.

### Start the Servers

**Terminal 1 — Backend (FastAPI):**
```powershell
cd backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Frontend (Vite):**
```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173/dsa` in your browser.

---

## 2. How to Test Every New Feature

### A. DSA Lab Hub (`/dsa`)
- Check all 6 cards appear cleanly: **Step Player**, **Challenge Mode**, **Python Tracer**, **My Notes**, **Practice Hub**, **WebXR AR Test**.
- Top-right buttons: **Join a class** and **Teacher View**.

### B. 3D Step Player & All Data Structure Scenes (`/dsa/lab`)
Pick a sample from the dropdown and click **Run & Trace**, then step through with **Next / Prev / Play**:
1. **Array & Pointers (`Binary Search`, `Bubble Sort`, `Climbing stairs (1D dp)`)**:
   - **Array** tab auto-selects; pointer cones (`lo`, `mid`, `hi`, `i`, `j`) animate smoothly.
2. **Recursion & Call Tree (`Fibonacci (naive)`, `Fibonacci (memo with dict)`)**:
   - **Call tree** tab auto-selects; click **Compare Naive vs Memoized** to view both side-by-side and see repeated subproblem savings.
3. **Linked List (`Reverse linked list`, `Detect cycle (slow/fast)`)**:
   - **Linked list** tab auto-selects; watch `next` arrows swing during reversal and curved cycle arrows appear; watch the one-line caption (`curr: node 3 -> node 4`, `node 2.next now points to node 1`).
4. **Trees (`BST insert + inorder`, `Tree max depth (recursive)`)**:
   - **Tree** tab auto-selects; `Tree max depth (recursive)` shows **both** the **Tree** tab and the **Call tree** tab.
   - `BST insert + inorder` highlights visited nodes and displays the `order` token strip under the tree.
5. **Graphs (`BFS on a graph`, `DFS recursive`)**:
   - **Graph** tab auto-selects; shows visited/current/frontier colors, directed arrows, and the 3D queue/stack tokens beside the graph.
   - Click **Roles** to override `visited` / `frontier` / `current` / `extra` variable mapping.
   - `DFS recursive` shows **both** **Graph** and **Call tree** tabs.
6. **DP 2D Grid (`LCS table`, `0/1 Knapsack table`)**:
   - **Grid** tab auto-selects; `LCS table` displays string characters on row/col headers and purple dependency lines (`Show dependencies` toggle) from `dp[i-1][j]`, `dp[i][j-1]`, `dp[i-1][j-1]` to `dp[i][j]`.
7. **Predict-then-Reveal, Dry-Run Table & Complexity**:
   - Toggle **Predict mode** in the Step Player to answer value & next-line questions.
   - Switch the right-hand info panel to **Dry-run** (click any row to jump to that step) or **Complexity** (runs empirical `n` scaling + Big-O fit).

### C. Challenge Mode & Hint Ladder (`/dsa/challenge`)
- Pick **Buggy Binary Search** (or introduce an `IndexError` / wrong return), click **Check**.
- Click **"Where did I go wrong?"** to jump directly to the failing step/line.
- Click **Get Hint** (levels 1 → 2 → 3) to test the 3-level Hint Ladder.

### D. Notes Studio (`/dsa/notes` & `/dsa/notes/:id`)
- After running a sample or challenge, click **Make notes** to generate a study sheet with:
  - Mermaid flowchart from your actual execution trace
  - Dry-run table, complexity chart, mistake history, and quick revision bullets
  - Print / Export Markdown button and **Practice this pattern →** link.

### E. Teacher View (`/dsa/teacher` & `/dsa/teacher/:code?key=...`)
1. Go to `/dsa/teacher`, create a class (e.g. `CS201`), and **copy the private link** (key is shown once).
2. On `/dsa`, click **Join a class** and enter the 8-char class code (e.g. `DSA-4F2K`).
3. Solve or fail a couple of problems in `/dsa/challenge` and finish a Predict session.
4. Open your private Teacher Dashboard link:
   - Check summary cards, per-problem pass/error bars, **"Where the class gets stuck"**, Predict accuracy bars, hints histogram, insights, and **Download CSV**.
   - If `DSA_DEMO_SEED=1` is set in `backend/.env`, you can click **Load demo data** to preview a populated class, and toggle **Hide demo rows**.

### F. Practice Hub (`/dsa/practice`)
- Click pattern chips (**Binary Search**, **Two Pointers**, **Recursion & DP**, **Linked List**, **Trees**, **Graphs**, **Sorting**).
- Test **Open in 3D Visualizer** (`/dsa/lab?sample=...`), **Solve in PrismEd** (`/dsa/challenge?problem=...`), **Daily Pick**, and **LeetCode** Bookmark / **Mark as done** (updates the progress ring).
- Test **Codeforces**:
  - Default rating `800–1400` shows **Live** badge (or **Saved copy** when offline).
  - Enter a public handle like `tourist` and click **Connect handle** to see rank, rating, solved checkmarks, and top tag bars; test an invalid handle like `x!` to see the friendly error.

---

## 3. What to Do After Integrating Your Changes

Whenever you merge or add your own code, run these checks before pushing:

### 1. Frontend Lint & Production Build
```powershell
cd frontend
npx oxlint
npm run build
```
*(Expect `0` errors from `oxlint` and a clean `vite build`.)*

### 2. Backend Content Validation & Pytest Suite
```powershell
cd backend
.\venv\Scripts\python.exe scripts/validate_content.py
.\venv\Scripts\python.exe -m pytest tests/ -v
```
*(Expect `All 27 topics passed` and `51 passed` in pytest.)*

### 3. Pure JS Unit Scripts (from repo root)
```powershell
node scripts/test-detect.mjs
node scripts/test-expr.mjs
```

### 4. Integration Checklist (if you edit shared files)
- **Added a new route?** Register it in `frontend/src/App.jsx` **before** `<Route path="/dsa/*" ... />`.
- **Added a new backend router?** Export it in `backend/app/routers/__init__.py` and mount it under `v1_prefix = "/api/v1"` in `backend/app/main.py`.
- **Added new DB tables?** Import the model in `backend/app/models/__init__.py` so `init_db()` creates the table on startup.
- **Keep `.env` out of Git:** Never commit `backend/.env` or real API keys.
