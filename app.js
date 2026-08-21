/**
 * NOVATECH SOLUTIONS & ADMINPANEL
 * Lógica integral:
 * 1. Captura de solicitudes/leads desde la Landing Page corporativa
 * 2. Persistencia en LocalStorage (Leads & Usuarios)
 * 3. Panel de control administrativo con doble pestaña (Leads y Usuarios)
 * 4. Autenticación y navegación fluida entre vistas
 */

// Claves de almacenamiento local (LocalStorage)
const STORAGE_KEY_USERS = 'novatech_users_db_v2';
const STORAGE_KEY_LEADS = 'novatech_leads_db_v2';
const STORAGE_KEY_SESSION = 'novatech_session_v2';

// Estado global
let users = [];
let leads = [];
let currentUser = null;
let currentView = 'landing';
let currentAdminTab = 'leads';
let selectedLeadId = null;
let isRegisterMode = false;

// Datos de prueba iniciales para Leads / Solicitudes
const INITIAL_LEADS = [
  {
    id: 'lead_101',
    name: 'Carlos Benítez',
    email: 'cbenitez@corporacion-alfa.com',
    phone: '+1 555-0182',
    company: 'Corporación Alfa Logística',
    service: 'Panel Administrativo & CRM',
    budget: 'USD $7,000 - $15,000',
    message: 'Necesitamos renovar nuestro portal interno para 80 empleados y sincronizar inventarios en tiempo real.',
    status: 'NUEVO',
    createdAt: '2026-02-20T14:10:00.000Z'
  },
  {
    id: 'lead_102',
    name: 'Valeria Rivas',
    email: 'vrivas@clinica-salud.net',
    phone: '+34 612 345 678',
    company: 'Red Médica Salud Integral',
    service: 'Desarrollo Web / SaaS',
    budget: 'USD $15,000+',
    message: 'Buscamos desarrollar una plataforma de citas médicas y expedientes clínicos con alta seguridad.',
    status: 'EN PROCESO',
    createdAt: '2026-02-19T09:30:00.000Z'
  },
  {
    id: 'lead_103',
    name: 'Andrés Morales',
    email: 'amorales@fintech-latam.io',
    phone: '+52 55 4123 9876',
    company: 'Fintech Latam Capital',
    service: 'Cloud & Base de Datos',
    budget: 'USD $7,000 - $15,000',
    message: 'Migración de base de datos a la nube y configuración de backups automatizados.',
    status: 'GANADO',
    createdAt: '2026-02-17T18:00:00.000Z'
  }
];

