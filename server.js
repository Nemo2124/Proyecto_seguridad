const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const connection = require('./db');
const path = require('path');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = 3000;

app.use(cors({
    origin: 'http://localhost:3000'
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'frontend')));

//RateLimit
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // máximo 5 intentos
  message: { error: 'Demasiados intentos, intenta más tarde' },
  standardHeaders: true,
  legacyHeaders: false,
});


const JWT_SECRET = 'esto-es-una-contraseña-segura';

// LOGIN CON PARCHE
app.post('/api/login', loginLimiter, (req, res) => {
  const { usuario, password } = req.body;

  if (!usuario || !password) {
    return res.status(400).json({ error: 'Faltan datos' });
  }

  connection.query(
    'SELECT id, usuario, password, rol FROM usuarios WHERE usuario = ?',
    [usuario],
    async (err, rows) => {
      if (err) return res.status(500).json({ error: 'Error BD' });

      if (rows.length === 0) {
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      const user = rows[0];

      let coincide = false;

      // 🔥 PARCHE: detectar si es hash
      if (user.password.startsWith('$2b$')) {
        coincide = await bcrypt.compare(password, user.password);
      } else {
        coincide = password === user.password;
      }

      if (!coincide) {
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      const token = jwt.sign(
        { id: user.id, usuario: user.usuario, rol: user.rol },
        JWT_SECRET,
        { expiresIn: '2h' }
      );

      res.json({ token, usuario: user.usuario, rol: user.rol });
    }
  );
});

// Middleware
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No autorizado' });
  }

  const token = header.split(' ')[1];

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'No autenticado' });
    if (!roles.includes(req.user.rol)) return res.status(403).json({ error: 'No autorizado' });
    next();
  };
}

// PROYECTOS
app.get('/api/proyectos', auth, requireRole('admin', 'consulta'), (req, res) => {
  connection.query('SELECT * FROM proyectos', (err, results) => {
    if (err) return res.status(500).json({ error: 'Error' });
    res.json(results);
  });
});

app.post('/api/proyectos', auth, requireRole('admin'), (req, res) => {
  const { nombre, descripcion, fecha, prioridad } = req.body;

  connection.query(
    'INSERT INTO proyectos (nombre, descripcion, fecha, prioridad) VALUES (?, ?, ?, ?)',
    [nombre, descripcion, fecha, prioridad],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'Error' });
      res.json({ mensaje: 'Proyecto creado', id: result.insertId });
    }
  );
});

// ACTIVIDADES
app.get('/api/actividades', auth, requireRole('admin','consulta'), (req,res)=>{
  connection.query('SELECT * FROM actividades', (err,rows)=>{
    if(err) return res.status(500).json({error:'Error'});
    res.json(rows);
  });
});

app.post('/api/actividades', auth, requireRole('admin'), (req,res)=>{
  const { titulo, detalle } = req.body;

  connection.query(
    'INSERT INTO actividades (titulo, detalle) VALUES (?,?)',
    [titulo, detalle],
    (err)=>{
      if(err) return res.status(500).json({error:'Error'});
      res.json({mensaje:'Actividad creada'});
    }
  );
});

// REGISTRAR
app.post('/registrar', async (req, res) => {
  const { usuario, password, rol } = req.body;

  connection.query('SELECT * FROM usuarios WHERE usuario = ?', [usuario], async (err, results) => {
    if (results.length > 0) return res.send('Usuario ya existe');

    const hash = await bcrypt.hash(password, 10);

    connection.query(
      'INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)',
      [usuario, hash, rol],
      () => {
        res.send('<h3>Usuario registrado</h3><a href="/">Volver</a>');
      }
    );
  });
});

// CAMBIAR PASSWORD
app.post('/cambiar-password', async (req, res) => {
  const { usuario, passwordActual, nuevaPassword } = req.body;

  connection.query('SELECT * FROM usuarios WHERE usuario = ?', [usuario], async (err, results) => {
    if (results.length === 0) return res.send('Usuario no encontrado');

    const user = results[0];

    let coincide = false;

    if (user.password.startsWith('$2b$')) {
      coincide = await bcrypt.compare(passwordActual, user.password);
    } else {
      coincide = passwordActual === user.password;
    }

    if (!coincide) return res.send('Contraseña incorrecta');

    const nuevoHash = await bcrypt.hash(nuevaPassword, 10);

    connection.query(
      'UPDATE usuarios SET password = ? WHERE id = ?',
      [nuevoHash, user.id],
      () => {
        res.send('<h3>Contraseña actualizada</h3><a href="/">Volver</a>');
      }
    );
  });
});

app.get('/usuarios', (req, res) => {
  connection.query('SELECT id, usuario, password, rol FROM usuarios', (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).send('Error al consultar usuarios');
    }

    const rows = results.map(u => `
      <tr>
        <td>${u.id}</td>
        <td>${u.usuario}</td>
        <td style="font-size: 12px;">${u.password.substring(0, 25)}...</td>
        <td>${u.rol}</td>
      </tr>
    `).join('');

    res.send(`
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
      
      <div class="container mt-4">
        <h2 class="mb-3">Usuarios</h2>

        <table class="table table-bordered table-hover">
          <thead class="table-dark">
            <tr>
              <th>ID</th>
              <th>Usuario</th>
              <th>Password</th>
              <th>Rol</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

        <a href="/" class="btn btn-secondary">Volver</a>
      </div>
    `);
  });
});

// REGISTRO DESDE LOGIN (ROL INVITADO)
app.post('/api/register', async (req, res) => {
  const { usuario, password } = req.body;

  if (!usuario || !password) {
    return res.status(400).json({ error: 'Faltan datos' });
  }

  connection.query(
    'SELECT * FROM usuarios WHERE usuario = ?',
    [usuario],
    async (err, results) => {
      if (err) return res.status(500).json({ error: 'Error BD' });

      if (results.length > 0) {
        return res.status(400).json({ error: 'Usuario ya existe' });
      }

      const hash = await bcrypt.hash(password, 10);

      connection.query(
        'INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)',
        [usuario, hash, 'invitado'], // 🔥 aquí se fuerza el rol
        (err) => {
          if (err) return res.status(500).json({ error: 'Error al registrar' });

          res.json({ mensaje: 'Usuario creado correctamente' });
        }
      );
    }
  );
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'portada.html'));
});

app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});