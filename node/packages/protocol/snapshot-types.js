'use strict';

/**
 * FlyFF world snapshot sub-commands used by the MVP slice.
 *
 * Values are the exact hexadecimal constants from the Rhisis C# enum
 * (src/Rhisis.Network/Packets/SnapshotType.cs). Frozen reference data.
 * Movement (DESTPOS) and chat (CHAT) are the MVP essentials; SETPOS/MOTION included for spawn.
 */
const SnapshotType = Object.freeze({
  CHAT: 0x0001,
  SETPOS: 0x0010,
  MOTION: 0x0098,
  DESTPOS: 0x00c1,
});

module.exports = { SnapshotType };
