import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import QuizAttempt from '../../server/models/QuizAttempt.js';
import RevisionItem from '../../server/models/RevisionItem.js';
import { normalizeTopicName, computeAuthoritativeAnalytics, MIN_EVIDENCE_THRESHOLD } from '../../server/services/analyticsService.js';
import { extractSourceCoverage, allocateQuestionCount, computeTopicCoverageReport } from '../../server/services/topicCoverageService.js';
import { validateQuestion, validateAndDeduplicateQuestionPool } from '../../server/services/questionQualityService.js';
import { tutorCache, getDeterministicTemplateResponse } from '../../server/services/tutorOptimizationService.js';

const run = async () => {
  console.log('=== Deterministic Data Integrity, Analytics & Tutor Suite ===\n');
  await mongoose.connect('mongodb://127.0.0.1:27017/quizcraft');

  let passed = 0;
  let total = 0;
  const assert = (cond, msg) => {
    total++;
    if (cond) {
      console.log(`[PASS] ${msg}`);
      passed++;
    } else {
      console.error(`[FAIL] ${msg}`);
      throw new Error(`Assertion failed: ${msg}`);
    }
  };

  try {
    // 1. Topic Normalization and Consistency
    console.log('--- 1. Topic Normalization & Consistency ---');
    assert(normalizeTopicName('java oop') === 'Java OOP', 'Normalizes "java oop" preserving acronym "Java OOP"');
    assert(normalizeTopicName('   SQL   QUERIES  ') === 'SQL Queries', 'Normalizes whitespace and acronym "SQL Queries"');
    assert(normalizeTopicName('REST API') === 'REST API', 'Preserves multiple acronyms "REST API"');
    assert(normalizeTopicName('') === 'General', 'Fallback for empty topic is "General"');

    // 2. Score and Accuracy Arithmetic
    console.log('\n--- 2. Score & Accuracy Arithmetic & Deduplication ---');
    const mockAttempt = {
      _id: new mongoose.Types.ObjectId(),
      quizId: {
        _id: new mongoose.Types.ObjectId(),
        title: 'Java Masterclass',
        questions: [
          { id: 'q1', topic: 'Java OOP', question: 'Q1' },
          { id: 'q2', topic: 'Java OOP', question: 'Q2' },
          { id: 'q3', topic: 'JVM', question: 'Q3' }
        ]
      },
      answers: [
        { questionId: 'q1', isCorrect: true },
        { questionId: 'q2', isCorrect: false },
        { questionId: 'q3', isCorrect: true }
      ],
      score: 2,
      percentage: 67,
      isPractice: false,
      createdAt: new Date('2026-10-10T12:00:00Z')
    };

    const analytics = computeAuthoritativeAnalytics([mockAttempt]);
    const oopTopic = analytics.allTopics.find(t => t.topic === 'Java OOP');
    const jvmTopic = analytics.allTopics.find(t => t.topic === 'JVM');

    assert(oopTopic.total === 2, 'Java OOP total answered questions = 2');
    assert(oopTopic.correct === 1, 'Java OOP correct answers = 1');
    assert(oopTopic.incorrect === 1, 'Java OOP incorrect answers = 1');
    assert(oopTopic.accuracy === 50, 'Java OOP accuracy = 50%');
    assert(oopTopic.hasSufficientEvidence === false, 'Java OOP with 2 questions has insufficient evidence (< 3)');
    assert(oopTopic.evidenceStatus === 'NEEDS_DATA', 'Java OOP status is NEEDS_DATA');

    assert(jvmTopic.total === 1, 'JVM total questions = 1');
    assert(jvmTopic.correct === 1, 'JVM correct answers = 1');
    assert(jvmTopic.accuracy === 100, 'JVM accuracy = 100%');
    assert(jvmTopic.evidenceStatus === 'NEEDS_DATA', 'JVM with 1 question displays NEEDS_DATA, not premature 100% mastery claim');

    // Add 2 more questions to OOP to test sufficient evidence threshold
    const mockAttempt2 = {
      _id: new mongoose.Types.ObjectId(),
      quizId: mockAttempt.quizId,
      answers: [
        { questionId: 'q1', isCorrect: true },
        { questionId: 'q2', isCorrect: true }
      ],
      score: 2,
      percentage: 100,
      isPractice: false,
      createdAt: new Date('2026-10-11T12:00:00Z')
    };

    const analytics2 = computeAuthoritativeAnalytics([mockAttempt, mockAttempt2]);
    const oopTopic2 = analytics2.allTopics.find(t => t.topic === 'Java OOP');
    assert(oopTopic2.total === 4, 'Cumulative Java OOP questions = 4');
    assert(oopTopic2.correct === 3, 'Cumulative Java OOP correct = 3');
    assert(oopTopic2.accuracy === 75, 'Accuracy is exactly 75%');
    assert(oopTopic2.hasSufficientEvidence === true, 'Has sufficient evidence (total >= 3)');
    assert(oopTopic2.evidenceStatus === 'REVIEW', 'Status is REVIEW for 75% accuracy (60-79%)');

    // 3. Question Quality & Deduplication
    console.log('\n--- 3. Question Quality Validation & Duplicate Detection ---');
    const sourceDoc = 'Polymorphism allows methods to perform different functions based on the object. Method overriding occurs in subclasses.';
    const validQ = {
      question: 'Which principle allows methods to execute differently in subclasses?',
      options: ['Polymorphism', 'Encapsulation', 'Abstraction', 'Composition'],
      correctAnswer: 'Polymorphism',
      explanation: 'Polymorphism enables dynamic method execution in subclasses.',
      sourceSnippet: 'Polymorphism allows methods to perform different functions based on the object.'
    };
    const validRes = validateQuestion(validQ, sourceDoc.toLowerCase());
    assert(validRes.valid === true, 'Valid question passes all quality criteria');

    // Duplicate options test
    const dupOptionsQ = { ...validQ, options: ['Polymorphism', 'Polymorphism', 'Abstraction', 'Composition'] };
    assert(validateQuestion(dupOptionsQ, sourceDoc.toLowerCase()).valid === false, 'Rejects question with duplicate options');

    // Mismatched answer test
    const mismatchQ = { ...validQ, correctAnswer: 'Inheritance' };
    assert(validateQuestion(mismatchQ, sourceDoc.toLowerCase()).valid === false, 'Rejects question when correctAnswer is not among options');

    // Near-duplicate question test
    const nearDupQ = { ...validQ, question: 'Which principle allows methods to execute differently in child subclasses?' };
    const pool = validateAndDeduplicateQuestionPool([validQ, nearDupQ], sourceDoc);
    assert(pool.length === 1, 'Deduplicates near-duplicate questions in pool');

    // 4. Topic Coverage Map
    console.log('\n--- 4. Topic Coverage Map & Fair Allocation ---');
    const multiSectionText = `# Section 1: Java Basics\nJava is a strongly typed language.\n\n# Section 2: OOP Principles\nClasses encapsulate state and behavior.\n\n# Section 3: Multithreading\nThreads execute concurrent tasks in the JVM.`;
    const coverage = extractSourceCoverage(multiSectionText);
    assert(coverage.sections.length === 3, 'Identifies all 3 sections in study document');

    const allocationShort = allocateQuestionCount(coverage.sections, 3);
    assert(allocationShort.length === 3, 'Short 3-question quiz allocates across all 3 sections');
    assert(allocationShort.every(a => a.targetQuestions === 1), 'Each section receives 1 question');

    const rep = computeTopicCoverageReport(coverage.sections, [{ topic: 'Java Basics' }, { topic: 'OOP Principles' }]);
    assert(rep.testedSectionsCount === 2, 'Tested sections count = 2');
    assert(rep.uncoveredTopics.length === 1, 'Uncovered topics count = 1');
    assert(rep.uncoveredTopics[0].includes('Multithreading'), 'Correctly identifies Multithreading as uncovered');

    // 5. Tutor Optimization, Local Template & Cache
    console.log('\n--- 5. Tutor Local Template & In-Memory TTL Cache ---');
    const greetingTpl = getDeterministicTemplateResponse('hi there', { quiz: { title: 'Test Quiz' } });
    assert(!!greetingTpl && greetingTpl.includes('Hello'), 'Resolves greeting locally without calling Gemini');

    const ansTpl = getDeterministicTemplateResponse('what is the correct answer?', {
      quiz: { title: 'Test Quiz' },
      selectedQuestion: { correctAnswer: 'Polymorphism', explanation: 'Allows dynamic dispatch.' }
    });
    assert(ansTpl.includes('Polymorphism'), 'Resolves answer inquiry deterministically with explanation');

    // Cache key uniqueness
    const key1 = tutorCache.generateKey({ quizId: 'q1', message: 'explain this' });
    const key2 = tutorCache.generateKey({ quizId: 'q2', message: 'explain this' });
    assert(key1 !== key2, 'Generates unique cache keys per quizId (zero cross-quiz leakage)');

    tutorCache.set(key1, 'Cached response for Q1');
    assert(tutorCache.get(key1) === 'Cached response for Q1', 'Retrieves cached response accurately');
    assert(tutorCache.get(key2) === null, 'Different quiz does not return cached response from another quiz');

    console.log(`\n=== All ${passed}/${total} Deterministic Assertions PASSED! ===`);
  } finally {
    await mongoose.disconnect();
  }
};

run().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
