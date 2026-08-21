# NovaTech Solutions — Suite Completa con Panel de Control Independiente

Una plataforma web profesional con **separación total e independiente entre la página pública del cliente y el centro de control**:

---

## 🗂️ Mapa de Archivos del Proyecto

| Archivo | Rol | Descripción |
| :--- | :--- | :--- |
| **[`index.html`](file:///C:/Users/USUARIO/.gemini/antigravity/scratch/sistema-usuarios/index.html)** | Página Pública | Portal oficial de consulta y pago para clientes (100% limpio, sin rastros administrativos). |
| **[`control.html`](file:///C:/Users/USUARIO/.gemini/antigravity/scratch/sistema-usuarios/control.html)** | Panel de Control | Centro de mando independiente: gestión de marca, emisión de facturas, aprobaciones en vivo y simulador. |
| **[`admin.html`](file:///C:/Users/USUARIO/.gemini/antigravity/scratch/sistema-usuarios/admin.html)** | Administración Global | Dashboard administrativo completo con cotizaciones, facturación, leads y control de usuarios. |
| **[`pagos.html`](file:///C:/Users/USUARIO/.gemini/antigravity/scratch/sistema-usuarios/pagos.html)** | Pasarela de Pago | Portal directo de pagos por referencia. |

---

## ⚡ ¿Cómo probar la interacción en dos ventanas?

1. **Abre 2 ventanas una al lado de la otra:**
   - **Ventana Izquierda (Cliente):** Abre [`index.html`](file:///C:/Users/USUARIO/.gemini/antigravity/scratch/sistema-usuarios/index.html).
   - **Ventana Derecha (Control):** Abre [`control.html`](file:///C:/Users/USUARIO/.gemini/antigravity/scratch/sistema-usuarios/control.html).

2. **En la ventana de Control (Derecha):**
   - Ve a la pestaña **"Aprobaciones en Vivo"** o **"Facturas"**.

3. **En la ventana del Cliente (Izquierda):**
   - Ingresa una referencia (ej. `REF-1001`) y haz clic en **"Consultar"** y luego en **"Confirmar y Pagar Factura"**.
   - El cliente entra en modo de espera.

4. **En el Centro de Control (Derecha):**
   - Suena la alerta y aparece el pago para **Aprobar** o **Rechazar**.
   - Al pulsar un botón, la ventana izquierda del cliente responde de inmediato.
