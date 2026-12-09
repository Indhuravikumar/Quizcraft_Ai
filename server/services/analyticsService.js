/**
 * Canonical Topic and Analytics Standardization Service
 * Provides single source of truth calculations for:
 * - Topic normalization (case, whitespace, symbols)
 * - Topic mastery (answered, correct, incorrect, accuracy, attemptsCount, evidence status)
 * - Co-occurrence graphs
 * - Activity aggregation by UTC/local calendar day
 */

/**
 * Normalizes topic names consistently across all features.
 * Trims extra whitespace and formats Title Case per word.
 * "java oop", "Java OOP ", "JAVA   OOP" -> "Java OOP"
 */
export function normalizeTopicName(topic) {
  if (!topic || typeof topic !== 'string') return 'General';
  const clean = topic.trim().replace(/\s+/g, ' ');
  if (!clean) return 'General';

  // Preserve recognized acronyms like OOP, SQL, API, CSS, HTML, PHP, JVM
  const acronyms = new Set(['OOP', 'SQL', 'API', 'CSS', 'HTML', 'PHP', 'JVM', 'REST', 'JSON', 'XML', 'DOM', 'SDK']);

  return clean
    .split(' ')
    .map(word => {
      const upper = word.toUpperCase();
      if (acronyms.has(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Minimum evidence threshold required to assess reliable mastery.
 */
export const MIN_EVIDENCE_THRESHOLD = 3;

/**
 * Computes authoritative topic mastery statistics from submitted quiz attempts.
 * @param {Array} attempts - List of populated QuizAttempt documents
 * @returns {{ topicStats: Object, allTopics: Array, topicCooccurrence: Object, mistakes: Array, formalMetrics: Object }}
 */
export function computeAuthoritativeAnalytics(attempts = []) {
  const topicStats = {};
  const topicAttemptsCount = {}; // Track distinct completed attempts contributing to each topic
  const topicCooccurrence = {};
  const mistakes = [];
  const dates = new Set();

  let formalCount = 0;
  let totalPercentage = 0;
  let bestScore = 0;
  let formalCorrect = 0;
  let formalTotalQuestions = 0;
  let totalPoints = 0;
  const recentScores = [];

  // Filter valid completed attempts only
  const validAttempts = attempts.filter(a => a && a.quizId && Array.isArray(a.answers) && a.answers.length > 0);

  validAttempts.forEach(attempt => {
    totalPoints += attempt.points || (attempt.score * 10);
    
    // Group date consistently by YYYY-MM-DD
    const attemptDate = new Date(attempt.createdAt);
    if (!isNaN(attemptDate.getTime())) {
      const dateStr = attemptDate.toISOString().split('T')[0];
      dates.add(dateStr);
    }

    if (!attempt.isPractice) {
      formalCount++;
      totalPercentage += attempt.percentage || 0;
      if ((attempt.percentage || 0) > bestScore) bestScore = attempt.percentage;
      formalCorrect += attempt.score || 0;
      formalTotalQuestions += attempt.answers.length;
      recentScores.push(attempt.percentage || 0);
    }

    const topicsInThisAttempt = new Set();

    // Map each answer to its question and topic
    attempt.answers.forEach(answer => {
      const q = attempt.quizId.questions?.find(item => 
        item.id === answer.questionId || item._id?.toString() === answer.questionId
      );

      const rawTopic = q?.topic || attempt.quizId.title || 'General';
      const canonicalTopic = normalizeTopicName(rawTopic);

      topicsInThisAttempt.add(canonicalTopic);

      if (!topicStats[canonicalTopic]) {
        topicStats[canonicalTopic] = {
          total: 0,
          correct: 0,
          incorrect: 0
        };
      }

      topicStats[canonicalTopic].total += 1;
      if (answer.isCorrect) {
        topicStats[canonicalTopic].correct += 1;
      } else {
        topicStats[canonicalTopic].incorrect += 1;
        mistakes.push({
          quizId: attempt.quizId._id,
          question: q?.question || 'Question text unavailable',
          topic: canonicalTopic,
          correctAnswer: q?.correctAnswer || ''
        });
      }
    });

    // Record attempt contribution to each topic
    topicsInThisAttempt.forEach(top => {
      topicAttemptsCount[top] = (topicAttemptsCount[top] || 0) + 1;
    });

    // Compute co-occurrence edges between topics in the same attempt
    const topicsArr = Array.from(topicsInThisAttempt);
    for (let i = 0; i < topicsArr.length; i++) {
      for (let j = i + 1; j < topicsArr.length; j++) {
        const t1 = topicsArr[i];
        const t2 = topicsArr[j];
        const edgeKey = t1 < t2 ? `${t1}|${t2}` : `${t2}|${t1}`;
        topicCooccurrence[edgeKey] = (topicCooccurrence[edgeKey] || 0) + 1;
      }
    }
  });

  // Calculate topic mastery models
  const allTopics = Object.keys(topicStats).map(topic => {
    const stats = topicStats[topic];
    const total = stats.total;
    const correct = stats.correct;
    const incorrect = stats.incorrect;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const hasSufficientEvidence = total >= MIN_EVIDENCE_THRESHOLD;
    const attemptsCount = topicAttemptsCount[topic] || 1;

    let evidenceStatus = 'NEEDS_DATA';
    if (hasSufficientEvidence) {
      if (accuracy >= 80) evidenceStatus = 'STRONG';
      else if (accuracy >= 60) evidenceStatus = 'REVIEW';
      else evidenceStatus = 'PRACTICE';
    }

    return {
      topic,
      total,
      correct,
      incorrect,
      accuracy,
      attemptsCount,
      hasSufficientEvidence,
      evidenceStatus
    };
  });

  const averageScore = formalCount > 0 ? Math.round(totalPercentage / formalCount) : 0;
  const overallAccuracy = formalTotalQuestions > 0 ? Math.round((formalCorrect / formalTotalQuestions) * 100) : 0;

  return {
    allTopics,
    topicStats,
    topicCooccurrence,
    mistakes,
    dates: Array.from(dates),
    formalMetrics: {
      formalCount,
      totalPoints,
      averageScore,
      bestScore,
      overallAccuracy,
      formalCorrect,
      formalTotalQuestions,
      recentScores
    }
  };
}
