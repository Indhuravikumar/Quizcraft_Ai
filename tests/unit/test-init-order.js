import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractSourceCoverage, allocateQuestionCount } from '../../server/services/topicCoverageService.js';
import { normalizeAIError } from '../../server/services/aiErrorHandler.js';
import { classifyAIError } from '../../server/services/aiModelManager.js';

describe('Quiz Generation Initialization Order & Error Handling Regression Tests', () => {

  const sampleMaterial = `Photosynthesis is a biological process used by plants to convert light energy into chemical energy.
Section 1: Light Reactions
Light reactions occur in the thylakoid membrane where solar energy converts ADP to ATP and NADP+ to NADPH.
Section 2: Calvin Cycle
The Calvin cycle takes place in the stroma where ATP and NADPH fix carbon dioxide into glucose molecules.
Section 3: Chloroplast Structure
Chloroplasts contain chlorophyll pigments organized in photosystem complexes.`;

  it('1. Standard quiz targetCount allocation resolves correctly without initialization error', () => {
    const validatedData = {
      count: 10,
      difficulty: 'Medium',
      isAdaptive: 'false'
    };

    // Exactly mirroring app.js initialization order:
    const isAdaptive = validatedData.isAdaptive === 'true';
    assert.strictEqual(isAdaptive, false);

    const coverageAnalysis = extractSourceCoverage(sampleMaterial);
    const targetCount = isAdaptive ? 12 : validatedData.count;
    assert.strictEqual(targetCount, 10);

    const allocation = allocateQuestionCount(coverageAnalysis.sections, targetCount);
    assert.ok(Array.isArray(allocation));
    const totalAllocated = allocation.reduce((sum, a) => sum + a.targetQuestions, 0);
    assert.strictEqual(totalAllocated, 10);
  });

  it('2. Adaptive quiz targetCount allocates fixed pool of 12 questions without error', () => {
    const validatedData = {
      count: 5,
      difficulty: 'Medium',
      isAdaptive: 'true'
    };

    const isAdaptive = validatedData.isAdaptive === 'true';
    assert.strictEqual(isAdaptive, true);

    const coverageAnalysis = extractSourceCoverage(sampleMaterial);
    const targetCount = isAdaptive ? 12 : validatedData.count;
    assert.strictEqual(targetCount, 12); // Always 12 for adaptive pool

    const allocation = allocateQuestionCount(coverageAnalysis.sections, targetCount);
    assert.ok(Array.isArray(allocation));
    const totalAllocated = allocation.reduce((sum, a) => sum + a.targetQuestions, 0);
    assert.strictEqual(totalAllocated, 12);
  });

  it('3. Programming / Reference errors are NOT classified as AI Quota errors', () => {
    const refError = new ReferenceError("Cannot access 'isAdaptive' before initialization");
    const normalized = normalizeAIError(refError);

    // Must be classified as UNKNOWN_ERROR with 500 status, NEVER QUOTA_EXHAUSTED or RATE_LIMITED
    assert.strictEqual(normalized.status, 500);
    assert.strictEqual(normalized.code, 'UNKNOWN_ERROR');
    assert.notStrictEqual(normalized.code, 'QUOTA_EXHAUSTED');
    assert.strictEqual(normalized.title, 'Unexpected Issue');
    assert.ok(normalized.message.includes('Something went wrong'));
    // Ensure internal variable names or stack traces are not leaked
    assert.ok(!normalized.message.includes('isAdaptive'));
  });

  it('4. Confirmed quota exhaustion does not retry model and produces 429 QUOTA_EXHAUSTED', () => {
    const quotaErr = {
      status: 429,
      message: 'Resource exhausted: Project-wide billing quota reached for project 12345.'
    };

    const classification = classifyAIError(quotaErr, 'gemini-1.5-flash');
    assert.strictEqual(classification.type, 'PROJECT_QUOTA_EXHAUSTED');
    assert.strictEqual(classification.canFailover, false); // No failover / no retries

    const normalized = normalizeAIError(quotaErr);
    assert.strictEqual(normalized.status, 429);
    assert.strictEqual(normalized.code, 'QUOTA_EXHAUSTED');
    assert.strictEqual(normalized.title, 'AI is taking a short break');
    assert.ok(normalized.message.includes('current usage limit'));
  });

  it('5. Safe fallback indication when AI is offline or mocked for tests', () => {
    // Verifies friendly notification structure for quota exhaustion
    const mockQuotaError = new Error("We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later.");
    mockQuotaError.status = 429;
    mockQuotaError.code = 'QUOTA_EXHAUSTED';

    const normalized = normalizeAIError(mockQuotaError);
    assert.strictEqual(normalized.status, 429);
    assert.strictEqual(normalized.code, 'QUOTA_EXHAUSTED');
    assert.strictEqual(normalized.canRetry, true);
  });
});
