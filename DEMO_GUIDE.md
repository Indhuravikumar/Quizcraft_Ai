# QuizCraft AI - College Demo Guide

This guide will walk you through demonstrating the core capabilities of the QuizCraft AI platform during a presentation or review.

## 1. Environment Preparation
1. Ensure your `.env` files are configured in both the `/client` and `/server` directories with your MongoDB URI and Gemini API Key.
2. Start the backend: `npm run dev` in the `/server` directory.
3. Start the frontend: `npm run build` followed by `npm run preview`, or simply use `npm run dev` in the `/client` directory.
4. Verify the database is empty (or has minimal clean data) to demonstrate fresh analytics.

## 2. Generating a Quiz (Text & PDF)
**Goal:** Show the AI processing unstructured data into structured assessments.
1. Open the application at `http://localhost:5173`.
2. Click **Create a quiz**.
3. **From Text:** Paste a sample passage about a well-known topic.
   *Sample Passage:* `"The mitochondria is the powerhouse of the cell. It is responsible for generating most of the chemical energy needed to power the cell's biochemical reactions."`
4. Select difficulty (e.g., Easy) and count (5).
5. Click **Generate Quiz**. Note the brief loading state while Gemini processes the prompt.
6. **From PDF:** (Optional) Upload a short `.pdf` file (under 5MB). The application uses `pdf-parse` natively to extract the text and generate a quiz in exactly the same manner.

## 3. Answering and Submitting
**Goal:** Demonstrate the study flow and answer protection.
1. Once the quiz loads, point out that the correct answers and explanations are entirely hidden from the frontend to prevent cheating.
2. Navigate through the questions. Leave one question intentionally blank to show that the system gracefully handles skipped answers.
3. Select an intentionally incorrect answer for another question.
4. Let the timer run for a few seconds, then click **Submit**.

## 4. Reviewing Explanations & Scores
**Goal:** Show instant grading and AI-generated context.
1. After submission, the user is redirected to the Results view.
2. Show the overall score, points awarded, and percentage.
3. Expand a question you answered incorrectly. The dashboard will now reveal the **correct answer** alongside an **AI-generated explanation** detailing *why* it is correct.

## 5. Dashboard Analytics & Progress
**Goal:** Showcase Phase 3 & 4 data aggregation.
1. Return to the **Dashboard**.
2. **Performance Trend:** Show the native CSS bar chart that reflects the recent score.
3. **All Topics:** Point out how the AI successfully categorized the questions (e.g., "Biology", "Cell Structure") and calculated accuracy per category.
4. **Weak Topics & Focus Areas:** Show the red alert box identifying topics where you scored below 60%.

## 6. Practicing Mistakes
**Goal:** Demonstrate the personalized learning loop.
1. In the **Focus Areas** section, click **Practice Mistakes** or click **Practice this topic** next to a weak topic.
2. The server will dynamically pull your previously failed questions and bundle them into a special "Mistake Practice" quiz.
3. Submit the practice quiz.
4. Return to the dashboard and point out that your **formal average score** and **total completed quizzes** did NOT change. (Practice attempts are securely excluded from formal metrics).

## 7. Handling API Errors & Demo Mode
**Goal:** Prove system resilience and guaranteed demo success.
1. If the Gemini API is experiencing high demand (HTTP 503), the backend will automatically retry the request using exponential backoff, or switch to a fallback model (`gemini-3.7-flash`).
2. To simulate a hard error, temporarily invalidate your API key in the `.env` file and attempt to generate a quiz.
3. The UI will gracefully display a friendly error message ("AI quiz generation is temporarily unavailable...").
4. **Demo Mode:** Click the "Demo Mode" button on the quiz creation screen. It completely bypasses the AI request, instantly generating a fully functional, pre-written biology sample quiz so your presentation can always continue smoothly.
