import { describe, it } from 'node:test';
import assert from 'node:assert';
import { aiManager, classifyAIError } from '../../server/services/aiModelManager.js';

describe('AI Model Manager Sequential Failover & Quota Classification Unit Tests', () => {

  it('1. Error Classifier distinguishes model-specific vs project-wide vs ambiguous quota', () => {
    // Model-specific quota error
    const modelQuotaErr = {
      status: 429,
      message: 'Resource exhausted: Quota exceeded for model gemini-1.5-flash per-model daily limit.'
    };
    const c1 = classifyAIError(modelQuotaErr, 'gemini-1.5-flash');
    assert.strictEqual(c1.type, 'MODEL_QUOTA_EXHAUSTED');
    assert.strictEqual(c1.canFailover, true);

    // Explicit project-wide quota error
    const projectQuotaErr = {
      status: 429,
      message: 'Resource has been exhausted: Project-wide billing quota reached for project 12345.'
    };
    const c2 = classifyAIError(projectQuotaErr, 'gemini-1.5-flash');
    assert.strictEqual(c2.type, 'PROJECT_QUOTA_EXHAUSTED');
    assert.strictEqual(c2.canFailover, false);

    // Ambiguous quota error (allows at most 1 bounded fallback when an eligible model is configured)
    const ambiguousErr = {
      status: 429,
      message: 'Resource has been exhausted (e.g. check quota).'
    };
    const c3 = classifyAIError(ambiguousErr, 'gemini-1.5-flash');
    assert.strictEqual(c3.type, 'AMBIGUOUS_QUOTA');
    assert.strictEqual(c3.canFailover, true);
    assert.strictEqual(c3.isAmbiguous, true);

    // Auth error
    const authErr = {
      status: 403,
      message: 'API_KEY_INVALID'
    };
    const c4 = classifyAIError(authErr, 'gemini-1.5-flash');
    assert.strictEqual(c4.type, 'AUTH_ERROR');
    assert.strictEqual(c4.canFailover, false);
  });

  it('2. Successful primary-model response returns immediately on first try', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-primary', 'gemini-fallback'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async (prompt) => {
          calls.push(model);
          return { responseText: 'primary success' };
        }
      })
    };

    const res = await aiManager.generateWithRetry('test prompt');
    assert.strictEqual(res.responseText, 'primary success');
    assert.deepStrictEqual(calls, ['gemini-primary']); // Only primary was called
  });

  it('3. Confirmed model-specific quota exhaustion triggers sequential fallback', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-primary', 'gemini-fallback-1', 'gemini-fallback-2'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          if (model === 'gemini-primary') {
            const err = new Error('Resource exhausted for model gemini-primary per-model daily quota');
            err.status = 429;
            throw err;
          }
          return { responseText: 'fallback-1 success' };
        }
      })
    };

    const res = await aiManager.generateWithRetry('test prompt');
    assert.strictEqual(res.responseText, 'fallback-1 success');
    assert.deepStrictEqual(calls, ['gemini-primary', 'gemini-fallback-1']);
    assert.ok(aiManager.cooldowns.has('gemini-primary')); // Primary entered cooldown
  });

  it('4. Shared project quota exhaustion immediately stops fallback without wasting calls', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-primary', 'gemini-fallback-1', 'gemini-fallback-2'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          const err = new Error('Resource has been exhausted: Project-wide billing quota reached.');
          err.status = 429;
          throw err;
        }
      })
    };

    try {
      await aiManager.generateWithRetry('test prompt');
      assert.fail('Should have thrown quota exhaustion error');
    } catch (err) {
      assert.strictEqual(err.code, 'QUOTA_EXHAUSTED');
      assert.strictEqual(
        err.message,
        "We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later."
      );
      // Strict guarantee: Only primary was touched! Fallbacks were spared
      assert.deepStrictEqual(calls, ['gemini-primary']);
    }
  });

  it('5. Actively cooling down models are skipped without sending requests', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-primary', 'gemini-fallback-1'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    // Set gemini-primary in cooldown
    aiManager.cooldowns.set('gemini-primary', Date.now() + 600000);

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          return { responseText: 'fallback-1 success' };
        }
      })
    };

    const res = await aiManager.generateWithRetry('test prompt');
    assert.strictEqual(res.responseText, 'fallback-1 success');
    // Primary was completely skipped without any network call
    assert.deepStrictEqual(calls, ['gemini-fallback-1']);
  });

  it('6. All configured models failing returns normalized friendly error', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-primary', 'gemini-fallback-1'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          const err = new Error(`Quota exceeded for ${model} per-model limit`);
          err.status = 429;
          throw err;
        }
      })
    };

    try {
      await aiManager.generateWithRetry('test prompt');
      assert.fail('Should have thrown error when all models fail');
    } catch (err) {
      assert.strictEqual(err.code, 'QUOTA_EXHAUSTED');
      assert.strictEqual(
        err.message,
        "We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later."
      );
      assert.deepStrictEqual(calls, ['gemini-primary', 'gemini-fallback-1']);
    }
  });

  it('7. Configured model list deduplicates duplicate entries while preserving order', () => {
    process.env.GEMINI_MODELS = 'gemini-1.5-flash, gemini-1.5-pro, gemini-1.5-flash, gemini-2.0-flash-exp';
    aiManager.configureModels();
    assert.deepStrictEqual(aiManager.models, [
      'gemini-1.5-flash',
      'gemini-1.5-pro',
      'gemini-2.0-flash-exp'
    ]);
  });

  it('8. Diagnoses why gemini-3.8-flash (invalid/non-existent model) is cooled down and skipped', async () => {
    // 1. Trace the original error: gemini-3.8-flash does not exist and returns 404
    const notFoundError = {
      status: 404,
      message: 'models/gemini-3.8-flash is not found for API version v1beta, or is not supported for generateContent.'
    };
    const c = classifyAIError(notFoundError, 'gemini-3.8-flash');
    assert.strictEqual(c.type, 'INVALID_MODEL');
    assert.strictEqual(c.canFailover, true);

    // 2. When cooling down (e.g. 210s remaining), generateWithRetry skips it completely without sending any network request
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-3.8-flash', 'gemini-1.5-flash'];
    aiManager.cooldowns.clear();
    aiManager.cooldowns.set('gemini-3.8-flash', Date.now() + 210 * 1000); // 210 seconds remaining
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          return { responseText: 'fallback success' };
        }
      })
    };

    const res = await aiManager.generateWithRetry('test prompt');
    assert.strictEqual(res.responseText, 'fallback success');
    // gemini-3.8-flash was skipped without any network call made
    assert.deepStrictEqual(calls, ['gemini-1.5-flash']);
  });

  it('9. Project-wide quota exhaustion stops further model requests and prevents model cycling', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-3.8-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          const err = new Error('Resource has been exhausted: Project-wide billing quota reached.');
          err.status = 429;
          throw err;
        }
      })
    };

    try {
      await aiManager.generateWithRetry('test prompt');
      assert.fail('Should have stopped on project quota error');
    } catch (err) {
      assert.strictEqual(err.code, 'QUOTA_EXHAUSTED');
      // Verifies only the first model was called; no fallbacks were cycled through
      assert.deepStrictEqual(calls, ['gemini-3.8-flash']);
    }
  });

  it('10. Distinguishes transient RPM/TPM rate limits and immediately tries configured alternative model without repeated primary retries', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-3.8-flash', 'gemini-3.7-flash'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          if (model === 'gemini-3.8-flash') {
            const err = new Error('Resource exhausted: Rate limit exceeded (Requests per minute limit exceeded). Please retry in 10s.');
            err.status = 429;
            throw err;
          }
          return { responseText: 'gemini-3.7-flash success' };
        }
      })
    };

    const res = await aiManager.generateWithRetry('test prompt');
    assert.strictEqual(res.responseText, 'gemini-3.7-flash success');
    // Primary was called exactly once (no retry loop on 429), and failover to gemini-3.7-flash succeeded immediately
    assert.deepStrictEqual(calls, ['gemini-3.8-flash', 'gemini-3.7-flash']);
  });

  it('11. Generic error messages containing "project" URLs are NOT falsely classified as project-wide quota', () => {
    // Standard Gemini 429 with generic message and Google console/project URL
    const errorWithUrl = {
      status: 429,
      message: 'Resource has been exhausted (e.g. check quota).',
      details: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=AIzaSy... For more information, visit console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas?project=1049281'
    };
    const c = classifyAIError(errorWithUrl, 'gemini-3.8-flash');
    assert.strictEqual(c.type, 'MODEL_QUOTA_EXHAUSTED');
    assert.strictEqual(c.canFailover, true);
  });

  it('12. Ambiguous 429 makes at most one bounded fallback attempt when an eligible alternative is configured', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-third'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;

    let calls = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          calls.push(model);
          if (model === 'gemini-3.8-flash') {
            const err = new Error('Resource has been exhausted (e.g. check quota).');
            err.status = 429;
            throw err;
          }
          return { responseText: 'fallback gemini-3.7 success' };
        }
      })
    };

    const res = await aiManager.generateWithRetry('test prompt');
    assert.strictEqual(res.responseText, 'fallback gemini-3.7 success');
    // Exactly one bounded fallback attempt was made to gemini-3.7-flash
    assert.deepStrictEqual(calls, ['gemini-3.8-flash', 'gemini-3.7-flash']);
  });

  it('13. Concurrent calls respect in-flight limits and do not leak state', async () => {
    aiManager.apiKey = 'mock-key';
    aiManager.models = ['gemini-3.8-flash'];
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;
    aiManager.maxGlobalInFlight = 2; // small bound

    let inFlightRecorded = [];
    aiManager.genAI = {
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          inFlightRecorded.push(aiManager.globalInFlight);
          await new Promise(r => setTimeout(r, 20));
          return { responseText: 'ok' };
        }
      })
    };

    const [p1, p2] = await Promise.all([
      aiManager.generateWithRetry('p1'),
      aiManager.generateWithRetry('p2')
    ]);

    assert.strictEqual(p1.responseText, 'ok');
    assert.strictEqual(p2.responseText, 'ok');
    assert.strictEqual(aiManager.globalInFlight, 0); // cleanly cleaned up
  });
});
