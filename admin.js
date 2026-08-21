/**
 * SCRIPT DEL PANEL ADMINISTRATIVO AUTOMATIZADO (ADMIN.HTML)
 * 1. Recepción en vivo de Solicitudes y Pagos
 * 2. Motor de Piloto Automático y Generador de Tráfico en Tiempo Real
 * 3. Reglas de Auto-Aprobación Inteligente
 * 4. Gestión integral de Leads, Facturas y Usuarios
 */

const STORAGE_KEY_USERS = 'novatech_users_db_v2';
const STORAGE_KEY_LEADS = 'novatech_leads_db_v2';
const STORAGE_KEY_INVOICES = 'novatech_invoices_db_v1';
const STORAGE_KEY_PAYMENTS = 'novatech_payments_db_v1';
const STORAGE_KEY_SESSION = 'novatech_session_v2';

let users = [];
let leads = [];
let invoices = [];
let payments = [];
let currentUser = null;
let currentAdminTab = 'leads';
let selectedLeadId = null;
let currentApprovalTxId = null;

// Estado de Automatizaciones
let isAutoPilotActive = false;
let autoPilotInterval = null;
let isAutoApproveActive = false;

const adminBroadcastChannel = new BroadcastChannel('novatech_leads_channel');

// =======================================================
// 1. GENERADOR DE SONIDOS (WEB AUDIO API)
// =======================================================

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playLeadChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.00, 1174.66];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.08);
      gain.gain.setValueAtTime(0, now + index * 0.08);
      gain.gain.linearRampToValueAtTime(0.18, now + index * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.08);
      osc.stop(now + index * 0.08 + 0.65);
    });
  } catch (e) {}
}

function playPaymentAlertChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + index * 0.06);
      gain.gain.setValueAtTime(0, now + index * 0.06);
      gain.gain.linearRampToValueAtTime(0.25, now + index * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.06 + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.06);
      osc.stop(now + index * 0.06 + 0.85);
    });
  } catch (e) {}
}

function testNotificationSound() {
  playPaymentAlertChime();
  showToast('🔔 Timbre de alerta sonora probado con éxito.', 'info');
}

// =======================================================
// 2. INICIALIZACIÓN Y RECEPCIÓN EN TIEMPO REAL
// =======================================================

function initAdminDashboard() {
  const storedSession = localStorage.getItem(STORAGE_KEY_SESSION);
  if (!storedSession) {
    window.location.href = 'login.html';
    return;
  }

  try { currentUser = JSON.parse(storedSession); } catch (e) {
    window.location.href = 'login.html';
    return;
  }

  loadDataFromStorage();

  const initials = currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  document.getElementById('admin-user-avatar').textContent = initials;

  updateGlobalBadges();
  switchAdminTab('leads');

  adminBroadcastChannel.onmessage = (event) => {
    if (event.data) {
      if (event.data.type === 'NEW_LEAD_RECEIVED') {
        handleLiveNewLead(event.data.lead);
      } else if (event.data.type === 'LIVE_PAYMENT_PENDING') {
        handleLivePaymentPending(event.data.payment);
      }
    }
  };

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY_LEADS || e.key === STORAGE_KEY_INVOICES || e.key === STORAGE_KEY_PAYMENTS) {
      loadDataFromStorage();
      if (currentAdminTab === 'leads') {
        renderLeadsStats();
        renderLeadsTable();
      } else if (currentAdminTab === 'payments') {
        renderInvoicesStats();
        renderInvoicesTable();
        renderPendingApprovals();
      }
      updateGlobalBadges();
    }
  });
}

function loadDataFromStorage() {
  try {
    const sU = localStorage.getItem(STORAGE_KEY_USERS);
    users = sU ? JSON.parse(sU) : [];
    const sL = localStorage.getItem(STORAGE_KEY_LEADS);
    leads = sL ? JSON.parse(sL) : [];
    const sI = localStorage.getItem(STORAGE_KEY_INVOICES);
    invoices = sI ? JSON.parse(sI) : [];
    const sP = localStorage.getItem(STORAGE_KEY_PAYMENTS);
    payments = sP ? JSON.parse(sP) : [];
  } catch (e) {
    console.error(e);
  }
}

