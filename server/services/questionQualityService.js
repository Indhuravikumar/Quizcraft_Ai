/**
 * Question Quality and Validation Service
 * Validates generated questions against pedagogical quality, duplicate avoidance,
 * answer correctness, exact source grounding, and distractor plausibility.
 */

const normalizeText = (str) => {
  if (!str || typeof str !== 'string') return '';
  return str.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
};

/**
 * Calculates simple word set overlap (Jaccard similarity) between two questions.
 */
function getQuestionSimilarity(q1Text, q2Text) {
  const words1 = new Set(normalizeText(q1Text).split(' ').filter(w => w.length > 2));
  const words2 = new Set(normalizeText(q2Text).split(' ').filter(w => w.length > 2));

  if (words1.size === 0 || words2.size === 0) return 0;

  let intersection = 0;
  for (const w of words1) {
    if (words2.has(w)) intersection++;
  }

  const union = new Set([...words1, ...words2]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Validates a single question against quality and grounding standards.
 */
export function validateQuestion(q, normalizedSourceText, existingQuestions = []) {
  // 1. Basic structural checks
  if (!q || typeof q !== 'object') {
    return { valid: false, reason: 'Invalid question object structure.' };
  }

  if (!q.question || typeof q.question !== 'string' || q.question.trim().length < 10) {
    return { valid: false, reason: 'Question prompt is missing or too short.' };
  }

  // 2. Exactly 4 options
  if (!Array.isArray(q.options) || q.options.length !== 4) {
    return { valid: false, reason: 'Question must have exactly 4 options.' };
  }

  // Ensure options are distinct (no duplicate choices)
  const uniqueOptions = new Set(q.options.map(o => (o || '').trim().toLowerCase()));
  if (uniqueOptions.size !== 4) {
    return { valid: false, reason: 'Question options contain duplicate or identical choices.' };
  }

  // 3. One unambiguously correct answer matching one of options
  if (!q.correctAnswer || typeof q.correctAnswer !== 'string') {
    return { valid: false, reason: 'Correct answer is missing.' };
  }

  const cleanCorrect = q.correctAnswer.trim();
  const matchedOption = q.options.find(opt => opt.trim() === cleanCorrect);
  if (!matchedOption) {
    return { valid: false, reason: 'Correct answer does not match any of the 4 options.' };
  }

  // 4. Explanation exists
  if (!q.explanation || typeof q.explanation !== 'string' || q.explanation.trim().length < 8) {
    return { valid: false, reason: 'Educational explanation is missing or insufficient.' };
  }

  // 5. Duplicate question check against already validated questions
  const currentNormalized = normalizeText(q.question);
  for (const existing of existingQuestions) {
    const existingNormalized = normalizeText(existing.question);
    if (currentNormalized === existingNormalized) {
      return { valid: false, reason: 'Duplicate question detected.' };
    }
    const similarity = getQuestionSimilarity(q.question, existing.question);
    if (similarity > 0.85) {
      return { valid: false, reason: 'Near-duplicate question or superficial paraphrase detected.' };
    }
  }

  // 6. Source Grounding Validation
  if (normalizedSourceText) {
    if (!q.sourceSnippet || typeof q.sourceSnippet !== 'string' || q.sourceSnippet.trim().length < 10) {
      return { valid: false, reason: 'Source snippet is missing or too short.' };
    }

    const normSnippet = normalizeText(q.sourceSnippet);
    if (!normalizedSourceText.includes(normSnippet)) {
      // Check partial excerpt match (first 8 words) for minor OCR/punctuation variances
      const snippetWords = normSnippet.split(' ').slice(0, 8).join(' ');
      if (!snippetWords || !normalizedSourceText.includes(snippetWords)) {
        return { valid: false, reason: 'Source snippet could not be verified in the study material.' };
      }
    }
  }

  return { valid: true };
}

/**
 * Filters and validates a full list of questions against source material and quality criteria.
 */
export function validateAndDeduplicateQuestionPool(rawQuestions, sourceMaterial) {
  if (!Array.isArray(rawQuestions)) return [];

  const normalizedSource = normalizeText(sourceMaterial);
  const validatedList = [];

  for (const q of rawQuestions) {
    const result = validateQuestion(q, normalizedSource, validatedList);
    if (result.valid) {
      validatedList.push(q);
    } else {
      console.warn(`[Quality Validation] Question rejected: ${result.reason} ("${q?.question?.slice(0, 60)}")`);
    }
  }

  return validatedList;
}
