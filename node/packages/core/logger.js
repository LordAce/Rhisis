'use strict';

const LEVELS = ['trace', 'debug', 'info', 'warn', 'error'];

/**
 * Create a named logger. Level is controlled by the `LOG_LEVEL` env var
 * (trace < debug < info < warn < error).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`core`).
 *
 * @param {string} name logger name (prefixed on each line)
 * @returns {{ trace: Function, debug: Function, info: Function, warn: Function, error: Function }}
 */
function createLogger(name) {
  const configured = (process.env.LOG_LEVEL || 'info').toLowerCase();
  const thresholdIndex = LEVELS.includes(configured)
    ? LEVELS.indexOf(configured)
    : LEVELS.indexOf('info');

  /**
   * Build a logging method bound to a single level.
   *
   * @param {string} level one of LEVELS
   * @returns {Function} logging function
   */
  function makeMethod(level) {
    const levelIndex = LEVELS.indexOf(level);
    const label = `[${level.toUpperCase()}]`;
    const useError = level === 'warn' || level === 'error';

    return (...args) => {
      if (levelIndex < thresholdIndex) {
        return;
      }
      // Resolve the console method per call so a console redirect/capture installed
      // after the logger was created is still honored.
      const sink = useError ? console.error : console.log;
      sink(label, `${name}:`, ...args);
    };
  }

  return {
    trace: makeMethod('trace'),
    debug: makeMethod('debug'),
    info: makeMethod('info'),
    warn: makeMethod('warn'),
    error: makeMethod('error'),
  };
}

module.exports = { createLogger };