function handleLiveNewLead(newLead) {
  loadDataFromStorage();
  playLeadChime();
  showToast(`🔔 ¡Nueva consulta en vivo de ${newLead.name} (${newLead.service})!`, 'success');
  updateGlobalBadges();
  if (currentAdminTab === 'leads') {
    renderLeadsStats();
    renderLeadsTable();
  }
}

function handleLivePaymentPending(payment) {
  loadDataFromStorage();
  playPaymentAlertChime();

  // Verificar si la regla de Auto-Aprobación está encendida
  if (isAutoApproveActive && payment.amount <= 2000) {
    showToast(`🤖 ¡Auto-Aprobando pago de $${payment.amount} USD de ${payment.client} por regla inteligente!`, 'info');
    setTimeout(() => {
      processLiveDecision(payment.txId, 'APROBADO');
    }, 900);
    return;
  }

  showToast(`🚨 ¡PAGO EN VIVO ENTRANTE! $${payment.amount} USD de ${payment.client} en espera de decisión`, 'info');
  updateGlobalBadges();
  renderPendingApprovals();
  openApprovalModal(payment);
}

function updateGlobalBadges() {
  const newLeads = leads.filter(l => l.status === 'NUEVO').length;
  const badgeLeads = document.getElementById('tab-leads-badge');
  if (badgeLeads) {
    if (newLeads > 0) {
      badgeLeads.textContent = newLeads;
      badgeLeads.classList.remove('hidden');
    } else {
      badgeLeads.classList.add('hidden');
    }
  }

  const pendingPayments = payments.filter(p => p.status === 'PENDIENTE_APROBACION').length;
  const badgePayments = document.getElementById('tab-payments-pending-badge');
  const liveCountBadge = document.getElementById('live-pending-count-badge');

  if (badgePayments) {
    if (pendingPayments > 0) {
      badgePayments.textContent = pendingPayments;
      badgePayments.classList.remove('hidden');
    } else {
      badgePayments.classList.add('hidden');
    }
  }
  if (liveCountBadge) {
    liveCountBadge.textContent = pendingPayments;
  }
}

function switchAdminTab(tabName) {
  currentAdminTab = tabName;
  const sectionLeads = document.getElementById('section-leads');
  const sectionPayments = document.getElementById('section-payments');
  const sectionUsers = document.getElementById('section-users');

  const btnLeads = document.getElementById('tab-leads-btn');
  const btnPayments = document.getElementById('tab-payments-btn');
  const btnUsers = document.getElementById('tab-users-btn');

  sectionLeads.classList.add('hidden');
  sectionPayments.classList.add('hidden');
  sectionUsers.classList.add('hidden');

  [btnLeads, btnPayments, btnUsers].forEach(btn => {
    btn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-2 relative';
  });

  if (tabName === 'leads') {
    sectionLeads.classList.remove('hidden');
    btnLeads.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white shadow-sm flex items-center gap-2 transition relative';
    renderLeadsStats();
    renderLeadsTable();
  } else if (tabName === 'payments') {
    sectionPayments.classList.remove('hidden');
    btnPayments.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white shadow-sm flex items-center gap-2 transition relative';
    renderInvoicesStats();
    renderInvoicesTable();
    renderPendingApprovals();
  } else if (tabName === 'users') {
    sectionUsers.classList.remove('hidden');
    btnUsers.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white shadow-sm flex items-center gap-2 transition relative';
    renderUserStats();
    renderUsersTable();
  }
}

function logoutAdmin() {
  localStorage.removeItem(STORAGE_KEY_SESSION);
  window.location.href = 'login.html';
}

// =======================================================
// 3. MOTOR DE PILOTO AUTOMÁTICO & REGLAS INTELIGENTES
// =======================================================

function toggleAutoApprovalRule() {
  isAutoApproveActive = !isAutoApproveActive;
  const btn = document.getElementById('btn-toggle-auto-approve');
  if (isAutoApproveActive) {
    btn.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500 text-slate-950 shadow-sm transition';
    btn.textContent = 'Activado (≤ $2,000)';
    showToast('Regla de Auto-Aprobación activada para pagos ≤ $2,000 USD', 'success');
  } else {
    btn.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-slate-400 border border-slate-700 transition';
    btn.textContent = 'Desactivado';
    showToast('Regla de Auto-Aprobación desactivada', 'info');
  }
}

