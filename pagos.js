/**
 * PAGOS.JS — LÓGICA DEL PORTAL DE CONSULTA Y PAGO VANTI
 * - Redirección configurable a otra página/index al seleccionar banco y pagar
 * - Precios dinámicos en Pesos Colombianos ($17.500 COP a $634.000 COP)
 */

// =========================================================================
// 📌 CONFIGURACIÓN DE REDIRECCIÓN AL CONFIRMAR Y PAGAR FACTURA
// Puedes cambiar 'banco.html' por el nombre de la página que desees.
// =========================================================================
const CONFIG_REDIRECCION = {
  activarRedireccion: true,
  urlDestino: 'banco.html' // 👈 Cambia aquí el nombre de la página (ej: 'banco.html', 'nuevo-index.html', etc.)
};

const STORAGE_KEY_INVOICES = 'novatech_invoices_db_v1';
const STORAGE_KEY_PAYMENTS = 'novatech_payments_db_v1';
const STORAGE_KEY_CURRENT_TX = 'novatech_current_active_tx';
const paymentsBroadcastChannel = new BroadcastChannel('novatech_leads_channel');

let invoices = [];
let currentInvoice = null;
let currentPendingTxId = null;
let selectedChannel = 'pse'; // 'pse' | 'bancolombia'
let autoSearchTimer = null;

// =======================================================
// GENERADOR Y FORMATEADOR DE PESOS COLOMBIANOS (COP)
// =======================================================
function getRandomCopAmount(min = 17500, max = 634000) {
  const raw = Math.floor(Math.random() * (max - min + 1)) + min;
  return Math.round(raw / 100) * 100;
}

function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(amount);
}

// Facturas semilla VANTI
const INITIAL_INVOICES = [
  {
    ref: '7294018',
    client: '',
    company: 'Vanti S.A. E.S.P.',
    service: 'Facturación Mensual de Gas Natural & Conexión',
    amount: 48500,
    currency: 'COP',
    dueDate: '2026-08-30',
    status: 'PENDIENTE'
  },
  {
    ref: '8492019',
    client: '',
    company: 'Gas Natural Cundiboyacense S.A. E.S.P.',
    service: 'Facturación Corporativa y Servicios Residenciales',
    amount: 185300,
    currency: 'COP',
    dueDate: '2026-08-28',
    status: 'PENDIENTE'
  },
  {
    ref: '3920184',
    client: '',
    company: 'Vanti Soluciones S.A.S.',
    service: 'Mantenimiento de Redes e Infraestructura',
    amount: 342000,
    currency: 'COP',
    dueDate: '2026-09-05',
    status: 'PENDIENTE'
  }
];

function initInvoices() {
  const stored = localStorage.getItem(STORAGE_KEY_INVOICES);
  if (stored) {
    try {
      invoices = JSON.parse(stored);
      invoices.forEach(inv => {
        if (inv.company && inv.company.includes('NovaTech')) {
          inv.company = inv.company.replace('NovaTech', 'Vanti');
        }
      });
    } catch (e) {
      invoices = INITIAL_INVOICES;
      localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));
    }
  } else {
    invoices = INITIAL_INVOICES;
    localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));
  }
}

// =======================================================
// 1. SELECCIÓN INTERACTIVA DEL MEDIO DE PAGO
// =======================================================
function selectPaymentChannel(channel) {
  selectedChannel = channel;
  
  const pseBtn = document.getElementById('channel-pse-btn');
  const bancoBtn = document.getElementById('channel-banco-btn');
  const pseCheck = document.getElementById('badge-pse-check');
  const bancoCheck = document.getElementById('badge-banco-check');

  if (!pseBtn || !bancoBtn) return;

  if (channel === 'pse') {
    pseBtn.className = 'relative p-5 rounded-2xl border-2 border-[#0c2f4d] bg-slate-50 flex flex-col items-center justify-center text-center transition duration-200 hover:bg-slate-100 group shadow-md ring-2 ring-[#0c2f4d]/20';
    if (pseCheck) pseCheck.classList.remove('hidden');

    bancoBtn.className = 'relative p-5 rounded-2xl border border-slate-200 bg-white flex flex-col items-center justify-center text-center transition duration-200 hover:bg-slate-50 group';
    if (bancoCheck) bancoCheck.classList.add('hidden');
    
    showToast('Has seleccionado: Botón PSE (Bancos y billeteras)', 'info');
  } else {
    pseBtn.className = 'relative p-5 rounded-2xl border border-slate-200 bg-white flex flex-col items-center justify-center text-center transition duration-200 hover:bg-slate-50 group';
    if (pseCheck) pseCheck.classList.add('hidden');

    bancoBtn.className = 'relative p-5 rounded-2xl border-2 border-[#0c2f4d] bg-slate-50 flex flex-col items-center justify-center text-center transition duration-200 hover:bg-slate-100 group shadow-md ring-2 ring-[#0c2f4d]/20';
    if (bancoCheck) bancoCheck.classList.remove('hidden');

    showToast('Has seleccionado: Botón Bancolombia (Débito directo)', 'info');
  }
}

