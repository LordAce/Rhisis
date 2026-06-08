'use strict';

/**
 * Data access for the `characters` table.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`database`) on top of the Prisma client.
 */
class CharacterRepository {
  /** @param {object} prisma the generated Prisma client */
  constructor(prisma) {
    this._prisma = prisma;
  }

  /**
   * @param {number} userId
   * @returns {Promise<object[]>} characters owned by the account (non-deleted)
   */
  listByUserId(userId) {
    void this._prisma;
    throw notImplemented('listByUserId', userId);
  }

  /**
   * @param {number} userId
   * @param {object} dto character creation fields (name, gender, slot, job, appearance, ...)
   * @returns {Promise<object>} the created character row
   */
  create(userId, dto) {
    throw notImplemented('create', userId, dto);
  }

  /**
   * @param {number} id
   * @returns {Promise<object|null>} the character row, or null
   */
  findById(id) {
    throw notImplemented('findById', id);
  }
}

function notImplemented(name) {
  return new Error(`not implemented: CharacterRepository#${name} — implement in Wave 1 (database)`);
}

module.exports = { CharacterRepository };