function toggleAutoPilot() {
  isAutoPilotActive = !isAutoPilotActive;
  const btn = document.getElementById('btn-autopilot');
  const btnText = document.getElementById('autopilot-btn-text');

  if (isAutoPilotActive) {
    btn.className = 'flex items-center gap-1.5 text-xs text-white transition py-1.5 px-3 rounded-lg bg-purple-600 shadow-lg shadow-purple-600/30 font-bold animate-pulse';
    btnText.textContent = 'Piloto Automático EN VIVO ⚡';
    showToast('🤖 Piloto Automático activado. Generando tráfico y consultas simuladas...', 'info');

    // Generar eventos cada 8 segundos
    let turn = 0;
    autoPilotInterval = setInterval(() => {
      turn++;
      if (turn % 2 === 1) {
        simulateSingleLead();
      } else {
        simulateIncomingPayment();
      }
    }, 8000);

    // Disparar primero de inmediato
    simulateSingleLead();

  } else {
    clearInterval(autoPilotInterval);
    btn.className = 'flex items-center gap-1.5 text-xs text-purple-300 hover:text-white transition py-1.5 px-3 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 font-bold';
    btnText.textContent = 'Iniciar Piloto Automático';
    showToast('Piloto Automático pausado.', 'info');
  }
}

// SIMULACIÓN DE 1 CONSULTA (LEAD) ENTRANTE
const DEMO_PROFILES = [
  { name: 'Laura Restrepo', company: 'Soluciones Andinas S.A.S.', service: 'Desarrollo Web / SaaS', budget: 'USD $7,000 - $15,000', msg: 'Requerimos rediseño completo de portal transaccional.' },
  { name: 'Diego Castro', company: 'Inversiones Globales', service: 'Panel Administrativo & CRM', budget: 'USD $3,000 - $7,000', msg: 'Necesitamos gestionar 120 asesores comerciales en tiempo real.' },
  { name: 'Camila Morales', company: 'BioSalud Laboratorios', service: 'Cloud & Base de Datos', budget: 'USD $15,000+', msg: 'Migración masiva de expedientes con cifrado de alta seguridad.' },
  { name: 'Santiago Herrera', company: 'Logística Express del Norte', service: 'Automatización e IA', budget: 'USD $7,000 - $15,000', msg: 'Automatizar despacho de órdenes y atención de clientes por WhatsApp.' }
];

function simulateSingleLead() {
  const profile = DEMO_PROFILES[Math.floor(Math.random() * DEMO_PROFILES.length)];
  const newLead = {
    id: 'lead_' + Date.now(),
    name: profile.name,
    email: profile.name.toLowerCase().replace(' ', '.') + '@empresa.com',
    phone: '+57 310 ' + Math.floor(1000000 + Math.random() * 9000000),
    company: profile.company,
    service: profile.service,
    budget: profile.budget,
    message: profile.msg,
    status: 'NUEVO',
    createdAt: new Date().toISOString()
  };

  leads.unshift(newLead);
  localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));

  try {
    adminBroadcastChannel.postMessage({ type: 'NEW_LEAD_RECEIVED', lead: newLead });
  } catch (e) {}

  handleLiveNewLead(newLead);
}