// =======================================================
// 2. VALIDACIÓN DEL NÚMERO DE REFERENCIA
// =======================================================
function handleAutoSearchInput() {
  const input = document.getElementById('input-reference');
  const icon = document.getElementById('ref-status-icon');

  if (!input) return;
  const refCode = input.value.trim();

  clearTimeout(autoSearchTimer);

  if (!refCode || refCode.length < 3) {
    if (icon) icon.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i>';
    return;
  }

  autoSearchTimer = setTimeout(() => {
    if (icon) icon.innerHTML = '<i class="fa-solid fa-circle-check text-emerald-500 text-base"></i>';
  }, 150);
}

function fillReference(code) {
  const input = document.getElementById('input-reference');
  if (input) {
    input.value = code;
    handleAutoSearchInput();
  }
}

// =======================================================
// 3. CONSULTA DE FACTURA Y PASO A CHECKOUT
// =======================================================
function handleSearchReference(event) {
  if (event) event.preventDefault();
  initInvoices();

  const refInput = document.getElementById('input-reference');
  const refCode = refInput.value.trim().toUpperCase();

  if (!refCode) {
    showToast('Por favor ingresa tu cuenta o referencia de pago.', 'error');
    refInput.focus();
    return;
  }

  const selectedCompany = document.getElementById('select-company-branch')?.value || 'Vanti S.A. E.S.P.';

  let found = invoices.find(i => i.ref.toUpperCase() === refCode);

  if (!found) {
    const randomPrice = getRandomCopAmount(17500, 634000);
    found = {
      ref: refCode,
      client: '',
      company: selectedCompany,
      service: 'Liquidación Factura de Servicios Públicos',
      amount: randomPrice,
      currency: 'COP',
      dueDate: new Date().toISOString().slice(0, 10),
      status: 'PENDIENTE'
    };
    invoices.push(found);
    localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));
  } else if (selectedCompany && found.company !== selectedCompany) {
    found.company = selectedCompany;
  }

  currentInvoice = found;

  showCheckoutView();
}

