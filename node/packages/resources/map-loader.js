'use strict';

/**
 * Load a world map by id. For the MVP slice the map is a simplified JSON describing the start
 * map (revival point, bounds, region grid) — the full FlyFF world file format is deferred.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`resources`).
 *
 * @param {string|number} id map id
 * @returns {{ id: any, regions: object[], revivalPoint: {x:number,y:number,z:number}, bounds: object }}
 */
function loadMap(id) {
  throw new Error(`not implemented: loadMap(${id}) — implement in Wave 1 (resources)`);
}

module.exports = { loadMap };
