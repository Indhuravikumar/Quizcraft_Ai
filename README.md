# QuizCraft AI — AI-Based Quiz Generation and Personalized Learning System

QuizCraft AI is a full-stack educational web application that transforms course study notes and PDF documents into high-quality, source-grounded multiple-choice quizzes. Beyond basic quiz generation, it functions as a personalized learning assistant that tracks historical attempt accuracy, identifies knowledge gaps, schedules spaced-repetition reviews, and builds structured weekly study plans.

---

## Key Features

1. **AI-Powered Quiz Generation from Text or PDF**  
   Generate balanced multiple-choice quizzes by pasting notes or uploading PDF documents (up to 5MB). The system automatically maps main topics and distributes questions across sections.

2. **Difficulty Selection and Adaptive Assessments**  
   Choose between fixed difficulty tiers (*Easy*, *Medium*, *Hard*) or run in **Adaptive Mode**. In adaptive mode, the backend generates a 12-question mixed-difficulty pool, adjusting question difficulty on the fly based on consecutive correct or incorrect answers.

3. **Source Grounding and Evidence Review**  
   Every question includes an exact 1–3 sentence quotation (`sourceSnippet`) verified against the provided source text. The **Review Studio** allows learners to inspect and audit these citations before attempting the quiz.

4. **Secure Server-Side Answer Grading**  
   Correct answers and explanations are stripped from client payloads before quiz playback. All scoring, percentage calculations, and streak evaluations execute strictly on the backend, preventing client-side answer inspection.

5. **Explainable Knowledge Map**  
   An interactive visualizer groups studied concepts, highlights topic co-occurrence across multi-topic assessments, and displays evidence-backed mastery ratings without fabricated prerequisites.

6. **Personalized Analytics and Mastery Tracking**  
   The learning dashboard tracks average accuracy, total quizzes completed, study streaks, and seven-day activity trends. Topics are classified as *Strong* (≥80%), *Developing* (60–79%), *Needs Practice* (<60%), or *Not Enough Data* (<3 questions answered).

7. **Targeted Mistake Practice**  
   Review incorrect answers from completed assessments and immediately generate targeted practice sessions focused on correcting recent errors.

8. **AI Personal Tutor and Mistake Diagnosis**  
   Interactive post-quiz tutoring features contextual guidance, common misconception explanations, and local deterministic answers for standard inquiries (e.g., greetings and direct answer requests) to preserve API quota.

9. **Personalized Study Planner**  
   Create structured weekly study plans with designated study days and strict daily study time budgets (30–120 minutes/day). The scheduler allocates review sessions and practice tasks directly linked to verified weak topics.

10. **Spaced-Repetition Smart Revision**  
    Implements a deterministic spaced-repetition algorithm (inspired by SuperMemo SM-2) that schedules progressive review intervals (1, 3, 7, 14, 30 days) based on recall performance (*Again*, *Hard*, *Good*, *Easy*).

11. **Idempotent Demo Data Seeding**  
    Quickly populate the dashboard, knowledge map, and history with realistic sample data for predictable offline demonstrations using a single CLI command.

12. **Resilient AI Model Management and Failover**  
    Centralized model orchestration manages API limits through in-memory IP rate limiting, concurrency caps, exponential jitter backoff, and sequential model failover across configured Gemini models.

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 19, React Router v7, Vite 8, Tailwind CSS 3, Lucide React | Single-page application, responsive layouts, interactive study views |
| **Backend** | Node.js 20+, Express 5, Multer, PDF-Parse | RESTful API, multipart PDF parsing, scoring engine, background analytics |
| **Database** | MongoDB, Mongoose 9 | Persistent storage for quizzes, completed attempts, study plans, and revision items |
| **AI Integration** | Google Gen AI SDK (`@google/generative-ai`), Gemini Flash models | Quiz generation, question regeneration, and personal tutor dialogue |
| **Validation** | Zod 4 | Strict request payload and query parameter schema validation |

