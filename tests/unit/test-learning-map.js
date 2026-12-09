import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('Phase 22: Explainable Learning Map Analytics & Edge Semantics Tests', () => {
  it('1. Topic stats calculates accurate counts, observations, and sufficiency threshold', () => {
    const topicStats = {
      'Java Syntax': { total: 4, correct: 3 },
      'Data Structures': { total: 2, correct: 2 },
      'Recursion': { total: 5, correct: 2 }
    };

    const evaluated = Object.keys(topicStats).map(topic => {
      const stats = topicStats[topic];
      const accuracy = Math.round((stats.correct / stats.total) * 100);
      const incorrect = stats.total - stats.correct;
      const hasSufficientEvidence = stats.total >= 3;

      let evidenceStatus = 'NEEDS_DATA';
      if (hasSufficientEvidence) {
        if (accuracy >= 80) evidenceStatus = 'STRONG';
        else if (accuracy >= 60) evidenceStatus = 'DEVELOPING';
        else evidenceStatus = 'PRACTICE';
      }

      return {
        topic,
        accuracy,
        total: stats.total,
        correct: stats.correct,
        incorrect,
        hasSufficientEvidence,
        evidenceStatus
      };
    });

    const java = evaluated.find(t => t.topic === 'Java Syntax');
    assert.strictEqual(java.accuracy, 75);
    assert.strictEqual(java.correct, 3);
    assert.strictEqual(java.incorrect, 1);
    assert.strictEqual(java.hasSufficientEvidence, true);
    assert.strictEqual(java.evidenceStatus, 'DEVELOPING');

    const ds = evaluated.find(t => t.topic === 'Data Structures');
    assert.strictEqual(ds.hasSufficientEvidence, false);
    assert.strictEqual(ds.evidenceStatus, 'NEEDS_DATA');

    const rec = evaluated.find(t => t.topic === 'Recursion');
    assert.strictEqual(rec.hasSufficientEvidence, true);
    assert.strictEqual(rec.evidenceStatus, 'PRACTICE');
  });

  it('2. Topic co-occurrence edges explicitly declare non-prerequisite relationship semantics', () => {
    const topicCooccurrence = {
      'Java Syntax|Object Oriented Programming': 3
    };

    const topicEdges = Object.keys(topicCooccurrence).map(key => {
      const [source, target] = key.split('|');
      const cooccurrences = topicCooccurrence[key];
      return {
        id: key,
        source,
        target,
        weight: cooccurrences,
        relationType: 'CO_OCCURRED',
        isPrerequisite: false,
        label: 'Related',
        explanation: `Observed together in ${cooccurrences} quiz sessions. This indicates related study material, not a strict prerequisite order.`
      };
    });

    assert.strictEqual(topicEdges.length, 1);
    assert.strictEqual(topicEdges[0].isPrerequisite, false);
    assert.strictEqual(topicEdges[0].relationType, 'CO_OCCURRED');
    assert.ok(topicEdges[0].explanation.includes('not a strict prerequisite order'));
  });

  it('3. Recommended next steps prioritizes due revision items, then insufficient data, then low accuracy', () => {
    const now = new Date();
    const past = new Date(now.getTime() - 86400000); // 1 day ago
    const future = new Date(now.getTime() + 86400000); // 1 day in future

    const revisionMap = {
      'Memory Management': {
        nextDueDate: past,
        dueReason: 'Overdue by 1 day'
      },
      'Algorithms': {
        nextDueDate: future
      }
    };

    const planTaskTopics = new Set(['Algorithms']);

    function getNextAction(topic, stats) {
      const accuracy = Math.round((stats.correct / stats.total) * 100);
      const hasSufficientEvidence = stats.total >= 3;
      const revItem = revisionMap[topic];

      if (revItem && (new Date(revItem.nextDueDate) <= new Date())) {
        return { type: 'REVISION_DUE', label: 'Spaced Recall Due' };
      }
      if (!hasSufficientEvidence) {
        return { type: 'COLLECT_DATA', label: 'Assess Topic' };
      }
      if (accuracy < 60) {
        return { type: 'PRACTICE', label: 'Practice Weak Concept' };
      }
      if (planTaskTopics.has(topic)) {
        return { type: 'PLAN_TASK', label: 'Scheduled in Study Plan' };
      }
      return { type: 'MAINTAIN', label: 'Maintain Mastery' };
    }

    // Memory Management is overdue -> REVISION_DUE
    const a1 = getNextAction('Memory Management', { total: 5, correct: 4 });
    assert.strictEqual(a1.type, 'REVISION_DUE');

    // Insufficient data (<3 total) -> COLLECT_DATA
    const a2 = getNextAction('New Topic', { total: 1, correct: 1 });
    assert.strictEqual(a2.type, 'COLLECT_DATA');

    // Weak concept (<60%) -> PRACTICE
    const a3 = getNextAction('Pointers', { total: 5, correct: 2 });
    assert.strictEqual(a3.type, 'PRACTICE');

    // In study plan -> PLAN_TASK
    const a4 = getNextAction('Algorithms', { total: 6, correct: 5 });
    assert.strictEqual(a4.type, 'PLAN_TASK');
  });
});