function simulateIncomingPayment() {
  const nextNumber = 1000 + invoices.length + 1;
  const ref = `REF-${nextNumber}`;
  const amounts = [650, 1200, 1850, 2400, 3900];
  const chosenAmount = amounts[Math.floor(Math.random() * amounts.length)];
  const profile = DEMO_PROFILES[Math.floor(Math.random() * DEMO_PROFILES.length)];

  // Crear factura pendiente
  const newInvoice = {
    ref,
    client: profile.name,
    company: profile.company,
    service: profile.service + ' (Anticipo)',
    amount: chosenAmount,
    currency: 'USD',
    dueDate: new Date().toISOString().slice(0,10),
    status: 'PENDIENTE'
  };
  invoices.unshift(newInvoice);
  localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));

  // Crear transacción pendiente de pago
  const txId = 'TX-' + Math.floor(10000000 + Math.random() * 90000000);
  const pendingPayment = {
    txId,
    ref,
    client: profile.name,
    email: profile.name.toLowerCase().replace(' ', '.') + '@empresa.com',
    company: profile.company,
    service: profile.service,
    amount: chosenAmount,
    currency: 'USD',
    method: Math.random() > 0.5 ? 'Botón PSE' : 'Débito Bancario',
    status: 'PENDIENTE_APROBACION',
    createdAt: new Date().toISOString()
  };

  payments.unshift(pendingPayment);
  localStorage.setItem(STORAGE_KEY_PAYMENTS, JSON.stringify(payments));

  try {
    adminBroadcastChannel.postMessage({ type: 'LIVE_PAYMENT_PENDING', payment: pendingPayment });
  } catch (e) {}

  handleLivePaymentPending(pendingPayment);
}

// =======================================================
// 4. DECISIÓN DE APROBACIÓN DE PAGO
// =======================================================

function openApprovalModal(payment) {
  currentApprovalTxId = payment.txId;
  document.getElementById('modal-app-ref').textContent = payment.ref;
  document.getElementById('modal-app-client').textContent = payment.client;
  document.getElementById('modal-app-company').textContent = payment.company;
  document.getElementById('modal-app-method').textContent = payment.method;
  document.getElementById('modal-app-amount').textContent = `$${payment.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${payment.currency}`;
  document.getElementById('live-approval-modal').classList.remove('hidden');
}

function closeApprovalModal() {
  document.getElementById('live-approval-modal').classList.add('hidden');
  currentApprovalTxId = null;
}

function submitDecisionFromModal(decision) {
  if (!currentApprovalTxId) return;
  processLiveDecision(currentApprovalTxId, decision);
  closeApprovalModal();
}

function processLiveDecision(txId, decision) {
  loadDataFromStorage();

  const pIndex = payments.findIndex(p => p.txId === txId);
  if (pIndex === -1) return;

  const payment = payments[pIndex];
  const paidAt = new Date().toISOString();

  if (decision === 'APROBADO') {
    payment.status = 'APROBADO';
    payment.paidAt = paidAt;

    const invIndex = invoices.findIndex(i => i.ref === payment.ref);
    if (invIndex !== -1) {
      invoices[invIndex].status = 'PAGADO';
      invoices[invIndex].paidAt = paidAt;
      invoices[invIndex].txId = txId;
      localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));
    }
    localStorage.setItem(STORAGE_KEY_PAYMENTS, JSON.stringify(payments));

    try {
      adminBroadcastChannel.postMessage({
        type: 'ADMIN_DECISION_SUBMITTED',
        txId: txId,
        decision: 'APROBADO',
        receipt: {
          ref: payment.ref,
          txId: txId,
          amount: `$${payment.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${payment.currency}`,
          paidAt: paidAt
        }
      });
    } catch (e) {}

    playPaymentAlertChime();
    showToast(`✅ ¡PAGO APROBADO! Factura ${payment.ref} ($${payment.amount} USD).`, 'success');

  } else {
    payment.status = 'RECHAZADO';
    localStorage.setItem(STORAGE_KEY_PAYMENTS, JSON.stringify(payments));

    try {
      adminBroadcastChannel.postMessage({
        type: 'ADMIN_DECISION_SUBMITTED',
        txId: txId,
        decision: 'RECHAZADO',
        reason: 'Transacción rechazada por el administrador.'
      });
    } catch (e) {}

    showToast(`❌ Pago ${txId} RECHAZADO. Notificado al cliente.`, 'error');
  }

  updateGlobalBadges();
  renderInvoicesStats();
  renderInvoicesTable();
  renderPendingApprovals();
}

