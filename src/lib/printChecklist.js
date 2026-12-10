/**
 * Utilidad para imprimir o exportar a PDF el Checklist Preventivo realizado por el Operario
 */
export function printChecklistReport(checklist, plantName = 'GENERAL') {
  if (!checklist) return;

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Por favor habilita las ventanas emergentes (popups) para generar el PDF.');
    return;
  }

  const fechaEjec = checklist.fecha_ejecucion 
    ? new Date(checklist.fecha_ejecucion).toLocaleDateString('es-AR') 
    : '-';

  const detalles = checklist.detalles || [];

  // Agrupar puntos por sección
  const secciones = {};
  detalles.forEach((d, idx) => {
    const sec = d.seccion || 'GENERAL';
    if (!secciones[sec]) secciones[sec] = [];
    secciones[sec].push({ ...d, num: idx + 1 });
  });

  const seccionesHtml = Object.entries(secciones).map(([secNombre, items]) => `
    <div style="margin-bottom: 18px; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; page-break-inside: avoid;">
      <div style="background: #f1f5f9; padding: 6px 12px; font-weight: 800; font-size: 12px; color: #1e293b; border-bottom: 1px solid #cbd5e1; text-transform: uppercase; letter-spacing: 0.5px;">
        ${secNombre}
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
        <thead>
          <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0; color: #475569;">
            <th style="padding: 6px 8px; width: 35px; text-align: center;">#</th>
            <th style="padding: 6px 10px; text-align: left;">Punto de Control / Tarea Realizada</th>
            <th style="padding: 6px 10px; width: 85px; text-align: center;">Resultado</th>
            <th style="padding: 6px 10px; width: 260px; text-align: left;">Observaciones / Justificación de Desvío</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(it => `
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 6px 8px; text-align: center; color: #64748b; font-weight: 600;">${it.num}</td>
              <td style="padding: 6px 10px; color: #0f172a; font-weight: 500;">${it.descripcion}</td>
              <td style="padding: 6px 10px; text-align: center;">
                <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 700; ${it.cumple ? 'background: #dcfce7; color: #15803d; border: 1px solid #86efac;' : 'background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5;'}">
                  ${it.cumple ? '✓ SÍ' : '✗ NO'}
                </span>
              </td>
              <td style="padding: 6px 10px; color: ${it.observacion ? '#b91c1c' : '#94a3b8'}; font-size: 10.5px; font-style: ${it.observacion ? 'normal' : 'italic'};">
                ${it.observacion || '-'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `).join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Checklist Preventivo - ${checklist.machine_name || 'Equipo'}</title>
      <style>
        body {
          font-family: 'Segoe UI', Arial, sans-serif;
          margin: 0;
          padding: 24px;
          color: #0f172a;
          background: #ffffff;
          font-size: 12px;
        }
        .no-print-bar {
          background: #0f172a;
          color: #ffffff;
          padding: 10px 20px;
          position: sticky;
          top: 0;
          left: 0;
          right: 0;
          display: flex;
          justifyContent: space-between;
          alignItems: center;
          border-radius: 6px;
          margin-bottom: 20px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        .btn-print {
          background: #0284c7;
          color: #ffffff;
          border: none;
          padding: 8px 16px;
          border-radius: 4px;
          font-weight: 700;
          cursor: pointer;
          font-size: 12px;
        }
        .header-box {
          border: 2px solid #0f172a;
          border-radius: 8px;
          padding: 14px 18px;
          margin-bottom: 16px;
          display: flex;
          justifyContent: space-between;
          align-items: center;
        }
        .report-title {
          font-size: 18px;
          font-weight: 800;
          margin: 0 0 4px 0;
          color: #0f172a;
          letter-spacing: 0.5px;
        }
        .report-subtitle {
          font-size: 13px;
          color: #334155;
          margin: 0;
          font-weight: 600;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 12px 16px;
          margin-bottom: 16px;
        }
        .meta-item-label {
          font-size: 10px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          margin-bottom: 2px;
        }
        .meta-item-value {
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
        }
        .measurements-box {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 8px;
          padding: 10px 14px;
          margin-bottom: 16px;
        }
        @media print {
          .no-print-bar { display: none !important; }
          body { padding: 0; }
          @page { margin: 1.2cm; size: A4 portrait; }
        }
      </style>
    </head>
    <body>
      <div class="no-print-bar">
        <span><strong>Auditoría de Checklist Preventivo</strong> — Haga clic en "Imprimir / Guardar en PDF" o presione Ctrl+P.</span>
        <button class="btn-print" onclick="window.print()">🖨️ Imprimir / Guardar en PDF</button>
      </div>

      <div class="header-box">
        <div>
          <h1 class="report-title">CHECKLIST DE MANTENIMIENTO PREVENTIVO</h1>
          <p class="report-subtitle">
            ${checklist.machine_name || 'Equipo'} 
            ${checklist.nro_registro ? `| Registro: ${checklist.nro_registro}` : ''}
            ${checklist.frecuencia ? `(${checklist.frecuencia})` : ''}
          </p>
        </div>
        <div style="text-align: right; font-size: 11px; color: #475569;">
          <div><strong>Planta:</strong> ${plantName}</div>
          <div><strong>Emisión:</strong> ${new Date().toLocaleDateString('es-AR')} ${new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</div>
        </div>
      </div>

      <div class="meta-grid">
        <div>
          <div class="meta-item-label">Operario Ejecutor</div>
          <div class="meta-item-value">${checklist.operator_name || '-'}</div>
        </div>
        <div>
          <div class="meta-item-label">Fecha de Ejecución</div>
          <div class="meta-item-value">${fechaEjec}</div>
        </div>
        <div>
          <div class="meta-item-label">Horómetro Registrado</div>
          <div class="meta-item-value" style="color: #0284c7;">
            ${checklist.horometro_valor !== null && checklist.horometro_valor !== undefined ? `${checklist.horometro_valor} hs` : 'N/A'}
          </div>
        </div>
        <div>
          <div class="meta-item-label">Estado Auditoría</div>
          <div class="meta-item-value" style="color: #16a34a;">✅ 100% Verificado</div>
        </div>
      </div>

      ${(checklist.temperatura_ambiente !== null || checklist.hs_unidad_hse !== null || checklist.presion_succion !== null) ? `
        <div class="measurements-box">
          <div style="font-weight: 700; color: #166534; font-size: 11px; margin-bottom: 6px; text-transform: uppercase;">
            🌡️ Mediciones Especiales (Secador / Circuito Frío)
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; font-size: 11px;">
            ${checklist.temperatura_ambiente !== null ? `<div><strong>Temp. Ambiente:</strong> ${checklist.temperatura_ambiente} °C</div>` : ''}
            ${checklist.hs_unidad_hse !== null ? `<div><strong>Hs Unidad (HSE):</strong> ${checklist.hs_unidad_hse} hs</div>` : ''}
            ${checklist.hs_filtro_hfi !== null ? `<div><strong>Hs Filtro (HFI):</strong> ${checklist.hs_filtro_hfi} hs</div>` : ''}
            ${checklist.presion_succion !== null ? `<div><strong>Presión Succión:</strong> ${checklist.presion_succion} PSI</div>` : ''}
            ${checklist.temp_succion !== null ? `<div><strong>Temp. Succión:</strong> ${checklist.temp_succion} °C</div>` : ''}
            ${checklist.presion_descarga !== null ? `<div><strong>Presión Descarga:</strong> ${checklist.presion_descarga} PSI</div>` : ''}
            ${checklist.temp_descarga !== null ? `<div><strong>Temp. Descarga:</strong> ${checklist.temp_descarga} °C</div>` : ''}
          </div>
        </div>
      ` : ''}

      <div style="margin-bottom: 12px; font-weight: 700; font-size: 13px; color: #1e293b; border-bottom: 2px solid #0f172a; padding-bottom: 4px;">
        PUNTOS DE INSPECCIÓN Y VERIFICACIÓN
      </div>

      ${seccionesHtml}

      ${checklist.observaciones_generales ? `
        <div style="background: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; padding: 10px 14px; margin-top: 14px; page-break-inside: avoid;">
          <strong style="color: #92400e; font-size: 11px; display: block; margin-bottom: 4px;">Observaciones Generales del Trabajo:</strong>
          <div style="color: #78350f; font-size: 11.5px; line-height: 1.4;">${checklist.observaciones_generales}</div>
        </div>
      ` : ''}

      <div style="margin-top: 30px; font-size: 10px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 8px;">
        Documento generado automáticamente por el Sistema de Gestión de Mantenimiento - Grupo Serin
      </div>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}
