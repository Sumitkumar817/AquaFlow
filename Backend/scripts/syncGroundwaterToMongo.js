/**
 * Imports AI-Model/datasets/processed/groundwater_cleaned.csv into MongoDB
 * (GroundwaterStation & GroundwaterObservation collections).
 *
 * Run from repository root:
 *   node Backend/scripts/syncGroundwaterToMongo.js
 */

import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { GroundwaterStation } from '../models/GroundwaterStation.js';
import { GroundwaterObservation } from '../models/GroundwaterObservation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLEANED_CSV = path.resolve(
  __dirname,
  '../../AI-Model/datasets/processed/groundwater_cleaned.csv'
);

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function toNum(val) {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

async function run() {
  let content;
  try {
    content = await fs.readFile(CLEANED_CSV, 'utf8');
  } catch {
    console.error(
      `Cleaned CSV not found at ${CLEANED_CSV}. Run AI-Model/run_pipeline.py first.`
    );
    process.exitCode = 1;
    return;
  }

  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    console.log('No groundwater rows to import.');
    return;
  }

  const headers = parseCsvLine(lines[0]);
  await connectDB();

  const stationMap = new Map();
  let obsOps = [];
  let importedObs = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });

    if (!row.station_id || !row.acquisition_time) continue;
    const acqDate = new Date(row.acquisition_time);
    if (Number.isNaN(acqDate.getTime())) continue;
    const levelMbgl = toNum(row.groundwater_level_mbgl);

    obsOps.push({
      updateOne: {
        filter: {
          stationId: row.station_id,
          acquisitionTime: acqDate,
          groundwaterLevelMbgl: levelMbgl,
        },
        update: {
          $set: {
            district: row.district || '',
            rawGroundwaterLevel: row.raw_groundwater_level ?? null,
            unitRaw: row.unit_raw || 'unknown',
            measurementUnit: row.measurement_unit || 'm bgl',
            rlmsl: toNum(row.rlmsl),
            isAnomaly: String(row.is_anomaly).toLowerCase() === 'true',
            anomalyReason: row.anomaly_reason || '',
            sourceFile: row.source_file || '',
            agency: row.agency || '',
          },
        },
        upsert: true,
      },
    });

    const existing = stationMap.get(row.station_id);
    const prevDate = existing?.latestDate || new Date(0);
    const isNewer = acqDate >= prevDate && levelMbgl !== null;
    stationMap.set(row.station_id, {
      stationId: row.station_id,
      stationName: row.station_name || row.station_id,
      agency: row.agency || existing?.agency || '',
      state: row.state || existing?.state || '',
      district: row.district || existing?.district || '',
      tehsil: row.tehsil || existing?.tehsil || '',
      block: row.block || existing?.block || '',
      village: row.village || existing?.village || '',
      riverBasin: row.river_basin || existing?.riverBasin || '',
      latitude: toNum(row.latitude) ?? existing?.latitude ?? null,
      longitude: toNum(row.longitude) ?? existing?.longitude ?? null,
      rlmsl: toNum(row.rlmsl) ?? existing?.rlmsl ?? null,
      latestDate: isNewer ? acqDate : prevDate,
      latestActualMbgl: isNewer ? levelMbgl : existing?.latestActualMbgl ?? null,
      latestObservationDate: isNewer
        ? acqDate.toISOString().slice(0, 10)
        : existing?.latestObservationDate ?? null,
      observationCount: (existing?.observationCount || 0) + 1,
    });

    if (obsOps.length >= 500) {
      await GroundwaterObservation.bulkWrite(obsOps, { ordered: false });
      importedObs += obsOps.length;
      obsOps = [];
    }
  }

  if (obsOps.length > 0) {
    await GroundwaterObservation.bulkWrite(obsOps, { ordered: false });
    importedObs += obsOps.length;
  }

  const stationOps = Array.from(stationMap.values()).map(
    ({ latestDate: _omit, ...st }) => ({
      updateOne: {
        filter: { stationId: st.stationId },
        update: { $set: st },
        upsert: true,
      },
    })
  );

  if (stationOps.length > 0) {
    await GroundwaterStation.bulkWrite(stationOps, { ordered: false });
  }

  console.log(
    `[sync] Synced ${stationOps.length} stations and ${importedObs} observations to MongoDB.`
  );
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[sync] Failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