// Usuarios iniciales
const INITIAL_USERS = [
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

// =======================================================
// 1. INICIALIZACIÓN DE BASES DE DATOS Y ESTADO
// =======================================================

function initApp() {
  // Cargar Usuarios
  const storedUsers = localStorage.getItem(STORAGE_KEY_USERS);
  if (!storedUsers) {
    users = [...INITIAL_USERS];
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  } else {
    try { users = JSON.parse(storedUsers); } catch (e) { users = [...INITIAL_USERS]; }
  }

  // Cargar Leads
  const storedLeads = localStorage.getItem(STORAGE_KEY_LEADS);
  if (!storedLeads) {
    leads = [...INITIAL_LEADS];
    localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
  } else {
    try { leads = JSON.parse(storedLeads); } catch (e) { leads = [...INITIAL_LEADS]; }
  }

  // Restaurar Sesión si existe
  const storedSession = localStorage.getItem(STORAGE_KEY_SESSION);
  if (storedSession) {
    try {
      const sessionUser = JSON.parse(storedSession);
      const validUser = users.find(u => u.id === sessionUser.id && u.status === 'ACTIVO');
      if (validUser) {
        currentUser = validUser;
        updateUserNavUI();
      }
    } catch (e) {
      console.error(e);
    }
  }

  updateGlobalBadges();
  switchAppView('landing');
}

function updateGlobalBadges() {
  const newLeadsCount = leads.filter(l => l.status === 'NUEVO').length;
  const quickBadge = document.getElementById('quick-leads-badge');
  const tabBadge = document.getElementById('tab-leads-counter');

  if (quickBadge && tabBadge) {
    if (newLeadsCount > 0) {
      quickBadge.textContent = newLeadsCount;
      quickBadge.classList.remove('hidden');
      tabBadge.textContent = newLeadsCount;
      tabBadge.classList.remove('hidden');
    } else {
      quickBadge.classList.add('hidden');
      tabBadge.classList.add('hidden');
    }
  }
}

// =======================================================
// 2. NAVEGACIÓN ENTRE VISTAS (LANDING, ADMIN, AUTH)
// =======================================================

function switchAppView(viewName) {
  currentView = viewName;

  const viewLanding = document.getElementById('view-landing');
  const viewAdmin = document.getElementById('view-admin');
  const viewAuth = document.getElementById('view-auth');

  const btnLanding = document.getElementById('nav-btn-landing');
  const btnAdmin = document.getElementById('nav-btn-admin');
  const btnAuth = document.getElementById('nav-btn-auth');

  // Ocultar todas las vistas
  viewLanding.classList.add('hidden');
  viewAdmin.classList.add('hidden');
  viewAuth.classList.add('hidden');

  // Reset estilos de botones
  [btnLanding, btnAdmin, btnAuth].forEach(btn => {
    btn.className = 'px-3 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition flex items-center gap-1.5';
  });

  if (viewName === 'landing') {
    viewLanding.classList.remove('hidden');
    btnLanding.className = 'px-3 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white transition flex items-center gap-1.5 shadow-sm';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } 
  else if (viewName === 'admin') {
    // Si no está autenticado, redirigir a Login
    if (!currentUser) {
      showToast('Inicia sesión como Administrador para acceder al panel', 'info');
      switchAppView('auth');
      return;
    }
    viewAdmin.classList.remove('hidden');
    btnAdmin.className = 'px-3 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white transition flex items-center gap-1.5 shadow-sm';
    renderAdminViews();
  } 
  else if (viewName === 'auth') {
    viewAuth.classList.remove('hidden');
    btnAuth.className = 'px-3 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white transition flex items-center gap-1.5 shadow-sm';
  }
}

function switchAdminTab(tabName) {
  currentAdminTab = tabName;
  const tabLeads = document.getElementById('admin-tab-leads');
  const tabUsers = document.getElementById('admin-tab-users');
  const btnLeads = document.getElementById('admin-tab-leads-btn');
  const btnUsers = document.getElementById('admin-tab-users-btn');

  if (tabName === 'leads') {
    tabLeads.classList.remove('hidden');
    tabUsers.classList.add('hidden');
    btnLeads.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white shadow-sm flex items-center gap-2 transition';
    btnUsers.className = 'px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-2';
    renderLeadsStats();
    renderLeadsTable();
  } else {
    tabLeads.classList.add('hidden');
    tabUsers.classList.remove('hidden');
    btnUsers.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white shadow-sm flex items-center gap-2 transition';
    btnLeads.className = 'px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-2';
    renderUserStats();
    renderUsersTable();
  }
}

function renderAdminViews() {
  updateUserNavUI();
  switchAdminTab(currentAdminTab);
}

function updateUserNavUI() {
  if (currentUser) {
    document.getElementById('auth-btn-text').textContent = 'Panel Activo';
    document.getElementById('admin-nav-username').textContent = currentUser.name;
    const initials = currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('admin-nav-avatar').textContent = initials;
  } else {
    document.getElementById('auth-btn-text').textContent = 'Iniciar Sesión';
  }
}

// =======================================================
// 3. CAPTURA DE SOLICITUDES DESDE LA LANDING PAGE
// =======================================================

function handleLeadSubmit(event) {
  event.preventDefault();

  const name = document.getElementById('lead-name').value.trim();
  const email = document.getElementById('lead-email').value.trim();
  const phone = document.getElementById('lead-phone').value.trim();
  const company = document.getElementById('lead-company').value.trim() || 'Empresa No Especificada';
  const service = document.getElementById('lead-service').value;
  const budget = document.getElementById('lead-budget').value;
  const message = document.getElementById('lead-message').value.trim();

  if (!name || !email || !phone || !message) {
    showToast('Por favor completa los campos obligatorios.', 'error');
    return;
  }

  const newLead = {
    id: 'lead_' + Date.now(),
    name,
    email,
    phone,
    company,
    service,
    budget,
    message,
    status: 'NUEVO',
    createdAt: new Date().toISOString()
  };

  leads.unshift(newLead);
  localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));

  // Reset del formulario
  document.getElementById('lead-form').reset();

  updateGlobalBadges();

  showToast('¡Solicitud enviada con éxito! La hemos recibido en el panel administrativo.', 'success');

  // Mostrar mensaje emergente adicional
  setTimeout(() => {
    if (confirm('¡Genial! Tu solicitud ha sido registrada en el sistema.\n\n¿Deseas abrir el Panel Administrativo para ver cómo llegó la información en tiempo real?')) {
      // Si no tiene sesión, loguear automáticamente como Admin para facilitar la demo
      if (!currentUser) {
        currentUser = users.find(u => u.role === 'ADMIN') || users[0];
        localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(currentUser));
      }
      switchAppView('admin');
      switchAdminTab('leads');
    }
  }, 600);
}

