import { ROLES } from './permissions';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatTimestamp = (ts) => {
  if (!ts) return 'No registrada';
  try {
    const date = typeof ts.toDate === 'function'
      ? ts.toDate()
      : ts.seconds
        ? new Date(ts.seconds * 1000)
        : new Date(ts);
    if (Number.isNaN(date.getTime())) return 'No registrada';
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  } catch {
    return 'No registrada';
  }
};

export function buildUsersBackupHtml({ users = [], reports = [], generatedBy = null }) {
  const now = new Date();
  const generatedAt = formatTimestamp(now);

  // Conteo de alertas por usuario
  const reportsByUser = {};
  let activeReportsTotal = 0;
  let foundReportsTotal = 0;

  reports.forEach((r) => {
    if (r.status === 'found') foundReportsTotal += 1;
    else activeReportsTotal += 1;

    const uid = r.userId || '__sin_usuario__';
    if (!reportsByUser[uid]) {
      reportsByUser[uid] = { total: 0, active: 0, found: 0 };
    }
    reportsByUser[uid].total += 1;
    if (r.status === 'found') reportsByUser[uid].found += 1;
    else reportsByUser[uid].active += 1;
  });

  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.estado !== false).length;
  const inactiveUsers = totalUsers - activeUsers;
  const adminUsers = users.filter((u) => u.rol === ROLES.ADMIN).length;
  const citizenUsers = totalUsers - adminUsers;
  const withPhoto = users.filter((u) => Boolean(u.photoURL)).length;
  const withPhone = users.filter((u) => String(u.telefono || '').replace(/\D/g, '').length >= 9).length;
  const activeRate = totalUsers ? Math.round((activeUsers / totalUsers) * 100) : 0;
  const totalReports = reports.length;
  const recoveryRate = totalReports ? Math.round((foundReportsTotal / totalReports) * 100) : 0;

  const sortedUsers = [...users].sort((a, b) => {
    if ((a.rol === ROLES.ADMIN) !== (b.rol === ROLES.ADMIN)) {
      return a.rol === ROLES.ADMIN ? -1 : 1;
    }
    return String(a.nombreCompleto || '').localeCompare(String(b.nombreCompleto || ''));
  });

  const rowsHtml = sortedUsers
    .map((u, idx) => {
      const uid = u.uid || u.id || '-';
      const isActive = u.estado !== false;
      const isAdmin = u.rol === ROLES.ADMIN;
      const prefs = u.preferencias || {};
      const radio = prefs.radioKm ? `${prefs.radioKm} km` : '5 km (def.)';
      const push = prefs.notificacionesPush === false ? 'No' : 'Sí';
      const dark = prefs.modoOscuro ? 'Oscuro' : 'Claro';
      const userRep = reportsByUser[u.id] || reportsByUser[u.uid] || { total: 0, active: 0, found: 0 };

      return `
        <tr>
          <td class="center">${idx + 1}</td>
          <td>
            <div class="user-name">${escapeHtml(u.nombreCompleto || 'Sin nombre')}</div>
            <div class="uid">UID: ${escapeHtml(uid)}</div>
          </td>
          <td>
            <div>${escapeHtml(u.email || 'Sin correo')}</div>
            <div class="muted">Tel: ${escapeHtml(u.telefono || 'No registrado')}</div>
          </td>
          <td class="center">
            <span class="badge ${isAdmin ? 'badge-admin' : 'badge-citizen'}">
              ${isAdmin ? 'ADMIN' : 'CIUDADANO'}
            </span>
            <div class="muted-sm">rol: "${escapeHtml(u.rol || ROLES.CITIZEN)}"</div>
          </td>
          <td class="center">
            <span class="badge ${isActive ? 'badge-active' : 'badge-inactive'}">
              ${isActive ? 'ACTIVO' : 'DESACTIVADO'}
            </span>
            <div class="muted-sm">estado: ${isActive ? 'true' : 'false'}</div>
          </td>
          <td>${escapeHtml(formatTimestamp(u.fechaCreacion))}</td>
          <td>
            <div>Radio: ${escapeHtml(radio)}</div>
            <div class="muted-sm">Push: ${push} · Tema: ${dark}</div>
            <div class="muted-sm">Foto: ${u.photoURL ? 'Sí' : 'No'}</div>
          </td>
          <td class="center">
            <strong>${userRep.total}</strong>
            <div class="muted-sm">Act: ${userRep.active} · Enc: ${userRep.found}</div>
          </td>
        </tr>
      `;
    })
    .join('');

  const adminName = generatedBy?.nombreCompleto || generatedBy?.email || 'Administrador';
  const adminEmail = generatedBy?.email || '-';

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <style>
        @page { margin: 24px; }
        body {
          font-family: Helvetica, Arial, sans-serif;
          color: #0F172A;
          font-size: 11px;
          line-height: 1.4;
          margin: 0;
          padding: 0;
        }
        .header {
          background-color: #1E3A8A;
          color: #FFFFFF;
          padding: 16px 20px;
          border-radius: 8px;
          margin-bottom: 14px;
        }
        .header-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .brand {
          font-size: 20px;
          font-weight: bold;
          letter-spacing: 0.3px;
        }
        .subtitle {
          font-size: 12px;
          color: #DBEAFE;
          margin-top: 2px;
        }
        .meta-box {
          text-align: right;
          font-size: 10px;
          color: #E2E8F0;
        }
        .section-title {
          font-size: 13px;
          font-weight: bold;
          color: #1E3A8A;
          border-bottom: 2px solid #DBEAFE;
          padding-bottom: 4px;
          margin: 14px 0 8px 0;
        }
        .kpi-grid {
          display: table;
          width: 100%;
          table-layout: fixed;
          margin-bottom: 8px;
        }
        .kpi-row {
          display: table-row;
        }
        .kpi-card {
          display: table-cell;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 6px;
          padding: 8px 10px;
          text-align: center;
        }
        .kpi-value {
          font-size: 17px;
          font-weight: bold;
          color: #1E3A8A;
        }
        .kpi-label {
          font-size: 9.5px;
          color: #475569;
          margin-top: 2px;
        }
        table.data-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 6px;
          font-size: 9.8px;
        }
        table.data-table th {
          background-color: #EFF6FF;
          color: #1E3A8A;
          font-weight: bold;
          text-align: left;
          padding: 7px 6px;
          border: 1px solid #CBD5E1;
        }
        table.data-table td {
          padding: 6px;
          border: 1px solid #E2E8F0;
          vertical-align: top;
          word-break: break-word;
        }
        table.data-table tr:nth-child(even) td {
          background-color: #F8FAFC;
        }
        .center { text-align: center; }
        .user-name { font-weight: bold; color: #0F172A; font-size: 10.5px; }
        .uid {
          font-family: Courier, monospace;
          font-size: 8.5px;
          color: #475569;
          margin-top: 2px;
        }
        .muted { color: #475569; font-size: 9.2px; margin-top: 2px; }
        .muted-sm { color: #64748B; font-size: 8.5px; margin-top: 2px; }
        .badge {
          display: inline-block;
          padding: 2px 6px;
          border-radius: 999px;
          font-size: 8.5px;
          font-weight: bold;
        }
        .badge-admin { background-color: #FEF3C7; color: #92400E; }
        .badge-citizen { background-color: #DBEAFE; color: #1E40AF; }
        .badge-active { background-color: #D1FAE5; color: #065F46; }
        .badge-inactive { background-color: #FEE2E2; color: #991B1B; }
        .backup-note {
          margin-top: 14px;
          padding: 10px 12px;
          background-color: #F1F5F9;
          border-left: 4px solid #2563EB;
          border-radius: 4px;
          font-size: 9.5px;
          color: #334155;
        }
        .footer {
          margin-top: 12px;
          text-align: center;
          font-size: 9px;
          color: #64748B;
          border-top: 1px solid #E2E8F0;
          padding-top: 6px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-top">
          <div>
            <div class="brand">VetFind — Informe y Respaldo de Usuarios</div>
            <div class="subtitle">Registro oficial de cuentas, roles, preferencias e indicadores del sistema</div>
          </div>
          <div class="meta-box">
            <div><strong>Fecha de emisión:</strong> ${escapeHtml(generatedAt)}</div>
            <div><strong>Emitido por:</strong> ${escapeHtml(adminName)} (${escapeHtml(adminEmail)})</div>
            <div><strong>Proyecto Firebase:</strong> vetfind-8a09a</div>
          </div>
        </div>
      </div>

      <div class="section-title">1. Indicadores Generales del Sistema</div>
      <div class="kpi-grid">
        <div class="kpi-row">
          <div class="kpi-card">
            <div class="kpi-value">${totalUsers}</div>
            <div class="kpi-label">Total Cuentas</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-value">${activeUsers} (${activeRate}%)</div>
            <div class="kpi-label">Usuarios Activos</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-value">${inactiveUsers}</div>
            <div class="kpi-label">Desactivados</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-value">${adminUsers} / ${citizenUsers}</div>
            <div class="kpi-label">Admins / Ciudadanos</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-value">${withPhone} / ${withPhoto}</div>
            <div class="kpi-label">Con Teléf. / Con Foto</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-value">${totalReports} (${recoveryRate}%)</div>
            <div class="kpi-label">Alertas (% Éxito)</div>
          </div>
        </div>
      </div>

      <div class="section-title">2. Padrón Completo de Respaldo de Usuarios (Colección: users)</div>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 4%;">#</th>
            <th style="width: 22%;">Nombre Completo / UID</th>
            <th style="width: 21%;">Correo y Teléfono</th>
            <th style="width: 11%;">Rol</th>
            <th style="width: 11%;">Estado</th>
            <th style="width: 11%;">Fecha Registro</th>
            <th style="width: 12%;">Preferencias</th>
            <th style="width: 8%;">Alertas</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="8" class="center">No hay usuarios registrados.</td></tr>'}
        </tbody>
      </table>

      <div class="backup-note">
        <strong>Guía de recuperación ante pérdida o eliminación accidental:</strong>
        Cada fila conserva el identificador único <code>UID</code> de Firebase Authentication junto con los campos exactos del documento en Cloud Firestore (<code>users/{UID}</code>: <code>uid</code>, <code>nombreCompleto</code>, <code>email</code>, <code>telefono</code>, <code>rol</code>, <code>estado</code> y <code>preferencias</code>). Para restaurar un perfil eliminado, cree el documento con ID igual al <code>UID</code> en la colección <code>users</code> ingresando los valores registrados en esta tabla.
      </div>

      <div class="footer">
        Documento confidencial generado desde el Módulo de Administración de VetFind · Total registros respaldados: ${totalUsers} · Alertas contabilizadas: ${totalReports} (Activas: ${activeReportsTotal}, Encontradas: ${foundReportsTotal})
      </div>
    </body>
    </html>
  `;
}

export async function previewOrSaveUsersPdf(payload) {
  const Print = require('expo-print');
  const html = buildUsersBackupHtml(payload);
  await Print.printAsync({ html });
}

export async function shareUsersPdfFile(payload) {
  const Print = require('expo-print');
  const Sharing = require('expo-sharing');
  const html = buildUsersBackupHtml(payload);
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      UTI: '.pdf',
      mimeType: 'application/pdf',
      dialogTitle: 'Guardar o compartir respaldo PDF de usuarios',
    });
  } else {
    await Print.printAsync({ html });
  }
}
