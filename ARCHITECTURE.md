# QuizCraft AI - Technical Architecture

## System Overview
QuizCraft AI is a monolithic MERN (MongoDB, Express, React, Node.js) application designed for automated educational assessment and personalized learning. It leverages the Google Gemini AI for Natural Language Processing to extract conceptual questions from raw study material.

### Request Flow
1. **Frontend (React)**: Users upload a PDF or paste text into the `/create` view.
2. **Backend (Express)**:
   - Receives the request. If a PDF is uploaded, it is buffered via `multer` and parsed in-memory using `pdf-parse`.
   - The server validates the input and forwards a structured prompt to the Gemini API (`gemini-3.8-flash`).
3. **AI Generation (Gemini)**: The AI responds with a JSON array of questions, options, explanations, contextual hints, and source text snippets.
4. **Database (MongoDB)**: The validated JSON array is saved as a new document in the `quizzes` collection.
5. **Client Response**: The server returns the newly generated `quizId` to the client.

## Data Models

### 1. Quiz (`models/Quiz.js`)
Represents the study material and the correct answers.
- `title` (String): Quiz title (e.g., 'AI Generated Quiz', 'Mistake Practice').
- `difficulty` (String): Expected difficulty level.
- `questions` (Array):
  - `question`, `options`, `correctAnswer`, `explanation`, `topic`, `hint`, `sourceSnippet`.

### 2. QuizAttempt (`models/QuizAttempt.js`)
Serves as the single source of truth for student progress, history, and analytics.
- `quizId` (ObjectId): Reference to the parent Quiz.
- `answers` (Array): The student's submitted responses. Contains `questionId`, `selectedOption`, and `isCorrect`.
- `score` & `percentage` (Number): The server-calculated score.
- `timeTaken` (Number): Session duration in seconds.
- `points` (Number): Total points earned (including 100% / 80% bonuses).
- `isPractice` (Boolean): Flag indicating if this was a mistake practice session. (Used to exclude these attempts from formal score averages).

## Core Mechanisms

### Secure Quiz Retrieval & Answer Protection
When the frontend requests a quiz via `GET /api/quizzes/:id`, the server explicitly strips the `correctAnswer`, `explanation`, and `sourceSnippet` fields from the JSON payload. This ensures students cannot inspect the network tab or DOM to cheat.

### Server-Side Scoring & Duplicate Prevention
Upon submission (`POST /api/quizzes/:id/submit`):
1. The server securely re-fetches the original `Quiz` document.
2. The server compares the user's `selectedOption` against the protected `correctAnswer`.
3. An anti-cheat mechanism checks for an identical submission (`timeTaken`, `quizId`) within the last 5 minutes. If found, it rejects the request with a `409 Conflict`.
4. Empty or omitted answers are automatically marked as `'Skipped'` to safely satisfy Mongoose schemas without crashing.

### Personalized Learning & Analytics
The `GET /api/analytics` endpoint acts as an aggregation engine:
- **Weak Topics**: Scans all `QuizAttempt` answers, groups them by topic, and filters for accuracy below 60%.
- **Adaptive Difficulty**: Calculates `recommendedDifficulty` based on recent formal performance (e.g. suggesting "Hard" if the latest averages are above 85%).
- **Mistake Practice**: `POST /api/quizzes/mistakes-practice` pulls previously failed questions and dynamically packages them into a new `Quiz` document flagged as `isPractice: true`.
- **Score Trends & Streaks**: Computes consecutive daily streaks based on database timestamps, strictly ignoring `isPractice` records to preserve the integrity of formal score trends.

## Test Coverage
Deterministic regression tests in `tests/` (`tests/unit/` and `tests/integration/`) cover:
- Variable initialization order and defensive request allocation.
- Sequential AI model failover and quota classification without live calls.
- Study planner budget enforcement and topic attribution.
- Valid Submissions and Empty String validations.
- Duplicate Submission Rejection (409 Conflict).
- Answer Protection (Correct answers omitted from GET requests).
- Zod schema strict typing.
