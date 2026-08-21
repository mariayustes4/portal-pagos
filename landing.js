/**
 * SCRIPT PARA SITIO WEB PÚBLICO (NOVATECH SOLUTIONS)
 * Captura solicitudes de clientes, las almacena y emite eventos en tiempo real al panel administrativo.
 */

const STORAGE_KEY_LEADS = 'novatech_leads_db_v2';

// Canal de comunicación en vivo entre pestañas/ventanas del navegador
const leadsBroadcastChannel = new BroadcastChannel('novatech_leads_channel');

function handlePublicLeadSubmit(event) {
  event.preventDefault();

  const name = document.getElementById('lead-name').value.trim();
  const email = document.getElementById('lead-email').value.trim();
  const phone = document.getElementById('lead-phone').value.trim();
  const company = document.getElementById('lead-company').value.trim() || 'Empresa No Especificada';
  const service = document.getElementById('lead-service').value;
  const budget = document.getElementById('lead-budget').value;
  const message = document.getElementById('lead-message').value.trim();

  if (!name || !email || !phone || !message) {
    showToast('Por favor completa todos los campos requeridos.', 'error');
    return;
  }

  // Obtener leads existentes de la base de datos
  let leads = [];
  const storedLeads = localStorage.getItem(STORAGE_KEY_LEADS);
  if (storedLeads) {
    try { leads = JSON.parse(storedLeads); } catch (e) { leads = []; }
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
    createdAt: new Date().toISOString(),
    isLiveNew: true
  };

  // Guardar en la base de datos
  leads.unshift(newLead);
  localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));

  // Notificar al Panel Administrativo en tiempo real a través del BroadcastChannel
  try {
    leadsBroadcastChannel.postMessage({
      type: 'NEW_LEAD_RECEIVED',
      lead: newLead
    });
  } catch (e) {
    console.log('Broadcast channel:', e);
  }

  // Reset del formulario
  document.getElementById('lead-form').reset();

  showToast('¡Solicitud enviada con éxito! La hemos recibido en el sistema.', 'success');
}

// Sistema de Notificaciones Toast
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast flex items-center gap-3 py-3.5 px-5 rounded-2xl shadow-2xl text-xs font-semibold text-white max-w-sm pointer-events-auto border border-white/10 backdrop-blur-xl transition-all duration-300';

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
    <i class="fa-solid ${icon} text-base"></i>
    <span class="flex-1 leading-snug">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-exit');
    setTimeout(() => { toast.remove(); }, 300);
  }, 4000);
}
