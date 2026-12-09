/**
 * Deterministic Spaced Repetition Scheduling Engine (SM-2 Inspired)
 *
 * Configurable intervals: 1 -> 3 -> 7 -> 14 -> 30 days
 *
 * Rules:
 * 1. Deterministic calculation: Zero Gemini API calls for scheduling or date math.
 * 2. Outcomes:
 *    - 'again': Concept recall failed / struggled. Interval resets to 1 day, repetitions reset to 0, ease factor reduced.
 *    - 'hard': Successful recall with significant effort. Interval set to max(1, Math.round(currentInterval * 1.2)), ease factor reduced by 0.15.
 *    - 'good': Successful standard recall. Progresses through standard stages (1 -> 3 -> 7 -> 14 -> ...), ease factor preserved.
 *    - 'easy': Effortless recall. Progresses with ease multiplier bonus, ease factor increased by 0.15.
 * 3. Evidence-based evaluation:
 *    - Quiz accuracy < 60% or repeated errors prioritize immediate 1-day review.
 *    - Insufficient data (< 3 questions) treated as uncertainty, requiring early review.
 */

export const INTERVAL_STAGES = [1, 3, 7, 14, 30, 60];

/**
 * Calculates next interval and ease factor given current state and recall outcome
 * @param {Object} current
 * @param {number} current.intervalDays
 * @param {number} current.easeFactor
 * @param {number} current.repetitions
 * @param {'again'|'hard'|'good'|'easy'} outcome
 * @returns {{ newInterval: number, newEaseFactor: number, newRepetitions: number, newStatus: string }}
 */
export function calculateNextInterval(current, outcome) {
  let interval = current.intervalDays || 1;
  let ease = current.easeFactor || 2.5;
  let reps = current.repetitions || 0;

  switch (outcome) {
    case 'again':
      // Reset progression
      interval = 1;
      reps = 0;
      ease = Math.max(1.3, ease - 0.2);
      break;

    case 'hard':
      // Slight increase or retain 1 day if first rep
      if (reps === 0) {
        interval = 1;
      } else {
        interval = Math.max(1, Math.round(interval * 1.2));
      }
      ease = Math.max(1.3, ease - 0.15);
      reps += 1;
      break;

    case 'good':
      if (reps === 0) {
        interval = 1;
      } else if (reps === 1) {
        interval = 3;
      } else if (reps === 2) {
        interval = 7;
      } else if (reps === 3) {
        interval = 14;
      } else {
        interval = Math.round(interval * ease);
      }
      reps += 1;
      break;

    case 'easy':
      if (reps === 0) {
        interval = 3;
      } else if (reps === 1) {
        interval = 7;
      } else {
        interval = Math.round(interval * ease * 1.3);
      }
      ease = Math.min(3.0, ease + 0.15);
      reps += 1;
      break;

    default:
      interval = 1;
  }

  // Determine status
  let newStatus = 'learning';
  if (interval >= 14 || reps >= 4) {
    newStatus = 'mastered';
  } else if (interval > 1 || reps > 0) {
    newStatus = 'reviewing';
  }

  return {
    newInterval: Math.max(1, interval),
    newEaseFactor: Math.round(ease * 100) / 100,
    newRepetitions: reps,
    newStatus
  };
}

/**
 * Computes pedagogical explanation for why a review is due
 * @param {Object} item
 * @param {number} daysOverdue
 * @returns {string}
 */
export function deriveDueReason(item, daysOverdue = 0) {
  if (daysOverdue > 2) {
    return `Overdue by ${daysOverdue} days. Spaced repetition review is needed to counter memory decay.`;
  }
  if (item.repeatedErrorsCount > 1) {
    return `Reinforcement needed: You have missed ${item.repeatedErrorsCount} questions on this topic across quizzes.`;
  }
  if (!item.hasSufficientEvidence) {
    return `Initial reinforcement: Early stage topic with limited quiz evidence (${item.quizTotalQuestions || 0} questions evaluated).`;
  }
  if (item.quizAccuracy < 60) {
    return `Accuracy is at ${item.quizAccuracy}%. Frequent reinforcement scheduled until recall stabilizes.`;
  }
  if (item.repetitions === 0) {
    return `First scheduled spaced repetition review following quiz practice.`;
  }
  return `Scheduled stage ${item.repetitions + 1} spaced recall to transfer into long-term memory (interval: ${item.intervalDays}d).`;
}

/**
 * Add days to a Date object deterministically without mutation
 * @param {Date} date
 * @param {number} days
 * @returns {Date}
 */
export function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