function renderPendingApprovals() {
  const container = document.getElementById('live-pending-payments-container');
  const noMsg = document.getElementById('no-pending-payments-msg');
  if (!container) return;

  const pendingList = payments.filter(p => p.status === 'PENDIENTE_APROBACION');

  if (pendingList.length === 0) {
    if (noMsg) noMsg.classList.remove('hidden');
    container.innerHTML = '';
    if (noMsg) container.appendChild(noMsg);
    return;
  }

  container.innerHTML = '';

  pendingList.forEach(payment => {
    const card = document.createElement('div');
    card.className = 'p-4 rounded-2xl bg-slate-950 border border-amber-500/50 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in fade-in zoom-in duration-200';

    card.innerHTML = `
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold flex items-center justify-center text-sm">
          <i class="fa-solid fa-hourglass-start animate-spin"></i>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <span class="font-mono font-bold text-white text-xs">${payment.ref}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">Esperando autorización</span>
          </div>
          <p class="text-xs text-slate-300 font-medium mt-0.5">
            <strong>${payment.client}</strong> (${payment.company}) — <span class="text-amber-400 font-bold">$${payment.amount} USD</span> vía ${payment.method}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 w-full md:w-auto">
        <button onclick="processLiveDecision('${payment.txId}', 'RECHAZADO')" class="flex-1 md:flex-none py-2 px-4 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition border border-rose-500/30 flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-xmark"></i>
          <span>Rechazar</span>
        </button>
        <button onclick="processLiveDecision('${payment.txId}', 'APROBADO')" class="flex-1 md:flex-none py-2 px-5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md shadow-emerald-600/30 flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-check"></i>
          <span>Aprobar Pago</span>
        </button>
      </div>
    `;

    container.appendChild(card);
  });
}

// =======================================================
// 5. GESTIÓN DE FACTURAS Y REPORTES
// =======================================================

function renderInvoicesStats() {
  let totalAmount = 0, paidCount = 0, pendingCount = 0;
  invoices.forEach(inv => {
    if (inv.status === 'PAGADO') { totalAmount += inv.amount; paidCount++; }
    else { pendingCount++; }
  });

  document.getElementById('stat-total-collected').textContent = `$${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD`;
  document.getElementById('stat-paid-invoices').textContent = paidCount;
  document.getElementById('stat-pending-invoices').textContent = pendingCount;
}

function handleInvoiceSearch() {
  const search = document.getElementById('invoice-search-input').value.toLowerCase().trim();
  const filtered = invoices.filter(inv => inv.ref.toLowerCase().includes(search) || inv.client.toLowerCase().includes(search) || inv.company.toLowerCase().includes(search));
  renderInvoicesTable(filtered);
}

function renderInvoicesTable(dataList = invoices) {
  const tbody = document.getElementById('invoices-table-body');
  tbody.innerHTML = '';

  dataList.forEach(inv => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/60 transition';
    const isPaid = inv.status === 'PAGADO';
    const statusBadge = isPaid
      ? '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><i class="fa-solid fa-check text-[10px]"></i> PAGADO</span>'
      : '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20"><span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span> PENDIENTE</span>';

    tr.innerHTML = `
      <td class="py-4 px-4 font-mono font-bold text-brand-400">${inv.ref}</td>
      <td class="py-4 px-4"><div class="font-bold text-white">${inv.client}</div><div class="text-xs text-slate-400">${inv.company}</div></td>
      <td class="py-4 px-4 text-xs text-slate-300 max-w-xs truncate">${inv.service}</td>
      <td class="py-4 px-4 font-bold text-emerald-400">$${inv.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${inv.currency}</td>
      <td class="py-4 px-4">${statusBadge}</td>
      <td class="py-4 px-4 text-right">
        ${!isPaid ? `<button onclick="sharePaymentWhatsApp('${inv.ref}')" class="p-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-white rounded-xl text-xs font-semibold"><i class="fa-brands fa-whatsapp"></i> Cobrar</button>` : `<span class="text-xs text-slate-500 font-semibold px-2 py-1 bg-slate-900 rounded-lg">Aprobado</span>`}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function sharePaymentWhatsApp(refCode) {
  const inv = invoices.find(i => i.ref === refCode);
  if (!inv) return;
  const msg = `Hola ${inv.client}, te compartimos el enlace para consultar y pagar la factura "${inv.ref}" por $${inv.amount} USD: https://novatech-solutions.com/pagos.html?ref=${inv.ref}`;
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
}

function openNewInvoiceModal() {
  const nextNumber = 1000 + invoices.length + 1;
  document.getElementById('new-inv-ref').value = `REF-${nextNumber}`;
  document.getElementById('new-inv-client').value = '';
  document.getElementById('new-inv-company').value = '';
  document.getElementById('new-inv-service').value = '';
  document.getElementById('new-inv-amount').value = '';
  const nextMonth = new Date();
  nextMonth.setDate(nextMonth.getDate() + 15);
  document.getElementById('new-inv-date').value = nextMonth.toISOString().slice(0, 10);
  document.getElementById('invoice-modal').classList.remove('hidden');
}

function closeInvoiceModal() { document.getElementById('invoice-modal').classList.add('hidden'); }

function handleCreateInvoice(event) {
  event.preventDefault();
  const ref = document.getElementById('new-inv-ref').value.trim().toUpperCase();
  const client = document.getElementById('new-inv-client').value.trim();
  const company = document.getElementById('new-inv-company').value.trim() || 'Empresa No Especificada';
  const service = document.getElementById('new-inv-service').value.trim();
  const amount = parseFloat(document.getElementById('new-inv-amount').value) || 0;
  const dueDate = document.getElementById('new-inv-date').value;

  if (invoices.find(i => i.ref === ref)) {
    showToast('Ya existe esa referencia.', 'error');
    return;
  }

  const newInvoice = { ref, client, company, service, amount, currency: 'USD', dueDate, status: 'PENDIENTE' };
  invoices.unshift(newInvoice);
  localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));

  closeInvoiceModal();
  updateGlobalBadges();
  renderInvoicesStats();
  renderInvoicesTable();
  showToast(`Referencia ${ref} emitida exitosamente.`, 'success');
}

