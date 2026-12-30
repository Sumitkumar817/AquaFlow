export async function geocodeLocation(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Please enter a location name to analyze.');
  }

  const params = new URLSearchParams({ q: trimmed });

  let response;
  try {
    response = await fetch(`/api/geocode?${params.toString()}`, {
      credentials: 'include',
    });
  } catch {
    throw new Error(
      'Unable to reach the geocoding service. Make sure the backend is running.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Location lookup failed. Please try again.');
  }

  return data;
}
