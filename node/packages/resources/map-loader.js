'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Load a world map by id. For the MVP slice the map is a simplified JSON describing the start
 * map (revival point, bounds, region grid) — the full FlyFF world file format is deferred.
 *
 * Reads `data/maps/<id>.json`, parses it and returns the map object with `id`
 * set from the argument. Throws a clear error if the map file does not exist.
 *
 * FROZEN CONTRACT (Wave 0). Implemented in Wave 1 (`resources`).
 *
 * @param {string|number} id map id
 * @returns {{ id: any, regions: object[], revivalPoint: {x:number,y:number,z:number}, bounds: object }}
 */
function loadMap(id) {
  // Guard against path traversal: map ids are simple tokens, never path fragments.
  const safeId = String(id);
  if (!/^[A-Za-z0-9_-]+$/.test(safeId)) {
    throw new Error(`invalid map id: '${id}'`);
  }

  const mapPath = path.join(__dirname, 'data', 'maps', `${safeId}.json`);

  if (!fs.existsSync(mapPath)) {
    throw new Error(`map not found: '${id}' (expected file ${mapPath})`);
  }

  const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  map.id = id;
  return map;
}

module.exports = { loadMap };