// =======================================================
// 6. GESTIÓN DE LEADS & USUARIOS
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
    const mSearch = lead.name.toLowerCase().includes(search) || lead.company.toLowerCase().includes(search);
    const mStatus = statusFilter === '' || lead.status === statusFilter;
    return mSearch && mStatus;
  });
  renderLeadsTable(filtered);
}

function renderLeadsTable(dataList = leads) {
  const tbody = document.getElementById('leads-table-body');
  tbody.innerHTML = '';
  dataList.forEach(lead => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/60 transition';
    tr.innerHTML = `
      <td class="py-4 px-4 font-bold text-white">${lead.name}</td>
      <td class="py-4 px-4 text-xs text-slate-300">${lead.service}</td>
      <td class="py-4 px-4 text-xs font-bold text-amber-400">${lead.status}</td>
      <td class="py-4 px-4 text-xs text-slate-400">${new Date(lead.createdAt).toLocaleDateString('es-ES')}</td>
      <td class="py-4 px-4 text-center">
        <button onclick="directReplyWhatsApp('${lead.id}')" class="p-1.5 text-emerald-400 bg-emerald-500/10 rounded-lg"><i class="fa-brands fa-whatsapp"></i></button>
      </td>
      <td class="py-4 px-4 text-right">
        <button onclick="openLeadModal('${lead.id}')" class="py-1 px-3 bg-slate-800 text-xs rounded-lg">Ver</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function directReplyWhatsApp(leadId) {
  const lead = leads.find(l => l.id === leadId);
  if (!lead) return;
  const phone = lead.phone.replace(/[^0-9]/g, '');
  const msg = `Hola ${lead.name}, te contactamos de NovaTech Solutions respecto a tu consulta de ${lead.service}.`;
  window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`, '_blank');
}

function openLeadModal(leadId) {
  selectedLeadId = leadId;
  const lead = leads.find(l => l.id === leadId);
  if (!lead) return;
  document.getElementById('modal-lead-name').textContent = lead.name;
  document.getElementById('modal-lead-company').textContent = lead.company;
  document.getElementById('modal-lead-service').textContent = lead.service;
  document.getElementById('modal-lead-message').textContent = lead.message;
  document.getElementById('modal-response-text').value = `Hola ${lead.name}, recibimos tu consulta para ${lead.service}.`;
  document.getElementById('lead-detail-modal').classList.remove('hidden');
}

function closeLeadModal() { document.getElementById('lead-detail-modal').classList.add('hidden'); }

