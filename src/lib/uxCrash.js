/** R-024: lets ErrorBoundary report a crash without importing the monitor. */
let reporter = null;

export function setCrashReporter(fn) {
  reporter = fn;
}

export function reportRenderCrash(error) {
  try {
    reporter?.(error);
  } catch {
    /* never throw from an error boundary */
  }
}
