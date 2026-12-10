"use client";
import { useState, useEffect } from "react";

// Tablas donde aplica la visibilidad por usuario
const VISIBILITY_TABLES = ['record_types', 'building_categories', 'nature_types', 'absence_reasons'];

export default function DictionaryAdmin({ table, title }) {
  const [data, setData] = useState([]);
  const [users, setUsers] = useState([]); // usuarios disponibles para asignar visibilidad
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: "", visible_to_users: [] });
  const [saving, setSaving] = useState(false);

  const hasVisibility = VISIBILITY_TABLES.includes(table);

  useEffect(() => {
    fetchData();
  }, [table]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dictionaries/${table}`);
      const json = await res.json();
      if (json.data) setData(json.data);
      if (json.users) setUsers(json.users);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormData({ name: "", visible_to_users: [] });
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    let visibleTo = [];
    if (item.visible_to_users) {
      try {
        visibleTo = JSON.parse(item.visible_to_users);
        if (!Array.isArray(visibleTo)) visibleTo = [];
      } catch { visibleTo = []; }
    }
    setFormData({ name: item.name, visible_to_users: visibleTo.map(String) });
    setShowModal(true);
  };

  const toggleUser = (userId) => {
    const id = String(userId);
    setFormData(prev => ({
      ...prev,
      visible_to_users: prev.visible_to_users.includes(id)
        ? prev.visible_to_users.filter(u => u !== id)
        : [...prev.visible_to_users, id]
    }));
  };

  const toggleAllInPlant = (plantUsers) => {
    const plantIds = plantUsers.map(u => String(u.id));
    const allSelected = plantIds.every(id => formData.visible_to_users.includes(id));
    setFormData(prev => ({
      ...prev,
      visible_to_users: allSelected
        ? prev.visible_to_users.filter(id => !plantIds.includes(id))
        : Array.from(new Set([...prev.visible_to_users, ...plantIds]))
    }));
  };

  const clearAllUsers = () => {
    setFormData(prev => ({ ...prev, visible_to_users: [] }));
  };

  const handleDelete = async (item) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar "${item.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/dictionaries/${table}/${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      } else {
        const json = await res.json();
        alert(json.error || "Error al eliminar");
      }
    } catch (e) {
      alert("Error de red");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId
        ? `/api/admin/dictionaries/${table}/${editingId}`
        : `/api/admin/dictionaries/${table}`;
      const method = editingId ? "PUT" : "POST";

      const body = { name: formData.name };
      if (hasVisibility) {
        body.visible_to_users = formData.visible_to_users;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      if (res.ok) {
        setShowModal(false);
        fetchData();
      } else {
        const json = await res.json();
        alert(json.error || "Error al guardar");
      }
    } catch (e) {
      alert("Error de red");
    } finally {
      setSaving(false);
    }
  };

  // Agrupar usuarios por planta para el selector
  const usersByPlant = users.reduce((acc, u) => {
    if (!acc[u.plant]) acc[u.plant] = [];
    acc[u.plant].push(u);
    return acc;
  }, {});

  const getVisibilityLabel = (item) => {
    if (!item.visible_to_users) return null;
    try {
      const ids = JSON.parse(item.visible_to_users);
      if (!Array.isArray(ids) || ids.length === 0) return null;
      const names = ids
        .map(id => users.find(u => String(u.id) === String(id)))
        .filter(Boolean)
        .map(u => u.full_name);
      return names.length > 0 ? names.join(', ') : null;
    } catch { return null; }
  };

  if (loading) return <div style={{ padding: "2rem" }}>Cargando {title}...</div>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        <button onClick={openNewModal} className="btn btn-primary" style={{ padding: "0.5rem 1rem", flexShrink: 0, width: "auto" }}>+ Nuevo</button>
      </div>

      <div className="card" style={{ padding: "1rem" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e5e7eb" }}>
              <th style={{ padding: "0.75rem" }}>Nombre</th>
              {hasVisibility && <th style={{ padding: "0.75rem" }}>Visible para</th>}
              <th style={{ padding: "0.75rem" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {data.map(item => {
              const visLabel = hasVisibility ? getVisibilityLabel(item) : null;
              return (
                <tr key={item.id} style={{ borderBottom: "1px solid #e5e7eb" }}>
                  <td style={{ padding: "0.75rem", fontWeight: 600 }}>{item.name}</td>
                  {hasVisibility && (
                    <td style={{ padding: "0.75rem", fontSize: "0.82rem", color: visLabel ? "#1d4ed8" : "#64748b" }}>
                      {visLabel
                        ? <span style={{ background: '#dbeafe', color: '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>👥 {visLabel}</span>
                        : <span style={{ color: '#64748b' }}>🌐 Todos los usuarios</span>
                      }
                    </td>
                  )}
                  <td style={{ padding: "0.75rem", display: "flex", gap: "0.5rem" }}>
                    <button onClick={() => openEditModal(item)} className="btn" style={{ padding: "0.3rem 0.6rem", background: "#f1f5f9" }}>✏️ Editar</button>
                    <button onClick={() => handleDelete(item)} className="btn" style={{ padding: "0.3rem 0.6rem", background: "#fee2e2", color: "#b91c1c" }} title="Eliminar">🗑️</button>
                  </td>
                </tr>
              );
            })}
            {data.length === 0 && (
              <tr><td colSpan={hasVisibility ? 3 : 2} style={{ padding: "1rem", textAlign: "center" }}>No hay registros</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
          <div className="card" style={{ width: "100%", maxWidth: hasVisibility ? "560px" : "400px", padding: "2rem", maxHeight: "90vh", overflowY: "auto" }}>
            <h3 style={{ marginBottom: "1.5rem" }}>{editingId ? "Editar" : "Nuevo"} {title}</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-group" style={{ marginBottom: "1.25rem" }}>
                <label>Nombre</label>
                <input
                  required
                  type="text"
                  style={{ width: "100%", padding: "0.5rem" }}
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              {hasVisibility && (
                <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
                    <label style={{ margin: 0, fontWeight: 600 }}>👁️ Visibilidad</label>
                    {formData.visible_to_users.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllUsers}
                        style={{ background: "none", border: "none", color: "#dc2626", fontSize: "0.78rem", cursor: "pointer", padding: 0, textDecoration: "underline" }}
                      >
                        Limpiar selección (hacer público)
                      </button>
                    )}
                  </div>
                  <p style={{ fontSize: "0.82rem", color: "#64748b", marginBottom: "0.75rem", margin: "0 0 0.75rem 0" }}>
                    Si no seleccionás ningún usuario, la opción será visible para <strong>todos</strong>. Si seleccionás usuarios específicos, solo ellos la verán al cargar tareas.
                  </p>

                  {users.length === 0 && (
                    <p style={{ color: "#94a3b8", fontSize: "0.85rem" }}>No hay usuarios para seleccionar.</p>
                  )}

                  {Object.entries(usersByPlant).map(([plant, plantUsers]) => {
                    const allSelected = plantUsers.every(u => formData.visible_to_users.includes(String(u.id)));
                    return (
                      <div key={plant} style={{ marginBottom: "0.75rem", background: "#f8fafc", padding: "0.5rem 0.75rem", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
                          <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#334155", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                            Planta {plant}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleAllInPlant(plantUsers)}
                            style={{ background: "none", border: "none", color: "#2563eb", fontSize: "0.75rem", cursor: "pointer", padding: "0 0.2rem", fontWeight: 600 }}
                          >
                            {allSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                          </button>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                          {plantUsers.map(u => (
                            <label key={u.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.88rem" }}>
                              <input
                                type="checkbox"
                                checked={formData.visible_to_users.includes(String(u.id))}
                                onChange={() => toggleUser(u.id)}
                                style={{ width: "16px", height: "16px" }}
                              />
                              <span style={{ fontWeight: 500 }}>{u.full_name}</span>
                              <span style={{
                                fontSize: "0.72rem", padding: "0.1rem 0.4rem", borderRadius: "3px",
                                background: u.role === 'supervisor' ? '#dbeafe' : '#fef3c7',
                                color: u.role === 'supervisor' ? '#1e40af' : '#92400e'
                              }}>
                                {u.role}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {formData.visible_to_users.length > 0 && (
                    <div style={{ marginTop: "0.75rem", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "6px", padding: "0.5rem 0.75rem", fontSize: "0.8rem", color: "#166534" }}>
                      ✅ Visible solo para: {formData.visible_to_users
                        .map(id => users.find(u => String(u.id) === id)?.full_name)
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                  {formData.visible_to_users.length === 0 && (
                    <div style={{ marginTop: "0.75rem", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "0.5rem 0.75rem", fontSize: "0.8rem", color: "#64748b" }}>
                      🌐 Sin restricción — visible para todos los usuarios
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn">Cancelar</button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
