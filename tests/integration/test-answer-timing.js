import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import QuizAttempt from '../../server/models/QuizAttempt.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/quizcraft_test';

const runTests = async () => {
  console.log('=== Regression Suite: Answer Reveal Timing & Exam UX ===\n');
  if (!TEST_DB_URI.includes('_test')) {
    throw new Error('SAFETY ABORT: Refusing to run destructive test on non-test database! Expected "_test" in connection URI.');
  }
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();

  // Create a standard and an adaptive quiz
  const standardQuiz = new Quiz({
    title: 'Standard Biology Exam',
    difficulty: 'Medium',
    isAdaptive: false,
    questions: [
      {
        id: 'std_q1',
        question: 'What is the primary function of mitochondria?',
        options: ['Cell locomotion', 'ATP production', 'Protein packaging', 'DNA storage'],
        correctAnswer: 'ATP production',
        explanation: 'Mitochondria generate most of the chemical energy needed by the cell.',
        hint: 'Think of cellular respiration and powerhouse of the cell.',
        sourceSnippet: 'Mitochondria produce the energy currency ATP through oxidative phosphorylation.',
        topic: 'Biology',
        difficulty: 'Medium'
      },
      {
        id: 'std_q2',
        question: 'Which molecule carries genetic instructions?',
        options: ['DNA', 'Lipid', 'Glucose', 'Hemoglobin'],
        correctAnswer: 'DNA',
        explanation: 'DNA stores genetic information in all living organisms.',
        hint: 'It forms a double helix.',
        sourceSnippet: 'Deoxyribonucleic acid (DNA) is a polymer composed of two polynucleotide chains.',
        topic: 'Genetics',
        difficulty: 'Medium'
      }
    ]
  });
  await standardQuiz.save();

  const adaptiveQuiz = new Quiz({
    title: 'Adaptive Science Exam',
    difficulty: 'Medium',
    isAdaptive: true,
    questions: [
      {
        id: 'adp_q1',
        question: 'What is water boiling point at 1 atm?',
        options: ['50 C', '100 C', '150 C', '200 C'],
        correctAnswer: '100 C',
        explanation: 'Water boils at 100 degrees Celsius at sea level.',
        hint: 'Centigrade scale standard.',
        topic: 'Physics',
        difficulty: 'Medium'
      },
      {
        id: 'adp_q2',
        question: 'Which gas is most abundant in Earth atmosphere?',
        options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'],
        correctAnswer: 'Nitrogen',
        explanation: 'Nitrogen makes up approximately 78% of Earth atmosphere.',
        hint: 'Roughly four-fifths of the air.',
        topic: 'Chemistry',
        difficulty: 'Medium'
      },
      {
        id: 'adp_q3_hard',
        question: 'What is the speed of light in vacuum?',
        options: ['3x10^8 m/s', '3x10^6 m/s', '3x10^5 m/s', '3x10^10 m/s'],
        correctAnswer: '3x10^8 m/s',
        explanation: 'The speed of light in vacuum is approximately 299,792,458 m/s.',
        hint: 'Approximately 300,000 km/s.',
        topic: 'Physics',
        difficulty: 'Hard'
      },
      {
        id: 'adp_q4_easy',
        question: 'How many legs does an insect have?',
        options: ['4', '6', '8', '10'],
        correctAnswer: '6',
        explanation: 'All adult insects have six jointed legs.',
        hint: 'Three pairs of legs.',
        topic: 'Biology',
        difficulty: 'Easy'
      }
    ]
  });
  await adaptiveQuiz.save();

  const stdId = standardQuiz._id.toString();
  const adpId = adaptiveQuiz._id.toString();

  // Test 1: Review Studio endpoint does NOT reveal correct answers or explanations
  console.log('--- Test 1: Review Studio Endpoint Leak Prevention ---');
  const resReview = await fetch(`http://localhost:5000/api/quizzes/${stdId}/review`);
  const dataReview = await resReview.json();
  const reviewLeaksAnswer = dataReview.questions.some(q => q.correctAnswer || q.explanation);
  const reviewHasMetadata = dataReview.questions.every(q => q.question && q.options && q.topic && q.difficulty && q.sourceSnippet && q.hint);
  console.log('Review Studio response excludes answers & explanations:', !reviewLeaksAnswer);
  console.log('Review Studio preserves question, options, hint, and sourceSnippet:', reviewHasMetadata);
  if (reviewLeaksAnswer || !reviewHasMetadata) throw new Error('Test 1 failed');

  // Test 2: Standard Quiz Retrieval does NOT reveal correct answers or explanations
  console.log('\n--- Test 2: Standard Quiz Retrieval Security ---');
  const resQuiz = await fetch(`http://localhost:5000/api/quizzes/${stdId}`);
  const dataQuiz = await resQuiz.json();
  const quizLeaksAnswer = dataQuiz.questions.some(q => q.correctAnswer || q.explanation);
  console.log('Standard quiz retrieval excludes answers & explanations:', !quizLeaksAnswer);
  if (quizLeaksAnswer) throw new Error('Test 2 failed');

  // Test 3: Adaptive Progression Check does NOT reveal answers or explanations
  console.log('\n--- Test 3: Adaptive Progression Security & Privacy ---');
  const resCheck = await fetch(`http://localhost:5000/api/quizzes/${adpId}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      questionId: 'adp_q1',
      selectedOption: '100 C',
      consecutiveCorrect: 1, // simulates 2nd consecutive correct answer
      consecutiveIncorrect: 0,
      currentDifficulty: 'Medium',
      answeredQuestionIds: ['adp_q1']
    })
  });
  const dataCheck = await resCheck.json();
  const checkLeaksAnswer = dataCheck.correctAnswer !== undefined || dataCheck.explanation !== undefined || dataCheck.isCorrect !== undefined;
  console.log('Adaptive check endpoint does NOT leak answer, explanation, or correctness feedback:', !checkLeaksAnswer);
  console.log('Adaptive difficulty increases from Medium to Hard after 2 correct answers:', dataCheck.nextDifficulty === 'Hard');
  console.log('Adaptive nextQuestion provided with correct difficulty:', dataCheck.nextQuestion?.difficulty === 'Hard');
  const nextQLeaksAnswer = dataCheck.nextQuestion && (dataCheck.nextQuestion.correctAnswer || dataCheck.nextQuestion.explanation);
  console.log('Adaptive nextQuestion itself has no answers or explanations leaked:', !nextQLeaksAnswer);
  if (checkLeaksAnswer || dataCheck.nextDifficulty !== 'Hard' || nextQLeaksAnswer) throw new Error('Test 3 failed');

  // Test 4: Decreasing adaptive difficulty after 2 incorrect answers
  console.log('\n--- Test 4: Adaptive Difficulty Downward Progression ---');
  const resCheckDown = await fetch(`http://localhost:5000/api/quizzes/${adpId}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      questionId: 'adp_q1',
      selectedOption: '50 C', // wrong
      consecutiveCorrect: 0,
      consecutiveIncorrect: 1, // simulates 2nd consecutive incorrect answer
      currentDifficulty: 'Medium',
      answeredQuestionIds: ['adp_q1']
    })
  });
  const dataCheckDown = await resCheckDown.json();
  console.log('Adaptive difficulty decreases from Medium to Easy after 2 incorrect answers:', dataCheckDown.nextDifficulty === 'Easy');
  console.log('Adaptive nextQuestion provided for Easy difficulty:', dataCheckDown.nextQuestion?.difficulty === 'Easy');
  if (dataCheckDown.nextDifficulty !== 'Easy') throw new Error('Test 4 failed');

  // Test 5: Invalid Option Validation on Adaptive Check
  console.log('\n--- Test 5: Check Option Validation ---');
  const resBadCheck = await fetch(`http://localhost:5000/api/quizzes/${adpId}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      questionId: 'adp_q1',
      selectedOption: 'Nonexistent Option'
    })
  });
  console.log('Invalid option rejected with status 400:', resBadCheck.status === 400);
  if (resBadCheck.status !== 400) throw new Error('Test 5 failed');

  // Test 6: Final Submission Returns Score, Correct Answers, and Explanations
  console.log('\n--- Test 6: Final Submission Results & Explanations ---');
  const resSubmit = await fetch(`http://localhost:5000/api/quizzes/${stdId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: [
        { questionId: 'std_q1', selectedOption: 'ATP production' }, // correct
        { questionId: 'std_q2', selectedOption: 'Lipid' } // incorrect
      ],
      timeTaken: 45
    })
  });
  const dataSubmit = await resSubmit.json();
  console.log('Submission accepted with status 200:', resSubmit.status === 200);
  console.log('Server-calculated score is accurate (1 / 2):', dataSubmit.score === 1 && dataSubmit.percentage === 50);
  console.log('Full quiz with correct answers and explanations returned post-submission:', !!dataSubmit.quiz?.questions[0].correctAnswer && !!dataSubmit.quiz?.questions[0].explanation);
  if (resSubmit.status !== 200 || dataSubmit.score !== 1 || !dataSubmit.quiz?.questions[0].correctAnswer) throw new Error('Test 6 failed');

  // Test 7: Duplicate Submission Prevention
  console.log('\n--- Test 7: Duplicate Submission Prevention ---');
  const resDup = await fetch(`http://localhost:5000/api/quizzes/${stdId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: [
        { questionId: 'std_q1', selectedOption: 'ATP production' },
        { questionId: 'std_q2', selectedOption: 'Lipid' }
      ],
      timeTaken: 45
    })
  });
  console.log('Duplicate submission rejected with status 409:', resDup.status === 409);
  if (resDup.status !== 409) throw new Error('Test 7 failed');

  // Test 8: Submission Input Validation (Foreign question or invalid option)
  console.log('\n--- Test 8: Submission Input Validation ---');
  const resBadSubmit = await fetch(`http://localhost:5000/api/quizzes/${stdId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: [
        { questionId: 'fake_question_id', selectedOption: 'Some Option' }
      ],
      timeTaken: 12
    })
  });
  console.log('Foreign question submission rejected with status 400:', resBadSubmit.status === 400);
  if (resBadSubmit.status !== 400) throw new Error('Test 8 failed');

  await mongoose.disconnect();
  console.log('\n=== All Answer Timing Regression Tests PASSED Successfully! ===');
};

runTests().catch(err => {
  console.error('Regression suite failed:', err);
  process.exit(1);
});
