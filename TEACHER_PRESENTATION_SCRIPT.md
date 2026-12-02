# PrismEd — Live Presentation Script & Teacher Defense Guide
*(A 5-to-7 minute verbal walkthrough with live demo cues and examiner Q&A defense)*

---

## 🎙️ Speaker Overview & Demo Flow

| Phase | Section | Time | Live Demo Screen |
| :---: | :--- | :---: | :--- |
| **1** | The Problem Statement & Hook | 1:00 min | Homepage (`/`) — Three.js Hero Canvas |
| **2** | 3D CAD Specimen & Spatial Hotspots | 1:30 min | Specimen Workbench (`/topics/circuit-board`) |
| **3** | Grounded AI Tutor & Governing Physics | 1:15 min | AI Tutor Drawer (Live Prompting) |
| **4** | Computer Vision Textbook Scanner | 1:15 min | CV Scanner (`/scan`) — One-Click Scan |
| **5** | Gamification, Roadmap & Telemetry | 1:00 min | Curriculum Sheet (`/#sheet`) & Progress (`/progress`) |
| **6** | Architecture Summary & Conclusion | 0:45 min | Fast wrap-up & Q&A Handover |

---

## 🗣️ Full Presentation Script (Word-for-Word)

### [Phase 1: The Problem Statement & Hook — 1 Minute]

> **[Screen: Open `http://localhost:5173` on full screen. Move your cursor over the right side to let the Three.js 3D wireframe prism react to your mouse.]**

**"Good morning / afternoon, respected teachers and evaluators.**

Today, we are excited to present **PrismEd** — an interactive 3D, Augmented Reality, and AI-powered learning bench designed specifically for engineering students.

Let us start with a fundamental question: **How do engineering students learn today?**
When we study complex mechanical assemblies, electrical circuits, or aerospace propulsion, we are usually given **static, flat 2D textbook figures**. 
- A student cannot rotate a 2D diagram.
- They cannot see what is inside a four-stroke engine piston or a differential gearbox.
- And when they look at governing formulas like Ohm's Law or thermodynamic cycles, those equations feel disconnected from the physical machine.

**PrismEd changes that.** We replace static 2D textbook figures with **22 authentic, real-time 3D CAD assemblies**, coordinate-anchored spatial hotspots, an engineering-grounded AI tutor, and a computer-vision diagram scanner that bridges physical textbooks directly into interactive 3D."

---

### [Phase 2: 3D CAD Specimen & Spatial Hotspots — 1.5 Minutes]

> **[Action: Press `Cmd + K`, type `circuit`, and hit Enter. The page transitions to `http://localhost:5173/topics/circuit-board`.]**

**"Notice how quickly we navigated here.** We built a developer-first **Command Palette (`Cmd + K`)** that allows instant spotlight search across all 22 specimens, internal parts, and tools.

Now, we are on the **Specimen Workbench**. 
What you see on the screen is not a simple static rendering — it is an authentic, dimensionally accurate engineering CAD model.

> **[Action: Orbit and rotate the board with your mouse. Then, click on component `02. Electrolytic Capacitors` in the hierarchy list.]**

**Notice what happened just now:**
1. The camera immediately focuses on the coordinate-calibrated pin for the capacitors.
2. An audio click confirms the selection, and in the bottom-right corner, the system rewards **+10 Engineering Sparks**.
3. The student receives immediate pedagogical context: its physical role, its dielectric breakdown principle, and its governing formula: $C = Q / V$.
4. Underneath, students have full assembly controls: they can **isolate** components, toggle component visibility, and on mobile devices or Chrome, tap **'View in your space (AR)'** to project this circuit board directly onto their physical desk via WebXR."

---

### [Phase 3: Grounded AI Tutor & Governing Physics — 1.15 Minutes]

> **[Action: Point to the AI Tutor drawer on the right side. Click the `Ask Tutor →` button or type: *"Why do we need decoupling capacitors on this board?"*]**

**"One of our biggest technical innovations is the Grounded AI Tutor.**

Most AI chatbots hallucinate or give generic internet answers. Our AI tutor is **strictly grounded** in the exact CAD geometry and governing equations of the selected component.

> **[Action: Show the answer streaming onto the screen in real-time in under 400 milliseconds.]**

Notice how fast that responded — in under 400 milliseconds using Groq's high-speed inference engine running the `qwen/qwen3.8-27b` model. 
The AI tutor explains the electrostatic dielectric energy storage, links it directly to supply voltage smoothing, and provides the mathematical formulation. 

Furthermore, asking deep conceptual questions awards the student **+15 Sparks**, directly incentivizing curiosity."

---

### [Phase 4: Computer Vision Textbook Scanner — 1.15 Minutes]

> **[Action: Click on `CV Scanner` in the top navigation bar (`http://localhost:5173/scan`). Scroll down to the 'Curated Reference Textbook Diagrams' tray.]**

