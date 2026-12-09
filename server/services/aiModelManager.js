import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Classifies a Google Generative AI error conservatively.
 * Returns:
 * - 'AUTH_ERROR': Authentication / API Key / Permission issues. Stop all failovers immediately.
 * - 'INVALID_MODEL': 404 / Model not found. Cooldown model 24h, allow sequential failover.
 * - 'PROJECT_QUOTA_EXHAUSTED': Shared project / billing limit reached. Stop failover.
 * - 'MODEL_QUOTA_EXHAUSTED': Confirmed model-specific quota limit reached. Cooldown model, allow sequential failover to next eligible model.
 * - 'AMBIGUOUS_QUOTA': 429 quota exhaustion where scope cannot be proven to be model-specific. Stop failover to protect project quota.
 * - 'TRANSIENT_OVERLOAD': 503 / 500 / 429 rate limit (RPM/TPM). Retry on same model with exponential backoff.
 * - 'FATAL_ERROR': Other client or unsupported errors.
 */
export function classifyAIError(error, currentModelName) {
  const status = error?.status || error?.response?.status || error?.code;
  const rawMsg = (error?.message || '').toLowerCase();
  
  // Inspect structured details if present in GoogleGenerativeAI error
  let detailsText = '';
  if (error?.details) {
    detailsText = typeof error.details === 'string' ? error.details : JSON.stringify(error.details);
  } else if (error?.response?.data) {
    detailsText = typeof error.response.data === 'string' ? error.response.data : JSON.stringify(error.response.data);
  } else if (error?.errorDetails) {
    detailsText = typeof error.errorDetails === 'string' ? error.errorDetails : JSON.stringify(error.errorDetails);
  }
  const rawDetails = detailsText.toLowerCase();
  const combined = `${rawMsg} ${rawDetails}`;

  // Extract retry delay from provider if available (e.g. "retry in 10s" or error.statusDetails)
  let retryAfterMs = null;
  const retryMatch = combined.match(/retry in ([0-9]+(\.[0-9]+)?)\s*s/);
  if (retryMatch) {
    retryAfterMs = Math.round(parseFloat(retryMatch[1]) * 1000);
  } else if (error?.retryAfter) {
    retryAfterMs = Number(error.retryAfter) * 1000;
  }

  // 1. Auth & Configuration Errors (Stop immediately)
  if (
    status === 401 || 
    status === 403 || 
    combined.includes('api_key') || 
    combined.includes('api key') || 
    combined.includes('unauthorized') || 
    combined.includes('permission denied') ||
    combined.includes('permission_denied')
  ) {
    return { type: 'AUTH_ERROR', canFailover: false };
  }

  // 2. Model Not Found / Invalid Model (404)
  if (
    status === 404 || 
    (combined.includes('models/') && combined.includes('not found')) || 
    combined.includes('is not found') || 
    combined.includes('unsupported model')
  ) {
    return { type: 'INVALID_MODEL', canFailover: true };
  }

  // 3. Quota & Rate Limit Analysis (429 / RESOURCE_EXHAUSTED)
  if (status === 429 || combined.includes('resource_exhausted')) {
    // 3a. Explicit Project-wide or Billing exhaustion markers
    const isExplicitProjectQuota = 
      combined.includes('project-wide') ||
      combined.includes('project quota exceeded') ||
      combined.includes('project billing limit') ||
      combined.includes('billing account quota') ||
      combined.includes('account quota exceeded');

    if (isExplicitProjectQuota) {
      return { type: 'PROJECT_QUOTA_EXHAUSTED', canFailover: false };
    }

    // 3b. Distinguish Request-Per-Minute (RPM) or Token-Per-Minute (TPM) short-term limits
    const isShortTermRateLimit = 
      combined.includes('rate limit') || 
      combined.includes('too many requests') || 
      combined.includes('rpm') || 
      combined.includes('tpm') ||
      combined.includes('requests per minute') ||
      combined.includes('tokens per minute') ||
      combined.includes('quota metric: rate') ||
      combined.includes('rate_limit_exceeded');

    const hasDailyExhaustionMarkers = 
      combined.includes('daily') || 
      combined.includes('per-day') || 
      combined.includes('per day') ||
      combined.includes('daily request limit') || 
      combined.includes('free tier daily');

    // 3c. Authoritative check for model-specific quota exhaustion
    const normalizedModel = (currentModelName || '').toLowerCase().trim();
    const hasModelSpecificScope = 
      combined.includes('per-model') || 
      combined.includes('model-specific') || 
      combined.includes('quota per model') ||
      (normalizedModel && combined.includes(`quota exceeded for model ${normalizedModel}`)) ||
      (normalizedModel && combined.includes(`model ${normalizedModel} quota`)) ||
      (normalizedModel && combined.includes(`models/${normalizedModel}`));

    if (hasModelSpecificScope) {
      return { 
        type: 'MODEL_QUOTA_EXHAUSTED', 
        canFailover: true, 
        retryAfterMs: retryAfterMs || null 
      };
    }

    // If it's a short-term rate limit (RPM/TPM) without daily exhaustion markers
    if (isShortTermRateLimit && !hasDailyExhaustionMarkers) {
      return { 
        type: 'RATE_LIMIT_RPM', 
        canFailover: true, 
        retryAfterMs: retryAfterMs || 10000 
      };
    }

    // 3d. Ambiguous Quota: 429 quota exhaustion where scope cannot be proven to be model-specific
    return { type: 'AMBIGUOUS_QUOTA', canFailover: true, isAmbiguous: true };
  }

  // 4. Server Overload / Transient (503, 502, 504, 500)
  if (
    status === 503 || 
    status === 502 || 
    status === 504 || 
    status === 500 || 
    combined.includes('overloaded') || 
    combined.includes('unavailable') || 
    combined.includes('timeout') || 
    combined.includes('timed out')
  ) {
    return { type: 'TRANSIENT_OVERLOAD', canFailover: true, retryableSameModel: true };
  }

  return { type: 'FATAL_ERROR', canFailover: false };
}

