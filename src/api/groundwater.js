async function gwRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api/groundwater${path}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error('Could not reach groundwater API on the backend.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    // Preserve structured status payloads from Express/FastAPI (e.g. ml_service_offline)
    const err = new Error(data?.message || data?.error || 'Groundwater request failed.');
    err.payload = data;
    err.status = response.status;
    throw err;
  }

  return data;
}

export function fetchGroundwaterHealth() {
  return gwRequest('/health');
}

export function predictGroundwater({
  latitude,
  longitude,
  locationName,
  forecastHorizon = 'next_observation',
}) {
  return gwRequest('/predict', {
    method: 'POST',
    body: JSON.stringify({
      latitude,
      longitude,
      locationName,
      forecastHorizon,
    }),
  });
}

export function fetchGroundwaterDistricts() {
  return gwRequest('/districts');
}

export function fetchGroundwaterMetrics() {
  return gwRequest('/metrics');
}

export function fetchGroundwaterTrends() {
  return gwRequest('/trends');
}

export function fetchGroundwaterStations() {
  return gwRequest('/stations');
}