**"Now, how does a student bridge their physical paper textbook into PrismEd?**

We built a **Computer Vision Diagram Scanner** powered by **OpenCV SIFT** (Scale-Invariant Feature Transform) and **RANSAC homography estimation**.

> **[Action: Click the blue `⚡ One-Click Scan` button on the *'Automotive Differential Gearbox'* card.]**

Watch this closely:
1. The textbook photograph is passed into our OpenCV vision pipeline.
2. It extracts multi-scale keypoint feature descriptors and estimates geometric homography to filter out environmental noise.
3. Within 300 milliseconds, it recognizes the diagram with **95% inlier confidence**.
4. The system awards **+35 Sparks** and prompts: **'Open 3D Model'**.

> **[Action: Click `Open 3D Model →`. The 3D Differential Gearbox loads instantly with the planetary bevel gears isolated!]**

Just like that, a static textbook illustration is instantly transformed into a dynamic 3D CAD mechanism with internal gear teeth rotation."

---

### [Phase 5: Gamification, Roadmap & Telemetry — 1 Minute]

> **[Action: Navigate to `http://localhost:5173/progress`.]**

**"Finally, we addressed student retention and habit formation.**
We took direct inspiration from leading developer platforms like **takeUforward (TUF)** and **TLE Eliminators**.

Here on the **Student Telemetry Dashboard**:
1. **Engineering Tiers:** Students start as an *Apprentice Drafter* and progress through 6 engineering ranks up to *Chief Systems Architect* by collecting Sparks.
2. **Daily Streaks:** The burning flame icon (`🔥`) and daily target keep students coming back every single day.
3. **4-Week Activity Heatmap:** Just like GitHub and LeetCode, students can visually track their learning momentum day by day.
4. **Full 22-Specimen Syllabus Table:** Students see their complete curriculum roadmap, attempt counts, best quiz scores, and direct links to inspect or retake quizzes.

> **[Action: Quickly mention the quiz celebration.]**

When a student passes a technical quiz with 80% or higher, the app triggers celebratory procedural audio, particle confetti bursts, and unlocks credentials like the *Verified Tech* and *Flawless Spec* badges."

---

### [Phase 6: Technical Architecture & Conclusion — 45 Seconds]

**"To conclude with our technical architecture:**
- **Frontend:** React 19, Three.js interactive canvas, `@google/model-viewer` 4.3 for WebXR, Vite 8 build system compiling in 500ms, and Web Audio API.
- **Backend:** FastAPI with Starlette, SQLite with SQLModel ORM, SlowAPI rate limiting, and OpenCV for computer vision homography.
- **AI Infrastructure:** Groq SDK for ultra-fast token streaming, with fallback mechanisms.
- **Quality Assurance:** Full test suite with **23 passed backend pytest tests** and **0 frontend linter warnings**.

PrismEd proves that spatial 3D computing, computer vision, and grounded AI can transform complex engineering education from passive memorization into active, tactile mastery.

Thank you, teachers! We are now open to your questions."

---

## 🛡️ Teacher Defense & Q&A Cheat Sheet
*(Anticipated questions from examiners and how to answer them perfectly)*

### Q1: "Is the 3D model really CAD or just an AI-generated statue?"
> **Answer:** *"Our 22 core specimens are authentic CAD assemblies and clinical scans sourced under open licenses (MIT, CC-BY, NASA Public Domain). Unlike AI-generated statues, our models have independent mechanical sub-assemblies, individual coordinate pins, explode vector offsets, and animation tracks."*

### Q2: "How does the Computer Vision Scanner work without internet?"
> **Answer:** *"The scanner does not rely on heavy cloud neural networks. It runs locally on OpenCV using SIFT (Scale-Invariant Feature Transform) keypoint detection and RANSAC homography matrix estimation. It is completely deterministic, runs in under 400ms, and operates 100% offline."*

### Q3: "What prevents the AI Tutor from hallucinating?"
> **Answer:** *"Standard chatbots hallucinate because they have no specific context. In our architecture, every request to Groq dynamically injects the exact topic metadata, internal part list, component explanation, and governing physical equations from our verified curriculum database (`topics.json`). The system prompt strictly limits the AI to only explain the physical model and its governing laws."*

### Q4: "Where is the student's progress and streak data stored?"
> **Answer:** *"We use an anonymous, privacy-first local session architecture. The frontend assigns an anonymous UUID session key stored in the browser. The FastAPI backend persists their Sparks ledger, streak records, quiz attempts, and unlocked badges in SQLite using SQLModel."*

### Q5: "What was the inspiration behind the redesign?"
> **Answer:** *"We studied high-retention coding platforms like takeUforward (TUF) and TLE Eliminators. We realized engineering students need structured roadmaps (Core Curriculum Sheets), clear status checkmarks (`✓`, `●`, `○`), and habit-forming gamification (Sparks, Streaks, and Heatmaps) to stay motivated throughout their academic term."*

