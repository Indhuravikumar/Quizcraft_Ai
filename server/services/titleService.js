/**
 * Helper to determine an authoritative, canonical quiz title.
 * 
 * Rules:
 * 1. If explicitTitle is provided and non-empty after trimming, it ALWAYS wins and is preserved as-is.
 *    (AI generated content must NEVER overwrite user-supplied titles).
 * 2. If title is omitted or whitespace-only, derive a concise, content-grounded title:
 *    - Analyze question topics and source text to evaluate scope and topic dominance.
 *    - If question topics show high coherence around a focused concept (e.g. "Collections Framework")
 *      and the source text isn't a broad multi-topic overview, use the focused topic.
 *    - If questions span multiple topics or the source material covers a broad subject (e.g. "Java Programming",
 *      "Java Fundamentals", "Object-Oriented Programming"), use a broad, accurate title (e.g. "Java Fundamentals")
 *      rather than an unjustifiably narrow subtopic.
 *    - If no topics are found or cannot be confidently identified, fall back to "Study Quiz" (or "Adaptive Assessment").
 */
export function deriveCanonicalQuizTitle({ explicitTitle, questions = [], sourceMaterial = '', isAdaptive = false }) {
  // 1. Explicit user title check: trim and preserve
  if (typeof explicitTitle === 'string' && explicitTitle.trim().length > 0) {
    return explicitTitle.trim();
  }

  // 2. Derive from questions & source material
  const topicFreq = {};
  const validTopics = [];

  if (Array.isArray(questions)) {
    questions.forEach(q => {
      if (q && q.topic && typeof q.topic === 'string') {
        const cleaned = q.topic.trim();
        if (cleaned && cleaned.toLowerCase() !== 'general' && cleaned.toLowerCase() !== 'mixed') {
          topicFreq[cleaned] = (topicFreq[cleaned] || 0) + 1;
          validTopics.push(cleaned);
        }
      }
    });
  }

  const distinctTopics = Object.keys(topicFreq);
  const totalQuestions = questions ? questions.length : 0;

  // Check if material is broad:
  // Inspect heading or beginning of source text for broad subject identifiers
  const firstLines = (sourceMaterial || '')
    .split(/\r?\n/)
    .map(line => line.replace(/[#*`_]/g, '').trim())
    .filter(line => line.length > 2);

  const firstHeading = firstLines.length > 0 ? firstLines[0] : '';
  
  // Detect if source text has a broad subject title in heading
  const isBroadSubjectHeading = /^(introduction to|overview of|fundamentals of|basics of|principles of)\b/i.test(firstHeading) ||
    /^(java|python|c\+\+|javascript|sql|biology|chemistry|physics|history)\s+(fundamentals|basics|overview|programming|development|core|concepts|guide|notes)\b/i.test(firstHeading);

  // If there are multiple different topics (diversity >= 2) and source material is broad or general
  if (distinctTopics.length >= 2) {
    // If heading itself represents a clean, comprehensive subject (<= 40 chars)
    if (firstHeading && firstHeading.length <= 40 && !firstHeading.toLowerCase().includes('quiz')) {
      return isAdaptive ? `${firstHeading} (Adaptive)` : `${firstHeading} Quiz`;
    }

    // Check if topics share a common subject keyword (e.g., ["Java Collections", "Java Streams", "Java OOP"] -> "Java")
    // Or check if the material introduces a broad subject
    const subjectMatch = firstHeading.match(/^([A-Za-z0-9+#]+(?:\s+[A-Za-z0-9+#]+)?)/);
    if (subjectMatch && subjectMatch[1] && subjectMatch[1].length >= 3 && subjectMatch[1].length <= 25) {
      const subject = subjectMatch[1].trim();
      return isAdaptive ? `${subject} Fundamentals (Adaptive)` : `${subject} Fundamentals`;
    }
  }

  // If focused topic exists
  if (distinctTopics.length > 0) {
    const sortedTopics = distinctTopics.sort((a, b) => topicFreq[b] - topicFreq[a]);
    const topTopic = sortedTopics[0];
    const topFreq = topicFreq[topTopic];

    // If dominant topic is >= 60% of questions or only 1 distinct topic
    if (distinctTopics.length === 1 || (totalQuestions > 0 && topFreq / totalQuestions >= 0.6)) {
      return isAdaptive ? `${topTopic} (Adaptive)` : `${topTopic} Quiz`;
    } else {
      // Multiple topics without single dominance: check if heading gives a good umbrella title
      if (firstHeading && firstHeading.length >= 4 && firstHeading.length <= 40) {
        return isAdaptive ? `${firstHeading} (Adaptive)` : `${firstHeading} Quiz`;
      }
      return isAdaptive ? `${topTopic} & More (Adaptive)` : `${topTopic} & Related Topics`;
    }
  }

  // 3. Fallback to clean heading from source material if no valid topics
  if (firstHeading && firstHeading.length >= 3 && firstHeading.length <= 40) {
    return isAdaptive ? `${firstHeading} (Adaptive)` : `${firstHeading} Quiz`;
  }

  // 4. Ultimate sensible fallback without inventing a narrow topic
  return isAdaptive ? 'Adaptive Assessment' : 'Study Quiz';
}
