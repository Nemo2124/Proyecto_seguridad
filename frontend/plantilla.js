const API = 'http://localhost:3000/api/actividades';

// Obtenemos los datos directamente del storage
const token = localStorage.getItem('token');
const rol = localStorage.getItem('rol');
const usuario = localStorage.getItem('usuario');

if (!token) {
    window.location.href = 'login.html';
}

// --- FUNCIONES DE APOYO ---

// Función para dejar el formulario como nuevo
function limpiarFormulario() {
    const form = document.getElementById('formActividad');
    if (form) {
        form.reset();
        document.getElementById('id').value = '';
        
        // Regresar el botón a su estado original
        const btnGuardar = form.querySelector('button');
        if (btnGuardar) {
            btnGuardar.textContent = 'Guardar';
            btnGuardar.className = 'btn btn-success'; // Color verde original
        }
    }
}

async function cargar() {
    const lista = document.getElementById('lista');
    const userInfo = document.getElementById('userInfo');
    
    if(userInfo) userInfo.textContent = `${usuario} (${rol})`;

    try {
        const res = await fetch(API, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const data = await res.json();

        if (!Array.isArray(data)) {
            console.error("El servidor no devolvió una lista:", data);
            lista.innerHTML = `<div class="alert alert-danger">Error: ${data.error || 'No se pudieron cargar los datos'}</div>`;
            return;
        }

        lista.innerHTML = '';
        data.forEach(a => {
            // Usamos backticks para el HTML y escapamos comillas simples para los textos
            lista.innerHTML += `
                <div class="card mb-2">
                  <div class="card-body">
                    <h5>${a.titulo}</h5>
                    <p>${a.detalle || ''}</p>
                    ${rol === 'admin' ? `
                      <button onclick="prepararEdicion(${a.id}, '${a.titulo.replace(/'/g, "\\'")}', '${(a.detalle || '').replace(/'/g, "\\'")}')" class="btn btn-warning btn-sm">Editar</button>
                      <button onclick="eliminarActividad(${a.id})" class="btn btn-danger btn-sm">Eliminar</button>
                    ` : ''}
                  </div>
                </div>`;
        });
    } catch (error) {
        console.error("Error al cargar:", error);
    }
}

// --- FUNCIONES GLOBALES (Window) ---

window.prepararEdicion = (id, titulo, detalle) => {
    document.getElementById('id').value = id;
    document.getElementById('titulo').value = titulo;
    document.getElementById('detalle').value = detalle;

    // Cambiar el botón a modo Actualizar
    const btnGuardar = document.querySelector('#formActividad button');
    if (btnGuardar) {
        btnGuardar.textContent = 'Actualizar Actividad';
        btnGuardar.className = 'btn btn-warning'; // Cambia a color naranja
    }
    
    window.scrollTo(0, 0); // Sube la pantalla para ver el form
};

window.eliminarActividad = async (id) => {
    if (!confirm('¿Estás seguro de borrar esta actividad?')) return;
    
    try {
        const res = await fetch(`${API}/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            // Si eliminamos la misma que estamos editando en ese momento, limpiamos el form
            const idEnForm = document.getElementById('id').value;
            if (idEnForm == id) {
                limpiarFormulario();
            }
            cargar();
        }
    } catch (error) {
        console.error("Error al eliminar:", error);
    }
};

window.logout = () => {
    localStorage.clear();
    window.location.href = 'login.html';
};

// --- INICIO AL CARGAR EL DOM ---

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('formActividad');

    // Ocultar form si no es admin
    if (rol !== 'admin') {
        if(form) form.style.display = 'none';
    }

    cargar();

    if(form) {
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const id = document.getElementById('id').value;
            const titulo = document.getElementById('titulo').value;
            const detalle = document.getElementById('detalle').value;

            const metodo = id ? 'PUT' : 'POST';
            const url = id ? `${API}/${id}` : API;

            try {
                const response = await fetch(url, {
                    method: metodo,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ titulo, detalle })
                });

                if (response.ok) {
                    limpiarFormulario();
                    cargar();
                } else {
                    const errorData = await response.json();
                    alert("Error: " + (errorData.error || "No se pudo guardar"));
                }
            } catch (error) {
                console.error("Error en submit:", error);
            }
        });
    }
});