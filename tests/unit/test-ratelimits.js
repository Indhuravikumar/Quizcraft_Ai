class MockError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Mock the generateWithRetry logic directly to test the business rules without hitting the real API or running Express
let globalCooldownUntil = 0;

const testGenerateWithRetry = async (mockModelGenerator, prompt, maxRetries = 3) => {
  if (Date.now() < globalCooldownUntil) {
    throw new Error('AI service is currently on cooldown due to repeated failures or quota exhaustion. Please try again later.');
  }

  let attempts = 0;
  let delay = 100; // Fast for testing
  
  while (attempts <= maxRetries) {
    try {
      const model = mockModelGenerator('primary');
      return await model.generateContent(prompt);
    } catch (error) {
      attempts++;
      const status = error.status || (error.response && error.response.status);
      const message = (error.message || '').toLowerCase();
      
      const isQuotaExhausted = status === 429 && (message.includes('quota') || message.includes('exhausted') || message.includes('exceeded'));
      const isTransient = status === 503 || status === 500 || (status === 429 && !isQuotaExhausted);

      if (isQuotaExhausted) {
        globalCooldownUntil = Date.now() + 5 * 60 * 1000;
        throw new Error('AI service quota has been exhausted. Please wait for the quota to reset or upgrade your plan.');
      }

      if (isTransient) {
        if (attempts > maxRetries) {
          const fallbacks = ['gemini-3.7-flash'];
          for (const fallbackModel of fallbacks) {
            try {
              console.log(`Primary model failed. Attempting fallback: ${fallbackModel}`);
              const fbModel = mockModelGenerator(fallbackModel);
              return await fbModel.generateContent(prompt);
            } catch (fbError) {
              console.log(`Fallback ${fallbackModel} failed: ${fbError.message}`);
            }
          }
          globalCooldownUntil = Date.now() + 60 * 1000;
          throw new Error('AI models are currently experiencing high demand. Please try again in a few moments.');
        }

        const jitter = Math.random() * 50;
        const waitTime = delay + jitter;
        
        console.warn(`Gemini API Error ${status}. Retrying in ${Math.round(waitTime)}ms... (Attempt ${attempts}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        delay = Math.min(delay * 2, 10000);
      } else {
        if (status === 404) {
          throw new Error('The configured AI model is not supported or does not exist for this API key.');
        }
        throw new Error(`AI generation failed: ${error.message || 'Unknown error'}`); 
      }
    }
  }
};

async function runTests() {
  console.log('--- Test 1: Transient 503 Error (Recovers) ---');
  globalCooldownUntil = 0;
  let t1Calls = 0;
  try {
    await testGenerateWithRetry((modelName) => ({
      generateContent: async () => {
        t1Calls++;
        if (t1Calls < 3) throw new MockError('Service Unavailable', 503);
        return { text: 'success' };
      }
    }), 'test');
    console.log('Test 1 Passed: Successfully recovered after retries.');
  } catch (e) {
    console.log('Test 1 Failed:', e.message);
  }

  console.log('\n--- Test 2: Transient 429 Error (Recovers) ---');
  globalCooldownUntil = 0;
  let t2Calls = 0;
  try {
    await testGenerateWithRetry((modelName) => ({
      generateContent: async () => {
        t2Calls++;
        if (t2Calls < 2) throw new MockError('Too many requests', 429);
        return { text: 'success' };
      }
    }), 'test');
    console.log('Test 2 Passed: Successfully recovered after 429 rate limit.');
  } catch (e) {
    console.log('Test 2 Failed:', e.message);
  }

  console.log('\n--- Test 3: Quota Exhausted 429 (Fails Fast) ---');
  globalCooldownUntil = 0;
  let t3Calls = 0;
  try {
    await testGenerateWithRetry((modelName) => ({
      generateContent: async () => {
        t3Calls++;
        throw new MockError('Quota exceeded for project', 429);
      }
    }), 'test');
    console.log('Test 3 Failed: Did not throw expected quota error.');
  } catch (e) {
    if (e.message.includes('quota has been exhausted')) {
      console.log('Test 3 Passed: Caught quota exhaustion correctly.');
      console.log('Test 3 Subtest: Checks global cooldown is applied.', Date.now() < globalCooldownUntil);
    } else {
      console.log('Test 3 Failed:', e.message);
    }
  }

  console.log('\n--- Test 4: 503 Exhausts Retries, Fallback Succeeds ---');
  globalCooldownUntil = 0;
  try {
    await testGenerateWithRetry((modelName) => ({
      generateContent: async () => {
        if (modelName === 'primary') throw new MockError('503 error', 503);
        if (modelName === 'gemini-3.7-flash') return { text: 'fallback success' };
        throw new Error('Unknown model');
      }
    }), 'test');
    console.log('Test 4 Passed: Fallback 3.7-flash succeeded.');
  } catch (e) {
    console.log('Test 4 Failed:', e.message);
  }

  console.log('\n--- Test 5: All Models Fail (Global Cooldown) ---');
  globalCooldownUntil = 0;
  try {
    await testGenerateWithRetry((modelName) => ({
      generateContent: async () => {
        throw new MockError('503 error', 503);
      }
    }), 'test');
    console.log('Test 5 Failed: Should have thrown high demand error.');
  } catch (e) {
    if (e.message.includes('high demand')) {
      console.log('Test 5 Passed: Handled total failure correctly.');
    } else {
      console.log('Test 5 Failed:', e.message);
    }
  }
}

runTests();
