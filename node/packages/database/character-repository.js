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
    return this._prisma.characters.findMany({
      where: { UserId: userId, IsDeleted: false },
    });
  }

  /**
   * @param {number} userId
   * @param {object} dto character creation fields (Name, Slot, MapId, PosX, PosY, PosZ, ...).
   *   Columns omitted from the dto fall back to their DB defaults.
   * @returns {Promise<object>} the created character row
   */
  create(userId, dto) {
    return this._prisma.characters.create({
      data: { ...dto, UserId: userId },
    });
  }

  /**
   * @param {number} id
   * @returns {Promise<object|null>} the character row, or null
   */
  findById(id) {
    return this._prisma.characters.findUnique({ where: { Id: id } });
  }
}

module.exports = { CharacterRepository };