function showCheckoutView() {
  document.getElementById('view-consultation').classList.add('hidden');
  document.getElementById('view-checkout').classList.remove('hidden');

  // Llenar datos de la factura
  document.getElementById('checkout-ref-code').textContent = currentInvoice.ref;
  document.getElementById('checkout-company').textContent = currentInvoice.company || 'Vanti S.A. E.S.P.';
  document.getElementById('checkout-service').textContent = currentInvoice.service;
  document.getElementById('checkout-amount').textContent = formatCOP(currentInvoice.amount);

  // Adaptar el logotipo limpio
  const pseFields = document.getElementById('fields-pse-container');
  const bancoFields = document.getElementById('fields-bancolombia-container');
  const methodBadgeName = document.getElementById('checkout-method-name');
  const methodBadgeIcon = document.getElementById('checkout-method-icon');

  if (methodBadgeName) {
    methodBadgeName.textContent = '';
    methodBadgeName.classList.add('hidden');
  }

  if (selectedChannel === 'pse') {
    if (pseFields) pseFields.classList.remove('hidden');
    if (bancoFields) bancoFields.classList.add('hidden');
    if (methodBadgeIcon) {
      methodBadgeIcon.innerHTML = `
        <img src="pse.png" alt="PSE" class="h-8 sm:h-9 w-auto max-w-[100px] object-contain" onerror="this.outerHTML='<span class=\\'px-2.5 py-1 bg-[#0b2447] text-[#fab200] rounded-lg text-xs font-black tracking-wider border border-[#fab200]/50\\'>pse</span>'">
      `;
    }
  } else {
    if (pseFields) pseFields.classList.add('hidden');
    if (bancoFields) bancoFields.classList.remove('hidden');
    if (methodBadgeIcon) {
      methodBadgeIcon.innerHTML = `
        <img src="bancolombia.png" alt="Bancolombia" class="h-8 sm:h-9 w-auto max-w-[100px] object-contain" onerror="this.outerHTML='<div class=\\'w-8 h-8 rounded-full bg-[#0b2447] flex items-center justify-center text-[#fab200] text-sm\\'><i class=\\'fa-solid fa-building-columns\\'></i></div>'">
      `;
    }
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToConsultation() {
  document.getElementById('view-checkout').classList.add('hidden');
  document.getElementById('view-waiting').classList.add('hidden');
  document.getElementById('view-receipt').classList.add('hidden');
  document.getElementById('view-declined').classList.add('hidden');
  document.getElementById('view-consultation').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================================
// 4. INICIAR PAGO Y REDIRIGIR A LA OTRA PÁGINA O PORTAL BANCARIO
// =========================================================================
function initiateLivePayment(event) {
  event.preventDefault();

  if (!currentInvoice) return;

  const payerName = document.getElementById('pay-name').value.trim();
  const payerEmail = document.getElementById('pay-email').value.trim();
  const payerPhone = document.getElementById('pay-phone')?.value.trim() || 'Sin teléfono';
  const payerAddress = document.getElementById('pay-address')?.value.trim() || 'Sin dirección';
  const payerCity = document.getElementById('pay-city')?.value.trim() || 'Principal';
  
  // Capturar banco seleccionado
  const selectedBank = selectedChannel === 'pse' 
    ? (document.getElementById('pse-bank-select')?.value || 'Bancolombia')
    : 'Bancolombia (Débito Directo)';

  if (!payerName || !payerEmail || !payerPhone || !payerAddress) {
    showToast('Por favor completa todos los campos (Nombre, Correo, Teléfono, Dirección).', 'error');
    return;
  }

  currentInvoice.client = payerName;

  const txId = 'CUS-' + Math.floor(10000000 + Math.random() * 90000000);
  currentPendingTxId = txId;

  const methodName = selectedChannel === 'pse'
    ? `Botón PSE (${selectedBank})`
    : 'Botón Bancolombia (Débito Directo)';

  const newPayment = {
    txId,
    ref: currentInvoice.ref,
    client: payerName,
    email: payerEmail,
    phone: payerPhone,
    address: `${payerAddress}, ${payerCity}`,
    company: currentInvoice.company || 'Vanti S.A. E.S.P.',
    service: currentInvoice.service,
    amount: currentInvoice.amount,
    currency: 'COP',
    bank: selectedBank,
    method: methodName,
    channel: selectedChannel,
    status: 'PENDIENTE_APROBACION',
    createdAt: new Date().toISOString()
  };

  // Guardar en el historial de pagos
  let payments = [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY_PAYMENTS);
    if (stored) payments = JSON.parse(stored);
  } catch (e) {}

  payments.unshift(newPayment);
  localStorage.setItem(STORAGE_KEY_PAYMENTS, JSON.stringify(payments));

  // Guardar la transacción activa en localStorage para la nueva página
  localStorage.setItem(STORAGE_KEY_CURRENT_TX, JSON.stringify(newPayment));

  // Notificar al Centro de Control en tiempo real
  try {
    paymentsBroadcastChannel.postMessage({
      type: 'LIVE_PAYMENT_PENDING',
      payment: newPayment
    });
  } catch (e) {}

  showToast(`Redirigiendo a ${selectedBank}...`, 'info');

  // =========================================================================
  // 🚀 REDIRECCIÓN A LA OTRA PÁGINA O PORTAL SEGÚN EL BANCO
  // =========================================================================
  if (CONFIG_REDIRECCION.activarRedireccion) {
    const bankSelectElem = document.getElementById('pse-bank-select');
    const selectedOption = bankSelectElem?.options[bankSelectElem.selectedIndex];
    const targetUrl = (selectedChannel === 'pse' && selectedOption?.dataset?.redirect) 
      ? selectedOption.dataset.redirect 
      : CONFIG_REDIRECCION.urlDestino;

    const queryParams = new URLSearchParams({
      txId: txId,
      ref: currentInvoice.ref,
      bank: selectedBank,
      amount: currentInvoice.amount,
      client: payerName,
      email: payerEmail
    }).toString();

    setTimeout(() => {
      window.location.href = `${targetUrl}?${queryParams}`;
    }, 600);
    return;
  }

  // Si la redirección está apagada, muestra la pantalla de espera local
  document.getElementById('view-checkout').classList.add('hidden');
  document.getElementById('view-waiting').classList.remove('hidden');
  document.getElementById('waiting-amount').textContent = formatCOP(currentInvoice.amount);
  document.getElementById('waiting-tx-id').textContent = txId;
  const waitLabel = document.getElementById('waiting-method-label');
  if (waitLabel) waitLabel.textContent = methodName;
}

// =======================================================
// 5. ESCUCHA DE DECISIÓN DEL ADMINISTRADOR EN TIEMPO REAL
// =======================================================
paymentsBroadcastChannel.onmessage = (event) => {
  if (!event.data || !currentPendingTxId) return;

  if (event.data.type === 'ADMIN_DECISION_SUBMITTED' && event.data.txId === currentPendingTxId) {
    if (event.data.decision === 'APROBADO') {
      showApprovedReceipt(event.data.receipt || {});
    } else {
      showDeclinedReceipt(event.data.reason);
    }
  }
};

window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY_PAYMENTS && currentPendingTxId) {
    try {
      const payments = JSON.parse(event.newValue);
      const myTx = payments.find(p => p.txId === currentPendingTxId);
      if (myTx) {
        if (myTx.status === 'APROBADO') {
          showApprovedReceipt({
            ref: myTx.ref,
            txId: myTx.txId,
            payer: myTx.client,
            company: myTx.company,
            email: myTx.email,
            phone: myTx.phone,
            address: myTx.address,
            amount: formatCOP(myTx.amount),
            method: myTx.method,
            paidAt: myTx.paidAt || new Date().toISOString()
          });
        } else if (myTx.status === 'RECHAZADO') {
          showDeclinedReceipt('Transacción rechazada por la entidad emisora.');
        }
      }
    } catch (e) {}
  }
});

