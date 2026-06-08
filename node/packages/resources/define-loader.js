'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Matches a C-style `#define NAME VALUE` directive. The `#` must be the first
// non-whitespace token on the line (so commented-out `// #define ...` lines are
// ignored). VALUE is the first whitespace-delimited token after NAME; decimal
// (`123`) and hex (`0x1F`) are supported.
const DEFINE_PATTERN = /^\s*#\s*define\s+([A-Za-z_]\w*)\s+(\S+)/;

/**
 * Parse a define value token into a number. Hex (`0x1F`) and decimal (`123`)
 * are supported. Returns `null` for non-numeric values so callers can skip them.
 *
 * @param {string} token raw value token
 * @returns {number|null}
 */
function parseDefineValue(token) {
  const value = /^0[xX][0-9a-fA-F]+$/.test(token)
    ? Number(token)
    : parseInt(token, 10);
  return Number.isNaN(value) ? null : value;
}

/**
 * Load `#define NAME value` constants from a directory of define files into a Map.
 *
 * Mirrors the intent of src/Rhisis.Core/Resources/Loaders/DefineLoader.cs: scan
 * every file in `dir`, collect numeric `#define` directives. The first
 * declaration of a name wins (matching the C# "already declared" behaviour).
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`resources`).
 *
 * @param {string} dir directory containing define files
 * @returns {Map<string, number>} define name -> numeric value
 */
function loadDefines(dir) {
  const defines = new Map();

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }

    const contents = fs.readFileSync(path.join(dir, entry.name), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = DEFINE_PATTERN.exec(line);
      if (match === null) {
        continue;
      }

      const [, name, rawValue] = match;
      const value = parseDefineValue(rawValue);
      if (value !== null && !defines.has(name)) {
        defines.set(name, value);
      }
    }
  }

  return defines;
}

module.exports = { loadDefines };
