"use client";

import { useState, useEffect } from 'react';

const MOTIVOS_POSTERGACION = [
  'Carencia de personal',
  'Necesidad productiva',
  'Maquina sin uso'
];

export default function ModalPostergarAutonomo({
  isOpen,
  onClose,
  semanaData,
  equipoData,
  onSuccess
}) {
  const [motivo, setMotivo] = useState(MOTIVOS_POSTERGACION[0]);
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMotivo(semanaData?.motivo_postergacion || MOTIVOS_POSTERGACION[0]);
      setObservaciones('');
      setError('');
    }
  }, [isOpen, semanaData]);

  if (!isOpen || !semanaData || !equipoData) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError('');

    try {
      const res = await fetch('/api/mantenimiento/ejecucion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ejecucion: semanaData.id_ejecucion,
          id_detalle: semanaData.id_detalle,
          accion: 'POSTERGAR_AUTONOMO',
          motivo_postergacion: motivo,
          observaciones: observaciones.trim(),
          usuario_registro: 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al postergar autónomo');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Error de red');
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
        maxWidth: '460px',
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
          background: '#fffbeb'
        }}>
          <div>
            <h3 style={{ margin: 0, color: '#92400e', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span>⏳</span> Postergar Mantenimiento Autónomo
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#78350f' }}>
              {equipoData.nombre_equipo} ({equipoData.codigo_equipo})
              {semanaData.semana_numero ? ` • Semana ${semanaData.semana_numero}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#92400e', lineHeight: 1 }}
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div style={{ background: '#fef3c7', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #fde68a', fontSize: '0.82rem', color: '#92400e', lineHeight: 1.4 }}>
            ℹ️ Al postergar el autónomo, se computará como <strong>realizado</strong> (justificado mediante entrega de registro físico en papel), y sumará al indicador de <strong>% Autónomos Postergados</strong>.
          </div>

          {error && (
            <div style={{ padding: '0.65rem 0.85rem', background: '#fee2e2', color: '#991b1b', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
              Motivo de Postergación *
            </label>
            <select
              value={motivo}
              onChange={e => setMotivo(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '0.6rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: '#1e293b'
              }}
            >
              {MOTIVOS_POSTERGACION.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
              Observaciones / Justificación adicional (Opcional)
            </label>
            <textarea
              rows={3}
              value={observaciones}
              onChange={e => setObservaciones(e.target.value)}
              placeholder="Detalle cualquier aclaración sobre la postergación o número de registro..."
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                fontFamily: 'inherit'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              style={{
                padding: '0.55rem 1rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                color: '#475569',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              style={{
                padding: '0.55rem 1.25rem',
                borderRadius: '6px',
                border: 'none',
                background: '#d97706',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(217, 119, 6, 0.3)'
              }}
            >
              {guardando ? 'Guardando...' : 'Confirmar Postergación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
