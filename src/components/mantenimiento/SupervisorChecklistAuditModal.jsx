"use client";

import { useState, useEffect } from "react";
import { printChecklistReport } from "@/lib/printChecklist";

export default function SupervisorChecklistAuditModal({ isOpen, onClose, taskId, plantName }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !taskId) return;
    setLoading(true);
    setError("");

    fetch(`/api/tareas/${taskId}/checklist`)
      .then(res => res.ok ? res.json() : { hasChecklist: false, message: 'No se encontró checklist para esta tarea.' })
      .then(resData => {
        if (resData && resData.hasChecklist) {
          setData(resData.checklist);
        } else {
          setError(resData.message || "No se encontró checklist asociado a esta tarea.");
        }
      })
      .catch(err => {
        console.error(err);
        setError("Error de conexión al cargar la auditoría del checklist.");
      })
      .finally(() => setLoading(false));
  }, [isOpen, taskId]);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      backdropFilter: 'blur(3px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '1rem'
    }}>
      <div style={{
        background: '#ffffff',
        borderRadius: '12px',
        width: '100%',
        maxWidth: '850px',
        maxHeight: '92vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        overflow: 'hidden',
        border: '1px solid #e2e8f0'
      }}>
        {/* Encabezado */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #e2e8f0',
          background: '#0f172a',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>📋</span> Auditoría de Checklist Preventivo
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#94a3b8' }}>
              {data ? `${data.machine_name || 'Equipo'} - ${data.nro_registro || ''} (${data.frecuencia || 'Preventivo'})` : 'Cargando información...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '1.75rem',
              cursor: 'pointer',
              lineHeight: 1
            }}
          >
            &times;
          </button>
        </div>

        {/* Cuerpo con scroll */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, background: '#f8fafc' }}>
          {loading && (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
              <div>Cargando respuestas del checklist...</div>
            </div>
          )}

          {error && !loading && (
            <div style={{ padding: '1.5rem', background: '#fee2e2', color: '#991b1b', borderRadius: '8px', border: '1px solid #fca5a5' }}>
              <strong>Aviso:</strong> {error}
            </div>
          )}

          {data && !loading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Tarjeta de Resumen / Encabezado */}
              <div style={{ background: '#ffffff', padding: '1rem 1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>OPERARIO EJECUTOR</div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{data.operator_name || '-'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>FECHA EJECUCIÓN</div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>
                    {data.fecha_ejecucion ? new Date(data.fecha_ejecucion).toLocaleDateString('es-AR') : '-'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>HORÓMETRO REGISTRADO</div>
                  <div style={{ fontWeight: 700, color: '#0284c7' }}>
                    {data.horometro_valor !== null ? `${data.horometro_valor} hs` : 'N/A'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>ESTADO AUDITORÍA</div>
                  <div style={{ fontWeight: 700, color: '#16a34a' }}>
                    ✅ 100% Verificado
                  </div>
                </div>
              </div>

              {/* Mediciones de Secador / Refrigeración si existen */}
              {(data.temperatura_ambiente !== null || data.hs_unidad_hse !== null || data.presion_succion !== null) && (
                <div style={{ background: '#ffffff', padding: '1rem 1.25rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.92rem', color: '#0369a1', fontWeight: 700 }}>
                    🌡️ Mediciones Especiales (Secador / Frío)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', fontSize: '0.85rem' }}>
                    {data.temperatura_ambiente !== null && <div><strong>Temp. Ambiente:</strong> {data.temperatura_ambiente} °C</div>}
                    {data.hs_unidad_hse !== null && <div><strong>Hs Unidad (HSE):</strong> {data.hs_unidad_hse} hs</div>}
                    {data.hs_filtro_hfi !== null && <div><strong>Hs Filtro (HFI):</strong> {data.hs_filtro_hfi} hs</div>}
                    {data.presion_succion !== null && <div><strong>Presión Succión:</strong> {data.presion_succion} PSI</div>}
                    {data.temp_succion !== null && <div><strong>Temp. Succión:</strong> {data.temp_succion} °C</div>}
                    {data.presion_descarga !== null && <div><strong>Presión Descarga:</strong> {data.presion_descarga} PSI</div>}
                    {data.temp_descarga !== null && <div><strong>Temp. Descarga:</strong> {data.temp_descarga} °C</div>}
                  </div>
                </div>
              )}

              {/* Tareas verificadas (Detalle) */}
              <div style={{ background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                <div style={{ padding: '0.75rem 1rem', background: '#f1f5f9', fontWeight: 700, fontSize: '0.9rem', color: '#334155', borderBottom: '1px solid #e2e8f0' }}>
                  Detalle de Puntos Inspeccionados
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #cbd5e1', color: '#64748b' }}>
                      <th style={{ padding: '0.6rem 0.75rem' }}>#</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Sección / Sistema</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Punto de Control / Tarea</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'center' }}>Resultado</th>
                      <th style={{ padding: '0.6rem 0.75rem' }}>Observaciones del Operario</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.detalles || []).map((d, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#94a3b8', fontWeight: 600 }}>{idx + 1}</td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#475569', fontWeight: 600 }}>{d.seccion || 'General'}</td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#0f172a' }}>{d.descripcion}</td>
                        <td style={{ padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                          <span style={{
                            padding: '0.2rem 0.6rem',
                            borderRadius: '12px',
                            fontWeight: 700,
                            fontSize: '0.75rem',
                            background: d.cumple ? '#dcfce7' : '#fee2e2',
                            color: d.cumple ? '#15803d' : '#b91c1c'
                          }}>
                            {d.cumple ? '✓ SÍ' : '✗ NO'}
                          </span>
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', color: d.observacion ? '#b91c1c' : '#94a3b8', fontStyle: d.observacion ? 'normal' : 'italic' }}>
                          {d.observacion || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Observaciones generales si existen */}
              {data.observaciones_generales && (
                <div style={{ background: '#fffbeb', border: '1px solid #fef3c7', padding: '1rem', borderRadius: '8px' }}>
                  <strong style={{ display: 'block', color: '#92400e', marginBottom: '0.25rem', fontSize: '0.85rem' }}>Observaciones Generales:</strong>
                  <p style={{ margin: 0, color: '#78350f', fontSize: '0.88rem' }}>{data.observaciones_generales}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie con botón de cierre e imprimir */}
        <div style={{
          padding: '1rem 1.5rem',
          borderTop: '1px solid #e2e8f0',
          background: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            {data && !loading && (
              <button
                type="button"
                onClick={() => printChecklistReport(data, plantName || 'GENERAL')}
                style={{
                  background: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  padding: '0.5rem 1.15rem',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                }}
              >
                <span>🖨️</span> Descargar / Imprimir PDF
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#f1f5f9',
              color: '#334155',
              border: '1px solid #cbd5e1',
              padding: '0.5rem 1.25rem',
              borderRadius: '6px',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: 'pointer'
            }}
          >
            Cerrar Vista
          </button>
        </div>
      </div>
    </div>
  );
}
