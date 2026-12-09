import { describe, it } from 'node:test';
import assert from 'node:assert';
import { normalizeAIError } from '../../server/services/aiErrorHandler.js';

describe('AI Error Normalization Unit Tests', () => {
  it('1. Daily quota exhaustion returns friendly message and "AI is taking a short break"', () => {
    const rawError = {
      status: 429,
      message: 'Resource has been exhausted (e.g. check quota). Daily quota exceeded for text-generation-model.',
      details: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=AIzaSyD...'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.status, 429);
    assert.strictEqual(normalized.code, 'QUOTA_EXHAUSTED');
    assert.strictEqual(normalized.title, 'AI is taking a short break');
    assert.strictEqual(
      normalized.message,
      "We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later."
    );
    assert.strictEqual(normalized.actionLabel, 'Try Again');
    // Ensure no provider URL or raw internal details are in message or title
    assert.ok(!normalized.message.includes('generativelanguage.googleapis.com'));
    assert.ok(!normalized.message.includes('AIzaSyD'));
    assert.ok(!normalized.message.includes('gemini-2.0-flash'));
  });

  it('2. Temporary 429 rate limiting is distinguished and handled appropriately', () => {
    const rawError = {
      status: 429,
      message: 'Too Many Requests: Rate limit exceeded. Please wait 10 seconds before retrying.'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.status, 429);
    assert.strictEqual(normalized.code, 'RATE_LIMITED');
    assert.strictEqual(normalized.title, 'AI is taking a short break');
    assert.strictEqual(
      normalized.message,
      "We're receiving a high volume of requests right now. Please wait a moment before trying again."
    );
  });

  it('3. 503 temporary overload returns friendly busy message', () => {
    const rawError = {
      status: 503,
      message: 'The model is overloaded. Please try again later. Service Unavailable.'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.status, 503);
    assert.strictEqual(normalized.code, 'SERVICE_OVERLOADED');
    assert.strictEqual(
      normalized.message,
      "Our AI service is busy right now. Please try again in a little while."
    );
    assert.strictEqual(normalized.actionLabel, 'Try Again');
  });

  it('4. Network failures return friendly connection advice', () => {
    const rawError = {
      message: 'fetch failed: getaddrinfo ENOTFOUND generativelanguage.googleapis.com'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.code, 'NETWORK_FAILURE');
    assert.strictEqual(
      normalized.message,
      "We couldn't connect to the AI service. Please check your connection and try again."
    );
    assert.ok(!normalized.message.includes('ENOTFOUND'));
  });

  it('5. Timeout errors return friendly duration message', () => {
    const rawError = {
      message: 'Request timed out after 30000ms'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.code, 'TIMEOUT');
    assert.strictEqual(
      normalized.message,
      "This is taking longer than expected. Please try again."
    );
  });

  it('6. 401/403 Configuration/Auth errors hide sensitive keys and internal status', () => {
    const rawError = {
      status: 403,
      message: 'API_KEY_INVALID: The provided API key is expired or lacks access.'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.code, 'AUTH_CONFIG_ERROR');
    assert.strictEqual(
      normalized.message,
      "The AI service is temporarily unavailable. Please try again later."
    );
    assert.ok(!normalized.message.includes('API_KEY_INVALID'));
  });

  it('7. Unknown errors return safe generic error message', () => {
    const rawError = {
      message: 'Internal stack trace at v8/gen/runtime: Unexpected token in JSON at position 45'
    };

    const normalized = normalizeAIError(rawError);

    assert.strictEqual(normalized.code, 'UNKNOWN_ERROR');
    assert.strictEqual(
      normalized.message,
      "Something went wrong while processing your request. Please try again."
    );
    assert.ok(!normalized.message.includes('Internal stack trace'));
  });
});
