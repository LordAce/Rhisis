'use strict';

/**
 * Base class for inbound packet deserializers. A concrete subclass reads its fields from the
 * stream into its own properties.
 *
 *   class CertifyPacket extends PacketDeserializer {
 *     deserialize(stream) { this.username = stream.readString(); ... }
 *   }
 *
 * FROZEN CONTRACT (Wave 0). Subclasses are written in their owning wave. Do not change the
 * `deserialize(stream)` shape.
 */
class PacketDeserializer {
  /**
   * Populate this instance's fields from the packet stream.
   * @param {import('@rhisis/net').PacketStream} stream
   */
  deserialize(stream) {
    void stream;
    throw new Error('not implemented: PacketDeserializer#deserialize — override in a subclass');
  }
}

module.exports = { PacketDeserializer };
