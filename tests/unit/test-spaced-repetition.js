import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  calculateNextInterval, 
  deriveDueReason, 
  addDays 
} from '../../server/services/spacedRepetitionService.js';

describe('Spaced Repetition Algorithm & Scheduling Unit Tests (Deterministic)', () => {
  it('1. Initial failed recall ("again") resets interval to 1 day and repetitions to 0', () => {
    const current = {
      intervalDays: 7,
      easeFactor: 2.5,
      repetitions: 2
    };

    const result = calculateNextInterval(current, 'again');
    assert.strictEqual(result.newInterval, 1);
    assert.strictEqual(result.newRepetitions, 0);
    assert.strictEqual(result.newStatus, 'learning');
    assert.ok(result.newEaseFactor < 2.5); // Ease reduced
  });

  it('2. Standard successful recall ("good") progresses through deterministic stages (1 -> 3 -> 7 -> 14)', () => {
    // Stage 0 -> 1
    const step0 = calculateNextInterval({ intervalDays: 1, easeFactor: 2.5, repetitions: 0 }, 'good');
    assert.strictEqual(step0.newInterval, 1);
    assert.strictEqual(step0.newRepetitions, 1);

    // Stage 1 -> 3
    const step1 = calculateNextInterval({ intervalDays: 1, easeFactor: 2.5, repetitions: 1 }, 'good');
    assert.strictEqual(step1.newInterval, 3);
    assert.strictEqual(step1.newRepetitions, 2);
    assert.strictEqual(step1.newStatus, 'reviewing');

    // Stage 2 -> 7
    const step2 = calculateNextInterval({ intervalDays: 3, easeFactor: 2.5, repetitions: 2 }, 'good');
    assert.strictEqual(step2.newInterval, 7);
    assert.strictEqual(step2.newRepetitions, 3);

    // Stage 3 -> 14
    const step3 = calculateNextInterval({ intervalDays: 7, easeFactor: 2.5, repetitions: 3 }, 'good');
    assert.strictEqual(step3.newInterval, 14);
    assert.strictEqual(step3.newRepetitions, 4);
    assert.strictEqual(step3.newStatus, 'mastered');
  });

  it('3. Easy recall ("easy") grants interval bonus and increases ease factor', () => {
    const current = {
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 0
    };

    const result = calculateNextInterval(current, 'easy');
    assert.strictEqual(result.newInterval, 3);
    assert.strictEqual(result.newRepetitions, 1);
    assert.ok(result.newEaseFactor > 2.5);
  });

  it('4. Hard recall ("hard") increases interval conservatively and reduces ease factor', () => {
    const current = {
      intervalDays: 7,
      easeFactor: 2.5,
      repetitions: 2
    };

    const result = calculateNextInterval(current, 'hard');
    assert.ok(result.newInterval >= 7);
    assert.ok(result.newInterval < 14); // Conservative compared to good (which would be 14)
    assert.ok(result.newEaseFactor < 2.5);
  });

  it('5. deriveDueReason highlights repeated errors, overdue status, and lack of evidence', () => {
    // Overdue
    const reasonOverdue = deriveDueReason({ intervalDays: 3, repetitions: 1 }, 4);
    assert.ok(reasonOverdue.includes('Overdue by 4 days'));

    // Repeated errors
    const reasonErrors = deriveDueReason({ repeatedErrorsCount: 3, quizAccuracy: 40, hasSufficientEvidence: true }, 0);
    assert.ok(reasonErrors.includes('missed 3 questions'));

    // Insufficient evidence
    const reasonInsufficient = deriveDueReason({ repeatedErrorsCount: 0, hasSufficientEvidence: false, quizTotalQuestions: 1 }, 0);
    assert.ok(reasonInsufficient.includes('limited quiz evidence'));
  });

  it('6. addDays performs deterministic date mathematics without mutating source date', () => {
    const base = new Date('2026-10-15T12:00:00Z');
    const future = addDays(base, 7);
    assert.strictEqual(future.toISOString().split('T')[0], '2026-10-22');
    assert.strictEqual(base.toISOString().split('T')[0], '2026-10-15');
  });
});
