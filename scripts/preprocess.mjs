/**
 * Preprocess LILA BLACK parquet data → JSON
 * 
 * Reads all parquet files from player_data/, groups by match_id,
 * and outputs:
 *   - public/data/matches.json  (master index)
 *   - public/data/match_{id}.json (per-match event data)
 */

import { parquetRead } from 'hyparquet';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_ROOT = path.resolve(__dirname, '../../player_data');
const OUT_DIR = path.resolve(__dirname, '../public/data');
const DAYS = ['February_10', 'February_11', 'February_12', 'February_13', 'February_14'];

function isBot(userId) {
  // Bots have short numeric IDs; humans have UUIDs
  return /^\d+$/.test(userId);
}

function decodeBytes(val) {
  if (val instanceof Uint8Array || val instanceof ArrayBuffer) {
    return new TextDecoder().decode(val);
  }
  if (typeof val === 'string') return val;
  if (val && val.type === 'Buffer' && Array.isArray(val.data)) {
    return new TextDecoder().decode(new Uint8Array(val.data));
  }
  return String(val);
}

async function readParquetFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  
  const rows = [];
  await parquetRead({
    file: arrayBuffer,
    onComplete: (data) => {
      for (const row of data) {
        // row is an array: [user_id, match_id, map_id, x, y, z, ts, event]
        const userId = decodeBytes(row[0]);
        const matchId = decodeBytes(row[1]);
        const mapId = decodeBytes(row[2]);
        const x = Number(row[3]);
        const y = Number(row[4]);
        const z = Number(row[5]);
        // ts can be a Date, BigInt, or Number  
        let ts;
        if (row[6] instanceof Date) {
          ts = row[6].getTime();
        } else if (typeof row[6] === 'bigint') {
          ts = Number(row[6]);
        } else {
          ts = Number(row[6]);
        }
        const event = decodeBytes(row[7]);
        
        rows.push({
          u: userId,
          m: matchId,
          mp: mapId,
          x: Math.round(x * 100) / 100,
          y: Math.round(y * 100) / 100,
          z: Math.round(z * 100) / 100,
          t: ts,
          e: event,
          b: isBot(userId) ? 1 : 0,
        });
      }
    }
  });
  
  return rows;
}

async function main() {
  console.log('🎮 LILA BLACK Data Preprocessor');
  console.log('================================\n');
  
  // Ensure output directory
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Collect ALL events grouped by match_id
  const matchEvents = new Map();
  let totalFiles = 0;
  let totalRows = 0;
  let errorCount = 0;

  for (const day of DAYS) {
    const dayDir = path.join(DATA_ROOT, day);
    if (!fs.existsSync(dayDir)) {
      console.log(`⚠️  Skipping ${day} (not found)`);
      continue;
    }
    
    const files = fs.readdirSync(dayDir).filter(f => !f.startsWith('.'));
    console.log(`📁 ${day}: ${files.length} files`);
    
    for (const file of files) {
      const filePath = path.join(dayDir, file);
      try {
        const rows = await readParquetFile(filePath);
        totalFiles++;
        totalRows += rows.length;
        
        for (const row of rows) {
          // Clean match_id: remove .nakama-0 suffix
          const cleanMatchId = row.m.replace('.nakama-0', '');
          row.m = cleanMatchId;
          
          if (!matchEvents.has(cleanMatchId)) {
            matchEvents.set(cleanMatchId, {
              events: [],
              mapId: row.mp,
              day: day,
              players: new Set(),
              humans: new Set(),
              bots: new Set(),
            });
          }
          
          const match = matchEvents.get(cleanMatchId);
          match.events.push(row);
          match.players.add(row.u);
          if (row.b) {
            match.bots.add(row.u);
          } else {
            match.humans.add(row.u);
          }
        }
      } catch (err) {
        errorCount++;
        if (errorCount <= 5) {
          console.error(`  ❌ Error reading ${file}: ${err.message}`);
        }
      }
    }
  }

  console.log(`\n✅ Read ${totalFiles} files, ${totalRows} total rows`);
  console.log(`📊 ${matchEvents.size} unique matches found`);
  if (errorCount > 0) console.log(`⚠️  ${errorCount} files had errors`);

  // Build manifest and write per-match files
  const manifest = [];
  
  for (const [matchId, data] of matchEvents) {
    // Sort events by timestamp
    data.events.sort((a, b) => a.t - b.t);
    
    const minTs = data.events[0].t;
    const maxTs = data.events[data.events.length - 1].t;
    
    // Count event types
    const eventCounts = {};
    for (const evt of data.events) {
      eventCounts[evt.e] = (eventCounts[evt.e] || 0) + 1;
    }
    
    manifest.push({
      id: matchId,
      map: data.mapId,
      day: data.day,
      players: data.players.size,
      humans: data.humans.size,
      bots: data.bots.size,
      events: data.events.length,
      duration: maxTs - minTs,
      eventCounts,
    });
    
    // Write per-match JSON (strip match_id and map_id from events to save space)
    const matchData = {
      id: matchId,
      map: data.mapId,
      day: data.day,
      minTs,
      maxTs,
      events: data.events.map(e => ({
        u: e.u,
        x: e.x,
        z: e.z,
        t: e.t,
        e: e.e,
        b: e.b,
      })),
    };
    
    const matchFile = path.join(OUT_DIR, `match_${matchId}.json`);
    fs.writeFileSync(matchFile, JSON.stringify(matchData));
  }
  
  // Sort manifest by day then match ID
  manifest.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  
  // Write manifest
  const manifestFile = path.join(OUT_DIR, 'matches.json');
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  
  console.log(`\n📝 Wrote ${manifest.length} match files to ${OUT_DIR}`);
  console.log(`📝 Wrote manifest to ${manifestFile}`);
  
  // Summary stats
  const maps = {};
  const days = {};
  for (const m of manifest) {
    maps[m.map] = (maps[m.map] || 0) + 1;
    days[m.day] = (days[m.day] || 0) + 1;
  }
  console.log('\n📊 Matches by map:', maps);
  console.log('📊 Matches by day:', days);
  console.log('\n✨ Done!');
}

main().catch(console.error);
