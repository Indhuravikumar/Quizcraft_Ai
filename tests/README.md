# QuizCraft AI — Automated Test Suite

This directory centralizes all unit, algorithm, regression, and integration tests for QuizCraft AI.

## Directory Structure

```text
tests/
├── unit/                       # Deterministic unit & algorithmic regression tests
│   ├── test-init-order.js      # Variable initialization order & TDZ prevention
│   ├── test-failover.js        # Sequential model failover & quota classification
│   ├── test-friendly-errors.js # Centralized user-friendly error normalization
│   ├── test-spaced-repetition.js # SM-2 interval arithmetic & ease factor calculations
│   ├── test-learning-map.js    # Topic stats & non-prerequisite edge semantics
│   ├── test-ratelimits.js      # In-memory IP and concurrency rate limits
│   └── test-ai-manager.js      # AI model manager prioritization & mock behavior
├── integration/                # Database-backed regression tests (deterministic / mocked AI)
│   ├── test-study-plan-unit.js # Study planner budget enforcement & goal coverage
│   ├── test-data-integrity.js  # Analytics arithmetic, deduplication & tutor cache
│   ├── test-answer-timing.js   # Server-side timer & score calculations
│   ├── test-mandatory-grounding.js # Mandatory source grounding enforcement
│   ├── test-quiz-titles.js     # Title derivation service regression tests
│   ├── test-mock.js            # Mock test generator workflows
│   └── test-tutor.js           # Deterministic AI Personal Tutor test suite
└── README.md                   # This documentation
```

## Running Tests

From the backend directory:

```bash
cd server

# Run all unit tests
npm test

# Or run unit tests specifically
npm run test:unit

# Run deterministic integration tests
npm run test:integration
```

Or run individual tests from the project root using Node test runner:

```bash
# Unit tests
node --test tests/unit/test-init-order.js
node --test tests/unit/test-failover.js
node --test tests/unit/test-friendly-errors.js
node --test tests/unit/test-spaced-repetition.js
node --test tests/unit/test-learning-map.js

# Integration tests (Local DB & in-memory mocks)
node --test tests/integration/test-study-plan-unit.js
node --test tests/integration/test-data-integrity.js
```

### Integration Test Characteristics & Safety Notes

| Test File | Type | DB Requirement | HTTP Server Required | Safe Offline / Zero Live API |
| :--- | :--- | :--- | :--- | :--- |
| `tests/integration/test-study-plan-unit.js` | Integration / Schema | MongoDB | No | Yes (Mocked in-memory AI) |
| `tests/integration/test-data-integrity.js` | Integration / Analytics | MongoDB | No | Yes (Deterministic algorithms & TTL cache) |
| `tests/integration/test-tutor.js` | Integration / Tutor | MongoDB | No | Yes (Local fallback templates) |
| `tests/integration/test-quiz-titles.js` | Integration / DB Wipe | MongoDB (`dropDatabase`) | No | Yes (Mocked assertions) |
| `tests/integration/test-answer-timing.js` | Integration / DB Wipe | MongoDB (`dropDatabase`) | No | Yes (Mocked questions) |
| `tests/integration/test-mock.js` | Integration / DB Wipe | MongoDB (`dropDatabase`) | No | Yes (Direct DB insert) |
| `tests/integration/test-mandatory-grounding.js`| E2E Endpoint Test | MongoDB | **Yes (Express on :5000)** | Yes (Mocked `aiManager`, hits local HTTP endpoint) |

> **Note on `test-mandatory-grounding.js`:** This test mocks `aiManager.generateWithRetry` in-process and tests the `/api/quizzes/generate` route. Because it issues `fetch('http://localhost:5000/...')`, the backend Express server must be running concurrently before execution. It consumes **0 live Gemini API tokens** because all AI outputs are mocked locally.

## Zero Live API Calls Policy

All test suites in `tests/unit/` and `tests/integration/` are designed with **zero live AI/API calls**. External Gemini API calls are strictly mocked in-memory to prevent consuming Gemini quotas, avoiding non-deterministic external latency, and ensuring tests can run offline.

