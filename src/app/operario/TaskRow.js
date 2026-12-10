import { useState, useEffect, useRef } from "react";
import { getPreventivoOptionsForOperario, isMachineInCatalogo } from "@/lib/mantenimientoCatalogo";

const optH = ["", ...Array.from({ length: 24 }).map((_, i) => String(i).padStart(2, '0'))];
const optM = ["", "00", "10", "20", "30", "40", "50"];

export default function TaskRow({ index, task, updateTask, removeTask, options, plant, operariosList, currentOperator, turnoSeleccionado, shiftConfigs, onOpenChecklist }) {
  const isMaquina = task.record_type === 'Mantenimiento de máquina (OT)';
  const isEdilicio = task.record_type === 'Mantenimiento edilicio / varios';
  const isAusentismo = task.record_type === 'Ausentismo / no productivo';

  const [selectedSector, setSelectedSector] = useState("");
  const [dictatingField, setDictatingField] = useState(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (task.machine_id && !selectedSector) {
      const mach = options.machines.find(m => m.id === task.machine_id);
      if (mach && mach.sector) {
        setSelectedSector(mach.sector);
      }
    }
  }, [task.machine_id, plant, options.machines, selectedSector]);

  const handleRecordTypeChange = (newType) => {
    const isNowMaquina = newType === 'Mantenimiento de máquina (OT)';
    if (!isNowMaquina) {
      // Limpiar máquina y campos específicos de máquina al cambiar a edilicio o ausentismo
      updateTask(index, {
        ...task,
        record_type: newType,
        machine_id: '',
        nature: '',
        deviation: '',
        affects_availability: false,
        stop_time_minutes: null,
        start_out_date: '',
        start_out_h: '',
        start_out_m: '00',
        end_out_date: '',
        end_out_h: '',
        end_out_m: '00',
        final_state: 'Funcional',
        affected_lines: []
      });
      setSelectedSector("");
    } else {
      updateTask(index, {
        ...task,
        record_type: newType,
        category: ''
      });
    }
  };

  const handleChange = (field, value) => {
    updateTask(index, { ...task, [field]: value });
  };

  const handleNatureChange = (newNature) => {
    const isPrev = newNature.toLowerCase().includes('preventiv') && !newNature.toLowerCase().includes('condicional');
    updateTask(index, {
      ...task,
      nature: newNature,
      checklist_completed: isPrev ? false : true,
      checklist_data: isPrev ? null : undefined
    });

    if (isPrev && task.machine_id && onOpenChecklist) {
      onOpenChecklist(index, { ...task, nature: newNature });
    }
  };

  const handleCompanionChange = (compIndex, value) => {
    const newCompanions = [...(task.companions || [])];
    newCompanions[compIndex] = value;
    handleChange('companions', newCompanions);
  };

  const handleCompanionsCount = (count) => {
    const current = task.companions || [];
    if (count === 0) {
      handleChange('companions', []);
    } else {
      // Ajustar el array para tener la longitud de (count)
      const newCompanions = Array(count).fill("").map((_, i) => current[i] || "");
      handleChange('companions', newCompanions);
    }
  };

  const getDuration = () => {
    if (!task.start_time_h || !task.start_time_m || !task.end_time_h || !task.end_time_m) return '0h 0m';
    const sh = parseInt(task.start_time_h, 10);
    const sm = parseInt(task.start_time_m, 10);
    const eh = parseInt(task.end_time_h, 10);
    const em = parseInt(task.end_time_m, 10);

    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff < 0) diff += 24 * 60;

    const decimalHours = diff / 60;

    return {
      text: `${Math.floor(diff / 60)}h ${diff % 60}m`,
      decimal: decimalHours
    };
  };

  const getHHTotales = () => {
    const dur = getDuration().decimal;
    const numWorkers = 1 + (task.companions || []).length;
    const hh = (dur * numWorkers).toFixed(2);
    // Remover decimales si termina en .00 para mayor legibilidad
    return hh.endsWith('.00') ? hh.slice(0, -3) : hh;
  };

  const calculateProductiveDowntime = (faultStart, faultEnd, prodStartStr, prodEndStr) => {
    if (!prodStartStr || !prodEndStr) return 0;
    if (isNaN(faultStart.getTime()) || isNaN(faultEnd.getTime())) return 0;
    if (faultStart >= faultEnd) return 0;

    const parseTime = (str) => {
      const [h, m] = str.split(':').map(Number);
      return h * 60 + m;
    };

    const ps = parseTime(prodStartStr);
    const pe = parseTime(prodEndStr);

    const getProductiveSegmentsForDay = () => {
      if (ps <= pe) {
        return [[ps, pe]];
      } else {
        return [[0, pe], [ps, 1440]];
      }
    };
    const prodSegments = getProductiveSegmentsForDay();

    const getArgMidnight = (d) => {
      const argTime = d.getTime() - (3 * 60 * 60 * 1000);
      const argDate = new Date(argTime);
      argDate.setUTCHours(24, 0, 0, 0);
      return new Date(argDate.getTime() + (3 * 60 * 60 * 1000));
    };

    const getArgMins = (d) => {
      const argTime = d.getTime() - (3 * 60 * 60 * 1000);
      const argDate = new Date(argTime);
      return argDate.getUTCHours() * 60 + argDate.getUTCMinutes() + argDate.getUTCSeconds() / 60;
    };

    let totalDowntime = 0;
    let currentStart = new Date(faultStart);
    
    while (currentStart < faultEnd) {
      let currentDayEnd = getArgMidnight(currentStart);
      
      let currentSegmentEnd = currentDayEnd < faultEnd ? currentDayEnd : faultEnd;
      
      const startMins = getArgMins(currentStart);
      const endMins = getArgMins(currentSegmentEnd);
      
      const actualEndMins = (endMins === 0 && currentSegmentEnd > currentStart) ? 1440 : endMins;

      for (const [pStart, pEnd] of prodSegments) {
        const overlapStart = Math.max(startMins, pStart);
        const overlapEnd = Math.min(actualEndMins, pEnd);
        if (overlapStart < overlapEnd) {
          totalDowntime += (overlapEnd - overlapStart);
        }
      }
      currentStart = currentDayEnd;
    }
    return Math.round(totalDowntime);
  };

  const getDowntimeDuration = () => {
    if (!task.start_out_date || !task.start_out_h || !task.start_out_m) return '0h 0m';
    if (!task.end_out_date || !task.end_out_h || !task.end_out_m) return '0h 0m';
    if (!task.machine_id) return '0h 0m';

    try {
      const startD = new Date(`${task.start_out_date}T${task.start_out_h}:${task.start_out_m}:00-03:00`);
      const endD = new Date(`${task.end_out_date}T${task.end_out_h}:${task.end_out_m}:00-03:00`);
      
      const mach = options.machines.find(m => m.id === task.machine_id);
      if (!mach || !mach.productive_start || !mach.productive_end) return '0h 0m';

      const diffMins = calculateProductiveDowntime(startD, endD, mach.productive_start, mach.productive_end);
      if (diffMins <= 0) return '0h 0m';
      
      const hours = Math.floor(diffMins / 60);
      const mins = Math.round(diffMins % 60);
      return `${hours}h ${mins}m`;
    } catch (e) {
      return '0h 0m';
    }
  };

  const handleVoiceDictation = (field) => {
    if (dictatingField === field) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setDictatingField(null);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Tu navegador no soporta audiodictado. Usa Chrome.");
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-AR';
    recognition.continuous = true; // Sigue grabando hasta que el usuario lo pare
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + ' ';
      }
      handleChange(field, (task[field] || '') + ' ' + transcript.trim());
    };

    recognition.onerror = () => {
      setDictatingField(null);
    };

    recognition.onend = () => {
      setDictatingField(null);
    };

    recognition.start();
    recognitionRef.current = recognition;
    setDictatingField(field);
  };

  const renderDictationBtn = (field) => {
    const isDictating = dictatingField === field;
    return (
      <button 
        type="button" 
        onClick={() => handleVoiceDictation(field)} 
        style={{ 
          background: isDictating ? '#fee2e2' : '#e5e7eb', 
          color: isDictating ? '#dc2626' : '#374151',
          border: isDictating ? '1px solid #dc2626' : '1px solid transparent', 
          borderRadius: '4px', 
          padding: '0.25rem 0.5rem', 
          cursor: 'pointer', 
          marginBottom: '0.25rem',
          fontWeight: isDictating ? 600 : 400,
          display: 'flex',
          alignItems: 'center',
          gap: '0.25rem'
        }}
      >
        {isDictating ? '⏹️ Detener' : '🎤 Audiodictado'}
      </button>
    );
  };

  // Sectores de las máquinas de esta planta
  const machines = Array.isArray(options?.machines) ? options.machines : [];
  const recordTypes = Array.isArray(options?.recordTypes) ? options.recordTypes : [];
  const natureTypes = Array.isArray(options?.natureTypes) ? options.natureTypes : [];
  const buildingCategories = Array.isArray(options?.buildingCategories) ? options.buildingCategories : [];
  const absenceReasons = Array.isArray(options?.absenceReasons) ? options.absenceReasons : [];

  const pilarCategoriesNorm = [
    'tareas administrativas',
    'colaboracion con operaciones',
    'supervision a terceros y/o asistencia',
    'contacto con proveedores',
    'reparaciones a transporte sgv',
    'reparaciones a transporte terciarizado',
    'retiro a comprar insumos/repuestos'
  ];

  const currentPlant = (plant || '').trim().toUpperCase();
  const isPilar = currentPlant === 'PIL' || currentPlant === 'PILAR';
  const isSanLuis = currentPlant === 'SL1' || currentPlant === 'SL2';

  const norm = (str) => (str || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

  const filteredBuildingCategories = buildingCategories.filter(c => {
    const cNorm = norm(c);
    if (cNorm === 'asistencia a comercio' && !isSanLuis) {
      return false;
    }
    if (pilarCategoriesNorm.includes(cNorm) && !isPilar) {
      return false;
    }
    return true;
  });

  const plantSectors = [...new Set(machines.filter(m => m.sector).map(m => m.sector))].sort();

  const visibleMachines = (selectedSector
    ? machines.filter(m => m.sector === selectedSector)
    : [...machines]).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const dbProgramas = options.programasCatalogo || [];
  const selectedMachineObj = machines.find(m => m.id === task.machine_id);

  // Helper para obtener preventivos configurados para la máquina (DB Admin prioridad, luego Catálogo)
  const getMachinePreventivoOptions = (machObj) => {
    if (!machObj) return [];
    const mName = machObj.name || '';
    const mCod = mName.split(' ')[0] || '';
    const normCod = mCod.trim().toUpperCase();
    const normNom = mName.trim().toUpperCase();

    const dbProgs = dbProgramas.filter(p => {
      if (p.tipo_mantenimiento?.toUpperCase() !== 'PREVENTIVO') return false;
      const pCod = (p.codigo_maquina || '').trim().toUpperCase();
      if (normCod && pCod === normCod) return true;
      if (normNom && (normNom === pCod || normNom.startsWith(pCod + ' ') || normNom.startsWith(pCod + '-'))) return true;
      return false;
    });

    if (dbProgs.length > 0) {
      return dbProgs.map(p => {
        if (p.nombre_tarea) {
          return `Preventivo - ${p.nombre_tarea} (${p.nro_registro})`;
        }
        const frecLabel = p.frecuencia.charAt(0).toUpperCase() + p.frecuencia.slice(1).toLowerCase();
        return `Preventivo ${frecLabel} (${p.nro_registro})`;
      });
    }

    if (isMachineInCatalogo(mName)) {
      return getPreventivoOptionsForOperario(mName);
    }

    return [];
  };

  const isDruidsRAM = plant?.trim().toUpperCase() === 'RAM' && selectedMachineObj && selectedMachineObj.name?.toUpperCase().replace(/\s/g, '').includes('DRUIDS01');

  const handleMachineChange = (val) => {
    handleChange('machine_id', val);
    if (val) {
      const mach = machines.find(m => m.id === val);
      if (mach && mach.sector) {
        setSelectedSector(mach.sector);
      }
      const prevOpts = getMachinePreventivoOptions(mach);
      if (prevOpts.length > 0 && task.nature && task.nature.toLowerCase().includes('preventiv')) {
        if (!task.nature.toLowerCase().includes('condicional') && !prevOpts.includes(task.nature)) {
          handleChange('nature', '');
        }
      }
    }
  };

  const getShiftOptH = () => {
    if (!turnoSeleccionado || turnoSeleccionado === 'Cruce de turnos' || !shiftConfigs) return optH;
    const conf = shiftConfigs.find(s => s.shift_name.includes(turnoSeleccionado));
    if (!conf || !conf.start_time || !conf.end_time) return optH;

    const startH = parseInt(conf.start_time.split(':')[0], 10);
    const endH = parseInt(conf.end_time.split(':')[0], 10);

    return optH.filter(h => {
      if (h === "") return true;
      const hour = parseInt(h, 10);
      if (startH <= endH) {
        return hour >= startH && hour <= endH;
      } else {
        return hour >= startH || hour <= endH;
      }
    });
  };

  const getTaskEndOptions = () => {
    const baseOpt = getShiftOptH();
    if (plant?.trim().toUpperCase() === 'RAM') return baseOpt;
    if (!task.start_time_h) return baseOpt;
    return baseOpt.filter(h => h === "" || parseInt(h, 10) >= parseInt(task.start_time_h, 10));
  };

  const getDowntimeEndOptions = () => {
    if (!task.start_out_date || !task.end_out_date || !task.start_out_h) return optH;
    if (task.start_out_date === task.end_out_date) {
      return optH.filter(h => h === "" || parseInt(h, 10) >= parseInt(task.start_out_h, 10));
    }
    return optH;
  };

  const getOptM = (currentVal) => {
    let options = [...optM];
    if (currentVal && !options.includes(currentVal)) {
      options.push(currentVal);
      options.sort((a, b) => {
        if (a === "") return -1;
        if (b === "") return 1;
        return parseInt(a, 10) - parseInt(b, 10);
      });
    }
    return options;
  };

  return (
    <div className="card" style={{ background: '#f9fafb', padding: '1.5rem', marginTop: '1rem', border: '1px solid var(--border)' }}>
      <h3 style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', fontWeight: 'bold' }}>
        <span>TAREA {index + 1}</span>
        {index > 0 && (
          <button type="button" onClick={() => removeTask(index)} style={{ color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '1rem' }}>
            &times; Quitar
          </button>
        )}
      </h3>

      <div className="form-group" style={{ marginBottom: '1rem', borderBottom: '1px dashed var(--border)', paddingBottom: '1rem' }}>
        <label style={{ fontWeight: 600 }}>Tipo de registro</label>
        <select
          required
          style={{ width: '100%', padding: '0.6rem', borderColor: 'var(--border)', fontSize: '1rem', borderRadius: '4px' }}
          value={task.record_type || ""}
          onChange={(e) => handleRecordTypeChange(e.target.value)}
        >
          <option value="">Seleccione...</option>
          {recordTypes.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div className="form-group" style={{ marginBottom: '1rem' }}>
        <label style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <span>Descripción de la tarea <span style={{ color: '#dc2626' }}>*</span></span>
          {renderDictationBtn('description')}
        </label>
        <textarea
          required
          rows="2"
          placeholder="Describa el trabajo o presione el micrófono..."
          value={task.description || ""}
          onChange={(e) => handleChange('description', e.target.value)}
          style={{ borderColor: !task.description?.trim() ? '#fca5a5' : undefined }}
        />
      </div>

      <div className="grid-2" style={{ marginBottom: '1rem' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Desde</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '100%' }}>
            <select required className="time-desde-h" style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem' }} value={task.start_time_h || ""} onChange={(e) => handleChange('start_time_h', e.target.value)}>
              {getShiftOptH().map(h => <option key={`dh_${h}`} value={h}>{h === "" ? "HH" : h}</option>)}
            </select>
            <b style={{ fontSize: '1.2rem' }}>:</b>
            <select required className="time-desde-m" style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem' }} value={task.start_time_m || ""} onChange={(e) => handleChange('start_time_m', e.target.value)}>
              {getOptM(task.start_time_m).map(m => <option key={`dm_${m}`} value={m}>{m === "" ? "MM" : m}</option>)}
            </select>
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Hasta</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '100%' }}>
            <select required className="time-hasta-h" style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem' }} value={task.end_time_h || ""} onChange={(e) => handleChange('end_time_h', e.target.value)}>
              {getTaskEndOptions().map(h => <option key={`hh_${h}`} value={h}>{h === "" ? "HH" : h}</option>)}
            </select>
            <b style={{ fontSize: '1.2rem' }}>:</b>
            <select required className="time-hasta-m" style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem' }} value={task.end_time_m || ""} onChange={(e) => handleChange('end_time_m', e.target.value)}>
              {getOptM(task.end_time_m).map(m => <option key={`hm_${m}`} value={m}>{m === "" ? "MM" : m}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="form-group" style={{ marginBottom: '1.5rem' }}>
        <small style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Tiempo de la tarea: {getDuration().text}</small>
      </div>

      <div className="form-group" style={{ background: '#f3f4f6', padding: '1rem', borderRadius: '4px', marginBottom: '1rem', border: '1px solid #d1d5db' }}>
        <label style={{ fontWeight: 600, marginBottom: '0.5rem', display: 'block' }}>Cantidad total de operarios en esta tarea</label>
        <select
          style={{ maxWidth: '300px', marginBottom: '0.5rem' }}
          value={(task.companions || []).length}
          onChange={(e) => handleCompanionsCount(parseInt(e.target.value, 10))}
        >
          {Array.from({ length: operariosList.length }).map((_, i) => (
            <option key={`c_${i}`} value={i}>{i === 0 ? "1 (Solo yo)" : i + 1}</option>
          ))}
        </select>

        {(task.companions || []).length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
            {(task.companions || []).map((comp, cIdx) => (
              <select key={`comp_sel_${index}_${cIdx}`} value={comp} onChange={(e) => handleCompanionChange(cIdx, e.target.value)}>
                <option value="">Seleccione compañero...</option>
                {operariosList.filter(o => o.id !== currentOperator && (!(task.companions || []).includes(o.id) || o.id === comp)).map(o => (
                  <option key={o.id} value={o.id}>{o.full_name}</option>
                ))}
              </select>
            ))}
          </div>
        )}
      </div>

      {isMaquina && (
        <div style={{ background: '#eef6fc', padding: '1.25rem', borderRadius: '6px', marginBottom: '1rem', border: '1px solid #bcdcf9' }}>
          <label style={{ color: 'var(--primary)', fontWeight: 700, display: 'block', marginBottom: '0.5rem', fontSize: '1.05rem' }}>Máquina intervenida</label>

          {plantSectors.length > 0 && (
            <select
              style={{ width: '100%', padding: '0.6rem', borderColor: 'var(--border)', fontSize: '1rem', borderRadius: '4px', marginBottom: '0.75rem', backgroundColor: task.lock_machine ? '#e5e7eb' : 'white', opacity: task.lock_machine ? 0.7 : 1 }}
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              disabled={task.lock_machine}
            >
              <option value="">Todos los sectores...</option>
              {plantSectors.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}

          <select
            required
            style={{ width: '100%', padding: '0.6rem', borderColor: 'var(--border)', fontSize: '1rem', borderRadius: '4px', backgroundColor: task.lock_machine ? '#e5e7eb' : 'white', opacity: task.lock_machine ? 0.7 : 1 }}
            value={task.machine_id || ""}
            onChange={(e) => handleMachineChange(e.target.value)}
            disabled={task.lock_machine}
          >
            <option value="">{selectedSector ? `Máquinas de ${selectedSector}...` : "Buscar y seleccionar máquina..."}</option>
            {visibleMachines.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>

          <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '2px dashed #bcdcf9' }}>
            <h5 style={{ marginBottom: '1rem', color: 'var(--primary)', fontSize: '1rem', display: 'flex', justifyContent: 'space-between' }}>
              <span>Detalles complementarios para la OT</span>
              <span style={{ fontSize: '0.8rem', background: '#eef6fc', padding: '0.2rem 0.4rem', borderRadius: '4px', color: '#1d4ed8' }}>RPMT0002</span>
            </h5>

            <div className="form-group" style={{ marginTop: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label style={{ margin: 0, fontWeight: 600 }}>Naturaleza del mantenimiento</label>
                {selectedMachineObj && (getMachinePreventivoOptions(selectedMachineObj).length > 0) && (
                  <span style={{ fontSize: '0.78rem', color: '#0369a1', background: '#e0f2fe', padding: '0.15rem 0.45rem', borderRadius: '4px', fontWeight: 600 }}>
                    🛠️ Preventivos asignados
                  </span>
                )}
              </div>
              <select required value={task.nature || ""} onChange={(e) => handleNatureChange(e.target.value)}>
                <option value="">Seleccione...</option>
                {(() => {
                  const machinePreventivos = selectedMachineObj ? getMachinePreventivoOptions(selectedMachineObj) : [];

                  if (machinePreventivos.length > 0) {
                    const nonPreventive = natureTypes.filter(n => {
                      const nLow = n.toLowerCase();
                      if (nLow.includes('condicional')) return false;
                      return !nLow.includes('preventiv');
                    });
                    return (
                      <>
                        <optgroup label="🛠️ Preventivos asignados a este equipo">
                          {machinePreventivos.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </optgroup>
                        <optgroup label="📋 Otras naturalezas de trabajo">
                          <option value="Preventivo condicional">Preventivo condicional</option>
                          {nonPreventive.map(n => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </optgroup>
                      </>
                    );
                  }

                  // Default para máquinas sin plan específico
                  return natureTypes.map(n => <option key={n} value={n}>{n}</option>);
                })()}
              </select>
            </div>

            {/* Acceso y estado del Checklist Preventivo */}
            {(() => {
              const natureLower = (task.nature || '').toLowerCase();
              const isPreventivo = natureLower.includes('preventiv') && !natureLower.includes('condicional');
              if (!isPreventivo || !task.machine_id) return null;

              const isCompleted = !!task.checklist_completed;

              return (
                <div style={{
                  marginBottom: '1rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '6px',
                  border: isCompleted ? '1px solid #86efac' : '1px solid #fca5a5',
                  background: isCompleted ? '#f0fdf4' : '#fef2f2',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.75rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '1.3rem' }}>{isCompleted ? '✅' : '⚠️'}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', color: isCompleted ? '#166534' : '#991b1b' }}>
                        {isCompleted ? 'Checklist de Preventivo Completado (100%)' : 'Checklist de Preventivo Pendiente (Obligatorio)'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: isCompleted ? '#15803d' : '#b91c1c' }}>
                        {isCompleted 
                          ? (task.checklist_data?.horometro_valor ? `Horómetro registrado: ${task.checklist_data.horometro_valor} hs` : 'Todas las tareas verificadas y firmadas digitalmente.')
                          : 'Debe abrir el checklist y completar el 100% de las tareas para poder guardar.'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenChecklist && onOpenChecklist(index, task)}
                    style={{
                      background: isCompleted ? '#15803d' : '#dc2626',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0.45rem 0.9rem',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                    }}
                  >
                    <span>📋</span> {isCompleted ? 'Ver / Modificar Checklist' : 'Completar Checklist Ahora'}
                  </button>
                </div>
              );
            })()}

            {(() => {
              const natureLower = (task.nature || '').toLowerCase();
              const isDevRequired = natureLower.includes('falla') || natureLower.includes('inspeccion') || natureLower.includes('inspección');
              return (
                <div className="form-group">
                  <label style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <span>Desviación detectada {isDevRequired ? <span style={{ color: '#dc2626' }}>*</span> : <small style={{ color: '#64748b', fontWeight: 'normal' }}>(Opcional)</small>}</span>
                    {renderDictationBtn('deviation')}
                  </label>
                  <textarea required={isDevRequired} placeholder={isDevRequired ? "Detalle la falla o desviación detectada..." : "Detalle si hubo alguna desviación (opcional)..."} value={task.deviation || ""} onChange={(e) => handleChange('deviation', e.target.value)} style={{ borderColor: isDevRequired && !task.deviation?.trim() ? '#fca5a5' : undefined }} />
                </div>
              );
            })()}

            <div className="form-group">
              <label style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                Observaciones / tareas recomendadas
                {renderDictationBtn('observaciones')}
              </label>
              <textarea placeholder="Indique si hay tareas pendientes o recomendaciones..." value={task.observaciones || ""} onChange={(e) => handleChange('observaciones', e.target.value)} />
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label>Horas Hombre (HH) Totales: <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{getHHTotales()}</span></label>
            </div>

            <div className="form-group" style={{ background: '#fff3cd', borderColor: '#ffeeba', padding: '1rem', borderRadius: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: task.affects_availability ? '1rem' : 0 }}>
                <label style={{ margin: 0, fontWeight: 600, color: '#856404' }}>¿Afectó la Disponibilidad Productiva?</label>
                <label className="switch" style={{ position: 'relative', display: 'inline-block', width: '50px', height: '24px' }}>
                  <input
                    type="checkbox"
                    checked={task.affects_availability || false}
                    onChange={(e) => handleChange('affects_availability', e.target.checked)}
                    disabled={task.lock_start_out}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: task.affects_availability ? '#2196F3' : '#ccc', borderRadius: '34px',
                    transition: '.4s'
                  }}>
                    <span style={{
                      position: 'absolute', content: '""', height: '16px', width: '16px', left: '4px', bottom: '4px',
                      backgroundColor: 'white', transition: '.4s', borderRadius: '50%',
                      transform: task.affects_availability ? 'translateX(26px)' : 'none'
                    }}></span>
                  </span>
                </label>
              </div>
              
              {task.affects_availability && (
                <div style={{ borderTop: '1px solid #ffeeba', paddingTop: '1rem' }}>
                  <strong style={{ display: 'block', marginBottom: '0.5rem', color: '#856404' }}>Registro de Parada:</strong>
                  
                  <div className="grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                      <label style={{ fontSize: '0.9rem', color: '#856404', display: 'block', marginBottom: '0.25rem', opacity: task.lock_start_out ? 0.7 : 1 }}>
                        Fecha de inicio {task.lock_start_out ? <small>(Bloqueado)</small> : task.final_state === 'Funcional' ? <small>(Opcional, se busca auto.)</small> : ''}
                      </label>
                      <input type="date" required={task.final_state === 'No Funcional' && !task.lock_start_out} disabled={task.lock_start_out} style={{ width: '100%', padding: '0.6rem', fontSize: '1rem', borderRadius: '4px', border: '1px solid #d1d5db', backgroundColor: task.lock_start_out ? '#e5e7eb' : 'white', opacity: task.lock_start_out ? 0.7 : 1 }} value={task.start_out_date || ""} onChange={(e) => handleChange('start_out_date', e.target.value)} />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.9rem', color: '#856404', display: 'block', marginBottom: '0.25rem', opacity: task.final_state === 'No Funcional' ? 0.5 : 1 }}>
                        Fecha de fin {task.final_state === 'Funcional' ? '*' : ''}
                      </label>
                      <input type="date" required={task.final_state === 'Funcional'} disabled={task.final_state === 'No Funcional'} style={{ width: '100%', padding: '0.6rem', fontSize: '1rem', borderRadius: '4px', border: '1px solid #d1d5db', backgroundColor: task.final_state === 'No Funcional' ? '#e5e7eb' : 'white', opacity: task.final_state === 'No Funcional' ? 0.6 : 1 }} value={task.end_out_date || ""} onChange={(e) => handleChange('end_out_date', e.target.value)} />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.9rem', color: '#856404', opacity: task.lock_start_out ? 0.7 : 1 }}>Hora de inicio</label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '100%' }}>
                        <select required={task.final_state === 'No Funcional' && !task.lock_start_out} disabled={task.lock_start_out} style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem', backgroundColor: task.lock_start_out ? '#e5e7eb' : 'white', opacity: task.lock_start_out ? 0.7 : 1 }} value={task.start_out_h || ""} onChange={(e) => handleChange('start_out_h', e.target.value)}>
                          {optH.map(h => <option key={`soh_${h}`} value={h}>{h === "" ? "HH" : h}</option>)}
                        </select>
                        <b style={{ fontSize: '1.2rem', color: task.lock_start_out ? '#9ca3af' : 'black' }}>:</b>
                        <select required={task.final_state === 'No Funcional' && !task.lock_start_out} disabled={task.lock_start_out} style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem', backgroundColor: task.lock_start_out ? '#e5e7eb' : 'white', opacity: task.lock_start_out ? 0.7 : 1 }} value={task.start_out_m || ""} onChange={(e) => handleChange('start_out_m', e.target.value)}>
                          {getOptM(task.start_out_m).map(m => <option key={`som_${m}`} value={m}>{m === "" ? "MM" : m}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize: '0.9rem', color: '#856404', opacity: task.final_state === 'No Funcional' ? 0.5 : 1 }}>
                        Hora de fin {task.final_state === 'Funcional' ? '*' : '(Opcional)'}
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '100%' }}>
                        <select required={task.final_state === 'Funcional'} style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem', backgroundColor: task.final_state === 'No Funcional' ? '#e5e7eb' : 'white', opacity: task.final_state === 'No Funcional' ? 0.6 : 1 }} value={task.end_out_h || ""} onChange={(e) => handleChange('end_out_h', e.target.value)} disabled={task.final_state === 'No Funcional'}>
                          {getDowntimeEndOptions().map(h => <option key={`eoh_${h}`} value={h}>{h === "" ? "HH" : h}</option>)}
                        </select>
                        <b style={{ fontSize: '1.2rem', color: task.final_state === 'No Funcional' ? '#9ca3af' : 'black' }}>:</b>
                        <select required={task.final_state === 'Funcional'} style={{ flex: 1, padding: '0.6rem', textAlign: 'center', fontSize: '1.1rem', backgroundColor: task.final_state === 'No Funcional' ? '#e5e7eb' : 'white', opacity: task.final_state === 'No Funcional' ? 0.6 : 1 }} value={task.end_out_m || ""} onChange={(e) => handleChange('end_out_m', e.target.value)} disabled={task.final_state === 'No Funcional'}>
                          {getOptM(task.end_out_m).map(m => <option key={`eom_${m}`} value={m}>{m === "" ? "MM" : m}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  {task.start_out_date && task.end_out_date && task.end_out_h && task.machine_id && (
                    <div style={{ marginTop: '0.5rem', marginBottom: '1rem', background: '#e0f2fe', padding: '0.75rem', borderRadius: '4px', border: '1px solid #bae6fd' }}>
                      <label style={{ margin: 0, fontSize: '0.95rem', color: '#0369a1' }}>
                        Tiempo de parada neto: <span style={{ fontWeight: 700, color: '#0284c7' }}>{getDowntimeDuration()}</span>
                      </label>
                    </div>
                  )}


                  {isDruidsRAM && (
                    <div style={{ marginTop: '1rem', borderTop: '1px solid #ffeeba', paddingTop: '1rem' }}>
                      <strong style={{ display: 'block', marginBottom: '0.5rem', color: '#856404' }}>Líneas afectadas (DRUIDS01):</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', fontWeight: 600, color: '#b45309' }}>
                          <input 
                            type="checkbox" 
                            checked={task.affected_lines?.includes('Todo el equipo completo') || false} 
                            onChange={(e) => {
                              if (e.target.checked) {
                                handleChange('affected_lines', ['Todo el equipo completo']);
                              } else {
                                handleChange('affected_lines', []);
                              }
                            }} 
                          /> Todo el equipo completo
                        </label>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map(num => (
                          <label key={`linea_${num}`} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer', color: '#856404' }}>
                            <input 
                              type="checkbox" 
                              checked={task.affected_lines?.includes(`Línea ${num}`) || false} 
                              onChange={(e) => {
                                const current = task.affected_lines || [];
                                let newLines = current.filter(l => l !== 'Todo el equipo completo');
                                if (e.target.checked) {
                                  newLines.push(`Línea ${num}`);
                                } else {
                                  newLines = newLines.filter(l => l !== `Línea ${num}`);
                                }
                                handleChange('affected_lines', newLines);
                              }} 
                            /> Línea {num}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="form-group" style={{ marginTop: '1.5rem' }}>
              <label style={{ fontWeight: 600 }}>Estado final de la máquina</label>
              <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.75rem' }}>
                <label style={{ cursor: 'pointer' }}><input type="radio" name={"estado_" + index} value="Funcional" checked={task.final_state === 'Funcional' || !task.final_state} onChange={(e) => handleChange('final_state', e.target.value)} /> Funcional</label>
                <label style={{ cursor: 'pointer' }}>
                  <input type="radio" name={"estado_" + index} value="No Funcional" checked={task.final_state === 'No Funcional'} onChange={(e) => {
                    updateTask(index, { ...task, final_state: 'No Funcional', end_out_h: '', end_out_m: '00' });
                  }} /> No Funcional
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {isEdilicio && (
        <div style={{ background: '#f0fdf4', padding: '1.25rem', borderRadius: '6px', marginBottom: '1rem', border: '1px solid #bbf7d0' }}>
          <label style={{ color: '#15803d', fontWeight: 700, display: 'block', marginBottom: '0.5rem', fontSize: '1.05rem' }}>Categoría edilicio / varios</label>
          <select required style={{ width: '100%', padding: '0.6rem', borderColor: 'var(--border)', fontSize: '1rem', borderRadius: '4px' }} value={task.category || ""} onChange={(e) => handleChange('category', e.target.value)}>
            <option value="">Seleccione categoría...</option>
            {filteredBuildingCategories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}

      {isAusentismo && (
        <div style={{ background: '#fff1f2', padding: '1.25rem', borderRadius: '6px', marginBottom: '1rem', border: '1px solid #fecdd3' }}>
          <label style={{ color: '#be123c', fontWeight: 700, display: 'block', marginBottom: '0.5rem', fontSize: '1.05rem' }}>Motivo ausentismo / no productivo</label>
          <select required style={{ width: '100%', padding: '0.6rem', borderColor: 'var(--border)', fontSize: '1rem', borderRadius: '4px' }} value={task.category || ""} onChange={(e) => handleChange('category', e.target.value)}>
            <option value="">Seleccione motivo...</option>
            {absenceReasons.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}
