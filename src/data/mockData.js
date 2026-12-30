export const PAGES = [
  'home',
  'login',
  'dashboard',
  'readings',
  'alerts',
  'forecast',
  'complaints',
  'admin',
];

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: 'house' },
  { id: 'dashboard', label: 'Dashboard', icon: 'chart-line' },
  { id: 'readings', label: 'Add Readings', icon: 'plus' },
  { id: 'alerts', label: 'Alerts', icon: 'bell' },
  { id: 'forecast', label: 'Forecast', icon: 'wand-magic-sparkles' },
  { id: 'complaints', label: 'Complaints', icon: 'clipboard' },
  { id: 'admin', label: 'Admin', icon: 'user-shield' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const UNION_TERRITORIES = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const READING_CATEGORIES = [
  'Bathroom',
  'Kitchen',
  'Laundry',
  'Garden',
  'Other',
];

export const HOME_FEATURES = [
  {
    icon: 'chart-simple',
    title: 'Usage tracking',
    description:
      'Enter readings manually or upload a CSV. Your dashboard turns raw litres into clear daily totals, averages and trends.',
  },
  {
    icon: 'bell',
    title: 'Smart leak alerts',
    highlight: 'Isolation Forest',
    before: 'An ',
    after:
      ' model watches your history and flags unusually high usage days — so a hidden leak never goes unnoticed.',
  },
  {
    icon: 'wand-magic-sparkles',
    title: '7-day forecast',
    highlight: 'Random Forest',
    before: 'A ',
    after:
      " model predicts next week's consumption so you can plan and cut waste early.",
  },
  {
    icon: 'map-location-dot',
    title: 'Pin & report',
    description:
      'Drop a pin on the map, attach a photo, and send a complaint straight to your zone admin in under a minute.',
  },
  {
    icon: 'user-shield',
    title: 'Admin console',
    description:
      'Admins see usage by zone, open complaints and anomaly counts at a glance, and resolve issues with one click.',
  },
  {
    icon: 'shield-halved',
    title: 'Private by design',
    forest: true,
    highlight: 'JWT',
    before: 'Every request is checked with ',
    after:
      ' tokens and role guards. Your readings belong to you — and only you.',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    icon: '1',
    title: 'Log your usage',
    description:
      'Add a reading in seconds — by hand, CSV, or sample data. The more history, the smarter the insights.',
  },
  {
    icon: '2',
    title: 'Get smart alerts',
    description:
      'The ML service scans your history after every upload and alerts you only when something looks genuinely wrong.',
  },
  {
    icon: '3',
    title: 'Report & resolve',
    description:
      "Spot a leak or burst pipe? Pin it, photograph it, submit it. Admins track it until it's fixed.",
  },
];

export const DASHBOARD_BARS = [
  { label: 'Mon', value: '430', height: 52 },
  { label: 'Tue', value: '505', height: 61 },
  { label: 'Wed', value: '390', height: 47 },
  { label: 'Thu', value: '912 ⚠', height: 95, variant: 'anom' },
  { label: 'Fri', value: '455', height: 55 },
  { label: 'Sat', value: '580', height: 70 },
  { label: 'Sun', value: '830 ⚠', height: 86, variant: 'anom' },
];

export const RAIN_BARS = [
  { label: 'Mon', value: '4', height: 22, variant: 'rain' },
  { label: 'Tue', value: '12', height: 56, variant: 'rain' },
  { label: 'Wed', value: '2', height: 14, variant: 'rain' },
  { label: 'Thu', value: '0', height: 6, variant: 'rain' },
  { label: 'Fri', value: '18', height: 84, variant: 'rain' },
  { label: 'Sat', value: '9', height: 44, variant: 'rain' },
  { label: 'Sun', value: '6', height: 30, variant: 'rain' },
];

export const WASTE_BARS = [
  { label: 'Mon', value: '32', height: 26, variant: 'anom' },
  { label: 'Tue', value: '45', height: 38, variant: 'anom' },
  { label: 'Wed', value: '24', height: 20, variant: 'anom' },
  { label: 'Thu', value: '118', height: 94, variant: 'anom' },
  { label: 'Fri', value: '38', height: 32, variant: 'anom' },
  { label: 'Sat', value: '64', height: 52, variant: 'anom' },
  { label: 'Sun', value: '92', height: 74, variant: 'anom' },
];

export const DEFAULT_LOCATION_ANALYSIS = {
  location: 'New Delhi',
  displayName: 'New Delhi, Delhi, India',
  lat: 28.6139,
  lon: 77.209,
  bounds: null,
  geojson: null,
  temp: '28 °C',
  tempHint: 'Feels warm',
  moisture: '42%',
  moistureHint: 'Soil moisture',
  humidity: '64%',
  humidityHint: 'Moderate',
  windSpeed: '14 km/h',
  windHint: 'Light breeze',
  groundLevel: '14.2 m',
  groundHint: 'Depth to water table',
  consumptionBars: DASHBOARD_BARS,
  rainBars: RAIN_BARS,
  wasteBars: WASTE_BARS,
  hotspots: [
    { dLat: 0.012, dLon: 0.016, radius: 2200, level: 'high' },
    { dLat: -0.015, dLon: -0.018, radius: 2600, level: 'mid' },
    { dLat: -0.012, dLon: 0.022, radius: 2400, level: 'low' },
  ],
};

function hashLocation(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) % 100000;
  }
  return h;
}

