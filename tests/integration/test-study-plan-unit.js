import mongoose from 'mongoose';
import Quiz from '../../server/models/Quiz.js';
import QuizAttempt from '../../server/models/QuizAttempt.js';
import StudyPlan from '../../server/models/StudyPlan.js';
import { calculateDeterministicPriorities, generatePlanTasks } from '../../server/app.js';
import { MIN_EVIDENCE_THRESHOLD } from '../../server/services/analyticsService.js';
import { aiManager } from '../../server/services/aiModelManager.js';

// Explicitly mock aiManager to ensure 0 live Gemini API calls during tests
aiManager.generateWithRetry = async () => {
  // Return mocked tasks or trigger fallback deterministically
  throw new Error('MOCK_TEST_NO_LIVE_CALLS: Fallback to deterministic planner activated');
};

const run = async () => {
  console.log('=== Starting Phase 20: Deterministic Unit & Regression Test Suite (Zero Live API Calls) ===\n');
  await mongoose.connect('mongodb://127.0.0.1:27017/quizcraft');

  let passedTests = 0;
  let totalTests = 0;

  const assert = (condition, description) => {
    totalTests++;
    if (condition) {
      console.log(`[PASS] ${description}`);
      passedTests++;
    } else {
      console.error(`[FAIL] ${description}`);
      throw new Error(`Assertion failed: ${description}`);
    }
  };

  try {
    // -------------------------------------------------------------
    // Part 1: Seed Data - Unrelated React Quiz & Java OOP Quiz
    // -------------------------------------------------------------
    console.log('--- 1. Seeding Mock Quizzes & Attempts ---');

    // React Quiz with 0% accuracy on "Event Handling & Listener Architecture"
    const reactQuiz = new Quiz({
      title: 'Introduction to React Quiz',
      difficulty: 'Medium',
      isAdaptive: false,
      sourceMaterial: 'React components manage state and effects. Event handling in React uses synthetic events and listener architecture.',
      questions: [
        {
          id: 'rq1',
          question: 'How do synthetic events work in React?',
          options: ['Direct DOM binding', 'Event delegation at root', 'Global window events', 'Thread pooling'],
          correctAnswer: 'Event delegation at root',
          explanation: 'React delegates synthetic events.',
          topic: 'Event Handling & Listener Architecture',
          difficulty: 'Medium'
        },
        {
          id: 'rq2',
          question: 'How to prevent default action in React event handling?',
          options: ['return false', 'e.preventDefault()', 'e.stopPropagation()', 'e.cancel()'],
          correctAnswer: 'e.preventDefault()',
          explanation: 'Must call e.preventDefault explicitly.',
          topic: 'Event Handling & Listener Architecture',
          difficulty: 'Medium'
        },
        {
          id: 'rq3',
          question: 'Which prop passes an event handler to a button?',
          options: ['click', 'onclick', 'onClick', 'onPress'],
          correctAnswer: 'onClick',
          explanation: 'React uses camelCase onClick.',
          topic: 'Event Handling & Listener Architecture',
          difficulty: 'Easy'
        }
      ]
    });
    await reactQuiz.save();

    // Student attempted React Quiz and scored 0% on "Event Handling & Listener Architecture"
    const reactAttempt = new QuizAttempt({
      quizId: reactQuiz._id,
      answers: [
        { questionId: 'rq1', selectedOption: 'Thread pooling', isCorrect: false },
        { questionId: 'rq2', selectedOption: 'return false', isCorrect: false },
        { questionId: 'rq3', selectedOption: 'onclick', isCorrect: false }
      ],
      score: 0,
      percentage: 0,
      timeTaken: 90,
      points: 0
    });
    await reactAttempt.save();

    // Java Core OOP Quiz with questions on "Inheritance" (scored 100% on 3 questions)
    // and "Constructors" (scored 0% on 1 question - below MIN_EVIDENCE_THRESHOLD)
    const javaQuiz = new Quiz({
      title: 'Java Core OOP Assessment',
      difficulty: 'Medium',
      isAdaptive: false,
      sourceMaterial: 'Java OOP features include Classes, Objects, Inheritance, and Polymorphism.',
      questions: [
        {
          id: 'jq1',
          question: 'Which keyword is used for inheritance in Java?',
          options: ['implements', 'extends', 'inherits', 'instanceof'],
          correctAnswer: 'extends',
          explanation: 'Java uses extends keyword for inheritance.',
          topic: 'Inheritance',
          difficulty: 'Easy'
        },
        {
          id: 'jq2',
          question: 'Can a class extend multiple classes in Java?',
          options: ['Yes', 'No', 'Only with abstract classes', 'Only in Java 8+'],
          correctAnswer: 'No',
          explanation: 'Java supports single class inheritance.',
          topic: 'Inheritance',
          difficulty: 'Medium'
        },
        {
          id: 'jq3',
          question: 'What is the superclass of all classes in Java?',
          options: ['Object', 'Class', 'Root', 'Base'],
          correctAnswer: 'Object',
          explanation: 'java.lang.Object is the root superclass.',
          topic: 'Inheritance',
          difficulty: 'Easy'
        },
        {
          id: 'jq4',
          question: 'What is the default constructor?',
          options: ['No-arg constructor', 'Parameterized', 'Static constructor', 'Final constructor'],
          correctAnswer: 'No-arg constructor',
          explanation: 'Default constructor has no parameters.',
          topic: 'Constructors',
          difficulty: 'Easy'
        }
      ]
    });
    await javaQuiz.save();

    const javaAttempt = new QuizAttempt({
      quizId: javaQuiz._id,
      answers: [
        { questionId: 'jq1', selectedOption: 'extends', isCorrect: true },
        { questionId: 'jq2', selectedOption: 'No', isCorrect: true },
        { questionId: 'jq3', selectedOption: 'Object', isCorrect: true },
        { questionId: 'jq4', selectedOption: 'Parameterized', isCorrect: false } // missed Constructors
      ],
      score: 3,
      percentage: 75,
      timeTaken: 120,
      points: 30
    });
    await javaAttempt.save();

    console.log('[PASS] Seeded React and Java mock quiz attempts in database');

    // -------------------------------------------------------------
    // Part 2: Deterministic Topic Priority & Relevance Calculation
    // -------------------------------------------------------------
    console.log('\n--- 2. Topic Priority & Evidence Attribution Tests ---');

    const javaGoal = 'Master Java OOP, Inheritance, Polymorphism, and Exception Handling';
    const focusTopics = [
      'Classes',
      'Objects',
      'Constructors',
      'Inheritance',
      'Polymorphism',
      'Encapsulation',
      'Abstraction',
      'Exception Handling'
    ];
    // Both quizzes linked as source quizzes
    const linkedQuizIds = [reactQuiz._id, javaQuiz._id];

    const priorities = await calculateDeterministicPriorities(focusTopics, javaGoal, linkedQuizIds);

    // Assertion 1: Unrelated React topic must NOT appear in primary priorities
    const eventHandlingPriority = priorities.find(p => p.topic.toLowerCase().includes('event handling'));
    assert(
      !eventHandlingPriority,
      'React "Event Handling & Listener Architecture" is NOT present in Java plan priorities'
    );

    // Assertion 2: All requested focus topics are preserved in the priorities
    const focusTopicsPresent = focusTopics.every(ft => 
      priorities.some(p => p.topic.toLowerCase() === ft.toLowerCase())
    );
    assert(focusTopicsPresent, 'All 8 user-requested Java focus topics are preserved in topicPriorities');

    // Assertion 3: Java Inheritance has 3 verified questions -> hasSufficientData: true, 100% accuracy, maintenance
    const inheritancePriority = priorities.find(p => p.topic.toLowerCase() === 'inheritance');
    assert(inheritancePriority !== undefined, 'Inheritance priority exists');
    assert(inheritancePriority.hasSufficientData === true, 'Inheritance recognized as having sufficient data (3 questions >= threshold)');
    assert(inheritancePriority.accuracy === 100, 'Inheritance accurately computed 100% accuracy');
    assert(inheritancePriority.priority === 'maintenance', 'Inheritance assigned maintenance priority');

    // Assertion 4: Constructors has 1 question attempt -> hasSufficientData: false (below MIN_EVIDENCE_THRESHOLD)
    const constructorsPriority = priorities.find(p => p.topic.toLowerCase() === 'constructors');
    assert(constructorsPriority !== undefined, 'Constructors priority exists');
    assert(constructorsPriority.hasSufficientData === false, 'Constructors has hasSufficientData: false (< 3 questions)');
    assert(constructorsPriority.attemptsCount === 1, 'Constructors records exact attempt count of 1');
    assert(
      constructorsPriority.reason.includes('Needs baseline assessment'),
      'Constructors reason indicates "Needs baseline assessment"'
    );

    // Assertion 5: Classes has 0 question attempts -> hasSufficientData: false, Needs baseline assessment
    const classesPriority = priorities.find(p => p.topic.toLowerCase() === 'classes');
    assert(classesPriority !== undefined, 'Classes priority exists');
    assert(classesPriority.hasSufficientData === false, 'Classes has hasSufficientData: false (0 attempts)');
    assert(
      classesPriority.reason.includes('Needs baseline assessment'),
      'Classes reason indicates "Needs baseline assessment"'
    );

    // -------------------------------------------------------------
    // Part 3: Task Generation Scope & Budget Verification
    // -------------------------------------------------------------
    console.log('\n--- 3. Task Generation Scope & Budget Verification ---');

    const generatedTasks = await generatePlanTasks({
      goal: javaGoal,
      dailyMinutes: 45,
      studyDays: ['Monday', 'Tuesday', 'Wednesday'],
      topicPriorities: priorities,
      sourceExcerpts: '',
      examDateStr: null
    });

    // Assertion 6: Generated tasks must NOT contain React or Event Handling
    const hasEventHandlingInTasks = generatedTasks.some(t => 
      t.topic.toLowerCase().includes('event handling') ||
      t.title.toLowerCase().includes('event handling') ||
      t.instructions.toLowerCase().includes('event handling')
    );
    assert(!hasEventHandlingInTasks, 'No generated task references React or Event Handling');

    // Assertion 7: Every task must belong to one of the user-requested focus topics
    const allowedFocusTopicsLower = focusTopics.map(t => t.toLowerCase());
    const allTasksInScope = generatedTasks.every(t => 
      allowedFocusTopicsLower.some(ft => t.topic.toLowerCase().includes(ft) || ft.includes(t.topic.toLowerCase()))
    );
    assert(allTasksInScope, 'Every generated task topic strictly belongs to the user-requested Java focus topics');

    // Assertion 8: Daily duration budget sums exactly to 45 minutes for each day
    ['Monday', 'Tuesday', 'Wednesday'].forEach(day => {
      const dayTasks = generatedTasks.filter(t => t.day === day);
      const totalDuration = dayTasks.reduce((sum, t) => sum + t.estimatedDuration, 0);
      assert(
        totalDuration === 45,
        `${day} task durations sum to exactly 45 minutes (Actual: ${totalDuration}m)`
      );
    });

    // -------------------------------------------------------------
    // Part 4: StudyPlan Persistence, Budget Enforcement & Regeneration
    // -------------------------------------------------------------
    console.log('\n--- 4. StudyPlan Persistence, Budget Enforcement & Regeneration ---');

    const plan = new StudyPlan({
      title: 'Java OOP Study Plan',
      goal: javaGoal,
      dailyMinutes: 45,
      studyDays: ['Monday', 'Tuesday', 'Wednesday'],
      focusTopics,
      sourceQuizIds: linkedQuizIds,
      topicPriorities: priorities,
      tasks: generatedTasks
    });
    await plan.save();

    // Mark first task completed
    const firstTask = plan.tasks[0];
    firstTask.completed = true;
    firstTask.completedAt = new Date();
    await plan.save();

    // Simulate regeneration preserving completed tasks with per-day budget cap
    const completedTasks = plan.tasks.filter(t => t.completed);
    const updatedPriorities = await calculateDeterministicPriorities(plan.focusTopics, plan.goal, plan.sourceQuizIds);
    const freshTasks = await generatePlanTasks({
      goal: plan.goal,
      dailyMinutes: plan.dailyMinutes,
      studyDays: plan.studyDays,
      topicPriorities: updatedPriorities,
      sourceExcerpts: '',
      examDateStr: null
    });

    const completedTitles = new Set(completedTasks.map(t => t.title.toLowerCase()));
    const dailyUsedMinutes = {};
    completedTasks.forEach(ct => {
      if (ct.day) {
        dailyUsedMinutes[ct.day] = (dailyUsedMinutes[ct.day] || 0) + (ct.estimatedDuration || 0);
      }
    });

    const uncompletedAllocatedTasks = [];
    for (const freshTask of freshTasks) {
      if (completedTitles.has(freshTask.title.toLowerCase())) continue;
      const targetDay = freshTask.day;
      const currentDayTotal = (dailyUsedMinutes[targetDay] || 0);
      const taskDur = freshTask.estimatedDuration || 0;

      if (currentDayTotal + taskDur <= plan.dailyMinutes) {
        dailyUsedMinutes[targetDay] = currentDayTotal + taskDur;
        uncompletedAllocatedTasks.push(freshTask);
      } else {
        const alternativeDay = (plan.studyDays || []).find(d => ((dailyUsedMinutes[d] || 0) + taskDur) <= plan.dailyMinutes);
        if (alternativeDay) {
          dailyUsedMinutes[alternativeDay] = (dailyUsedMinutes[alternativeDay] || 0) + taskDur;
          uncompletedAllocatedTasks.push({
            ...freshTask,
            day: alternativeDay
          });
        }
      }
    }

    plan.tasks = [...completedTasks, ...uncompletedAllocatedTasks];
    plan.topicPriorities = updatedPriorities;
    await plan.save();

    const reloadedPlan = await StudyPlan.findById(plan._id);
    const preservedTask = reloadedPlan.tasks.find(t => t.id === firstTask.id);
    assert(
      preservedTask && preservedTask.completed === true,
      'Completed task was preserved without duplication during plan regeneration'
    );

    // Verify after regeneration that no day exceeds 45m
    const daysAfterRegen = {};
    reloadedPlan.tasks.forEach(t => {
      daysAfterRegen[t.day] = (daysAfterRegen[t.day] || 0) + t.estimatedDuration;
    });
    Object.keys(daysAfterRegen).forEach(day => {
      assert(
        daysAfterRegen[day] <= 45,
        `Regeneration strictly enforces budget on ${day}: ${daysAfterRegen[day]}m <= 45m`
      );
    });

    // -------------------------------------------------------------
    // Part 5: Tree and DP Goal Coverage Regression Test
    // -------------------------------------------------------------
    console.log('\n--- 5. Tree and DP Goal Coverage Regression Test ---');
    const treeDpGoal = 'Master Tree and DP Algorithms';
    const treeDpPriorities = await calculateDeterministicPriorities(
      ['Binary Search Trees', 'Graph Algorithms'],
      treeDpGoal,
      []
    );

    // Check that Dynamic Programming or DP is retained in topic priorities
    const hasDpInPriorities = treeDpPriorities.some(p => 
      p.topic.toLowerCase().includes('dp') || p.topic.toLowerCase().includes('dynamic programming')
    );
    assert(hasDpInPriorities, 'Goal containing "Tree and DP Algorithms" preserves DP in topic priorities');

    const hasTreeInPriorities = treeDpPriorities.some(p => 
      p.topic.toLowerCase().includes('tree') || p.topic.toLowerCase().includes('binary search tree')
    );
    assert(hasTreeInPriorities, 'Goal containing "Tree and DP Algorithms" preserves Tree concepts in topic priorities');

    const treeDpTasks = await generatePlanTasks({
      goal: treeDpGoal,
      dailyMinutes: 45,
      studyDays: ['Monday', 'Wednesday', 'Friday'],
      topicPriorities: treeDpPriorities,
      sourceExcerpts: '',
      examDateStr: null
    });

    const hasDpInTasks = treeDpTasks.some(t => 
      t.topic.toLowerCase().includes('dp') || t.topic.toLowerCase().includes('dynamic programming') ||
      t.title.toLowerCase().includes('dp') || t.title.toLowerCase().includes('dynamic programming')
    );
    assert(hasDpInTasks, 'Generated schedule includes DP tasks covering the study goal');

    // -------------------------------------------------------------
    // Part 6: Defensive Schema Validation (Invalid Budget Rejection)
    // -------------------------------------------------------------
    console.log('\n--- 6. Defensive Schema Validation ---');
    let rejectedInvalidSchedule = false;
    try {
      const invalidPlan = new StudyPlan({
        title: 'Overbudget Plan',
        goal: 'Testing Schema Validation',
        dailyMinutes: 45,
        studyDays: ['Monday'],
        tasks: [
          {
            id: 'bad-1',
            day: 'Monday',
            title: 'Task 1',
            topic: 'Testing',
            instructions: 'Do work',
            estimatedDuration: 22,
            reason: 'Test'
          },
          {
            id: 'bad-2',
            day: 'Monday',
            title: 'Task 2',
            topic: 'Testing',
            instructions: 'Do work',
            estimatedDuration: 22,
            reason: 'Test'
          },
          {
            id: 'bad-3',
            day: 'Monday',
            title: 'Task 3',
            topic: 'Testing',
            instructions: 'Do work',
            estimatedDuration: 23, // Total 67m > 45m
            reason: 'Test'
          }
        ]
      });
      await invalidPlan.save();
    } catch (validationErr) {
      rejectedInvalidSchedule = validationErr.message.includes('Daily study budget exceeded');
    }
    assert(rejectedInvalidSchedule, 'Defensive schema hook rejects over-budget schedule (67m > 45m)');

    // Cleanup all test documents
    await Quiz.findByIdAndDelete(reactQuiz._id);
    await QuizAttempt.findByIdAndDelete(reactAttempt._id);
    await Quiz.findByIdAndDelete(javaQuiz._id);
    await QuizAttempt.findByIdAndDelete(javaAttempt._id);
    await StudyPlan.findByIdAndDelete(plan._id);

    console.log(`\n=== Phase 20 Deterministic Test Suite: ${passedTests}/${totalTests} Passed ===`);
    if (passedTests === totalTests) {
      console.log('ALL PHASE 20 TOPIC RELEVANCE & ATTRIBUTION TESTS PASSED SUCCESSFULLY.');
      await mongoose.disconnect();
      process.exit(0);
    } else {
      console.error('TEST FAILURES DETECTED.');
      await mongoose.disconnect();
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal test error:', err);
    await mongoose.disconnect();
    process.exit(1);
  }
};

run();
