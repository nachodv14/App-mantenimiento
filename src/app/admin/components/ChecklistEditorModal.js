"use client";

import { useState, useEffect } from "react";

export default function ChecklistEditorModal({ programa, isOpen, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [titulo, setTitulo] = useState("");
  const [requiereHorometro, setRequiereHorometro] = useState(false);
  const [tipoControlEspecial, setTipoControlEspecial] = useState(""); // "" | "SECADOR" | "HOROMETRO_SIMPLE"
  const [instrucciones, setInstrucciones] = useState("");
  const [items, setItems] = useState([]);

  // Estado para agregar un nuevo ítem
  const [nuevaSeccion, setNuevaSeccion] = useState("");
  const [nuevaTarea, setNuevaTarea] = useState("");
  const [esCritico, setEsCritico] = useState(false);

  useEffect(() => {
    if (!isOpen || !programa) return;
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);

    fetch(`/api/admin/programas-mantenimiento/${programa.id_programa}/checklist`)
      .then(res => res.ok ? res.json() : { plantilla: null, items: [] })
      .then(data => {
        if (data && data.plantilla) {
          setTitulo(data.plantilla.titulo || "");
          setRequiereHorometro(!!data.plantilla.requiere_horometro);
          setTipoControlEspecial(data.plantilla.tipo_control_especial || "");
          setInstrucciones(data.plantilla.instrucciones || "");
        } else {
          setTitulo(`Checklist ${programa.tipo_mantenimiento} ${programa.frecuencia} - ${programa.codigo_maquina}`);
          // Detectar si por defecto es secador o autoelevador/compresor
          const cod = (programa.codigo_maquina || "").toUpperCase();
          const nom = (programa.nombre_equipo || "").toUpperCase();
          if (cod.startsWith("SEC") || nom.includes("SECADOR")) {
            setTipoControlEspecial("SECADOR");
            setRequiereHorometro(true);
          } else if (cod.startsWith("S") || cod.startsWith("P") || cod.startsWith("AU") || nom.includes("AUTOELEVADOR") || nom.includes("COMPRESOR")) {
            setTipoControlEspecial("HOROMETRO_SIMPLE");
            setRequiereHorometro(true);
          } else {
            setTipoControlEspecial("");
            setRequiereHorometro(false);
          }
          setInstrucciones("");
        }

        setItems(data.items || []);
        // Asignar primera sección sugerida si hay ítems
        if (data.items && data.items.length > 0) {
          setNuevaSeccion(data.items[data.items.length - 1].seccion);
        } else {
          setNuevaSeccion("GENERAL");
        }
      })
      .catch(err => {
        console.error(err);
        setErrorMsg("Error cargando el checklist");
      })
      .finally(() => setLoading(false));
  }, [isOpen, programa]);

  if (!isOpen || !programa) return null;

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!nuevaTarea.trim()) return;

    const sec = nuevaSeccion.trim().toUpperCase() || "GENERAL";
    const newItem = {
      id_item: `temp_${Date.now()}`,
      seccion: sec,
      descripcion: nuevaTarea.trim(),
      orden: items.length + 1,
      es_critico: esCritico
    };

    setItems([...items, newItem]);
    setNuevaTarea("");
    setEsCritico(false);
  };

  const handleRemoveItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index, field, value) => {
    setItems(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleMoveItem = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const copy = [...items];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    // Recalcular orden
    copy.forEach((it, idx) => { it.orden = idx + 1; });
    setItems(copy);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const payload = {
        titulo: titulo.trim(),
        requiere_horometro: requiereHorometro,
        tipo_control_especial: tipoControlEspecial || null,
        instrucciones: instrucciones.trim(),
        items: items.map((it, idx) => ({
          seccion: (it.seccion || "GENERAL").trim().toUpperCase(),
          descripcion: it.descripcion.trim(),
          orden: idx + 1,
          es_critico: !!it.es_critico
        }))
      };

      const res = await fetch(`/api/admin/programas-mantenimiento/${programa.id_programa}/checklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al guardar el checklist");
      }

      setSuccessMsg("¡Checklist guardado correctamente!");
      setTimeout(() => {
        if (onSaved) onSaved();
        onClose();
      }, 1200);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Secciones agrupadas para vista previa
  const seccionesAgrupadas = items.reduce((acc, it, idx) => {
    const sec = it.seccion || "GENERAL";
    if (!acc[sec]) acc[sec] = [];
    acc[sec].push({ ...it, originalIdx: idx });
    return acc;
  }, {});

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      backgroundColor: "rgba(15, 23, 42, 0.7)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 9999,
      padding: "1rem"
    }}>
      <div style={{
        background: "#ffffff",
        borderRadius: "14px",
        maxWidth: "900px",
        width: "100%",
        maxHeight: "92vh",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
        overflow: "hidden"
      }}>
        {/* Cabecera */}
        <div style={{
          padding: "1.25rem 1.75rem",
          background: "linear-gradient(135deg, #1e293b 0%, #334155 100%)",
          color: "#ffffff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "1.25rem" }}>📋</span>
              <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700 }}>
                Configuración del Checklist Digital
              </h3>
            </div>
            <div style={{ fontSize: "0.85rem", color: "#cbd5e1", marginTop: "0.25rem" }}>
              <strong>{programa.codigo_maquina}</strong> — {programa.nombre_equipo} | <span style={{ color: "#38bdf8", fontWeight: 600 }}>{programa.tipo_mantenimiento} {programa.frecuencia}</span> ({programa.nro_registro})
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255, 255, 255, 0.15)",
              border: "none",
              color: "#fff",
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              cursor: "pointer",
              fontSize: "1.2rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            ×
          </button>
        </div>

        {/* Cuerpo con Scroll */}
        <div style={{ padding: "1.5rem 1.75rem", overflowY: "auto", flex: 1 }}>
          {errorMsg && (
            <div style={{ background: "#fee2e2", color: "#dc2626", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem", fontSize: "0.9rem", fontWeight: 600 }}>
              ⚠️ {errorMsg}
            </div>
          )}
          {successMsg && (
            <div style={{ background: "#dcfce7", color: "#15803d", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem", fontSize: "0.9rem", fontWeight: 600 }}>
              ✓ {successMsg}
            </div>
          )}

          {loading ? (
            <div style={{ padding: "3rem", textAlign: "center", color: "#64748b" }}>
              Cargando checklist del programa...
            </div>
          ) : (
            <>
              {/* Parámetros Operativos y de Horómetro */}
              <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "1.25rem", marginBottom: "1.5rem" }}>
                <h4 style={{ margin: "0 0 0.85rem 0", fontSize: "0.95rem", color: "#1e293b", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <span>⚙️</span> Parámetros de Control Obligatorios (Horómetro / Mediciones)
                </h4>
                
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "0.75rem" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#475569", marginBottom: "0.3rem" }}>
                      Título del Checklist
                    </label>
                    <input
                      type="text"
                      value={titulo}
                      onChange={e => setTitulo(e.target.value)}
                      placeholder="Ej: PLANILLA MTO PREVENTIVO MENSUAL"
                      style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.88rem" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#475569", marginBottom: "0.3rem" }}>
                      Tipo de Control de Horómetro / Parámetros
                    </label>
                    <select
                      value={tipoControlEspecial}
                      onChange={e => {
                        const val = e.target.value;
                        setTipoControlEspecial(val);
                        setRequiereHorometro(val !== "");
                      }}
                      style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.88rem", background: "#ffffff" }}
                    >
                      <option value="">Ninguno (Sólo tareas y tildes Sí/No)</option>
                      <option value="HOROMETRO_SIMPLE">Horómetro Simple (Autoelevadores, Compresores, Grupos)</option>
                      <option value="SECADOR">Secador de Aire (Horas HSE/HFI, Temp. Ambiente, Presiones y Temp. Succión/Descarga)</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.5rem" }}>
                  <input
                    type="checkbox"
                    id="chkHorometro"
                    checked={requiereHorometro}
                    onChange={e => setRequiereHorometro(e.target.checked)}
                    style={{ width: "16px", height: "16px", cursor: "pointer" }}
                  />
                  <label htmlFor="chkHorometro" style={{ fontSize: "0.85rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                    Exigir carga obligatoria de Horómetro / Valores numéricos para poder guardar la tarea
                  </label>
                </div>
              </div>

              {/* Formulario para Agregar Nueva Tarea */}
              <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "10px", padding: "1.25rem", marginBottom: "1.5rem" }}>
                <h4 style={{ margin: "0 0 0.85rem 0", fontSize: "0.95rem", color: "#166534", fontWeight: 700 }}>
                  ➕ Agregar Tarea o Punto de Control al Checklist
                </h4>

                <form onSubmit={handleAddItem}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto", gap: "0.75rem", alignItems: "end" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#166534", marginBottom: "0.3rem" }}>
                        Sección / Componente
                      </label>
                      <input
                        type="text"
                        required
                        value={nuevaSeccion}
                        onChange={e => setNuevaSeccion(e.target.value.toUpperCase())}
                        placeholder="Ej: SIERRA DE CORTE"
                        style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #86efac", fontSize: "0.88rem", background: "#ffffff" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#166534", marginBottom: "0.3rem" }}>
                        Descripción de la Tarea / Control a Realizar
                      </label>
                      <input
                        type="text"
                        required
                        value={nuevaTarea}
                        onChange={e => setNuevaTarea(e.target.value)}
                        placeholder="Ej: Control estado y lubricación buje/rodamientos torres conformado..."
                        style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #86efac", fontSize: "0.88rem", background: "#ffffff" }}
                      />
                    </div>

                    <button
                      type="submit"
                      style={{
                        padding: "0.55rem 1.25rem",
                        background: "#16a34a",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "6px",
                        fontWeight: 700,
                        fontSize: "0.88rem",
                        cursor: "pointer",
                        whiteSpace: "nowrap"
                      }}
                    >
                      + Añadir Tarea
                    </button>
                  </div>
                </form>
              </div>

              {/* Lista de Tareas Cargadas agrupadas por Sección */}
              <div style={{ marginBottom: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <h4 style={{ margin: 0, fontSize: "1rem", color: "#1e293b", fontWeight: 700 }}>
                    📋 Tareas Configuradas ({items.length} tareas totales)
                  </h4>
                  <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                    El operario deberá completar obligatoriamente cada punto con <strong>SÍ</strong> o <strong>NO</strong>.
                  </span>
                </div>

                {items.length === 0 ? (
                  <div style={{ padding: "2.5rem", textAlign: "center", background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "8px", color: "#64748b" }}>
                    Este programa aún no tiene tareas en su checklist. Agrega las tareas arriba para que el operario las visualice al momento de realizar el preventivo.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    {Object.entries(seccionesAgrupadas).map(([secNombre, tareas]) => (
                      <div key={secNombre} style={{ border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
                        <div style={{ background: "#fef08a", color: "#713f12", padding: "0.5rem 0.85rem", fontWeight: 800, fontSize: "0.85rem", letterSpacing: "0.5px" }}>
                          {secNombre}
                        </div>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                          <tbody>
                            {tareas.map((t) => (
                              <tr key={t.id_item || t.originalIdx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                <td style={{ width: "40px", textAlign: "center", padding: "0.5rem", color: "#94a3b8", fontWeight: 700 }}>
                                  #{t.originalIdx + 1}
                                </td>
                                <td style={{ padding: "0.5rem 0.75rem" }}>
                                  <input
                                    type="text"
                                    value={t.descripcion}
                                    onChange={e => handleItemChange(t.originalIdx, "descripcion", e.target.value)}
                                    style={{ width: "100%", padding: "0.35rem 0.5rem", borderRadius: "4px", border: "1px solid transparent", background: "transparent", fontSize: "0.85rem" }}
                                    onFocus={e => e.target.style.border = "1px solid #38bdf8"}
                                    onBlur={e => e.target.style.border = "1px solid transparent"}
                                  />
                                </td>
                                <td style={{ width: "110px", textAlign: "right", padding: "0.5rem 0.75rem" }}>
                                  <div style={{ display: "inline-flex", gap: "0.25rem" }}>
                                    <button
                                      type="button"
                                      disabled={t.originalIdx === 0}
                                      onClick={() => handleMoveItem(t.originalIdx, -1)}
                                      title="Subir orden"
                                      style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "0.2rem 0.4rem", cursor: t.originalIdx === 0 ? "not-allowed" : "pointer" }}
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      disabled={t.originalIdx === items.length - 1}
                                      onClick={() => handleMoveItem(t.originalIdx, 1)}
                                      title="Bajar orden"
                                      style={{ background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", padding: "0.2rem 0.4rem", cursor: t.originalIdx === items.length - 1 ? "not-allowed" : "pointer" }}
                                    >
                                      ▼
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveItem(t.originalIdx)}
                                      title="Eliminar tarea"
                                      style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#dc2626", borderRadius: "4px", padding: "0.2rem 0.45rem", cursor: "pointer", fontWeight: 700 }}
                                    >
                                      ×
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Pie con Botones */}
        <div style={{
          padding: "1rem 1.75rem",
          background: "#f8fafc",
          borderTop: "1px solid #e2e8f0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
            Los cambios se guardan y reflejan inmediatamente en la aplicación del operario.
          </span>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              style={{
                padding: "0.6rem 1.25rem",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#475569",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              style={{
                padding: "0.6rem 1.5rem",
                borderRadius: "6px",
                border: "none",
                background: "#0284c7",
                color: "#ffffff",
                fontWeight: 700,
                cursor: saving ? "wait" : "pointer",
                boxShadow: "0 2px 4px rgba(2, 132, 199, 0.25)"
              }}
            >
              {saving ? "Guardando..." : "💾 Guardar Checklist"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