export function getLocationAnalysis(rawLocation, geo = null) {
  const location = geo?.shortName || rawLocation.trim() || DEFAULT_LOCATION_ANALYSIS.location;
  const lat = geo?.lat ?? DEFAULT_LOCATION_ANALYSIS.lat;
  const lon = geo?.lon ?? DEFAULT_LOCATION_ANALYSIS.lon;
  const displayName = geo?.displayName || location;
  const bounds = geo?.bounds ?? null;
  const geojson = geo?.geojson ?? null;

  if (location.toLowerCase() === 'new delhi' && !geo) {
    return DEFAULT_LOCATION_ANALYSIS;
  }

  const seed = hashLocation(location.toLowerCase());
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const temp = 22 + (seed % 15);
  const moisture = 28 + ((seed >> 2) % 45);
  const humidity = 42 + ((seed >> 3) % 42);
  const windSpeed = 6 + ((seed >> 4) % 24);
  const groundLevel = (8 + ((seed >> 5) % 18) + (seed % 10) * 0.1).toFixed(1);

  const rawConsumption = days.map((_, i) => 360 + ((seed + i * 137) % 490));
  const maxConsumption = Math.max(...rawConsumption);
  const consumptionBars = days.map((label, i) => {
    const val = rawConsumption[i];
    const isAnom = val >= 740;
    return {
      label,
      value: isAnom ? `${val} ⚠` : String(val),
      height: Math.max(18, Math.round((val / maxConsumption) * 95)),
      variant: isAnom ? 'anom' : undefined,
    };
  });

  const rawRain = days.map((_, i) => ((seed + i * 19) % 24));
  const maxRain = Math.max(...rawRain, 1);
  const rainBars = days.map((label, i) => ({
    label,
    value: String(rawRain[i]),
    height: Math.max(8, Math.round((rawRain[i] / maxRain) * 90)),
    variant: 'rain',
  }));

  const rawWaste = days.map((_, i) => 22 + ((seed + i * 53) % 98));
  const maxWaste = Math.max(...rawWaste);
  const wasteBars = days.map((label, i) => ({
    label,
    value: String(rawWaste[i]),
    height: Math.max(14, Math.round((rawWaste[i] / maxWaste) * 92)),
    variant: 'anom',
  }));

  return {
    location,
    displayName,
    lat,
    lon,
    bounds,
    geojson,
    temp: `${temp} °C`,
    tempHint: temp >= 32 ? 'High heat' : temp <= 24 ? 'Cool' : 'Feels warm',
    moisture: `${moisture}%`,
    moistureHint: moisture < 35 ? 'Dry soil' : 'Soil moisture',
    humidity: `${humidity}%`,
    humidityHint: humidity >= 70 ? 'Humid' : 'Moderate',
    windSpeed: `${windSpeed} km/h`,
    windHint: windSpeed >= 20 ? 'Breezy' : 'Light breeze',
    groundLevel: `${groundLevel} m`,
    groundHint: 'Depth to water table',
    consumptionBars,
    rainBars,
    wasteBars,
    hotspots: [
      {
        dLat: ((seed % 30) - 15) * 0.0012,
        dLon: (((seed >> 2) % 30) - 15) * 0.0012,
        radius: 2200,
        level: 'high',
      },
      {
        dLat: (((seed >> 3) % 36) - 18) * 0.0012,
        dLon: (((seed >> 4) % 36) - 18) * 0.0012,
        radius: 2600,
        level: 'mid',
      },
      {
        dLat: (((seed >> 5) % 40) - 20) * 0.0012,
        dLon: (((seed >> 6) % 40) - 20) * 0.0012,
        radius: 2400,
        level: 'low',
      },
    ],
  };
}

