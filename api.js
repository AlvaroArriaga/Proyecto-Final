// ==========================================
// API FRONTEND - Gestor de llamadas a la API
// ==========================================

const API_BASE = 'http://localhost:3000/api';

// ========== SESIÓN Y AUTENTICACIÓN ==========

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

// ========== LLAMADAS API GENÉRICAS ==========

async function apiFetch(path, options = {}) {
  const session = getSession();
  const headers = { ...(options.headers || {}) };
  
  if (!headers['Content-Type'] && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  
  if (!response.ok) {
    if (response.status === 401) {
      clearSession();
      window.location.href = 'login.html';
    }
    throw new Error(data.message || `Error: ${response.status}`);
  }
  
  return data;
}

// ========== AUTENTICACIÓN ==========

async function login(correo, password) {
  try {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, password })
    });
    saveSession({ token: res.token, usuario: res.usuario });
    return res;
  } catch (error) {
    throw error;
  }
}

async function register(nombre, correo, password) {
  try {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nombre, correo, password })
    });
    return res;
  } catch (error) {
    throw error;
  }
}

async function getCurrentUser() {
  try {
    const res = await apiFetch('/auth/me');
    return res.usuario;
  } catch (error) {
    clearSession();
    throw error;
  }
}

// ========== PERMISOS Y CONTROL DE ACCESO ==========

function hideEntidadesLinkIfNotAdmin() {
  const session = getSession();
  if (session?.usuario?.rol !== 'admin') {
    // Buscar todos los enlaces a gestionar_entidades.html y ocultarlos
    const entidadesLinks = document.querySelectorAll('a[href="gestionar_entidades.html"]');
    entidadesLinks.forEach(link => {
      link.style.display = 'none';
    });
  }
}

// ========== CRUD GENÉRICO ==========

async function getAll(resource) {
  try {
    const res = await apiFetch(`/${resource}`);
    return res.data || res;
  } catch (error) {
    console.error(`Error obteniendo ${resource}:`, error);
    return [];
  }
}

async function getById(resource, id) {
  try {
    const res = await apiFetch(`/${resource}/${id}`);
    return res.data;
  } catch (error) {
    console.error(`Error obteniendo ${resource} ${id}:`, error);
    return null;
  }
}

async function create(resource, data) {
  try {
    const res = await apiFetch(`/${resource}`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
    return { ok: true, id: res.id, data: res.data };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

async function update(resource, id, data) {
  try {
    const res = await apiFetch(`/${resource}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    return { ok: true, changes: res.changes };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

async function deleteResource(resource, id) {
  try {
    const res = await apiFetch(`/${resource}/${id}`, {
      method: 'DELETE'
    });
    return { ok: true, changes: res.changes };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

// ========== USUARIOS ==========

async function obtenerUsuarios() {
  return getAll('usuarios');
}

async function crearUsuario(usuario) {
  return create('usuarios', usuario);
}

async function actualizarUsuario(id, usuario) {
  return update('usuarios', id, usuario);
}

async function eliminarUsuario(id) {
  return deleteResource('usuarios', id);
}

// ========== ESTUDIANTES ==========

async function obtenerEstudiantes() {
  return getAll('estudiantes');
}

async function crearEstudiante(estudiante) {
  return create('estudiantes', estudiante);
}

async function actualizarEstudiante(id, estudiante) {
  return update('estudiantes', id, estudiante);
}

async function eliminarEstudiante(id) {
  return deleteResource('estudiantes', id);
}

// ========== ASESORES ==========

async function obtenerAsesores() {
  return getAll('asesores');
}

async function crearAsesor(asesor) {
  return create('asesores', asesor);
}

async function actualizarAsesor(id, asesor) {
  return update('asesores', id, asesor);
}

async function eliminarAsesor(id) {
  return deleteResource('asesores', id);
}

// ========== ORGANIZACIONES ==========

async function obtenerOrganizaciones() {
  return getAll('organizaciones');
}

async function crearOrganizacion(organizacion) {
  return create('organizaciones', organizacion);
}

async function actualizarOrganizacion(id, organizacion) {
  return update('organizaciones', id, organizacion);
}

async function eliminarOrganizacion(id) {
  return deleteResource('organizaciones', id);
}

// ========== PROYECTOS ==========

async function obtenerProyectos() {
  return getAll('proyectos');
}

async function obtenerProyecto(id) {
  return getById('proyectos', id);
}

async function crearProyecto(proyecto) {
  return create('proyectos', proyecto);
}

async function actualizarProyecto(id, proyecto) {
  return update('proyectos', id, proyecto);
}

async function eliminarProyecto(id) {
  return deleteResource('proyectos', id);
}

// ========== ACTIVIDADES ==========

async function obtenerActividades(proyectoId = null) {
  const actividades = await getAll('actividades');
  if (proyectoId) {
    return actividades.filter(a => a.proyecto_id === parseInt(proyectoId, 10));
  }
  return actividades;
}

async function obtenerActividad(id) {
  return getById('actividades', id);
}

async function crearActividad(actividad) {
  return create('actividades', actividad);
}

async function actualizarActividad(id, actividad) {
  return update('actividades', id, actividad);
}

async function eliminarActividad(id) {
  return deleteResource('actividades', id);
}

// ========== AVANCES ==========

async function obtenerAvances(actividadId = null) {
  const avances = await getAll('avances');
  if (actividadId) {
    return avances.filter(a => a.actividad_id === parseInt(actividadId, 10));
  }
  return avances;
}

async function obtenerAvance(id) {
  return getById('avances', id);
}

async function crearAvance(avance) {
  return create('avances', avance);
}

async function actualizarAvance(id, avance) {
  return update('avances', id, avance);
}

async function eliminarAvance(id) {
  return deleteResource('avances', id);
}

// ========== UTILIDADES ==========

async function obtenerEstadisticas() {
  try {
    const proyectos = await obtenerProyectos();
    const actividades = await obtenerActividades();
    
    const totalProyectos = proyectos.length;
    const proyectosActivos = proyectos.filter(p => p.estado !== 'Completado').length;
    
    const totalActividades = actividades.length;
    const actividadesCompletadas = actividades.filter(a => a.estado === 'Completado').length;
    const actividadesPendientes = actividades.filter(a => a.estado === 'Pendiente').length;
    
    return {
      totalProyectos,
      proyectosActivos,
      totalActividades,
      actividadesCompletadas,
      actividadesPendientes,
      porcentajeCompletadas: totalActividades > 0 ? Math.round((actividadesCompletadas / totalActividades) * 100) : 0
    };
  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    return {};
  }
}

async function obtenerProyectoDetallado(proyectoId) {
  try {
    const proyecto = await obtenerProyecto(proyectoId);
    const actividades = await obtenerActividades(proyectoId);
    const avances = await obtenerAvances();
    
    return {
      ...proyecto,
      actividades: actividades.map(act => ({
        ...act,
        avances: avances.filter(av => av.actividad_id === act.id)
      }))
    };
  } catch (error) {
    console.error('Error obteniendo proyecto detallado:', error);
    return null;
  }
}
