"use client";

import { useState } from 'react';

export default function ModalEliminarRecurrente({
  isOpen,
  onClose,
  equipoData,
  mes,
  anio,
  onConfirm
}) {
  const [scope, setScope] = useState('mes'); // 'mes' | 'futuro'
  const [eliminando, setEliminando] = useState(false);

  if (!isOpen || !equipoData) return null;

  const handleConfirm = async () => {
    setEliminando(true);
    try {
      await onConfirm(equipoData.id_programacion, scope);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setEliminando(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10000,
      padding: '1rem'
    }}>
      <div style={{
        background: '#fff',
        borderRadius: '12px',
        maxWidth: '480px',
        width: '100%',
        padding: '1.75rem',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#b91c1c', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🗑️ Eliminar Programación Recurrente
          </h3>
          <button
            onClick={onClose}
            disabled={eliminando}
            style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#64748b' }}
          >
            ×
          </button>
        </div>

        <p style={{ fontSize: '0.92rem', color: '#334155', marginBottom: '1.25rem' }}>
          El equipo <strong>{equipoData.nombre_equipo} ({equipoData.codigo_equipo})</strong> está configurado con <strong>programación permanente</strong>. ¿Cómo deseas eliminarlo?
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <label style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            border: scope === 'mes' ? '2px solid #0284c7' : '1px solid #cbd5e1',
            background: scope === 'mes' ? '#f0f9ff' : '#ffffff',
            cursor: 'pointer'
          }}>
            <input
              type="radio"
              name="eliminar_scope"
              value="mes"
              checked={scope === 'mes'}
              onChange={() => setScope('mes')}
              style={{ marginTop: '0.2rem' }}
            />
            <div>
              <strong style={{ display: 'block', fontSize: '0.9rem', color: '#0f172a' }}>
                Eliminar solo de este mes ({mes}/{anio})
              </strong>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Se borra únicamente para este período. Seguirá figurando en los meses siguientes.
              </span>
            </div>
          </label>

          <label style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            border: scope === 'futuro' ? '2px solid #dc2626' : '1px solid #cbd5e1',
            background: scope === 'futuro' ? '#fef2f2' : '#ffffff',
            cursor: 'pointer'
          }}>
            <input
              type="radio"
              name="eliminar_scope"
              value="futuro"
              checked={scope === 'futuro'}
              onChange={() => setScope('futuro')}
              style={{ marginTop: '0.2rem' }}
            />
            <div>
              <strong style={{ display: 'block', fontSize: '0.9rem', color: '#991b1b' }}>
                Eliminar definitivamente de todos los meses futuros
              </strong>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Cancela la regla permanente a partir de este mes. El historial de meses anteriores se mantiene intacto.
              </span>
            </div>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={onClose}
            disabled={eliminando}
            style={{
              padding: '0.55rem 1.25rem',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#fff',
              cursor: 'pointer',
              fontWeight: 600,
              color: '#475569'
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={eliminando}
            style={{
              padding: '0.55rem 1.25rem',
              borderRadius: '6px',
              border: 'none',
              background: scope === 'futuro' ? '#dc2626' : '#0284c7',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {eliminando ? 'Eliminando...' : 'Confirmar Eliminación'}
          </button>
        </div>
      </div>
    </div>
  );
}