export const INITIAL_READINGS = [
  { id: 1, date: '28 Dec 2026', litres: 430, category: 'Bathroom', status: 'Normal' },
  { id: 2, date: '27 Dec 2026', litres: 505, category: 'Kitchen', status: 'Normal' },
  { id: 3, date: '26 Dec 2026', litres: 912, category: 'Bathroom', status: 'Flagged anomaly' },
];

export const INITIAL_ALERTS = [
  {
    id: 4821,
    title: 'Unusually high usage detected — 912 L',
    before: 'Thursday, 26 Dec was ',
    bold: '2.4× your daily average',
    after: '. A leaking outdoor tap or running cistern is a common cause.',
    when: '2 days ago · reading #4821',
    unread: true,
    type: 'warning',
  },
  {
    id: 4830,
    title: 'Unusually high usage detected — 830 L',
    before: 'Sunday, 28 Dec exceeded your normal range. Consider ',
    pink: 'filing a complaint',
    after: " if you can't find the source.",
    when: 'Today · reading #4830',
    unread: true,
    type: 'warning',
  },
  {
    id: 4800,
    title: 'Weekly summary ready',
    before:
      'You used 3,690 L this week — 6% less than the previous week. Keep it up! 💧',
    when: '1 week ago',
    unread: false,
    type: 'ok',
  },
];

export const FORECAST_BARS = [
  { label: 'Mon', value: '440', height: 48, variant: 'pred' },
  { label: 'Tue', value: '480', height: 52, variant: 'pred' },
  { label: 'Wed', value: '415', height: 45, variant: 'pred' },
  { label: 'Thu', value: '465', height: 50, variant: 'pred' },
  { label: 'Fri', value: '510', height: 55, variant: 'pred' },
  { label: 'Sat', value: '610', height: 66, variant: 'pred' },
  { label: 'Sun', value: '500', height: 53, variant: 'pred' },
];

export const INITIAL_COMPLAINTS = [
  {
    id: 1,
    description: 'Water pooling near the community tap',
    date: '26 Dec',
    status: 'In progress',
  },
  {
    id: 2,
    description: 'Continuous hissing sound from main valve',
    date: '20 Dec',
    status: 'Resolved',
  },
  {
    id: 3,
    description: 'Broken pipe on 4th street corner',
    date: '14 Dec',
    status: 'Open',
  },
];

export const ZONE_USAGE_BARS = [
  { label: 'A', value: '52', height: 88 },
  { label: 'B', value: '37', height: 62 },
  { label: 'C', value: '44', height: 74 },
  { label: 'D', value: '29', height: 50 },
];

export const INITIAL_ADMIN_COMPLAINTS = [
  { id: 1, title: 'Water pooling near community tap', zone: 'A', status: 'Open' },
  { id: 2, title: 'Low pressure in Block C line', zone: 'C', status: 'Open' },
  { id: 3, title: 'Burst pipe near school gate', zone: 'B', status: 'In progress' },
  { id: 4, title: 'Sewage mixing with supply line', zone: 'D', status: 'In progress' },
];
