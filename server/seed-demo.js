import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Quiz from './models/Quiz.js';
import QuizAttempt from './models/QuizAttempt.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/quizcraft';

const seedData = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB.');

    // 1. Cleanup any existing Demo data
    const demoQuizzes = await Quiz.find({ title: { $regex: '^DEMO_MODE:' } });
    const demoQuizIds = demoQuizzes.map(q => q._id);
    
    await QuizAttempt.deleteMany({ quizId: { $in: demoQuizIds } });
    await Quiz.deleteMany({ _id: { $in: demoQuizIds } });
    
    console.log('Cleared existing DEMO_MODE records.');

    // Check if we just want to clean up
    if (process.argv.includes('--clean')) {
      console.log('Cleanup complete. Exiting.');
      process.exit(0);
    }

    // 2. Create Demo Quiz 1 - Biology
    const biologyQuiz = new Quiz({
      title: 'DEMO_MODE: Cell Biology',
      difficulty: 'Medium',
      isAdaptive: false,
      questions: [
        {
          id: 'bio-q1',
          question: 'What is the primary function of mitochondria?',
          options: ['Photosynthesis', 'Cellular respiration', 'Protein synthesis', 'Lipid storage'],
          correctAnswer: 'Cellular respiration',
          explanation: 'Mitochondria generate most of the chemical energy needed to power the cell.',
          topic: 'Cell Biology',
          difficulty: 'Medium'
        },
        {
          id: 'bio-q2',
          question: 'Which organelle is known as the control center of the cell?',
          options: ['Nucleus', 'Ribosome', 'Golgi apparatus', 'Lysosome'],
          correctAnswer: 'Nucleus',
          explanation: 'The nucleus contains the cell\'s DNA and coordinates activities like growth and reproduction.',
          topic: 'Cell Biology',
          difficulty: 'Easy'
        },
        {
          id: 'bio-q3',
          question: 'What process do plants use to convert light energy into chemical energy?',
          options: ['Respiration', 'Transpiration', 'Photosynthesis', 'Fermentation'],
          correctAnswer: 'Photosynthesis',
          explanation: 'Photosynthesis occurs in chloroplasts and produces oxygen and glucose.',
          topic: 'Photosynthesis',
          difficulty: 'Medium'
        }
      ]
    });
    await biologyQuiz.save();

    // 3. Create Demo Quiz 2 - Genetics (to build graph relationships)
    const geneticsQuiz = new Quiz({
      title: 'DEMO_MODE: Genetics & DNA',
      difficulty: 'Hard',
      isAdaptive: true,
      questions: [
        {
          id: 'gen-q1',
          question: 'What is the shape of a DNA molecule?',
          options: ['Single helix', 'Double helix', 'Triple helix', 'Quadruple helix'],
          correctAnswer: 'Double helix',
          explanation: 'DNA consists of two strands winding around each other like a twisted ladder.',
          topic: 'Genetics',
          difficulty: 'Easy'
        },
        {
          id: 'gen-q2',
          question: 'Where is DNA primarily found in a eukaryotic cell?',
          options: ['Cytoplasm', 'Nucleus', 'Mitochondria', 'Endoplasmic Reticulum'],
          correctAnswer: 'Nucleus',
          explanation: 'Most DNA is located in the cell nucleus, where it forms chromosomes.',
          topic: 'Cell Biology', // Overlap to create graph edge!
          difficulty: 'Medium'
        }
      ]
    });
    await geneticsQuiz.save();

    // 4. Create Attempts
    
    // Attempt 1: Biology (Got 1 wrong) - 2 days ago
    const date1 = new Date();
    date1.setDate(date1.getDate() - 2);
    const attempt1 = new QuizAttempt({
      quizId: biologyQuiz._id,
      score: 2,
      percentage: 67,
      timeTaken: 120,
      points: 20,
      isPractice: false,
      createdAt: date1,
      answers: [
        { questionId: 'bio-q1', selectedOption: 'Cellular respiration', isCorrect: true },
        { questionId: 'bio-q2', selectedOption: 'Ribosome', isCorrect: false }, // Mistake
        { questionId: 'bio-q3', selectedOption: 'Photosynthesis', isCorrect: true }
      ]
    });
    await attempt1.save();

    // Attempt 2: Biology Practice (Got all right) - 1 day ago
    const date2 = new Date();
    date2.setDate(date2.getDate() - 1);
    const attempt2 = new QuizAttempt({
      quizId: biologyQuiz._id,
      score: 3,
      percentage: 100,
      timeTaken: 90,
      points: 30,
      isPractice: true, // Should not impact formal trends
      createdAt: date2,
      answers: [
        { questionId: 'bio-q1', selectedOption: 'Cellular respiration', isCorrect: true },
        { questionId: 'bio-q2', selectedOption: 'Nucleus', isCorrect: true },
        { questionId: 'bio-q3', selectedOption: 'Photosynthesis', isCorrect: true }
      ]
    });
    await attempt2.save();

    // Attempt 3: Genetics (Got 1 right, 1 wrong) - Today
    const date3 = new Date();
    const attempt3 = new QuizAttempt({
      quizId: geneticsQuiz._id,
      score: 1,
      percentage: 50,
      timeTaken: 60,
      points: 10,
      isPractice: false,
      createdAt: date3,
      answers: [
        { questionId: 'gen-q1', selectedOption: 'Single helix', isCorrect: false }, // Mistake
        { questionId: 'gen-q2', selectedOption: 'Nucleus', isCorrect: true }
      ]
    });
    await attempt3.save();

    console.log('Demo data seeded successfully!');
    console.log('- Topics covered: Cell Biology, Photosynthesis, Genetics');
    console.log('- Graph edges should show Cell Biology related to Genetics and Photosynthesis');
    console.log('- To remove this data later, run: node seed-demo.js --clean');
    process.exit(0);

  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
};

seedData();
