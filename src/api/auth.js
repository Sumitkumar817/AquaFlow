const API_BASE = '/api/auth';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error(
      'Could not reach the auth server. Make sure the backend is running on port 5000.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(data?.error || 'Request failed. Please try again.');
    error.status = response.status;
    throw error;
  }

  return data;
}

export function signupUser({ fullName, email, password, state }) {
  return request('/signup', {
    method: 'POST',
    body: JSON.stringify({ fullName, email, password, state }),
  });
}

export function loginUser({ email, password }) {
  return request('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logoutUser() {
  return request('/logout', {
    method: 'POST',
  });
}

export function fetchCurrentUser() {
  return request('/me', {
    method: 'GET',
  });
}
