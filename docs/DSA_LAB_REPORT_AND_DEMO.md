# PrismEd DSA Lab — Report Additions, Demo Script & Presentation Guide

---

## 1. Project Report Additions (What Was Added in DSA Lab)

You can use the sections below directly in your project report / documentation:

### Overview
**DSA Lab** extends PrismEd from a static 3D/AR hardware visualizer into an interactive Python algorithm workbench. Students write or load Python code, execute it safely in-browser via **Pyodide**, and inspect every execution step across adaptive 3D scenes, interactive quizzes, dry-run tables, AI-assisted hints, study notes, live Codeforces practice, and a privacy-preserving Teacher Dashboard.

### Implemented Modules & Architecture

1. **In-Browser Python Tracer & Complexity Counter**
   - `frontend/src/features/dsa/tracer/tracer.py` & `runTrace.js`: uses `sys.settrace` inside Pyodide to capture line, call, return, and error events with stable per-run object IDs (`__id`), cycle/shared-node references (`__ref`), an 80-object-per-variable budget (`__more`), `deque`/`set` serialization, and dunder-method skipping.
   - `frontend/src/features/dsa/tracer/tracer_count.py` & `runCount.js`: lightweight line/call counter for empirical Big-O benchmarking without variable snapshot overhead.

2. **Adaptive 3D Visualization Engine (Three.js + CSS2DRenderer)**
   - **Structure Detector** (`frontend/src/features/dsa/scenes/detect.js`): automatically detects linked lists, binary/n-ary trees, adjacency graphs (with heuristic role guessing), and 2D DP grids from live trace snapshots.
   - **Scenes**:
     - `arrayScene.js`: 3D bars with animated pointer cones and out-of-range error highlights.
     - `stackScene.js`: 3D call stack frames with arguments and return values.
     - `RecursionTreeScene.js`: call tree with repeated-subproblem color coding, merge-repeats mode, and side-by-side Naive vs. Memoized comparison.
     - `LinkedListScene.js`: node boxes, swinging `next` arrows, curved cycle arrows, `prev` back-arrows, stacked pointers, and grey fade-out for unreachable nodes.
     - `TreeScene.js`: tidy in-order/centered layout, ghost child stubs, visit-order token strip, and 63-node cap.
     - `GraphScene.js`: circular (`n <= 12`) and deterministic seeded force layout (`n > 12`), directed arrows, visited/current/frontier states, and 3D queue/stack frontier tokens.
     - `GridScene.js` + `safeExpr.js`: height-scaled 2D DP matrix, LCS character headers, row/col pointer highlights, and safe expression-evaluated dependency arcs (`dp[i-1][j]`, `dp[i][j-1]`, etc.).

3. **Pedagogical & Assessment Tools**
   - **Predict-then-Reveal** (`frontend/src/features/dsa/predict/`): generates variable-value and branch-prediction MCQs directly from the student's trace.
   - **Automatic Dry-Run Table** (`frontend/src/features/dsa/dryrun/`): iteration, call, and line modes with click-to-seek synchronization.
   - **Challenge Judge & Divergence Finder** (`frontend/src/features/dsa/challenge/`): runs Python solutions against hidden/visible test cases and jumps directly to the first diverging step.
   - **3-Level Hint Ladder** (`backend/app/routers/dsa.py`, `frontend/src/features/dsa/hints/`): deterministic evidence extraction + Groq/Gemini progressive hints (Area → Line/Idea → Bug/Fix) with template fallback.
   - **Complexity Lab** (`frontend/src/features/dsa/complexity/`): runs multi-size benchmarks and fits `O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n²)`, and `O(2ⁿ)`.
   - **Notes Studio** (`/dsa/notes`, `frontend/src/features/dsa/notes/`): auto-generates printable/exportable study sheets with lazy-loaded Mermaid flowcharts built from real execution traces.

4. **Privacy-Preserving Teacher View** (`/dsa/teacher`, `/dsa/teacher/:code`)
   - **Backend** (`app/models/dsa.py`, `app/services/dsa_teacher.py`, `app/routers/dsa_teacher.py`): SQLite tables `dsa_class` and `dsa_event` with SHA-256 hashed one-time teacher keys, anonymous student IDs, deduplicated event batch ingestion, SQL aggregates, and CSV export.
   - **Frontend** (`syncEvents.js`, `JoinClassModal.jsx`, `DsaTeacherCreatePage.jsx`, `DsaTeacherDashboardPage.jsx`): automatic background event sync (30s interval + focus flush + backoff) and live-refreshing class analytics.

