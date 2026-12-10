"use client";

import { useState, useEffect } from 'react';
import { getMantenimientosForMachine, isMachineInCatalogo, getMachineCode } from '@/lib/mantenimientoCatalogo';

export default function ModalProgramacion({
  isOpen,
  onClose,
  tipoMantenimiento, // 'AUTONOMO' | 'PREVENTIVO'
  planta,
  mes,
  anio,
  machines = [],
  onSuccess
}) {
  const [equipoSeleccionado, setEquipoSeleccionado] = useState('');
  const [codigoEquipo, setCodigoEquipo] = useState('');
  const [nombreEquipo, setNombreEquipo] = useState('');
  const [frecuencia, setFrecuencia] = useState(tipoMantenimiento === 'PREVENTIVO' ? 'MENSUAL' : 'SEMANAL');
  const [esRecurrente, setEsRecurrente] = useState(false);
  const [semanas, setSemanas] = useState([true, true, true, true, true]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [dbProgramas, setDbProgramas] = useState([]);
  const [loadingDb, setLoadingDb] = useState(false);

  // Cargar programas configurados desde la base de datos (Admin)
  useEffect(() => {
    if (!isOpen) return;
    setLoadingDb(true);
    fetch('/api/admin/programas-mantenimiento', { cache: 'no-store' })
      .then(res => res.ok ? res.json() : { programas: [] })
      .then(data => {
        if (data && data.programas) {
          setDbProgramas(data.programas);
        }
      })
      .catch(err => console.error('Error cargando programas en ModalProgramacion:', err))
      .finally(() => setLoadingDb(false));
  }, [isOpen]);

  const isAutoelevador = (nombreEquipo || '').toLowerCase().includes('autoelevador') || 
    (codigoEquipo || '').toLowerCase().includes('auto') || 
    (codigoEquipo || '').toLowerCase().startsWith('s');

  // Buscar programas configurados en la DB para este equipo (tienen prioridad absoluta)
  const normCod = (codigoEquipo || '').trim().toUpperCase();
  const normNom = (nombreEquipo || '').trim().toUpperCase();
  const catCode = (getMachineCode(nombreEquipo || codigoEquipo) || '').toUpperCase();

  const dbMatch = dbProgramas.filter(p => {
    if (p.tipo_mantenimiento?.toUpperCase() !== tipoMantenimiento?.toUpperCase()) return false;
    const pCod = (p.codigo_maquina || '').trim().toUpperCase();
    const pNom = (p.nombre_equipo || '').trim().toUpperCase();

    if (normCod && pCod === normCod) return true;
    if (catCode && pCod === catCode) return true;
    if (normNom && (normNom === pCod || normNom.startsWith(pCod + ' ') || normNom.startsWith(pCod + '-'))) return true;
    if (normNom && pNom && (normNom === pNom || normNom.startsWith(pNom + ' ') || pNom.startsWith(normNom + ' '))) return true;
    return false;
  });

  const tieneConfigAdmin = dbMatch.length > 0;
  const aplicaCatalogo = tieneConfigAdmin || isMachineInCatalogo(nombreEquipo || codigoEquipo);
  const estaEnCatalogo = aplicaCatalogo;

  const mantenimientosConfigurados = tieneConfigAdmin
    ? dbMatch.map(p => ({
        codigo: p.codigo_maquina,
        equipo: p.nombre_equipo || nombreEquipo,
        tipo: p.tipo_mantenimiento,
        frecuencia: p.frecuencia,
        nro_registro: p.nro_registro,
        nombre_tarea: p.nombre_tarea
      }))
    : (estaEnCatalogo ? getMantenimientosForMachine(nombreEquipo || codigoEquipo, tipoMantenimiento) : []);

  const sinOpciones = estaEnCatalogo && mantenimientosConfigurados.length === 0;

  useEffect(() => {
    if (estaEnCatalogo && mantenimientosConfigurados.length > 0) {
      if (!mantenimientosConfigurados.some(m => m.frecuencia === frecuencia)) {
        setFrecuencia(mantenimientosConfigurados[0].frecuencia);
      }
    }
  }, [nombreEquipo, codigoEquipo, tipoMantenimiento, estaEnCatalogo, mantenimientosConfigurados, frecuencia]);

  // Frecuencia mensual, periódica o por horas (abarca todo el mes sin semanas)
  const esFrecuenciaMensualOPeriodica = ['MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL'].includes(frecuencia) || 
    (frecuencia && frecuencia.toUpperCase().includes('HS'));

  // Frecuencia quincenal (2 quincenas en el mes)
  const esFrecuenciaQuincenal = frecuencia === 'QUINCENAL';

  const canBeRecurrent = tipoMantenimiento === 'AUTONOMO' || (tipoMantenimiento === 'PREVENTIVO' && frecuencia === 'SEMANAL');

  if (!isOpen) return null;

  const handleMachineChange = (e) => {
    const val = e.target.value;
    setEquipoSeleccionado(val);
    const found = machines.find(m => m.id === val || m.name === val);
    if (found) {
      const nom = found.name || '';
      const cod = getMachineCode(nom) || (found.name ? found.name.split(' ')[0] : 'EQ');
      setNombreEquipo(nom);
      setCodigoEquipo(cod);

      // 1. Prioridad: Buscar si ya tiene programas en la DB del Admin
      const normC = cod.trim().toUpperCase();
      const normN = nom.trim().toUpperCase();
      const catC = (getMachineCode(nom) || '').toUpperCase();
      const progsDb = dbProgramas.filter(p => {
        if (p.tipo_mantenimiento?.toUpperCase() !== tipoMantenimiento?.toUpperCase()) return false;
        const pC = (p.codigo_maquina || '').trim().toUpperCase();
        const pN = (p.nombre_equipo || '').trim().toUpperCase();
        return (normC && pC === normC) || (catC && pC === catC) ||
               (normN && (normN === pC || normN.startsWith(pC + ' ') || normN.startsWith(pC + '-'))) ||
               (normN && pN && (normN === pN || normN.startsWith(pN + ' ') || pN.startsWith(normN + ' ')));
      });

      if (progsDb.length > 0) {
        setFrecuencia(progsDb[0].frecuencia);
      } else if (isMachineInCatalogo(nom || cod)) {
        const allowed = getMantenimientosForMachine(nom || cod, tipoMantenimiento);
        if (allowed.length > 0) {
          setFrecuencia(allowed[0].frecuencia);
        }
      }
    }
  };

  const handleFrecuenciaChange = (newFrec) => {
    setFrecuencia(newFrec);
    if (tipoMantenimiento === 'PREVENTIVO' && newFrec !== 'SEMANAL') {
      setEsRecurrente(false);
    }
  };

  const handleToggleRecurrente = (checked) => {
    setEsRecurrente(checked);
    if (checked) {
      // Por defecto para siempre con 4 semanas, semana 5 opcional
      setSemanas([true, true, true, true, false]);
    }
  };

  const handleToggleSemana = (index) => {
    setSemanas(prev => {
      const copy = [...prev];
      copy[index] = !copy[index];
      return copy;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (sinOpciones) {
      setError(`La máquina "${nombreEquipo || codigoEquipo}" no posee mantenimientos de tipo ${tipoMantenimiento === 'AUTONOMO' ? 'Autónomo' : 'Preventivo'} definidos.`);
      return;
    }

    if (!codigoEquipo.trim() || !nombreEquipo.trim()) {
      setError('Por favor complete el nombre y código del equipo.');
      return;
    }

    // Para mensuales/periódicos (sem 1), quincenales (sem 1 = Q1, sem 3 = Q2) o semanales
    let semanasAEnviar = semanas;
    if (esFrecuenciaMensualOPeriodica) {
      semanasAEnviar = [true, false, false, false, false];
    } else if (esFrecuenciaQuincenal) {
      // Q1 = Sem 1, Q2 = Sem 3
      semanasAEnviar = [true, false, true, false, false];
    }

    if (!semanasAEnviar.some(s => s)) {
      setError('Debe seleccionar al menos una semana o período programado.');
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch('/api/mantenimiento/programacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo_mantenimiento: tipoMantenimiento,
          id_equipo: equipoSeleccionado || null,
          codigo_equipo: codigoEquipo.trim(),
          nombre_equipo: nombreEquipo.trim(),
          ubicacion_planta: planta,
          anio: parseInt(anio, 10),
          mes: parseInt(mes, 10),
          frecuencia,
          semanas_programadas: semanasAEnviar,
          es_recurrente: canBeRecurrent ? esRecurrente : false,
          usuario_creador: 'Supervisor'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar programación');
      }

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
        maxWidth: '550px',
        width: '100%',
        padding: '1.75rem',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
        maxHeight: '90vh',
        overflowY: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b' }}>
            📅 Nueva Programación ({tipoMantenimiento === 'AUTONOMO' ? 'Autónomo' : 'Preventivo'})
          </h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}
          >
            ×
          </button>
        </div>

        {error && (
          <div style={{ background: '#fee2e2', color: '#dc2626', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.9rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>Planta</label>
              <input
                type="text"
                disabled
                value={planta}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>Período (Mes / Año)</label>
              <input
                type="text"
                disabled
                value={`${mes} / ${anio}`}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155' }}
              />
            </div>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>Seleccionar Máquina Registrada</label>
            <select
              value={equipoSeleccionado}
              onChange={handleMachineChange}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              <option value="">-- Seleccionar o ingresar manual --</option>
              {machines.map(m => (
                <option key={m.id || m.name} value={m.id || m.name}>
                  {m.name} {m.sector ? `(${m.sector})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>Código Equipo *</label>
              <input
                type="text"
                required
                value={codigoEquipo}
                onChange={e => setCodigoEquipo(e.target.value)}
                placeholder="Ej: PU-01"
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>Nombre Máquina / Equipo *</label>
              <input
                type="text"
                required
                value={nombreEquipo}
                onChange={e => setNombreEquipo(e.target.value)}
                placeholder="Ej: Puente Grúa Principal"
                style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          {sinOpciones && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.85rem 1rem', color: '#991b1b', marginBottom: '1rem', fontSize: '0.88rem' }}>
              <strong style={{ display: 'block', marginBottom: '0.2rem' }}>⚠️ Sin mantenimiento {tipoMantenimiento === 'AUTONOMO' ? 'Autónomo' : 'Preventivo'} asignado</strong>
              <span style={{ lineHeight: 1.4 }}>
                La máquina <strong>{nombreEquipo || codigoEquipo}</strong> no posee mantenimientos de tipo {tipoMantenimiento === 'AUTONOMO' ? 'Autónomo' : 'Preventivo'} definidos en la matriz.
              </span>
            </div>
          )}

          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569', margin: 0 }}>Frecuencia de Mantenimiento</label>
              {estaEnCatalogo && mantenimientosConfigurados.length > 0 && (
                <span style={{ fontSize: '0.78rem', color: tieneConfigAdmin ? '#15803d' : '#0369a1', background: tieneConfigAdmin ? '#dcfce7' : '#e0f2fe', padding: '0.15rem 0.45rem', borderRadius: '4px', fontWeight: 600 }}>
                  {tieneConfigAdmin ? '⚙️ Configuración Administrador' : (planta ? `Planilla matriz ${planta}` : 'Planilla matriz')}
                </span>
              )}
            </div>

            <select
              value={frecuencia}
              onChange={e => handleFrecuenciaChange(e.target.value)}
              disabled={sinOpciones}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: sinOpciones ? '#f1f5f9' : '#fff' }}
            >
              {estaEnCatalogo ? (
                mantenimientosConfigurados.length > 0 ? (
                  mantenimientosConfigurados.map(m => (
                    <option key={m.frecuencia} value={m.frecuencia}>
                      {m.nombre_tarea ? `${m.nombre_tarea} — ${m.frecuencia} (${m.nro_registro})` : `${m.frecuencia} — (${m.nro_registro})`}
                    </option>
                  ))
                ) : (
                  <option value="">-- No aplica {tipoMantenimiento.toLowerCase()} para este equipo --</option>
                )
              ) : (
                <>
                  <option value="DIARIO">DIARIO</option>
                  <option value="SEMANAL">SEMANAL</option>
                  <option value="QUINCENAL">QUINCENAL</option>
                  <option value="MENSUAL">MENSUAL</option>
                  {tipoMantenimiento === 'PREVENTIVO' && (
                    <>
                      <option value="TRIMESTRAL">TRIMESTRAL</option>
                      <option value="SEMESTRAL">SEMESTRAL</option>
                      <option value="ANUAL">ANUAL</option>
                      {isAutoelevador && (
                        <>
                          <option value="250 HS">250 HS (Preventivo Autoelevador)</option>
                          <option value="1000 HS">1000 HS (Preventivo Autoelevador)</option>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </select>

            {estaEnCatalogo && mantenimientosConfigurados.length > 0 && (() => {
              const matchMto = mantenimientosConfigurados.find(m => m.frecuencia === frecuencia) || mantenimientosConfigurados[0];
              if (!matchMto) return null;
              return (
                <div style={{ marginTop: '0.45rem', fontSize: '0.82rem', color: '#0369a1', background: '#e0f2fe', padding: '0.35rem 0.65rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                  <span>📋 Registro oficial asignado:</span>
                  <strong>{matchMto.nro_registro}</strong>
                  {matchMto.nombre_tarea && <span>({matchMto.nombre_tarea})</span>}
                </div>
              );
            })()}

            {(nombreEquipo || codigoEquipo) && !estaEnCatalogo && (
              <small style={{ color: '#d97706', fontSize: '0.78rem', display: 'block', marginTop: '0.25rem', fontWeight: 600 }}>
                ℹ️ Máquina no registrada en la planilla matriz{planta ? ` de ${planta}` : ''} (frecuencias estándar habilitadas).
              </small>
            )}

            {!estaEnCatalogo && tipoMantenimiento === 'PREVENTIVO' && isAutoelevador && (
              <small style={{ color: '#0d9488', fontSize: '0.78rem', display: 'block', marginTop: '0.25rem', fontWeight: 600 }}>
                🚜 Se habilitaron las frecuencias por horómetro para autoelevadores: 250 HS y 1000 HS.
              </small>
            )}
          </div>

          {canBeRecurrent && (
            <div style={{ marginBottom: '1.25rem', background: '#f0f9ff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #bae6fd' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 700, color: '#0369a1', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={esRecurrente}
                  onChange={e => handleToggleRecurrente(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <span>🔄 Programar para siempre (recurrente todos los meses)</span>
              </label>
              <p style={{ margin: '0.4rem 0 0 1.7rem', fontSize: '0.8rem', color: '#0284c7', lineHeight: '1.35' }}>
                {esRecurrente 
                  ? 'Esta tarea se programará automáticamente todas las semanas de todos los meses hasta que se elimine. Por defecto se contemplan 4 semanas; si un mes tiene 5 semanas, podrás habilitarla con un clic desde la tabla.'
                  : 'Al marcar esta opción, no tendrás que volver a cargar esta programación cada mes: se mantendrá fija en el calendario.'}
              </p>
            </div>
          )}

          {esFrecuenciaMensualOPeriodica ? (
            <div style={{ marginBottom: '1.5rem', background: '#ecfdf5', padding: '1rem', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <span style={{ fontSize: '1.1rem' }}>📅</span>
                <strong style={{ fontSize: '0.9rem', color: '#065f46' }}>Programación Mensual Global</strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#047857', lineHeight: '1.4' }}>
                Este mantenimiento ({tipoMantenimiento === 'AUTONOMO' ? 'Autónomo' : 'Preventivo'}) con frecuencia <strong>{frecuencia}</strong> se realiza en cualquier momento del mes: no requiere asignar semanas individuales y se gestiona directamente como una meta mensual unificada.
              </p>
            </div>
          ) : esFrecuenciaQuincenal ? (
            <div style={{ marginBottom: '1.5rem', background: '#eff6ff', padding: '1rem', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <span style={{ fontSize: '1.1rem' }}>🗓️</span>
                <strong style={{ fontSize: '0.9rem', color: '#1e40af' }}>Programación Quincenal (2 Períodos)</strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#1d4ed8', lineHeight: '1.4' }}>
                Se habilitarán automáticamente las <strong>2 Quincenas del mes</strong> (Quincena 1 y Quincena 2) para marcar el cumplimiento de cada mitad del mes sin depender de semanas individuales.
              </p>
            </div>
          ) : (
            <div style={{ marginBottom: '1.5rem', background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '0.5rem' }}>
                Semanas a Programar en este Mes:
              </label>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                {[1, 2, 3, 4, 5].map((num, idx) => (
                  <label
                    key={`modal_sem_${num}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      background: semanas[idx] ? '#e0f2fe' : '#ffffff',
                      border: semanas[idx] ? '1px solid #0284c7' : '1px solid #cbd5e1',
                      padding: '0.4rem 0.75rem',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      color: semanas[idx] ? '#0369a1' : '#64748b'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={semanas[idx]}
                      onChange={() => handleToggleSemana(idx)}
                    />
                    Semana {num}
                  </label>
                ))}
              </div>
              <small style={{ color: '#64748b', display: 'block', marginTop: '0.5rem', fontSize: '0.75rem' }}>
                * Solo las semanas marcadas computarán para el cálculo del % de cumplimiento.
              </small>
            </div>
          )}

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
              disabled={guardando || sinOpciones}
              style={{
                padding: '0.55rem 1.5rem',
                borderRadius: '6px',
                border: 'none',
                background: sinOpciones ? '#94a3b8' : '#0284c7',
                color: '#fff',
                fontWeight: 600,
                cursor: (guardando || sinOpciones) ? 'not-allowed' : 'pointer'
              }}
            >
              {guardando ? 'Guardando...' : 'Crear Programación'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