function sendQuickWhatsApp() {
  if (!selectedLeadId) return;
  const lead = leads.find(l => l.id === selectedLeadId);
  const text = document.getElementById('modal-response-text').value;
  const phone = lead.phone.replace(/[^0-9]/g, '');
  window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`, '_blank');
  closeLeadModal();
}

function sendQuickEmail() {
  if (!selectedLeadId) return;
  const lead = leads.find(l => l.id === selectedLeadId);
  const text = document.getElementById('modal-response-text').value;
  window.location.href = `mailto:${lead.email}?subject=NovaTech Solutions&body=${encodeURIComponent(text)}`;
  closeLeadModal();
}

function renderUserStats() {
  document.getElementById('stat-total-users').textContent = users.length;
  document.getElementById('stat-active-users').textContent = users.filter(u => u.status === 'ACTIVO').length;
  document.getElementById('stat-admin-users').textContent = users.filter(u => u.role === 'ADMIN').length;
  document.getElementById('stat-inactive-users').textContent = users.filter(u => u.status !== 'ACTIVO').length;
}

function handleUserSearchFilter() {
  const search = document.getElementById('user-search-input').value.toLowerCase().trim();
  const filtered = users.filter(u => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search));
  renderUsersTable(filtered);
}

function renderUsersTable(dataList = users) {
  const tbody = document.getElementById('users-table-body');
  tbody.innerHTML = '';
  dataList.forEach(user => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/60 transition';
    tr.innerHTML = `
      <td class="py-4 px-4 font-bold text-white">${user.name}</td>
      <td class="py-4 px-4 text-xs">${user.role}</td>
      <td class="py-4 px-4 text-xs">${user.status}</td>
      <td class="py-4 px-4 text-xs text-slate-400">${new Date(user.createdAt).toLocaleDateString('es-ES')}</td>
      <td class="py-4 px-4 text-right">
        <button onclick="toggleUserStatus('${user.id}')" class="p-1 text-slate-400 hover:text-amber-400"><i class="fa-solid fa-power-off"></i></button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function openUserModal() { document.getElementById('user-modal').classList.remove('hidden'); }
function closeUserModal() { document.getElementById('user-modal').classList.add('hidden'); }

function handleSaveUser(event) {
  event.preventDefault();
  const name = document.getElementById('crud-name').value.trim();
  const email = document.getElementById('crud-email').value.trim().toLowerCase();
  const password = document.getElementById('crud-password').value || '123456';
  const role = document.getElementById('crud-role').value;
  const status = document.getElementById('crud-status').value;

  const newUser = { id: 'usr_' + Date.now(), name, email, password, role, status, createdAt: new Date().toISOString() };
  users.unshift(newUser);
  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  closeUserModal();
  renderUserStats();
  renderUsersTable();
  showToast('Usuario creado.', 'success');
}

function toggleUserStatus(userId) {
  const u = users.find(x => x.id === userId);
  if (!u) return;
  u.status = u.status === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  renderUserStats();
  renderUsersTable();
  showToast(`Estado de ${u.name}: ${u.status}`, 'info');
}

function exportLeadsJSON() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(leads, null, 2));
  const a = document.createElement('a');
  a.setAttribute("href", dataStr);
  a.setAttribute("download", `consultas_${new Date().toISOString().slice(0,10)}.json`);
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast flex items-center gap-3 py-3 px-4 rounded-2xl shadow-2xl text-xs font-semibold text-white max-w-sm pointer-events-auto border border-white/10 backdrop-blur-xl transition-all duration-300';
  let icon = 'fa-circle-info';
  let bgColor = 'bg-slate-800/95';
  if (type === 'success') { bgColor = 'bg-emerald-600/95'; icon = 'fa-circle-check'; }
  else if (type === 'error') { bgColor = 'bg-rose-600/95'; icon = 'fa-triangle-exclamation'; }
  else if (type === 'info') { bgColor = 'bg-brand-600/95'; icon = 'fa-bell'; }
  toast.classList.add(bgColor);
  toast.innerHTML = `<i class="fa-solid ${icon} text-sm"></i><span class="flex-1">${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('toast-exit'); setTimeout(() => { toast.remove(); }, 300); }, 3500);
}

document.addEventListener('DOMContentLoaded', () => {
  initAdminDashboard();
});
