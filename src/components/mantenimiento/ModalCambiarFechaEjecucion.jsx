"use client";

import { useState, useEffect } from 'react';

export default function ModalCambiarFechaEjecucion({
  isOpen,
  onClose,
  semanaData,
  equipoData,
  onSuccess
}) {
  const [fecha, setFecha] = useState('');
  const [operario, setOperario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && semanaData) {
      setFecha(semanaData.fecha_ejecucion_real || new Date().toISOString().slice(0, 10));
      setOperario(semanaData.usuario_registro && semanaData.usuario_registro !== 'Supervisor' ? semanaData.usuario_registro : '');
      setError('');
    }
  }, [isOpen, semanaData]);

  if (!isOpen || !semanaData || !equipoData) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fecha) {
      setError('Debes ingresar una fecha válida.');
      return;
    }

    setGuardando(true);
    setError('');

    try {
      const res = await fetch('/api/mantenimiento/ejecucion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ejecucion: semanaData.id_ejecucion,
          id_detalle: semanaData.id_detalle,
          estado_cumplimiento: 1, // Mantiene realizado
          fecha_ejecucion_real: fecha,
          usuario_registro: operario.trim() ? operario.trim() : 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al actualizar');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Error al guardar los datos');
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
        maxWidth: '440px',
        width: '100%',
        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#f8fafc'
        }}>
          <div>
            <h3 style={{ margin: 0, color: '#0f172a', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span>📅</span> Modificar Fecha de Realización
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              {equipoData.nombre_equipo} ({equipoData.codigo_equipo})
            </span>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#94a3b8' }}
          >
            &times;
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '0.6rem 0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
              ⚠️ {error}
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
              Fecha real en que se realizó el trabajo:
            </label>
            <input
              type="date"
              value={fecha}
              onChange={e => setFecha(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.95rem',
                fontWeight: 600,
                color: '#1e293b'
              }}
            />
            <small style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '0.35rem', display: 'block' }}>
              💡 Permite indicar el día exacto en que se ejecutó (ej: si se realizó un lunes pero se marca en el sistema días después).
            </small>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
              Nombre del operario que realizó el mantenimiento:
            </label>
            <input
              type="text"
              placeholder="Ej: Juan Pérez / Operario a cargo..."
              value={operario}
              onChange={e => setOperario(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
                color: '#1e293b'
              }}
            />
            <small style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '0.35rem', display: 'block' }}>
              👤 Escribe el nombre del técnico u operario que llevó a cabo la tarea.
            </small>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              style={{ flex: 1, padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f1f5f9', color: '#475569', fontWeight: 600, cursor: 'pointer' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              style={{ flex: 1, padding: '0.55rem', borderRadius: '6px', border: 'none', background: '#0d9488', color: '#fff', fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 4px rgba(13, 148, 136, 0.3)' }}
            >
              {guardando ? 'Guardando...' : '💾 Guardar Datos'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
