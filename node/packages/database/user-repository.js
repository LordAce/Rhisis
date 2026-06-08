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
    return this._prisma.users.findFirst({
      where: { Username: username, IsDeleted: false },
    });
  }

  /**
   * Validate a login. The repository is hash-agnostic: it compares the stored
   * `Password` column to the supplied `passwordHash`. Hashing is the login
   * server's responsibility (plan task 3.1).
   * @param {string} username
   * @param {string} passwordHash
   * @returns {Promise<object|null>} the user row on success, null on failure
   */
  async validateCredentials(username, passwordHash) {
    const user = await this.findByUsername(username);
    if (user === null || user.Password !== passwordHash) {
      return null;
    }
    return user;
  }
}

module.exports = { UserRepository };
