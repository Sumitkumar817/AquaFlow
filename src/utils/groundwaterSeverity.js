/**
 * Single source of truth for groundwater depth severity coloring, trend labels,
 * reasons, actionable mitigation guidance, and water-saving quotes.
 *
 * Hydrogeological convention:
 * - Unit is metres below ground level (m bgl).
 * - Higher m bgl means the water table is deeper (lower water availability).
 * - Positive predicted deflection (future - latest > 0) means the water table is FALLING (decreasing).
 */

export function getSeverityMeta(depthMbgl, slopeMPerYr = null) {
  if (depthMbgl === null || depthMbgl === undefined || !Number.isFinite(Number(depthMbgl))) {
    return {
      key: 'unavailable',
      label: 'No station data',
      shortLabel: 'Unavailable',
      stroke: '#5c6b64',
      fill: '#5c6b64',
      fillOpacity: 0.12,
      pinColor: '#5c6b64',
      badgeClass: 'tag-progress',
    };
  }

  const d = Number(depthMbgl);
  const slope =
    slopeMPerYr !== null && slopeMPerYr !== undefined && Number.isFinite(Number(slopeMPerYr))
      ? Number(slopeMPerYr)
      : null;

  if (d >= 18 || (slope !== null && slope >= 0.5)) {
    return {
      key: 'critical',
      label: 'Very Low / Critical Water Level',
      shortLabel: 'Critical',
      stroke: '#9b111e',
      fill: '#c1121f',
      fillOpacity: 0.28,
      pinColor: '#9b111e',
      badgeClass: 'tag-open',
    };
  }

  if (d >= 12 || (slope !== null && slope >= 0.15)) {
    return {
      key: 'low',
      label: 'Low / Declining Water Level',
      shortLabel: 'Low',
      stroke: '#c2410c',
      fill: '#ea580c',
      fillOpacity: 0.24,
      pinColor: '#d9480f',
      badgeClass: 'tag-open',
    };
  }

  if (d >= 7) {
    return {
      key: 'moderate',
      label: 'Moderate Water Level',
      shortLabel: 'Moderate',
      stroke: '#b45309',
      fill: '#f59e0b',
      fillOpacity: 0.22,
      pinColor: '#d97706',
      badgeClass: 'tag-progress',
    };
  }

  return {
    key: 'normal',
    label: 'Normal / Healthy Water Level',
    shortLabel: 'Normal',
    stroke: '#1b7a43',
    fill: '#2d9d5b',
    fillOpacity: 0.22,
    pinColor: '#1b7a43',
    badgeClass: 'tag-resolved',
  };
}

export function getTrendMeta(deflectionM) {
  if (deflectionM === null || deflectionM === undefined || !Number.isFinite(Number(deflectionM))) {
    return {
      key: 'unknown',
      label: 'Unavailable',
      detail: 'Run prediction to check upcoming trend.',
      badgeClass: 'tag-progress',
    };
  }

  const diff = Number(deflectionM);
  if (diff > 0.05) {
    return {
      key: 'decreasing',
      label: 'Decreasing (Water Table Falling)',
      detail: `Predicted to drop ${diff.toFixed(3)} m deeper (+${diff.toFixed(3)} m bgl).`,
      badgeClass: 'tag-open',
    };
  }

  if (diff < -0.05) {
    return {
      key: 'increasing',
      label: 'Increasing (Water Table Rising)',
      detail: `Predicted to recover ${Math.abs(diff).toFixed(3)} m shallower (${diff.toFixed(3)} m bgl).`,
      badgeClass: 'tag-resolved',
    };
  }

  return {
    key: 'constant',
    label: 'Constant (Stable)',
    detail: `Expected change within ±0.05 m (${diff > 0 ? '+' : ''}${diff.toFixed(3)} m bgl).`,
    badgeClass: 'tag-progress',
  };
}

export const WATER_QUOTES = [
  '“When the well is dry, we know the worth of water.” — Benjamin Franklin',
  '“Water is the driving force of all nature.” — Leonardo da Vinci',
  '“Save water today so the wells of tomorrow never run silent.”',
  '“Every drop saved at the tap helps recharge the aquifer beneath our feet.”',
];

export function getGuidanceForSeverity(severityKey, deflectionM = null) {
  const fallingNote =
    deflectionM !== null && deflectionM > 0.05
      ? 'AI forecast also indicates continued downward pressure on the local water table.'
      : null;

  if (severityKey === 'critical') {
    return {
      reasons: [
        'Sustained groundwater extraction exceeding natural monsoon recharge.',
        'Dense concretization and paved surfaces reducing rainwater percolation into aquifers.',
        'High seasonal irrigation and peak summer domestic demand.',
        ...(fallingNote ? [fallingNote] : []),
      ],
      actions: [
        'Prioritize rooftop rainwater harvesting connected to desilted recharge pits.',
        'Switch to low-flow aerators, dual-flush cisterns, and immediate leak repairs.',
        'Avoid unmonitored borewell pumping; reuse RO reject and greywater for gardening.',
        'Encourage community recharge wells, lake/johad restoration, and drip irrigation.',
      ],
      quote: WATER_QUOTES[0],
    };
  }

  if (severityKey === 'low') {
    return {
      reasons: [
        'Depth sits below comfortable recharge margins during dry months.',
        'Irregular monsoon distribution or rising urban withdrawal rates.',
        'Limited permeable open ground to absorb stormwater runoff.',
        ...(fallingNote ? [fallingNote] : []),
      ],
      actions: [
        'Clean and reactivate existing rainwater harvesting chambers before monsoon.',
        'Fix dripping taps and running toilet tanks (a single leak can waste hundreds of litres/week).',
        'Schedule lawn/car watering early morning or replace hoses with buckets/drip lines.',
        'Monitor monthly station readings to spot rapid drops early.',
      ],
      quote: WATER_QUOTES[2],
    };
  }

  if (severityKey === 'moderate') {
    return {
      reasons: [
        'Seasonal balance between pumping and recharge is holding steady for now.',
        'Summer heatwaves and dry spells can still push depth lower if consumption spikes.',
        ...(fallingNote ? [fallingNote] : []),
      ],
      actions: [
        'Maintain permeable soil/green strips and clear storm drains to aid percolation.',
        'Practice everyday conservation (shorter showers, full laundry/dishwasher loads).',
        'Store rainwater for non-potable cleaning and outdoor plant care.',
        'Track upcoming 30-day forecasts before peak summer months.',
      ],
      quote: WATER_QUOTES[3],
    };
  }

  if (severityKey === 'normal') {
    return {
      reasons: [
        'Local aquifer depth is relatively shallow and well-buffered right now.',
        'Proximity to natural recharge zones, water bodies, or balanced extraction helps preserve stability.',
      ],
      actions: [
        'Protect nearby lakes, ponds, and green corridors from encroachment and waste.',
        'Continue efficient daily water habits to sustain this healthy baseline.',
        'Keep rooftop rainwater harvesting systems clean to maximize monsoon recharge.',
        'Share local conservation practices with neighbors and RWAs.',
      ],
      quote: WATER_QUOTES[1],
    };
  }

  return {
    reasons: [
      'No verified monitoring station lies within 25 km of the selected location.',
      'We do not fabricate groundwater severity ratings without real observations.',
    ],
    actions: [
      'Search a Delhi-NCR area near an active monitoring station (e.g., Najafgarh, Burari, Alipur, Tagore Garden).',
      'Still conserve household water using low-flow fixtures, leak checks, and rainwater harvesting.',
    ],
    quote: WATER_QUOTES[3],
  };
}
