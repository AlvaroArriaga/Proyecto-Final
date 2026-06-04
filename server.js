const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'proyectohub.sqlite');
const JWT_SECRET = process.env.JWT_SECRET || 'proyectohub-secret';

app.use(cors());
app.use(express.json());

// Servir archivos estáticos del frontend
const FRONTEND_PATH = path.join(__dirname, '../FrontEnd');
app.use(express.static(FRONTEND_PATH));

// Ruta raíz - redirige a login
app.get('/', (req, res) => {
  res.redirect('/login.html');
});

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('No se pudo abrir la base de datos:', err.message);
  } else {
    console.log('Conectado a SQLite en', DB_PATH);
    initDb();
  }
});

function initDb() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      correo TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      rol TEXT NOT NULL DEFAULT 'usuario',
      fecha_registro TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS estudiantes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT,
      carrera TEXT,
      fecha_nacimiento TEXT,
      fecha_registro TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.all(`PRAGMA table_info(estudiantes)`, (err, columns) => {
      if (!err && Array.isArray(columns) && !columns.some(col => col.name === 'fecha_nacimiento')) {
        db.run(`ALTER TABLE estudiantes ADD COLUMN fecha_nacimiento TEXT`);
      }
    });

    db.run(`CREATE TABLE IF NOT EXISTS asesores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT,
      especialidad TEXT,
      fecha_registro TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS organizaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      direccion TEXT,
      contacto TEXT,
      fecha_registro TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS proyectos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      objetivo TEXT,
      generacion TEXT,
      estado TEXT DEFAULT 'Pendiente',
      estudiante_id INTEGER,
      asesor_id INTEGER,
      organizacion_id INTEGER,
      fecha_creacion TEXT DEFAULT CURRENT_TIMESTAMP,
      fecha_actualizacion TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS actividades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      proyecto_id INTEGER NOT NULL,
      descripcion TEXT NOT NULL,
      fecha_limite TEXT,
      estado TEXT DEFAULT 'Pendiente',
      fecha_creacion TEXT DEFAULT CURRENT_TIMESTAMP,
      fecha_actualizacion TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS avances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actividad_id INTEGER NOT NULL,
      evidencia_url TEXT,
      descripcion_avance TEXT,
      comentario_asesor TEXT,
      estado_avance TEXT DEFAULT 'Pendiente',
      fecha_registro TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    const adminHash = bcrypt.hashSync('admin123', 10);
    const userHash = bcrypt.hashSync('user123', 10);

    db.run(`INSERT OR IGNORE INTO usuarios (id, nombre, correo, password, rol) VALUES (1, 'Administrador', 'admin@proyectohub.com', ?, 'admin')`, [adminHash]);
    db.run(`INSERT OR IGNORE INTO usuarios (id, nombre, correo, password, rol) VALUES (2, 'Usuario', 'usuario@proyectohub.com', ?, 'usuario')`, [userHash]);

    db.run(`INSERT OR IGNORE INTO estudiantes (id, nombre, email, carrera) VALUES (1, 'Juan Pérez', 'juan@email.com', 'Ingeniería en Sistemas')`);
    db.run(`INSERT OR IGNORE INTO asesores (id, nombre, email, especialidad) VALUES (1, 'Dr. Carlos López', 'carlos@email.com', 'Desarrollo de Software')`);
    db.run(`INSERT OR IGNORE INTO organizaciones (id, nombre, direccion, contacto) VALUES (1, 'Fundación Comunitaria', 'Calle Principal 123', 'contacto@fundacion.org')`);

    db.run(`INSERT OR IGNORE INTO proyectos (id, titulo, objetivo, generacion, estado, estudiante_id, asesor_id, organizacion_id) VALUES
      (1, 'Proyecto Demo', 'Proyecto de ejemplo para seguimiento', '2026', 'En Progreso', 1, 1, 1)`);
    db.run(`INSERT OR IGNORE INTO actividades (id, proyecto_id, descripcion, fecha_limite, estado) VALUES
      (1, 1, 'Revisión inicial del proyecto', '2026-06-10', 'En Progreso')`);
    db.run(`INSERT OR IGNORE INTO avances (id, actividad_id, evidencia_url, descripcion_avance, comentario_asesor, estado_avance) VALUES
      (1, 1, 'https://example.com/evidencia', 'Avance inicial registrado', 'Buen inicio', 'En Progreso')`);
  });
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ ok: false, message: 'Token requerido' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ ok: false, message: 'Token inválido' });
  }
}

function adminOnly(req, res, next) {
  if (req.user?.rol !== 'admin') {
    return res.status(403).json({ ok: false, message: 'Acceso restringido solo para administradores' });
  }
  next();
}

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function runOne(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function runInsert(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID });
    });
  });
}

function runUpdate(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
}

function runDelete(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
}

app.get('/api/health', (req, res) => res.json({ ok: true, message: 'API funcionando con SQLite' }));

app.post('/api/auth/register', async (req, res) => {
  const { nombre, correo, password, rol = 'usuario' } = req.body;
  if (!nombre || !correo || !password) return res.status(400).json({ ok: false, message: 'Nombre, correo y contraseña son requeridos' });

  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = await runInsert('INSERT INTO usuarios (nombre, correo, password, rol) VALUES (?, ?, ?, ?)', [nombre, correo, hash, rol]);
    res.status(201).json({ ok: true, id: result.id, message: 'Usuario creado correctamente' });
  } catch (error) {
    if (error && error.message && error.message.includes('UNIQUE')) {
      return res.status(409).json({ ok: false, message: 'El correo ya está registrado' });
    }
    console.error('Error registrando usuario:', error);
    res.status(500).json({ ok: false, message: 'Error registrando usuario' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { correo, password } = req.body;
  if (!correo || !password) return res.status(400).json({ ok: false, message: 'Correo y contraseña requeridos' });

  const user = await runOne('SELECT * FROM usuarios WHERE correo = ?', [correo]);
  if (!user) return res.status(401).json({ ok: false, message: 'Credenciales inválidas' });

  const valid = bcrypt.compareSync(password, user.password);
  if (!valid) return res.status(401).json({ ok: false, message: 'Credenciales inválidas' });

  const token = jwt.sign({ id: user.id, nombre: user.nombre, correo: user.correo, rol: user.rol }, JWT_SECRET, { expiresIn: '8h' });
  res.json({ ok: true, token, usuario: { id: user.id, nombre: user.nombre, correo: user.correo, rol: user.rol } });
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  const user = await runOne('SELECT id, nombre, correo, rol FROM usuarios WHERE id = ?', [req.user.id]);
  res.json({ ok: true, usuario: user });
});

// CRUD genérico de usuarios
app.get('/api/usuarios', authMiddleware, async (req, res) => {
  const rows = await runQuery('SELECT id, nombre, correo, rol FROM usuarios ORDER BY id DESC');
  res.json(rows);
});
app.get('/api/usuarios/:id', authMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  if (req.user.rol !== 'admin' && req.user.id !== id) {
    return res.status(403).json({ ok: false, message: 'Acceso restringido' });
  }
  const user = await runOne('SELECT id, nombre, correo, rol FROM usuarios WHERE id = ?', [id]);
  if (!user) return res.status(404).json({ ok: false, message: 'Usuario no encontrado' });
  res.json({ ok: true, data: user });
});
app.post('/api/usuarios', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { nombre, correo, password, rol = 'usuario' } = req.body;
    if (!nombre || !correo || !password) return res.status(400).json({ ok: false, message: 'Datos incompletos' });
    const hash = bcrypt.hashSync(password, 10);
    const result = await runInsert('INSERT INTO usuarios (nombre, correo, password, rol) VALUES (?, ?, ?, ?)', [nombre, correo, hash, rol]);
    res.status(201).json({ ok: true, id: result.id });
  } catch (error) {
    if (error && error.message && error.message.includes('UNIQUE')) {
      return res.status(409).json({ ok: false, message: 'El correo ya está registrado' });
    }
    console.error('Error creando usuario:', error);
    res.status(500).json({ ok: false, message: 'Error creando usuario' });
  }
});

app.put('/api/usuarios/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { nombre, correo, rol } = req.body;
    await runUpdate('UPDATE usuarios SET nombre = ?, correo = ?, rol = ? WHERE id = ?', [nombre, correo, rol, req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    if (error && error.message && error.message.includes('UNIQUE')) {
      return res.status(409).json({ ok: false, message: 'El correo ya está registrado' });
    }
    console.error('Error actualizando usuario:', error);
    res.status(500).json({ ok: false, message: 'Error actualizando usuario' });
  }
});

app.delete('/api/usuarios/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    await runDelete('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error('Error eliminando usuario:', error);
    res.status(500).json({ ok: false, message: 'Error eliminando usuario' });
  }
});

// Tablas CRUD
const tables = [
  ['estudiantes', 'SELECT * FROM estudiantes ORDER BY id DESC'],
  ['asesores', 'SELECT * FROM asesores ORDER BY id DESC'],
  ['organizaciones', 'SELECT * FROM organizaciones ORDER BY id DESC'],
  ['proyectos', 'SELECT * FROM proyectos ORDER BY id DESC'],
  ['actividades', 'SELECT * FROM actividades ORDER BY id DESC'],
  ['avances', 'SELECT * FROM avances ORDER BY id DESC']
];

function makeCrud(resource, selectSql, insertSql, updateSql, deleteSql) {
  app.get(`/api/${resource}`, authMiddleware, async (req, res) => {
    try {
      const rows = await runQuery(selectSql);
      res.json({ ok: true, data: rows });
    } catch (error) {
      res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.get(`/api/${resource}/:id`, authMiddleware, async (req, res) => {
    try {
      const row = await runOne(`SELECT * FROM ${resource} WHERE id = ?`, [req.params.id]);
      if (!row) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, data: row });
    } catch (error) {
      res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(`/api/${resource}`, authMiddleware, async (req, res) => {
    try {
      const result = await runInsert(insertSql, Object.values(req.body));
      res.status(201).json({ ok: true, id: result.id, data: { id: result.id, ...req.body } });
    } catch (error) {
      res.status(400).json({ ok: false, message: error.message });
    }
  });

  app.put(`/api/${resource}/:id`, authMiddleware, async (req, res) => {
    try {
      const values = Object.values(req.body);
      const result = await runUpdate(updateSql, [...values, req.params.id]);
      res.json({ ok: true, changes: result.changes });
    } catch (error) {
      res.status(400).json({ ok: false, message: error.message });
    }
  });

  app.delete(`/api/${resource}/:id`, authMiddleware, async (req, res) => {
    try {
      const result = await runDelete(deleteSql, [req.params.id]);
      res.json({ ok: true, changes: result.changes });
    } catch (error) {
      res.status(400).json({ ok: false, message: error.message });
    }
  });
}

makeCrud('estudiantes',
  'SELECT * FROM estudiantes ORDER BY id DESC',
  'INSERT INTO estudiantes (nombre, email, carrera, fecha_nacimiento) VALUES (?, ?, ?, ?)',
  'UPDATE estudiantes SET nombre = ?, email = ?, carrera = ?, fecha_nacimiento = ? WHERE id = ?',
  'DELETE FROM estudiantes WHERE id = ?');

makeCrud('asesores',
  'SELECT * FROM asesores ORDER BY id DESC',
  'INSERT INTO asesores (nombre, email, especialidad) VALUES (?, ?, ?)',
  'UPDATE asesores SET nombre = ?, email = ?, especialidad = ? WHERE id = ?',
  'DELETE FROM asesores WHERE id = ?');

makeCrud('organizaciones',
  'SELECT * FROM organizaciones ORDER BY id DESC',
  'INSERT INTO organizaciones (nombre, direccion, contacto) VALUES (?, ?, ?)',
  'UPDATE organizaciones SET nombre = ?, direccion = ?, contacto = ? WHERE id = ?',
  'DELETE FROM organizaciones WHERE id = ?');

makeCrud('proyectos',
  'SELECT * FROM proyectos ORDER BY id DESC',
  'INSERT INTO proyectos (titulo, objetivo, generacion, estado, estudiante_id, asesor_id, organizacion_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
  'UPDATE proyectos SET titulo = ?, objetivo = ?, generacion = ?, estado = ?, estudiante_id = ?, asesor_id = ?, organizacion_id = ? WHERE id = ?',
  'DELETE FROM proyectos WHERE id = ?');

makeCrud('actividades',
  'SELECT * FROM actividades ORDER BY id DESC',
  'INSERT INTO actividades (proyecto_id, descripcion, fecha_limite, estado) VALUES (?, ?, ?, ?)',
  'UPDATE actividades SET proyecto_id = ?, descripcion = ?, fecha_limite = ?, estado = ? WHERE id = ?',
  'DELETE FROM actividades WHERE id = ?');

makeCrud('avances',
  'SELECT * FROM avances ORDER BY id DESC',
  'INSERT INTO avances (actividad_id, evidencia_url, descripcion_avance, comentario_asesor, estado_avance) VALUES (?, ?, ?, ?, ?)',
  'UPDATE avances SET actividad_id = ?, evidencia_url = ?, descripcion_avance = ?, comentario_asesor = ?, estado_avance = ? WHERE id = ?',
  'DELETE FROM avances WHERE id = ?');

app.listen(PORT, () => console.log(`Servidor listo en http://localhost:${PORT}`));