5. **Practice Hub with Live Codeforces Integration** (`/dsa/practice`)
   - **Backend Proxy** (`app/services/codeforces.py`, `app/routers/dsa_practice.py`): `httpx` proxy with a global 2-second outbound rate lock, 6-hour memory + `cf_cache.json` disk fallback, and 5-minute per-handle profile caching.
   - **Frontend** (`DsaPracticePage.jsx`, `curated.json`): 7 curated patterns linking 3D visualizers, PrismEd challenges, live Codeforces problems (with rating filter & handle connection), LeetCode progress rings, and a deterministic Daily Pick.

---

## 2. Demo Shooting Direction (Recommended 3–4 Minute Flow)

Record at **1080p**, browser zoom **100%**, dark mode, and keep DevTools closed unless showing an API/network fallback.

| Shot | Screen / Route | What to Show & Say |
| :--- | :--- | :--- |
| **1. Intro & Core App** | `/` → `/topics/:id` | Show the PrismEd home, open a 3D hardware topic, rotate the 3D model, ask the AI Tutor one quick question, and briefly show `/scan` (AR marker scanner). |
| **2. DSA Lab Hub** | `/dsa` | Introduce the 6-module workbench (Step Player, Challenge, Tracer, Notes, Practice Hub, AR Test). |
| **3. 3D Step Player** | `/dsa/lab` | Run **Binary Search** (show Array + pointers), then **Reverse linked list** (step through `curr.next = prev` to show the **swinging arrow**), then **LCS table** (show **purple dependency arcs** feeding `dp[i][j]`), then **BFS on a graph** (show visited nodes + 3D queue). |
| **4. Recursion Compare** | `/dsa/lab` | Select **Fibonacci (naive)** → click **Compare Naive vs Memoized** to show both 3D Call Trees side-by-side (`15` calls vs `9` calls). |
| **5. Predict, Dry-Run & Complexity** | `/dsa/lab` | Toggle **Predict mode**, answer 1 question, then flip tabs to **Dry-run** (click a row to jump) and **Complexity** (run benchmark curve fit). |
| **6. Challenge + Hint Ladder + Notes** | `/dsa/challenge` → `/dsa/notes` | Run **Buggy Binary Search** → click **Where did I go wrong?** → request **Hint 1 & 2** → fix the bug (`len(arr) - 1`) → click **Make notes** to show the generated Mermaid flowchart + study sheet. |
| **7. Practice Hub** | `/dsa/practice` | Click **Binary Search** & **Graphs**, show **Live** Codeforces problems, connect handle `tourist` to show solved checkmarks + top tag bars, and toggle a LeetCode **Mark as done** ring. |
| **8. Teacher View** | `/dsa/teacher` | Create a class, join via **Join a class** on `/dsa`, open the private dashboard link, and show pass/error bars, **"Where the class gets stuck"**, Predict accuracy, and **Download CSV**. |

---

## 3. Presentation Checklist — What to Take Care Of

1. **Warm up Pyodide BEFORE going on stage:**
   - Open `/dsa/lab` and click **Run & Trace** once before presenting so Pyodide (~10–15 MB WASM) is already cached by the browser and runs instantaneously during the demo.
2. **Keep `backend/.env` configured & verified:**
   - Test 1 hint in `/dsa/challenge` and 1 topic tutor question beforehand to verify `GROQ_API_KEY` / `GEMINI_API_KEY` quota is active.
   - Set `DSA_DEMO_SEED=1` in `backend/.env` if you want the **"Load demo data"** button available on the Teacher Dashboard during Q&A.
3. **Internet / Wi-Fi hiccup protection:**
   - Because `backend/app/data/cf_cache.json` is already populated, `/dsa/practice` will gracefully show **"Saved copy"** even if venue Wi-Fi drops.
   - Hint Ladder and Notes Studio automatically fall back to deterministic templates if AI providers are unreachable.
4. **Never expose secrets on screen:**
   - Do not open `backend/.env` on screen.
   - When creating a class in `/dsa/teacher`, point out that the teacher key is shown only once and stored as a SHA-256 hash on the server.
5. **Phone / Mobile Responsiveness:**
   - Keep a second browser window (or DevTools mobile view `390x844`) ready if judges ask about mobile support—especially for `/dsa/practice` and `/dsa/teacher/:code`.
6. **Clean state before presenting:**
   - Clear noisy test notes/attempts if needed (`localStorage` keys start with `dsa.`), or use a fresh browser profile so progress rings and Teacher View stats look clean.
