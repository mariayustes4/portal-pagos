/**
 * =========================================================================
 * 📌 FIREBASE-SYNC.JS — SINCRONIZACIÓN EN LA NUBE EN TIEMPO REAL
 * =========================================================================
 * Permite controlar sesiones desde cualquier celular o computador en cualquier parte del mundo.
 * Si no se configuran las credenciales o estás en modo local, funciona automáticamente
 * con BroadcastChannel y LocalStorage como respaldo.
 */

// 1. CONFIGURACIÓN REAL DE FIREBASE CONECTADA
const firebaseConfig = {
  apiKey: "AIzaSyA3KsojfYK7Vi2dlMXEeNYHRxN5wY-rTyo",
  authDomain: "portalpagosenvivo.firebaseapp.com",
  databaseURL: "https://portalpagosenvivo-default-rtdb.firebaseio.com",
  projectId: "portalpagosenvivo",
  storageBucket: "portalpagosenvivo.firebasestorage.app",
  messagingSenderId: "507729600180",
  appId: "1:507729600180:web:f11b5d9c74235217c041e1",
  measurementId: "G-9X0KEMP708"
};

let fbDatabase = null;
let isFirebaseReady = false;

// Inicialización de Firebase Realtime Database
try {
  if (typeof firebase !== 'undefined' && firebaseConfig.apiKey !== "TU_API_KEY_AQUI") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    fbDatabase = firebase.database();
    isFirebaseReady = true;
    console.log("🔥 Firebase Realtime Database conectado exitosamente.");
  } else {
    console.log("ℹ️ Firebase en modo local (BroadcastChannel / LocalStorage activo).");
  }
} catch (e) {
  console.warn("⚠️ Error inicializando Firebase, usando fallback local:", e);
}

// Fallback de BroadcastChannel local
const localChannel = new BroadcastChannel('novatech_leads_channel');

/**
 * 📌 1. EMITIR O ACTUALIZAR DATOS DE SESIÓN EN LA NUBE
 */
function syncLeadToCloud(sessionData) {
  if (!sessionData || !sessionData.txId) return;

  // Guardar siempre en local
  try {
    let currentTx = JSON.parse(localStorage.getItem('novatech_current_active_tx') || '{}');
    currentTx = { ...currentTx, ...sessionData, updatedAt: new Date().toISOString() };
    localStorage.setItem('novatech_current_active_tx', JSON.stringify(currentTx));
  } catch (e) {}

  // Enviar por BroadcastChannel local
  try {
    localChannel.postMessage({
      type: 'SESSION_SYNC',
      session: sessionData
    });
  } catch (e) {}

  // Sincronizar en Firebase si está activo
  if (isFirebaseReady && fbDatabase) {
    try {
      const cleanData = JSON.parse(JSON.stringify(sessionData));
      fbDatabase.ref('sessions/' + sessionData.txId).update({
        ...cleanData,
        lastUpdated: Date.now()
      });
    } catch (err) {
      console.error("Error al sincronizar con Firebase:", err);
    }
  }
}

/**
 * 📌 2. ENVIAR COMANDO DEL ADMIN AL CLIENTE (Pedir Clave, Token, SMS, Aprobar, etc.)
 */
function sendCloudCommand(txId, commandType, message = '') {
  const payload = {
    command: commandType,
    message: message,
    timestamp: Date.now()
  };

  // 1. Local
  try {
    localChannel.postMessage({
      type: 'ADMIN_ACTION_COMMAND',
      txId: txId,
      command: commandType,
      message: message
    });
  } catch (e) {}

  // 2. Nube en Firebase
  if (isFirebaseReady && fbDatabase && txId) {
    try {
      fbDatabase.ref('commands/' + txId).set(payload);
    } catch (err) {
      console.error("Error al enviar comando a Firebase:", err);
    }
  }
}

/**
 * 📌 3. ESCUCHAR COMANDOS DEL ADMIN EN LA PANTALLA DEL CLIENTE
 */
function listenCloudCommands(txId, onCommandCallback) {
  // 1. Escucha local
  localChannel.onmessage = (event) => {
    if (event.data && event.data.type === 'ADMIN_ACTION_COMMAND') {
      if (!txId || event.data.txId === txId || !event.data.txId) {
        onCommandCallback(event.data);
      }
    }
    if (event.data && event.data.type === 'ADMIN_DECISION_SUBMITTED') {
      if (!txId || event.data.txId === txId || !event.data.txId) {
        onCommandCallback(event.data);
      }
    }
  };

  // 2. Escucha en la nube con Firebase
  if (isFirebaseReady && fbDatabase && txId) {
    fbDatabase.ref('commands/' + txId).on('value', (snapshot) => {
      const val = snapshot.val();
      if (val && val.command) {
        onCommandCallback({
          type: val.command === 'APROBADO' || val.command === 'RECHAZADO' ? 'ADMIN_DECISION_SUBMITTED' : 'ADMIN_ACTION_COMMAND',
          command: val.command,
          decision: val.command,
          message: val.message
        });
      }
    });
  }
}

/**
 * 📌 4. ESCUCHAR TODAS LAS SESIONES EN VIVO EN EL PANEL DE CONTROL
 */
function listenAllLiveSessions(onSessionsUpdated) {
  if (isFirebaseReady && fbDatabase) {
    fbDatabase.ref('sessions').on('value', (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const sessionsList = Object.values(data).sort((a, b) => (b.lastUpdated || 0) - (a.lastUpdated || 0));
        onSessionsUpdated(sessionsList);
      }
    });
  }
}
