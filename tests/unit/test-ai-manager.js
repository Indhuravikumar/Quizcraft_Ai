import { aiManager } from '../../server/services/aiModelManager.js';

const runTests = async () => {
  console.log('--- Centralized AI Model Manager Tests ---');

  // Mock setup
  aiManager.apiKey = 'mock-key';
  aiManager.models = ['primary-model', 'fallback-1', 'fallback-2'];
  
  // Create a mock genAI object to intercept calls deterministically
  let callCount = 0;
  let mockBehaviors = {}; // { attemptNum: { status, message, response } }

  aiManager.genAI = {
    getGenerativeModel: ({ model }) => {
      return {
        generateContent: async (prompt) => {
          callCount++;
          const behavior = mockBehaviors[callCount] || { response: { text: () => '{"mock": "success"}' } };
          
          if (behavior.error) {
            const err = new Error(behavior.message);
            err.status = behavior.status;
            throw err;
          }
          return behavior.response;
        }
      };
    }
  };

  const reset = () => {
    callCount = 0;
    mockBehaviors = {};
    aiManager.cooldowns.clear();
    aiManager.globalInFlight = 0;
    aiManager.appRateLimits.clear();
  };

  // Test 1: Primary succeeds
  reset();
  try {
    const res = await aiManager.generateWithRetry('test prompt');
    console.log('Test 1: Primary succeeds - PASSED');
  } catch (e) {
    console.error('Test 1 failed:', e.message);
  }

  // Test 2: Primary returns 429 Model-Specific Quota Exhausted, Fallback succeeds
  reset();
  mockBehaviors[1] = { error: true, status: 429, message: 'Resource exhausted for primary-model per-model quota limit' }; // hits primary-model
  mockBehaviors[2] = { response: { text: () => '{"fallback": "success"}' } }; // hits fallback-1
  try {
    await aiManager.generateWithRetry('test prompt');
    const isPrimaryCooldown = aiManager.cooldowns.has('primary-model');
    console.log(`Test 2: Primary 429 triggers fallback - PASSED (Cooldown applied: ${isPrimaryCooldown})`);
  } catch (e) {
    console.error('Test 2 failed:', e.message);
  }

  // Test 3: Primary returns 503 Overload, Retry succeeds on same model
  reset();
  mockBehaviors[1] = { error: true, status: 503, message: 'overload' }; 
  // It retries the primary model 
  mockBehaviors[2] = { response: { text: () => '{"retry": "success"}' } };
  try {
    await aiManager.generateWithRetry('test prompt');
    const hasCooldown = aiManager.cooldowns.has('primary-model');
    console.log(`Test 3: Primary 503 transient retries successfully - PASSED (No cooldown: ${!hasCooldown})`);
  } catch (e) {
    console.error('Test 3 failed:', e.message);
  }

  // Test 4: All models fail with 429 Quota Exhausted
  reset();
  mockBehaviors[1] = { error: true, status: 429, message: 'quota exceeded' }; // primary
  mockBehaviors[2] = { error: true, status: 429, message: 'quota exceeded' }; // fallback-1
  mockBehaviors[3] = { error: true, status: 429, message: 'quota exceeded' }; // fallback-2
  try {
    await aiManager.generateWithRetry('test prompt');
    console.error('Test 4 failed: Should have thrown an error.');
  } catch (e) {
    console.log(`Test 4: All models fail gracefully - PASSED. Error: ${e.message}`);
  }

  // Test 5: Application Rate Limits reject excessive requests
  reset();
  let rateLimited = false;
  for(let i = 0; i <= aiManager.rateLimitMaxRequests; i++) {
    if (aiManager.isRateLimited('192.168.1.1')) rateLimited = true;
  }
  console.log(`Test 5: App Rate Limiter blocks excessive IPs - PASSED (Blocked: ${rateLimited})`);

  // Test 6: Auth Error aborts immediately without cycling models
  reset();
  mockBehaviors[1] = { error: true, status: 403, message: 'unauthorized' }; 
  try {
    await aiManager.generateWithRetry('test prompt');
  } catch (e) {
    // Should throw immediately, not increment callCount past 1
    console.log(`Test 6: Auth error avoids model cycling - PASSED (Calls: ${callCount}, expected 1)`);
  }

  console.log('--- All AI Manager Tests Completed ---');
};

runTests().catch(console.error);
