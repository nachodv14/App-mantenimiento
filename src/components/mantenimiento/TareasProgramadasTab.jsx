"use client";

import { useState, useEffect } from 'react';
import ModalNuevaTareaProgramada from './ModalNuevaTareaProgramada';
import ModalReprogramarTareaProgramada from './ModalReprogramarTareaProgramada';

export default function TareasProgramadasTab({ plant, machines = [] }) {
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [anio, setAnio] = useState(now.getFullYear());
  const [filtroTipo, setFiltroTipo] = useState('TODOS'); // 'TODOS' | 'MAQUINA' | 'SECTOR' | 'GENERAL'
  const [busqueda, setBusqueda] = useState('');
  const [data, setData] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(false);

  // Modales
  const [modalNuevaOpen, setModalNuevaOpen] = useState(false);
  const [modalReprogOpen, setModalReprogOpen] = useState(false);
  const [tareaParaReprogramar, setTareaParaReprogramar] = useState(null);

  // Edición rápida de observaciones inline
  const [editingObsId, setEditingObsId] = useState(null);
  const [tempObs, setTempObs] = useState('');

  // Edición de fecha de realización inline
  const [editingFechaId, setEditingFechaId] = useState(null);
  const [tempFecha, setTempFecha] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const p = plant || 'Todas';
      const res = await fetch(`/api/mantenimiento/tareas-programadas?planta=${encodeURIComponent(p)}&mes=${mes}&anio=${anio}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.data) setData(json.data);
      if (json.kpis) setKpis(json.kpis);
    } catch (e) {
      console.error('Error cargando tareas programadas:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [plant, mes, anio]);

  // Toggle realizada / pendiente
  const handleToggleEstado = async (tarea) => {
    const nuevoEstado = tarea.estado_cumplimiento === 1 ? 0 : 1;
    try {
      const res = await fetch('/api/mantenimiento/tareas-programadas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_tarea_prog: tarea.id_tarea_prog,
          estado_cumplimiento: nuevoEstado,
          fecha_realizada: nuevoEstado === 1 ? new Date().toISOString().slice(0, 10) : null
        })
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error('Error cambiando estado de tarea:', err);
    }
  };

  // Guardar fecha de realización editada
  const handleSaveFecha = async (id_tarea_prog) => {
    if (!tempFecha) {
      setEditingFechaId(null);
      return;
    }
    try {
      const res = await fetch('/api/mantenimiento/tareas-programadas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_tarea_prog,
          fecha_realizada: tempFecha
        })
      });
      if (res.ok) {
        setEditingFechaId(null);
        fetchData();
      }
    } catch (err) {
      console.error('Error guardando fecha de realización:', err);
    }
  };

  // Guardar observación editada
  const handleSaveObs = async (id_tarea_prog) => {
    try {
      const res = await fetch('/api/mantenimiento/tareas-programadas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_tarea_prog,
          observaciones: tempObs
        })
      });
      if (res.ok) {
        setEditingObsId(null);
        fetchData();
      }
    } catch (err) {
      console.error('Error guardando observación:', err);
    }
  };

  // Eliminar tarea
  const handleDeleteTarea = async (id) => {
    if (!window.confirm('¿Está seguro de eliminar esta tarea programada?')) return;
    try {
      const res = await fetch(`/api/mantenimiento/tareas-programadas?id=${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (err) {
      console.error('Error eliminando tarea:', err);
    }
  };

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  // Filtrado de la lista en memoria
  const filteredData = data.filter(t => {
    if (filtroTipo !== 'TODOS' && t.tipo_asociacion !== filtroTipo) return false;
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      const matchDesc = (t.descripcion || '').toLowerCase().includes(q);
      const matchName = (t.nombre_equipo_o_sector || '').toLowerCase().includes(q);
      const matchObs = (t.observaciones || '').toLowerCase().includes(q);
      if (!matchDesc && !matchName && !matchObs) return false;
    }
    return true;
  });

  const pct = kpis ? kpis.porcentaje_cumplimiento : 0;
  const esExitoso = pct >= 85 && (kpis?.total_programadas > 0);

  return (
    <div>
      {/* Barra de Filtros y Control */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        background: '#fff',
        padding: '1rem 1.25rem',
        borderRadius: '10px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        marginBottom: '1.25rem'
      }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block' }}>MES</label>
            <select
              value={mes}
              onChange={e => setMes(parseInt(e.target.value, 10))}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 600, background: '#fff' }}
            >
              {mesesNombres.map((m, idx) => (
                <option key={m} value={idx + 1}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block' }}>AÑO</label>
            <select
              value={anio}
              onChange={e => setAnio(parseInt(e.target.value, 10))}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 600, background: '#fff' }}
            >
              {[anio - 1, anio, anio + 1].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block' }}>ÁMBITO / TIPO</label>
            <select
              value={filtroTipo}
              onChange={e => setFiltroTipo(e.target.value)}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="TODOS">Todos los ámbitos</option>
              <option value="MAQUINA">⚙️ Máquinas</option>
              <option value="SECTOR">🏢 Sectores / Edilicio</option>
              <option value="GENERAL">🌐 General</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block' }}>BUSCADOR</label>
            <input
              type="text"
              placeholder="Buscar por descripción, máquina..."
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', width: '220px' }}
            />
          </div>
        </div>

        <div>
          <button
            onClick={() => setModalNuevaOpen(true)}
            style={{
              background: '#0d9488',
              color: '#fff',
              border: 'none',
              padding: '0.6rem 1.25rem',
              borderRadius: '8px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 2px 4px rgba(13, 148, 136, 0.25)'
            }}
          >
            ➕ Nueva Tarea Programada
          </button>
        </div>
      </div>

      {/* Tarjetas KPI Superiores */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderLeft: '4px solid #0d9488' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Tareas Programadas en el Mes</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginTop: '0.25rem' }}>
            {kpis ? kpis.total_programadas : 0}
          </div>
        </div>

        <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderLeft: '4px solid #10b981' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Tareas Realizadas</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginTop: '0.25rem' }}>
            {kpis ? `${kpis.total_cumplidas} / ${kpis.total_programadas}` : '0 / 0'}
          </div>
          <small style={{ color: '#64748b', fontSize: '0.75rem' }}>
            Pendientes: <strong>{kpis ? kpis.total_pendientes : 0}</strong>
          </small>
        </div>

        <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderLeft: '4px solid #f59e0b' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Tareas Reprogramadas</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginTop: '0.25rem' }}>
            {kpis ? kpis.total_reprogramadas : 0}
          </div>
          <small style={{ color: '#64748b', fontSize: '0.75rem' }}>Mantenidas o derivadas de otros períodos</small>
        </div>

        <div style={{
          background: esExitoso ? '#ecfdf5' : '#fef2f2',
          padding: '1.25rem',
          borderRadius: '10px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
          borderLeft: `4px solid ${esExitoso ? '#10b981' : '#ef4444'}`
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: esExitoso ? '#065f46' : '#991b1b', fontWeight: 700 }}>
              % Cumplimiento Global (Meta: ≥ 85%)
            </span>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '0.2rem 0.5rem',
              borderRadius: '9999px',
              background: esExitoso ? '#10b981' : '#ef4444',
              color: '#fff'
            }}>
              {esExitoso ? 'CUMPLE META (≥ 85%)' : (kpis?.total_programadas === 0 ? 'SIN TAREAS' : 'DESVÍO (< 85%)')}
            </span>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: esExitoso ? '#065f46' : '#991b1b', marginTop: '0.25rem' }}>
            {kpis ? `${pct}%` : '0%'}
          </div>
        </div>
      </div>

      {/* Tabla de Tareas Programadas */}
      <div style={{
        background: '#fff',
        borderRadius: '10px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        overflow: 'hidden'
      }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            Cargando tareas programadas del período...
          </div>
        ) : filteredData.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📋</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#475569' }}>No hay tareas programadas para este mes</div>
            <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.85rem' }}>
              Utiliza el botón <strong>"➕ Nueva Tarea Programada"</strong> para agendar trabajos del mes.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto', maxHeight: '72vh', overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left', fontSize: '0.88rem' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                <tr style={{ background: '#f8fafc', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <th style={{ padding: '0.75rem 1rem', width: '110px', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Estado</th>
                  <th style={{ padding: '0.75rem 1rem', width: '170px', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Ámbito / Activo</th>
                  <th style={{ padding: '0.75rem 1rem', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Descripción de la Tarea</th>
                  <th style={{ padding: '0.75rem 1rem', width: '130px', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Fecha Real</th>
                  <th style={{ padding: '0.75rem 1rem', width: '320px', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Observaciones</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'center', width: '140px', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map(tarea => {
                  const estaRealizada = tarea.estado_cumplimiento === 1;
                  const esReprog = tarea.es_reprogramada === 1 || tarea.es_reprogramada === true;

                  return (
                    <tr key={tarea.id_tarea_prog} style={{ borderBottom: '1px solid #f1f5f9', background: estaRealizada ? '#f0fdf4' : '#fff' }}>
                      {/* Estado con botón binario */}
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <button
                          onClick={() => handleToggleEstado(tarea)}
                          title={estaRealizada ? 'Marcar como pendiente' : 'Marcar como realizada'}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.35rem 0.65rem',
                            borderRadius: '6px',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            background: estaRealizada ? '#10b981' : '#fee2e2',
                            color: estaRealizada ? '#ffffff' : '#991b1b',
                            boxShadow: estaRealizada ? '0 1px 2px rgba(16, 185, 129, 0.4)' : 'none'
                          }}
                        >
                          <span>{estaRealizada ? '✓' : '✗'}</span>
                          <span>{estaRealizada ? 'Realizada' : 'Pendiente'}</span>
                        </button>

                        {esReprog && (
                          <div style={{ marginTop: '0.25rem' }}>
                            <span style={{
                              fontSize: '0.65rem',
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              borderRadius: '4px',
                              padding: '0.1rem 0.35rem',
                              fontWeight: 700
                            }}>
                              ⏳ Reprogramada
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Ámbito y Nombre */}
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span style={{
                            display: 'inline-block',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.45rem',
                            borderRadius: '4px',
                            marginBottom: '0.25rem',
                            background: tarea.tipo_asociacion === 'MAQUINA' ? '#e0f2fe' : tarea.tipo_asociacion === 'SECTOR' ? '#fef3c7' : '#f1f5f9',
                            color: tarea.tipo_asociacion === 'MAQUINA' ? '#0369a1' : tarea.tipo_asociacion === 'SECTOR' ? '#92400e' : '#475569'
                          }}>
                            {tarea.tipo_asociacion === 'MAQUINA' ? '⚙️ Máquina' : tarea.tipo_asociacion === 'SECTOR' ? '🏢 Sector' : '🌐 General'}
                          </span>
                          {tarea.id_rpmto001 && (
                            <span style={{
                              display: 'inline-block',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.45rem',
                              borderRadius: '4px',
                              marginBottom: '0.25rem',
                              background: '#ede9fe',
                              color: '#6d28d9',
                              border: '1px solid #ddd6fe'
                            }}>
                              🔗 RPMTO001 #{tarea.id_rpmto001}
                            </span>
                          )}
                        </div>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>
                          {tarea.nombre_equipo_o_sector || 'General'}
                        </div>
                        {tarea.fecha_ejecucion_programada && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem' }}>
                            📅 Plan: {tarea.fecha_ejecucion_programada}
                          </div>
                        )}
                      </td>

                      {/* Descripción de la tarea */}
                      <td style={{ padding: '0.75rem 1rem', color: '#1e293b', fontWeight: 500 }}>
                        {tarea.descripcion}
                      </td>

                      {/* Fecha de realización */}
                      <td style={{ padding: '0.75rem 1rem', color: '#64748b', fontSize: '0.82rem' }}>
                        {estaRealizada ? (
                          editingFechaId === tarea.id_tarea_prog ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <input
                                type="date"
                                value={tempFecha}
                                onChange={e => setTempFecha(e.target.value)}
                                style={{ padding: '0.25rem 0.35rem', borderRadius: '4px', border: '1px solid #0284c7', fontSize: '0.78rem' }}
                              />
                              <button
                                onClick={() => handleSaveFecha(tarea.id_tarea_prog)}
                                title="Guardar fecha"
                                style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '0.25rem 0.45rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                              >
                                ✓
                              </button>
                              <button
                                onClick={() => setEditingFechaId(null)}
                                title="Cancelar"
                                style={{ background: '#e2e8f0', color: '#475569', border: 'none', padding: '0.25rem 0.45rem', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer' }}
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{ fontWeight: 600, color: '#166534' }}>
                                📅 {tarea.fecha_realizada || 'Hoy'}
                              </span>
                              <button
                                onClick={() => {
                                  setEditingFechaId(tarea.id_tarea_prog);
                                  setTempFecha(tarea.fecha_realizada || new Date().toISOString().slice(0, 10));
                                }}
                                title="Editar fecha de realización"
                                style={{
                                  background: '#f0fdf4',
                                  border: '1px solid #bbf7d0',
                                  color: '#166534',
                                  borderRadius: '4px',
                                  padding: '0.15rem 0.35rem',
                                  fontSize: '0.72rem',
                                  cursor: 'pointer',
                                  fontWeight: 600
                                }}
                              >
                                ✏️ Cambiar
                              </button>
                            </div>
                          )
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>

                      {/* Observaciones (con edición en línea) */}
                      <td style={{ padding: '0.75rem 1rem' }}>
                        {editingObsId === tarea.id_tarea_prog ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            <textarea
                              rows="2"
                              value={tempObs}
                              onChange={e => setTempObs(e.target.value)}
                              style={{ width: '100%', padding: '0.4rem', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #0284c7' }}
                            />
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button
                                onClick={() => handleSaveObs(tarea.id_tarea_prog)}
                                style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Guardar
                              </button>
                              <button
                                onClick={() => setEditingObsId(null)}
                                style={{ background: '#e2e8f0', color: '#475569', border: 'none', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer' }}
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => {
                              setEditingObsId(tarea.id_tarea_prog);
                              setTempObs(tarea.observaciones || '');
                            }}
                            title="Haz clic para editar observaciones"
                            style={{
                              cursor: 'pointer',
                              padding: '0.3rem 0.4rem',
                              borderRadius: '4px',
                              border: '1px dashed transparent',
                              minHeight: '26px',
                              fontSize: '0.8rem',
                              color: tarea.observaciones ? '#334155' : '#94a3b8',
                              whiteSpace: 'pre-wrap'
                            }}
                            onMouseOver={e => e.currentTarget.style.borderColor = '#cbd5e1'}
                            onMouseOut={e => e.currentTarget.style.borderColor = 'transparent'}
                          >
                            {tarea.observaciones ? tarea.observaciones : '✏️ Agregar observación...'}
                          </div>
                        )}
                      </td>

                      {/* Acciones */}
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                          {/* Botón Reprogramar (disponible especialmente si no está realizada) */}
                          <button
                            onClick={() => {
                              setTareaParaReprogramar(tarea);
                              setModalReprogOpen(true);
                            }}
                            title="Reprogramar para otro mes"
                            style={{
                              background: '#fff7ed',
                              color: '#c2410c',
                              border: '1px solid #fdba74',
                              borderRadius: '6px',
                              padding: '0.3rem 0.55rem',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer'
                            }}
                          >
                            ⏳ Reprogramar
                          </button>

                          {/* Botón Eliminar */}
                          <button
                            onClick={() => handleDeleteTarea(tarea.id_tarea_prog)}
                            title="Eliminar tarea definitivamente"
                            style={{
                              background: '#fef2f2',
                              color: '#dc2626',
                              border: '1px solid #fecaca',
                              borderRadius: '6px',
                              padding: '0.3rem 0.5rem',
                              fontSize: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL NUEVA TAREA */}
      <ModalNuevaTareaProgramada
        isOpen={modalNuevaOpen}
        onClose={() => setModalNuevaOpen(false)}
        planta={plant}
        mes={mes}
        anio={anio}
        machines={machines}
        onSuccess={fetchData}
      />

      {/* MODAL REPROGRAMAR TAREA */}
      <ModalReprogramarTareaProgramada
        isOpen={modalReprogOpen}
        onClose={() => {
          setModalReprogOpen(false);
          setTareaParaReprogramar(null);
        }}
        tarea={tareaParaReprogramar}
        onSuccess={fetchData}
      />
    </div>
  );
}