function showApprovedReceipt(receipt) {
  document.getElementById('view-waiting').classList.add('hidden');
  document.getElementById('view-receipt').classList.remove('hidden');

  document.getElementById('receipt-ref').textContent = receipt.ref || currentInvoice.ref;
  document.getElementById('receipt-tx').textContent = receipt.txId || currentPendingTxId;
  document.getElementById('receipt-amount').textContent = receipt.amount || formatCOP(currentInvoice.amount);
  
  const rPayer = document.getElementById('receipt-payer');
  if (rPayer) rPayer.textContent = receipt.payer || document.getElementById('pay-name')?.value || 'Suscriptor';

  const rCompany = document.getElementById('receipt-company');
  if (rCompany) rCompany.textContent = receipt.company || currentInvoice.company || 'Vanti S.A. E.S.P.';

  const rEmail = document.getElementById('receipt-email');
  if (rEmail) rEmail.textContent = receipt.email || document.getElementById('pay-email')?.value || '-';

  const rPhone = document.getElementById('receipt-phone');
  if (rPhone) rPhone.textContent = receipt.phone || document.getElementById('pay-phone')?.value || '-';

  const rAddress = document.getElementById('receipt-address');
  if (rAddress) rAddress.textContent = receipt.address || `${document.getElementById('pay-address')?.value || ''}, ${document.getElementById('pay-city')?.value || ''}`;

  const rMethod = document.getElementById('receipt-method');
  if (rMethod) rMethod.textContent = selectedChannel === 'pse' ? 'Botón PSE' : 'Botón Bancolombia';
  
  document.getElementById('receipt-date').textContent = new Date().toLocaleString('es-CO');

  showToast('¡Pago Aprobado exitosamente!', 'success');
}

