import React from 'react';
import { AlertCircle, Clock, WifiOff, RefreshCw, AlertTriangle, ShieldAlert } from 'lucide-react';

/**
 * Clean, subtle, user-friendly AI error card.
 * Never displays provider stack traces, quota numbers, or internal URLs.
 */
export default function AIErrorMessage({
  error,
  onRetry,
  isRetrying = false,
  className = ''
}) {
  if (!error) return null;

  // Extract structured properties or use defaults
  const isObject = typeof error === 'object' && error !== null;
  const title = isObject ? (error.title || 'Notice') : 'AI Service Notice';
  const message = isObject ? (error.message || error.error || 'Something went wrong. Please try again.') : String(error);
  const code = isObject ? error.code : null;
  const canRetry = isObject ? (error.canRetry !== false) : true;
  const actionLabel = isObject ? (error.actionLabel || 'Try Again') : 'Try Again';

  // Choose appropriate calm icon
  let IconComponent = AlertCircle;
  let themeStyles = 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200';
  let iconStyles = 'text-amber-600 dark:text-amber-400';
  let buttonStyles = 'bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-900/60 dark:hover:bg-amber-900 dark:text-amber-200';

  if (code === 'QUOTA_EXHAUSTED' || code === 'RATE_LIMITED') {
    IconComponent = Clock;
    themeStyles = 'bg-violet-50/80 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900/60 text-violet-900 dark:text-violet-200';
    iconStyles = 'text-violet-600 dark:text-violet-400';
    buttonStyles = 'bg-violet-100 hover:bg-violet-200 text-violet-900 dark:bg-violet-900/60 dark:hover:bg-violet-900 dark:text-violet-200';
  } else if (code === 'NETWORK_FAILURE') {
    IconComponent = WifiOff;
    themeStyles = 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200';
    iconStyles = 'text-blue-600 dark:text-blue-400';
    buttonStyles = 'bg-blue-100 hover:bg-blue-200 text-blue-900 dark:bg-blue-900/60 dark:hover:bg-blue-900 dark:text-blue-200';
  } else if (code === 'AUTH_CONFIG_ERROR') {
    IconComponent = ShieldAlert;
    themeStyles = 'bg-gray-50 dark:bg-gray-900/50 border-gray-200 dark:border-gray-800 text-gray-800 dark:text-gray-200';
    iconStyles = 'text-gray-600 dark:text-gray-400';
    buttonStyles = 'bg-gray-200 hover:bg-gray-300 text-gray-900 dark:bg-gray-800 dark:hover:bg-gray-700 dark:text-gray-200';
  }

  return (
    <div 
      role="alert"
      className={`p-4 rounded-xl border flex items-start gap-3.5 transition-all text-[13px] leading-relaxed shadow-2xs ${themeStyles} ${className}`}
    >
      <div className="mt-0.5 flex-shrink-0">
        <IconComponent className={`w-5 h-5 ${iconStyles}`} />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        {title && (
          <h4 className="font-bold text-[14px] tracking-tight leading-snug">
            {title}
          </h4>
        )}
        <p className="opacity-90">
          {message}
        </p>
      </div>

      {canRetry && onRetry && (
        <div className="flex-shrink-0 ml-1">
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            className={`px-3 py-1.5 rounded-lg font-semibold text-[12px] flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer ${buttonStyles}`}
          >
            {isRetrying ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Retrying...</span>
              </>
            ) : (
              <span>{actionLabel}</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
