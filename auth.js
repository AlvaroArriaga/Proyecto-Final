const API_BASE = 'http://localhost:3000/api';

function getSession() {
  try {
    return JSON.parse(localStorage.getItem('proyectohub_session') || 'null');
  } catch {
    return null;
  }
}

function saveSession(session) {
  localStorage.setItem('proyectohub_session', JSON.stringify(session));
}

function clearSession() {
  localStorage.removeItem('proyectohub_session');
  localStorage.removeItem('token');
}

function apiFetch(path, options = {}) {
  const session = getSession();
  const headers = { ...(options.headers || {}) };
  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  return fetch(`${API_BASE}${path}`, { ...options, headers }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Error en la solicitud');
    return data;
  });
}

function requireAuth() {
  const session = getSession();
  if (!session?.token) {
    window.location.href = 'login.html';
    return null;
  }
  return session;
}

function logout() {
  clearSession();
  window.location.href = 'login.html';
}
