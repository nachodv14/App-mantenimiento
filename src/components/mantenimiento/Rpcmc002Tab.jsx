"use client";

import { useState, useEffect } from 'react';

export default function Rpcmc002Tab({ plant }) {
  const [instruments, setInstruments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('activos'); // 'activos' | 'bajas' | 'todos'
  const [filterVencimiento, setFilterVencimiento] = useState('todos'); // 'todos' | 'vencidos' | 'por_vencer' | 'no_vencidos'

  // Modal Crear / Editar Instrumento
  const [modalOpen, setModalOpen] = useState(false);
  const [editingInst, setEditingInst] = useState(null);
  const [formData, setFormData] = useState({
    descripcion: '',
    codigo: '',
    responsable: '',
    nave_ubicacion: '',
    fecha_emision: '',
    fecha_vencimiento: '',
    operario: '',
    observaciones: ''
  });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  // Edición rápida inline de observaciones
  const [inlineObs, setInlineObs] = useState({});
  const [savingObsId, setSavingObsId] = useState(null);

  const fetchInstruments = async () => {
    if (!plant) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/rpcmc002?plant=${plant}&estado=${filterStatus}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.instruments) {
        setInstruments(data.instruments);
        const obsMap = {};
        data.instruments.forEach(item => {
          obsMap[item.id] = item.observaciones || '';
        });
        setInlineObs(obsMap);
      }
    } catch (e) {
      console.error('Error fetching RPCMC002 instruments:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstruments();
  }, [plant, filterStatus]);

  const handleOpenNew = () => {
    setEditingInst(null);
    setFormData({
      descripcion: '',
      codigo: '',
      responsable: '',
      nave_ubicacion: '',
      fecha_emision: new Date().toISOString().slice(0, 10),
      fecha_vencimiento: '',
      operario: '',
      observaciones: ''
    });
    setModalError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (inst) => {
    setEditingInst(inst);
    setFormData({
      descripcion: inst.descripcion || '',
      codigo: inst.codigo || '',
      responsable: inst.responsable || '',
      nave_ubicacion: inst.nave_ubicacion || '',
      fecha_emision: inst.fecha_emision || '',
      fecha_vencimiento: inst.fecha_vencimiento || '',
      operario: inst.operario || '',
      observaciones: inst.observaciones || ''
    });
    setModalError('');
    setModalOpen(true);
  };

  const handleSubmitModal = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!formData.descripcion.trim()) {
      setModalError('La descripción del instrumento es obligatoria.');
      return;
    }

    setSaving(true);
    try {
      const url = '/api/rpcmc002';
      const method = editingInst ? 'PUT' : 'POST';
      const payload = {
        ...formData,
        plant,
        ...(editingInst ? { id: editingInst.id } : {})
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar el instrumento');
      }

      setModalOpen(false);
      fetchInstruments();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBaja = async (inst) => {
    const isActivo = inst.activo;
    const actionText = isActivo ? 'dar de BAJA' : 'REACTIVAR';
    if (!confirm(`¿Está seguro de que desea ${actionText} el instrumento "${inst.descripcion}"?`)) {
      return;
    }

    try {
      const res = await fetch('/api/rpcmc002', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: inst.id,
          activo: !isActivo
        })
      });
      if (res.ok) {
        fetchInstruments();
      } else {
        const d = await res.json();
        alert(d.error || 'Error al cambiar estado');
      }
    } catch (e) {
      console.error(e);
      alert('Error de conexión');
    }
  };

  const handleSaveInlineObs = async (id) => {
    setSavingObsId(id);
    try {
      const res = await fetch('/api/rpcmc002', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          observaciones: inlineObs[id] || ''
        })
      });
      if (res.ok) {
        setInstruments(prev => prev.map(item => item.id === id ? { ...item, observaciones: inlineObs[id] || '' } : item));
      }
    } catch (e) {
      console.error('Error guardando observaciones:', e);
    } finally {
      setSavingObsId(null);
    }
  };

  // Filtrado de instrumentos
  const filteredInstruments = instruments.filter(inst => {
    // 1. Búsqueda de texto
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const match = (inst.descripcion && inst.descripcion.toLowerCase().includes(q)) ||
        (inst.codigo && inst.codigo.toLowerCase().includes(q)) ||
        (inst.responsable && inst.responsable.toLowerCase().includes(q)) ||
        (inst.nave_ubicacion && inst.nave_ubicacion.toLowerCase().includes(q)) ||
        (inst.operario && inst.operario.toLowerCase().includes(q)) ||
        (inst.observaciones && inst.observaciones.toLowerCase().includes(q));
      if (!match) return false;
    }

    // 2. Filtro de vencimiento
    if (filterVencimiento === 'vencidos') return inst.estado_calculado === 'VENCIDO';
    if (filterVencimiento === 'por_vencer') return inst.estado_calculado === 'POR VENCER';
    if (filterVencimiento === 'no_vencidos') return inst.estado_calculado === 'NO VENCIDO';

    return true;
  });

  const countVencidos = instruments.filter(i => i.activo && i.estado_calculado === 'VENCIDO').length;
  const countPorVencer = instruments.filter(i => i.activo && i.estado_calculado === 'POR VENCER').length;
  const countNoVencidos = instruments.filter(i => i.activo && i.estado_calculado === 'NO VENCIDO').length;

  const renderBadgeEstado = (estado, dias) => {
    if (estado === 'VENCIDO') {
      return (
        <span style={{ background: '#dc2626', color: '#fff', padding: '0.3rem 0.6rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.02em', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          ⛔ VENCIDO {dias !== null ? `(${Math.abs(dias)}d)` : ''}
        </span>
      );
    }
    if (estado === 'POR VENCER') {
      return (
        <span style={{ background: '#eab308', color: '#713f12', padding: '0.3rem 0.6rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.02em', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          ⚠️ POR VENCER ({dias}d)
        </span>
      );
    }
    if (estado === 'NO VENCIDO') {
      return (
        <span style={{ background: '#16a34a', color: '#fff', padding: '0.3rem 0.6rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.02em', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          ✓ NO VENCIDO
        </span>
      );
    }
    return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>—</span>;
  };

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dateStr;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Cabecera y Resumen de Estado */}
      <div className="card" style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', border: '1px solid #cbd5e1' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <div>
            <h2 style={{ margin: '0 0 0.35rem 0', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.35rem' }}>
              📐 RPCMC002 — Instrumentos de Medición Liberadores
            </h2>
            <span style={{ fontSize: '0.9rem', color: '#64748b' }}>
              Planta: <strong>{plant}</strong> | Seguimiento metrológico, vigencia de calibración y asignación de instrumentos
            </span>
          </div>

          <button
            onClick={handleOpenNew}
            style={{
              background: '#0284c7',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.65rem 1.25rem',
              fontWeight: 700,
              fontSize: '0.92rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 2px 4px rgba(2, 132, 199, 0.3)'
            }}
          >
            ➕ Nuevo Instrumento
          </button>
        </div>

        {/* Tarjetas resumen de vencimiento */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '0.85rem 1rem', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: '#065f46', fontWeight: 600, textTransform: 'uppercase' }}>No Vencidos</span>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#16a34a' }}>{countNoVencidos}</div>
            </div>
            <span style={{ fontSize: '1.8rem' }}>🟢</span>
          </div>

          <div style={{ background: '#fefce8', border: '1px solid #fef08a', padding: '0.85rem 1rem', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: '#854d0e', fontWeight: 600, textTransform: 'uppercase' }}>Por Vencer (≤ 10 días)</span>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ca8a04' }}>{countPorVencer}</div>
            </div>
            <span style={{ fontSize: '1.8rem' }}>🟡</span>
          </div>

          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '0.85rem 1rem', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: '#991b1b', fontWeight: 600, textTransform: 'uppercase' }}>Vencidos</span>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#dc2626' }}>{countVencidos}</div>
            </div>
            <span style={{ fontSize: '1.8rem' }}>🔴</span>
          </div>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="card" style={{ padding: '0.85rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
          <input
            type="text"
            placeholder="🔍 Buscar por descripción, código, responsable, operario o nave..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ minWidth: '280px', flex: 1, padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.88rem' }}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>Vigencia:</label>
            <select
              value={filterVencimiento}
              onChange={e => setFilterVencimiento(e.target.value)}
              style={{ padding: '0.45rem 0.65rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.85rem' }}
            >
              <option value="todos">Todos los estados</option>
              <option value="no_vencidos">Solo No Vencidos</option>
              <option value="por_vencer">Solo Por Vencer (≤ 10 días)</option>
              <option value="vencidos">Solo Vencidos</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>Filtro:</label>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              style={{ padding: '0.45rem 0.65rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.85rem' }}
            >
              <option value="activos">Activos</option>
              <option value="bajas">Dados de baja</option>
              <option value="todos">Todos (Activos + Bajas)</option>
            </select>
          </div>
        </div>

        <button
          onClick={fetchInstruments}
          style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '0.45rem 0.75rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}
        >
          🔄 Actualizar
        </button>
      </div>

      {/* Tabla RPCMC002 */}
      <div className="card" style={{ padding: 0, overflowX: 'auto', maxHeight: '72vh', overflowY: 'auto', border: '1px solid #cbd5e1' }}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left', fontSize: '0.86rem' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
            <tr style={{ background: '#dcfce7', color: '#14532d', borderBottom: '2px solid #86efac' }}>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, minWidth: '220px' }}>DESCRIPCION</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, textAlign: 'center', minWidth: '95px' }}>CODIGO</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, minWidth: '120px' }}>RESPONSABLE</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, minWidth: '130px' }}>NAVE-UBICACION</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, textAlign: 'center', minWidth: '100px' }}>EMISION</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, textAlign: 'center', minWidth: '105px' }}>VENCIMIENTO</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, textAlign: 'center', minWidth: '135px' }}>ESTADO</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, minWidth: '140px' }}>OPERARIO</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, minWidth: '220px' }}>OBSERVACIONES</th>
              <th style={{ padding: '0.75rem 0.85rem', fontWeight: 800, textAlign: 'center', minWidth: '110px' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="10" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  Cargando instrumentos de medición...
                </td>
              </tr>
            ) : filteredInstruments.length === 0 ? (
              <tr>
                <td colSpan="10" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  No se encontraron instrumentos registrados para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filteredInstruments.map((inst, idx) => {
                const isBaja = !inst.activo;
                const rowBg = isBaja
                  ? '#f3f4f6'
                  : inst.estado_calculado === 'VENCIDO'
                  ? '#fef2f2'
                  : inst.estado_calculado === 'POR VENCER'
                  ? '#fefce8'
                  : idx % 2 === 0 ? '#ffffff' : '#f8fafc';

                return (
                  <tr
                    key={inst.id}
                    style={{
                      background: rowBg,
                      borderBottom: '1px solid #e2e8f0',
                      opacity: isBaja ? 0.65 : 1
                    }}
                  >
                    <td style={{ padding: '0.75rem 0.85rem', fontWeight: 700, color: isBaja ? '#64748b' : '#0f172a' }}>
                      {inst.descripcion}
                      {isBaja && (
                        <span style={{ marginLeft: '0.5rem', background: '#e2e8f0', color: '#475569', fontSize: '0.7rem', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: 800 }}>
                          DADO DE BAJA
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', textAlign: 'center', fontFamily: 'monospace', fontWeight: 600, color: '#334155' }}>
                      {inst.codigo || <span style={{ color: '#94a3b8' }}>sin datos</span>}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', color: '#334155' }}>
                      {inst.responsable || '—'}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', color: '#334155' }}>
                      {inst.nave_ubicacion || '—'}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', textAlign: 'center', color: '#475569', whiteSpace: 'nowrap' }}>
                      {formatDateDisplay(inst.fecha_emision)}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', textAlign: 'center', fontWeight: 700, color: inst.estado_calculado === 'VENCIDO' ? '#dc2626' : '#1e293b', whiteSpace: 'nowrap' }}>
                      {formatDateDisplay(inst.fecha_vencimiento)}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', textAlign: 'center' }}>
                      {renderBadgeEstado(inst.estado_calculado, inst.dias_restantes)}
                    </td>
                    <td style={{ padding: '0.75rem 0.85rem', color: '#334155' }}>
                      {inst.operario || '—'}
                    </td>
                    <td style={{ padding: '0.5rem 0.85rem' }}>
                      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder="Observaciones..."
                          value={inlineObs[inst.id] !== undefined ? inlineObs[inst.id] : (inst.observaciones || '')}
                          onChange={e => setInlineObs({ ...inlineObs, [inst.id]: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '0.35rem 0.5rem',
                            border: '1px solid #cbd5e1',
                            borderRadius: '4px',
                            fontSize: '0.82rem',
                            background: '#fff'
                          }}
                        />
                        {(inlineObs[inst.id] !== undefined && inlineObs[inst.id] !== (inst.observaciones || '')) && (
                          <button
                            onClick={() => handleSaveInlineObs(inst.id)}
                            disabled={savingObsId === inst.id}
                            style={{
                              background: '#10b981',
                              color: '#fff',
                              border: 'none',
                              padding: '0.35rem 0.55rem',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '0.75rem',
                              fontWeight: 700
                            }}
                            title="Guardar observaciones"
                          >
                            {savingObsId === inst.id ? '...' : '💾'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '0.5rem 0.85rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center' }}>
                        <button
                          onClick={() => handleOpenEdit(inst)}
                          style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '0.25rem 0.5rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
                          title="Editar instrumento"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleToggleBaja(inst)}
                          style={{
                            background: isBaja ? '#dcfce7' : '#fee2e2',
                            border: `1px solid ${isBaja ? '#86efac' : '#fca5a5'}`,
                            color: isBaja ? '#166534' : '#991b1b',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            fontWeight: 700
                          }}
                          title={isBaja ? "Reactivar instrumento" : "Dar de baja instrumento"}
                        >
                          {isBaja ? '♻️' : '🗑️'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL CREAR / EDITAR INSTRUMENTO */}
      {modalOpen && (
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
            maxWidth: '560px',
            width: '100%',
            padding: '1.75rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            maxHeight: '92vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>
                {editingInst ? '✏️ Editar Instrumento (RPCMC002)' : '➕ Nuevo Instrumento (RPCMC002)'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            {modalError && (
              <div style={{ background: '#fee2e2', color: '#dc2626', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.9rem' }}>
                {modalError}
              </div>
            )}

            <form onSubmit={handleSubmitModal}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                  Planta Asignada
                </label>
                <input
                  type="text"
                  disabled
                  value={plant}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f1f5f9', fontWeight: 700, color: '#334155' }}
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                  Descripción del Instrumento <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: CINTA METRICA 5 METROS, BALANZA AHS- 7.5TN..."
                  value={formData.descripcion}
                  onChange={e => setFormData({ ...formData, descripcion: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                    Código Asociado
                  </label>
                  <input
                    type="text"
                    value={formData.codigo}
                    onChange={e => setFormData({ ...formData, codigo: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                    Responsable
                  </label>
                  <input
                    type="text"
                    value={formData.responsable}
                    onChange={e => setFormData({ ...formData, responsable: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                    Nave / Ubicación
                  </label>
                  <input
                    type="text"
                    value={formData.nave_ubicacion}
                    onChange={e => setFormData({ ...formData, nave_ubicacion: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                    Operario que usará el instrumento
                  </label>
                  <input
                    type="text"
                    value={formData.operario}
                    onChange={e => setFormData({ ...formData, operario: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                    Fecha de Emisión
                  </label>
                  <input
                    type="date"
                    value={formData.fecha_emision}
                    onChange={e => setFormData({ ...formData, fecha_emision: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                    Fecha de Vencimiento <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.fecha_vencimiento}
                    onChange={e => setFormData({ ...formData, fecha_vencimiento: e.target.value })}
                    style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                  Observaciones
                </label>
                <textarea
                  rows="2"
                  placeholder="Detalles sobre el estado, calibración, precintos..."
                  value={formData.observaciones}
                  onChange={e => setFormData({ ...formData, observaciones: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={{ padding: '0.6rem 1.25rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ padding: '0.6rem 1.5rem', borderRadius: '6px', border: 'none', background: '#0284c7', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
                >
                  {saving ? 'Guardando...' : (editingInst ? 'Guardar Cambios' : 'Registrar Instrumento')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

