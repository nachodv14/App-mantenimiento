"use client";

import { useState, useEffect } from 'react';
import ModalProgramacion from './ModalProgramacion';
import ModalReprogramacion from './ModalReprogramacion';
import ModalEliminarRecurrente from './ModalEliminarRecurrente';
import ModalCambiarFechaEjecucion from './ModalCambiarFechaEjecucion';
import ModalPostergarAutonomo from './ModalPostergarAutonomo';
import { getRegistroMantenimiento } from '@/lib/mantenimientoCatalogo';

export default function AutonomosTab({ plant, machines = [] }) {
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [anio, setAnio] = useState(now.getFullYear());
  const [frecuencia, setFrecuencia] = useState('TODAS');
  const [sector, setSector] = useState('PLANTA'); // Para SL1 y SL2: 'PLANTA' | 'COMERCIO' | 'TODOS'
  const [data, setData] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(false);

  // Modales
  const [modalProgOpen, setModalProgOpen] = useState(false);
  const [modalReprogOpen, setModalReprogOpen] = useState(false);
  const [modalEliminarOpen, setModalEliminarOpen] = useState(false);
  const [modalFechaOpen, setModalFechaOpen] = useState(false);
  const [modalPostergarOpen, setModalPostergarOpen] = useState(false);
  const [selectedSemana, setSelectedSemana] = useState(null);
  const [selectedEquipo, setSelectedEquipo] = useState(null);
  const [equipoParaEliminar, setEquipoParaEliminar] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const p = plant || 'Todas';
      const sectorQuery = (p === 'SL1' || p === 'SL2') ? `&sector=${sector}` : '';
      const [resData, resKpi] = await Promise.all([
        fetch(`/api/mantenimiento/autonomos?planta=${p}&mes=${mes}&anio=${anio}&frecuencia=${frecuencia}${sectorQuery}`, { cache: 'no-store' }),
        fetch(`/api/mantenimiento/kpi-cumplimiento?tipo=AUTONOMO&planta=${p}&mes=${mes}&anio=${anio}${sectorQuery}`, { cache: 'no-store' })
      ]);

      const jsonD = await resData.json();
      const jsonK = await resKpi.json();

      if (jsonD.data) setData(jsonD.data);
      if (jsonK.kpis) setKpis(jsonK.kpis);
    } catch (e) {
      console.error('Error cargando datos de Autónomos:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [plant, mes, anio, frecuencia, sector]);

  // Toggle rápido de cumplimiento 1 / 0
  const handleToggleCumplimiento = async (sem, eq) => {
    const nuevoEstado = sem.estado_cumplimiento === 1 ? 0 : 1;
    if (sem.estado_cumplimiento === 1) {
      const confirmacion = window.confirm(
        `¿Estás seguro de que deseas desmarcar como realizado el mantenimiento autónomo de "${eq.nombre_equipo}" para la Semana ${sem.semana_numero}?`
      );
      if (!confirmacion) return;
    }
    try {
      const res = await fetch('/api/mantenimiento/ejecucion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_ejecucion: sem.id_ejecucion,
          id_detalle: sem.id_detalle,
          estado_cumplimiento: nuevoEstado,
          usuario_registro: 'Supervisor'
        })
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error('Error toggle cumplimiento:', err);
    }
  };

  const handleToggleProgramarSemana = async (sem, estado) => {
    if (!sem?.id_detalle) return;
    try {
      const res = await fetch('/api/mantenimiento/programacion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_detalle: sem.id_detalle,
          estado_programado: estado
        })
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error('Error actualizando semana:', err);
    }
  };

  const handleOpenCambiarFecha = (sem, eq) => {
    setSelectedSemana(sem);
    setSelectedEquipo(eq);
    setModalFechaOpen(true);
  };

  const handleOpenReprog = (sem, eq) => {
    setSelectedSemana(sem);
    setSelectedEquipo(eq);
    setModalReprogOpen(true);
  };

  const handleOpenPostergar = (sem, eq) => {
    setSelectedSemana(sem);
    setSelectedEquipo(eq);
    setModalPostergarOpen(true);
  };

  const handleClickDelete = (eq) => {
    if (eq.id_regla_recurrente) {
      setEquipoParaEliminar(eq);
      setModalEliminarOpen(true);
    } else {
      if (window.confirm('¿Está seguro de eliminar la programación mensual de este equipo?')) {
        ejecutarEliminacion(eq.id_programacion, 'mes');
      }
    }
  };

  const ejecutarEliminacion = async (idProg, scope = 'mes') => {
    try {
      const res = await fetch(`/api/mantenimiento/programacion?id=${idProg}&scope=${scope}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  // Regla de umbral para Autónomos: >= 90% Verde, < 90% Rojo
  const pctGlobal = kpis ? kpis.porcentaje_cumplimiento : 0;
  const esExitosoGlobal = pctGlobal >= 90;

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
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', display: 'block' }}>FRECUENCIA</label>
            <select
              value={frecuencia}
              onChange={e => setFrecuencia(e.target.value)}
              style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="TODAS">Todas</option>
              <option value="DIARIO">DIARIO</option>
              <option value="SEMANAL">SEMANAL</option>
              <option value="QUINCENAL">QUINCENAL</option>
              <option value="MENSUAL">MENSUAL</option>
            </select>
          </div>

          {(plant === 'SL1' || plant === 'SL2') && (
            <div>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0284c7', display: 'block' }}>SECTOR / UNIDAD</label>
              <select
                value={sector}
                onChange={e => setSector(e.target.value)}
                style={{ padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1.5px solid #0284c7', background: '#f0f9ff', fontWeight: 600, color: '#0369a1' }}
              >
                <option value="PLANTA">🏭 Planta Industrial</option>
                <option value="COMERCIO">🏬 Unidad Comercial</option>
                <option value="TODOS">🌐 Todos los Sectores</option>
              </select>
            </div>
          )}
        </div>

        <div>
          <button
            onClick={() => setModalProgOpen(true)}
            style={{
              background: '#0284c7',
              color: '#fff',
              border: 'none',
              padding: '0.6rem 1.25rem',
              borderRadius: '8px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)'
            }}
          >
            ➕ Nueva Programación Mensual
          </button>
        </div>
      </div>

      {/* Tarjetas KPI Superiores */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderLeft: '4px solid #3b82f6' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Total Equipos Programados</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginTop: '0.25rem' }}>
            {kpis ? kpis.total_equipos : 0}
          </div>
        </div>

        <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderLeft: '4px solid #10b981' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Cumplidas / Programadas</span>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginTop: '0.25rem' }}>
            {kpis ? `${kpis.total_cumplidas} / ${kpis.total_programadas}` : '0 / 0'}
          </div>
        </div>

        <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>% Autónomos Postergados</span>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '0.15rem 0.45rem',
              borderRadius: '9999px',
              background: (kpis?.porcentaje_postergado || 0) === 0 ? '#10b981' : '#f59e0b',
              color: '#fff'
            }}>
              {kpis ? kpis.porcentaje_postergado : 0}%
            </span>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginTop: '0.25rem' }}>
            {kpis ? kpis.total_postergadas : 0}
          </div>
          {kpis && kpis.total_postergadas > 0 && (
            <div style={{ marginTop: '0.6rem', borderTop: '1px solid #fde68a', paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {kpis.desglose_postergados.map(d => d.cantidad > 0 && (
                <div key={d.motivo} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: '#78350f', fontWeight: 500 }}>{d.motivo}</span>
                  <span style={{ fontWeight: 700, color: '#92400e', background: '#fef3c7', padding: '0.05rem 0.35rem', borderRadius: '4px' }}>{d.cantidad}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{
          background: esExitosoGlobal ? '#ecfdf5' : '#fef2f2',
          padding: '1.25rem',
          borderRadius: '10px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
          borderLeft: `4px solid ${esExitosoGlobal ? '#10b981' : '#ef4444'}`
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: esExitosoGlobal ? '#065f46' : '#991b1b', fontWeight: 700 }}>
              % Cumplimiento Global (Meta: ≥90%)
            </span>
            <span style={{
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '0.2rem 0.5rem',
              borderRadius: '9999px',
              background: esExitosoGlobal ? '#10b981' : '#ef4444',
              color: '#fff'
            }}>
              {esExitosoGlobal ? 'CUMPLE' : 'NO CUMPLE'}
            </span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 900, color: esExitosoGlobal ? '#047857' : '#b91c1c', marginTop: '0.25rem' }}>
            {pctGlobal}%
          </div>
        </div>
      </div>

      {/* Tabla Interactiva Estilo Excel */}
      <div style={{ background: '#fff', borderRadius: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto', maxHeight: '72vh', overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left', fontSize: '0.88rem' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
              <tr style={{ background: '#f8fafc', color: '#475569' }}>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Código</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Máquina - Equipo</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Frecuencia</th>
                <th style={{ padding: '0.85rem 0.75rem', fontWeight: 700, textAlign: 'center', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Nro. Registro</th>
                {[1, 2, 3, 4, 5].map(n => (
                  <th key={`th_sem_${n}`} style={{ padding: '0.85rem 0.5rem', fontWeight: 700, textAlign: 'center', minWidth: '95px', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                    Semana {n}
                  </th>
                ))}
                <th style={{ padding: '0.85rem 1rem', fontWeight: 700, textAlign: 'center', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>% Cumpl.</th>
                <th style={{ padding: '0.85rem 0.75rem', fontWeight: 700, textAlign: 'center', position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                    Cargando matriz de Mantenimiento Autónomo...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
                    No hay equipos programados para {mesesNombres[mes - 1]} {anio}.
                    <br />
                    <button
                      onClick={() => setModalProgOpen(true)}
                      style={{ marginTop: '0.75rem', background: '#0284c7', color: '#fff', border: 'none', padding: '0.45rem 1rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Crear primera programación
                    </button>
                  </td>
                </tr>
              ) : (
                data.map((eq, eqIdx) => {
                  const pctEquipo = eq.porcentaje_cumplimiento;
                  const cumpleMeta = pctEquipo >= 90;
                  const nroRegistro = eq.nro_registro_db || getRegistroMantenimiento(eq.nombre_equipo || eq.codigo_equipo, 'AUTONOMO', eq.frecuencia);

                  return (
                    <tr key={`autonomo_row_${eq.id_programacion || eq.codigo_equipo}_${eq.frecuencia}_${eqIdx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#334155' }}>{eq.codigo_equipo}</td>
                      <td style={{ padding: '0.75rem 1rem', fontWeight: 600, color: '#0f172a' }}>{eq.nombre_equipo}</td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span style={{ fontSize: '0.75rem', background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '4px', color: '#475569', fontWeight: 600 }}>
                          {eq.frecuencia}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 0.75rem', textAlign: 'center' }}>
                        {nroRegistro ? (
                          <span style={{ fontSize: '0.76rem', background: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd', padding: '0.2rem 0.55rem', borderRadius: '6px', fontWeight: 700, fontFamily: 'monospace' }}>
                            {nroRegistro}
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>—</span>
                        )}
                      </td>

                      {/* 1. Mantenimiento Autónomo Mensual, Periódico o por Horas (Abarca todo el mes) */}
                      {(['MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL'].includes(eq.frecuencia) || (eq.frecuencia && eq.frecuencia.toUpperCase().includes('HS'))) ? (() => {
                        const semActiva = eq.semanas.find(s => s.estado_programado) || eq.semanas[0];
                        const estaCumplida = semActiva?.estado_cumplimiento === 1;
                        const esReprog = semActiva?.es_reprogramado === 1;

                        return (
                          <td colSpan={5} style={{ textAlign: 'center', padding: '0.6rem 1rem', background: estaCumplida ? '#f0fdf4' : '#fafafa' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', width: '100%' }}>
                              <button
                                onClick={() => handleToggleCumplimiento(semActiva, eq)}
                                title={estaCumplida ? `Cumplido el ${semActiva.fecha_ejecucion_real || 'hoy'} (Clic para desmarcar)` : 'Pendiente (Clic para marcar cumplido)'}
                                style={{
                                  flex: 1,
                                  maxWidth: '320px',
                                  padding: '0.45rem 1rem',
                                  borderRadius: '6px',
                                  border: 'none',
                                  cursor: 'pointer',
                                  fontWeight: 800,
                                  fontSize: '0.85rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '0.4rem',
                                  background: estaCumplida ? '#10b981' : '#fecaca',
                                  color: estaCumplida ? '#ffffff' : '#b91c1c',
                                  boxShadow: estaCumplida ? '0 1px 3px rgba(16, 185, 129, 0.4)' : 'none'
                                }}
                              >
                                <span>{estaCumplida ? '✓' : '✗'}</span>
                                <span>{estaCumplida ? 'Realizado' : 'Pendiente'}</span>
                                {estaCumplida && semActiva.fecha_ejecucion_real && (
                                  <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                                    ({semActiva.fecha_ejecucion_real.slice(5).replace('-', '/')})
                                  </span>
                                )}
                              </button>

                              {estaCumplida && (
                                <button
                                  onClick={() => handleOpenCambiarFecha(semActiva, eq)}
                                  title="Modificar fecha real de ejecución"
                                  style={{
                                    background: '#f0fdf4',
                                    border: '1px solid #86efac',
                                    color: '#166534',
                                    borderRadius: '6px',
                                    padding: '0.35rem 0.55rem',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}
                                >
                                  📅 Cambiar fecha
                                </button>
                              )}

                              {!estaCumplida && !semActiva?.es_postergado && (
                                <button
                                  onClick={() => handleOpenPostergar(semActiva, eq)}
                                  title="Marcar como postergado"
                                  style={{
                                    background: '#fffbeb',
                                    border: '1px solid #fde68a',
                                    color: '#92400e',
                                    borderRadius: '6px',
                                    padding: '0.35rem 0.55rem',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.25rem'
                                  }}
                                >
                                  ⏳ Postergar
                                </button>
                              )}

                              {semActiva?.es_postergado === 1 && (
                                <span
                                  title={`Postergado: ${semActiva.motivo_postergacion}`}
                                  style={{
                                    fontSize: '0.7rem',
                                    background: '#fef3c7',
                                    color: '#b45309',
                                    border: '1px solid #fde68a',
                                    borderRadius: '4px',
                                    padding: '0.2rem 0.45rem',
                                    fontWeight: 700
                                  }}
                                >
                                  ⏳ Postergado
                                </span>
                              )}

                              {esReprog && (
                                <span
                                  title={`Reprogramado: ${semActiva.observaciones}`}
                                  style={{
                                    fontSize: '0.7rem',
                                    background: '#fef3c7',
                                    color: '#b45309',
                                    border: '1px solid #fde68a',
                                    borderRadius: '4px',
                                    padding: '0.2rem 0.45rem',
                                    fontWeight: 700
                                  }}
                                >
                                  ⏳ Reprog
                                </span>
                              )}

                              <button
                                onClick={() => handleOpenReprog(semActiva, eq)}
                                title="Derivar anomalía a RPMTO001"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  fontSize: '0.9rem',
                                  color: '#64748b',
                                  cursor: 'pointer',
                                  padding: '0.2rem'
                                }}
                              >
                                ⚙️
                              </button>
                            </div>
                          </td>
                        );
                      })() : eq.frecuencia === 'QUINCENAL' ? (() => {
                        // 2. Mantenimiento Autónomo Quincenal (Q1 = sem 1, Q2 = sem 3)
                        const semQ1 = eq.semanas.find(s => s.semana_numero === 1) || eq.semanas[0];
                        const semQ2 = eq.semanas.find(s => s.semana_numero === 3) || eq.semanas[2] || eq.semanas[1];

                        const renderQuincenaCell = (sem, label, colSpan, cellKey) => {
                          const estaCumplida = sem?.estado_cumplimiento === 1;
                          const esReprog = sem?.es_reprogramado === 1;

                          return (
                            <td key={cellKey} colSpan={colSpan} style={{ textAlign: 'center', padding: '0.5rem', background: estaCumplida ? '#f0fdf4' : '#fafafa', borderRight: colSpan === 2 ? '2px dashed #e2e8f0' : 'none' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
                                <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700 }}>
                                  {label}
                                </span>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                                  <button
                                    onClick={() => handleToggleCumplimiento(sem, eq)}
                                    title={estaCumplida ? `${label} cumplida el ${sem?.fecha_ejecucion_real || 'hoy'} (Clic para desmarcar)` : `${label} pendiente (Clic para marcar cumplida)`}
                                    style={{
                                      padding: '0.3rem 0.65rem',
                                      borderRadius: '6px',
                                      border: 'none',
                                      cursor: 'pointer',
                                      fontWeight: 800,
                                      fontSize: '0.8rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      background: estaCumplida ? '#10b981' : '#fecaca',
                                      color: estaCumplida ? '#ffffff' : '#b91c1c',
                                      boxShadow: estaCumplida ? '0 1px 3px rgba(16, 185, 129, 0.4)' : 'none'
                                    }}
                                  >
                                    <span>{estaCumplida ? '✓' : '✗'}</span>
                                    <span>{estaCumplida ? 'Realizada' : 'Pendiente'}</span>
                                    {estaCumplida && sem?.fecha_ejecucion_real && (
                                      <span style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                                        ({sem.fecha_ejecucion_real.slice(5).replace('-', '/')})
                                      </span>
                                    )}
                                  </button>

                                  {estaCumplida && (
                                    <button
                                      onClick={() => handleOpenCambiarFecha(sem, eq)}
                                      title="Modificar fecha real de ejecución"
                                      style={{
                                        background: '#f0fdf4',
                                        border: '1px solid #86efac',
                                        color: '#166534',
                                        borderRadius: '6px',
                                        padding: '0.2rem 0.35rem',
                                        fontSize: '0.75rem',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      📅
                                    </button>
                                  )}

                                  {!estaCumplida && !sem?.es_postergado && (
                                    <button
                                      onClick={() => handleOpenPostergar(sem, eq)}
                                      title="Marcar como postergado"
                                      style={{
                                        background: '#fffbeb',
                                        border: '1px solid #fde68a',
                                        color: '#92400e',
                                        borderRadius: '6px',
                                        padding: '0.15rem 0.35rem',
                                        fontSize: '0.7rem',
                                        cursor: 'pointer',
                                        fontWeight: 700
                                      }}
                                    >
                                      ⏳
                                    </button>
                                  )}

                                  {sem?.es_postergado === 1 && (
                                    <span
                                      title={`Postergado: ${sem.motivo_postergacion}`}
                                      style={{
                                        fontSize: '0.65rem',
                                        background: '#fef3c7',
                                        color: '#b45309',
                                        border: '1px solid #fde68a',
                                        borderRadius: '4px',
                                        padding: '0.1rem 0.3rem',
                                        fontWeight: 700
                                      }}
                                    >
                                      ⏳ Post.
                                    </span>
                                  )}

                                  {esReprog && (
                                    <span
                                      title={`Reprogramado: ${sem?.observaciones}`}
                                      style={{
                                        fontSize: '0.65rem',
                                        background: '#fef3c7',
                                        color: '#b45309',
                                        border: '1px solid #fde68a',
                                        borderRadius: '4px',
                                        padding: '0.1rem 0.3rem',
                                        fontWeight: 700
                                      }}
                                    >
                                      ⏳
                                    </span>
                                  )}

                                  <button
                                    onClick={() => handleOpenReprog(sem, eq)}
                                    title="Derivar anomalía a RPMTO001"
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      fontSize: '0.8rem',
                                      color: '#64748b',
                                      cursor: 'pointer',
                                      padding: '0.15rem'
                                    }}
                                  >
                                    ⚙️
                                  </button>
                                </div>
                              </div>
                            </td>
                          );
                        };

                        return (
                          <>
                            {renderQuincenaCell(semQ1, '1ª Quincena (1 al 15)', 2, `q1_${eq.id_programacion || 'sem1'}`)}
                            {renderQuincenaCell(semQ2, '2ª Quincena (16 al fin)', 3, `q2_${eq.id_programacion || 'sem2'}`)}
                          </>
                        );
                      })() : (
                        /* 3. Semanas 1 a 5 para frecuencias Semanales o Diarias */
                        [1, 2, 3, 4, 5].map((semNum) => {
                          const sem = eq.semanas.find(s => s.semana_numero === semNum);
                          if (!sem || !sem.estado_programado) {
                            return (
                              <td key={`sem_empty_${eq.id_programacion}_${semNum}`} style={{ textAlign: 'center', color: '#cbd5e1', background: '#fafafa', padding: '0.4rem 0.2rem' }}>
                                {sem?.id_detalle ? (
                                  <button
                                    onClick={() => handleToggleProgramarSemana(sem, 1)}
                                    title={`Habilitar programación para Semana ${semNum}`}
                                    style={{
                                      background: '#f1f5f9',
                                      border: '1px dashed #cbd5e1',
                                      borderRadius: '4px',
                                      padding: '0.2rem 0.4rem',
                                      fontSize: '0.72rem',
                                      color: '#64748b',
                                      cursor: 'pointer',
                                      fontWeight: 600,
                                      transition: 'all 0.15s'
                                    }}
                                    onMouseOver={(e) => {
                                      e.currentTarget.style.borderColor = '#0284c7';
                                      e.currentTarget.style.color = '#0284c7';
                                    }}
                                    onMouseOut={(e) => {
                                      e.currentTarget.style.borderColor = '#cbd5e1';
                                      e.currentTarget.style.color = '#64748b';
                                    }}
                                  >
                                    + Sem {semNum}
                                  </button>
                                ) : (
                                  '—'
                                )}
                              </td>
                            );
                          }

                          const estaCumplida = sem.estado_cumplimiento === 1;
                          const esReprog = sem.es_reprogramado === 1;

                          return (
                            <td key={`sem_cell_${eq.id_programacion}_${semNum}`} style={{ textAlign: 'center', padding: '0.5rem 0.25rem', position: 'relative' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}>
                                {/* Botón Binario 1 / 0 */}
                                <button
                                  onClick={() => handleToggleCumplimiento(sem, eq)}
                                  title={estaCumplida ? `Cumplido el ${sem.fecha_ejecucion_real || 'hoy'} (Clic para marcar pendiente)` : 'Pendiente (Clic para marcar cumplido)'}
                                  style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '6px',
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontWeight: 800,
                                    fontSize: '0.9rem',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    background: estaCumplida ? '#10b981' : '#fecaca',
                                    color: estaCumplida ? '#ffffff' : '#b91c1c',
                                    boxShadow: estaCumplida ? '0 1px 3px rgba(16, 185, 129, 0.4)' : 'none'
                                  }}
                                >
                                  {estaCumplida ? '✓' : '✗'}
                                </button>

                                {/* Badge Postergado */}
                                {sem.es_postergado === 1 && (
                                  <span
                                    title={`Postergado: ${sem.motivo_postergacion}`}
                                    style={{
                                      fontSize: '0.62rem',
                                      background: '#fef3c7',
                                      color: '#b45309',
                                      border: '1px solid #fde68a',
                                      borderRadius: '4px',
                                      padding: '0.1rem 0.35rem',
                                      fontWeight: 700,
                                      cursor: 'help'
                                    }}
                                  >
                                    ⏳ Post.
                                  </span>
                                )}

                                {/* Badges de Reprogramado */}
                                {esReprog && (
                                  <span
                                    title={`Reprogramado: ${sem.observaciones}`}
                                    style={{
                                      fontSize: '0.65rem',
                                      background: '#fef3c7',
                                      color: '#b45309',
                                      border: '1px solid #fde68a',
                                      borderRadius: '4px',
                                      padding: '0.1rem 0.35rem',
                                      fontWeight: 700,
                                      cursor: 'help'
                                    }}
                                  >
                                    ⏳ Reprog
                                  </span>
                                )}

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                  {/* Botón para editar fecha si está cumplida */}
                                  {estaCumplida && (
                                    <button
                                      onClick={() => handleOpenCambiarFecha(sem, eq)}
                                      title="Modificar fecha real de ejecución"
                                      style={{
                                        background: 'none',
                                        border: 'none',
                                        fontSize: '0.75rem',
                                        cursor: 'pointer',
                                        padding: '0.1rem'
                                      }}
                                    >
                                      📅
                                    </button>
                                  )}

                                  {/* Botón para postergar (solo si está pendiente y no postergado) */}
                                  {!estaCumplida && sem.es_postergado !== 1 && (
                                    <button
                                      onClick={() => handleOpenPostergar(sem, eq)}
                                      title="Marcar como postergado"
                                      style={{
                                        background: '#fffbeb',
                                        border: '1px solid #fde68a',
                                        color: '#92400e',
                                        borderRadius: '4px',
                                        padding: '0.1rem 0.3rem',
                                        fontSize: '0.7rem',
                                        cursor: 'pointer',
                                        fontWeight: 700
                                      }}
                                    >
                                      ⏳
                                    </button>
                                  )}

                                  {/* Botón para desprogramar / quitar semana */}
                                  <button
                                    onClick={() => {
                                      if (window.confirm(`¿Deseas desprogramar / quitar la Semana ${semNum} de este mantenimiento autónomo?`)) {
                                        handleToggleProgramarSemana(sem, 0);
                                      }
                                    }}
                                    title={`Quitar programación de Semana ${semNum}`}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      fontSize: '0.72rem',
                                      color: '#94a3b8',
                                      cursor: 'pointer',
                                      padding: '0.1rem'
                                    }}
                                    onMouseOver={(e) => e.currentTarget.style.color = '#ef4444'}
                                    onMouseOut={(e) => e.currentTarget.style.color = '#94a3b8'}
                                  >
                                    ✕
                                  </button>

                                  {/* Botón de derivar anomalía a RPMTO001 */}
                                  <button
                                    onClick={() => handleOpenReprog(sem, eq)}
                                    title="Derivar anomalía a RPMTO001"
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      fontSize: '0.75rem',
                                      color: '#64748b',
                                      cursor: 'pointer',
                                      padding: '0.1rem 0.2rem'
                                    }}
                                  >
                                    ⚙️
                                  </button>
                                </div>
                              </div>
                            </td>
                          );
                        })
                      )}

                      {/* % Cumplimiento del Equipo */}
                      <td style={{ textAlign: 'center', padding: '0.75rem 1rem' }}>
                        <span style={{
                          fontWeight: 800,
                          fontSize: '0.95rem',
                          color: cumpleMeta ? '#047857' : '#b91c1c',
                          background: cumpleMeta ? '#ecfdf5' : '#fef2f2',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '6px'
                        }}>
                          {pctEquipo}%
                        </span>
                      </td>

                      {/* Acciones */}
                      <td style={{ textAlign: 'center', padding: '0.75rem' }}>
                        <button
                          onClick={() => handleClickDelete(eq)}
                          title="Eliminar programación"
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#94a3b8',
                            fontSize: '1rem',
                            padding: '0.25rem'
                          }}
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modales */}
      <ModalProgramacion
        isOpen={modalProgOpen}
        onClose={() => setModalProgOpen(false)}
        tipoMantenimiento="AUTONOMO"
        planta={plant}
        mes={mes}
        anio={anio}
        machines={machines}
        onSuccess={fetchData}
      />

      <ModalReprogramacion
        isOpen={modalReprogOpen}
        onClose={() => setModalReprogOpen(false)}
        semanaData={selectedSemana}
        equipoData={selectedEquipo}
        planta={plant}
        tipo="AUTONOMO"
        allowReprogram={false}
        onSuccess={fetchData}
      />

      <ModalEliminarRecurrente
        isOpen={modalEliminarOpen}
        onClose={() => {
          setModalEliminarOpen(false);
          setEquipoParaEliminar(null);
        }}
        equipoData={equipoParaEliminar}
        mes={mes}
        anio={anio}
        onConfirm={ejecutarEliminacion}
      />

      <ModalCambiarFechaEjecucion
        isOpen={modalFechaOpen}
        onClose={() => setModalFechaOpen(false)}
        semanaData={selectedSemana}
        equipoData={selectedEquipo}
        onSuccess={fetchData}
      />

      <ModalPostergarAutonomo
        isOpen={modalPostergarOpen}
        onClose={() => setModalPostergarOpen(false)}
        semanaData={selectedSemana}
        equipoData={selectedEquipo}
        onSuccess={fetchData}
      />
    </div>
  );
}
