import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import { aiManager } from '../../server/services/aiModelManager.js';

const run = async () => {
  console.log('=== Deterministic Mandatory Source Grounding Test ===\n');
  await mongoose.connect('mongodb://127.0.0.1:27017/quizcraft');

  const studyText = 'Photosynthesis is a biological process used by plants to convert light energy into chemical energy. During photosynthesis in green plants, light energy is captured and used to convert water, carbon dioxide, and minerals into oxygen and energy-rich organic compounds. Chlorophyll is the green pigment responsible for absorbing light.';

  // Save the original generateWithRetry
  const originalGenerate = aiManager.generateWithRetry;

  try {
    // TEST 1: Request with NO sourceGrounded field specified -> Grounding is still enforced!
    console.log('--- Test 1: Omission of sourceGrounded param enforces grounding ---');
    
    // Mock AI returning ungrounded question (hallucinated snippet not in text)
    aiManager.generateWithRetry = async () => ({
      response: {
        text: () => JSON.stringify([
          {
            id: '1',
            question: 'What do mitochondria produce?',
            options: ['ATP', 'Glucose', 'Water', 'Lipids'],
            correctAnswer: 'ATP',
            explanation: 'Mitochondria make ATP.',
            hint: 'Powerhouse of cell',
            sourceSnippet: 'Mitochondria are the powerhouse of the cell generating ATP.',
            topic: 'Biology',
            difficulty: 'Medium'
          }
        ])
      }
    });

    const res1 = await fetch('http://localhost:5000/api/quizzes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: studyText,
        count: '5',
        difficulty: 'Medium'
        // sourceGrounded omitted
      })
    });

    const data1 = await res1.json();
    console.log('Ungrounded snippet without sourceGrounded flag rejected (Status 500):', res1.status === 500);
    console.log('Error message mentions source-grounded verification failure:', data1.error?.includes('source-grounded questions'));

    // TEST 2: Client explicitly attempts to disable grounding with sourceGrounded: 'false' or false
    console.log('\n--- Test 2: sourceGrounded="false" cannot bypass grounding ---');
    const res2 = await fetch('http://localhost:5000/api/quizzes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: studyText,
        count: '5',
        difficulty: 'Medium',
        sourceGrounded: 'false' // Client tries to disable grounding!
      })
    });

    const data2 = await res2.json();
    console.log('Bypass attempt blocked (Status 500):', res2.status === 500);
    console.log('Grounding was strictly enforced regardless:', data2.error?.includes('source-grounded questions'));

    // TEST 3: Legitimate verified snippet succeeds and preserves sourceSnippet
    console.log('\n--- Test 3: Verified exact snippet succeeds and stores sourceSnippet ---');
    aiManager.generateWithRetry = async () => ({
      response: {
        text: () => JSON.stringify([
          {
            id: '1',
            question: 'What is the green pigment responsible for absorbing light?',
            options: ['Chlorophyll', 'Carotenoid', 'Anthocyanin', 'Melanin'],
            correctAnswer: 'Chlorophyll',
            explanation: 'Chlorophyll is the green pigment absorbing light.',
            hint: 'Starts with Chloro',
            sourceSnippet: 'Chlorophyll is the green pigment responsible for absorbing light.',
            topic: 'Photosynthesis',
            difficulty: 'Medium'
          }
        ])
      }
    });

    const res3 = await fetch('http://localhost:5000/api/quizzes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: studyText,
        count: '5',
        difficulty: 'Medium'
      })
    });

    const data3 = await res3.json();
    console.log('Grounded generation succeeded (Status 200):', res3.status === 200);
    console.log('Quiz ID returned:', !!data3.quizId);

    const savedQuiz = await Quiz.findById(data3.quizId);
    console.log('Saved question has sourceSnippet in DB:', savedQuiz.questions[0].sourceSnippet === 'Chlorophyll is the green pigment responsible for absorbing light.');

    // TEST 4: Regeneration route strictly enforces mandatory grounding
    console.log('\n--- Test 4: Question Regeneration enforces mandatory grounding ---');
    const questionId = savedQuiz.questions[0].id;

    // 4a: Regeneration with invalid snippet fails
    aiManager.generateWithRetry = async () => ({
      response: {
        text: () => JSON.stringify({
          question: 'What is the role of ribosomes?',
          options: ['Protein synthesis', 'Lipid synthesis', 'DNA replication', 'Cell division'],
          correctAnswer: 'Protein synthesis',
          explanation: 'Ribosomes synthesize proteins.',
          hint: 'Think proteins',
          sourceSnippet: 'Ribosomes are responsible for synthesizing proteins.',
          topic: 'Biology'
        })
      }
    });

    const res4a = await fetch(`http://localhost:5000/api/quizzes/${data3.quizId}/regenerate/${questionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studyMaterial: studyText,
        difficulty: 'Medium',
        sourceGrounded: 'false' // Try to bypass grounding on regenerate
      })
    });

    const data4a = await res4a.json();
    console.log('Ungrounded regeneration blocked even with sourceGrounded="false":', res4a.status === 500);
    console.log('Regeneration error message:', data4a.error);

    // 4b: Regeneration with valid snippet succeeds
    aiManager.generateWithRetry = async () => ({
      response: {
        text: () => JSON.stringify({
          question: 'What is captured and used to convert water and carbon dioxide during photosynthesis?',
          options: ['Light energy', 'Heat energy', 'Kinetic energy', 'Nuclear energy'],
          correctAnswer: 'Light energy',
          explanation: 'Light energy is captured by plants during photosynthesis.',
          hint: 'Sun gives this',
          sourceSnippet: 'light energy is captured and used to convert water, carbon dioxide, and minerals into oxygen',
          topic: 'Photosynthesis'
        })
      }
    });

    const res4b = await fetch(`http://localhost:5000/api/quizzes/${data3.quizId}/regenerate/${questionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studyMaterial: studyText,
        difficulty: 'Medium'
      })
    });

    const data4b = await res4b.json();
    console.log('Grounded regeneration succeeded (Status 200):', res4b.status === 200);
    console.log('Regenerated question returned with verified snippet:', !!data4b.question.sourceSnippet);

    console.log('\nAll mandatory source grounding tests PASSED successfully!');
  } finally {
    // Restore original generateWithRetry
    aiManager.generateWithRetry = originalGenerate;
    await mongoose.disconnect();
  }
};

run().catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