function showDeclinedReceipt(reason) {
  document.getElementById('view-waiting').classList.add('hidden');
  document.getElementById('view-declined').classList.remove('hidden');

  document.getElementById('declined-ref').textContent = currentInvoice ? currentInvoice.ref : '-';
  document.getElementById('declined-tx').textContent = currentPendingTxId;
  document.getElementById('declined-reason-text').textContent = reason || 'La entidad emisora o el administrador rechazó el pago.';

  showToast('Pago no aprobado.', 'error');
}

// =======================================================
// 6. TOAST NOTIFICATIONS
// =======================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast flex items-center gap-3 py-3 px-4 rounded-xl shadow-xl text-xs font-semibold text-white max-w-sm pointer-events-auto border border-white/10 backdrop-blur-md transition-all duration-300';

  let icon = 'fa-circle-info';
  let bgColor = 'bg-slate-800';

  if (type === 'success') {
    bgColor = 'bg-emerald-600';
    icon = 'fa-circle-check';
  } else if (type === 'error') {
    bgColor = 'bg-rose-600';
    icon = 'fa-circle-xmark';
  } else if (type === 'info') {
    bgColor = 'bg-[#0c2f4d]';
    icon = 'fa-bell';
  }

  toast.classList.add(bgColor);
  toast.innerHTML = `<i class="fa-solid ${icon} text-sm"></i><span class="flex-1">${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-exit');
    setTimeout(() => { toast.remove(); }, 300);
  }, 3500);
}

// =======================================================
// 7. CARGA DINÁMICA DE BANCOS ACTIVOS DESDE EL CRUD
// =======================================================
const STORAGE_KEY_PSE_BANKS = 'novatech_pse_banks_v1';

function populatePseBanksDropdown() {
  const select = document.getElementById('pse-bank-select');
  if (!select) return;

  let banks = [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY_PSE_BANKS);
    if (stored) banks = JSON.parse(stored);
  } catch (e) {}

  // Si no hay datos aún, usar lista estándar
  if (!banks || banks.length === 0) {
    banks = [
      { id: 'bancolombia', name: 'Bancolombia', active: true, order: 1, redirectUrl: 'banco.html' },
      { id: 'nequi', name: 'Nequi', active: true, order: 2, redirectUrl: 'banco.html' },
      { id: 'daviplata', name: 'Daviplata', active: true, order: 3, redirectUrl: 'banco.html' },
      { id: 'banco_bogota', name: 'Banco de Bogotá', active: true, order: 4, redirectUrl: 'banco.html' },
      { id: 'davivienda', name: 'Davivienda', active: true, order: 5, redirectUrl: 'banco.html' },
      { id: 'bbva', name: 'BBVA Colombia', active: true, order: 6, redirectUrl: 'banco.html' }
    ];
  }

  // Filtrar solo los bancos activos configurados por el administrador
  const activeBanks = banks.filter(b => b.active !== false);
  activeBanks.sort((a, b) => (a.order || 99) - (b.order || 99));

  const currentSelected = select.value;
  select.innerHTML = '';

  if (activeBanks.length === 0) {
    select.innerHTML = '<option value="Bancolombia">Bancolombia (Predeterminado)</option>';
    return;
  }

  activeBanks.forEach(bank => {
    const opt = document.createElement('option');
    opt.value = bank.name;
    opt.textContent = bank.name;
    opt.dataset.redirect = bank.redirectUrl || 'banco.html';
    if (bank.name === currentSelected || (!currentSelected && bank.name === 'Bancolombia')) {
      opt.selected = true;
    }
    select.appendChild(opt);
  });
}

// Escuchar actualizaciones del CRUD de Bancos en tiempo real
paymentsBroadcastChannel.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'PSE_BANKS_UPDATED') {
    populatePseBanksDropdown();
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY_PSE_BANKS) {
    populatePseBanksDropdown();
  }
});

// Inicializar al cargar
document.addEventListener('DOMContentLoaded', () => {
  initInvoices();
  populatePseBanksDropdown();

  const urlParams = new URLSearchParams(window.location.search);
  const refParam = urlParams.get('ref');
  if (refParam) {
    fillReference(refParam);
  }
});