class AIModelManager {
  constructor() {
    this.apiKey = process.env.LLM_API_KEY;
    this.models = [];
    this.cooldowns = new Map();
    this.modelCooldownMs = parseInt(process.env.AI_MODEL_COOLDOWN_MS || `${10 * 60 * 1000}`, 10); // 10 minutes default
    
    this.configureModels();

    // Application rate limits
    this.globalInFlight = 0;
    this.maxGlobalInFlight = parseInt(process.env.AI_MAX_CONCURRENT || '5', 10);
    this.appRateLimits = new Map(); // ip -> { count, windowStart }
    this.rateLimitWindowMs = 60 * 1000; 
    this.rateLimitMaxRequests = 10;
  }

  configureModels() {
    if (this.apiKey) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
    }
    
    const configuredString = process.env.GEMINI_MODELS || process.env.LLM_MODEL || 'gemini-1.5-flash';
    const rawList = configuredString.split(',').map(m => m.trim()).filter(Boolean);
    
    // Deduplicate models while strictly preserving configured order
    this.models = Array.from(new Set(rawList));
    
    if (this.models.length > 0) {
      console.log(`[AI Manager] Configured models in priority order: [${this.models.join(', ')}] (Primary: ${this.models[0]})`);
    } else {
      console.warn('[AI Manager] Warning: No models configured.');
    }
  }

  isRateLimited(ip) {
    const now = Date.now();
    let record = this.appRateLimits.get(ip);
    if (!record || now - record.windowStart > this.rateLimitWindowMs) {
      record = { count: 0, windowStart: now };
    }
    if (record.count >= this.rateLimitMaxRequests) {
      return true;
    }
    record.count++;
    this.appRateLimits.set(ip, record);
    return false;
  }

  /**
   * Generates content using safe sequential switching.
   * 1. Attempts configured primary model.
   * 2. If it succeeds, returns immediately.
   * 3. If model-specific quota exhaustion occurs, skips model for cooldown and tries next configured alternative sequentially.
   * 4. If quota scope is ambiguous or project-wide, halts immediately without touching fallbacks.
   */
  async generateWithRetry(prompt, maxRetries = 2, generationOptions = {}) {
    if (!this.genAI || this.models.length === 0) {
      throw new Error('AI generation service is not configured. Missing API Key or Models.');
    }

    if (this.globalInFlight >= this.maxGlobalInFlight) {
      const overloadErr = new Error('AI service is currently overloaded with concurrent requests. Please try again later.');
      overloadErr.status = 503;
      overloadErr.code = 'SERVICE_OVERLOADED';
      throw overloadErr;
    }

    this.globalInFlight++;
    const correlationId = Math.random().toString(36).substring(7);
    
    try {
      let lastError = null;

      // Sequential iteration across configured models (never parallel)
      for (let i = 0; i < this.models.length; i++) {
        const modelName = this.models[i];
        
        // Skip models that are actively cooling down
        const cooldown = this.cooldowns.get(modelName) || 0;
        if (Date.now() < cooldown) {
          const remainingSec = Math.round((cooldown - Date.now()) / 1000);
          console.warn(`[AI Manager][${correlationId}] Skipping ${modelName} (cooling down for ${remainingSec}s)`);
          continue;
        }

        console.log(`[AI Manager][${correlationId}] Attempting generation with model ${modelName} (${i === 0 ? 'Primary' : `Fallback #${i}`})...`);
        const modelParams = { model: modelName };
        if (generationOptions && Object.keys(generationOptions).length > 0) {
          modelParams.generationConfig = generationOptions;
        }
        const model = this.genAI.getGenerativeModel(modelParams);

        let attempts = 0;
        let delay = 1000;
        let shouldTryNextModel = false;

        // Bounded retry loop on the SAME model for transient issues
        while (attempts <= maxRetries) {
          try {
            const startTime = Date.now();
            const result = await model.generateContent(prompt);
            console.log(`[AI Manager][${correlationId}] Success on ${modelName}. Duration: ${Date.now() - startTime}ms`);
            return result; 
          } catch (error) {
            attempts++;
            lastError = error;
            const status = error?.status || error?.response?.status;
            const msgPreview = (error?.message || '').slice(0, 150);
            console.warn(`[AI Manager][${correlationId}] Error on ${modelName} (Status: ${status}): ${msgPreview}`);

            const classification = classifyAIError(error, modelName);

            // 1. Auth error: Abort completely
            if (classification.type === 'AUTH_ERROR') {
              console.error(`[AI Manager][${correlationId}] Auth/Configuration error on ${modelName}. Aborting failover.`);
              const authErr = new Error('The AI service is temporarily unavailable. Please try again later.');
              authErr.status = 403;
              authErr.code = 'AUTH_CONFIG_ERROR';
              throw authErr;
            }

            // 2. Invalid model: Cooldown 24h, sequential failover immediately to next model
            if (classification.type === 'INVALID_MODEL') {
              console.warn(`[AI Manager][${correlationId}] Model ${modelName} invalid or unsupported. Setting 24h cooldown and advancing.`);
              this.cooldowns.set(modelName, Date.now() + 24 * 60 * 60 * 1000);
              shouldTryNextModel = true;
              break;
            }

            // 3. Project-wide quota: STOP immediately, do not touch alternative models
            if (classification.type === 'PROJECT_QUOTA_EXHAUSTED') {
              console.warn(`[AI Manager][${correlationId}] Project-wide quota exhaustion detected on ${modelName}. Halting failover immediately.`);
              this.cooldowns.set(modelName, Date.now() + this.modelCooldownMs);
              const quotaErr = new Error("We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later.");
              quotaErr.status = 429;
              quotaErr.code = 'QUOTA_EXHAUSTED';
              throw quotaErr;
            }

            // 4. Model-specific quota exhaustion: Immediate sequential failover (0 repeated retries on exhausted model)
            if (classification.type === 'MODEL_QUOTA_EXHAUSTED') {
              const cooldownDuration = classification.retryAfterMs || this.modelCooldownMs;
              console.warn(`[AI Manager][${correlationId}] Model-specific quota exhausted on ${modelName}. Setting ${Math.round(cooldownDuration / 1000)}s cooldown and advancing immediately to next eligible model.`);
              this.cooldowns.set(modelName, Date.now() + cooldownDuration);
              shouldTryNextModel = true;
              break; // Immediately exit retry loop to try next model
            }

            // 5. Temporary per-minute rate limit (RPM/TPM): 
            // If alternative models are configured and eligible, immediately try the next model once without retrying the primary repeatedly.
            if (classification.type === 'RATE_LIMIT_RPM') {
              const cooldownDuration = classification.retryAfterMs || 10000;
              this.cooldowns.set(modelName, Date.now() + cooldownDuration);
              console.warn(`[AI Manager][${correlationId}] Per-minute rate limit on ${modelName} (cooldown: ${Math.round(cooldownDuration / 1000)}s). Advancing immediately to alternative model.`);
              shouldTryNextModel = true;
              break; // Exit retry loop to try alternative model
            }

            // 6. Ambiguous Quota 429:
            // "Make at most one bounded fallback attempt only when the configured alternative is known to be eligible; otherwise return a clear error."
            if (classification.type === 'AMBIGUOUS_QUOTA') {
              // Check if an eligible alternative model exists that is not currently cooling down
              const nextEligible = this.models.slice(i + 1).find(m => (this.cooldowns.get(m) || 0) <= Date.now());
              if (nextEligible && i === 0) {
                // Allow exactly ONE bounded fallback attempt for the primary model
                console.warn(`[AI Manager][${correlationId}] Ambiguous 429 on ${modelName}. Making at most one bounded fallback attempt with ${nextEligible}.`);
                this.cooldowns.set(modelName, Date.now() + 60 * 1000);
                shouldTryNextModel = true;
                break;
              } else {
                console.warn(`[AI Manager][${correlationId}] Ambiguous 429 on ${modelName} and no further eligible models. Halting to avoid quota waste.`);
                this.cooldowns.set(modelName, Date.now() + this.modelCooldownMs);
                const quotaErr = new Error("We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later.");
                quotaErr.status = 429;
                quotaErr.code = 'QUOTA_EXHAUSTED';
                throw quotaErr;
              }
            }

            // 7. Transient 5xx overload: Bounded retries with exponential backoff and jitter on the same model, then fallback
            if (classification.type === 'TRANSIENT_OVERLOAD') {
              if (attempts > maxRetries) {
                console.warn(`[AI Manager][${correlationId}] Exhausted retries for transient 5xx on ${modelName}. Cooldown 1 minute. Advancing.`);
                this.cooldowns.set(modelName, Date.now() + 60 * 1000);
                shouldTryNextModel = true;
                break;
              }

              const jitter = Math.random() * 500;
              const waitTime = delay + jitter;
              console.warn(`[AI Manager][${correlationId}] Retrying ${modelName} in ${Math.round(waitTime)}ms... (Attempt ${attempts}/${maxRetries})`);
              await new Promise(resolve => setTimeout(resolve, waitTime));
              delay = Math.min(delay * 2, 5000);
            } else {
              // Fatal non-transient error
              const genErr = new Error(`AI generation failed: ${error.message || 'Unknown error'}`);
              genErr.status = status || 500;
              throw genErr;
            }
          }
        }

        if (!shouldTryNextModel) {
          break;
        }
      }

      // If all eligible models were exhausted or failed
      const allExhaustedErr = new Error("We're unable to generate this right now because our AI service has reached its current usage limit. Your work is safe. Please try again later.");
      allExhaustedErr.status = 429;
      allExhaustedErr.code = 'QUOTA_EXHAUSTED';
      throw allExhaustedErr;
      
    } finally {
      this.globalInFlight--;
    }
  }
}

export const aiManager = new AIModelManager();

export const aiRateLimiter = (req, res, next) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  if (aiManager.isRateLimited(ip)) {
    console.warn(`[AI Limiter] Blocked request from ${ip} due to application rate limits.`);
    return res.status(429).json({ error: 'Too many AI requests from this IP. Please wait a minute before trying again.' });
  }
  next();
};
