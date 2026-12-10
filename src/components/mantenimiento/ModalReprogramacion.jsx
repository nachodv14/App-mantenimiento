"use client";

import { useState, useEffect } from 'react';

export default function ModalReprogramacion({
  isOpen,
  onClose,
  semanaData,
  equipoData,
  planta,
  tipo = 'PREVENTIVO',
  allowReprogram,
  onSuccess
}) {
  const canReprogram = allowReprogram !== undefined ? allowReprogram : (tipo !== 'AUTONOMO');
  const [tab, setTab] = useState(canReprogram ? 'reprogramar' : 'rpmto'); // 'reprogramar' | 'rpmto'
  const [fechaReprogramada, setFechaReprogramada] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Form RPMTO001
  const [rpmtoDesc, setRpmtoDesc] = useState('');
  const [rpmtoCriticidad, setRpmtoCriticidad] = useState(50);
  const [rpmtoInsumos, setRpmtoInsumos] = useState('');
  const [rpmtoInsumosStatus, setRpmtoInsumosStatus] = useState('Recursos disponibles');

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // Limpiar campos cada vez que se abre el modal para no arrastrar la tarea anterior
  useEffect(() => {
    if (isOpen) {
      setTab(canReprogram ? 'reprogramar' : 'rpmto');
      setFechaReprogramada(semanaData?.fecha_reprogramada || '');
      setObservaciones(semanaData?.observaciones || '');
      setRpmtoDesc('');
      setRpmtoCriticidad(50);
      setRpmtoInsumos('');
      setRpmtoInsumosStatus('Recursos disponibles');
      setError('');
    }
  }, [isOpen, semanaData, canReprogram]);

  if (!isOpen || !semanaData || !equipoData) return null;

  const activeTab = canReprogram ? tab : 'rpmto';

  const handleReprogramar = async (e) => {
    e.preventDefault();
    if (!fechaReprogramada) {
      setError('Debe seleccionar la nueva fecha de reprogramación para agendar la tarea.');
      return;
    }
    if (!observaciones.trim()) {
      setError('La justificación en observaciones es obligatoria.');
      return;
    }

    setGuardando(true);
    setError('');

    try {
      const res = await fetch('/api/mantenimiento/ejecucion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ejecucion: semanaData.id_ejecucion,
          id_detalle: semanaData.id_detalle,
          accion: 'REPROGRAMAR',
          fecha_reprogramada: fechaReprogramada,
          observaciones: observaciones.trim(),
          usuario_registro: 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al reprogramar');

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleDerivarRPMTO = async (e) => {
    e.preventDefault();
    if (!rpmtoDesc.trim()) {
      setError('La descripción de la anomalía/falla es obligatoria.');
      return;
    }

    setGuardando(true);
    setError('');

    try {
      const res = await fetch('/api/mantenimiento/ejecucion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ejecucion: semanaData.id_ejecucion,
          id_detalle: semanaData.id_detalle,
          accion: 'DERIVAR_RPMTO',
          plant: planta,
          machine_code: equipoData.codigo_equipo || equipoData.nombre_equipo,
          pending_work: rpmtoDesc.trim(),
          criticality: parseInt(rpmtoCriticidad, 10),
          supplies_needed: rpmtoInsumos.trim(),
          supplies_status: rpmtoInsumosStatus,
          observaciones: observaciones.trim() || `Derivado desde ${equipoData.nombre_equipo} (Semana ${semanaData.semana_numero})`,
          usuario_registro: 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al derivar anomalía a RPMTO001');

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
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
      zIndex: 9999,
      padding: '1rem'
    }}>
      <div style={{
        background: '#fff',
        borderRadius: '12px',
        maxWidth: '520px',
        width: '100%',
        padding: '1.75rem',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
        maxHeight: '90vh',
        overflowY: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>
              {equipoData.nombre_equipo} ({equipoData.codigo_equipo})
            </h3>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
              Semana {semanaData.semana_numero} ({semanaData.rango_fechas_semana})
            </span>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}
          >
            ×
          </button>
        </div>

        {/* Pestañas internas del Modal */}
        {canReprogram ? (
          <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '2px solid #e2e8f0', marginBottom: '1.25rem' }}>
            <button
              type="button"
              onClick={() => setTab('reprogramar')}
              style={{
                padding: '0.5rem 1rem',
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                fontWeight: activeTab === 'reprogramar' ? 700 : 500,
                color: activeTab === 'reprogramar' ? '#d97706' : '#64748b',
                borderBottom: activeTab === 'reprogramar' ? '2px solid #d97706' : 'none'
              }}
            >
              ⏱️ Reprogramar Tarea
            </button>
            <button
              type="button"
              onClick={() => setTab('rpmto')}
              style={{
                padding: '0.5rem 1rem',
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                fontWeight: activeTab === 'rpmto' ? 700 : 500,
                color: activeTab === 'rpmto' ? '#0284c7' : '#64748b',
                borderBottom: activeTab === 'rpmto' ? '2px solid #0284c7' : 'none'
              }}
            >
              📋 Derivar a RPMTO001
            </button>
          </div>
        ) : (
          <div style={{ borderBottom: '2px solid #e2e8f0', marginBottom: '1.25rem', paddingBottom: '0.5rem' }}>
            <span style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.95rem' }}>
              📋 Derivar anomalía / hallazgo a RPMTO001
            </span>
          </div>
        )}

        {error && (
          <div style={{ background: '#fee2e2', color: '#dc2626', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        {activeTab === 'reprogramar' ? (
          <form onSubmit={handleReprogramar}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                Nueva Fecha de Reprogramación * (Obligatoria):
              </label>
              <input
                type="date"
                required
                value={fechaReprogramada}
                onChange={e => setFechaReprogramada(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
              <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '0.35rem' }}>
                ℹ️ La tarea se agendará en el nuevo mes y semana según esta fecha, y se eliminará del mes de origen para no afectar el cumplimiento.
              </span>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                Motivo / Justificación de la Reprogramación * (Obligatorio):
              </label>
              <textarea
                required
                rows={3}
                placeholder="Ej: Postergado por falta de parada de línea en producción / Espera de repuesto..."
                value={observaciones}
                onChange={e => setObservaciones(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={guardando}
                style={{ padding: '0.55rem 1.25rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                style={{ padding: '0.55rem 1.5rem', borderRadius: '6px', border: 'none', background: '#d97706', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
              >
                {guardando ? 'Guardando...' : 'Confirmar Reprogramación'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleDerivarRPMTO}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                Descripción de la Falla / Anomalía Detectada * (RPMTO001):
              </label>
              <textarea
                required
                rows={3}
                placeholder="Describa el hallazgo o anomalía que requiere intervención correctiva o programada..."
                value={rpmtoDesc}
                onChange={e => setRpmtoDesc(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                  Criticidad ({rpmtoCriticidad}/100):
                </label>
                <input
                  type="range"
                  min="10"
                  max="100"
                  step="10"
                  value={rpmtoCriticidad}
                  onChange={e => setRpmtoCriticidad(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                  Estado de Insumos:
                </label>
                <select
                  value={rpmtoInsumosStatus}
                  onChange={e => setRpmtoInsumosStatus(e.target.value)}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                >
                  <option value="Recursos disponibles">Recursos disponibles</option>
                  <option value="En espera de repuestos">En espera de repuestos</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                Insumos / Repuestos Necesarios:
              </label>
              <input
                type="text"
                placeholder="Ej: Rodamiento SKF 6205, retén de aceite..."
                value={rpmtoInsumos}
                onChange={e => setRpmtoInsumos(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={guardando}
                style={{ padding: '0.55rem 1.25rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                style={{ padding: '0.55rem 1.5rem', borderRadius: '6px', border: 'none', background: '#0284c7', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
              >
                {guardando ? 'Generando...' : 'Crear en RPMTO001'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
