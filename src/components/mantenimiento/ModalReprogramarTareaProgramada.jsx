"use client";

import { useState } from 'react';

export default function ModalReprogramarTareaProgramada({
  isOpen,
  onClose,
  tarea,
  onSuccess
}) {
  const now = new Date();
  const currentMonth = tarea ? tarea.mes : now.getMonth() + 1;
  const currentYear = tarea ? tarea.anio : now.getFullYear();

  // Por defecto sugerir el mes siguiente
  const defaultNextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
  const defaultNextYear = currentMonth === 12 ? currentYear + 1 : currentYear;

  const [mesDestino, setMesDestino] = useState(defaultNextMonth);
  const [anioDestino, setAnioDestino] = useState(defaultNextYear);
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !tarea) return null;

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const handleReprogramar = async (e) => {
    e.preventDefault();
    setError('');

    if (!observaciones.trim()) {
      setError('La justificación del motivo de reprogramación es obligatoria.');
      return;
    }

    if (parseInt(anioDestino, 10) === currentYear && parseInt(mesDestino, 10) === currentMonth) {
      setError('El mes/año de destino debe ser diferente al actual.');
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/mantenimiento/tareas-programadas/reprogramar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_tarea_prog: tarea.id_tarea_prog,
          anio_destino: parseInt(anioDestino, 10),
          mes_destino: parseInt(mesDestino, 10),
          observaciones_reprogramacion: observaciones.trim(),
          usuario_registro: 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al reprogramar la tarea');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Error de conexión');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(15, 23, 42, 0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '1rem'
    }}>
      <div style={{
        background: '#fff',
        borderRadius: '12px',
        maxWidth: '520px',
        width: '100%',
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #fed7aa',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#fff7ed'
        }}>
          <div>
            <h3 style={{ margin: 0, color: '#9a3412', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>⏳</span> Reprogramar Tarea No Realizada
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#c2410c' }}>
              Mes actual: <strong>{mesesNombres[currentMonth - 1]} {currentYear}</strong>
            </span>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#94a3b8' }}
          >
            &times;
          </button>
        </div>

        {/* Resumen de la tarea a reprogramar */}
        <div style={{ padding: '1rem 1.5rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
          <div style={{ color: '#64748b', marginBottom: '0.2rem' }}>
            <strong>Ámbito:</strong> {tarea.tipo_asociacion === 'MAQUINA' ? '⚙️ Máquina' : tarea.tipo_asociacion === 'SECTOR' ? '🏢 Sector' : '🌐 General'} — <strong>{tarea.nombre_equipo_o_sector || 'General'}</strong>
          </div>
          <div style={{ color: '#1e293b', fontWeight: 600 }}>
            "{tarea.descripcion}"
          </div>
        </div>

        {/* Formulario */}
        <form onSubmit={handleReprogramar} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
              ⚠️ {error}
            </div>
          )}

          {/* Destino Mes y Año */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
              Reprogramar para el Período Destino *
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#64748b' }}>Mes Destino</label>
                <select
                  value={mesDestino}
                  onChange={e => setMesDestino(parseInt(e.target.value, 10))}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600 }}
                  required
                >
                  {mesesNombres.map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: '#64748b' }}>Año Destino</label>
                <select
                  value={anioDestino}
                  onChange={e => setAnioDestino(parseInt(e.target.value, 10))}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600 }}
                  required
                >
                  {[currentYear, currentYear + 1].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Motivo de Reprogramación */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
              Motivo / Justificación de la Reprogramación *
            </label>
            <textarea
              rows="3"
              placeholder="Explica detalladamente por qué no pudo realizarse en el período actual (falta de repuestos, prioridad operativa, etc.)..."
              value={observaciones}
              onChange={e => setObservaciones(e.target.value)}
              style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', resize: 'vertical' }}
              required
            ></textarea>
          </div>

          <div style={{
            background: '#fffbeb',
            border: '1px solid #fef3c7',
            padding: '0.75rem',
            borderRadius: '6px',
            fontSize: '0.8rem',
            color: '#92400e'
          }}>
            ℹ️ La tarea actual se marcará como <strong>Reprogramada</strong> (impactando en las métricas) y se agendará una nueva instancia idéntica para el período seleccionado.
          </div>

          {/* Botones */}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              style={{ flex: 1, padding: '0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f1f5f9', color: '#475569', fontWeight: 600, cursor: 'pointer' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              style={{ flex: 1, padding: '0.65rem', borderRadius: '6px', border: 'none', background: '#ea580c', color: '#fff', fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 4px rgba(234, 88, 12, 0.3)' }}
            >
              {guardando ? 'Reprogramando...' : '⏳ Confirmar Reprogramación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
