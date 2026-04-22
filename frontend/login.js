const formLogin = document.getElementById('formLogin');
const msg = document.getElementById('msg');

formLogin.addEventListener('submit', async (e) => {

  e.preventDefault();

  msg.textContent = 'Validando...';
  msg.style.color = 'blue';

  const body = {                
    usuario: document.getElementById('usuario').value.trim(),
    password: document.getElementById('password').value.trim()
  };

  try {

    const resp = await fetch('/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await resp.json();

    if (!resp.ok) {
      msg.textContent = data.error || 'Error';
      msg.style.color = 'red';
      return;
    }

    localStorage.setItem('token', data.token);
    localStorage.setItem('usuario', data.usuario);
    localStorage.setItem('rol', data.rol);

    msg.textContent = 'Bienvenido ' + data.usuario;
    msg.style.color = 'green';

    setTimeout(() => {
      window.location.href = 'portada.html';
    }, 1000);

  } catch (error) {

    msg.textContent = 'Error de conexión';
    msg.style.color = 'red';

  }

});

const btnRegistro = document.getElementById('btnRegistro');

btnRegistro.addEventListener('click', async () => {

  const usuario = document.getElementById('usuario').value.trim();
  const password = document.getElementById('password').value.trim();

  if (!usuario || !password) {
    msg.textContent = 'Ingresa usuario y contraseña';
    msg.style.color = 'red';
    return;
  }

  msg.textContent = 'Registrando...';
  msg.style.color = 'blue';

  try {
    const resp = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password })
    });

    const data = await resp.json();

    if (!resp.ok) {
      msg.textContent = data.error;
      msg.style.color = 'red';
      return;
    }

    msg.textContent = 'Usuario creado, ahora inicia sesión';
    msg.style.color = 'green';

  } catch (error) {
    msg.textContent = 'Error de conexión';
    msg.style.color = 'red';
  }
});