---

## Prerequisites

Before setting up QuizCraft AI, ensure your system has the following installed:

1. **Node.js**: Version `v20.0.0` or higher (Node `v22` or `v24` recommended).
2. **npm**: Version `9.0.0` or higher (bundled with Node.js).
3. **MongoDB**: Local MongoDB instance running on port `27017` or a MongoDB Atlas connection URI.
4. **Google Gemini API Key**: An active API key obtained from [Google AI Studio](https://aistudio.google.com/).

### Checking Installed Versions
Run these commands in your terminal:
```bash
node -v
npm -v
```

---

## Installation and Setup

Follow these steps to configure and run QuizCraft AI locally.

### 1. Clone or Download the Repository
```bash
git clone https://github.com/your-username/QuizCraft-AI.git
cd "QuizCraft AI"
```

### 2. Install Backend Dependencies
```bash
cd server
npm install
```

### 3. Install Frontend Dependencies
```bash
cd ../client
npm install
```

### 4. Configure Environment Variables
Create the required environment files in both the `server` and `client` directories as described in the [Environment Variables](#environment-variables) section below.

### 5. Start MongoDB
Ensure your local MongoDB daemon is running:
```bash
# Windows (if running as a service):
net start MongoDB

# Or start manually:
mongod --dbpath <path-to-data-directory>
```

### 6. Start the Backend Server
From the `server` directory:
```bash
npm run dev
```
The server will start on `http://localhost:5000` (or your configured `PORT`).

### 7. Start the Frontend Development Server
In a separate terminal, from the `client` directory:
```bash
npm run dev
```
Vite will start the client on `http://localhost:5173`.

### 8. Open the Application
Navigate to `http://localhost:5173` in your web browser.

---

## Environment Variables

> **Security Note:** Sensitive credentials (such as `LLM_API_KEY`) belong strictly in `server/.env`. Never place secret keys in frontend files or commit `.env` files to source control.

### Backend (`server/.env`)
Create `server/.env` based on `server/.env.example`:

| Variable Name | Purpose | Example / Default | Required |
|---|---|---|---|
| `PORT` | Port number for Express server | `5000` | No (defaults to 5000) |
| `CLIENT_URL` | Allowed frontend origin for CORS | `http://localhost:5173` | Yes |
| `MONGODB_URI` | MongoDB connection URI | `mongodb://127.0.0.1:27017/quizcraft` | Yes |
| `LLM_API_KEY` | Google Gemini API key | `AIzaSy...` | Yes (for AI features) |
| `GEMINI_MODELS` | Comma-separated model failover list in priority order | `gemini-2.5-flash,gemini-2.0-flash` | Yes |
| `AI_MAX_CONCURRENT` | Maximum global concurrent AI generation requests | `5` | No (defaults to 5) |
| `AI_MODEL_COOLDOWN_MS` | Cooldown period before retrying a model that hit rate limits | `600000` (10 minutes) | No |

### Frontend (`client/.env`)
Create `client/.env`:

| Variable Name | Purpose | Example / Default | Required |
|---|---|---|---|
| `VITE_API_URL` | Base API URL pointing to the Express backend | `http://localhost:5000/api` | Yes |

---

## Demo Data

QuizCraft AI includes a dedicated seeding utility to populate the database with realistic sample quizzes and historical attempts for offline demonstrations.

### Seed Demo Data
From the `server` directory:
```bash
node seed-demo.js
```
*Behavior:* This operation is **idempotent**. Running it multiple times cleans prior demo records before recreating them, avoiding duplicate records.

### Remove Demo Data
To remove demo records without touching your genuine user quizzes:
```bash
node seed-demo.js --clean
```

---

## Running Tests Safely

Tests are separated into **deterministic local suites** (which mock AI requests and consume zero quota) and **live integration tests** (which call Google Gemini APIs).

### 1. Deterministic Unit & Mock Tests (Zero API Quota Used)
All test files are centralized in the `tests/` directory (`tests/unit/` and `tests/integration/`). These tests execute offline using local fixtures, mocked models, or simulated responses:
```bash
cd server

# Run all unit tests via npm script
npm test

# Or run specific unit tests:
node --test ../tests/unit/test-init-order.js
node --test ../tests/unit/test-failover.js
node --test ../tests/unit/test-friendly-errors.js
node --test ../tests/unit/test-spaced-repetition.js
node --test ../tests/unit/test-learning-map.js

# Run integration regression suites:
npm run test:integration
```

---

## How the Application Works

```mermaid
flowchart TD
    A[Student Submits Notes or PDF] --> B[Express Validates Input & Size]
    B --> C[Topic Coverage Service Analyzes Sections]
    C --> D[AI Model Manager Generates Structured Quiz]
    D --> E[Quality Service Validates 4 Options & Source Quotes]
    E --> F[Full Quiz Saved to MongoDB]
    F --> G[Client Fetches Quiz with Answers Stripped]
    G --> H[Student Answers Questions]
    H --> I[Backend Scores Answers & Calculates Mastery]
    I --> J[Attempt Persisted & Spaced Repetition Updated]
```

1. **Input Submission:** The learner pastes notes (minimum 50 characters) or uploads a PDF in the Quiz Studio.
2. **Schema & Coverage Analysis:** The backend validates parameters using Zod, extracts key topics, and creates a question distribution plan across identified sections.
3. **AI Generation & Deduplication:** The model manager queries Gemini using structured prompts. The response is validated for four unique options, an unambiguous correct answer, an explanation, and an exact source citation.
4. **Answer Secrecy:** The quiz is stored in MongoDB. When the client loads the quiz for playback, the backend strips out all `correctAnswer` and `explanation` fields.
5. **Server-Side Grading:** The student submits answers to `/api/quizzes/:id/submit`. The server computes the score against stored records and returns verified results.
6. **Analytics & Spaced Repetition:** The completed attempt updates overall mastery statistics, surfaces mistake practice recommendations, and registers topics in the spaced-repetition revision queue.

---

## Project Structure

```text
QuizCraft AI/
├── client/                      # Frontend Application (React 19 + Vite)
│   ├── src/
│   │   ├── components/          # Shared components (Sidebar, AIErrorMessage, etc.)
│   │   ├── pages/               # Application views
│   │   │   ├── Dashboard.jsx    # Analytics overview, streaks, and activity calendar
│   │   │   ├── CreateQuiz.jsx   # Quiz generation studio (text / PDF input)
│   │   │   ├── QuizReady.jsx    # Source grounding evidence review screen
│   │   │   ├── QuizPlayer.jsx   # Interactive test-taking player (standard & adaptive)
│   │   │   ├── QuizResult.jsx   # Score report, answer breakdown, and tutor access
│   │   │   ├── KnowledgeGraph.jsx # Explainable topic curriculum map
│   │   │   ├── StudyPlanner.jsx # Weekly study planner with daily time budgets
│   │   │   └── SmartRevision.jsx # Spaced-repetition revision schedule
│   │   ├── App.jsx              # Client-side router configuration
│   │   └── index.css            # Design tokens and light/dark theme variables
│   ├── package.json
│   └── vite.config.js
│
├── server/                      # Backend Application (Node.js + Express)
│   ├── models/                  # Mongoose data schemas
│   │   ├── Quiz.js              # Quizzes, questions, and topic coverage
│   │   ├── QuizAttempt.js       # Completed user attempts and answers
│   │   ├── StudyPlan.js         # Study goals, tasks, and daily time budgets
│   │   └── RevisionItem.js      # Spaced-repetition intervals and recall history
│   ├── services/                # Modular domain services
│   │   ├── aiModelManager.js    # Gemini API orchestration, failover, and cooldowns
│   │   ├── aiErrorHandler.js    # Error normalization and user-friendly messaging
│   │   ├── topicCoverageService.js # Section mapping and question allocation
│   │   ├── questionQualityService.js # Source quote grounding validation
│   │   ├── analyticsService.js  # Score trends, accuracy, and weak-topic detection
│   │   └── spacedRepetitionService.js # SM-2 interval calculations and date math
│   ├── app.js                   # Express application setup and route definitions
│   ├── server.js                # Server entry point and database connection
│   ├── seed-demo.js             # Idempotent demo dataset seeder
│   └── package.json
│
└── README.md                    # Project documentation
```

---

## Demo Walkthrough

1. **Dashboard:** Review overall accuracy, test history, recent streaks, and recommended study tasks.
2. **Create Quiz:** Navigate to **Create Quiz**, select an initial difficulty (or toggle Adaptive Mode), paste study text or upload a PDF, and click **Generate Quiz**.
3. **Review Studio:** Inspect the source grounding citations to verify that every generated question is backed by source excerpts.
4. **Take Quiz:** Answer questions in the player. In adaptive mode, notice difficulty indicators adjust based on your performance.
5. **Results & Tutoring:** Review your score, read detailed explanations, practice missed questions, or launch the AI Tutor to diagnose mistakes.
6. **Knowledge Map & Study Planner:** Visit the **Knowledge Map** to inspect topic relationships and open the **Study Planner** to generate a balanced weekly study schedule.

---

## Known Limitations

- **Single-User Scope:** The application currently operates with a single shared workspace and does not include multi-user account registration (JWT/OAuth).
- **In-Memory Rate Limiting:** Model cooldowns and client IP request limits are tracked in server memory. For multi-instance horizontal scaling, these should be moved to a shared Redis store.
- **Client Transient State:** Navigating directly to `/ready/:quizId` requires active route state from generation; refreshing that view redirects back to the studio if state is lost.

---

## Troubleshooting

| Issue | Common Cause | Solution |
|---|---|---|
| **MongoDB connection failed** | MongoDB daemon is not running or URI is incorrect | Ensure MongoDB is running locally (`net start MongoDB` or `mongod`) and verify `MONGODB_URI` in `server/.env`. |
| **Port conflict (5000 or 5173)** | Another process is using the configured port | Change `PORT` in `server/.env` or run `npm run dev -- --port 5174` in `client`. |
| **`429 QUOTA_EXHAUSTED`** | Gemini API rate limit or project quota reached | Check Google AI Studio usage limits. Confirm that configured models in `GEMINI_MODELS` are enabled for your API key. |
| **`404 INVALID_MODEL`** | Configured model name does not exist | Verify model tags in `GEMINI_MODELS` (e.g., use supported models like `gemini-2.5-flash` or `gemini-2.0-flash`). |
| **PDF upload fails** | File exceeds 5MB or is not a valid PDF | Ensure the file is an uncorrupted PDF under 5MB. Multer enforces strict MIME-type checking. |
| **CORS errors in browser** | Frontend origin mismatch | Ensure `CLIENT_URL` in `server/.env` matches your Vite development URL (`http://localhost:5173`). |

> **Understanding Quota Errors:** Google AI Studio free tier enforces both Requests-Per-Minute (RPM) and Requests-Per-Day (RPD). A quota error can occur even if daily requests remain if per-minute limits are exceeded. The backend automatically applies cooldowns and sequential fallbacks to protect your quota.

---

## Future Improvements

- [ ] **Multi-User Authentication:** Add user registration, password hashing, and JWT/OAuth sessions for private student accounts.
- [ ] **Redis-Backed Rate Limiting:** Migrate in-memory rate limiting and model cooldown trackers to Redis for distributed deployments.
- [ ] **Background Processing:** Support asynchronous job queues (e.g., BullMQ) for processing large textbook uploads.
- [ ] **Export Capabilities:** Export quizzes and summaries to Anki decks, PDF study sheets, and standard QTI formats.
