"use client";

import { useState, useEffect } from 'react';

export default function HorometrosTab({ user, plantMachines = [] }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ equipos: [], ultimas_lecturas_globales: [] });
  const [searchTerm, setSearchTerm] = useState('');

  // Helper para clasificar el tipo de equipo y sus opciones de service
  const getServiceOptionsForEquipo = (eq) => {
    if (!eq) return [];
    const code = (eq.code || '').toUpperCase();
    const name = (eq.name || '').toUpperCase();

    // 1. Grupos electrógenos (T01, T02, T03...)
    if (code.startsWith('T') || name.includes('ELECTROGENO') || name.includes('GENERADOR')) {
      return [
        { value: 'MTO 200HS', label: 'MTO 200HS (Preventivo Grupos Electrógenos)' },
        { value: 'MTO 400HS', label: 'MTO 400HS (Preventivo Grupos Electrógenos)' },
        { value: 'MTO Anual', label: 'Preventivo Anual' },
        { value: 'Semanal', label: 'Preventivo Semanal' }
      ];
    }

    // 2. Compresores (P01, P03, P04, P08, P09, P11, P13...)
    if (code.startsWith('P') || name.includes('COMPRESOR')) {
      if (code === 'P08' || code === 'P09' || code === 'P04') {
        return [
          { value: 'MTO 2000HS', label: 'MTO 2000HS (Sullair)' },
          { value: 'MTO 8000HS', label: 'MTO 8000HS (Sullair)' },
          { value: 'Semanal', label: 'Preventivo Semanal' }
        ];
      }
      return [
        { value: 'MTO 1000HS', label: 'MTO 1000HS' },
        { value: 'MTO 2000HS', label: 'MTO 2000HS' },
        { value: 'MTO 3000HS', label: 'MTO 3000HS' },
        { value: 'MTO 8000HS', label: 'MTO 8000HS' },
        { value: 'Semanal', label: 'Preventivo Semanal' }
      ];
    }

    // 3. Secadores de aire (SEC01, SEC02, SEC03...)
    if (code.startsWith('SEC') || name.includes('SECADOR')) {
      return [
        { value: 'MTO Mensual', label: 'Preventivo Mensual' },
        { value: 'MTO Semestral', label: 'Preventivo Semestral' },
        { value: 'MTO Anual', label: 'Preventivo Anual' },
        { value: 'Semanal', label: 'Preventivo Semanal' }
      ];
    }

    // 4. Autoelevadores (S02, S03, S04, S09, S14, SA02, SA04...)
    if (code.startsWith('S') || code.startsWith('AU') || name.includes('AUTOELEVADOR')) {
      return [
        { value: 'MTO 250HS', label: 'MTO 250HS (Autoelevadores)' },
        { value: 'MTO 1000HS', label: 'MTO 1000HS (Autoelevadores)' },
        { value: 'Semanal', label: 'Preventivo Semanal' }
      ];
    }

    // Opciones generales / estándar
    return [
      { value: 'MTO Preventivo', label: 'Mantenimiento Preventivo Periódico' },
      { value: 'Semanal', label: 'Preventivo Semanal' }
    ];
  };
  
  // Modales
  const [modalHistorialOpen, setModalHistorialOpen] = useState(false);
  const [selectedEquipo, setSelectedEquipo] = useState(null);

  const [modalCargaManualOpen, setModalCargaManualOpen] = useState(false);
  const [equipoParaCargar, setEquipoParaCargar] = useState(null);

  const [modalEditarOpen, setModalEditarOpen] = useState(false);
  const [lecturaParaEditar, setLecturaParaEditar] = useState(null);

  const [modalAgregarOpen, setModalAgregarOpen] = useState(false);
  const [equipoAAgregar, setEquipoAAgregar] = useState('');

  const handleAgregarEquipo = async (e) => {
    e.preventDefault();
    if (!equipoAAgregar) return;
    setGuardando(true);
    try {
      const res = await fetch('/api/mantenimiento/horometros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_equipo', machine_id: equipoAAgregar })
      });
      const json = await res.json();
      if (json.success) {
        setModalAgregarOpen(false);
        setEquipoAAgregar('');
        await fetchHorometros();
      } else {
        alert('Error: ' + (json.error || 'No se pudo agregar'));
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleQuitarEquipo = async (eq) => {
    if (!confirm(`¿Quitar "${eq.name}" de la solapa de Horómetros?`)) return;
    try {
      const res = await fetch('/api/mantenimiento/horometros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_equipo', machine_id: eq.id })
      });
      const json = await res.json();
      if (json.success) {
        await fetchHorometros();
      } else {
        alert('Error: ' + (json.error || 'No se pudo quitar'));
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    }
  };

  // Formulario de Carga Manual / Histórica
  const [manualForm, setManualForm] = useState({
    fecha_lectura: new Date().toISOString().slice(0, 10),
    horometro_valor: '',
    temperatura_ambiente: '',
    hs_unidad_hse: '',
    hs_filtro_hfi: '',
    observaciones: '',
    tipo_mantenimiento_realizado: '',
    es_service_reset: false
  });

  const [guardando, setGuardando] = useState(false);

  const currentPlant = user?.plant || 'Todas';

  const fetchHorometros = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/mantenimiento/horometros?planta=${currentPlant}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Error en respuesta del servidor');
      const json = await res.json();
      if (json.success) {
        setData(json);
        // Si el modal de historial estaba abierto, refrescar el equipo seleccionado
        if (selectedEquipo) {
          const updatedEq = json.equipos.find(e => e.id === selectedEquipo.id);
          if (updatedEq) setSelectedEquipo(updatedEq);
        }
      }
    } catch (e) {
      console.error('Error cargando horómetros:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHorometros();
  }, [currentPlant]);

  const filteredEquipos = (data.equipos || []).filter(eq => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      (eq.code && eq.code.toLowerCase().includes(term)) ||
      (eq.name && eq.name.toLowerCase().includes(term)) ||
      (eq.sector && eq.sector.toLowerCase().includes(term))
    );
  });

  const handleOpenHistorial = (eq) => {
    setSelectedEquipo(eq);
    setModalHistorialOpen(true);
  };

  const handleOpenCargaManual = (eq) => {
    setEquipoParaCargar(eq);
    setManualForm({
      fecha_lectura: new Date().toISOString().slice(0, 10),
      horometro_valor: '',
      temperatura_ambiente: '',
      hs_unidad_hse: '',
      hs_filtro_hfi: '',
      observaciones: '',
      tipo_mantenimiento_realizado: '',
      es_service_reset: false
    });
    setModalCargaManualOpen(true);
  };

  const handleGuardarCargaManual = async (e) => {
    e.preventDefault();
    if (!equipoParaCargar || !manualForm.horometro_valor || !manualForm.fecha_lectura) {
      alert('Por favor complete la fecha y el valor del horómetro.');
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/mantenimiento/horometros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machine_id: equipoParaCargar.id,
          fecha_lectura: manualForm.fecha_lectura,
          horometro_valor: manualForm.horometro_valor,
          temperatura_ambiente: manualForm.temperatura_ambiente,
          hs_unidad_hse: manualForm.hs_unidad_hse,
          hs_filtro_hfi: manualForm.hs_filtro_hfi,
          usuario_registro: user?.full_name || 'Supervisor',
          observaciones: manualForm.observaciones,
          tipo_mantenimiento_realizado: manualForm.tipo_mantenimiento_realizado,
          es_service_reset: manualForm.es_service_reset && manualForm.tipo_mantenimiento_realizado !== 'Semanal'
        })
      });

      const resJson = await res.json();
      if (res.ok) {
        alert('Lectura registrada correctamente.');
        setModalCargaManualOpen(false);
        fetchHorometros();
      } else {
        alert(resJson.error || 'Error al guardar lectura.');
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión al guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const handleOpenEditarLectura = (lectura) => {
    setLecturaParaEditar({
      ...lectura,
      horometro_valor: lectura.horometro,
      fecha_lectura: String(lectura.fecha).slice(0, 10),
      observaciones: lectura.observaciones || '',
      tipo_mantenimiento_realizado: lectura.tipo_mantenimiento_realizado || '',
      es_service_reset: !!lectura.es_service_reset
    });
    setModalEditarOpen(true);
  };

  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!lecturaParaEditar || lecturaParaEditar.horometro_valor === undefined) return;

    setGuardando(true);
    try {
      const res = await fetch('/api/mantenimiento/horometros', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_lectura: lecturaParaEditar.id_lectura,
          fuente: lecturaParaEditar.fuente,
          horometro_valor: lecturaParaEditar.horometro_valor,
          fecha_lectura: lecturaParaEditar.fecha_lectura,
          hs_unidad_hse: lecturaParaEditar.hs_unidad_hse,
          hs_filtro_hfi: lecturaParaEditar.hs_filtro_hfi,
          observaciones: lecturaParaEditar.observaciones,
          tipo_mantenimiento_realizado: lecturaParaEditar.tipo_mantenimiento_realizado,
          es_service_reset: lecturaParaEditar.es_service_reset && lecturaParaEditar.tipo_mantenimiento_realizado !== 'Semanal'
        })
      });

      const resJson = await res.json();
      if (res.ok) {
        alert('Lectura corregida exitosamente.');
        setModalEditarOpen(false);
        fetchHorometros();
      } else {
        alert(resJson.error || 'Error al actualizar lectura.');
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión al actualizar.');
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarLectura = async (lectura) => {
    if (!window.confirm(`¿Estás seguro de eliminar el registro de ${lectura.horometro} hs del ${String(lectura.fecha).slice(0, 10)}?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/mantenimiento/horometros?id=${lectura.id_lectura}&fuente=${lectura.fuente}`, {
        method: 'DELETE'
      });
      const resJson = await res.json();
      if (res.ok) {
        alert('Lectura eliminada.');
        fetchHorometros();
      } else {
        alert(resJson.error || 'Error al eliminar');
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión.');
    }
  };

  return (
    <div style={{ padding: '0.5rem', maxWidth: '1400px', margin: '0 auto' }}>
      
      {/* Encabezado y Métricas Rápidas */}
      <div style={{
        background: '#ffffff',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        marginBottom: '1.5rem',
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        border: '1px solid #e2e8f0',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem'
      }}>
        <div>
          <h2 style={{ margin: 0, color: '#0f172a', fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>⏱️</span> Control y Seguimiento de Horómetros
          </h2>
          <p style={{ margin: '0.25rem 0 0 0', color: '#64748b', fontSize: '0.88rem' }}>
            Planta: <strong style={{ color: '#0284c7' }}>{currentPlant}</strong> — Registro de horas de marcha, cuenta regresiva al próximo service e historial.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => { setEquipoAAgregar(''); setModalAgregarOpen(true); }}
            style={{
              background: '#0284c7',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.6rem 1rem',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            + Agregar Equipo
          </button>
          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '0.5rem 1rem',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Equipos Monitoreados</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>{data.total_equipos || 0}</div>
          </div>

          <div style={{
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '8px',
            padding: '0.5rem 1rem',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 600 }}>Con Lecturas Activas</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803d' }}>
              {(data.equipos || []).filter(e => e.ultimo_horometro !== null).length}
            </div>
          </div>

          <div style={{
            background: '#fff1f2',
            border: '1px solid #fecdd3',
            borderRadius: '8px',
            padding: '0.5rem 1rem',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.75rem', color: '#9f1239', fontWeight: 600 }}>Services Próximos o Vencidos</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#be123c' }}>
              {(data.equipos || []).filter(e => e.estado_semaforo === 'ALERTA' || e.estado_semaforo === 'VENCIDO').length}
            </div>
          </div>
        </div>
      </div>

      {/* Barra de Filtro y Búsqueda */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1rem',
        gap: '1rem',
        flexWrap: 'wrap'
      }}>
        <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
          <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>🔍</span>
          <input
            type="text"
            placeholder="Buscar por código o equipo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem 0.55rem 2.2rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '0.9rem',
              outline: 'none',
              background: '#fff'
            }}
          />
        </div>

        <button
          onClick={fetchHorometros}
          style={{
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '0.55rem 0.9rem',
            fontSize: '0.85rem',
            fontWeight: 600,
            color: '#475569',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
        >
          <span>🔄</span> Actualizar
        </button>
      </div>

      {/* Tabla Principal de Horómetros */}
      <div style={{
        background: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
      }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>⏳</div>
            Cargando datos de horómetros...
          </div>
        ) : filteredEquipos.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            No se encontraron equipos rotativos monitoreados para esta planta o filtro.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  <th style={{ padding: '0.85rem 1rem' }}>Equipo / Código</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'center', background: '#f1f5f9' }}>Próximo Servicio</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Último Horómetro</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Fecha de Lectura</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Registrado por</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Hs / Día (Ritmo)</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Frecuencias</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredEquipos.map((eq, idx) => {
                  const tieneLectura = eq.ultimo_horometro !== null;
                  const fechaFmt = eq.ultima_fecha ? String(eq.ultima_fecha).slice(0, 10) : '-';

                  return (
                    <tr
                      key={eq.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        background: idx % 2 === 0 ? '#ffffff' : '#fcfdfd',
                        transition: 'background 0.15s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                      onMouseLeave={e => e.currentTarget.style.background = idx % 2 === 0 ? '#ffffff' : '#fcfdfd'}
                    >
                      {/* Equipo */}
                      <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#1e293b' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{
                            background: '#e0f2fe',
                            color: '#0369a1',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontWeight: 700,
                            fontSize: '0.8rem'
                          }}>
                            {eq.code}
                          </span>
                          <span>{eq.name}</span>
                        </div>
                      </td>

                      {/* Próximo Servicio (Sustituye columna Sector) */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center', background: idx % 2 === 0 ? '#fafafa' : '#f4f6f8' }}>
                        {tieneLectura && eq.hs_faltantes_servicio !== null ? (
                          <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
                            <span style={{
                              padding: '0.25rem 0.6rem',
                              borderRadius: '6px',
                              fontWeight: 800,
                              fontSize: '0.85rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              background: eq.estado_semaforo === 'VENCIDO' ? '#fee2e2' : eq.estado_semaforo === 'ALERTA' ? '#fef3c7' : '#dcfce7',
                              color: eq.estado_semaforo === 'VENCIDO' ? '#991b1b' : eq.estado_semaforo === 'ALERTA' ? '#92400e' : '#166534',
                              border: `1px solid ${eq.estado_semaforo === 'VENCIDO' ? '#fca5a5' : eq.estado_semaforo === 'ALERTA' ? '#fde68a' : '#86efac'}`
                            }}>
                              <span>{eq.estado_semaforo === 'VENCIDO' ? '⚠️' : eq.estado_semaforo === 'ALERTA' ? '⏳' : '✅'}</span>
                              <span>
                                {eq.hs_faltantes_servicio <= 0 
                                  ? `Vencido (${Math.abs(eq.hs_faltantes_servicio)} hs)`
                                  : `Faltan ${eq.hs_faltantes_servicio} hs`}
                              </span>
                            </span>
                            <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem', fontWeight: 600 }}>
                              Servicio {eq.proximo_service_nombre || 'Programado'}
                              {eq.dias_estimados_service !== null && eq.hs_faltantes_servicio > 0 && (
                                <> (~{eq.dias_estimados_service} días)</>
                              )}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>
                            {tieneLectura ? 'Sin frecuencia definida' : 'Pendiente 1ra lectura'}
                          </span>
                        )}
                      </td>

                      {/* Último Horómetro */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                        {tieneLectura ? (
                          <div style={{ display: 'inline-block', background: '#ecfdf5', color: '#166534', padding: '0.3rem 0.65rem', borderRadius: '6px', fontWeight: 800, fontSize: '1.05rem', border: '1px solid #bbf7d0' }}>
                            {eq.ultimo_horometro.toLocaleString('es-AR')} hs
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '0.85rem' }}>
                            Sin registro
                          </span>
                        )}
                        {eq.hs_unidad_hse && (
                          <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.2rem' }}>
                            HSE: {eq.hs_unidad_hse} hs
                          </div>
                        )}
                      </td>

                      {/* Fecha de Lectura */}
                      <td style={{ padding: '0.85rem 1rem', color: '#334155' }}>
                        {tieneLectura ? (
                          <span>📅 {fechaFmt}</span>
                        ) : (
                          <span style={{ color: '#cbd5e1' }}>-</span>
                        )}
                      </td>

                      {/* Operario / Supervisor */}
                      <td style={{ padding: '0.85rem 1rem', color: '#334155' }}>
                        {eq.ultimo_operador ? (
                          <span>👤 {eq.ultimo_operador}</span>
                        ) : (
                          <span style={{ color: '#cbd5e1' }}>-</span>
                        )}
                      </td>

                      {/* Hs/Día (Ritmo) */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                        {eq.promedio_hs_dia !== null ? (
                          <span style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, color: '#334155', fontSize: '0.85rem' }}>
                            ~{eq.promedio_hs_dia} hs/día
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>-</span>
                        )}
                      </td>

                      {/* Frecuencias Clave */}
                      <td style={{ padding: '0.85rem 1rem' }}>
                        {eq.frecuencias_mto && eq.frecuencias_mto.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                            {eq.frecuencias_mto.map((f, i) => (
                              <span key={i} style={{ background: '#fef3c7', color: '#92400e', padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                                {f}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Estándar</span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem' }}>
                          <button
                            type="button"
                            onClick={() => handleQuitarEquipo(eq)}
                            title="Quitar equipo de Horómetros"
                            style={{
                              background: '#fee2e2',
                              color: '#b91c1c',
                              border: '1px solid #fecaca',
                              borderRadius: '6px',
                              padding: '0.35rem 0.55rem',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 700
                            }}
                          >
                            🗑️
                          </button>
                          <button
                            onClick={() => handleOpenCargaManual(eq)}
                            style={{
                              background: '#10b981',
                              color: '#fff',
                              border: 'none',
                              padding: '0.35rem 0.65rem',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}
                            title="Ingresar o ajustar lectura manual o histórica"
                          >
                            ➕ Cargar Horas
                          </button>

                          <button
                            onClick={() => handleOpenHistorial(eq)}
                            style={{
                              background: '#0284c7',
                              color: '#fff',
                              border: 'none',
                              padding: '0.35rem 0.65rem',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}
                            title="Ver trazabilidad completa de horas"
                          >
                            📜 Historial ({eq.total_registros})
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

      {/* Modal Carga Manual / Histórica de Horas */}
      {modalCargaManualOpen && equipoParaCargar && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '12px',
            maxWidth: '540px',
            width: '100%',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
          }}>
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
              borderTopLeftRadius: '12px',
              borderTopRightRadius: '12px'
            }}>
              <div>
                <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.15rem' }}>
                  ➕ Carga Manual / Histórica de Horómetro
                </h3>
                <span style={{ fontSize: '0.85rem', color: '#0369a1', fontWeight: 600 }}>
                  {equipoParaCargar.name}
                </span>
              </div>
              <button
                onClick={() => setModalCargaManualOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#94a3b8' }}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleGuardarCargaManual} style={{ padding: '1.5rem' }}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Fecha de la Medición *
                </label>
                <input
                  type="date"
                  required
                  value={manualForm.fecha_lectura}
                  onChange={e => setManualForm({ ...manualForm, fecha_lectura: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                />
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Podés seleccionar fechas de semanas o meses anteriores para asentar el historial previo.
                </span>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Valor del Horómetro (Horas) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  placeholder="Ej: 4250.5"
                  value={manualForm.horometro_valor}
                  onChange={e => setManualForm({ ...manualForm, horometro_valor: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 700, color: '#166534' }}
                />
                {equipoParaCargar.ultimo_horometro !== null && (
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Último valor registrado: <strong>{equipoParaCargar.ultimo_horometro} hs</strong>
                  </span>
                )}
              </div>

              {/* Opción de registrar como Service Realizado (Reseteo de cuenta regresiva) */}
              <div style={{
                marginBottom: '1rem',
                background: '#f0fdf4',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: '1px solid #bbf7d0'
              }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 700, color: '#166534', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={manualForm.es_service_reset}
                    onChange={e => setManualForm({ ...manualForm, es_service_reset: e.target.checked })}
                  />
                  <span>¿Corresponde a la realización de un Service / Mantenimiento?</span>
                </label>
                {manualForm.es_service_reset && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#15803d', marginBottom: '0.25rem' }}>
                      Tipo de Service Realizado ({equipoParaCargar.code}):
                    </label>
                    <select
                      value={manualForm.tipo_mantenimiento_realizado}
                      onChange={e => setManualForm({ ...manualForm, tipo_mantenimiento_realizado: e.target.value })}
                      style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #86efac', fontSize: '0.88rem' }}
                    >
                      <option value="">Seleccione tipo de service...</option>
                      {getServiceOptionsForEquipo(equipoParaCargar).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Si es secador / compresor se pueden habilitar campos adicionales */}
              {(equipoParaCargar.code?.includes('SEC') || equipoParaCargar.code?.startsWith('P')) && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem', background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Horas Unidad (HSE)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Opcional"
                      value={manualForm.hs_unidad_hse}
                      onChange={e => setManualForm({ ...manualForm, hs_unidad_hse: e.target.value })}
                      style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Horas Filtro (HFI)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Opcional"
                      value={manualForm.hs_filtro_hfi}
                      onChange={e => setManualForm({ ...manualForm, hs_filtro_hfi: e.target.value })}
                      style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                </div>
              )}

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Observaciones / Motivo de la Carga
                </label>
                <textarea
                  rows="2"
                  value={manualForm.observaciones}
                  onChange={e => setManualForm({ ...manualForm, observaciones: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  placeholder="Ej: Carga de planilla histórica, puesta en marcha..."
                ></textarea>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setModalCargaManualOpen(false)}
                  style={{
                    background: '#e2e8f0',
                    color: '#475569',
                    border: 'none',
                    padding: '0.6rem 1.25rem',
                    borderRadius: '6px',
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
                    background: '#10b981',
                    color: '#fff',
                    border: 'none',
                    padding: '0.6rem 1.5rem',
                    borderRadius: '6px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {guardando ? 'Guardando...' : '💾 Guardar Medición'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Historial de Horómetros */}
      {modalHistorialOpen && selectedEquipo && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '12px',
            maxWidth: '850px',
            width: '100%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
          }}>
            {/* Header Modal */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
              borderTopLeftRadius: '12px',
              borderTopRightRadius: '12px'
            }}>
              <div>
                <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.2rem' }}>
                  📜 Historial de Lecturas de Horómetro
                </h3>
                <span style={{ fontSize: '0.88rem', color: '#0369a1', fontWeight: 600 }}>
                  {selectedEquipo.name} ({selectedEquipo.code})
                </span>
              </div>
              <button
                onClick={() => setModalHistorialOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#94a3b8' }}
              >
                &times;
              </button>
            </div>

            {/* Contenido / Tabla de Historial */}
            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1 }}>
              {selectedEquipo.historial_reciente.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  No hay lecturas registradas para este equipo aún.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1', color: '#475569' }}>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Fecha</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'right' }}>Horómetro</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Origen / Tarea Realizada</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Registrado por</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Observaciones / Parámetros</th>
                      <th style={{ padding: '0.6rem 0.75rem', textAlign: 'center' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedEquipo.historial_reciente.map((h, i) => (
                      <tr key={h.id_lectura || i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.6rem 0.75rem', fontWeight: 600, color: '#1e293b' }}>
                          📅 {String(h.fecha).slice(0, 10)}
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', textAlign: 'right', fontWeight: 800, color: '#166534', fontSize: '0.95rem' }}>
                          {h.horometro.toLocaleString('es-AR')} hs
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem' }}>
                          <span style={{
                            background: h.es_service_reset ? '#dcfce7' : h.fuente === 'MANUAL' ? '#fef3c7' : '#e0f2fe',
                            color: h.es_service_reset ? '#166534' : h.fuente === 'MANUAL' ? '#92400e' : '#0369a1',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            display: 'inline-block',
                            border: `1px solid ${h.es_service_reset ? '#86efac' : h.fuente === 'MANUAL' ? '#fde68a' : '#bae6fd'}`
                          }}>
                            {h.tipo_origen_formateado || (h.fuente === 'MANUAL' ? '✋ Manual' : '📋 Checklist')}
                          </span>
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#334155' }}>
                          {h.operador || 'Sistema'}
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', color: '#475569', fontSize: '0.8rem' }}>
                          {h.observaciones && <div>{h.observaciones}</div>}
                          {h.hs_unidad_hse && <div>HSE: {h.hs_unidad_hse} hs</div>}
                          {h.hs_filtro_hfi && <div>HFI: {h.hs_filtro_hfi} hs</div>}
                          {!h.observaciones && !h.hs_unidad_hse && !h.hs_filtro_hfi && '-'}
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.35rem' }}>
                            <button
                              onClick={() => handleOpenEditarLectura(h)}
                              style={{
                                background: '#f59e0b',
                                color: '#fff',
                                border: 'none',
                                padding: '0.25rem 0.5rem',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '0.75rem',
                                fontWeight: 600
                              }}
                              title="Corregir valor"
                            >
                              ✏️ Corregir
                            </button>
                            <button
                              onClick={() => handleEliminarLectura(h)}
                              style={{
                                background: '#fee2e2',
                                color: '#dc2626',
                                border: '1px solid #fca5a5',
                                padding: '0.25rem 0.45rem',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '0.75rem',
                                fontWeight: 600
                              }}
                              title="Eliminar registro"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer Modal */}
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'flex-end',
              background: '#f8fafc',
              borderBottomLeftRadius: '12px',
              borderBottomRightRadius: '12px'
            }}>
              <button
                onClick={() => setModalHistorialOpen(false)}
                style={{
                  background: '#64748b',
                  color: '#fff',
                  border: 'none',
                  padding: '0.5rem 1.25rem',
                  borderRadius: '6px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Corrección / Edición de una Lectura */}
      {modalEditarOpen && lecturaParaEditar && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1100,
          padding: '1rem'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '100%',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
          }}>
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f8fafc',
              borderTopLeftRadius: '12px',
              borderTopRightRadius: '12px'
            }}>
              <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.15rem' }}>
                ✏️ Corregir Valor de Horómetro
              </h3>
              <button
                onClick={() => setModalEditarOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#94a3b8' }}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleGuardarEdicion} style={{ padding: '1.5rem' }}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Fecha de la Lectura
                </label>
                <input
                  type="date"
                  required
                  value={lecturaParaEditar.fecha_lectura}
                  onChange={e => setLecturaParaEditar({ ...lecturaParaEditar, fecha_lectura: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Valor del Horómetro (Horas) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={lecturaParaEditar.horometro_valor}
                  onChange={e => setLecturaParaEditar({ ...lecturaParaEditar, horometro_valor: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 700, color: '#166534' }}
                />
              </div>

              {/* Ajuste de Service Reset */}
              <div style={{
                marginBottom: '1rem',
                background: '#f0fdf4',
                padding: '0.75rem',
                borderRadius: '8px',
                border: '1px solid #bbf7d0'
              }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 700, color: '#166534', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={lecturaParaEditar.es_service_reset}
                    onChange={e => setLecturaParaEditar({ ...lecturaParaEditar, es_service_reset: e.target.checked })}
                  />
                  <span>Es un Service / Mantenimiento realizado</span>
                </label>
                {lecturaParaEditar.es_service_reset && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <select
                      value={lecturaParaEditar.tipo_mantenimiento_realizado || ''}
                      onChange={e => setLecturaParaEditar({ ...lecturaParaEditar, tipo_mantenimiento_realizado: e.target.value })}
                      style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #86efac', fontSize: '0.85rem' }}
                    >
                      <option value="">Seleccione tipo de service...</option>
                      {getServiceOptionsForEquipo(selectedEquipo).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Observaciones de la Corrección
                </label>
                <textarea
                  rows="2"
                  value={lecturaParaEditar.observaciones || ''}
                  onChange={e => setLecturaParaEditar({ ...lecturaParaEditar, observaciones: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  placeholder="Motivo de la corrección..."
                ></textarea>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setModalEditarOpen(false)}
                  style={{
                    background: '#e2e8f0',
                    color: '#475569',
                    border: 'none',
                    padding: '0.6rem 1.25rem',
                    borderRadius: '6px',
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
                    background: '#f59e0b',
                    color: '#fff',
                    border: 'none',
                    padding: '0.6rem 1.5rem',
                    borderRadius: '6px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {guardando ? 'Guardando...' : '💾 Guardar Corrección'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalAgregarOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
          <div style={{
            background: '#fff', borderRadius: '12px', padding: '1.5rem',
            width: '100%', maxWidth: '460px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
          }}>
            <h3 style={{ margin: '0 0 1rem 0', color: '#0f172a', fontSize: '1.1rem' }}>
              ➕ Agregar Equipo a Horómetros
            </h3>
            <form onSubmit={handleAgregarEquipo}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
                  Seleccionar Máquina ({currentPlant}):
                </label>
                <select
                  value={equipoAAgregar}
                  onChange={e => setEquipoAAgregar(e.target.value)}
                  required
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                >
                  <option value="">-- Seleccione una máquina --</option>
                  {(data.availableMachines || []).map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} {currentPlant === 'Todas' ? `(${m.plant})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setModalAgregarOpen(false)}
                  style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '0.55rem 1rem', borderRadius: '6px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando || !equipoAAgregar}
                  style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '0.55rem 1.25rem', borderRadius: '6px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {guardando ? 'Agregando...' : 'Agregar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