// =======================================================
// 4. GESTIÓN DE LEADS / SOLICITUDES EN EL PANEL ADMIN
// =======================================================

function renderLeadsStats() {
  const total = leads.length;
  const newLeads = leads.filter(l => l.status === 'NUEVO').length;
  const inProgress = leads.filter(l => l.status === 'EN PROCESO' || l.status === 'CONTACTADO').length;
  const won = leads.filter(l => l.status === 'GANADO').length;

  document.getElementById('stat-total-leads').textContent = total;
  document.getElementById('stat-new-leads').textContent = newLeads;
  document.getElementById('stat-progress-leads').textContent = inProgress;
  document.getElementById('stat-won-leads').textContent = won;
}

function handleLeadFilter() {
  const search = document.getElementById('lead-search-input').value.toLowerCase().trim();
  const statusFilter = document.getElementById('lead-status-filter').value;

  const filtered = leads.filter(lead => {
    const matchesSearch = lead.name.toLowerCase().includes(search) || 
                          lead.company.toLowerCase().includes(search) || 
                          lead.email.toLowerCase().includes(search) ||
                          lead.service.toLowerCase().includes(search);
    const matchesStatus = statusFilter === '' || lead.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  renderLeadsTable(filtered);
}

function renderLeadsTable(dataList = leads) {
  const tbody = document.getElementById('leads-table-body');
  const emptyState = document.getElementById('leads-empty-state');

  tbody.innerHTML = '';

  if (dataList.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  dataList.forEach(lead => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/60 transition table-row-animate';

    const formattedDate = new Date(lead.createdAt).toLocaleDateString('es-ES', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    let statusBadge = '';
    if (lead.status === 'NUEVO') {
      statusBadge = '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20"><span class="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse"></span> NUEVO</span>';
    } else if (lead.status === 'EN PROCESO') {
      statusBadge = '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">En Proceso</span>';
    } else if (lead.status === 'CONTACTADO') {
      statusBadge = '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Contactado</span>';
    } else if (lead.status === 'GANADO') {
      statusBadge = '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><i class="fa-solid fa-check text-[10px]"></i> Ganado</span>';
    } else {
      statusBadge = '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400">Descartado</span>';
    }

    tr.innerHTML = `
      <td class="py-4 px-4">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-400 font-bold flex items-center justify-center text-xs">
            ${lead.name.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div class="font-bold text-white">${lead.name}</div>
            <div class="text-xs text-slate-400 flex items-center gap-1">
              <i class="fa-regular fa-building text-[10px]"></i>
              <span>${lead.company}</span>
            </div>
          </div>
        </div>
      </td>
      <td class="py-4 px-4">
        <div class="text-xs font-semibold text-slate-200">${lead.service}</div>
        <div class="text-[11px] font-bold text-emerald-400">${lead.budget}</div>
      </td>
      <td class="py-4 px-4">
        <div class="text-xs text-slate-300">${lead.email}</div>
        <div class="text-[11px] text-slate-500">${lead.phone}</div>
      </td>
      <td class="py-4 px-4">${statusBadge}</td>
      <td class="py-4 px-4 text-xs text-slate-400">${formattedDate}</td>
      <td class="py-4 px-4 text-right">
        <div class="flex items-center justify-end gap-2">
          <button onclick="openLeadModal('${lead.id}')" class="py-1.5 px-3 bg-brand-600/20 hover:bg-brand-600 text-brand-300 hover:text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 border border-brand-500/30">
            <i class="fa-regular fa-eye"></i>
            <span>Ver Detalle</span>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openLeadModal(leadId) {
  selectedLeadId = leadId;
  const lead = leads.find(l => l.id === leadId);
  if (!lead) return;

  document.getElementById('modal-lead-name').textContent = lead.name;
  document.getElementById('modal-lead-company').textContent = lead.company;
  document.getElementById('modal-lead-budget').textContent = lead.budget;
  document.getElementById('modal-lead-email').textContent = lead.email;
  document.getElementById('modal-lead-phone').textContent = lead.phone;
  document.getElementById('modal-lead-service').textContent = lead.service;
  document.getElementById('modal-lead-message').textContent = lead.message;
  document.getElementById('modal-lead-status-select').value = lead.status;

  document.getElementById('lead-detail-modal').classList.remove('hidden');
}

function closeLeadModal() {
  document.getElementById('lead-detail-modal').classList.add('hidden');
  selectedLeadId = null;
}

function updateLeadStatusFromModal() {
  if (!selectedLeadId) return;
  const leadIndex = leads.findIndex(l => l.id === selectedLeadId);
  if (leadIndex === -1) return;

  const newStatus = document.getElementById('modal-lead-status-select').value;
  leads[leadIndex].status = newStatus;
  localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));

  updateGlobalBadges();
  renderLeadsStats();
  handleLeadFilter();
  showToast(`Estado actualizado a: ${newStatus}`, 'success');
}

function deleteLeadFromModal() {
  if (!selectedLeadId) return;
  if (confirm('¿Deseas eliminar permanentemente esta solicitud?')) {
    leads = leads.filter(l => l.id !== selectedLeadId);
    localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
    closeLeadModal();
    updateGlobalBadges();
    renderLeadsStats();
    handleLeadFilter();
    showToast('Solicitud eliminada.', 'info');
  }
}

function exportLeadsJSON() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(leads, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `solicitudes_novatech_${new Date().toISOString().slice(0,10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  showToast('Archivo JSON de leads exportado con éxito.', 'success');
}

// =======================================================
// 5. GESTIÓN DE USUARIOS (CRUD DEL SISTEMA)
// =======================================================

function renderUserStats() {
  const total = users.length;
  const active = users.filter(u => u.status === 'ACTIVO').length;
  const admins = users.filter(u => u.role === 'ADMIN').length;
  const inactive = users.filter(u => u.status !== 'ACTIVO').length;

  document.getElementById('stat-total-users').textContent = total;
  document.getElementById('stat-active-users').textContent = active;
  document.getElementById('stat-admin-users').textContent = admins;
  document.getElementById('stat-inactive-users').textContent = inactive;
}

function handleSearchFilter() {
  const search = document.getElementById('search-input').value.toLowerCase().trim();
  const role = document.getElementById('role-filter').value;

  const filtered = users.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search);
    const matchesRole = role === '' || u.role === role;
    return matchesSearch && matchesRole;
  });

  renderUsersTable(filtered);
}

function renderUsersTable(dataList = users) {
  const tbody = document.getElementById('users-table-body');
  tbody.innerHTML = '';

  dataList.forEach(user => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/60 transition';

    const formattedDate = new Date(user.createdAt).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const isCurrent = currentUser && currentUser.id === user.id;
    const roleBadge = user.role === 'ADMIN'
      ? '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20"><i class="fa-solid fa-shield text-[10px]"></i> ADMIN</span>'
      : '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300">USUARIO</span>';

    const statusBadge = user.status === 'ACTIVO'
      ? '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Activo</span>'
      : '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400"><span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> Inactivo</span>';

    tr.innerHTML = `
      <td class="py-4 px-4">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 font-bold flex items-center justify-center text-xs border border-indigo-500/20">
            ${user.name.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div class="font-bold text-white flex items-center gap-1.5">
              ${user.name}
              ${isCurrent ? '<span class="text-[10px] bg-brand-600 text-white font-bold px-1.5 py-0.2 rounded">TÚ</span>' : ''}
            </div>
            <div class="text-xs text-slate-400">${user.email}</div>
          </div>
        </div>
      </td>
      <td class="py-4 px-4">${roleBadge}</td>
      <td class="py-4 px-4">${statusBadge}</td>
      <td class="py-4 px-4 text-xs text-slate-400">${formattedDate}</td>
      <td class="py-4 px-4 text-right">
        <div class="flex items-center justify-end gap-1.5">
          <button onclick="toggleUserStatus('${user.id}')" title="Alternar Estado" class="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg transition">
            <i class="fa-solid fa-power-off"></i>
          </button>
          <button onclick="openUserModal('${user.id}')" title="Editar" class="p-1.5 text-slate-400 hover:text-brand-400 rounded-lg transition">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          ${!isCurrent ? `
            <button onclick="deleteUser('${user.id}')" title="Eliminar" class="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition">
              <i class="fa-regular fa-trash-can"></i>
            </button>
          ` : ''}
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openUserModal(userId = null) {
  const modal = document.getElementById('user-modal');
  const form = document.getElementById('user-crud-form');
  const modalTitle = document.getElementById('modal-title');
  const idInput = document.getElementById('crud-user-id');
  const nameInput = document.getElementById('crud-name');
  const emailInput = document.getElementById('crud-email');
  const passwordInput = document.getElementById('crud-password');
  const roleSelect = document.getElementById('crud-role');
  const statusSelect = document.getElementById('crud-status');
  const passwordHint = document.getElementById('crud-password-hint');

  form.reset();

  if (userId) {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    modalTitle.textContent = 'Editar Usuario';
    idInput.value = user.id;
    nameInput.value = user.name;
    emailInput.value = user.email;
    passwordInput.required = false;
    passwordHint.classList.remove('hidden');
    roleSelect.value = user.role;
    statusSelect.value = user.status;
  } else {
    modalTitle.textContent = 'Nuevo Usuario';
    idInput.value = '';
    passwordInput.required = true;
    passwordHint.classList.add('hidden');
    roleSelect.value = 'USER';
    statusSelect.value = 'ACTIVO';
  }

  modal.classList.remove('hidden');
}

function closeUserModal() {
  document.getElementById('user-modal').classList.add('hidden');
}

function handleSaveUser(event) {
  event.preventDefault();

  const id = document.getElementById('crud-user-id').value;
  const name = document.getElementById('crud-name').value.trim();
  const email = document.getElementById('crud-email').value.trim().toLowerCase();
  const password = document.getElementById('crud-password').value;
  const role = document.getElementById('crud-role').value;
  const status = document.getElementById('crud-status').value;

  if (id) {
    const userIndex = users.findIndex(u => u.id === id);
    if (userIndex === -1) return;

    const emailConflict = users.find(u => u.email === email && u.id !== id);
    if (emailConflict) {
      showToast('Ya existe otro usuario con ese correo.', 'error');
      return;
    }

    users[userIndex].name = name;
    users[userIndex].email = email;
    users[userIndex].role = role;
    users[userIndex].status = status;
    if (password && password.trim() !== '') {
      users[userIndex].password = password;
    }

    if (currentUser && currentUser.id === id) {
      currentUser = { ...users[userIndex] };
      localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(currentUser));
    }
    showToast('Usuario actualizado.', 'success');
  } else {
    const existing = users.find(u => u.email === email);
    if (existing) {
      showToast('El correo ya está registrado.', 'error');
      return;
    }

    const newUser = {
      id: 'usr_' + Date.now(),
      name,
      email,
      password: password || '123456',
      role,
      status,
      createdAt: new Date().toISOString()
    };
    users.unshift(newUser);
    showToast('Usuario creado.', 'success');
  }

  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  closeUserModal();
  renderUserStats();
  handleSearchFilter();
}

function toggleUserStatus(userId) {
  const user = users.find(u => u.id === userId);
  if (!user) return;

  if (currentUser && currentUser.id === userId && user.status === 'ACTIVO') {
    showToast('No puedes desactivarte a ti mismo.', 'error');
    return;
  }

  user.status = user.status === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  renderUserStats();
  handleSearchFilter();
  showToast(`Estado de ${user.name}: ${user.status}`, 'info');
}

function deleteUser(userId) {
  const user = users.find(u => u.id === userId);
  if (!user) return;

  if (confirm(`¿Eliminar a ${user.name}?`)) {
    users = users.filter(u => u.id !== userId);
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
    renderUserStats();
    handleSearchFilter();
    showToast('Usuario eliminado.', 'success');
  }
}

// =======================================================
// 6. AUTENTICACIÓN (LOGIN Y REGISTRO)
// =======================================================

function toggleAuthMode() {
  isRegisterMode = !isRegisterMode;
  const nameContainer = document.getElementById('name-field-container');
  const authTitle = document.getElementById('auth-title');
  const authSubtitle = document.getElementById('auth-subtitle');
  const submitBtn = document.getElementById('auth-submit-btn');
  const toggleText = document.getElementById('auth-toggle-text');
  const toggleBtn = document.getElementById('auth-toggle-btn');
  const nameInput = document.getElementById('auth-name');

  if (isRegisterMode) {
    nameContainer.classList.remove('hidden');
    nameInput.required = true;
    authTitle.textContent = 'Crear Cuenta';
    authSubtitle.textContent = 'Regístrate en la plataforma NovaTech';
    submitBtn.textContent = 'Completar Registro';
    toggleText.textContent = '¿Ya tienes cuenta?';
    toggleBtn.textContent = 'Inicia sesión';
  } else {
    nameContainer.classList.add('hidden');
    nameInput.required = false;
    authTitle.textContent = 'Acceso al Sistema';
    authSubtitle.textContent = 'Ingresa tus credenciales para administrar NovaTech';
    submitBtn.textContent = 'Ingresar al Panel';
    toggleText.textContent = '¿No tienes una cuenta?';
    toggleBtn.textContent = 'Regístrate gratis';
  }
}

function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('auth-email').value.trim().toLowerCase();
  const password = document.getElementById('auth-password').value;

  if (isRegisterMode) {
    const name = document.getElementById('auth-name').value.trim();
    if (!name || !email || !password) {
      showToast('Completa todos los campos.', 'error');
      return;
    }

    if (users.find(u => u.email === email)) {
      showToast('Este correo ya está registrado.', 'error');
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
    currentUser = newUser;
    localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(newUser));

    showToast(`¡Bienvenido, ${name}!`, 'success');
    switchAppView('admin');
  } else {
    const user = users.find(u => u.email === email && u.password === password);
    if (!user) {
      showToast('Credenciales incorrectas.', 'error');
      return;
    }
    if (user.status !== 'ACTIVO') {
      showToast('Esta cuenta se encuentra inactiva.', 'error');
      return;
    }

    currentUser = user;
    localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(user));
    showToast(`Bienvenido, ${user.name}`, 'success');
    switchAppView('admin');
  }
}

function fillDemoCredentials(type) {
  const email = document.getElementById('auth-email');
  const pass = document.getElementById('auth-password');
  if (isRegisterMode) toggleAuthMode();
  email.value = 'admin@empresa.com';
  pass.value = 'admin123';
  showToast('Credenciales de administrador cargadas.', 'info');
}

function logoutAdmin() {
  currentUser = null;
  localStorage.removeItem(STORAGE_KEY_SESSION);
  updateUserNavUI();
  showToast('Sesión cerrada.', 'info');
  switchAppView('landing');
}

// =======================================================
// 7. NOTIFICACIONES TOAST
// =======================================================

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
  } else if (type === 'info') {
    bgColor = 'bg-brand-600/95';
    icon = 'fa-bell';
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

// Iniciar al cargar
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});
