"use client";

import { useState, useEffect } from "react";
import { getMachineCode } from "@/lib/mantenimientoCatalogo";
import ChecklistEditorModal from "./ChecklistEditorModal";

export default function MaintenanceProgramsAdmin() {
  const [plantsList, setPlantsList] = useState([]);
  const [machines, setMachines] = useState([]);
  const [programas, setProgramas] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [selectedPlant, setSelectedPlant] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedMachines, setExpandedMachines] = useState({});

  // Modal Checklist
  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [checklistProg, setChecklistProg] = useState(null);

  // Modal para Crear / Editar Programa
  const [showModal, setShowModal] = useState(false);
  const [editingProg, setEditingProg] = useState(null); // null = nuevo
  const [targetMachine, setTargetMachine] = useState(null); // Máquina a la que se le asigna
  const [formData, setFormData] = useState({
    codigo_maquina: "",
    nombre_equipo: "",
    tipo_mantenimiento: "PREVENTIVO",
    frecuencia: "MENSUAL",
    nro_registro: "",
    nombre_tarea: ""
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const FRECUENCIAS = [
    "DIARIO",
    "SEMANAL",
    "QUINCENAL",
    "MENSUAL",
    "TRIMESTRAL",
    "SEMESTRAL",
    "ANUAL",
    "200 HS",
    "250 HS",
    "400 HS",
    "1000 HS",
    "2000 HS",
    "3000 HS",
    "8000 HS"
  ];

  useEffect(() => {
    fetchPlants();
    fetchData();
  }, []);

  const fetchPlants = async () => {
    try {
      const res = await fetch("/api/admin/dictionaries/plants");
      const json = await res.json();
      if (json.data) {
        const list = json.data.map(p => p.name);
        setPlantsList(list);
        if (list.length > 0 && !selectedPlant) {
          setSelectedPlant(list[0]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/programas-mantenimiento");
      const json = await res.json();
      if (json.success) {
        setMachines(json.machines || []);
        setProgramas(json.programas || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Toggle de acordeón de una máquina
  const toggleExpand = (machineId) => {
    setExpandedMachines(prev => ({
      ...prev,
      [machineId]: !prev[machineId]
    }));
  };

  // Expandir todas / colapsar todas
  const toggleAll = (expand) => {
    const next = {};
    filteredMachines.forEach(m => {
      next[m.id] = expand;
    });
    setExpandedMachines(next);
  };

  // Mapear programas a cada máquina
  const getProgramasForMachine = (m) => {
    const code = getMachineCode(m.name) || (m.name ? m.name.split(" ")[0].toUpperCase() : "");
    return programas.filter(p => {
      const pCode = (p.codigo_maquina || "").toUpperCase();
      return pCode === code || (code && pCode === code) || (p.nombre_equipo && p.nombre_equipo.toUpperCase() === m.name.toUpperCase());
    });
  };

  // Abrir modal de creación para una máquina
  const openNewModal = (m) => {
    const code = getMachineCode(m.name) || (m.name ? m.name.split(" ")[0] : "");
    setEditingProg(null);
    setTargetMachine(m);
    setFormData({
      codigo_maquina: code,
      nombre_equipo: m.name,
      tipo_mantenimiento: "PREVENTIVO",
      frecuencia: "MENSUAL",
      nro_registro: "",
      nombre_tarea: ""
    });
    setErrorMsg("");
    setShowModal(true);
  };

  // Abrir modal de edición
  const openEditModal = (prog, m) => {
    setEditingProg(prog);
    setTargetMachine(m);
    setFormData({
      codigo_maquina: prog.codigo_maquina,
      nombre_equipo: prog.nombre_equipo || m.name,
      tipo_mantenimiento: prog.tipo_mantenimiento,
      frecuencia: prog.frecuencia,
      nro_registro: prog.nro_registro,
      nombre_tarea: prog.nombre_tarea || ""
    });
    setErrorMsg("");
    setShowModal(true);
  };

  // Guardar (Crear o Editar)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSaving(true);
    try {
      const url = editingProg 
        ? `/api/admin/programas-mantenimiento/${editingProg.id_programa}` 
        : `/api/admin/programas-mantenimiento`;
      const method = editingProg ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setShowModal(false);
        await fetchData();
        // Asegurar que la máquina quede desplegada
        if (targetMachine) {
          setExpandedMachines(prev => ({ ...prev, [targetMachine.id]: true }));
        }
      } else {
        setErrorMsg(json.error || "Error al guardar el programa");
      }
    } catch (e) {
      setErrorMsg("Error de conexión al guardar");
    } finally {
      setSaving(false);
    }
  };

  // Eliminar un programa
  const handleDelete = async (prog, m) => {
    const confirmDelete = window.confirm(
      `¿Estás seguro de que deseas eliminar este mantenimiento?\n\n` +
      `Máquina: ${m.name}\n` +
      `Tipo: ${prog.tipo_mantenimiento}\n` +
      `Frecuencia: ${prog.frecuencia}\n` +
      `Registro: ${prog.nro_registro}`
    );
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/admin/programas-mantenimiento/${prog.id_programa}`, {
        method: "DELETE"
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await fetchData();
      } else {
        alert(json.error || "Error al eliminar el programa");
      }
    } catch (e) {
      alert("Error de conexión al eliminar");
    }
  };

  // Máquinas filtradas
  const filteredMachines = machines.filter(m => {
    const matchPlant = selectedPlant ? m.plant === selectedPlant : true;
    const matchSearch = searchTerm 
      ? m.name.toLowerCase().includes(searchTerm.toLowerCase()) || (m.sector && m.sector.toLowerCase().includes(searchTerm.toLowerCase()))
      : true;
    return matchPlant && matchSearch;
  });

  if (loading) {
    return <div style={{ padding: "2rem", textAlign: "center" }}>Cargando programas de mantenimiento...</div>;
  }

  return (
    <div>
      {/* Header y descripción */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h3 style={{ margin: "0 0 0.25rem 0", color: "#1e293b", fontSize: "1.3rem" }}>
            📋 Programas de Mantenimiento por Máquina
          </h3>
          <p style={{ margin: 0, fontSize: "0.88rem", color: "#64748b" }}>
            Visualiza, edita frecuencias o nros. de registro, y agrega o elimina mantenimientos preventivos y autónomos.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            onClick={() => toggleAll(true)}
            className="btn"
            style={{ padding: "0.45rem 0.85rem", background: "#f8fafc", border: "1px solid #cbd5e1", fontSize: "0.85rem", cursor: "pointer", borderRadius: "6px" }}
          >
            🔽 Desplegar todas
          </button>
          <button
            onClick={() => toggleAll(false)}
            className="btn"
            style={{ padding: "0.45rem 0.85rem", background: "#f8fafc", border: "1px solid #cbd5e1", fontSize: "0.85rem", cursor: "pointer", borderRadius: "6px" }}
          >
            🔼 Colapsar todas
          </button>
        </div>
      </div>

      {/* Selector de Planta y Buscador */}
      <div className="card" style={{ padding: "1.25rem", marginBottom: "1.5rem", background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ minWidth: "220px" }}>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem" }}>
              🏭 Seleccionar Planta:
            </label>
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              {plantsList.map(p => (
                <button
                  key={p}
                  onClick={() => setSelectedPlant(p)}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "6px",
                    border: selectedPlant === p ? "2px solid #0284c7" : "1px solid #cbd5e1",
                    background: selectedPlant === p ? "#0284c7" : "#ffffff",
                    color: selectedPlant === p ? "#ffffff" : "#334155",
                    fontWeight: 700,
                    fontSize: "0.88rem",
                    cursor: "pointer",
                    transition: "all 0.15s"
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, minWidth: "240px" }}>
            <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem" }}>
              🔍 Buscar máquina o sector:
            </label>
            <input
              type="text"
              placeholder="Ej: Puente Grúa, B01, Compresor..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              style={{ width: "100%", padding: "0.5rem 0.75rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.9rem" }}
            />
          </div>
        </div>
      </div>

      {/* Lista de Máquinas con Acordeón */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {filteredMachines.length === 0 ? (
          <div className="card" style={{ padding: "2.5rem", textAlign: "center", color: "#64748b", background: "#f8fafc" }}>
            No se encontraron máquinas para la planta <strong>{selectedPlant}</strong> con el filtro ingresado.
          </div>
        ) : (
          filteredMachines.map(m => {
            const isExpanded = !!expandedMachines[m.id];
            const progs = getProgramasForMachine(m);
            const countPreventivos = progs.filter(p => p.tipo_mantenimiento === "PREVENTIVO").length;
            const countAutonomos = progs.filter(p => p.tipo_mantenimiento === "AUTONOMO").length;

            return (
              <div
                key={m.id}
                style={{
                  border: isExpanded ? "1px solid #94a3b8" : "1px solid #e2e8f0",
                  borderRadius: "8px",
                  background: "#ffffff",
                  overflow: "hidden",
                  boxShadow: isExpanded ? "0 4px 6px -1px rgba(0, 0, 0, 0.05)" : "none",
                  transition: "all 0.2s"
                }}
              >
                {/* Cabecera del Acordeón (Clic para abrir/cerrar) */}
                <div
                  onClick={() => toggleExpand(m.id)}
                  style={{
                    padding: "0.85rem 1.25rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                    background: isExpanded ? "#f8fafc" : "#ffffff",
                    userSelect: "none",
                    borderBottom: isExpanded ? "1px solid #e2e8f0" : "none"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                    <span style={{ fontSize: "1.1rem", color: "#64748b" }}>
                      {isExpanded ? "📂" : "📁"}
                    </span>
                    <div>
                      <span style={{ fontWeight: 700, fontSize: "0.98rem", color: "#0f172a" }}>
                        {m.name}
                      </span>
                      {m.sector && (
                        <span style={{ marginLeft: "0.6rem", fontSize: "0.8rem", color: "#64748b", background: "#f1f5f9", padding: "0.15rem 0.45rem", borderRadius: "4px" }}>
                          Sector: {m.sector}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    {/* Badges de conteo */}
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <span style={{ fontSize: "0.78rem", background: countPreventivos > 0 ? "#dcfce7" : "#f1f5f9", color: countPreventivos > 0 ? "#166534" : "#94a3b8", fontWeight: 700, padding: "0.2rem 0.55rem", borderRadius: "12px", border: countPreventivos > 0 ? "1px solid #bbf7d0" : "1px solid #e2e8f0" }}>
                        🛡️ {countPreventivos} Prev.
                      </span>
                      <span style={{ fontSize: "0.78rem", background: countAutonomos > 0 ? "#e0f2fe" : "#f1f5f9", color: countAutonomos > 0 ? "#0369a1" : "#94a3b8", fontWeight: 700, padding: "0.2rem 0.55rem", borderRadius: "12px", border: countAutonomos > 0 ? "1px solid #bae6fd" : "1px solid #e2e8f0" }}>
                        ⚙️ {countAutonomos} Autón.
                      </span>
                    </div>

                    <span style={{ fontSize: "0.9rem", color: "#64748b", marginLeft: "0.5rem" }}>
                      {isExpanded ? "▲" : "▼"}
                    </span>
                  </div>
                </div>

                {/* Contenido Desplegable: Lista de Mantenimientos Asignados */}
                {isExpanded && (
                  <div style={{ padding: "1.25rem", background: "#fafafa" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                      <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#334155" }}>
                        Mantenimientos configurados ({progs.length}):
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openNewModal(m);
                        }}
                        style={{
                          padding: "0.35rem 0.75rem",
                          borderRadius: "6px",
                          background: "#0284c7",
                          color: "#ffffff",
                          border: "none",
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.3rem"
                        }}
                      >
                        + Agregar Mantenimiento
                      </button>
                    </div>

                    {progs.length === 0 ? (
                      <div style={{ padding: "1.5rem", textAlign: "center", background: "#ffffff", border: "1px dashed #cbd5e1", borderRadius: "6px", color: "#64748b", fontSize: "0.88rem" }}>
                        Esta máquina aún no tiene preventivos ni autónomos definidos en el catálogo.
                        <div style={{ marginTop: "0.5rem" }}>
                          <button
                            onClick={() => openNewModal(m)}
                            style={{ padding: "0.3rem 0.7rem", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", fontSize: "0.8rem", cursor: "pointer", fontWeight: 600 }}
                          >
                            + Asignar primer programa
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", background: "#ffffff", borderRadius: "6px", overflow: "hidden", border: "1px solid #e2e8f0" }}>
                          <thead>
                            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left", fontSize: "0.8rem", color: "#64748b" }}>
                              <th style={{ padding: "0.6rem 0.85rem" }}>TIPO</th>
                              <th style={{ padding: "0.6rem 0.85rem" }}>FRECUENCIA</th>
                              <th style={{ padding: "0.6rem 0.85rem" }}>NRO. DE REGISTRO</th>
                              <th style={{ padding: "0.6rem 0.85rem" }}>DESCRIPCIÓN / TAREA</th>
                              <th style={{ padding: "0.6rem 0.85rem", textAlign: "right" }}>ACCIONES</th>
                            </tr>
                          </thead>
                          <tbody>
                            {progs.map(p => {
                              const isPrev = p.tipo_mantenimiento === "PREVENTIVO";
                              return (
                                <tr key={p.id_programa} style={{ borderBottom: "1px solid #f1f5f9", fontSize: "0.88rem" }}>
                                  <td style={{ padding: "0.65rem 0.85rem" }}>
                                    <span style={{
                                      fontSize: "0.75rem",
                                      fontWeight: 700,
                                      padding: "0.2rem 0.55rem",
                                      borderRadius: "4px",
                                      background: isPrev ? "#dcfce7" : "#e0f2fe",
                                      color: isPrev ? "#166534" : "#0369a1",
                                      border: isPrev ? "1px solid #bbf7d0" : "1px solid #bae6fd"
                                    }}>
                                      {p.tipo_mantenimiento}
                                    </span>
                                  </td>
                                  <td style={{ padding: "0.65rem 0.85rem", fontWeight: 600, color: "#1e293b" }}>
                                    {p.frecuencia}
                                  </td>
                                  <td style={{ padding: "0.65rem 0.85rem" }}>
                                    <span style={{
                                      fontSize: "0.8rem",
                                      fontWeight: 700,
                                      fontFamily: "monospace",
                                      background: "#f1f5f9",
                                      padding: "0.2rem 0.5rem",
                                      borderRadius: "4px",
                                      border: "1px solid #cbd5e1",
                                      color: "#0f172a"
                                    }}>
                                      {p.nro_registro}
                                    </span>
                                  </td>
                                  <td style={{ padding: "0.65rem 0.85rem", color: "#64748b", fontSize: "0.82rem" }}>
                                    {p.nombre_tarea || "—"}
                                  </td>
                                  <td style={{ padding: "0.65rem 0.85rem", textAlign: "right" }}>
                                    <div style={{ display: "inline-flex", gap: "0.4rem" }}>
                                      <button
                                        onClick={() => {
                                          setChecklistProg(p);
                                          setChecklistModalOpen(true);
                                        }}
                                        title="Configurar Checklist de Tareas para este preventivo"
                                        style={{
                                          padding: "0.25rem 0.65rem",
                                          background: "#e0f2fe",
                                          border: "1px solid #7dd3fc",
                                          borderRadius: "4px",
                                          fontSize: "0.8rem",
                                          cursor: "pointer",
                                          fontWeight: 700,
                                          color: "#0369a1",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "0.3rem"
                                        }}
                                      >
                                        📋 Checklist
                                      </button>
                                      <button
                                        onClick={() => openEditModal(p, m)}
                                        title="Editar frecuencia o registro"
                                        style={{
                                          padding: "0.25rem 0.6rem",
                                          background: "#f1f5f9",
                                          border: "1px solid #cbd5e1",
                                          borderRadius: "4px",
                                          fontSize: "0.8rem",
                                          cursor: "pointer",
                                          fontWeight: 600,
                                          color: "#334155"
                                        }}
                                      >
                                        ✏️ Editar
                                      </button>
                                      <button
                                        onClick={() => handleDelete(p, m)}
                                        title="Eliminar este mantenimiento"
                                        style={{
                                          padding: "0.25rem 0.6rem",
                                          background: "#fee2e2",
                                          border: "1px solid #fca5a5",
                                          borderRadius: "4px",
                                          fontSize: "0.8rem",
                                          cursor: "pointer",
                                          fontWeight: 600,
                                          color: "#991b1b"
                                        }}
                                      >
                                        🗑️ Eliminar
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
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal de Crear / Editar Programa */}
      {showModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: "1rem" }}>
          <div className="card" style={{ width: "100%", maxWidth: "520px", padding: "1.75rem", background: "#ffffff", borderRadius: "10px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", borderBottom: "1px solid #e2e8f0", paddingBottom: "0.75rem" }}>
              <h3 style={{ margin: 0, color: "#1e293b", fontSize: "1.15rem" }}>
                {editingProg ? "✏️ Editar Programa de Mantenimiento" : "➕ Asignar Nuevo Programa de Mantenimiento"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: "none", border: "none", fontSize: "1.2rem", cursor: "pointer", color: "#64748b" }}
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div style={{ padding: "0.6rem 0.85rem", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "6px", marginBottom: "1rem", fontSize: "0.85rem" }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* Información de Máquina */}
              <div style={{ background: "#f8fafc", padding: "0.75rem", borderRadius: "6px", marginBottom: "1rem", border: "1px solid #e2e8f0", fontSize: "0.88rem" }}>
                <div><strong>Máquina:</strong> {formData.nombre_equipo || targetMachine?.name}</div>
                <div style={{ marginTop: "0.2rem", color: "#64748b" }}><strong>Código asociado:</strong> <code style={{ fontWeight: 700 }}>{formData.codigo_maquina}</code></div>
              </div>

              {/* Tipo de Mantenimiento */}
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem" }}>
                  Tipo de Mantenimiento *
                </label>
                <div style={{ display: "flex", gap: "1rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", fontSize: "0.9rem" }}>
                    <input
                      type="radio"
                      name="tipo"
                      value="PREVENTIVO"
                      checked={formData.tipo_mantenimiento === "PREVENTIVO"}
                      onChange={e => setFormData({ ...formData, tipo_mantenimiento: e.target.value })}
                    />
                    🛡️ Preventivo
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", fontSize: "0.9rem" }}>
                    <input
                      type="radio"
                      name="tipo"
                      value="AUTONOMO"
                      checked={formData.tipo_mantenimiento === "AUTONOMO"}
                      onChange={e => setFormData({ ...formData, tipo_mantenimiento: e.target.value })}
                    />
                    ⚙️ Autónomo
                  </label>
                </div>
              </div>

              {/* Frecuencia y Número de Registro */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.85rem", marginBottom: "1rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem" }}>
                    Frecuencia *
                  </label>
                  <select
                    required
                    value={formData.frecuencia}
                    onChange={e => setFormData({ ...formData, frecuencia: e.target.value })}
                    style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.88rem" }}
                  >
                    {FRECUENCIAS.map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem" }}>
                    Nro. de Registro *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="Ej: RPMTO044 o RPCMC001"
                    value={formData.nro_registro}
                    onChange={e => setFormData({ ...formData, nro_registro: e.target.value.toUpperCase() })}
                    style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.88rem", fontFamily: "monospace", fontWeight: 700 }}
                  />
                </div>
              </div>

              {/* Tarea / Descripción adicional opcional */}
              <div style={{ marginBottom: "1.25rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "#475569", marginBottom: "0.35rem" }}>
                  Nombre de tarea / Subtítulo (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej: Contrastación trimestral"
                  value={formData.nombre_tarea}
                  onChange={e => setFormData({ ...formData, nombre_tarea: e.target.value })}
                  style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.88rem" }}
                />
              </div>

              {/* Botones de acción */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", borderTop: "1px solid #e2e8f0", paddingTop: "1rem" }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                  style={{ padding: "0.5rem 1rem", borderRadius: "6px", background: "#f1f5f9", border: "1px solid #cbd5e1", color: "#475569", fontWeight: 600, cursor: "pointer" }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ padding: "0.5rem 1.25rem", borderRadius: "6px", background: "#0284c7", border: "none", color: "#ffffff", fontWeight: 700, cursor: "pointer", opacity: saving ? 0.7 : 1 }}
                >
                  {saving ? "Guardando..." : (editingProg ? "Guardar Cambios" : "Crear Mantenimiento")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editor de Checklist */}
      {checklistModalOpen && checklistProg && (
        <ChecklistEditorModal
          programa={checklistProg}
          isOpen={checklistModalOpen}
          onClose={() => {
            setChecklistModalOpen(false);
            setChecklistProg(null);
          }}
          onSaved={() => {
            fetchData();
          }}
        />
      )}
    </div>
  );
}
