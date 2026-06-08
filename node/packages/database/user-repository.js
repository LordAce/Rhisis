'use strict';

/**
 * Data access for the `users` table.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`database`) on top of the Prisma client.
 * The stub does not `require('@prisma/client')` so the scaffold loads without it.
 */
class UserRepository {
  /** @param {object} prisma the generated Prisma client */
  constructor(prisma) {
    this._prisma = prisma;
  }

  /**
   * @param {string} username
   * @returns {Promise<object|null>} the user row, or null
   */
  findByUsername(username) {
    void this._prisma;
    throw notImplemented('findByUsername', username);
  }

  /**
   * Validate a login. Hash algorithm must match Rhisis (confirmed in plan task 3.1).
   * @param {string} username
   * @param {string} passwordHash
   * @returns {Promise<object|null>} the user row on success, null on failure
   */
  validateCredentials(username, passwordHash) {
    throw notImplemented('validateCredentials', username, passwordHash);
  }
}

function notImplemented(name) {
  return new Error(`not implemented: UserRepository#${name} — implement in Wave 1 (database)`);
}

module.exports = { UserRepository };
