import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import QuizAttempt from '../../server/models/QuizAttempt.js';

const run = async () => {
  console.log('--- Starting Deterministic AI Personal Tutor Test Suite ---');
  await mongoose.connect('mongodb://127.0.0.1:27017/quizcraft');

  // Seed a sample quiz with source material and source snippets
  const testQuiz = new Quiz({
    title: 'Object-Oriented Programming in Java',
    difficulty: 'Medium',
    isAdaptive: false,
    sourceMaterial: 'Java is a class-based, object-oriented programming language. Polymorphism allows methods to do different things based on the object it is acting upon.',
    questions: [
      {
        id: 'q1',
        question: 'Which principle allows objects of different classes to respond to the same method call?',
        options: ['Polymorphism', 'Encapsulation', 'Inheritance', 'Abstraction'],
        correctAnswer: 'Polymorphism',
        explanation: 'Polymorphism allows methods to do different things based on the object it is acting upon.',
        topic: 'Java OOP',
        difficulty: 'Medium',
        sourceSnippet: 'Polymorphism allows methods to do different things based on the object it is acting upon.'
      },
      {
        id: 'q2',
        question: 'What keyword prevents a Java method from being overridden?',
        options: ['final', 'static', 'const', 'abstract'],
        correctAnswer: 'final',
        explanation: 'The final keyword prevents method overriding in subclasses.',
        topic: 'Java OOP',
        difficulty: 'Medium',
        sourceSnippet: ''
      }
    ]
  });
  await testQuiz.save();
  const quizId = testQuiz._id.toString();

  let passedTests = 0;
  let totalTests = 0;

  const assert = (condition, description) => {
    totalTests++;
    if (condition) {
      console.log(`[PASS] ${description}`);
      passedTests++;
    } else {
      console.error(`[FAIL] ${description}`);
    }
  };

  // Test 1: Validation rejection on empty/invalid payload
  console.log('\n--- 1. Input Validation Tests ---');
  const resEmpty = await fetch('http://localhost:5000/api/tutor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert(resEmpty.status === 400, 'Rejects empty request body with 400 Bad Request');

  const resInvalidQuizId = await fetch('http://localhost:5000/api/tutor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quizId: 'not-an-object-id',
      message: 'Hello tutor'
    })
  });
  assert(resInvalidQuizId.status === 400, 'Rejects invalid quizId format with 400 Bad Request');

  const resLongMsg = await fetch('http://localhost:5000/api/tutor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quizId,
      message: 'a'.repeat(1001)
    })
  });
  assert(resLongMsg.status === 400, 'Rejects message exceeding 1000 characters limit with 400 Bad Request');

  // Test 2: Active-Quiz Protection (Unsubmitted attempt)
  console.log('\n--- 2. Active-Quiz Answer Protection Tests ---');
  const resUnsubmitted = await fetch('http://localhost:5000/api/tutor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quizId,
      message: 'What is the answer to question 1?'
    })
  });
  assert(resUnsubmitted.status === 403, 'Rejects tutor queries prior to submission with 403 Forbidden');
  const dataUnsubmitted = await resUnsubmitted.json();
  assert(dataUnsubmitted.error && dataUnsubmitted.error.includes('after quiz submission'), 'Returns clear active-quiz warning message');

  // Test 3: Attempt Submission and Post-Submission Authorization
  console.log('\n--- 3. Submission & Post-Submission Access ---');
  const submitRes = await fetch(`http://localhost:5000/api/quizzes/${quizId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: [
        { questionId: 'q1', selectedOption: 'Inheritance' }, // Wrong answer
        { questionId: 'q2', selectedOption: 'final' }         // Correct answer
      ],
      timeTaken: 45
    })
  });
  assert(submitRes.status === 200, 'Successfully submits quiz attempt');
  const submitData = await submitRes.json();
  const attemptId = submitData.attemptId;

  // Test 4: Deterministic Local Template Responses (Zero live Gemini calls)
  console.log('\n--- 4. Deterministic Local Template Responses ---');
  const templateRes = await fetch('http://localhost:5000/api/tutor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quizId,
      attemptId,
      questionId: 'q1',
      message: 'Hello tutor'
    })
  });
  assert(templateRes.status === 200, 'Returns 200 OK for deterministic greeting template');
  const templateData = await templateRes.json();
  assert(templateData.isTemplate === true, 'Greeting is resolved via local deterministic template without calling Gemini');
  assert(templateData.reply.includes('Hello'), 'Greeting reply contains standard welcoming message');

  const answerQueryRes = await fetch('http://localhost:5000/api/tutor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quizId,
      attemptId,
      questionId: 'q1',
      message: 'What is the correct answer?'
    })
  });
  assert(answerQueryRes.status === 200, 'Returns 200 OK for deterministic answer query');
  const answerQueryData = await answerQueryRes.json();
  assert(answerQueryData.isTemplate === true, 'Answer query is resolved via local template');
  assert(answerQueryData.reply.includes('Polymorphism'), 'Template returns verified correct answer accurately');

  // Test 5: Post-Submission Tutor Execution & TTL Cache Verification
  console.log('\n--- 5. Deterministic AI Tutor & TTL Cache Verification ---');
  const { aiManager } = await import('../../server/services/aiModelManager.js');
  const originalGenerate = aiManager.generateWithRetry;
  let generateCallsCount = 0;

  // Mock Gemini deterministically
  aiManager.generateWithRetry = async () => {
    generateCallsCount++;
    return {
      response: {
        text: () => 'Polymorphism allows objects to be treated as instances of their parent class while executing overridden behavior.'
      }
    };
  };

  try {
    const tutorRes1 = await fetch('http://localhost:5000/api/tutor/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quizId,
        attemptId,
        questionId: 'q1',
        message: 'Can you explain why Inheritance was wrong and Polymorphism is correct?',
        history: []
      })
    });

    assert(tutorRes1.status === 200, 'Tutor returns 200 OK on first query');
    const tutorData1 = await tutorRes1.json();
    assert(tutorData1.isCached === false, 'First query is freshly generated and cached');
    assert(generateCallsCount === 1, 'Called AI generator exactly once');

    // Second identical query must be retrieved from cache (0 new AI calls!)
    const tutorRes2 = await fetch('http://localhost:5000/api/tutor/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quizId,
        attemptId,
        questionId: 'q1',
        message: 'Can you explain why Inheritance was wrong and Polymorphism is correct?',
        history: []
      })
    });

    assert(tutorRes2.status === 200, 'Tutor returns 200 OK on cached query');
    const tutorData2 = await tutorRes2.json();
    assert(tutorData2.isCached === true, 'Second identical query returned from TTL cache');
    assert(generateCallsCount === 1, 'Zero new AI calls made; cache was utilized successfully');
    assert(tutorData2.reply === tutorData1.reply, 'Cached reply matches original generated reply');
  } finally {
    aiManager.generateWithRetry = originalGenerate;
  }

  // Cleanup
  await Quiz.findByIdAndDelete(testQuiz._id);
  await QuizAttempt.deleteMany({ quizId: testQuiz._id });
  await mongoose.disconnect();

  console.log(`\n--- Test Suite Summary: ${passedTests}/${totalTests} Passed ---`);
  if (passedTests === totalTests) {
    console.log('ALL DETERMINISTIC TUTOR TESTS PASSED SUCCESSFULLY.');
    process.exit(0);
  } else {
    console.error('SOME TESTS FAILED.');
    process.exit(1);
  }
};

run().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
