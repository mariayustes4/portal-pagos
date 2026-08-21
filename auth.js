/**
 * SCRIPT DE AUTENTICACIÓN (LOGIN.HTML)
 */

const STORAGE_KEY_USERS = 'novatech_users_db_v2';
const STORAGE_KEY_SESSION = 'novatech_session_v2';

let isRegisterMode = false;

// Usuarios por defecto si la base de datos está vacía
const DEFAULT_USERS = [
  {
    id: 'usr_admin_01',
    name: 'Administrador Principal',
    email: 'admin@empresa.com',
    password: 'admin123',
    role: 'ADMIN',
    status: 'ACTIVO',
    createdAt: '2026-01-10T10:00:00.000Z'
  },
  {
    id: 'usr_user_02',
    name: 'Santiago López',
    email: 'santiago@empresa.com',
    password: 'user123',
    role: 'USER',
    status: 'ACTIVO',
    createdAt: '2026-02-01T12:00:00.000Z'
  }
];

function getUsers() {
  const stored = localStorage.getItem(STORAGE_KEY_USERS);
  if (!stored) {
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(DEFAULT_USERS));
    return DEFAULT_USERS;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return DEFAULT_USERS;
  }
}

function handleLoginSubmit(event) {
  event.preventDefault();

  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  const password = document.getElementById('auth-password').value;
  const users = getUsers();

  if (isRegisterMode) {
    const name = document.getElementById('auth-name').value.trim();
    if (!name || !email || !password) {
      showToast('Por favor completa todos los campos.', 'error');
      return;
    }

    if (users.find(u => u.email === email)) {
      showToast('Este correo electrónico ya está registrado.', 'error');
      return;
    }

    const newUser = {
      id: 'usr_' + Date.now(),
      name,
      email,
      password,
      role: 'USER',
      status: 'ACTIVO',
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(newUser));

    showToast('¡Registro completado con éxito! Redirigiendo...', 'success');
    setTimeout(() => {
      window.location.href = 'admin.html';
    }, 800);

  } else {
    const user = users.find(u => u.email === email && u.password === password);

    if (!user) {
      showToast('Credenciales inválidas. Verifica tu correo y contraseña.', 'error');
      return;
    }

    if (user.status !== 'ACTIVO') {
      showToast('Tu cuenta está desactivada. Contacta al administrador general.', 'error');
      return;
    }

    localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(user));
    showToast(`¡Bienvenido, ${user.name}! Redirigiendo al panel...`, 'success');
    
    setTimeout(() => {
      window.location.href = 'admin.html';
    }, 600);
  }
}

function toggleAuthMode() {
  isRegisterMode = !isRegisterMode;
  const nameContainer = document.getElementById('name-field-container');
  const nameInput = document.getElementById('auth-name');
  const title = document.getElementById('auth-title');
  const subtitle = document.getElementById('auth-subtitle');
  const submitBtn = document.getElementById('auth-submit-btn');
  const toggleText = document.getElementById('auth-toggle-text');
  const toggleBtn = document.getElementById('auth-toggle-btn');

  if (isRegisterMode) {
    nameContainer.classList.remove('hidden');
    nameInput.required = true;
    title.textContent = 'Crear Cuenta';
    subtitle.textContent = 'Regístrate para acceder al panel';
    submitBtn.querySelector('span').textContent = 'Completar Registro';
    toggleText.textContent = '¿Ya tienes una cuenta?';
    toggleBtn.textContent = 'Inicia sesión';
  } else {
    nameContainer.classList.add('hidden');
    nameInput.required = false;
    title.textContent = 'Panel Administrativo';
    subtitle.textContent = 'Ingresa tus credenciales autorizadas';
    submitBtn.querySelector('span').textContent = 'Ingresar al Sistema';
    toggleText.textContent = '¿Deseas registrar otro usuario?';
    toggleBtn.textContent = 'Crear cuenta';
  }
}

function fillAdminDemo() {
  if (isRegisterMode) toggleAuthMode();
  document.getElementById('auth-email').value = 'admin@empresa.com';
  document.getElementById('auth-password').value = 'admin123';
  showToast('Credenciales de Administrador cargadas.', 'info');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast flex items-center gap-3 py-3 px-4 rounded-2xl shadow-2xl text-xs font-semibold text-white max-w-sm pointer-events-auto border border-white/10 backdrop-blur-xl transition-all duration-300';

  let icon = 'fa-circle-info';
  let bgColor = 'bg-slate-800/95';

  if (type === 'success') {
    bgColor = 'bg-emerald-600/95';
    icon = 'fa-circle-check';
  } else if (type === 'error') {
    bgColor = 'bg-rose-600/95';
    icon = 'fa-triangle-exclamation';
  }

  toast.classList.add(bgColor);
  toast.innerHTML = `
    <i class="fa-solid ${icon} text-sm"></i>
    <span class="flex-1">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-exit');
    setTimeout(() => { toast.remove(); }, 300);
  }, 3500);
}
