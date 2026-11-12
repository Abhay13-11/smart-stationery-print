/**
 * Centralized error reporting and monitoring module.
 * Independent of any third-party code generation platform.
 */

type ErrorContext = Record<string, unknown>;

export function logClientError(error: unknown, context: ErrorContext = {}) {
  if (typeof window === "undefined") return;

  const errorDetails = {
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
    url: window.location.href,
    pathname: window.location.pathname,
    timestamp: new Date().toISOString(),
    ...context,
  };

  console.error("[Application Error]", errorDetails);
}

// Backwards-compatible alias for existing imports
export const reportLovableError = logClientError;
