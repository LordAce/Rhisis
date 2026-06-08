'use strict';

const awilix = require('awilix');

/**
 * Create the dependency-injection container.
 *
 * Wave 1 implements this on top of `awilix` (added as a dependency by that wave). The stub
 * deliberately does NOT `require('awilix')` so the scaffold installs/loads without that
 * dependency present.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`core`).
 *
 * @returns {object} an awilix container (register/resolve/...)
 */
function createContainer() {
  return awilix.createContainer({ injectionMode: awilix.InjectionMode.PROXY });
}

module.exports = { createContainer };
