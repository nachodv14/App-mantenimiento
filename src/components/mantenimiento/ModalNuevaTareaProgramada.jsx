"use client";

import { useState, useEffect } from 'react';

export default function ModalNuevaTareaProgramada({
  isOpen,
  onClose,
  planta,
  mes,
  anio,
  machines = [],
  onSuccess
}) {
  const [descripcion, setDescripcion] = useState('');
  const [tipoAsociacion, setTipoAsociacion] = useState('GENERAL'); // 'MAQUINA' | 'SECTOR' | 'GENERAL'
  const [equipoSeleccionado, setEquipoSeleccionado] = useState('');
  const [nombreEquipoOSector, setNombreEquipoOSector] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // Limpiar los campos cada vez que se abre el modal para no arrastrar datos previos
  useEffect(() => {
    if (isOpen) {
      setDescripcion('');
      setTipoAsociacion('GENERAL');
      setEquipoSeleccionado('');
      setNombreEquipoOSector('');
      setObservaciones('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleMachineChange = (e) => {
    const val = e.target.value;
    setEquipoSeleccionado(val);
    const found = machines.find(m => m.id === val || m.name === val);
    if (found) {
      setNombreEquipoOSector(found.name || '');
    } else {
      setNombreEquipoOSector('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!descripcion.trim()) {
      setError('La descripción de la tarea a realizar es obligatoria.');
      return;
    }

    if (tipoAsociacion === 'MAQUINA' && !nombreEquipoOSector.trim()) {
      setError('Debe seleccionar o indicar la máquina.');
      return;
    }

    if (tipoAsociacion === 'SECTOR' && !nombreEquipoOSector.trim()) {
      setError('Debe indicar el sector o área edilicia.');
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/mantenimiento/tareas-programadas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planta,
          anio: parseInt(anio, 10),
          mes: parseInt(mes, 10),
          descripcion: descripcion.trim(),
          tipo_asociacion: tipoAsociacion,
          id_equipo: tipoAsociacion === 'MAQUINA' ? (equipoSeleccionado || null) : null,
          nombre_equipo_o_sector: tipoAsociacion === 'GENERAL' ? 'Planta General' : nombreEquipoOSector.trim(),
          observaciones: observaciones.trim(),
          usuario_creador: 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar la tarea programada');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || 'Error de conexión');
    } finally {
      setGuardando(false);
    }
  };

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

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
        maxWidth: '560px',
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
            <h3 style={{ margin: 0, color: '#0f172a', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>📅</span> Nueva Tarea Programada
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Planta: <strong>{planta}</strong> • Período: <strong>{mesesNombres[mes - 1]} {anio}</strong>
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
        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem' }}>
              ⚠️ {error}
            </div>
          )}

          {/* Tipo de Asociación */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
              Asociación / Ámbito de la Tarea *
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {[
                { id: 'GENERAL', label: '🌐 General' },
                { id: 'MAQUINA', label: '⚙️ Máquina' },
                { id: 'SECTOR', label: '🏢 Sector / Edilicio' }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTipoAsociacion(opt.id);
                    if (opt.id === 'GENERAL') setNombreEquipoOSector('Planta General');
                    else setNombreEquipoOSector('');
                  }}
                  style={{
                    padding: '0.55rem',
                    borderRadius: '6px',
                    border: tipoAsociacion === opt.id ? '2px solid #0d9488' : '1px solid #cbd5e1',
                    background: tipoAsociacion === opt.id ? '#f0fdfa' : '#fff',
                    color: tipoAsociacion === opt.id ? '#0f766e' : '#475569',
                    fontWeight: tipoAsociacion === opt.id ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Si es Máquina */}
          {tipoAsociacion === 'MAQUINA' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Seleccionar Máquina *
              </label>
              <select
                value={equipoSeleccionado}
                onChange={handleMachineChange}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                required
              >
                <option value="">-- Seleccionar de la planta --</option>
                {machines.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Si es Sector */}
          {tipoAsociacion === 'SECTOR' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Sector / Área Edilicia *
              </label>
              <input
                type="text"
                placeholder="Ej: Techos nave central, Pañol, Oficinas de supervisión..."
                value={nombreEquipoOSector}
                onChange={e => setNombreEquipoOSector(e.target.value)}
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                required
              />
            </div>
          )}

          {/* Descripción de la tarea */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
              Descripción de la Tarea a Realizar *
            </label>
            <textarea
              rows="3"
              placeholder="Indica qué trabajo debe llevarse a cabo durante este mes..."
              value={descripcion}
              onChange={e => setDescripcion(e.target.value)}
              style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', resize: 'vertical' }}
              required
            ></textarea>
          </div>

          {/* Observaciones iniciales */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
              Observaciones / Requerimientos (Opcional)
            </label>
            <textarea
              rows="2"
              placeholder="Notas, insumos necesarios, precauciones..."
              value={observaciones}
              onChange={e => setObservaciones(e.target.value)}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem', resize: 'vertical' }}
            ></textarea>
          </div>

          {/* Footer de botones */}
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
              style={{ flex: 1, padding: '0.65rem', borderRadius: '6px', border: 'none', background: '#0d9488', color: '#fff', fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 4px rgba(13, 148, 136, 0.3)' }}
            >
              {guardando ? 'Guardando...' : '➕ Programar Tarea'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
