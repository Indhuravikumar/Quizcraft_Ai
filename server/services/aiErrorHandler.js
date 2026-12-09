/**
 * Centralized AI Error Normalization Utility for QuizCraft AI
 * 
 * Safely categorizes Gemini and server errors into clean, calm, user-friendly
 * error responses. Never exposes internal stack traces, Gemini API URLs, project
 * quota numbers, or internal model names in user responses.
 */

export function normalizeAIError(error) {
  // If already normalized
  if (error && error.isNormalizedAIError) {
    return error;
  }

  const numericStatus = Number(error?.status || error?.response?.status);
  const status = Number.isInteger(numericStatus) ? numericStatus : 500;
  const rawMsg = (error?.message || '').toLowerCase();
  const rawDetails = (error?.details || error?.response?.data || '').toString().toLowerCase();
  const combined = `${rawMsg} ${rawDetails}`;

  // Log internal diagnostic securely on server without exposing to client
  console.error(`[AI Error Normalized] Status: ${status} | Code: ${error?.code || 'None'} | Raw message: ${error?.message || 'None'}`);

  // 1. Quota Exhaustion vs Rate Limiting (429)
  const isRateLimited = error?.code === 'RATE_LIMITED' ||
                        (status === 429 && (combined.includes('rate limit') || combined.includes('too many requests') || combined.includes('rpm') || combined.includes('tpm'))) ||
                        combined.includes('rate limit') || combined.includes('too many requests');

  const isQuotaExhausted = !isRateLimited && (
    error?.code === 'QUOTA_EXHAUSTED' ||
    (status === 429 && (
      combined.includes('quota') ||
      combined.includes('exhausted') ||
      combined.includes('exceeded') ||
      combined.includes('daily') ||
      combined.includes('per-day')
    ))
  );

  if (isRateLimited) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      isNormalizedAIError: true,
      title: 'AI is taking a short break',
      message: "We're receiving a high volume of requests right now. Please wait a moment before trying again.",
      actionLabel: 'Try Again',
      canRetry: true
    };
  }

  if (isQuotaExhausted) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      isNormalizedAIError: true,
      title: 'AI is taking a short break',
      message: "We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later.",
      actionLabel: 'Try Again',
      canRetry: true
    };
  }


  // 2. 503 / 502 / 504 / Overload / Cooldown
  const isOverload = status === 503 || status === 502 || status === 504 || 
                     combined.includes('overloaded') || combined.includes('cooldown') || combined.includes('busy');
  if (isOverload) {
    return {
      status: 503,
      code: 'SERVICE_OVERLOADED',
      isNormalizedAIError: true,
      title: 'AI Service Busy',
      message: "Our AI service is busy right now. Please try again in a little while.",
      actionLabel: 'Try Again',
      canRetry: true
    };
  }

  // 3. Network connection issues
  const isNetworkFailure = combined.includes('network') || combined.includes('enotfound') || 
                           combined.includes('econnrefused') || combined.includes('fetch failed') ||
                           combined.includes('econnreset');
  if (isNetworkFailure) {
    return {
      status: 503,
      code: 'NETWORK_FAILURE',
      isNormalizedAIError: true,
      title: 'Connection Issue',
      message: "We couldn't connect to the AI service. Please check your connection and try again.",
      actionLabel: 'Try Again',
      canRetry: true
    };
  }

  // 4. Timeout
  const isTimeout = combined.includes('timeout') || combined.includes('timed out') || status === 408;
  if (isTimeout) {
    return {
      status: 408,
      code: 'TIMEOUT',
      isNormalizedAIError: true,
      title: 'Request Timed Out',
      message: "This is taking longer than expected. Please try again.",
      actionLabel: 'Try Again',
      canRetry: true
    };
  }

  // 5. Auth / Permissions / Config
  const isAuth = status === 401 || status === 403 || combined.includes('api key') || combined.includes('unauthorized');
  if (isAuth) {
    return {
      status: 403,
      code: 'AUTH_CONFIG_ERROR',
      isNormalizedAIError: true,
      title: 'Service Temporarily Unavailable',
      message: "The AI service is temporarily unavailable. Please try again later.",
      actionLabel: 'Try Again',
      canRetry: false
    };
  }

  // 6. Invalid / Unsupported Input
  const isValidation = status === 400 || combined.includes('invalid') || combined.includes('unsupported') || combined.includes('format');
  if (isValidation) {
    return {
      status: 400,
      code: 'INVALID_INPUT',
      isNormalizedAIError: true,
      title: 'Invalid Request',
      message: error?.message && !error.message.includes('http') && error.message.length < 150
        ? error.message
        : "The provided study material or parameters could not be processed. Please verify your input and try again.",
      actionLabel: 'Check Input',
      canRetry: false
    };
  }

  // 7. Generic Fallback
  return {
    status: 500,
    code: 'UNKNOWN_ERROR',
    isNormalizedAIError: true,
    title: 'Unexpected Issue',
    message: "Something went wrong while processing your request. Please try again.",
    actionLabel: 'Try Again',
    canRetry: true
  };
}
