"use client";

import { useState, useEffect } from "react";

export default function OperarioChecklistModal({
  isOpen,
  onClose,
  machine,
  nature,
  initialData,
  onConfirm
}) {
  const [loading, setLoading] = useState(true);
  const [checklistData, setChecklistData] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Estado de respuestas Sí / No / Observación por ítem
  // { [id_item]: { respuesta: 'SI' | 'NO', observacion: string } }
  const [respuestas, setRespuestas] = useState({});

  // Parámetros numéricos
  const [horometro, setHorometro] = useState("");
  const [tempAmbiente, setTempAmbiente] = useState("");
  const [hsUnidadHSE, setHsUnidadHSE] = useState("");
  const [hsFiltroHFI, setHsFiltroHFI] = useState("");
  const [presionSuccion, setPresionSuccion] = useState("");
  const [tempSuccion, setTempSuccion] = useState("");
  const [presionDescarga, setPresionDescarga] = useState("");
  const [tempDescarga, setTempDescarga] = useState("");
  const [observacionesGenerales, setObservacionesGenerales] = useState("");

  useEffect(() => {
    if (!isOpen || !machine || !nature) return;
    setErrorMsg("");
    setLoading(true);

    fetch(`/api/mantenimiento/checklist?machine_id=${machine.id}&nature=${encodeURIComponent(nature)}`)
      .then(res => res.ok ? res.json() : { hasChecklist: false, items: [] })
      .then(data => {
        if (data && data.hasChecklist) {
          setChecklistData(data);

          // Cargar respuestas previas si ya venían completadas
          if (initialData && initialData.respuestas) {
            setRespuestas(initialData.respuestas);
            setHorometro(initialData.horometro_valor || "");
            setTempAmbiente(initialData.temperatura_ambiente || "");
            setHsUnidadHSE(initialData.hs_unidad_hse || "");
            setHsFiltroHFI(initialData.hs_filtro_hfi || "");
            setPresionSuccion(initialData.presion_succion || "");
            setTempSuccion(initialData.temp_succion || "");
            setPresionDescarga(initialData.presion_descarga || "");
            setTempDescarga(initialData.temp_descarga || "");
            setObservacionesGenerales(initialData.observaciones_generales || "");
          } else {
            // Inicializar vacío
            const initialResp = {};
            (data.items || []).forEach(it => {
              initialResp[it.id_item] = { respuesta: null, observacion: "" };
            });
            setRespuestas(initialResp);
          }
        } else {
          setChecklistData(null);
        }
      })
      .catch(err => {
        console.error(err);
        setErrorMsg("Error cargando el checklist");
      })
      .finally(() => setLoading(false));
  }, [isOpen, machine, nature, initialData]);

  if (!isOpen) return null;

  const handleSetRespuesta = (idItem, valor) => {
    setRespuestas(prev => ({
      ...prev,
      [idItem]: {
        ...prev[idItem],
        respuesta: valor,
        // Limpiar observación si pasa a SÍ a menos que ya hubiera escrito algo
        observacion: valor === 'SI' ? '' : (prev[idItem]?.observacion || '')
      }
    }));
  };

  const handleSetObservacion = (idItem, obs) => {
    setRespuestas(prev => ({
      ...prev,
      [idItem]: {
        ...prev[idItem],
        observacion: obs
      }
    }));
  };

  // Validar y confirmar
  const handleValidateAndConfirm = () => {
    setErrorMsg("");

    if (!checklistData || !checklistData.items || checklistData.items.length === 0) {
      // Si no tiene ítems, confirmar directamente
      onConfirm({
        completo_100: true,
        sin_checklist: true
      });
      return;
    }

    const { plantilla, items } = checklistData;

    // 1. Validar parámetros obligatorios si aplica
    if (plantilla.requiere_horometro) {
      if (plantilla.tipo_control_especial === 'HOROMETRO_SIMPLE') {
        if (!horometro || isNaN(parseFloat(horometro))) {
          setErrorMsg("Debe ingresar el valor numérico del Horómetro actual de la máquina.");
          return;
        }
      } else if (plantilla.tipo_control_especial === 'SECADOR') {
        if (!tempAmbiente || isNaN(parseFloat(tempAmbiente))) {
          setErrorMsg("Debe ingresar la Temperatura Ambiente (°C).");
          return;
        }
        if (!hsUnidadHSE || isNaN(parseFloat(hsUnidadHSE))) {
          setErrorMsg("Debe ingresar las Horas de funcionamiento de unidad (HSE).");
          return;
        }
        if (!hsFiltroHFI || isNaN(parseFloat(hsFiltroHFI))) {
          setErrorMsg("Debe ingresar las Horas de filtro (HFI).");
          return;
        }
        if (!presionSuccion || isNaN(parseFloat(presionSuccion))) {
          setErrorMsg("Debe ingresar la Presión de succión (PSI).");
          return;
        }
        if (!tempSuccion || isNaN(parseFloat(tempSuccion))) {
          setErrorMsg("Debe ingresar la Temperatura de succión (°C).");
          return;
        }
        if (!presionDescarga || isNaN(parseFloat(presionDescarga))) {
          setErrorMsg("Debe ingresar la Presión de descarga (PSI).");
          return;
        }
        if (!tempDescarga || isNaN(parseFloat(tempDescarga))) {
          setErrorMsg("Debe ingresar la Temperatura de descarga (°C).");
          return;
        }
      } else {
        if (!horometro || isNaN(parseFloat(horometro))) {
          setErrorMsg("Debe completar el Horómetro obligatorio.");
          return;
        }
      }
    }

    // 2. Validar que el 100% de los ítems estén respondidos (SÍ o NO)
    for (const it of items) {
      const resp = respuestas[it.id_item];
      if (!resp || (resp.respuesta !== 'SI' && resp.respuesta !== 'NO')) {
        setErrorMsg(`Debe responder obligatoriamente todas las tareas. Falta responder: "${it.descripcion}"`);
        return;
      }
      // 3. Si marcó NO, exigir observación obligatoria
      if (resp.respuesta === 'NO' && (!resp.observacion || !resp.observacion.trim())) {
        setErrorMsg(`Es obligatorio ingresar el motivo/observación para las tareas no realizadas: "${it.descripcion}"`);
        return;
      }
    }

    // Todo válido: preparar payload estructurado
    const payloadResult = {
      id_plantilla: plantilla.id_plantilla,
      id_programa: checklistData.programa.id_programa,
      nro_registro: checklistData.programa.nro_registro,
      horometro_valor: horometro ? parseFloat(horometro) : null,
      temperatura_ambiente: tempAmbiente ? parseFloat(tempAmbiente) : null,
      hs_unidad_hse: hsUnidadHSE ? parseFloat(hsUnidadHSE) : null,
      hs_filtro_hfi: hsFiltroHFI ? parseFloat(hsFiltroHFI) : null,
      presion_succion: presionSuccion ? parseFloat(presionSuccion) : null,
      temp_succion: tempSuccion ? parseFloat(tempSuccion) : null,
      presion_descarga: presionDescarga ? parseFloat(presionDescarga) : null,
      temp_descarga: tempDescarga ? parseFloat(tempDescarga) : null,
      observaciones_generales: observacionesGenerales.trim(),
      respuestas,
      detalles_json: items.map(it => ({
        id_item: it.id_item,
        seccion: it.seccion,
        descripcion: it.descripcion,
        cumple: respuestas[it.id_item]?.respuesta === 'SI',
        observacion: respuestas[it.id_item]?.observacion || ''
      })),
      completo_100: true
    };

    onConfirm(payloadResult);
    onClose();
  };

  // Secciones agrupadas
  const items = checklistData?.items || [];
  const seccionesAgrupadas = items.reduce((acc, it) => {
    const sec = it.seccion || "GENERAL";
    if (!acc[sec]) acc[sec] = [];
    acc[sec].push(it);
    return acc;
  }, {});

  const totalRespondidas = items.filter(it => respuestas[it.id_item]?.respuesta).length;
  const progresoPct = items.length > 0 ? Math.round((totalRespondidas / items.length) * 100) : 100;

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      backgroundColor: "rgba(15, 23, 42, 0.75)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 9999,
      padding: "1rem"
    }}>
      <div style={{
        background: "#ffffff",
        borderRadius: "14px",
        maxWidth: "920px",
        width: "100%",
        maxHeight: "92vh",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.4)",
        overflow: "hidden"
      }}>
        {/* Cabecera */}
        <div style={{
          padding: "1.25rem 1.75rem",
          background: "linear-gradient(135deg, #0f766e 0%, #115e59 100%)",
          color: "#ffffff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <span style={{ fontSize: "1.3rem" }}>✅</span>
              <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700 }}>
                {checklistData?.plantilla?.titulo || `Checklist de Mantenimiento Preventivo`}
              </h3>
            </div>
            <div style={{ fontSize: "0.85rem", color: "#ccfbf1", marginTop: "0.25rem" }}>
              <strong>{machine?.name}</strong> | <span style={{ fontWeight: 600 }}>{nature}</span>
              {checklistData?.programa?.nro_registro && (
                <span style={{ marginLeft: "0.5rem", background: "rgba(255, 255, 255, 0.2)", padding: "0.15rem 0.45rem", borderRadius: "4px", fontFamily: "monospace" }}>
                  {checklistData.programa.nro_registro}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255, 255, 255, 0.2)",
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

        {/* Barra de Progreso */}
        <div style={{ background: "#f1f5f9", height: "8px", width: "100%", position: "relative" }}>
          <div style={{
            background: progresoPct === 100 ? "#10b981" : "#0d9488",
            height: "100%",
            width: `${progresoPct}%`,
            transition: "width 0.3s ease"
          }} />
        </div>

        {/* Cuerpo */}
        <div style={{ padding: "1.5rem 1.75rem", overflowY: "auto", flex: 1 }}>
          {errorMsg && (
            <div style={{
              background: "#fee2e2",
              border: "1px solid #f87171",
              color: "#b91c1c",
              padding: "0.85rem 1rem",
              borderRadius: "8px",
              marginBottom: "1.25rem",
              fontSize: "0.9rem",
              fontWeight: 600
            }}>
              ⚠️ {errorMsg}
            </div>
          )}

          {loading ? (
            <div style={{ padding: "3rem", textAlign: "center", color: "#64748b" }}>
              Cargando checklist obligatorio...
            </div>
          ) : !checklistData?.hasChecklist ? (
            <div style={{ padding: "2.5rem", textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: "8px" }}>
              <p style={{ fontSize: "1.05rem", fontWeight: 600, color: "#334155" }}>
                ℹ️ No hay un checklist digital específico cargado para este mantenimiento.
              </p>
              <p style={{ fontSize: "0.88rem", marginTop: "0.5rem" }}>
                Puedes confirmar para registrar la tarea normalmente.
              </p>
            </div>
          ) : (
            <>
              {/* Bloque de Horómetro / Mediciones Especiales */}
              {checklistData.plantilla?.requiere_horometro && (
                <div style={{
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: "10px",
                  padding: "1.25rem",
                  marginBottom: "1.5rem"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                    <h4 style={{ margin: 0, fontSize: "0.95rem", color: "#0f766e", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.35rem" }}>
                      <span>⏱️</span> Control de Horómetros y Variables Operativas *
                    </h4>
                    {checklistData.ultimaLectura && (
                      <span style={{ fontSize: "0.78rem", color: "#475569", background: "#e2e8f0", padding: "0.2rem 0.5rem", borderRadius: "4px", fontWeight: 600 }}>
                        Último registro ({checklistData.ultimaLectura.fecha_ultima_lectura}): {checklistData.ultimaLectura.horometro_valor ? `${checklistData.ultimaLectura.horometro_valor} hs` : (checklistData.ultimaLectura.hs_unidad_hse ? `${checklistData.ultimaLectura.hs_unidad_hse} hs HSE` : '-')}
                      </span>
                    )}
                  </div>

                  {/* Horómetro Simple */}
                  {checklistData.plantilla.tipo_control_especial === 'HOROMETRO_SIMPLE' && (
                    <div style={{ maxWidth: "320px" }}>
                      <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#334155", marginBottom: "0.3rem" }}>
                        Horómetro actual de la máquina (hs) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        required
                        value={horometro}
                        onChange={e => setHorometro(e.target.value)}
                        placeholder="Ej: 1450.5"
                        style={{ width: "100%", padding: "0.55rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.95rem", fontWeight: 700 }}
                      />
                    </div>
                  )}

                  {/* Formulario Secador de Aire */}
                  {checklistData.plantilla.tipo_control_especial === 'SECADOR' && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Temperatura Ambiente (°C) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={tempAmbiente}
                          onChange={e => setTempAmbiente(e.target.value)}
                          placeholder="Ej: 24.5"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Hs. Funcionamiento Unidad (HSE) (x10) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={hsUnidadHSE}
                          onChange={e => setHsUnidadHSE(e.target.value)}
                          placeholder="Ej: 1250"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Hs. Funcionamiento Filtro (HFI) (x10) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={hsFiltroHFI}
                          onChange={e => setHsFiltroHFI(e.target.value)}
                          placeholder="Ej: 420"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Presión de Succión (PSI) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={presionSuccion}
                          onChange={e => setPresionSuccion(e.target.value)}
                          placeholder="Ej: 65.0"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Temperatura de Succión (°C) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={tempSuccion}
                          onChange={e => setTempSuccion(e.target.value)}
                          placeholder="Ej: 4.5"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Presión de Descarga (PSI) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={presionDescarga}
                          onChange={e => setPresionDescarga(e.target.value)}
                          placeholder="Ej: 110.0"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                          Temperatura de Descarga (°C) *
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          value={tempDescarga}
                          onChange={e => setTempDescarga(e.target.value)}
                          placeholder="Ej: 48.0"
                          style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #94a3b8", fontSize: "0.88rem" }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Lista de Tareas con Tildes SÍ / NO */}
              <div style={{ marginBottom: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <h4 style={{ margin: 0, fontSize: "0.95rem", color: "#1e293b", fontWeight: 700 }}>
                    Mantenimiento a Realizar (SI = Realiza / NO = No Realiza) *
                  </h4>
                  <span style={{ fontSize: "0.82rem", fontWeight: 700, color: progresoPct === 100 ? "#16a34a" : "#ea580c" }}>
                    Progreso: {totalRespondidas} de {items.length} ({progresoPct}%)
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  {Object.entries(seccionesAgrupadas).map(([secNombre, tareas]) => (
                    <div key={secNombre} style={{ border: "1px solid #cbd5e1", borderRadius: "8px", overflow: "hidden" }}>
                      <div style={{
                        background: "#fef08a",
                        color: "#713f12",
                        padding: "0.55rem 0.95rem",
                        fontWeight: 800,
                        fontSize: "0.85rem",
                        letterSpacing: "0.5px"
                      }}>
                        {secNombre}
                      </div>

                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
                        <thead>
                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                            <th style={{ padding: "0.4rem 0.75rem", textAlign: "left", color: "#475569" }}>Tarea / Control</th>
                            <th style={{ width: "80px", padding: "0.4rem 0.5rem", textAlign: "center", color: "#166534" }}>SI</th>
                            <th style={{ width: "80px", padding: "0.4rem 0.5rem", textAlign: "center", color: "#991b1b" }}>NO</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tareas.map((it) => {
                            const resp = respuestas[it.id_item] || {};
                            const esNo = resp.respuesta === 'NO';

                            return (
                              <tr key={it.id_item} style={{ borderBottom: "1px solid #f1f5f9", background: esNo ? "#fff7ed" : "transparent" }}>
                                <td style={{ padding: "0.6rem 0.75rem" }}>
                                  <div style={{ color: "#1e293b", fontWeight: 500, lineHeight: 1.4 }}>
                                    {it.descripcion}
                                  </div>

                                  {/* Si marcó NO, desplegar input de observación obligatoria */}
                                  {esNo && (
                                    <div style={{ marginTop: "0.45rem" }}>
                                      <input
                                        type="text"
                                        required
                                        value={resp.observacion || ''}
                                        onChange={e => handleSetObservacion(it.id_item, e.target.value)}
                                        placeholder="Escriba motivo obligatorio (ej: Falta insumo, tiempo, reprogramado)..."
                                        style={{
                                          width: "100%",
                                          padding: "0.4rem 0.6rem",
                                          borderRadius: "4px",
                                          border: "1px solid #f97316",
                                          background: "#ffffff",
                                          fontSize: "0.82rem",
                                          color: "#9a3412",
                                          fontWeight: 600
                                        }}
                                      />
                                    </div>
                                  )}
                                </td>

                                {/* Botón SÍ */}
                                <td style={{ textAlign: "center", padding: "0.5rem" }}>
                                  <button
                                    type="button"
                                    onClick={() => handleSetRespuesta(it.id_item, 'SI')}
                                    style={{
                                      width: "44px",
                                      height: "36px",
                                      borderRadius: "6px",
                                      border: resp.respuesta === 'SI' ? "2px solid #16a34a" : "1px solid #cbd5e1",
                                      background: resp.respuesta === 'SI' ? "#16a34a" : "#ffffff",
                                      color: resp.respuesta === 'SI' ? "#ffffff" : "#475569",
                                      fontWeight: 800,
                                      cursor: "pointer",
                                      boxShadow: resp.respuesta === 'SI' ? "0 2px 4px rgba(22, 163, 74, 0.3)" : "none"
                                    }}
                                  >
                                    SI
                                  </button>
                                </td>

                                {/* Botón NO */}
                                <td style={{ textAlign: "center", padding: "0.5rem" }}>
                                  <button
                                    type="button"
                                    onClick={() => handleSetRespuesta(it.id_item, 'NO')}
                                    style={{
                                      width: "44px",
                                      height: "36px",
                                      borderRadius: "6px",
                                      border: resp.respuesta === 'NO' ? "2px solid #dc2626" : "1px solid #cbd5e1",
                                      background: resp.respuesta === 'NO' ? "#dc2626" : "#ffffff",
                                      color: resp.respuesta === 'NO' ? "#ffffff" : "#475569",
                                      fontWeight: 800,
                                      cursor: "pointer",
                                      boxShadow: resp.respuesta === 'NO' ? "0 2px 4px rgba(220, 38, 38, 0.3)" : "none"
                                    }}
                                  >
                                    NO
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Pie */}
        <div style={{
          padding: "1rem 1.75rem",
          background: "#f8fafc",
          borderTop: "1px solid #e2e8f0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
            {progresoPct === 100 ? "✓ Todas las tareas tildadas al 100%" : `Pendientes: ${items.length - totalRespondidas} tareas sin responder`}
          </span>
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button
              type="button"
              onClick={onClose}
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
              onClick={handleValidateAndConfirm}
              style={{
                padding: "0.6rem 1.5rem",
                borderRadius: "6px",
                border: "none",
                background: progresoPct === 100 ? "#0d9488" : "#94a3b8",
                color: "#ffffff",
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: progresoPct === 100 ? "0 2px 4px rgba(13, 148, 136, 0.3)" : "none"
              }}
            >
              Confirmar Checklist (100%)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
