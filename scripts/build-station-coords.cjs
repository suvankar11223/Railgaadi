// Builds public/stations-coords.json — a compact code -> [lat, lng] map
// used by the client for instant static prefill without shipping the full
// 1.2MB stations.json into the JS bundle.
// Run: node scripts/build-station-coords.cjs
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const stations = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'stations.json'), 'utf8'));

const coords = {};
let withCoords = 0;
for (const s of stations) {
  if (s.code && s.lat && s.lng) {
    coords[s.code.toUpperCase()] = [s.lat, s.lng];
    withCoords++;
  }
}

const out = path.join(PUBLIC_DIR, 'stations-coords.json');
fs.writeFileSync(out, JSON.stringify(coords));
const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`stations-coords.json: ${kb} KB (${withCoords} stations with coords of ${stations.length})`);
