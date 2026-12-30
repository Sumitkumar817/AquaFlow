export async function fetchWeather(lat, lon) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
  });

  let response;
  try {
    response = await fetch(`/api/weather?${params.toString()}`, {
      credentials: 'include',
    });
  } catch {
    throw new Error(
      'Unable to reach the weather service. Make sure the backend is running.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Could not load weather details.');
  }

  return data;
}
