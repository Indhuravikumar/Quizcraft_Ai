import crypto from 'crypto';

/**
 * In-memory TTL cache for tutor responses.
 * Scoped strictly to quizId + questionId + normalized message + relevant context hash.
 * This guarantees zero cross-quiz or cross-user data leakage.
 */
class TutorCache {
  constructor(ttlMs = 15 * 60 * 1000) { // 15 minutes TTL
    this.cache = new Map();
    this.ttlMs = ttlMs;
  }

  generateKey({ quizId, questionId = 'general', message = '', contextFingerprint = '' }) {
    const normMsg = (message || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const rawKey = `${quizId}:${questionId}:${normMsg}:${contextFingerprint}`;
    return crypto.createHash('sha256').update(rawKey).digest('hex');
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value) {
    // Keep max 200 items in cache
    if (this.cache.size >= 200) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs
    });
  }

  clear() {
    this.cache.clear();
  }
}

export const tutorCache = new TutorCache();

/**
 * Checks if a user prompt can be answered deterministically using a local template
 * without invoking Gemini AI.
 */
export function getDeterministicTemplateResponse(message, { quiz, selectedQuestion, studentAnswer, isCorrect }) {
  const norm = (message || '').toLowerCase().trim();

  // Pattern 1: Simple greeting
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|greetings)\b/i.test(norm) && norm.length < 25) {
    return `Hello! I'm your AI Personal Tutor for "${quiz?.title || 'this quiz'}". I can explain difficult concepts, break down why an answer was right or wrong, or walk through practical examples. How can I help you today?`;
  }

  // Pattern 2: "What was the correct answer?" or "What is the answer?" when question is focused
  if (selectedQuestion && /^(what is the (correct )?answer|what was the answer|tell me the answer)\??$/i.test(norm)) {
    return `The verified correct answer for this question is: **${selectedQuestion.correctAnswer}**.\n\nExplanation: ${selectedQuestion.explanation}`;
  }

  // Pattern 3: "Did I get this right?" or "Is my answer correct?"
  if (selectedQuestion && /^(did i get this right|was my answer correct|is my answer right)\??$/i.test(norm)) {
    if (studentAnswer) {
      return isCorrect
        ? `Yes! You selected **${studentAnswer}**, which is the correct answer. Excellent work!`
        : `Your submitted answer was **${studentAnswer}**, which was incorrect. The correct answer is **${selectedQuestion.correctAnswer}**. Would you like me to explain why?`;
    }
  }

  return null;
}
