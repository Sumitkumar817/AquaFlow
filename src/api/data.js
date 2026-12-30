async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Request failed.');
  }

  return data;
}

export function fetchReadings() {
  return apiRequest('/api/readings');
}

export function createReading(reading) {
  return apiRequest('/api/readings', {
    method: 'POST',
    body: JSON.stringify(reading),
  });
}

export function fetchAlerts() {
  return apiRequest('/api/alerts');
}

export function markAlertRead(id) {
  return apiRequest(`/api/alerts/${id}/read`, {
    method: 'PATCH',
  });
}

export function fetchComplaints() {
  return apiRequest('/api/complaints');
}

export function createComplaint(complaint) {
  return apiRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify(complaint),
  });
}

export function advanceComplaintStatus(id) {
  return apiRequest(`/api/complaints/${id}/status`, {
    method: 'PATCH',
  });
}
