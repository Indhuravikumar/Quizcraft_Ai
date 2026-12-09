import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import QuizAttempt from '../../server/models/QuizAttempt.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/quizcraft_test';

const run = async () => {
  if (!TEST_DB_URI.includes('_test')) {
    throw new Error('SAFETY ABORT: Refusing to run destructive test on non-test database! Expected "_test" in connection URI.');
  }
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();
  console.log(`Test database [${mongoose.connection.db.databaseName}] cleared for deterministic testing.`);

  // Create deterministic Quiz directly in DB
  const mockQuiz = new Quiz({
    title: 'Deterministic Knowledge Test',
    difficulty: 'Medium',
    isAdaptive: true,
    questions: [
      {
        id: 'q1',
        question: 'What is the capital of France?',
        options: ['Paris', 'London', 'Berlin', 'Madrid'],
        correctAnswer: 'Paris',
        explanation: 'Paris is the capital of France.',
        topic: 'Geography',
        difficulty: 'Medium'
      },
      {
        id: 'q2',
        question: 'What is 2+2?',
        options: ['3', '4', '5', '6'],
        correctAnswer: '4',
        explanation: '2+2 equals 4.',
        topic: 'Math',
        difficulty: 'Medium'
      }
    ],
    sourceMaterial: 'General knowledge facts.'
  });
  await mockQuiz.save();

  const quizId = mockQuiz._id.toString();
  console.log('--- Test 1: Secure Quiz Retrieval ---');
  const res1 = await fetch(`http://localhost:5000/api/quizzes/${quizId}`);
  const data1 = await res1.json();
  const hasAnswers = data1.questions.some(q => q.correctAnswer || q.explanation);
  console.log('Secure retrieval passed (no answers leaked):', !hasAnswers);

  console.log('--- Test 2: Adaptive Check Endpoint Validation ---');
  // 1. Invalid option
  const resCheck1 = await fetch(`http://localhost:5000/api/quizzes/${quizId}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      questionId: 'q1',
      selectedOption: 'Invalid Option'
    })
  });
  console.log('Check with invalid option blocked:', resCheck1.status === 400);
  
  // 2. Valid option advance
  const resCheck2 = await fetch(`http://localhost:5000/api/quizzes/${quizId}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      questionId: 'q1',
      selectedOption: 'Paris'
    })
  });
  const dataCheck2 = await resCheck2.json();
  const leaksAnswers = dataCheck2.correctAnswer !== undefined || dataCheck2.explanation !== undefined || dataCheck2.isCorrect !== undefined;
  console.log('Check does not leak answers or explanations:', !leaksAnswers);
  console.log('Check returns next difficulty progression:', !!dataCheck2.nextDifficulty);

  console.log('--- Test 3: Valid Submission & Adaptive Scoring ---');
  const resSubmit = await fetch(`http://localhost:5000/api/quizzes/${quizId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: [
        { questionId: 'q1', selectedOption: 'Paris' }
        // skipped q2
      ],
      timeTaken: 10
    })
  });
  const dataSubmit = await resSubmit.json();
  console.log('Adaptive submission successful. Score:', dataSubmit.score, '/', 1, 'Percentage:', dataSubmit.percentage);

  console.log('--- Test 4: Analytics and Knowledge Graph Co-occurrence ---');
  const resAnalytics = await fetch('http://localhost:5000/api/analytics');
  const dataAnalytics = await resAnalytics.json();
  
  const hasGeography = dataAnalytics.allTopics.some(t => t.topic === 'Geography');
  const hasEdges = dataAnalytics.topicEdges !== undefined;
  console.log('Analytics topics populated:', hasGeography);
  console.log('Knowledge Graph edges exported:', hasEdges);

  console.log('--- All Deterministic Tests Completed ---');
  await mongoose.disconnect();
};

run().catch(console.error);
