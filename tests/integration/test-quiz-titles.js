import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import QuizAttempt from '../../server/models/QuizAttempt.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/quizcraft_test';

const run = async () => {
  console.log('=== Regression Test Suite: Accurate Quiz Title Tracking ===\n');
  if (!TEST_DB_URI.includes('_test')) {
    throw new Error('SAFETY ABORT: Refusing to run destructive test on non-test database! Expected "_test" in connection URI.');
  }
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();
  console.log(`Test database [${mongoose.connection.db.databaseName}] cleared for deterministic testing.`);

  // Test Case 1: Java Quiz Generation & Completion -> Title displays Java subject
  console.log('\n--- Test 1: Java Quiz Title & Attempt Tracking ---');
  const javaQuiz = new Quiz({
    title: 'Java Fundamentals (Adaptive)',
    difficulty: 'Medium',
    isAdaptive: true,
    questions: [
      {
        id: 'java-q1',
        question: 'What is the entry point method for any Java application?',
        options: ['public static void main(String[] args)', 'public void start()', 'void main()', 'public static void run()'],
        correctAnswer: 'public static void main(String[] args)',
        explanation: 'The JVM requires public static void main(String[] args) as entry point.',
        topic: 'Java',
        difficulty: 'Medium'
      }
    ]
  });
  await javaQuiz.save();

  const javaAttempt = new QuizAttempt({
    quizId: javaQuiz._id,
    answers: [{ questionId: 'java-q1', selectedOption: 'public static void main(String[] args)', isCorrect: true }],
    score: 1,
    percentage: 100,
    timeTaken: 25,
    points: 60
  });
  await javaAttempt.save();

  // Test Case 2: PHP Quiz Generation & Completion -> Title displays PHP subject
  console.log('--- Test 2: PHP Quiz Title & Attempt Tracking ---');
  const phpQuiz = new Quiz({
    title: 'PHP Web Development Quiz',
    difficulty: 'Easy',
    isAdaptive: false,
    questions: [
      {
        id: 'php-q1',
        question: 'Which superglobal array holds query parameters in PHP?',
        options: ['$_GET', '$_POST', '$_REQUEST', '$_SERVER'],
        correctAnswer: '$_GET',
        explanation: '$_GET contains HTTP GET variables.',
        topic: 'PHP',
        difficulty: 'Easy'
      }
    ]
  });
  await phpQuiz.save();

  const phpAttempt = new QuizAttempt({
    quizId: phpQuiz._id,
    answers: [{ questionId: 'php-q1', selectedOption: '$_GET', isCorrect: true }],
    score: 1,
    percentage: 100,
    timeTaken: 18,
    points: 60
  });
  await phpAttempt.save();

  // Test Case 3: SQL Quiz Generation & Completion -> Title displays SQL subject
  console.log('--- Test 3: SQL Quiz Title & Attempt Tracking ---');
  const sqlQuiz = new Quiz({
    title: 'SQL Database Architecture (Adaptive)',
    difficulty: 'Hard',
    isAdaptive: true,
    questions: [
      {
        id: 'sql-q1',
        question: 'Which clause is used to filter aggregated grouped records in SQL?',
        options: ['HAVING', 'WHERE', 'FILTER', 'GROUP BY'],
        correctAnswer: 'HAVING',
        explanation: 'HAVING filters groups created by GROUP BY.',
        topic: 'SQL',
        difficulty: 'Hard'
      }
    ]
  });
  await sqlQuiz.save();

  const sqlAttempt = new QuizAttempt({
    quizId: sqlQuiz._id,
    answers: [{ questionId: 'sql-q1', selectedOption: 'HAVING', isCorrect: true }],
    score: 1,
    percentage: 100,
    timeTaken: 30,
    points: 60
  });
  await sqlAttempt.save();

  // Test Case 4: Fetch history via /api/attempts (as Dashboard does)
  console.log('--- Test 4: Dashboard /api/attempts Retrieval ---');
  const historyRes = await fetch('http://localhost:5000/api/attempts');
  const attempts = await historyRes.json();

  console.log(`Retrieved ${attempts.length} attempts from API.`);
  
  // Verify each attempt corresponds to its own quiz ID and actual title
  const retrievedTitles = attempts.map(a => a.quizId?.title);
  console.log('Retrieved Titles:', retrievedTitles);

  const hasJavaTitle = retrievedTitles.some(t => t === 'Java Fundamentals (Adaptive)');
  const hasPhpTitle = retrievedTitles.some(t => t === 'PHP Web Development Quiz');
  const hasSqlTitle = retrievedTitles.some(t => t === 'SQL Database Architecture (Adaptive)');
  const hasNoHardcodedAdaptiveExperience = !retrievedTitles.includes('Adaptive Quiz Experience');

  console.log('Java attempt displays actual Java title:', hasJavaTitle);
  console.log('PHP attempt displays actual PHP title:', hasPhpTitle);
  console.log('SQL attempt displays actual SQL title:', hasSqlTitle);
  console.log('No attempts show hardcoded "Adaptive Quiz Experience":', hasNoHardcodedAdaptiveExperience);

  if (!hasJavaTitle || !hasPhpTitle || !hasSqlTitle || !hasNoHardcodedAdaptiveExperience) {
    throw new Error('Title verification failed in /api/attempts!');
  }

  // Test Case 5: Older records without titles or missing quiz reference
  console.log('--- Test 5: Graceful Fallback for Legacy Records ---');
  const legacyQuiz = new Quiz({
    difficulty: 'Medium',
    isAdaptive: false,
    questions: [
      {
        id: 'leg-1',
        question: 'Legacy question',
        options: ['A', 'B', 'C', 'D'],
        correctAnswer: 'A',
        explanation: 'Legacy explanation',
        topic: 'General',
        difficulty: 'Medium'
      }
    ]
  });
  // Simulate legacy quiz with default or missing title
  legacyQuiz.title = undefined;
  await legacyQuiz.save();

  const legacyAttempt = new QuizAttempt({
    quizId: legacyQuiz._id,
    answers: [{ questionId: 'leg-1', selectedOption: 'A', isCorrect: true }],
    score: 1,
    percentage: 100,
    timeTaken: 10
  });
  await legacyAttempt.save();

  const legacyFetch = await fetch('http://localhost:5000/api/attempts');
  const legacyAttempts = await legacyFetch.json();
  const foundLegacy = legacyAttempts.find(a => a._id === legacyAttempt._id.toString());
  console.log('Legacy attempt retrieved safely without crashing:', !!foundLegacy);
  console.log('Legacy attempt has title or fallback:', foundLegacy.quizId?.title || 'AI Generated Quiz');

  // Test Case 6: Unit verification of deriveCanonicalQuizTitle
  console.log('\n--- Test 6: Deterministic Unit Validation of Title Derivation ---');
  const { deriveCanonicalQuizTitle } = await import('../../server/services/titleService.js');

  // Rule 1: Explicit title `Java` remains `Java`
  const explicitResult = deriveCanonicalQuizTitle({
    explicitTitle: '  Java  ',
    questions: [{ topic: 'Collections Framework' }],
    sourceMaterial: 'Map is a separate interface in the Collections Framework hierarchy.'
  });
  console.log('1. Explicit title "Java" preserved:', explicitResult === 'Java');
  if (explicitResult !== 'Java') throw new Error(`Expected 'Java', got '${explicitResult}'`);

  // Rule 2: Empty title produces appropriate topic-based title
  const emptyResult = deriveCanonicalQuizTitle({
    explicitTitle: '',
    questions: [
      { topic: 'Collections Framework' },
      { topic: 'Collections Framework' }
    ],
    sourceMaterial: 'Map is a separate interface in the Collections Framework hierarchy.'
  });
  console.log('2. Empty title produces topic-based title:', emptyResult === 'Collections Framework Quiz');
  if (emptyResult !== 'Collections Framework Quiz') throw new Error(`Expected 'Collections Framework Quiz', got '${emptyResult}'`);

  // Rule 3: Whitespace-only title is treated as missing
  const whitespaceResult = deriveCanonicalQuizTitle({
    explicitTitle: '    \n  \t  ',
    questions: [
      { topic: 'Collections Framework' },
      { topic: 'Collections Framework' }
    ],
    sourceMaterial: 'Map is a separate interface in the Collections Framework hierarchy.'
  });
  console.log('3. Whitespace-only title treated as missing:', whitespaceResult === 'Collections Framework Quiz');
  if (whitespaceResult !== 'Collections Framework Quiz') throw new Error(`Expected 'Collections Framework Quiz', got '${whitespaceResult}'`);

  // Rule 4: Broad source material does not receive an unjustifiably narrow title
  const broadResult = deriveCanonicalQuizTitle({
    explicitTitle: undefined,
    questions: [
      { topic: 'Collections' },
      { topic: 'Multithreading' },
      { topic: 'Object Class' }
    ],
    sourceMaterial: 'Java Programming Guide\nJava is a class-based, object-oriented programming language designed to have as few implementation dependencies as possible.'
  });
  console.log('4. Broad material gets broad title ("Java Programming Guide Quiz"):', broadResult);
  if (!broadResult.includes('Java') || broadResult === 'Collections Quiz') {
    throw new Error(`Broad material received an unjustifiably narrow title: '${broadResult}'`);
  }

  // Rule 5: Saved title matches the title shown in history and results
  console.log('5. Verifying DB saved title matches /api/attempts and /api/quizzes/:id');
  const testSavedQuiz = new Quiz({
    title: 'Explicit Canonical Title Test',
    difficulty: 'Medium',
    isAdaptive: false,
    questions: [
      {
        id: 'can-1',
        question: 'What is canonical?',
        options: ['Standard', 'Random', 'False', 'Mock'],
        correctAnswer: 'Standard',
        explanation: 'Standard meaning.',
        topic: 'Terminology'
      }
    ]
  });
  await testSavedQuiz.save();

  const testAttempt = new QuizAttempt({
    quizId: testSavedQuiz._id,
    answers: [{ questionId: 'can-1', selectedOption: 'Standard', isCorrect: true }],
    score: 1,
    percentage: 100,
    timeTaken: 12
  });
  await testAttempt.save();

  const getQuizRes = await fetch(`http://localhost:5000/api/quizzes/${testSavedQuiz._id}`);
  const fetchedQuiz = await getQuizRes.json();
  const getHistoryRes = await fetch('http://localhost:5000/api/attempts');
  const allAttempts = await getHistoryRes.json();
  const targetAttempt = allAttempts.find(a => a._id === testAttempt._id.toString());

  console.log('Saved quiz title matches fetched quiz:', fetchedQuiz.title === 'Explicit Canonical Title Test');
  console.log('Saved quiz title matches history quiz title:', targetAttempt?.quizId?.title === 'Explicit Canonical Title Test');
  if (fetchedQuiz.title !== 'Explicit Canonical Title Test' || targetAttempt?.quizId?.title !== 'Explicit Canonical Title Test') {
    throw new Error('Canonical title persistence mismatch across endpoints!');
  }

  // Rule 6: AI output cannot overwrite an explicit title
  const aiOutputOverridden = deriveCanonicalQuizTitle({
    explicitTitle: 'Student Custom Title',
    questions: [
      { topic: 'Generated Subtopic 1' },
      { topic: 'Generated Subtopic 2' }
    ],
    sourceMaterial: 'Generated AI study text content that could suggest other titles'
  });
  console.log('6. AI output cannot overwrite explicit title:', aiOutputOverridden === 'Student Custom Title');
  if (aiOutputOverridden !== 'Student Custom Title') throw new Error(`Explicit title was overwritten: '${aiOutputOverridden}'`);

  console.log('\n=== All Title Regression Tests PASSED Successfully! ===');
  await mongoose.disconnect();
};

run().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
