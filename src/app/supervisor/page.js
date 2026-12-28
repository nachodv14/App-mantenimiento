"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AutonomosTab from "@/components/mantenimiento/AutonomosTab";
import PreventivosTab from "@/components/mantenimiento/PreventivosTab";
import TareasProgramadasTab from "@/components/mantenimiento/TareasProgramadasTab";
import Rpcmc002Tab from "@/components/mantenimiento/Rpcmc002Tab";
import AnnualBoardTab from "@/components/mantenimiento/AnnualBoardTab";
import HorometrosTab from "@/components/mantenimiento/HorometrosTab";
import SupervisorChecklistAuditModal from "@/components/mantenimiento/SupervisorChecklistAuditModal";
import { printChecklistReport } from "@/lib/printChecklist";
import { getPreventivoOptionsForOperario, isMachineInCatalogo } from "@/lib/mantenimientoCatalogo";

export default function SupervisorView() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("pending");
  const [plantMachines, setPlantMachines] = useState([]);
  const [formDataOptions, setFormDataOptions] = useState({
    machines: [],
    recordTypes: [],
    natureTypes: [],
    buildingCategories: [],
    absenceReasons: []
  });

  // Dashboard State
  const [tasks, setTasks] = useState([]);
  const [historyTasks, setHistoryTasks] = useState([]);
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [historyFilters, setHistoryFilters] = useState({
    date: '',
    operator: '',
    type: '',
    natureCat: '',
    machine: '',
    time: '',
    status: ''
  });
  const [machinesSearchTerm, setMachinesSearchTerm] = useState('');
  const [machinesFilterStatus, setMachinesFilterStatus] = useState(''); // '' | 'parada' | 'resuelta'
  const [machinesDateFrom, setMachinesDateFrom] = useState('');
  const [machinesDateTo, setMachinesDateTo] = useState('');
  const [machinesSortOrder, setMachinesSortOrder] = useState('none'); // 'none' | 'desc' | 'asc'
  const [machinesOut, setMachinesOut] = useState([]);
  const [machineAvailability, setMachineAvailability] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [quickObs, setQuickObs] = useState({});
  const [operariosList, setOperariosList] = useState([]);
  const [shiftConfigs, setShiftConfigs] = useState([
    { shift_name: 'Turno Mañana', start_time: '06:00', end_time: '14:00' },
    { shift_name: 'Turno Tarde', start_time: '14:00', end_time: '22:00' },
    { shift_name: 'Turno Noche', start_time: '22:00', end_time: '06:00' }
  ]);

  // Filtros Pendientes
  const [pendingDateFrom, setPendingDateFrom] = useState("");
  const [pendingDateTo, setPendingDateTo] = useState("");
  const [pendingOperator, setPendingOperator] = useState("");

  // Estado y Filtros Agenda RPMTO001
  const [rpmtoTasks, setRpmtoTasks] = useState([]);
  const [rpmtoShowAll, setRpmtoShowAll] = useState(false);
  const [rpmtoFilterStatus, setRpmtoFilterStatus] = useState("");
  const [rpmtoFilterMachine, setRpmtoFilterMachine] = useState("");
  const [rpmtoSearch, setRpmtoSearch] = useState("");
  const [rpmtoModalOpen, setRpmtoModalOpen] = useState(false);
  const [rpmtoEditingTask, setRpmtoEditingTask] = useState(null);
  const [rpmtoSaving, setRpmtoSaving] = useState(false);

  // Estado para ver auditoría de Checklist Preventivo
  const [checklistAuditTaskId, setChecklistAuditTaskId] = useState(null);
  const [rpmtoForm, setRpmtoForm] = useState({
    id: null,
    status: 'Azul: En posibilidad de realización',
    machine_code: '',
    pending_work: '',
    criticality: 50,
    requested_by: '',
    request_date: new Date().toISOString().slice(0, 10),
    execution_date: '',
    supplies_needed: '',
    supplies_status: 'Recursos disponibles',
    observation: ''
  });

  // Filtros Indicadores (Meses & Días Hábiles)
  const now = new Date();
  const defaultYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [metricsFromMonth, setMetricsFromMonth] = useState(defaultYM);
  const [metricsToMonth, setMetricsToMonth] = useState(defaultYM);
  const [businessDaysInput, setBusinessDaysInput] = useState("");
  const [savingBusinessDays, setSavingBusinessDays] = useState(false);

  useEffect(() => {
    const savedUser = sessionStorage.getItem("mantenimiento_user");
    if (savedUser) {
      const u = JSON.parse(savedUser);
      if (u.role === 'supervisor') {
        setUser(u);
        fetchData(activeTab, u.plant);
        fetch(`/api/operarios?plant=${u.plant}`)
          .then(res => res.ok ? res.json() : { operators: [] })
          .then(data => {
            if (data && data.operators) setOperariosList(data.operators);
          })
          .catch(e => console.error("Error cargando operarios:", e));

        fetch(`/api/data?plant=${u.plant}`)
          .then(res => res.ok ? res.json() : null)
          .then(data => {
            if (data) {
              if (data.machines) setPlantMachines(data.machines);
              setFormDataOptions(data);
            }
          })
          .catch(e => console.error("Error cargando data:", e));
      } else {
        router.push('/');
      }
    } else {
      router.push('/');
    }
  }, [router, activeTab]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      console.error(e);
    }
    sessionStorage.removeItem("mantenimiento_user");
    sessionStorage.removeItem("mantenimiento_current_plant");
    router.push('/');
  };

  const fetchData = async (tab, plant, customFromM, customToM) => {
    setLoading(true);
    try {
      if (tab === "pending") {
        const res = await fetch(`/api/tareas/pending?plant=${plant}`, { cache: "no-store" });
        const data = await res.json();
        if (data.tasks) setTasks(data.tasks);
      } else if (tab === "rpmto001") {
        const [resTasks, resMach] = await Promise.all([
          fetch(`/api/rpmto001?plant=${plant}`, { cache: "no-store" }),
          fetch(`/api/machines/availability?plant=${plant}`, { cache: "no-store" })
        ]);
        const dataTasks = await resTasks.json();
        const dataMach = await resMach.json();
        if (dataTasks.tasks) setRpmtoTasks(dataTasks.tasks);
        if (dataMach.machines) setMachineAvailability(dataMach.machines);
      } else if (tab === "history") {
        const res = await fetch(`/api/tareas/history?plant=${plant}`, { cache: "no-store" });
        const data = await res.json();
        if (data.tasks) setHistoryTasks(data.tasks);
      } else if (tab === "machines") {
        const res = await fetch(`/api/machines/out-of-service?plant=${plant}`, { cache: "no-store" });
        const data = await res.json();
        if (data.machines) setMachinesOut(data.machines);
      } else if (tab === "availability") {
        const res = await fetch(`/api/machines/availability?plant=${plant}`, { cache: "no-store" });
        const data = await res.json();
        if (data.machines) setMachineAvailability(data.machines);
      } else if (tab === "metrics") {
        const fromM = customFromM !== undefined ? customFromM : metricsFromMonth;
        const toM = customToM !== undefined ? customToM : metricsToMonth;
        const res = await fetch(`/api/tareas/metrics?plant=${plant}&fromMonth=${fromM}&toMonth=${toM}`, { cache: "no-store" });
        const data = await res.json();
        if (data) {
          setMetrics(data);
          const currentMonthDays = data.monthlyDaysBreakdown?.[fromM] !== undefined
            ? data.monthlyDaysBreakdown[fromM]
            : (data.totalBusinessDays || 20);
          setBusinessDaysInput(String(currentMonthDays));
        }
      } else if (tab === "shifts") {
        const res = await fetch(`/api/shifts?plant=${plant}`, { cache: "no-store" });
        const data = await res.json();
        if (data.shifts && data.shifts.length > 0) {
          setShiftConfigs(data.shifts);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const saveBusinessDays = async () => {
    if (!user || !metricsFromMonth) return;
    setSavingBusinessDays(true);
    try {
      const res = await fetch('/api/business-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plant: user.plant,
          yearMonth: metricsFromMonth,
          business_days: parseInt(businessDaysInput, 10)
        })
      });
      const json = await res.json();
      if (res.ok) {
        alert('Días hábiles guardados correctamente');
        fetchData('metrics', user.plant);
      } else {
        alert('Error: ' + json.error);
      }
    } catch (e) {
      alert('Error de red al guardar días hábiles');
    } finally {
      setSavingBusinessDays(false);
    }
  };

  const updateTaskStatus = async (id, status) => {
    try {
      const res = await fetch(`/api/tareas/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, supervisor_obs: quickObs[id] || '' })
      });
      if (res.ok) {
        setTasks(prev => prev.filter(t => t.id !== id));
        setQuickObs(prev => { const n = { ...prev }; delete n[id]; return n; });
      } else {
        alert("Hubo un error al actualizar la tarea");
      }
    } catch (err) {
      alert("Error de red al actualizar la tarea");
    }
  };

  const handleOpenEditModal = (t) => {
    const parseTimeVal = (val) => {
      if (!val) return '';
      if (typeof val === 'string' && val.includes('T')) return val.split('T')[1].substring(0, 5);
      return String(val).substring(0, 5);
    };

    const parseDateVal = (val) => {
      if (!val) return '';
      if (typeof val === 'string') return val.slice(0, 10);
      try {
        return new Date(val).toISOString().slice(0, 10);
      } catch (e) {
        return '';
      }
    };

    const defaultDate = parseDateVal(t.task_date) || new Date().toISOString().slice(0, 10);

    const parseDateTimeParts = (dtVal, fallbackD, fallbackT) => {
      if (!dtVal) return { date: fallbackD || defaultDate, time: fallbackT || '' };
      const str = String(dtVal);
      if (str.endsWith('Z')) {
        try {
          const dObj = new Date(str);
          // Usar métodos UTC para evitar que el offset local (ej: UTC-3) reste horas incorrectamente
          const y = dObj.getUTCFullYear();
          const m = String(dObj.getUTCMonth() + 1).padStart(2, '0');
          const d = String(dObj.getUTCDate()).padStart(2, '0');
          const hh = String(dObj.getUTCHours()).padStart(2, '0');
          const mm = String(dObj.getUTCMinutes()).padStart(2, '0');
          return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
        } catch(e) {}
      }
      if (str.includes('T')) {
        const [d, timePart] = str.split('T');
        return { date: d || fallbackD || defaultDate, time: (timePart || '').substring(0, 5) };
      }
      if (str.includes(' ')) {
        const [d, timePart] = str.split(' ');
        return { date: d || fallbackD || defaultDate, time: (timePart || '').substring(0, 5) };
      }
      return { date: fallbackD || defaultDate, time: fallbackT || '' };
    };

    const startOutParts = parseDateTimeParts(t.start_out_time, defaultDate, t.start_time_fmt || parseTimeVal(t.start_time));
    const endOutParts = parseDateTimeParts(t.end_out_time, defaultDate, t.end_time_fmt || parseTimeVal(t.end_time));

    let normType = t.task_type || '';
    if (normType.toLowerCase().includes('maquina') || normType.toLowerCase().includes('máquina')) {
      normType = 'Mantenimiento de máquina (OT)';
    } else if (normType.toLowerCase().includes('edilicio')) {
      normType = 'Mantenimiento edilicio / varios';
    } else if (normType.toLowerCase().includes('ausentismo')) {
      normType = 'Ausentismo / no productivo';
    } else {
      normType = 'Mantenimiento de máquina (OT)';
    }

    let parsedCompanions = [];
    if (t.companions) {
      try {
        parsedCompanions = typeof t.companions === 'string' ? JSON.parse(t.companions) : t.companions;
        if (!Array.isArray(parsedCompanions)) parsedCompanions = [];
      } catch (e) {
        parsedCompanions = [];
      }
    }

    setEditingTask({
      ...t,
      task_date_raw: defaultDate,
      start_time: t.start_time_fmt || parseTimeVal(t.start_time),
      end_time: t.end_time_fmt || parseTimeVal(t.end_time),
      task_type: normType,
      machine_id: t.machine_id || '',
      nature: t.nature || '',
      category: t.category || '',
      description: t.description || '',
      deviation: t.deviation || '',
      observaciones: t.observaciones || '',
      supervisor_obs: t.supervisor_obs || '',
      affects_availability: !!t.affects_availability,
      start_out_date: startOutParts.date,
      start_out_time: startOutParts.time,
      end_out_date: endOutParts.date,
      end_out_time: endOutParts.time,
      stop_time_minutes: null,
      final_state: t.final_state || 'Funcional',
      companions: parsedCompanions
    });
  };

  const handleDeleteTask = async (id) => {
    if (!confirm("¿Estás seguro de que deseas eliminar esta tarea definitivamente? Se eliminará de la base de datos y dejará de impactar en los indicadores y métricas.")) {
      return;
    }
    try {
      const res = await fetch(`/api/tareas/${id}`, {
        method: 'DELETE',
        headers: {
          'x-user-role': user?.role || ''
        }
      });
      const data = await res.json();
      if (res.ok) {
        setHistoryTasks(prev => prev.filter(t => t.id !== id));
        setTasks(prev => prev.filter(t => t.id !== id));
        alert("Tarea eliminada correctamente.");
      } else {
        alert(data.error || "Error al eliminar la tarea.");
      }
    } catch (err) {
      alert("Error de red al intentar eliminar la tarea.");
    }
  };

  const saveTaskEdit = async () => {
    if (!editingTask) return;
    try {
      const isMach = (editingTask.task_type || '').toLowerCase().includes('maquina') || (editingTask.task_type || '').toLowerCase().includes('máquina');
      const res = await fetch(`/api/tareas/${editingTask.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': user?.role || ''
        },
        body: JSON.stringify({
          task_date: editingTask.task_date_raw || editingTask.task_date,
          start_time: editingTask.start_time,
          end_time: editingTask.end_time,
          description: editingTask.description,
          deviation: editingTask.deviation,
          observaciones: editingTask.observaciones,
          supervisor_obs: editingTask.supervisor_obs,
          task_type: editingTask.task_type,
          machine_id: isMach ? (editingTask.machine_id || null) : null,
          nature: isMach ? (editingTask.nature || null) : null,
          category: !isMach ? (editingTask.category || null) : null,
          affects_availability: isMach ? !!editingTask.affects_availability : false,
          start_out_date: isMach && editingTask.affects_availability ? editingTask.start_out_date : null,
          start_out_time: isMach && editingTask.affects_availability ? editingTask.start_out_time : null,
          end_out_date: isMach && editingTask.affects_availability ? editingTask.end_out_date : null,
          end_out_time: isMach && editingTask.affects_availability ? editingTask.end_out_time : null,
          stop_time_minutes: null,
          final_state: isMach && editingTask.affects_availability ? (editingTask.final_state || 'Funcional') : null,
          companions: editingTask.companions || []
        })
      });
      if (res.ok) {
        setEditingTask(null);
        fetchData(activeTab, user.plant);
        alert("Tarea actualizada correctamente.");
      } else {
        const data = await res.json();
        alert(data.error || "Error al guardar la edición");
      }
    } catch (err) {
      alert("Error de red al guardar");
    }
  };

  const handleAvailabilityChange = (id, field, value) => {
    setMachineAvailability(prev => prev.map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const saveMachineAvailability = async (id, start, end) => {
    try {
      const res = await fetch('/api/machines/availability', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, productive_start: start || null, productive_end: end || null })
      });
      if (res.ok) {
        alert("Horario actualizado correctamente");
      } else {
        alert("Error al actualizar horario");
      }
    } catch (e) {
      alert("Error de red");
    }
  };

  const handleClearMachineAvailability = async (id) => {
    if (!window.confirm("¿Seguro que deseas dejar esta máquina sin horario productivo asignado?")) {
      return;
    }
    handleAvailabilityChange(id, 'productive_start', '');
    handleAvailabilityChange(id, 'productive_end', '');
    await saveMachineAvailability(id, null, null);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'APPROVED': return <span style={{ background: '#dcfce7', color: '#166534', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>APROBADO</span>;
      case 'REJECTED': return <span style={{ background: '#fee2e2', color: '#991b1b', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>RECHAZADO</span>;
      default: return <span style={{ background: '#fef08a', color: '#854d0e', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>PENDIENTE</span>;
    }
  };

  const formatMinutesToHours = (totalMins) => {
    if (!totalMins) return '0h 0m';
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return `${h}h ${m}m`;
  };

  const getCompanionsText = (companionsJson) => {
    if (!companionsJson) return null;
    try {
      const comps = typeof companionsJson === 'string' ? JSON.parse(companionsJson) : companionsJson;
      if (!Array.isArray(comps) || comps.length === 0) return null;
      const names = comps.map(cId => {
        const op = operariosList.find(o => o.id === cId);
        return op ? op.full_name : 'Operario Desconocido';
      });
      return `Con ${names.join(', ')} (${comps.length + 1} operarios en total)`;
    } catch (e) {
      return null;
    }
  };

  const renderKpiBadge = (val, isPercentage = true) => {
    if (val === null || val === undefined) {
      return <span style={{ background: '#f1f5f9', color: '#64748b', padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1rem', fontWeight: 'bold' }}>⚠️ Sin Horario</span>;
    }
    let bg = '#dcfce7';
    let color = '#166534';
    if (val < 85) {
      bg = '#fee2e2';
      color = '#991b1b';
    } else if (val < 95) {
      bg = '#fef08a';
      color = '#854d0e';
    }
    return (
      <span style={{ background: bg, color: color, padding: '0.3rem 0.75rem', borderRadius: '6px', fontSize: '1.35rem', fontWeight: 'bold' }}>
        {val}{isPercentage ? '%' : ''}
      </span>
    );
  };

  // Badge con umbrales personalizados por indicador.
  // Normal (más = mejor): redBelow, yellowBelow. Verde si val >= yellowBelow, amarillo si >= redBelow, rojo si < redBelow.
  // Invertido (más = peor): inverted=true, redAbove, yellowAbove. Verde si val <= yellowAbove, amarillo si <= redAbove, rojo si > redAbove.
  const [generatingReportMachineId, setGeneratingReportMachineId] = useState(null);
  const [printingChecklistTaskId, setPrintingChecklistTaskId] = useState(null);

  const handlePrintChecklistDirect = async (taskId) => {
    try {
      setPrintingChecklistTaskId(taskId);
      const res = await fetch(`/api/tareas/${taskId}/checklist`);
      const data = await res.json();
      if (!res.ok || !data.hasChecklist) {
        alert(data.message || 'No se encontró checklist asociado a esta tarea.');
        return;
      }
      printChecklistReport(data.checklist, user?.plant || 'GENERAL');
    } catch (err) {
      console.error(err);
      alert('Error de conexión al obtener el checklist para imprimir.');
    } finally {
      setPrintingChecklistTaskId(null);
    }
  };

  const handleGenerateMachineReport = async (machineMetric) => {
    try {
      setGeneratingReportMachineId(machineMetric.id);
      const url = `/api/machines/interventions-report?machineId=${machineMetric.id}&plant=${encodeURIComponent(user?.plant || 'ALL')}&fromMonth=${metricsFromMonth}&toMonth=${metricsToMonth}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Error al obtener las tareas de la máquina');
      }

      const tasks = data.tasks || [];
      const machineName = machineMetric.name || data.machine?.name || 'Máquina';
      const plantName = user?.plant || data.machine?.plant || 'Todas';
      const fromLabel = metricsFromMonth;
      const toLabel = metricsToMonth;
      const totalTareas = tasks.length;
      const totalFallas = machineMetric.failure_interventions || 0;
      const paradaFalla = machineMetric.failure_stop_minutes > 0 ? formatMinutesToHours(machineMetric.failure_stop_minutes) : '-';
      const tmdr = machineMetric.tmdr_minutes > 0 ? formatMinutesToHours(Math.round(machineMetric.tmdr_minutes)) : '-';
      const tmef = machineMetric.tmef_hours !== null ? `${machineMetric.tmef_hours} hs` : (machineMetric.operating_hours > 0 ? `${machineMetric.operating_hours} hs (Sin fallas)` : '-');

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert('Por favor habilita las ventanas emergentes (popups) para generar el PDF.');
        setGeneratingReportMachineId(null);
        return;
      }

      const rowsHtml = tasks.map((t, idx) => `
        <tr style="background: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #0284c7; text-align: center; white-space: nowrap;">
            ${formatMinutesToHours(t.total_time_minutes)}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #1e293b; max-width: 280px; word-break: break-word;">
            ${t.description || '-'}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #475569; max-width: 220px; word-break: break-word;">
            ${t.deviation && t.deviation !== '-' ? `<span style="color: #b91c1c; font-weight: 600;">${t.deviation}</span>` : '-'}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-weight: 700; white-space: nowrap;">
            <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; ${t.afecto_disponibilidad === 'SÍ' ? 'background: #fee2e2; color: #991b1b;' : 'background: #dcfce7; color: #166534;'}">
              ${t.afecto_disponibilidad}
            </span>
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #b91c1c; font-weight: 600; white-space: nowrap;">
            ${t.stop_time_minutes > 0 ? formatMinutesToHours(t.stop_time_minutes) : '-'}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #334155; white-space: nowrap;">
            ${t.task_date || '-'}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #1e293b;">
            <div style="font-weight: 600;">${t.operator_name || '-'}</div>
            ${t.companions && t.companions !== '-' ? `<div style="font-size: 11px; color: #64748b;">Acomp: ${t.companions}</div>` : ''}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; color: #475569; white-space: nowrap;">
            <div><strong>${t.task_type}</strong></div>
            ${t.nature && t.nature !== '-' ? `<div style="color: #64748b;">${t.nature}</div>` : ''}
          </td>
        </tr>
      `).join('');

      const emptyRowHtml = `
        <tr>
          <td colspan="8" style="padding: 24px; text-align: center; color: #64748b; font-size: 13px;">
            No se registraron tareas aprobadas para esta máquina en el período seleccionado (${fromLabel} a ${toLabel}).
          </td>
        </tr>
      `;

      const htmlContent = `
        <!DOCTYPE html>
        <html lang="es">
        <head>
          <meta charset="utf-8">
          <title>Informe de Intervenciones - ${machineName}</title>
          <style>
            @page {
              size: A4 landscape;
              margin: 12mm 10mm 12mm 10mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              color: #0f172a;
              margin: 0;
              padding: 16px;
              background: #ffffff;
            }
            .header-container {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 3px solid #b91c1c;
              padding-bottom: 12px;
              margin-bottom: 16px;
            }
            .header-left {
              display: flex;
              align-items: center;
              gap: 16px;
            }
            .logo-serin {
              height: 48px;
              width: auto;
              object-fit: contain;
            }
            .report-title {
              margin: 0;
              font-size: 20px;
              font-weight: 800;
              color: #b91c1c;
              letter-spacing: -0.5px;
            }
            .report-subtitle {
              margin: 3px 0 0 0;
              font-size: 13px;
              color: #475569;
            }
            .header-right {
              text-align: right;
              font-size: 11px;
              color: #64748b;
            }
            .header-right strong {
              color: #0f172a;
            }
            .kpi-cards {
              display: grid;
              grid-template-columns: repeat(5, 1fr);
              gap: 10px;
              margin-bottom: 16px;
            }
            .kpi-card {
              border: 1px solid #cbd5e1;
              border-radius: 8px;
              padding: 8px 12px;
              background: #f8fafc;
            }
            .kpi-label {
              font-size: 10px;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              color: #64748b;
              font-weight: 700;
              margin-bottom: 4px;
            }
            .kpi-value {
              font-size: 16px;
              font-weight: 800;
              color: #0f172a;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 12px;
            }
            th {
              background: #1e293b;
              color: #ffffff;
              padding: 8px 10px;
              font-size: 11px;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              border: 1px solid #1e293b;
            }
            td {
              border: 1px solid #e2e8f0;
            }
            .no-print-bar {
              background: #0f172a;
              color: white;
              padding: 10px 16px;
              border-radius: 8px;
              margin-bottom: 16px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            }
            .btn-print {
              background: #b91c1c;
              color: white;
              border: none;
              padding: 8px 16px;
              border-radius: 6px;
              font-weight: 700;
              font-size: 13px;
              cursor: pointer;
            }
            .btn-print:hover {
              background: #991b1b;
            }
            @media print {
              .no-print-bar {
                display: none !important;
              }
              body {
                padding: 0;
              }
              tr {
                page-break-inside: avoid;
              }
            }
          </style>
        </head>
        <body>
          <div class="no-print-bar">
            <span><strong>Vista Previa del Informe de Máquina</strong> — Haga clic en "Imprimir / Guardar en PDF" o presione Ctrl+P.</span>
            <button class="btn-print" onclick="window.print()">🖨️ Imprimir / Guardar en PDF</button>
          </div>

          <div class="header-container">
            <div class="header-left">
              <img src="/logo-serin.png" alt="Grupo Serin" class="logo-serin" onerror="this.style.display='none'">
              <div>
                <h1 class="report-title">INFORME DE INTERVENCIONES Y CONFIABILIDAD</h1>
                <p class="report-subtitle"><strong>Equipo:</strong> ${machineName} | <strong>Planta / Sucursal:</strong> ${plantName}</p>
              </div>
            </div>
            <div class="header-right">
              <div><strong>Período evaluado:</strong> ${fromLabel} a ${toLabel}</div>
              <div><strong>Fecha de emisión:</strong> ${new Date().toLocaleDateString('es-AR')} ${new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</div>
              <div><strong>Total intervenciones:</strong> ${totalTareas}</div>
            </div>
          </div>

          <div class="kpi-cards">
            <div class="kpi-card">
              <div class="kpi-label">Total Tareas</div>
              <div class="kpi-value">${totalTareas}</div>
            </div>
            <div class="kpi-card" style="border-left: 4px solid ${totalFallas > 0 ? '#dc2626' : '#16a34a'};">
              <div class="kpi-label">Fallas Correctivas</div>
              <div class="kpi-value" style="color: ${totalFallas > 0 ? '#dc2626' : '#16a34a'};">${totalFallas}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Tiempo Parada Falla</div>
              <div class="kpi-value" style="color: #b91c1c;">${paradaFalla}</div>
            </div>
            <div class="kpi-card" style="border-left: 4px solid #ea580c;">
              <div class="kpi-label">TMDR (Tiempo Medio Reparación)</div>
              <div class="kpi-value" style="color: #ea580c;">${tmdr}</div>
            </div>
            <div class="kpi-card" style="border-left: 4px solid #0284c7;">
              <div class="kpi-label">TMEF (Tiempo Medio Entre Fallas)</div>
              <div class="kpi-value" style="color: #0284c7;">${tmef}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 80px; text-align: center;">Tiempo Interv.</th>
                <th>Labor Realizada</th>
                <th>Desviación</th>
                <th style="width: 85px; text-align: center;">¿Afectó Disp.?</th>
                <th style="width: 85px; text-align: center;">Parada Máq.</th>
                <th style="width: 80px; text-align: center;">Fecha</th>
                <th style="width: 170px;">Operario / Acompañantes</th>
                <th style="width: 130px;">Tipo / Naturaleza</th>
              </tr>
            </thead>
            <tbody>
              ${tasks.length > 0 ? rowsHtml : emptyRowHtml}
            </tbody>
          </table>

          <div style="margin-top: 16px; font-size: 11px; color: #64748b; text-align: right; border-top: 1px solid #e2e8f0; padding-top: 8px;">
            Sistema de Gestión de Mantenimiento — Grupo Serin • Tareas ordenadas de mayor a menor por tiempo de intervención.
          </div>

          <script>
            // Disparar ventana de impresión automáticamente una vez cargado el documento
            window.addEventListener('load', function() {
              setTimeout(function() {
                window.print();
              }, 400);
            });
          </script>
        </body>
        </html>
      `;

      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();

    } catch (err) {
      console.error('Error generando reporte de máquina:', err);
      alert('Error al generar el informe: ' + err.message);
    } finally {
      setGeneratingReportMachineId(null);
    }
  };

  const renderKpiBadgeThreshold = (val, { redBelow, yellowBelow, redAbove, yellowAbove, inverted = false } = {}) => {
    if (val === null || val === undefined) {
      return <span style={{ background: '#f1f5f9', color: '#64748b', padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1rem', fontWeight: 'bold' }}>⚠️ Sin Horario</span>;
    }
    let bg = '#dcfce7';
    let color = '#166534';
    if (!inverted) {
      if (val < redBelow) { bg = '#fee2e2'; color = '#991b1b'; }
      else if (val < yellowBelow) { bg = '#fef08a'; color = '#854d0e'; }
    } else {
      if (val > redAbove) { bg = '#fee2e2'; color = '#991b1b'; }
      else if (val > yellowAbove) { bg = '#fef08a'; color = '#854d0e'; }
    }
    return (
      <span style={{ background: bg, color: color, padding: '0.3rem 0.75rem', borderRadius: '6px', fontSize: '1.35rem', fontWeight: 'bold' }}>
        {val}%
      </span>
    );
  };

  const renderComplianceBadge = (val, tipo) => {

    if (val === null || val === undefined) {
      return (
        <span style={{ background: '#f1f5f9', color: '#64748b', padding: '0.3rem 0.75rem', borderRadius: '6px', fontSize: '1rem', fontWeight: 'bold' }}>
          Sin Prog.
        </span>
      );
    }
    const isExitoso = tipo === 'PREVENTIVO' 
      ? val === 100 
      : tipo === 'TAREAS_PROGRAMADAS' 
        ? val >= 85 
        : val >= 90;
    const bg = isExitoso ? '#dcfce7' : '#fee2e2';
    const color = isExitoso ? '#166534' : '#991b1b';
    return (
      <span style={{ background: bg, color: color, padding: '0.3rem 0.75rem', borderRadius: '6px', fontSize: '1.35rem', fontWeight: 'bold' }}>
        {val}%
      </span>
    );
  };

  const renderMtoComplianceSection = () => {
    const comp = metrics?.mtoCompliance || {};
    const prev = comp.preventivos || {};
    const auto = comp.autonomos || {};
    const prog = comp.tareas_programadas || {};

    // Indicador de reprogramados: rojo si >= 25%, verde si < 25%
    const pctRep = prev.porcentaje_reprogramado;
    const repBorderColor = pctRep === null ? '#94a3b8' : (pctRep >= 25 ? '#dc2626' : '#16a34a');
    const repBadgeBg = pctRep === null ? '#f1f5f9' : (pctRep >= 25 ? '#fee2e2' : '#dcfce7');
    const repBadgeColor = pctRep === null ? '#64748b' : (pctRep >= 25 ? '#991b1b' : '#166534');

    // Indicador de postergados autónomos
    const pctPost = auto.porcentaje_postergado;
    const postBorderColor = pctPost === null || pctPost === 0 ? '#94a3b8' : '#f59e0b';
    const postBadgeBg = pctPost === null ? '#f1f5f9' : (pctPost === 0 ? '#dcfce7' : '#fef3c7');
    const postBadgeColor = pctPost === null ? '#64748b' : (pctPost === 0 ? '#166534' : '#92400e');

    return (
      <div style={{ marginTop: '1.5rem', marginBottom: '2rem' }}>
        <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          📋 Indicadores de Cumplimiento de Mantenimiento ({user?.plant})
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          
          {/* % Cumplimiento Preventivos */}
          <div className="card" style={{
            padding: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderLeft: `4px solid ${prev.porcentaje_cumplimiento === null ? '#94a3b8' : (prev.porcentaje_cumplimiento === 100 ? '#16a34a' : '#dc2626')}`
          }}>
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>
                % Cumplimiento Preventivos
              </strong>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Meta: 100% | Cumplidos: <strong>{prev.total_cumplidas || 0}</strong> de <strong>{prev.total_programadas || 0}</strong> programados
              </span>
            </div>
            {renderComplianceBadge(prev.porcentaje_cumplimiento, 'PREVENTIVO')}
          </div>

          {/* % Cumplimiento Autónomos */}
          <div className="card" style={{
            padding: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderLeft: `4px solid ${auto.porcentaje_cumplimiento === null ? '#94a3b8' : (auto.porcentaje_cumplimiento >= 90 ? '#16a34a' : '#dc2626')}`
          }}>
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>
                % Cumplimiento Autónomos
              </strong>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Meta: ≥ 90% | Cumplidos: <strong>{auto.total_cumplidas || 0}</strong> de <strong>{auto.total_programadas || 0}</strong> programados
              </span>
            </div>
            {renderComplianceBadge(auto.porcentaje_cumplimiento, 'AUTONOMO')}
          </div>

          {/* % Cumplimiento Tareas Programadas */}
          <div className="card" style={{
            padding: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderLeft: `4px solid ${prog.porcentaje_cumplimiento === null ? '#94a3b8' : (prog.porcentaje_cumplimiento >= 85 ? '#16a34a' : '#dc2626')}`
          }}>
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>
                % Cumplimiento tareas programadas
              </strong>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Meta: ≥ 85% | Realizadas: <strong>{prog.total_cumplidas || 0}</strong> de <strong>{prog.total_programadas || 0}</strong> programadas
              </span>
            </div>
            {renderComplianceBadge(prog.porcentaje_cumplimiento, 'TAREAS_PROGRAMADAS')}
          </div>

          {/* % Preventivos Reprogramados */}
          <div className="card" style={{
            padding: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderLeft: `4px solid ${repBorderColor}`
          }}>
            <div>
              <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>
                % Preventivos Reprogramados
              </strong>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Umbral: &lt; 25% | Reprogramados: <strong>{prev.total_reprogramadas || 0}</strong> de <strong>{prev.total_programadas || 0}</strong> planificados
              </span>
              {pctRep !== null && pctRep >= 25 && (
                <span style={{ display: 'block', fontSize: '0.78rem', color: '#991b1b', marginTop: '0.25rem', fontWeight: 600 }}>
                  ⚠️ Alto nivel de postergaciones
                </span>
              )}
            </div>
            <span style={{ background: repBadgeBg, color: repBadgeColor, padding: '0.3rem 0.75rem', borderRadius: '6px', fontSize: '1.35rem', fontWeight: 'bold' }}>
              {pctRep !== null ? `${pctRep}%` : 'S/D'}
            </span>
          </div>

          {/* % Autónomos Postergados */}
          <div className="card" style={{
            padding: '1.25rem',
            borderLeft: `4px solid ${postBorderColor}`
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>
                  % Autónomos Postergados
                </strong>
                <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                  Postergados: <strong>{auto.total_postergadas || 0}</strong> de <strong>{auto.total_programadas || 0}</strong> programados
                </span>
              </div>
              <span style={{ background: postBadgeBg, color: postBadgeColor, padding: '0.3rem 0.75rem', borderRadius: '6px', fontSize: '1.35rem', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                {pctPost !== null ? `${pctPost}%` : 'S/D'}
              </span>
            </div>
            {auto.desglose_postergados && auto.total_postergadas > 0 && (
              <div style={{ marginTop: '0.75rem', borderTop: '1px solid #fde68a', paddingTop: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                {auto.desglose_postergados.map(d => d.cantidad > 0 && (
                  <div key={d.motivo} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                    <span style={{ color: '#78350f', fontWeight: 500 }}>{d.motivo}</span>
                    <span style={{ fontWeight: 700, color: '#92400e', background: '#fef3c7', padding: '0.1rem 0.45rem', borderRadius: '4px' }}>{d.cantidad}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    );
  };


  const renderReliabilityKpis = (reliability) => {
    if (!reliability) return null;
    const { tmdr_minutes, tmdr_hours, tmef_hours, total_failures, total_stop_minutes, total_operating_hours } = reliability;

    return (
      <div style={{ marginTop: '0.5rem', marginBottom: '1.75rem' }}>
        <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          📈 Indicadores de Eficiencia y Confiabilidad (TMDR y TMEF)
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
          {/* TMDR: Tiempo Promedio de Reparación */}
          <div className="card" style={{ padding: '1.5rem', borderLeft: '5px solid #ea580c', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#ea580c', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Eficiencia del Equipo Técnico
                </span>
                <h4 style={{ margin: '0.35rem 0 0.5rem 0', fontSize: '1.2rem', color: '#1e293b', fontWeight: 700 }}>
                  ⏱️ Tiempo promedio de reparación (TMDR)
                </h4>
              </div>
              <span style={{ background: '#ffedd5', color: '#9a3412', padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                MTTR
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', margin: '0.75rem 0' }}>
              <span style={{ fontSize: '2.2rem', fontWeight: '800', color: '#ea580c' }}>
                {tmdr_minutes > 0 ? formatMinutesToHours(Math.round(tmdr_minutes)) : '0h 0m'}
              </span>
            </div>

            <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: '#475569', lineHeight: 1.4 }}>
              Duración media de las intervenciones correctivas para solucionar una falla técnica.
            </p>

            <div style={{ background: '#f8fafc', borderTop: '1px solid #e2e8f0', paddingTop: '0.6rem', fontSize: '0.8rem', color: '#64748b', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>Minutos totales de parada por falla: <strong>{total_stop_minutes || 0} min</strong></span>
              <span>Intervenciones correctivas: <strong>{total_failures || 0}</strong></span>
            </div>
          </div>

          {/* TMEF: Tiempo Promedio Entre Fallas */}
          <div className="card" style={{ padding: '1.5rem', borderLeft: '5px solid #0284c7', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Confiabilidad del Activo
                </span>
                <h4 style={{ margin: '0.35rem 0 0.5rem 0', fontSize: '1.2rem', color: '#1e293b', fontWeight: 700 }}>
                  🛡️ Tiempo promedio entre fallas (TMEF)
                </h4>
              </div>
              <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                MTBF
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', margin: '0.75rem 0' }}>
              <span style={{ fontSize: '2.2rem', fontWeight: '800', color: tmef_hours !== null ? '#0284c7' : '#16a34a' }}>
                {tmef_hours !== null ? `${tmef_hours} hs` : 'Sin fallas'}
              </span>
              {tmef_hours === null && (
                <span style={{ fontSize: '0.9rem', color: '#16a34a', fontWeight: '600' }}>
                  (100% Operativo)
                </span>
              )}
            </div>

            <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: '#475569', lineHeight: 1.4 }}>
              Intervalo promedio de operación continua de los equipos sin presentar fallas.
            </p>

            <div style={{ background: '#f8fafc', borderTop: '1px solid #e2e8f0', paddingTop: '0.6rem', fontSize: '0.8rem', color: '#64748b', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span>Tiempo total operativo: <strong>{total_operating_hours || 0} hs</strong></span>
              <span>Número total de paradas: <strong>{total_failures || 0}</strong></span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (!user) {
    return <div style={{ padding: "2rem", textAlign: "center" }}>Cargando panel de supervisor...</div>;
  }

  const renderTabs = () => (
    <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
      <button
        onClick={() => setActiveTab('pending')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'pending' ? 'bold' : 'normal', color: activeTab === 'pending' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'pending' ? '3px solid var(--primary)' : 'none' }}
      >
        Tareas Pendientes
      </button>
      <button
        onClick={() => setActiveTab('rpmto001')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'rpmto001' ? 'bold' : 'normal', color: activeTab === 'rpmto001' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'rpmto001' ? '3px solid var(--primary)' : 'none' }}
      >
        📋 RPMTO001
      </button>
      <button
        onClick={() => setActiveTab('history')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'history' ? 'bold' : 'normal', color: activeTab === 'history' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'history' ? '3px solid var(--primary)' : 'none' }}
      >
        Historial General
      </button>
      <button
        onClick={() => setActiveTab('machines')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'machines' ? 'bold' : 'normal', color: activeTab === 'machines' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'machines' ? '3px solid var(--primary)' : 'none' }}
      >
        Máquinas Paradas
      </button>
      <button
        onClick={() => setActiveTab('availability')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'availability' ? 'bold' : 'normal', color: activeTab === 'availability' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'availability' ? '3px solid var(--primary)' : 'none' }}
      >
        Disponibilidad máquinas
      </button>
      <button
        onClick={() => setActiveTab('metrics')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'metrics' ? 'bold' : 'normal', color: activeTab === 'metrics' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'metrics' ? '3px solid var(--primary)' : 'none' }}
      >
        Indicadores
      </button>
      <button
        onClick={() => setActiveTab('annual_board')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'annual_board' ? 'bold' : 'normal', color: activeTab === 'annual_board' ? '#4f46e5' : 'var(--text-muted)', borderBottom: activeTab === 'annual_board' ? '3px solid #4f46e5' : 'none' }}
      >
        📅 Tablero Anual
      </button>
      <button
        onClick={() => setActiveTab('shifts')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'shifts' ? 'bold' : 'normal', color: activeTab === 'shifts' ? 'var(--primary)' : 'var(--text-muted)', borderBottom: activeTab === 'shifts' ? '3px solid var(--primary)' : 'none' }}
      >
        Horarios de Turnos
      </button>
      <button
        onClick={() => setActiveTab('autonomos')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'autonomos' ? 'bold' : 'normal', color: activeTab === 'autonomos' ? '#0284c7' : 'var(--text-muted)', borderBottom: activeTab === 'autonomos' ? '3px solid #0284c7' : 'none' }}
      >
        ⚙️ Autónomos
      </button>
      <button
        onClick={() => setActiveTab('preventivos')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'preventivos' ? 'bold' : 'normal', color: activeTab === 'preventivos' ? '#0d9488' : 'var(--text-muted)', borderBottom: activeTab === 'preventivos' ? '3px solid #0d9488' : 'none' }}
      >
        🛠️ Preventivos
      </button>
      <button
        onClick={() => setActiveTab('tareas_programadas')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'tareas_programadas' ? 'bold' : 'normal', color: activeTab === 'tareas_programadas' ? '#7c3aed' : 'var(--text-muted)', borderBottom: activeTab === 'tareas_programadas' ? '3px solid #7c3aed' : 'none' }}
      >
        📅 Tareas Programadas
      </button>
      <button
        onClick={() => setActiveTab('rpcmc002')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'rpcmc002' ? 'bold' : 'normal', color: activeTab === 'rpcmc002' ? '#059669' : 'var(--text-muted)', borderBottom: activeTab === 'rpcmc002' ? '3px solid #059669' : 'none' }}
      >
        📐 RPCMC002
      </button>
      <button
        onClick={() => setActiveTab('horometros')}
        style={{ background: 'none', border: 'none', padding: '0.5rem 1rem', fontSize: '1.1rem', cursor: 'pointer', fontWeight: activeTab === 'horometros' ? 'bold' : 'normal', color: activeTab === 'horometros' ? '#d97706' : 'var(--text-muted)', borderBottom: activeTab === 'horometros' ? '3px solid #d97706' : 'none' }}
      >
        ⏱️ Horómetros
      </button>
    </div>
  );

  const uniqueOperators = [...new Set(tasks.map(t => t.operator_name))].filter(Boolean);

  const filteredPendingTasks = tasks.filter(t => {
    let match = true;
    if (pendingOperator) {
      match = match && t.operator_name === pendingOperator;
    }
    if (t.task_date) {
      const dateStr = t.task_date.slice(0, 10);
      if (pendingDateFrom && dateStr < pendingDateFrom) match = false;
      if (pendingDateTo && dateStr > pendingDateTo) match = false;
    }
    return match;
  });

  // Opciones Oficiales RPMTO001 con tonalidades vivas y bien diferenciadas
  const RPMTO_STATUSES = [
    { value: 'Azul: En posibilidad de realización', label: '🔵 Azul: En posibilidad de realización (insumos disponibles)', short: 'Posibilidad de realización', bg: '#93c5fd', color: '#1e3a8a', border: '#60a5fa', badgeBg: '#2563eb' },
    { value: 'Amarillo: Tarea pendiente insumos', label: '🟡 Amarillo: Tarea pendiente (comprar/fabricar insumos)', short: 'Pendiente insumos', bg: '#fef08a', color: '#713f12', border: '#facc15', badgeBg: '#d97706' },
    { value: 'Verde: Tarea realizada', label: '🟢 Verde: Tarea realizada', short: 'Realizada', bg: '#86efac', color: '#064e3b', border: '#4ade80', badgeBg: '#059669' },
    { value: 'Rojo: Tarea cancelada', label: '🔴 Rojo: Tarea cancelada', short: 'Cancelada', bg: '#fca5a5', color: '#7f1d1d', border: '#f87171', badgeBg: '#dc2626' }
  ];

  const formatMachineCodeOnly = (str) => {
    if (!str) return '-';
    const clean = str.trim();
    // 1. Si el nombre comienza con "CODIGO - ...", extraer el código inicial
    if (clean.includes(' - ')) {
      const parts = clean.split(' - ').map(p => p.trim());
      if (parts[0].length <= 8) return parts[0];
    }
    // 2. Si no tiene " - ", buscar si tiene código corto al inicio (ej: "K18 Soldadora...")
    const startCodeMatch = clean.match(/^([A-Za-z0-9]{2,6})\b/);
    if (startCodeMatch) {
      return startCodeMatch[1];
    }
    // 3. Si no tiene código al inicio, verificar si tiene código entre paréntesis
    const parenMatch = clean.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1].trim().length <= 8) {
      return parenMatch[1].trim();
    }
    if (clean.includes(' - ')) {
      const parts = clean.split(' - ').map(p => p.trim());
      if (parts[1] && parts[1].length <= 8) return parts[1];
      return parts[0];
    }
    return clean;
  };

  const getRpmtoRowStyle = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('verde') || s.includes('realizada')) {
      return { background: '#86efac', color: '#064e3b', borderBottom: '2px solid #4ade80', isClosed: true };
    }
    if (s.includes('amarillo') || s.includes('pendiente')) {
      return { background: '#fef08a', color: '#713f12', borderBottom: '2px solid #facc15', isClosed: false };
    }
    if (s.includes('azul') || s.includes('posibilidad')) {
      return { background: '#93c5fd', color: '#1e3a8a', borderBottom: '2px solid #60a5fa', isClosed: false };
    }
    if (s.includes('rojo') || s.includes('cancelada')) {
      return { background: '#fca5a5', color: '#7f1d1d', borderBottom: '2px solid #f87171', isClosed: true };
    }
    return { background: '#ffffff', color: '#1e293b', borderBottom: '1px solid #e2e8f0', isClosed: false };
  };

  const getCriticalityBadge = (val) => {
    const n = parseInt(val, 10) || 50;
    let bg = '#e0f2fe';
    let text = '#0369a1';
    if (n >= 80) {
      bg = '#fee2e2';
      text = '#991b1b';
    } else if (n >= 50) {
      bg = '#fef3c7';
      text = '#92400e';
    }
    return (
      <span style={{ background: bg, color: text, padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 'bold', fontSize: '0.85rem' }}>
        {n} / 100
      </span>
    );
  };

  const handleOpenRpmtoModal = (taskToEdit = null) => {
    if (taskToEdit) {
      setRpmtoEditingTask(taskToEdit);
      setRpmtoForm({
        id: taskToEdit.id,
        status: taskToEdit.status || 'Azul: En posibilidad de realización',
        machine_code: taskToEdit.machine_code || '',
        pending_work: taskToEdit.pending_work || '',
        criticality: taskToEdit.criticality || 50,
        requested_by: taskToEdit.requested_by || '',
        request_date: taskToEdit.request_date_fmt || (taskToEdit.request_date ? taskToEdit.request_date.slice(0, 10) : new Date().toISOString().slice(0, 10)),
        execution_date: taskToEdit.execution_date_fmt || (taskToEdit.execution_date ? taskToEdit.execution_date.slice(0, 10) : ''),
        supplies_needed: taskToEdit.supplies_needed || '',
        supplies_status: taskToEdit.supplies_status || 'Recursos disponibles',
        observation: taskToEdit.observation || '',
        estimated_man_hours: taskToEdit.estimated_man_hours !== undefined && taskToEdit.estimated_man_hours !== null ? taskToEdit.estimated_man_hours : ''
      });
    } else {
      setRpmtoEditingTask(null);
      setRpmtoForm({
        id: null,
        status: 'Azul: En posibilidad de realización',
        machine_code: '',
        pending_work: '',
        criticality: 50,
        requested_by: '',
        request_date: new Date().toISOString().slice(0, 10),
        execution_date: '',
        supplies_needed: '',
        supplies_status: 'Recursos disponibles',
        observation: '',
        estimated_man_hours: ''
      });
    }
    setRpmtoModalOpen(true);
  };

  const handleSaveRpmtoTask = async (e) => {
    e.preventDefault();
    if (!rpmtoForm.pending_work.trim()) {
      alert('Por favor describe el trabajo pendiente.');
      return;
    }
    setRpmtoSaving(true);
    try {
      const isEdit = Boolean(rpmtoForm.id);
      const url = '/api/rpmto001';
      const method = isEdit ? 'PUT' : 'POST';
      const payload = {
        ...rpmtoForm,
        plant: user.plant
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setRpmtoModalOpen(false);
        fetchData('rpmto001', user.plant);
      } else {
        alert(data.error || 'Error al guardar la tarea');
      }
    } catch (err) {
      console.error('Error saving RPMTO task:', err);
      alert('Error de conexión al guardar tarea');
    } finally {
      setRpmtoSaving(false);
    }
  };

  const handleQuickStatusChange = async (taskId, newStatus) => {
    try {
      let newSuppliesStatus = undefined;
      const s = (newStatus || '').toLowerCase();
      if (s.includes('azul') || s.includes('posibilidad')) {
        newSuppliesStatus = 'Recursos disponibles';
      } else if (s.includes('amarillo') || s.includes('pendiente')) {
        newSuppliesStatus = 'Necesario compra/fabricación';
      }

      const isDone = s.includes('verde') || s.includes('realizada');
      const todayDate = new Date().toISOString().slice(0, 10);

      setRpmtoTasks(prev => prev.map(t => {
        if (t.id === taskId) {
          return {
            ...t,
            status: newStatus,
            ...(newSuppliesStatus ? { supplies_status: newSuppliesStatus } : {}),
            ...(isDone && !t.execution_date ? { execution_date: todayDate, execution_date_fmt: todayDate } : {})
          };
        }
        return t;
      }));

      const payload = { id: taskId, status: newStatus };
      if (newSuppliesStatus) {
        payload.supplies_status = newSuppliesStatus;
      }
      if (isDone) {
        payload.execution_date = todayDate;
      }

      const res = await fetch('/api/rpmto001', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        fetchData('rpmto001', user.plant);
      } else {
        const data = await res.json();
        if (data.task) {
          setRpmtoTasks(prev => prev.map(t => t.id === taskId ? { ...t, ...data.task } : t));
        }
      }
    } catch (err) {
      console.error('Error changing status:', err);
      fetchData('rpmto001', user.plant);
    }
  };

  const handleDeleteRpmtoTask = async (taskId) => {
    if (!confirm('¿Estás seguro de que deseas eliminar esta tarea de la agenda?')) return;
    try {
      const res = await fetch(`/api/rpmto001?id=${taskId}`, { method: 'DELETE' });
      if (res.ok) {
        setRpmtoTasks(prev => prev.filter(t => t.id !== taskId));
      } else {
        alert('Error al eliminar la tarea');
      }
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  // Filtrado dinámico de tareas RPMTO001
  const uniqueRpmtoMachines = [...new Set(rpmtoTasks.map(t => formatMachineCodeOnly(t.machine_code)))].filter(x => x && x !== '-').sort();

  const filteredRpmtoTasks = rpmtoTasks.filter(t => {
    const rowStyle = getRpmtoRowStyle(t.status);
    // Si no está en "ver todas", ocultar realizadas y canceladas
    if (!rpmtoShowAll && rowStyle.isClosed) {
      return false;
    }
    if (rpmtoFilterStatus && t.status !== rpmtoFilterStatus) {
      return false;
    }
    if (rpmtoFilterMachine && formatMachineCodeOnly(t.machine_code) !== rpmtoFilterMachine) {
      return false;
    }
    if (rpmtoSearch) {
      const term = rpmtoSearch.toLowerCase();
      const mach = (t.machine_code || '').toLowerCase();
      const work = (t.pending_work || '').toLowerCase();
      const req = (t.requested_by || '').toLowerCase();
      const sup = (t.supplies_needed || '').toLowerCase();
      const obs = (t.observation || '').toLowerCase();
      if (!mach.includes(term) && !work.includes(term) && !req.includes(term) && !sup.includes(term) && !obs.includes(term)) {
        return false;
      }
    }
    return true;
  });

  const exportRpmtoExcel = () => {
    if (filteredRpmtoTasks.length === 0) return;

    let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
  <style>
    body { font-family: Calibri, 'Segoe UI', Arial, sans-serif; font-size: 11pt; margin: 20px; }
    table { border-collapse: collapse; width: 100%; }
    th { background-color: #1e293b; color: #ffffff; font-weight: bold; border: 1px solid #cbd5e1; padding: 10px 8px; text-align: left; font-size: 11pt; }
    td { border: 1px solid #cbd5e1; padding: 8px 10px; vertical-align: middle; font-size: 10.5pt; }
  </style>
</head>
<body>
  <h2 style="color: #0f172a; font-family: Calibri, sans-serif;">📋 Agenda de Tareas Pendientes (RPMTO001) - Planta ${user?.plant || 'GENERAL'}</h2>
  <p style="color: #64748b; font-size: 10pt; font-family: Calibri, sans-serif;">Fecha de exportación: ${new Date().toLocaleDateString('es-AR')}</p>
  <table border="1">
    <thead>
      <tr>
        <th style="background-color: #1e293b; color: #ffffff; text-align: left;">Estado tarea</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: center;">Código</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: left;">Trabajos pendientes</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: center;">Criterio</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: left;">Solicitó</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: center;">Fecha solicitud</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: center;">Fecha ejecución</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: left;">Insumos necesarios</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: center;">HH Estimadas</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: left;">Estado insumos</th>
        <th style="background-color: #1e293b; color: #ffffff; text-align: left;">Observación</th>
      </tr>
    </thead>
    <tbody>`;

    filteredRpmtoTasks.forEach(t => {
      const s = (t.status || '').toLowerCase();
      let bg = '#ffffff';
      let color = '#1e293b';
      let statusLabel = t.status || '';

      if (s.includes('verde') || s.includes('realizada')) {
        bg = '#86efac';
        color = '#064e3b';
        statusLabel = 'Tarea realizada';
      } else if (s.includes('amarillo') || s.includes('pendiente')) {
        bg = '#fef08a';
        color = '#713f12';
        statusLabel = 'Tarea pendiente (insumos)';
      } else if (s.includes('azul') || s.includes('posibilidad')) {
        bg = '#93c5fd';
        color = '#1e3a8a';
        statusLabel = 'Posibilidad de realización';
      } else if (s.includes('rojo') || s.includes('cancelada')) {
        bg = '#fca5a5';
        color = '#7f1d1d';
        statusLabel = 'Tarea cancelada';
      }

      html += `
      <tr style="background-color: ${bg}; color: ${color};">
        <td style="background-color: ${bg}; color: ${color}; font-weight: bold;">${statusLabel}</td>
        <td style="background-color: ${bg}; color: ${color}; font-weight: bold; text-align: center;">${formatMachineCodeOnly(t.machine_code)}</td>
        <td style="background-color: ${bg}; color: ${color}; font-weight: 500;">${t.pending_work || ''}</td>
        <td style="background-color: ${bg}; color: ${color}; text-align: center; font-weight: bold;">${t.criticality || 50}</td>
        <td style="background-color: ${bg}; color: ${color};">${t.requested_by || '-'}</td>
        <td style="background-color: ${bg}; color: ${color}; text-align: center;">${t.request_date_fmt || t.request_date || '-'}</td>
        <td style="background-color: ${bg}; color: ${color}; text-align: center;">${t.execution_date_fmt || t.execution_date || '-'}</td>
        <td style="background-color: ${bg}; color: ${color};">${t.supplies_needed || '-'}</td>
        <td style="background-color: ${bg}; color: ${color}; text-align: center; font-weight: bold;">${t.estimated_man_hours ? `${t.estimated_man_hours} hs` : '-'}</td>
        <td style="background-color: ${bg}; color: ${color}; font-weight: bold;">${t.supplies_status || 'Recursos disponibles'}</td>
        <td style="background-color: ${bg}; color: ${color};">${t.observation || '-'}</td>
      </tr>`;
    });

    html += `
    </tbody>
  </table>
</body>
</html>`;

    const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `RPMTO001_Agenda_${user?.plant || 'PLANTA'}_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 5%', background: '#1e293b', color: '#fff' }}>
        <div className="brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none', color: '#fff' }}>
          <img src="/logo-serin.png" alt="Grupo Serin" style={{ height: "32px", borderRadius: "4px" }} />
          <span>MantenimientoApp <small style={{ fontWeight: 'normal', color: '#94a3b8' }}>| Panel Supervisor</small></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.9rem' }}>Planta: <strong>{user.plant}</strong></span>
          <button onClick={handleLogout} className="btn" style={{ background: 'transparent', border: '1px solid #fff', color: '#fff', padding: '0.4rem 1rem' }}>Cerrar sesión</button>
        </div>
      </header>

      <main style={{ maxWidth: "1200px", padding: "2rem", margin: "0 auto" }}>
        {renderTabs()}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
          <button onClick={() => fetchData(activeTab, user.plant)} className="btn btn-primary" disabled={loading} style={{ padding: '0.5rem 1rem' }}>
            {loading ? 'Actualizando...' : '↻ Refrescar'}
          </button>
        </div>

        {/* TAB: PENDIENTES */}
        {activeTab === 'pending' && (
          <>
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div style={{ flex: 1, minWidth: '200px' }}>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem', color: '#64748b' }}>Desde fecha</label>
                <input type="date" value={pendingDateFrom} onChange={(e) => setPendingDateFrom(e.target.value)} style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ flex: 1, minWidth: '200px' }}>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem', color: '#64748b' }}>Hasta fecha</label>
                <input type="date" value={pendingDateTo} onChange={(e) => setPendingDateTo(e.target.value)} style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ flex: 1, minWidth: '200px' }}>
                <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem', color: '#64748b' }}>Operario</label>
                <select value={pendingOperator} onChange={(e) => setPendingOperator(e.target.value)} style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}>
                  <option value="">Todos los operarios</option>
                  {uniqueOperators.map(op => <option key={op} value={op}>{op}</option>)}
                </select>
              </div>
            </div>

            {filteredPendingTasks.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎉</div>
                <h3>¡Al día!</h3>
                <p>No hay registros diarios pendientes con estos filtros.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fill, minmax(450px, 1fr))' }}>
                {filteredPendingTasks.map(t => (
                  <div key={t.id} className="card" style={{ borderLeft: '4px solid #facc15', margin: 0, padding: '1.25rem' }}>
                    <div style={{ display: 'block' }}>
                      <div style={{ width: '100%' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                          {getStatusBadge(t.status)}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            <strong style={{ fontSize: '1.1rem' }}>{t.operator_name || 'Operario Desconocido'}</strong>
                            {getCompanionsText(t.companions) && (
                              <span style={{ fontSize: '0.8rem', color: '#0369a1', background: '#e0f2fe', padding: '0.1rem 0.4rem', borderRadius: '4px', alignSelf: 'flex-start' }}>
                                👥 {getCompanionsText(t.companions)}
                              </span>
                            )}
                          </div>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginLeft: '0.5rem' }}>{t.task_date_fmt} ({t.shift})</span>
                          {t.has_checklist ? (
                            <button
                              onClick={() => setChecklistAuditTaskId(t.id)}
                              type="button"
                              style={{
                                marginLeft: 'auto',
                                background: '#f0fdf4',
                                border: '1px solid #86efac',
                                color: '#166534',
                                padding: '0.2rem 0.6rem',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                              title="Ver auditoría del checklist preventivo completado"
                            >
                              <span>📋 Ver Checklist</span>
                            </button>
                          ) : null}
                          <button
                            onClick={() => handleOpenEditModal(t)}
                            style={{ marginLeft: t.has_checklist ? '0.4rem' : 'auto', background: 'none', border: '1px solid #cbd5e1', padding: '0.2rem 0.5rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
                          >
                            ✏️ Editar
                          </button>
                        </div>
                        <h4 style={{ margin: '0.5rem 0', color: 'var(--primary)' }}>
                          {t.task_type} {((t.task_type || '').toLowerCase().includes('maquina') || (t.task_type || '').toLowerCase().includes('máquina')) ? (t.machine_name ? `» ${t.machine_name}` : '') : (t.category ? `» ${t.category}` : '')}
                        </h4>
                        
                        {/* Indicador de impacto en la disponibilidad de la máquina */}
                        <div style={{ marginBottom: '0.65rem' }}>
                          {t.affects_availability ? (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '6px',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              background: '#fee2e2',
                              color: '#991b1b',
                              border: '1px solid #fca5a5'
                            }}>
                              🚨 AFECTÓ DISPONIBILIDAD {t.stop_time_minutes ? `(${t.stop_time_minutes} min parada)` : ''}
                            </span>
                          ) : (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '6px',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              background: '#f0fdf4',
                              color: '#166534',
                              border: '1px solid #bbf7d0'
                            }}>
                              ✅ NO AFECTÓ DISPONIBILIDAD
                            </span>
                          )}
                        </div>

                        <p style={{ margin: '0.5rem 0' }}>{t.description}</p>
                        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                          <span><strong>Hora:</strong> {t.start_time_fmt} - {t.end_time_fmt}</span>
                          {t.nature && <span><strong>Naturaleza:</strong> {t.nature}</span>}
                        </div>
                        {t.deviation && (
                          <div style={{ background: '#fff1f2', padding: '0.75rem', borderRadius: '4px', fontSize: '0.9rem', color: '#9f1239', marginBottom: '0.5rem' }}>
                            <strong>⚠️ Desviación:</strong> {t.deviation}
                          </div>
                        )}

                        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                          <input
                            type="text"
                            placeholder="Agregar observación (opcional)..."
                            style={{ width: '100%', padding: '0.5rem', marginBottom: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                            value={quickObs[t.id] || ''}
                            onChange={(e) => setQuickObs({ ...quickObs, [t.id]: e.target.value })}
                          />
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button onClick={() => updateTaskStatus(t.id, 'APPROVED')} className="btn btn-success" style={{ flex: 1, padding: '0.5rem', fontSize: '0.9rem' }}>✅ Aprobar</button>
                            <button onClick={() => updateTaskStatus(t.id, 'REJECTED')} className="btn btn-danger" style={{ flex: 1, padding: '0.5rem', fontSize: '0.9rem' }}>❌ Rechazar</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB: RPMTO001 */}
        {activeTab === 'rpmto001' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Panel de Controles y Cabecera de la Agenda RPMTO001 */}
            <div className="card" style={{ padding: '1.5rem', background: '#f8fafc', border: '1px solid #cbd5e1' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                <div>
                  <h2 style={{ margin: '0 0 0.35rem 0', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📋 Agenda de Tareas Pendientes (RPMTO001)
                  </h2>
                  <span style={{ fontSize: '0.9rem', color: '#64748b' }}>
                    Planta: <strong>{user.plant}</strong> | Gestión y planificación de trabajos pendientes, criticidad y recursos
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {/* Toggle para ver todas vs solo pendientes */}
                  <button
                    onClick={() => setRpmtoShowAll(!rpmtoShowAll)}
                    className="btn"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.9rem',
                      background: rpmtoShowAll ? '#334155' : '#e2e8f0',
                      color: rpmtoShowAll ? '#fff' : '#1e293b',
                      border: '1px solid #cbd5e1',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontWeight: 'bold'
                    }}
                  >
                    {rpmtoShowAll ? '👁️ Mostrando Todas (incluye cerradas)' : '⏳ Mostrando solo Activas / Pendientes'}
                  </button>

                  <button
                    onClick={() => handleOpenRpmtoModal()}
                    className="btn btn-primary"
                    style={{ padding: '0.5rem 1.25rem', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 'bold' }}
                  >
                    ➕ Nueva Tarea Pendiente
                  </button>

                  <button
                    onClick={exportRpmtoExcel}
                    disabled={filteredRpmtoTasks.length === 0}
                    className="btn"
                    style={{ padding: '0.5rem 1.1rem', fontSize: '0.9rem', background: '#107569', color: '#fff', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    📊 Exportar a Excel
                  </button>
                </div>
              </div>

              {/* Leyenda de Estados y Colores Oficiales */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div style={{ background: '#93c5fd', border: '1px solid #60a5fa', color: '#1e3a8a', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.84rem', fontWeight: 'bold', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  🔵 <strong>Azul:</strong> Posibilidad de realización (insumos listos)
                </div>
                <div style={{ background: '#fef08a', border: '1px solid #facc15', color: '#713f12', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.84rem', fontWeight: 'bold', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  🟡 <strong>Amarillo:</strong> Pendiente (comprar/fabricar insumos)
                </div>
                <div style={{ background: '#86efac', border: '1px solid #4ade80', color: '#064e3b', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.84rem', fontWeight: 'bold', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  🟢 <strong>Verde:</strong> Tarea realizada (cerrada)
                </div>
                <div style={{ background: '#fca5a5', border: '1px solid #f87171', color: '#7f1d1d', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.84rem', fontWeight: 'bold', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  🔴 <strong>Rojo:</strong> Tarea cancelada (cerrada)
                </div>
              </div>

              {/* Barra de Filtros y Búsqueda */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', alignItems: 'end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#475569', marginBottom: '0.3rem' }}>
                    Filtrar por Estado
                  </label>
                  <select
                    value={rpmtoFilterStatus}
                    onChange={(e) => setRpmtoFilterStatus(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                  >
                    <option value="">Todos los estados visibles</option>
                    {RPMTO_STATUSES.map(st => (
                      <option key={st.value} value={st.value}>{st.short}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#475569', marginBottom: '0.3rem' }}>
                    Filtrar por Máquina / Código
                  </label>
                  <select
                    value={rpmtoFilterMachine}
                    onChange={(e) => setRpmtoFilterMachine(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                  >
                    <option value="">Todas las máquinas</option>
                    {uniqueRpmtoMachines.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#475569', marginBottom: '0.3rem' }}>
                    Buscar en Agenda
                  </label>
                  <input
                    type="text"
                    placeholder="Buscar tarea, solicitó, insumos..."
                    value={rpmtoSearch}
                    onChange={(e) => setRpmtoSearch(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                  />
                </div>
              </div>
            </div>

            {/* Tabla Agenda RPMTO001 con Renglones Pintados */}
            <div className="card" style={{ padding: '0', overflowX: 'auto', maxHeight: '72vh', overflowY: 'auto', border: '1px solid #cbd5e1', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left', fontSize: '0.88rem' }}>
                <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                  <tr style={{ background: '#1e293b', color: '#fff' }}>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '180px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Estado tarea</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '90px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Código</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '240px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Trabajos pendientes</th>
                    <th style={{ padding: '0.85rem 0.65rem', textAlign: 'center', minWidth: '95px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Criterio</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '110px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Solicitó</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '115px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Fecha solicitud</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '115px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Fecha ejecución</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '160px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Insumos necesarios</th>
                    <th style={{ padding: '0.85rem 0.65rem', textAlign: 'center', minWidth: '110px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>HH Estimadas</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '150px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Estado insumos</th>
                    <th style={{ padding: '0.85rem 0.65rem', minWidth: '160px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Observación</th>
                    <th style={{ padding: '0.85rem 0.65rem', textAlign: 'center', minWidth: '90px', position: 'sticky', top: 0, background: '#1e293b', borderBottom: '2px solid #0f172a' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRpmtoTasks.map(t => {
                    const rowStyle = getRpmtoRowStyle(t.status);
                    return (
                      <tr
                        key={t.id}
                        style={{
                          background: rowStyle.background,
                          color: rowStyle.color,
                          borderBottom: rowStyle.borderBottom,
                          transition: 'background 0.2s ease'
                        }}
                      >
                        {/* 1. Estado tarea (Selector dinámico in-situ) */}
                        <td style={{ padding: '0.75rem 0.65rem' }}>
                          <select
                            value={t.status}
                            onChange={(e) => handleQuickStatusChange(t.id, e.target.value)}
                            style={{
                              width: '100%',
                              padding: '0.35rem 0.5rem',
                              borderRadius: '6px',
                              fontSize: '0.82rem',
                              fontWeight: 'bold',
                              border: '1px solid rgba(0,0,0,0.15)',
                              background: '#fff',
                              color: rowStyle.color,
                              cursor: 'pointer'
                            }}
                          >
                            {RPMTO_STATUSES.map(st => (
                              <option key={st.value} value={st.value}>{st.short}</option>
                            ))}
                          </select>
                        </td>

                        {/* 2. Código */}
                        <td style={{ padding: '0.75rem 0.65rem', fontWeight: 'bold', fontSize: '0.95rem', whiteSpace: 'nowrap' }}>
                          {formatMachineCodeOnly(t.machine_code)}
                        </td>

                        {/* 3. Trabajos pendientes */}
                        <td style={{ padding: '0.75rem 0.65rem', fontWeight: 600 }}>
                          {t.pending_work}
                        </td>

                        {/* 4. Criterio (10 a 100) */}
                        <td style={{ padding: '0.75rem 0.65rem', textAlign: 'center' }}>
                          {getCriticalityBadge(t.criticality)}
                        </td>

                        {/* 5. Solicitó */}
                        <td style={{ padding: '0.75rem 0.65rem' }}>
                          {t.requested_by || '-'}
                        </td>

                        {/* 6. Fecha solicitud */}
                        <td style={{ padding: '0.75rem 0.65rem', whiteSpace: 'nowrap' }}>
                          {t.request_date_fmt || t.request_date || '-'}
                        </td>

                        {/* 7. Fecha ejecución */}
                        <td style={{ padding: '0.75rem 0.65rem', whiteSpace: 'nowrap' }}>
                          {t.execution_date_fmt || t.execution_date || '-'}
                        </td>

                        {/* 8. Insumos necesarios */}
                        <td style={{ padding: '0.75rem 0.65rem' }}>
                          {t.supplies_needed || '-'}
                        </td>

                        {/* 8.bis Horas Hombre Estimadas */}
                        <td style={{ padding: '0.75rem 0.65rem', textAlign: 'center' }}>
                          {t.estimated_man_hours !== null && t.estimated_man_hours !== undefined && t.estimated_man_hours !== '' ? (
                            <span style={{
                              display: 'inline-block',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              background: '#e0f2fe',
                              color: '#0369a1',
                              border: '1px solid #bae6fd'
                            }}>
                              ⏱️ {t.estimated_man_hours} hs
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>-</span>
                          )}
                        </td>

                        {/* 9. Estado insumos */}
                        <td style={{ padding: '0.75rem 0.65rem' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontSize: '0.78rem',
                            fontWeight: 'bold',
                            background: t.supplies_status === 'Recursos disponibles' ? '#dcfce7' : '#fee2e2',
                            color: t.supplies_status === 'Recursos disponibles' ? '#166534' : '#991b1b'
                          }}>
                            {t.supplies_status || 'Recursos disponibles'}
                          </span>
                        </td>

                        {/* 10. Observación */}
                        <td style={{ padding: '0.75rem 0.65rem', fontSize: '0.85rem' }}>
                          {t.observation || '-'}
                        </td>

                        {/* 11. Acciones */}
                        <td style={{ padding: '0.75rem 0.65rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <button
                            onClick={() => handleOpenRpmtoModal(t)}
                            title="Editar tarea completa"
                            style={{
                              background: '#fff',
                              border: '1px solid #cbd5e1',
                              padding: '0.25rem 0.5rem',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              marginRight: '0.35rem'
                            }}
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => handleDeleteRpmtoTask(t.id)}
                            title="Eliminar de la agenda"
                            style={{
                              background: '#fff',
                              border: '1px solid #fca5a5',
                              color: '#dc2626',
                              padding: '0.25rem 0.5rem',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                          >
                            🗑️
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredRpmtoTasks.length === 0 && (
                    <tr>
                      <td colSpan="11" style={{ padding: '3.5rem', textAlign: 'center', color: '#64748b', background: '#fff' }}>
                        <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📋</div>
                        <h4 style={{ margin: '0 0 0.5rem 0', color: '#1e293b' }}>No hay tareas en la agenda con los filtros actuales</h4>
                        <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.9rem' }}>
                          {!rpmtoShowAll ? 'Las tareas realizadas o canceladas están ocultas. Puedes usar el botón "Mostrando solo Activas" para ver el histórico completo.' : 'No se encontraron registros.'}
                        </p>
                        <button
                          onClick={() => handleOpenRpmtoModal()}
                          className="btn btn-primary"
                          style={{ padding: '0.5rem 1.25rem' }}
                        >
                          ➕ Agregar Primera Tarea
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* MODAL CREAR / EDITAR TAREA RPMTO001 */}
            {rpmtoModalOpen && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(15, 23, 42, 0.65)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: '1rem'
              }}>
                <div className="card" style={{
                  width: '100%',
                  maxWidth: '700px',
                  maxHeight: '90vh',
                  overflowY: 'auto',
                  background: '#fff',
                  padding: '2rem',
                  borderRadius: '12px',
                  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                    <h3 style={{ margin: 0, color: 'var(--primary)' }}>
                      {rpmtoEditingTask ? '✏️ Editar Tarea de Agenda RPMTO001' : '➕ Nueva Tarea Pendiente (RPMTO001)'}
                    </h3>
                    <button
                      onClick={() => setRpmtoModalOpen(false)}
                      style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#64748b' }}
                    >
                      ×
                    </button>
                  </div>

                  <form onSubmit={handleSaveRpmtoTask} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {/* Fila 1: Estado tarea y Código máquina */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Estado tarea *
                        </label>
                        <select
                          value={rpmtoForm.status}
                          onChange={(e) => {
                            const newStatus = e.target.value;
                            const s = newStatus.toLowerCase();
                            let updatedSupplies = rpmtoForm.supplies_status;
                            if (s.includes('azul') || s.includes('posibilidad')) {
                              updatedSupplies = 'Recursos disponibles';
                            } else if (s.includes('amarillo') || s.includes('pendiente')) {
                              updatedSupplies = 'Necesario compra/fabricación';
                            }
                            setRpmtoForm({
                              ...rpmtoForm,
                              status: newStatus,
                              supplies_status: updatedSupplies
                            });
                          }}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        >
                          {RPMTO_STATUSES.map(st => (
                            <option key={st.value} value={st.value}>{st.label}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Código máquina *
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: S07, H01, P05"
                          list="rpmto-plant-machines"
                          value={rpmtoForm.machine_code}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, machine_code: e.target.value.toUpperCase() })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                        <datalist id="rpmto-plant-machines">
                          {machineAvailability.map(m => {
                            const code = formatMachineCodeOnly(m.name);
                            return (
                              <option key={m.id} value={code}>
                                {code} - {m.name} ({m.sector})
                              </option>
                            );
                          })}
                        </datalist>
                      </div>
                    </div>

                    {/* Fila 2: Trabajos pendientes */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                        Trabajos pendientes a resolver *
                      </label>
                      <textarea
                        rows="3"
                        placeholder="Ej: Realizar un análisis de proveedores para filtros del autoelevador S07..."
                        value={rpmtoForm.pending_work}
                        onChange={(e) => setRpmtoForm({ ...rpmtoForm, pending_work: e.target.value })}
                        required
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', resize: 'vertical' }}
                      />
                    </div>

                    {/* Fila 3: Criterio criticidad y Solicitó */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Criterio (Criticidad 10 a 100) *
                        </label>
                        <select
                          value={rpmtoForm.criticality}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, criticality: parseInt(e.target.value, 10) })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        >
                          {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(val => (
                            <option key={val} value={val}>
                              {val} {val >= 80 ? '(Alta Criticidad)' : val >= 50 ? '(Media)' : '(Baja)'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Solicitó (Persona / Área)
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: Aguirre, Producción, etc."
                          value={rpmtoForm.requested_by}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, requested_by: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                      </div>
                    </div>

                    {/* Fila 4: Fechas de Solicitud y Ejecución */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Fecha solicitud
                        </label>
                        <input
                          type="date"
                          value={rpmtoForm.request_date}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, request_date: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Fecha estimada de ejecución
                        </label>
                        <input
                          type="date"
                          value={rpmtoForm.execution_date}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, execution_date: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                      </div>
                    </div>

                    {/* Fila 5: Insumos necesarios, HH Estimadas y Estado insumos */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr 1fr', gap: '1rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Insumos necesarios
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: 2 Filtros de aceite, sellos hidráulicos..."
                          value={rpmtoForm.supplies_needed}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, supplies_needed: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          HH Estimadas
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          placeholder="Ej: 4.5"
                          value={rpmtoForm.estimated_man_hours}
                          onChange={(e) => setRpmtoForm({ ...rpmtoForm, estimated_man_hours: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                          Estado insumos *
                        </label>
                        <select
                          value={rpmtoForm.supplies_status}
                          onChange={(e) => {
                            const newSupplies = e.target.value;
                            let updatedStatus = rpmtoForm.status;
                            if (newSupplies === 'Recursos disponibles') {
                              updatedStatus = 'Azul: En posibilidad de realización';
                            } else if (newSupplies === 'Necesario compra/fabricación') {
                              updatedStatus = 'Amarillo: Tarea pendiente insumos';
                            }
                            setRpmtoForm({
                              ...rpmtoForm,
                              supplies_status: newSupplies,
                              status: updatedStatus
                            });
                          }}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        >
                          <option value="Recursos disponibles">Recursos disponibles</option>
                          <option value="Necesario compra/fabricación">Necesario compra/fabricación</option>
                        </select>
                      </div>
                    </div>

                    {/* Fila 6: Observaciones */}
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.3rem' }}>
                        Observación
                      </label>
                      <textarea
                        rows="2"
                        placeholder="Observaciones adicionales, seguimiento con compras, etc..."
                        value={rpmtoForm.observation}
                        onChange={(e) => setRpmtoForm({ ...rpmtoForm, observation: e.target.value })}
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', resize: 'vertical' }}
                      />
                    </div>

                    {/* Botones de acción */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem' }}>
                      <button
                        type="button"
                        onClick={() => setRpmtoModalOpen(false)}
                        className="btn"
                        style={{ padding: '0.6rem 1.25rem', background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={rpmtoSaving}
                        className="btn btn-primary"
                        style={{ padding: '0.6rem 1.5rem', fontWeight: 'bold' }}
                      >
                        {rpmtoSaving ? 'Guardando...' : (rpmtoEditingTask ? '💾 Actualizar Tarea' : '➕ Guardar en Agenda')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

          </div>
        )}

        {/* TAB: HISTORIAL */}
        {activeTab === 'history' && (() => {
          const hasAnyFilter = historySearchTerm || Object.values(historyFilters).some(v => v !== '');

          const resetHistoryFilters = () => {
            setHistorySearchTerm('');
            setHistoryFilters({
              date: '',
              operator: '',
              type: '',
              natureCat: '',
              machine: '',
              time: '',
              status: ''
            });
          };

          const filteredTasks = historyTasks.filter(t => {
            const typeLower = (t.task_type || '').toLowerCase();
            let natureOrCat = '-';
            if (typeLower.includes('maquina') || typeLower.includes('máquina')) {
              natureOrCat = t.nature || '-';
            } else if (typeLower.includes('edilicio')) {
              natureOrCat = t.category || '-';
            } else if (typeLower.includes('ausentismo')) {
              natureOrCat = t.category || t.deviation || '-';
            } else {
              natureOrCat = t.nature || t.category || '-';
            }
            const isMachType = typeLower.includes('maquina') || typeLower.includes('máquina');
            const machineOrSector = isMachType ? (t.machine_name || '-') : (t.category || '-');
            const timeRange = `${t.start_time_fmt || ''} - ${t.end_time_fmt || ''}`;

            // Búsqueda global
            if (historySearchTerm) {
              const q = historySearchTerm.toLowerCase();
              const matchGlobal = (
                (t.operator_name && t.operator_name.toLowerCase().includes(q)) ||
                (t.machine_name && t.machine_name.toLowerCase().includes(q)) ||
                (t.task_type && t.task_type.toLowerCase().includes(q)) ||
                (t.category && t.category.toLowerCase().includes(q)) ||
                (t.nature && t.nature.toLowerCase().includes(q)) ||
                (t.status && t.status.toLowerCase().includes(q)) ||
                (t.task_date_fmt && t.task_date_fmt.toLowerCase().includes(q))
              );
              if (!matchGlobal) return false;
            }

            // Filtros individuales por columna
            if (historyFilters.date) {
              const q = historyFilters.date.toLowerCase();
              const dateIso = t.task_date ? String(t.task_date).slice(0, 10) : '';
              if (!((t.task_date_fmt && t.task_date_fmt.toLowerCase().includes(q)) || dateIso.includes(q))) {
                return false;
              }
            }

            if (historyFilters.operator && !((t.operator_name || '').toLowerCase().includes(historyFilters.operator.toLowerCase()))) {
              return false;
            }

            if (historyFilters.type && !((t.task_type || '').toLowerCase().includes(historyFilters.type.toLowerCase()))) {
              return false;
            }

            if (historyFilters.natureCat && !natureOrCat.toLowerCase().includes(historyFilters.natureCat.toLowerCase())) {
              return false;
            }

            if (historyFilters.machine && !machineOrSector.toLowerCase().includes(historyFilters.machine.toLowerCase())) {
              return false;
            }

            if (historyFilters.time && !timeRange.toLowerCase().includes(historyFilters.time.toLowerCase())) {
              return false;
            }

            if (historyFilters.status && t.status !== historyFilters.status) {
              return false;
            }

            return true;
          });

          return (
            <div className="card" style={{ padding: '1rem', overflowX: 'auto', maxHeight: '75vh', overflowY: 'auto' }}>
              <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 12, background: '#fff', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>
                    Mostrando <strong>{filteredTasks.length}</strong> de <strong>{historyTasks.length}</strong> registros
                  </span>
                  {hasAnyFilter && (
                    <button
                      onClick={resetHistoryFilters}
                      type="button"
                      style={{
                        background: '#fee2e2',
                        color: '#991b1b',
                        border: '1px solid #fca5a5',
                        padding: '0.3rem 0.65rem',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                      title="Limpiar todos los filtros"
                    >
                      ✕ Limpiar filtros
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="text"
                    placeholder="Búsqueda rápida global..."
                    value={historySearchTerm}
                    onChange={e => setHistorySearchTerm(e.target.value)}
                    className="form-control"
                    style={{ width: '280px', fontSize: '0.85rem', padding: '0.45rem 0.75rem' }}
                  />
                </div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
                <thead style={{ position: 'sticky', top: '50px', zIndex: 10 }}>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '130px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Fecha</div>
                      <input
                        type="text"
                        placeholder="Filtrar..."
                        value={historyFilters.date}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, date: e.target.value }))}
                        style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '150px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Operario</div>
                      <input
                        type="text"
                        placeholder="Filtrar..."
                        value={historyFilters.operator}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, operator: e.target.value }))}
                        style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '140px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Tipo</div>
                      <input
                        type="text"
                        placeholder="Filtrar..."
                        value={historyFilters.type}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, type: e.target.value }))}
                        style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '160px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Naturaleza / Cat.</div>
                      <input
                        type="text"
                        placeholder="Filtrar..."
                        value={historyFilters.natureCat}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, natureCat: e.target.value }))}
                        style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '160px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Máquina / Sector</div>
                      <input
                        type="text"
                        placeholder="Filtrar..."
                        value={historyFilters.machine}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, machine: e.target.value }))}
                        style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '120px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Tiempo</div>
                      <input
                        type="text"
                        placeholder="Filtrar..."
                        value={historyFilters.time}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, time: e.target.value }))}
                        style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', minWidth: '120px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Estado</div>
                      <select
                        value={historyFilters.status}
                        onChange={e => setHistoryFilters(prev => ({ ...prev, status: e.target.value }))}
                        style={{ width: '100%', padding: '0.22rem 0.4rem', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff' }}
                      >
                        <option value="">Todos</option>
                        <option value="APPROVED">Aprobado</option>
                        <option value="PENDING">Pendiente</option>
                        <option value="REJECTED">Rechazado</option>
                      </select>
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'center', minWidth: '140px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Acciones</div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Opciones</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.map(t => {
                    const typeLower = (t.task_type || '').toLowerCase();
                    let natureOrCat = '-';
                    if (typeLower.includes('maquina') || typeLower.includes('máquina')) {
                      natureOrCat = t.nature || '-';
                    } else if (typeLower.includes('edilicio')) {
                      natureOrCat = t.category || '-';
                    } else if (typeLower.includes('ausentismo')) {
                      natureOrCat = t.category || t.deviation || '-';
                    } else {
                      natureOrCat = t.nature || t.category || '-';
                    }
                    const isMachType = typeLower.includes('maquina') || typeLower.includes('máquina');
                    return (
                      <tr key={t.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '0.85rem 0.6rem', fontSize: '0.85rem' }}>{t.task_date_fmt}</td>
                        <td style={{ padding: '0.85rem 0.6rem', fontWeight: 600, fontSize: '0.85rem' }}>{t.operator_name}</td>
                        <td style={{ padding: '0.85rem 0.6rem', fontSize: '0.85rem' }}>{t.task_type}</td>
                        <td style={{ padding: '0.85rem 0.6rem', color: '#334155', fontWeight: 500, fontSize: '0.85rem' }}>{natureOrCat}</td>
                        <td style={{ padding: '0.85rem 0.6rem', fontSize: '0.85rem' }}>{isMachType ? (t.machine_name || '-') : (t.category || '-')}</td>
                        <td style={{ padding: '0.85rem 0.6rem', fontSize: '0.85rem' }}>{t.start_time_fmt} - {t.end_time_fmt}</td>
                        <td style={{ padding: '0.85rem 0.6rem' }}>
                          {getStatusBadge(t.status)}
                          {t.supervisor_obs && (
                            <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', color: '#64748b', background: '#f1f5f9', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                              <strong>Obs:</strong> {t.supervisor_obs}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 0.6rem', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                            {t.has_checklist ? (
                              <>
                                <button
                                  onClick={() => setChecklistAuditTaskId(t.id)}
                                  type="button"
                                  style={{
                                    background: '#f0fdf4',
                                    border: '1px solid #86efac',
                                    padding: '0.3rem 0.55rem',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    color: '#166534',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.2rem'
                                  }}
                                  title="Ver auditoría del checklist de preventivo"
                                >
                                  📋 Checklist
                                </button>
                                <button
                                  onClick={() => handlePrintChecklistDirect(t.id)}
                                  disabled={printingChecklistTaskId === t.id}
                                  type="button"
                                  style={{
                                    background: '#0284c7',
                                    border: 'none',
                                    padding: '0.3rem 0.55rem',
                                    borderRadius: '6px',
                                    cursor: printingChecklistTaskId === t.id ? 'wait' : 'pointer',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    color: '#ffffff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.2rem'
                                  }}
                                  title="Imprimir o guardar PDF del checklist"
                                >
                                  {printingChecklistTaskId === t.id ? '⏳' : '🖨️ PDF'}
                                </button>
                              </>
                            ) : null}
                            <button
                              onClick={() => handleOpenEditModal(t)}
                              style={{
                                background: '#f8fafc',
                                border: '1px solid #cbd5e1',
                                padding: '0.3rem 0.55rem',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                color: '#1e293b',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.2rem'
                              }}
                              title="Editar tarea"
                            >
                              ✏️ Editar
                            </button>
                            <button
                              onClick={() => handleDeleteTask(t.id)}
                              style={{
                                background: '#fee2e2',
                                border: '1px solid #fca5a5',
                                padding: '0.3rem 0.55rem',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                color: '#991b1b',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.2rem'
                              }}
                              title="Eliminar tarea definitivamente"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {historyTasks.length === 0 && !hasAnyFilter && (
                    <tr><td colSpan="8" style={{ padding: '2rem', textAlign: 'center' }}>No hay registros en el historial.</td></tr>
                  )}
                  {historyTasks.length > 0 && filteredTasks.length === 0 && hasAnyFilter && (
                    <tr><td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No se encontraron registros para los filtros seleccionados.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          );
        })()}

        {/* TAB: MÁQUINAS PARADAS */}
        {activeTab === 'machines' && (
          <div className="card" style={{ padding: '1rem', overflowX: 'auto', maxHeight: '75vh', overflowY: 'auto' }}>
            {/* Barra de filtros */}
            <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 12, background: '#fff', paddingBottom: '0.5rem' }}>
              <input
                type="text"
                placeholder="Buscar máquina, operario o desviación..."
                value={machinesSearchTerm}
                onChange={e => setMachinesSearchTerm(e.target.value)}
                className="form-control"
                style={{ flex: '1', minWidth: '200px', fontSize: '0.85rem', padding: '0.5rem' }}
              />
              <select
                value={machinesFilterStatus}
                onChange={e => setMachinesFilterStatus(e.target.value)}
                className="form-control"
                style={{ width: '150px', fontSize: '0.85rem', padding: '0.5rem' }}
              >
                <option value="">Todos los estados</option>
                <option value="parada">⚠️ En parada</option>
                <option value="resuelta">✓ Resueltas</option>
              </select>

              {/* Filtro Período: Desde y Hasta */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>Desde:</span>
                <input
                  type="date"
                  value={machinesDateFrom}
                  onChange={e => setMachinesDateFrom(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.85rem', padding: '0.45rem', width: '135px' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>Hasta:</span>
                <input
                  type="date"
                  value={machinesDateTo}
                  onChange={e => setMachinesDateTo(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.85rem', padding: '0.45rem', width: '135px' }}
                />
              </div>

              {/* Ordenamiento según tiempo total de parada */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>Ordenar parada:</span>
                <select
                  value={machinesSortOrder}
                  onChange={e => setMachinesSortOrder(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.85rem', padding: '0.45rem', width: '175px' }}
                >
                  <option value="none">Por fecha (recientes)</option>
                  <option value="desc">Mayor tiempo a menor ↓</option>
                  <option value="asc">Menor tiempo a mayor ↑</option>
                </select>
              </div>

              {(machinesSearchTerm || machinesFilterStatus || machinesDateFrom || machinesDateTo || machinesSortOrder !== 'none') && (
                <button
                  onClick={() => {
                    setMachinesSearchTerm('');
                    setMachinesFilterStatus('');
                    setMachinesDateFrom('');
                    setMachinesDateTo('');
                    setMachinesSortOrder('none');
                  }}
                  style={{
                    background: '#f1f5f9', border: '1px solid #cbd5e1',
                    borderRadius: '6px', padding: '0.45rem 0.85rem',
                    fontSize: '0.8rem', cursor: 'pointer', color: '#64748b', fontWeight: 600,
                    whiteSpace: 'nowrap'
                  }}
                >
                  ✕ Limpiar
                </button>
              )}
              {(() => {
                const filtered = machinesOut.filter(m => {
                  const q = machinesSearchTerm.toLowerCase();
                  const matchText = !machinesSearchTerm || (
                    (m.machine_name && m.machine_name.toLowerCase().includes(q)) ||
                    (m.reporter_name && m.reporter_name.toLowerCase().includes(q)) ||
                    (m.deviation && m.deviation.toLowerCase().includes(q))
                  );
                  const matchStatus = !machinesFilterStatus ||
                    (machinesFilterStatus === 'parada' && !m.is_resolved) ||
                    (machinesFilterStatus === 'resuelta' && m.is_resolved);

                  let matchDate = true;
                  if (machinesDateFrom || machinesDateTo) {
                    const startRaw = m.start_time || m.created_at;
                    if (startRaw) {
                      const dStr = new Date(startRaw).toISOString().slice(0, 10);
                      if (machinesDateFrom && dStr < machinesDateFrom) matchDate = false;
                      if (machinesDateTo && dStr > machinesDateTo) matchDate = false;
                    }
                  }

                  return matchText && matchStatus && matchDate;
                });
                return (
                  <span style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                    {filtered.length} resultado{filtered.length !== 1 ? 's' : ''}
                  </span>
                );
              })()}
            </div>

            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
              <thead style={{ position: 'sticky', top: '50px', zIndex: 10 }}>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Máquina</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Reportado por</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Inicio de Parada</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Fin de Parada</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Tiempo total de parada</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Desviación</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>Estado</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  let list = machinesOut.filter(m => {
                    const q = machinesSearchTerm.toLowerCase();
                    const matchText = !machinesSearchTerm || (
                      (m.machine_name && m.machine_name.toLowerCase().includes(q)) ||
                      (m.reporter_name && m.reporter_name.toLowerCase().includes(q)) ||
                      (m.deviation && m.deviation.toLowerCase().includes(q))
                    );
                    const matchStatus = !machinesFilterStatus ||
                      (machinesFilterStatus === 'parada' && !m.is_resolved) ||
                      (machinesFilterStatus === 'resuelta' && m.is_resolved);

                    let matchDate = true;
                    if (machinesDateFrom || machinesDateTo) {
                      const startRaw = m.start_time || m.created_at;
                      if (startRaw) {
                        const dStr = new Date(startRaw).toISOString().slice(0, 10);
                        if (machinesDateFrom && dStr < machinesDateFrom) matchDate = false;
                        if (machinesDateTo && dStr > machinesDateTo) matchDate = false;
                      }
                    }

                    return matchText && matchStatus && matchDate;
                  });

                  if (machinesSortOrder === 'desc') {
                    list.sort((a, b) => (Number(b.stop_time_minutes) || 0) - (Number(a.stop_time_minutes) || 0));
                  } else if (machinesSortOrder === 'asc') {
                    list.sort((a, b) => (Number(a.stop_time_minutes) || 0) - (Number(b.stop_time_minutes) || 0));
                  }

                  const formatStopDuration = (mins) => {
                    const m = Number(mins);
                    if (isNaN(m) || m <= 0) return '-';
                    const hs = Math.floor(m / 60);
                    const remMin = Math.round(m % 60);
                    if (hs > 0 && remMin > 0) return `${hs}h ${remMin}m`;
                    if (hs > 0) return `${hs}h`;
                    return `${remMin}m`;
                  };

                  return (
                    <>
                      {list.map(m => (
                        <tr key={m.id} style={{ borderBottom: '1px solid #e5e7eb', background: m.is_resolved ? 'transparent' : '#fef2f2' }}>
                          <td style={{ padding: '1rem', fontWeight: 600 }}>{m.machine_name}</td>
                          <td style={{ padding: '1rem' }}>{m.reporter_name}</td>
                          <td style={{ padding: '1rem' }}>{m.start_time_fmt}</td>
                          <td style={{ padding: '1rem', color: m.is_resolved ? '#16a34a' : 'inherit' }}>{m.resolved_at_fmt || '-'}</td>
                          <td style={{ padding: '1rem', fontWeight: 600, color: '#1e293b' }}>
                            {formatStopDuration(m.stop_time_minutes)}
                            {!m.is_resolved && (
                              <span style={{ fontSize: '0.75rem', color: '#dc2626', display: 'block', fontWeight: 'normal' }}>
                                (en curso)
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '1rem' }}>{m.deviation}</td>
                          <td style={{ padding: '1rem' }}>
                            {m.is_resolved
                              ? <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓ Resuelto</span>
                              : <span style={{ color: '#dc2626', fontWeight: 'bold' }}>⚠️ PARADA</span>
                            }
                          </td>
                        </tr>
                      ))}
                      {machinesOut.length === 0 && (
                        <tr><td colSpan="7" style={{ padding: '2rem', textAlign: 'center' }}>No hay máquinas reportadas como fuera de servicio.</td></tr>
                      )}
                      {machinesOut.length > 0 && list.length === 0 && (
                        <tr><td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No se encontraron resultados para los filtros seleccionados.</td></tr>
                      )}
                    </>
                  );
                })()}
              </tbody>
            </table>
          </div>
        )}


        {/* TAB: DISPONIBILIDAD MÁQUINAS */}
        {activeTab === 'availability' && (
          <div className="card" style={{ padding: '1rem', overflowX: 'auto', maxHeight: '75vh', overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                <tr style={{ background: '#f8fafc', color: '#475569' }}>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', position: 'sticky', top: 0 }}>Máquina</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', position: 'sticky', top: 0, textAlign: 'center' }}>Estado / Asignación</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', position: 'sticky', top: 0 }}>Inicio Productivo</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', position: 'sticky', top: 0 }}>Fin Productivo</th>
                  <th style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderBottom: '2px solid #e2e8f0', position: 'sticky', top: 0 }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {machineAvailability.map(m => {
                  const hasSchedule = !!(m.productive_start && m.productive_end);
                  return (
                    <tr key={m.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <td style={{ padding: '1rem', fontWeight: 600 }}>{m.name}</td>
                      <td style={{ padding: '1rem', textAlign: 'center' }}>
                        {hasSchedule ? (
                          <span style={{ background: '#dcfce7', color: '#166534', padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 'bold' }}>
                            ✓ Con Horario
                          </span>
                        ) : (
                          <span style={{ background: '#fef3c7', color: '#92400e', padding: '0.25rem 0.6rem', borderRadius: '4px', fontSize: '0.78rem', fontWeight: 'bold' }}>
                            ⚠️ Sin Horario Asignado
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <input
                          type="time"
                          value={m.productive_start || ''}
                          onChange={e => handleAvailabilityChange(m.id, 'productive_start', e.target.value)}
                          style={{ padding: '0.4rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                        />
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <input
                          type="time"
                          value={m.productive_end || ''}
                          onChange={e => handleAvailabilityChange(m.id, 'productive_end', e.target.value)}
                          style={{ padding: '0.4rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                        />
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          <button
                            onClick={() => saveMachineAvailability(m.id, m.productive_start, m.productive_end)}
                            className="btn btn-primary"
                            style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}
                            title="Guardar horario productivo"
                          >
                            Guardar
                          </button>
                          {hasSchedule && (
                            <button
                              onClick={() => handleClearMachineAvailability(m.id)}
                              type="button"
                              style={{
                                background: '#f1f5f9',
                                color: '#b91c1c',
                                border: '1px solid #cbd5e1',
                                padding: '0.4rem 0.75rem',
                                borderRadius: '4px',
                                fontSize: '0.82rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                              title="Dejar máquina sin horario productivo (sin producción / en traslado)"
                              onMouseOver={e => e.currentTarget.style.background = '#fee2e2'}
                              onMouseOut={e => e.currentTarget.style.background = '#f1f5f9'}
                            >
                              🚫 Sin Horario
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {machineAvailability.length === 0 && (
                  <tr><td colSpan="5" style={{ padding: '2rem', textAlign: 'center' }}>No hay máquinas activas en esta planta.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB: ESTADÍSTICAS / INDICADORES */}
        {activeTab === 'metrics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* Panel de Controles / Filtros de Período y Días Hábiles */}
            <div className="card" style={{ padding: '1.5rem', background: '#f8fafc', border: '1px solid #cbd5e1' }}>
              <h3 style={{ margin: '0 0 1rem 0', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                📅 Seleccionar Período de Análisis
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', alignItems: 'end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#475569', marginBottom: '0.3rem' }}>
                    Mes Desde
                  </label>
                  <input
                    type="month"
                    value={metricsFromMonth}
                    onChange={(e) => {
                      setMetricsFromMonth(e.target.value);
                      fetchData('metrics', user.plant, e.target.value, metricsToMonth);
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#475569', marginBottom: '0.3rem' }}>
                    Mes Hasta (Período multimes)
                  </label>
                  <input
                    type="month"
                    value={metricsToMonth}
                    onChange={(e) => {
                      setMetricsToMonth(e.target.value);
                      fetchData('metrics', user.plant, metricsFromMonth, e.target.value);
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#475569', marginBottom: '0.3rem' }}>
                    Días Hábiles ({metricsFromMonth})
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={businessDaysInput}
                      onChange={(e) => setBusinessDaysInput(e.target.value)}
                      style={{ width: '90px', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.95rem', textAlign: 'center' }}
                    />
                    <button
                      onClick={saveBusinessDays}
                      disabled={savingBusinessDays}
                      className="btn btn-primary"
                      style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                    >
                      {savingBusinessDays ? 'Guardando...' : '💾 Guardar'}
                    </button>
                  </div>
                </div>

                <div style={{ background: '#e0f2fe', border: '1px solid #bae6fd', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem', color: '#0369a1' }}>
                  <strong>Período evaluado:</strong> {metrics?.months?.length || 1} mes(es) ({metrics?.totalBusinessDays || 0} días hábiles totales)
                </div>
              </div>
            </div>

            {/* Advertencia de máquinas sin horario productivo */}
            {metrics?.unconfiguredMachines && metrics.unconfiguredMachines.length > 0 && (
              <div style={{ background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: '8px', padding: '1rem 1.5rem', color: '#873800' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  ⚠️ Atención: Máquinas sin Horario Productivo Configurado
                </h4>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>
                  Las siguientes máquinas en <strong>{user.plant}</strong> no tienen configurado un horario productivo en la solapa <em>"Disponibilidad máquinas"</em>: 
                  <strong> {metrics.unconfiguredMachines.join(', ')}</strong>. 
                  Para calcular su disponibilidad exacta, ingresa a la solapa <em>"Disponibilidad máquinas"</em> y establece sus horas de inicio y fin productivo.
                </p>
              </div>
            )}

            {/* SECCIÓN SL1: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'SL1' && metrics?.sl1KPIs && (
              <>
                {renderReliabilityKpis(metrics.sl1KPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta SL1)
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem', gridAutoFlow: 'dense', alignItems: 'start' }}>
                    
                    {/* 1) H08 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad H08</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina H08 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.disponibilidadH08, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 2) H09 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Disponibilidad H09</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina H09 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.disponibilidadH09, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 3) MEP02 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad MEP02</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina MEP02 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.disponibilidadMEP02, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 4) TR04 — Se visualiza cuando esté activa con horario productivo */}
                    {metrics.sl1KPIs.details?.TR04 && (
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>Disponibilidad TR04</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Trefiladora TR04 (SL1) | Meta: &gt; 96%</span>
                        </div>
                        {renderKpiBadgeThreshold(metrics.sl1KPIs.disponibilidadTR04, { redBelow: 93, yellowBelow: 96 })}
                      </div>
                    )}

                    {/* 5) Media P08-P09 — rojo <95, amarillo 95-98, verde >98 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #0284c7' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>4) Disponibilidad media P08-P09</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio de máquinas P08 y P09 | Meta: &gt; 98%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.disponibilidadMediaP08P09, { redBelow: 95, yellowBelow: 98 })}
                    </div>

                    {/* 5) Menor disponibilidad Puentes Grúas — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #d97706' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>5) Menor disponibilidad Puentes Grúas</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {metrics.sl1KPIs.menorPuenteGruaNombre ? `Equipo: ${metrics.sl1KPIs.menorPuenteGruaNombre}` : 'Mínimo valor de puentes grúas'} | Meta: &gt; 96%
                        </span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.menorDisponibilidadPuentesGruas, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 6) Menor disponibilidad Tejedoras — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #7c3aed' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>6) Menor disponibilidad Tejedoras</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {metrics.sl1KPIs.menorTejedoraNombre ? `Equipo: ${metrics.sl1KPIs.menorTejedoraNombre}` : 'Mínimo valor de tejedoras'} | Meta: &gt; 94%
                        </span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.menorDisponibilidadTejedoras, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 7) Disponibilidad media autoelevadores — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #059669' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>7) Disponibilidad media Autoelevadores</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio de máquinas S16 y SA02 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl1KPIs.disponibilidadMediaAutoelevadores, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                  </div>
                </div>

                {/* HORAS HOMBRE METRICS (8 AL 11 DE SL1) */}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ⏱️ Distribución de Horas Hombre (% HH Aprobadas)
                  </h3>

                  <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1.25rem', borderRadius: '6px', fontSize: '0.95rem', color: '#166534', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📌 Total Horas Hombre cargadas en el período: <strong>{metrics.sl1KPIs.hhMetrics?.totalHHLoaded} hs</strong></span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>
                    
                    {/* 8) % HH Correctivos — inverted: verde <10, amarillo 10-15, rojo >15 */}
                    {(() => {
                      const pctC = metrics.sl1KPIs.hhMetrics?.pctHHCorrectivo;
                      const cBg = pctC === null || pctC === undefined ? '#f1f5f9' : pctC > 15 ? '#fee2e2' : pctC > 10 ? '#fef08a' : '#dcfce7';
                      const cColor = pctC === null || pctC === undefined ? '#64748b' : pctC > 15 ? '#991b1b' : pctC > 10 ? '#854d0e' : '#166534';
                      const cBorder = pctC === null || pctC === undefined ? '#94a3b8' : pctC > 15 ? '#dc2626' : pctC > 10 ? '#ca8a04' : '#16a34a';
                      return (
                        <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${cBorder}` }}>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>8) TRABAJOS CORRECTIVOS</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: cColor }}>
                              {pctC !== null && pctC !== undefined ? `${pctC}%` : 'S/D'}
                            </span>
                            <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                              {metrics.sl1KPIs.hhMetrics?.hhCorrectivo} hs
                            </span>
                          </div>
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Tareas en "Fallas" | Meta: &lt; 10%</span>
                          <span style={{ background: cBg, color: cColor, fontSize: '0.75rem', fontWeight: 'bold', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', marginTop: '0.4rem' }}>
                            {pctC !== null && pctC !== undefined ? (pctC <= 10 ? '✓ En meta' : pctC <= 15 ? '⚠ En rango' : '✗ Fuera de meta') : 'Sin datos'}
                          </span>
                        </div>
                      );
                    })()}

                    {/* 9) % HH Preventivos */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #16a34a' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>9) TRABAJOS PREVENTIVOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#16a34a' }}>
                          {metrics.sl1KPIs.hhMetrics?.pctHHPreventivo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.sl1KPIs.hhMetrics?.hhPreventivo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Preventivos condicional/sistemáticos</span>

                      {metrics.sl1KPIs.hhMetrics?.preventivoBreakdown && metrics.sl1KPIs.hhMetrics.preventivoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #bbf7d0', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.sl1KPIs.hhMetrics.preventivoBreakdown.map((item, idx) => (
                              <div key={`sl1_prev_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 10) % HH Varios */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>10) TRABAJOS VARIOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#2563eb' }}>
                          {metrics.sl1KPIs.hhMetrics?.pctHHVarios}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.sl1KPIs.hhMetrics?.hhVarios} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Mantenimiento edilicio / varios</span>

                      {metrics.sl1KPIs.hhMetrics?.variosBreakdown && metrics.sl1KPIs.hhMetrics.variosBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.sl1KPIs.hhMetrics.variosBreakdown.map((item, idx) => (
                              <div key={`sl1_var_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 11) % HH Ausentismo */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #d97706' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>11) AUSENTISMO / NO PRODUCTIVO</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>
                          {metrics.sl1KPIs.hhMetrics?.pctHHAusentismo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.sl1KPIs.hhMetrics?.hhAusentismo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Ausentismo / no productivo</span>

                      {metrics.sl1KPIs.hhMetrics?.ausentismoBreakdown && metrics.sl1KPIs.hhMetrics.ausentismoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #fed7aa', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.sl1KPIs.hhMetrics.ausentismoBreakdown.map((item, idx) => (
                              <div key={`sl1_aus_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>

                {/* ========================================================================= */}
                {/* 🏪 SECCIÓN DIFERENCIADA: UNIDAD DE NEGOCIO COMERCIAL SAN LUIS */}
                {/* ========================================================================= */}
                <div style={{ marginTop: '2.5rem', paddingTop: '1.75rem', borderTop: '3px solid #cbd5e1' }}>
                  
                  {/* Encabezado Principal de la UN Comercial */}
                  <div style={{ background: '#f1f5f9', borderLeft: '6px solid #0284c7', padding: '1rem 1.25rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <h3 style={{ margin: 0, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.3rem', fontWeight: 800 }}>
                        🏪 Indicadores de Gestión — Unidad de Negocio Comercial San Luis
                      </h3>
                      <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                        Medición independiente de cumplimiento y disponibilidad de equipos de la Sucursal Comercial
                      </span>
                    </div>
                    <span style={{ background: '#0284c7', color: '#fff', fontSize: '0.8rem', fontWeight: 700, padding: '0.35rem 0.75rem', borderRadius: '6px' }}>
                      UN COMERCIAL SL
                    </span>
                  </div>

                  {/* 1. Indicadores de Disponibilidad de Máquinas de Comercio */}
                  <div style={{ marginBottom: '2rem' }}>
                    <h4 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.4rem', marginBottom: '1.25rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                      📊 Disponibilidad de Equipos (Comercio SL)
                    </h4>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>

                      {/* 1) R39 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad R39</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Puente grúa FORVIS 5TN</span>
                        </div>
                        {renderKpiBadge(metrics.sl1KPIs.disponibilidadR39)}
                      </div>

                      {/* 2) R40 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Disponibilidad R40</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Puente grúa MSV 7TN</span>
                        </div>
                        {renderKpiBadge(metrics.sl1KPIs.disponibilidadR40)}
                      </div>

                      {/* 3) R43 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad R43</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Puente grúa Jaso 5TN</span>
                        </div>
                        {renderKpiBadge(metrics.sl1KPIs.disponibilidadR43)}
                      </div>

                      {/* 4) R44 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>4) Disponibilidad R44</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Puente grúa Jaso 3,2TN</span>
                        </div>
                        {renderKpiBadge(metrics.sl1KPIs.disponibilidadR44)}
                      </div>

                      {/* 5) S09 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>5) Disponibilidad S09</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Autoelevador Toyota 3,5TN</span>
                        </div>
                        {renderKpiBadge(metrics.sl1KPIs.disponibilidadS09)}
                      </div>

                      {/* 6) S14 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>6) Disponibilidad S14</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Autoelevador Xinchai 3TN</span>
                        </div>
                        {renderKpiBadge(metrics.sl1KPIs.disponibilidadS14)}
                      </div>

                    </div>
                  </div>

                  {/* 2. Indicadores de Cumplimiento de Mantenimiento de la UN Comercial */}
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h4 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.4rem', marginBottom: '1.25rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                      📋 Indicadores de Cumplimiento de Mantenimiento (Comercio SL)
                    </h4>

                    {(() => {
                      const cComp = metrics.sl1KPIs?.mtoComplianceComercio || {};
                      const cPrev = cComp.preventivos || {};
                      const cAuto = cComp.autonomos || {};

                      const pctPrev = cPrev.porcentaje_cumplimiento;
                      const pctAuto = cAuto.porcentaje_cumplimiento;
                      const pctRep = cPrev.porcentaje_reprogramado;
                      const pctPost = cAuto.porcentaje_postergado;

                      const repBorder = pctRep === null ? '#94a3b8' : (pctRep >= 25 ? '#dc2626' : '#16a34a');
                      const repBg = pctRep === null ? '#f1f5f9' : (pctRep >= 25 ? '#fee2e2' : '#dcfce7');
                      const repColor = pctRep === null ? '#64748b' : (pctRep >= 25 ? '#991b1b' : '#166534');

                      const postBorder = pctPost === null || pctPost === 0 ? '#94a3b8' : '#f59e0b';
                      const postBg = pctPost === null ? '#f1f5f9' : (pctPost === 0 ? '#dcfce7' : '#fef3c7');
                      const postColor = pctPost === null ? '#64748b' : (pctPost === 0 ? '#166534' : '#92400e');

                      return (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>

                          {/* % Cumplimiento Preventivos */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${pctPrev === null ? '#94a3b8' : (pctPrev === 100 ? '#16a34a' : '#dc2626')}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Cumplimiento Preventivos
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Meta: 100% | Cumplidos: <strong>{cPrev.total_cumplidas || 0}</strong> de <strong>{cPrev.total_programadas || 0}</strong>
                              </span>
                            </div>
                            {renderComplianceBadge(pctPrev, 'PREVENTIVO')}
                          </div>

                          {/* % Cumplimiento Autónomos */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${pctAuto === null ? '#94a3b8' : (pctAuto >= 90 ? '#16a34a' : '#dc2626')}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Cumplimiento Autónomos
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Meta: ≥ 90% | Cumplidos: <strong>{cAuto.total_cumplidas || 0}</strong> de <strong>{cAuto.total_programadas || 0}</strong>
                              </span>
                            </div>
                            {renderComplianceBadge(pctAuto, 'AUTONOMO')}
                          </div>

                          {/* % Preventivos Reprogramados */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${repBorder}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Preventivos Reprogramados
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Umbral: &lt; 25% | Reprog.: <strong>{cPrev.total_reprogramadas || 0}</strong> de <strong>{cPrev.total_programadas || 0}</strong>
                              </span>
                            </div>
                            <span style={{ background: repBg, color: repColor, padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 'bold' }}>
                              {pctRep !== null ? `${pctRep}%` : 'S/D'}
                            </span>
                          </div>

                          {/* % Autónomos Postergados */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${postBorder}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Autónomos Postergados
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Postergados: <strong>{cAuto.total_postergadas || 0}</strong> de <strong>{cAuto.total_programadas || 0}</strong>
                              </span>
                            </div>
                            <span style={{ background: postBg, color: postColor, padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 'bold' }}>
                              {pctPost !== null ? `${pctPost}%` : 'S/D'}
                            </span>
                          </div>

                        </div>
                      );
                    })()}
                  </div>

                </div>

              </>
            )}

            {/* SECCIÓN CBA: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'CBA' && metrics?.cbaKPIs && (
              <>
                {renderReliabilityKpis(metrics.cbaKPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta CBA)
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
                    {[
                      { num: 1, code: 'H01', desc: 'Schnell Formula' },
                      { num: 2, code: 'H02', desc: 'Schnell Coil' },
                      { num: 3, code: 'H03', desc: 'Schnell Pilotera CM PRO 1600' },
                      { num: 4, code: 'H04', desc: 'Schnell Acu6' },
                      { num: 5, code: 'H07', desc: 'Reta 12' },
                      { num: 6, code: 'P03', desc: 'Compresor Schulz Tornillo' },
                      { num: 7, code: 'T01', desc: 'Máquina T01' },
                      { num: 8, code: 'S02', desc: 'Autoelevador S02' },
                      { num: 9, code: 'S03', desc: 'Autoelevador S03' },
                      { num: 10, code: 'S04', desc: 'Autoelevador S04' },
                      { num: 11, code: 'PL01', desc: 'Planchadora Marafon' },
                      { num: 12, code: 'SR01', desc: 'Fraccionadora alambre' },
                      { num: 13, code: 'SR07', desc: 'Fraccionadora alambre' },
                      { num: 14, code: 'SR11', desc: 'Fraccionadora alambre' },
                      { num: 15, code: 'SR13', desc: 'Fraccionadora alambre grande' },
                      { num: 16, code: 'SR02', desc: 'Máquina de púas' },
                      { num: 17, code: 'SR03', desc: 'Máquina de púas' },
                      { num: 18, code: 'U01', desc: 'Separadora hierros' },
                      { num: 19, code: 'G07', desc: 'Dobladora de hierros' },
                      { num: 20, code: 'Q01', desc: 'Guillotina chapa acanalada' },
                      { num: 21, code: 'Q02', desc: 'Guillotina chapa trapezoidal' },
                      { num: 22, code: 'R03', desc: 'Puente Grúa PRODUCCION' },
                      { num: 23, code: 'R04', desc: 'Puente Grúa PRODUCCION' },
                      { num: 24, code: 'R05', desc: 'Puente Grúa PRODUCCION' },
                      { num: 25, code: 'R06', desc: 'Puente Grúa PRODUCCION' },
                      { num: 26, code: 'R20', desc: 'Puente Grúa PRODUCCION' },
                      { num: 27, code: 'R21', desc: 'Puente Grúa PRODUCCION' },
                      { num: 28, code: 'R22', desc: 'Puente Grúa PRODUCCION' },
                      { num: 29, code: 'R07', desc: 'Puente Grúa DEPOSITO' },
                      { num: 30, code: 'R08', desc: 'Puente Grúa DEPOSITO' },
                      { num: 31, code: 'R09', desc: 'Puente Grúa DEPOSITO' },
                      { num: 32, code: 'R10', desc: 'Puente Grúa DEPOSITO' },
                      { num: 33, code: 'R11', desc: 'Puente Grúa DEPOSITO' },
                      { num: 34, code: 'R12', desc: 'Puente Grúa DEPOSITO' },
                      { num: 35, code: 'R13', desc: 'Puente Grúa DEPOSITO' },
                      { num: 36, code: 'R14', desc: 'Puente Grúa DEPOSITO' },
                      { num: 37, code: 'R15', desc: 'Puente Grúa DEPOSITO' },
                      { num: 38, code: 'R16', desc: 'Puente Grúa DEPOSITO' },
                      { num: 39, code: 'R17', desc: 'Puente Grúa DEPOSITO' },
                      { num: 40, code: 'R18', desc: 'Puente Grúa DEPOSITO' },
                      { num: 41, code: 'R19', desc: 'Puente Grúa DEPOSITO' },
                      { num: 42, code: 'R23', desc: 'Puente Grúa DEPOSITO' },
                      { num: 43, code: 'R24', desc: 'Puente Grúa DEPOSITO' },
                      { num: 44, code: 'UR07', desc: 'Punzonadora neumatica aluminio' },
                      { num: 45, code: 'UR13', desc: 'Soldadora doble cabezal ozgenc' },
                      { num: 46, code: 'UR15', desc: 'Soldadora pvc 4 cabazales' },
                      { num: 47, code: 'UR16', desc: 'Limpiadora ozgenc' },
                      { num: 48, code: 'X100', desc: 'Balanza de camiones' }
                    ].map(item => {
                      const isHighTarget = item.code === 'P03' || item.code === 'T01';
                      const redBelow = isHighTarget ? 96 : 93;
                      const yellowBelow = 98;
                      return (
                        <div key={item.code} className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>{item.num}) Disponibilidad {item.code}</strong>
                            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{item.desc} | Meta: &gt; {yellowBelow}%</span>
                          </div>
                          {renderKpiBadgeThreshold(metrics.cbaKPIs.availabilities?.[item.code], { redBelow, yellowBelow })}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* HORAS HOMBRE METRICS (49 AL 52 DE CBA) */}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ⏱️ Distribución de Horas Hombre (% HH Aprobadas)
                  </h3>

                  <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1.25rem', borderRadius: '6px', fontSize: '0.95rem', color: '#166534', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📌 Total Horas Hombre cargadas en el período: <strong>{metrics.cbaKPIs.hhMetrics?.totalHHLoaded} hs</strong></span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>

                    {/* 49) % HH Correctivos — invertido: verde <=5, amarillo 5-15, rojo >15 */}
                    {(() => {
                      const pctC = metrics.cbaKPIs.hhMetrics?.pctHHCorrectivo;
                      const cBg = pctC === null || pctC === undefined ? '#f1f5f9' : pctC > 15 ? '#fee2e2' : pctC > 5 ? '#fef08a' : '#dcfce7';
                      const cColor = pctC === null || pctC === undefined ? '#64748b' : pctC > 15 ? '#991b1b' : pctC > 5 ? '#854d0e' : '#166534';
                      const cBorder = pctC === null || pctC === undefined ? '#94a3b8' : pctC > 15 ? '#dc2626' : pctC > 5 ? '#ca8a04' : '#16a34a';
                      return (
                        <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${cBorder}` }}>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>49) TRABAJOS CORRECTIVOS</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: cColor }}>
                              {pctC !== null && pctC !== undefined ? `${pctC}%` : 'S/D'}
                            </span>
                            <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                              {metrics.cbaKPIs.hhMetrics?.hhCorrectivo} hs
                            </span>
                          </div>
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Tareas en "Fallas" | Meta: &lt; 5%</span>
                          <span style={{ background: cBg, color: cColor, fontSize: '0.75rem', fontWeight: 'bold', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', marginTop: '0.4rem' }}>
                            {pctC !== null && pctC !== undefined ? (pctC <= 5 ? '✓ En meta' : pctC <= 15 ? '⚠ En rango' : '✗ Fuera de meta') : 'Sin datos'}
                          </span>
                        </div>
                      );
                    })()}

                    {/* 50) % HH Preventivos */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #16a34a' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>50) TRABAJOS PREVENTIVOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#16a34a' }}>
                          {metrics.cbaKPIs.hhMetrics?.pctHHPreventivo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.cbaKPIs.hhMetrics?.hhPreventivo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Preventivos condicional/sistemáticos</span>

                      {metrics.cbaKPIs.hhMetrics?.preventivoBreakdown && metrics.cbaKPIs.hhMetrics.preventivoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #bbf7d0', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.cbaKPIs.hhMetrics.preventivoBreakdown.map((item, idx) => (
                              <div key={`cba_prev_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 51) % HH Varios */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>51) TRABAJOS VARIOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#2563eb' }}>
                          {metrics.cbaKPIs.hhMetrics?.pctHHVarios}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.cbaKPIs.hhMetrics?.hhVarios} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Mantenimiento edilicio / varios</span>

                      {metrics.cbaKPIs.hhMetrics?.variosBreakdown && metrics.cbaKPIs.hhMetrics.variosBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.cbaKPIs.hhMetrics.variosBreakdown.map((item, idx) => (
                              <div key={`cba_var_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 52) % HH Ausentismo */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #d97706' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>52) AUSENTISMO / NO PRODUCTIVO</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>
                          {metrics.cbaKPIs.hhMetrics?.pctHHAusentismo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.cbaKPIs.hhMetrics?.hhAusentismo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Ausentismo / no productivo</span>

                      {metrics.cbaKPIs.hhMetrics?.ausentismoBreakdown && metrics.cbaKPIs.hhMetrics.ausentismoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #fed7aa', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.cbaKPIs.hhMetrics.ausentismoBreakdown.map((item, idx) => (
                              <div key={`cba_aus_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              </>
            )}

            {/* SECCIÓN PY: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'PY' && metrics?.pyKPIs && (
              <>
                {renderReliabilityKpis(metrics.pyKPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta PY)
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
                    {[
                      { label: '1) Disponibilidad P13', sub: 'Compresor P13', val: metrics.pyKPIs.disponibilidadP13 },
                      { label: '2) Menor Disponibilidad Línea Clavos', sub: 'CLA01, PU01, EM01', val: metrics.pyKPIs.menorDisponibilidadClavos },
                      { label: '3) Disponibilidad TR01', sub: 'Trefiladora TR01', val: metrics.pyKPIs.disponibilidadTR01 },
                      { label: '4) Disponibilidad TR05', sub: 'Trefiladora TR05', val: metrics.pyKPIs.disponibilidadTR05 },
                      { label: '5) Disponibilidad DRUIDS02', sub: 'Línea de Galvanizado DRUIDS02', val: metrics.pyKPIs.disponibilidadDRUIDS02 },
                      { label: '6) Disponibilidad DRUPAK01', sub: 'DRUPAK01', val: metrics.pyKPIs.disponibilidadDRUPAK01 },
                      { label: '7) Disponibilidad Puentes Grúas', sub: 'R24', val: metrics.pyKPIs.disponibilidadR24 },
                      { label: '8) Disponibilidad S13', sub: 'Autoelevador S13', val: metrics.pyKPIs.disponibilidadS13 },
                      { label: '9) Disponibilidad H05', sub: 'Schnell Reta 12 H05', val: metrics.pyKPIs.disponibilidadH05 },
                    ].map((item, idx) => (
                      <div key={idx} className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>{item.label}</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{item.sub}</span>
                        </div>
                        {renderKpiBadge(item.val)}
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ⏱️ Distribución de Horas Hombre (Planta PY)
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1.25rem' }}>
                    {[
                      { label: '% H-H Trabajos Correctivos', val: metrics.pyKPIs.hhMetrics?.pctHHCorrectivo },
                      { label: '% H-H Trabajos Preventivos', val: metrics.pyKPIs.hhMetrics?.pctHHPreventivo },
                      { label: '% H-H Trabajos Edilicios', val: metrics.pyKPIs.hhMetrics?.pctHHEdilicio },
                      { label: '% H-H No Laborables', val: metrics.pyKPIs.hhMetrics?.pctHHAusentismo },
                      { label: '% H-H Producción', val: metrics.pyKPIs.hhMetrics?.pctHHProduccion },
                    ].map((item, idx) => (
                      <div key={idx} className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '1rem', color: '#1e293b' }}>{item.label}</strong>
                        <span style={{ fontWeight: 700, fontSize: '1.15rem', color: '#0f172a', background: '#f1f5f9', padding: '0.35rem 0.75rem', borderRadius: '8px' }}>
                          {item.val !== null && item.val !== undefined ? `${item.val}%` : 'S/D'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* SECCIÓN PIL: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'PIL' && metrics?.pilKPIs && (
              <>
                {renderReliabilityKpis(metrics.pilKPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta PIL)
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>

                    {/* 1) P10 — rojo <95, amarillo 95-97, verde >97 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad P10</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Compresor P10 | Meta: &gt; 97%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.pilKPIs.disponibilidadP10, { redBelow: 95, yellowBelow: 97 })}
                    </div>

                    {/* 2) Menor disponibilidad Puentes Grúas — rojo <95, amarillo 95-97, verde >97 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #d97706' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Menor disponibilidad Puentes Grúas</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {metrics.pilKPIs.menorPuenteGruaNombre ? `Equipo: ${metrics.pilKPIs.menorPuenteGruaNombre}` : 'Mínimo valor de puentes grúas'} | Meta: &gt; 97%
                        </span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.pilKPIs.menorDisponibilidadPuentesGruas, { redBelow: 95, yellowBelow: 97 })}
                    </div>

                    {/* 3) S11 — rojo <90, amarillo 90-95, verde >95 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #059669' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad S11</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Autoelevador S11 | Meta: &gt; 95%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.pilKPIs.disponibilidadS11, { redBelow: 90, yellowBelow: 95 })}
                    </div>

                  </div>
                </div>

                {/* HORAS HOMBRE METRICS (4 AL 7 DE PIL) */}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ⏱️ Distribución de Horas Hombre (% HH Aprobadas)
                  </h3>

                  <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1.25rem', borderRadius: '6px', fontSize: '0.95rem', color: '#166534', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📌 Total Horas Hombre cargadas en el período: <strong>{metrics.pilKPIs.hhMetrics?.totalHHLoaded} hs</strong></span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>

                    {/* 4) % HH Correctivos — invertido: verde <10, amarillo 10-15, rojo >15 */}
                    {(() => {
                      const pctC = metrics.pilKPIs.hhMetrics?.pctHHCorrectivo;
                      const cBg = pctC === null || pctC === undefined ? '#f1f5f9' : pctC > 15 ? '#fee2e2' : pctC > 10 ? '#fef08a' : '#dcfce7';
                      const cColor = pctC === null || pctC === undefined ? '#64748b' : pctC > 15 ? '#991b1b' : pctC > 10 ? '#854d0e' : '#166534';
                      const cBorder = pctC === null || pctC === undefined ? '#94a3b8' : pctC > 15 ? '#dc2626' : pctC > 10 ? '#ca8a04' : '#16a34a';
                      return (
                        <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${cBorder}` }}>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>4) TRABAJOS CORRECTIVOS</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: cColor }}>
                              {pctC !== null && pctC !== undefined ? `${pctC}%` : 'S/D'}
                            </span>
                            <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                              {metrics.pilKPIs.hhMetrics?.hhCorrectivo} hs
                            </span>
                          </div>
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Tareas en "Fallas" | Meta: &lt; 10%</span>
                          <span style={{ background: cBg, color: cColor, fontSize: '0.75rem', fontWeight: 'bold', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', marginTop: '0.4rem' }}>
                            {pctC !== null && pctC !== undefined ? (pctC <= 10 ? '✓ En meta' : pctC <= 15 ? '⚠ En rango' : '✗ Fuera de meta') : 'Sin datos'}
                          </span>
                        </div>
                      );
                    })()}

                    {/* 5) % HH Preventivos */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #16a34a' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>5) TRABAJOS PREVENTIVOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#16a34a' }}>
                          {metrics.pilKPIs.hhMetrics?.pctHHPreventivo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.pilKPIs.hhMetrics?.hhPreventivo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Preventivos condicional/sistemáticos</span>

                      {metrics.pilKPIs.hhMetrics?.preventivoBreakdown && metrics.pilKPIs.hhMetrics.preventivoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #bbf7d0', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.pilKPIs.hhMetrics.preventivoBreakdown.map((item, idx) => (
                              <div key={`pil_prev_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 6) % HH Varios */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>6) TRABAJOS VARIOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#2563eb' }}>
                          {metrics.pilKPIs.hhMetrics?.pctHHVarios}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.pilKPIs.hhMetrics?.hhVarios} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Mantenimiento edilicio / varios</span>

                      {metrics.pilKPIs.hhMetrics?.variosBreakdown && metrics.pilKPIs.hhMetrics.variosBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.pilKPIs.hhMetrics.variosBreakdown.map((item, idx) => (
                              <div key={`pil_var_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 7) % HH Ausentismo */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #d97706' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>7) AUSENTISMO / NO PRODUCTIVO</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>
                          {metrics.pilKPIs.hhMetrics?.pctHHAusentismo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.pilKPIs.hhMetrics?.hhAusentismo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Ausentismo / no productivo</span>

                      {metrics.pilKPIs.hhMetrics?.ausentismoBreakdown && metrics.pilKPIs.hhMetrics.ausentismoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #fed7aa', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.pilKPIs.hhMetrics.ausentismoBreakdown.map((item, idx) => (
                              <div key={`pil_aus_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              </>
            )}

            {/* SECCIÓN RAM: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'RAM' && metrics?.ramKPIs && (
              <>
                {renderReliabilityKpis(metrics.ramKPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta RAM)
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem', gridAutoFlow: 'dense', alignItems: 'start' }}>

                    {/* 1) H06 — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad H06</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina H06 | Meta: &gt; 96%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadH06, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 2) Media REC01-REC02 — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #0284c7' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Disponibilidad media REC01-REC02</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio de máquinas REC01 y REC02 | Meta: &gt; 96%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadMediaREC01REC02, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 3) MEP01 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad MEP01</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina MEP01 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadMEP01, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 4) P04 — rojo <95, amarillo 95-98, verde >98 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>4) Disponibilidad P04</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina P04 | Meta: &gt; 98%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadP04, { redBelow: 95, yellowBelow: 98 })}
                    </div>

                    {/* 5) Menor disponibilidad Puentes Grúas — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #d97706' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>5) Menor disponibilidad Puentes Grúas</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {metrics.ramKPIs.menorPuenteGruaNombre ? `Equipo: ${metrics.ramKPIs.menorPuenteGruaNombre}` : 'Mínimo valor de puentes grúas'} | Meta: &gt; 96%
                        </span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.menorDisponibilidadPuentesGruas, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 6) TR02 — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>6) Disponibilidad TR02</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina TR02 | Meta: &gt; 96%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadTR02, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 7) TR03 — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>7) Disponibilidad TR03</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina TR03 | Meta: &gt; 96%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadTR03, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 8) DRUIDS01 — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #0284c7', gridColumn: '1 / -1' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>8) Disponibilidad DRUIDS01</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio general de las 8 líneas | Meta: &gt; 96%</span>
                        </div>
                        {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadDRUIDS01, { redBelow: 93, yellowBelow: 96 })}
                      </div>

                      {metrics.ramKPIs.druidsLineBreakdown && metrics.ramKPIs.druidsLineBreakdown.length > 0 && (
                        <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px dashed #cbd5e1' }}>
                          <strong style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: '#334155' }}>
                            Desglose por líneas individuales:
                          </strong>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.5rem' }}>
                            {metrics.ramKPIs.druidsLineBreakdown.map((item, idx) => {
                              const pct = item.availability_pct;
                              let bg = '#dcfce7';
                              let color = '#166534';
                              if (pct < 93) { bg = '#fee2e2'; color = '#991b1b'; }
                              else if (pct <= 96) { bg = '#fef08a'; color = '#854d0e'; }
                              return (
                                <div key={idx} style={{ background: '#f8fafc', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>{item.line}:</span>
                                  <span style={{ background: bg, color: color, padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 'bold' }}>{pct}%</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 9) Media Autoelevadores — rojo <96, amarillo 96-98, verde >98 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #059669' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>9) Disponibilidad media Autoelevadores</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio de máquinas S05, S06 y S07 | Meta: &gt; 98%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.ramKPIs.disponibilidadMediaAutoelevadores, { redBelow: 96, yellowBelow: 98 })}
                    </div>

                    

                  </div>
                </div>

                {/* HORAS HOMBRE METRICS (11 AL 14 DE RAM) */}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ⏱️ Distribución de Horas Hombre (% HH Aprobadas)
                  </h3>

                  <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1.25rem', borderRadius: '6px', fontSize: '0.95rem', color: '#166534', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📌 Total Horas Hombre cargadas en el período: <strong>{metrics.ramKPIs.hhMetrics?.totalHHLoaded} hs</strong></span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>

                    {/* 11) % HH Correctivos — invertido: verde <10, amarillo 10-15, rojo >15 */}
                    {(() => {
                      const pctC = metrics.ramKPIs.hhMetrics?.pctHHCorrectivo;
                      const cBg = pctC === null || pctC === undefined ? '#f1f5f9' : pctC > 15 ? '#fee2e2' : pctC > 10 ? '#fef08a' : '#dcfce7';
                      const cColor = pctC === null || pctC === undefined ? '#64748b' : pctC > 15 ? '#991b1b' : pctC > 10 ? '#854d0e' : '#166534';
                      const cBorder = pctC === null || pctC === undefined ? '#94a3b8' : pctC > 15 ? '#dc2626' : pctC > 10 ? '#ca8a04' : '#16a34a';
                      return (
                        <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${cBorder}` }}>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>11) TRABAJOS CORRECTIVOS</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: cColor }}>
                              {pctC !== null && pctC !== undefined ? `${pctC}%` : 'S/D'}
                            </span>
                            <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                              {metrics.ramKPIs.hhMetrics?.hhCorrectivo} hs
                            </span>
                          </div>
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Tareas en "Fallas" | Meta: &lt; 10%</span>
                          <span style={{ background: cBg, color: cColor, fontSize: '0.75rem', fontWeight: 'bold', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', marginTop: '0.4rem' }}>
                            {pctC !== null && pctC !== undefined ? (pctC <= 10 ? '✓ En meta' : pctC <= 15 ? '⚠ En rango' : '✗ Fuera de meta') : 'Sin datos'}
                          </span>
                        </div>
                      );
                    })()}

                    {/* 12) % HH Preventivos */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #16a34a' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>12) TRABAJOS PREVENTIVOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#16a34a' }}>
                          {metrics.ramKPIs.hhMetrics?.pctHHPreventivo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.ramKPIs.hhMetrics?.hhPreventivo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Preventivos condicional/sistemáticos</span>

                      {metrics.ramKPIs.hhMetrics?.preventivoBreakdown && metrics.ramKPIs.hhMetrics.preventivoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #bbf7d0', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.ramKPIs.hhMetrics.preventivoBreakdown.map((item, idx) => (
                              <div key={`ram_prev_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 13) % HH Varios */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>13) TRABAJOS VARIOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#2563eb' }}>
                          {metrics.ramKPIs.hhMetrics?.pctHHVarios}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.ramKPIs.hhMetrics?.hhVarios} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Mantenimiento edilicio / varios</span>

                      {metrics.ramKPIs.hhMetrics?.variosBreakdown && metrics.ramKPIs.hhMetrics.variosBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.ramKPIs.hhMetrics.variosBreakdown.map((item, idx) => (
                              <div key={`ram_var_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 14) % HH Ausentismo */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #d97706' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>14) AUSENTISMO / NO PRODUCTIVO</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>
                          {metrics.ramKPIs.hhMetrics?.pctHHAusentismo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.ramKPIs.hhMetrics?.hhAusentismo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Ausentismo / no productivo</span>

                      {metrics.ramKPIs.hhMetrics?.ausentismoBreakdown && metrics.ramKPIs.hhMetrics.ausentismoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #fed7aa', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.ramKPIs.hhMetrics.ausentismoBreakdown.map((item, idx) => (
                              <div key={`ram_aus_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              </>
            )}

            {/* SECCIÓN SL2: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'SL2' && metrics?.sl2KPIs && (
              <>
                {renderReliabilityKpis(metrics.sl2KPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta SL2)
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
                    
                    {/* 1) FL02 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad FL02</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Flejadora / Equipo FL02 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadFL02, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 2) M01 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Disponibilidad M01</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina M01 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadM01, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 3) M03 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad M03</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina M03 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadM03, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 4) M05 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>4) Disponibilidad M05</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina M05 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadM05, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 5) M06 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>5) Disponibilidad M06</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina M06 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadM06, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 6) M07 — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>6) Disponibilidad M07</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Máquina M07 | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadM07, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                    {/* 7) Media P05-P06 — rojo <95, amarillo 95-98, verde >98 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #0284c7' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>7) Disponibilidad media P05-P06</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio de máquinas P05 y P06 | Meta: &gt; 98%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadMediaP05P06 ?? metrics.sl2KPIs.disponibilidadMediaP08P09, { redBelow: 95, yellowBelow: 98 })}
                    </div>

                    {/* 8) Menor disponibilidad Puentes Grúas — rojo <93, amarillo 93-96, verde >96 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #d97706' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>8) Menor disponibilidad Puentes Grúas</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {metrics.sl2KPIs.menorPuenteGruaNombre ? `Equipo: ${metrics.sl2KPIs.menorPuenteGruaNombre}` : 'Mínimo valor de puentes grúas'} | Meta: &gt; 96%
                        </span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.menorDisponibilidadPuentesGruas, { redBelow: 93, yellowBelow: 96 })}
                    </div>

                    {/* 9) Disponibilidad media autoelevadores — rojo <90, amarillo 90-94, verde >94 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #059669' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>9) Disponibilidad media Autoelevadores</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Promedio de flota autoelevadores | Meta: &gt; 94%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.sl2KPIs.disponibilidadMediaAutoelevadores, { redBelow: 90, yellowBelow: 94 })}
                    </div>

                  </div>
                </div>

                {/* HORAS HOMBRE METRICS (10 AL 13) */}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    ⏱️ Distribución de Horas Hombre (% HH Aprobadas)
                  </h3>

                  <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1.25rem', borderRadius: '6px', fontSize: '0.95rem', color: '#166534', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📌 Total Horas Hombre cargadas en el período: <strong>{metrics.sl2KPIs.hhMetrics?.totalHHLoaded} hs</strong></span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>
                    
                    {/* 10) % HH Correctivos — invertido: verde <10, amarillo 10-15, rojo >15 */}
                    {(() => {
                      const pctC = metrics.sl2KPIs.hhMetrics?.pctHHCorrectivo;
                      const cBg = pctC === null || pctC === undefined ? '#f1f5f9' : pctC > 15 ? '#fee2e2' : pctC > 10 ? '#fef08a' : '#dcfce7';
                      const cColor = pctC === null || pctC === undefined ? '#64748b' : pctC > 15 ? '#991b1b' : pctC > 10 ? '#854d0e' : '#166534';
                      const cBorder = pctC === null || pctC === undefined ? '#94a3b8' : pctC > 15 ? '#dc2626' : pctC > 10 ? '#ca8a04' : '#16a34a';
                      return (
                        <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${cBorder}` }}>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>10) TRABAJOS CORRECTIVOS</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: cColor }}>
                              {pctC !== null && pctC !== undefined ? `${pctC}%` : 'S/D'}
                            </span>
                            <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                              {metrics.sl2KPIs.hhMetrics?.hhCorrectivo} hs
                            </span>
                          </div>
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Tareas en "Fallas" | Meta: &lt; 10%</span>
                          <span style={{ background: cBg, color: cColor, fontSize: '0.75rem', fontWeight: 'bold', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', marginTop: '0.4rem' }}>
                            {pctC !== null && pctC !== undefined ? (pctC <= 10 ? '✓ En meta' : pctC <= 15 ? '⚠ En rango' : '✗ Fuera de meta') : 'Sin datos'}
                          </span>
                        </div>
                      );
                    })()}

                    {/* 11) % HH Preventivos */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #16a34a' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>11) TRABAJOS PREVENTIVOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#16a34a' }}>
                          {metrics.sl2KPIs.hhMetrics?.pctHHPreventivo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.sl2KPIs.hhMetrics?.hhPreventivo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Preventivos condicional/sistemáticos</span>

                      {metrics.sl2KPIs.hhMetrics?.preventivoBreakdown && metrics.sl2KPIs.hhMetrics.preventivoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #bbf7d0', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.sl2KPIs.hhMetrics.preventivoBreakdown.map((item, idx) => (
                              <div key={`sl2_prev_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 12) % HH Varios */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>12) TRABAJOS VARIOS</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#2563eb' }}>
                          {metrics.sl2KPIs.hhMetrics?.pctHHVarios}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.sl2KPIs.hhMetrics?.hhVarios} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Mantenimiento edilicio / varios</span>

                      {metrics.sl2KPIs.hhMetrics?.variosBreakdown && metrics.sl2KPIs.hhMetrics.variosBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.sl2KPIs.hhMetrics.variosBreakdown.map((item, idx) => (
                              <div key={`sl2_var_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 13) % HH Ausentismo */}
                    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #d97706' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>13) AUSENTISMO / NO PRODUCTIVO</span>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>
                          {metrics.sl2KPIs.hhMetrics?.pctHHAusentismo}%
                        </span>
                        <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                          {metrics.sl2KPIs.hhMetrics?.hhAusentismo} hs
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Ausentismo / no productivo</span>

                      {metrics.sl2KPIs.hhMetrics?.ausentismoBreakdown && metrics.sl2KPIs.hhMetrics.ausentismoBreakdown.length > 0 && (
                        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #fed7aa', fontSize: '0.75rem', color: '#475569' }}>
                          <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                            {metrics.sl2KPIs.hhMetrics.ausentismoBreakdown.map((item, idx) => (
                              <div key={`sl2_aus_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>• {item.name}:</span>
                                <strong>{item.hours} hs</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>

                {/* ========================================================================= */}
                {/* 🏪 SECCIÓN DIFERENCIADA: UNIDAD DE NEGOCIO COMERCIAL SAN LUIS (SL2) */}
                {/* ========================================================================= */}
                <div style={{ marginTop: '2.5rem', paddingTop: '1.75rem', borderTop: '3px solid #cbd5e1' }}>
                  
                  {/* Encabezado Principal de la UN Comercial */}
                  <div style={{ background: '#f1f5f9', borderLeft: '6px solid #0284c7', padding: '1rem 1.25rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <h3 style={{ margin: 0, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.3rem', fontWeight: 800 }}>
                        🏪 Indicadores de Gestión — Unidad de Negocio Comercial San Luis
                      </h3>
                      <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                        Medición independiente de cumplimiento y disponibilidad de equipos de la Sucursal Comercial (atendidos por SL2: guillotinas, dobladora, compresor y balanzas)
                      </span>
                    </div>
                    <span style={{ background: '#0284c7', color: '#fff', fontSize: '0.8rem', fontWeight: 700, padding: '0.35rem 0.75rem', borderRadius: '6px' }}>
                      UN COMERCIAL SL
                    </span>
                  </div>

                  {/* 1. Indicadores de Disponibilidad de Máquinas de Comercio */}
                  <div style={{ marginBottom: '2rem' }}>
                    <h4 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.4rem', marginBottom: '1.25rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                      📊 Disponibilidad de Equipos (Comercio SL)
                    </h4>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>

                      {/* 1) P12 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad P12</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Compresor de aire FMT</span>
                        </div>
                        {renderKpiBadge(metrics.sl2KPIs.disponibilidadP12)}
                      </div>

                      {/* 2) Q03 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Disponibilidad Q03</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Guillotina chapas sinusoidal</span>
                        </div>
                        {renderKpiBadge(metrics.sl2KPIs.disponibilidadQ03)}
                      </div>

                      {/* 3) Q07 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad Q07</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Guillotina chapas trapezoidal</span>
                        </div>
                        {renderKpiBadge(metrics.sl2KPIs.disponibilidadQ07)}
                      </div>

                      {/* 4) G09 */}
                      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>4) Disponibilidad G09</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Dobladora de hierro</span>
                        </div>
                        {renderKpiBadge(metrics.sl2KPIs.disponibilidadG09)}
                      </div>

                    </div>
                  </div>

                  {/* 2. Indicadores de Cumplimiento de Mantenimiento de la UN Comercial */}
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h4 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.4rem', marginBottom: '1.25rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                      📋 Indicadores de Cumplimiento de Mantenimiento (Comercio SL)
                    </h4>

                    {(() => {
                      const cComp = metrics.sl2KPIs?.mtoComplianceComercio || {};
                      const cPrev = cComp.preventivos || {};
                      const cAuto = cComp.autonomos || {};

                      const pctPrev = cPrev.porcentaje_cumplimiento;
                      const pctAuto = cAuto.porcentaje_cumplimiento;
                      const pctRep = cPrev.porcentaje_reprogramado;
                      const pctPost = cAuto.porcentaje_postergado;

                      const repBorder = pctRep === null ? '#94a3b8' : (pctRep >= 25 ? '#dc2626' : '#16a34a');
                      const repBg = pctRep === null ? '#f1f5f9' : (pctRep >= 25 ? '#fee2e2' : '#dcfce7');
                      const repColor = pctRep === null ? '#64748b' : (pctRep >= 25 ? '#991b1b' : '#166534');

                      const postBorder = pctPost === null || pctPost === 0 ? '#94a3b8' : '#f59e0b';
                      const postBg = pctPost === null ? '#f1f5f9' : (pctPost === 0 ? '#dcfce7' : '#fef3c7');
                      const postColor = pctPost === null ? '#64748b' : (pctPost === 0 ? '#166534' : '#92400e');

                      return (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>

                          {/* % Cumplimiento Preventivos */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${pctPrev === null ? '#94a3b8' : (pctPrev === 100 ? '#16a34a' : '#dc2626')}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Cumplimiento Preventivos
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Meta: 100% | Cumplidos: <strong>{cPrev.total_cumplidas || 0}</strong> de <strong>{cPrev.total_programadas || 0}</strong>
                              </span>
                            </div>
                            {renderComplianceBadge(pctPrev, 'PREVENTIVO')}
                          </div>

                          {/* % Cumplimiento Autónomos */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${pctAuto === null ? '#94a3b8' : (pctAuto >= 90 ? '#16a34a' : '#dc2626')}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Cumplimiento Autónomos
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Meta: ≥ 90% | Cumplidos: <strong>{cAuto.total_cumplidas || 0}</strong> de <strong>{cAuto.total_programadas || 0}</strong>
                              </span>
                            </div>
                            {renderComplianceBadge(pctAuto, 'AUTONOMO')}
                          </div>

                          {/* % Preventivos Reprogramados */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${repBorder}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Preventivos Reprogramados
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Umbral: &lt; 25% | Reprog.: <strong>{cPrev.total_reprogramadas || 0}</strong> de <strong>{cPrev.total_programadas || 0}</strong>
                              </span>
                            </div>
                            <span style={{ background: repBg, color: repColor, padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 'bold' }}>
                              {pctRep !== null ? `${pctRep}%` : 'S/D'}
                            </span>
                          </div>

                          {/* % Autónomos Postergados */}
                          <div className="card" style={{
                            padding: '1.25rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${postBorder}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1.05rem', display: 'block', color: '#1e293b' }}>
                                % Autónomos Postergados
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Postergados: <strong>{cAuto.total_postergadas || 0}</strong> de <strong>{cAuto.total_programadas || 0}</strong>
                              </span>
                            </div>
                            <span style={{ background: postBg, color: postColor, padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 'bold' }}>
                              {pctPost !== null ? `${pctPost}%` : 'S/D'}
                            </span>
                          </div>

                        </div>
                      );
                    })()}
                  </div>

                </div>
              </>
            )}

            {/* SECCIÓN RIV: INDICADORES MENSUALES CLAVE */}
            {user.plant === 'RIV' && metrics?.rivKPIs && (
              <>
                {renderReliabilityKpis(metrics.rivKPIs.reliabilityMetrics || metrics.reliabilityMetrics)}
                <div>
                  <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1.25rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    📊 Indicadores de Disponibilidad de Equipos (Planta RIV)
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
                    
                    {/* 1) DISPONIBILIDAD P11 — rojo <95, amarillo 95-97, verde >97 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>1) Disponibilidad P11</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>P11 - Compresor | Meta: &gt; 97%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.rivKPIs.disponibilidadP11, { redBelow: 95, yellowBelow: 97 })}
                    </div>

                    {/* 2) DISPONIBILIDAD R50 — rojo <95, amarillo 95-97, verde >97 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>2) Disponibilidad R50</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>R50 - Puente grúa 6 TN | Meta: &gt; 97%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.rivKPIs.disponibilidadR50, { redBelow: 95, yellowBelow: 97 })}
                    </div>

                    {/* 3) DISPONIBILIDAD R51 — rojo <95, amarillo 95-97, verde >97 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>3) Disponibilidad R51</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>R51 - Puente grúa 8 TN | Meta: &gt; 97%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.rivKPIs.disponibilidadR51, { redBelow: 95, yellowBelow: 97 })}
                    </div>

                    {/* 4) DISPONIBILIDAD S12 — rojo <90, amarillo 90-95, verde >95 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>4) Disponibilidad S12</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>S12 - Autoelevador 2.5TN | Meta: &gt; 95%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.rivKPIs.disponibilidadS12, { redBelow: 90, yellowBelow: 95 })}
                    </div>

                    {/* 5) DISPONIBILIDAD Q05 — rojo <95, amarillo 95-97, verde >97 */}
                    <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: '1.1rem', display: 'block', color: '#1e293b' }}>5) Disponibilidad Q05</strong>
                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Q05 - Guillotina de chapas sinusoidal | Meta: &gt; 97%</span>
                      </div>
                      {renderKpiBadgeThreshold(metrics.rivKPIs.disponibilidadQ05, { redBelow: 95, yellowBelow: 97 })}
                    </div>

                  </div>

                  {/* HORAS HOMBRE METRICS (6 AL 9 DE RIV) */}
                  <div style={{ marginTop: '2.5rem' }}>
                    <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      ⏱️ Distribución de Horas Hombre Mantenimiento (Planta RIV)
                    </h3>

                    <div style={{ marginBottom: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.75rem 1.25rem', borderRadius: '6px', fontSize: '0.95rem', color: '#166534', fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span>📌 Total Horas Hombre cargadas en el período: <strong>{metrics.rivKPIs.hhMetrics?.totalHHLoaded} hs</strong></span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>

                      {/* 6) % HH Correctivos — invertido: verde <10, amarillo 10-15, rojo >15 */}
                      {(() => {
                        const pctC = metrics.rivKPIs.hhMetrics?.pctHHCorrectivo;
                        const cBg = pctC === null || pctC === undefined ? '#f1f5f9' : pctC > 15 ? '#fee2e2' : pctC > 10 ? '#fef08a' : '#dcfce7';
                        const cColor = pctC === null || pctC === undefined ? '#64748b' : pctC > 15 ? '#991b1b' : pctC > 10 ? '#854d0e' : '#166534';
                        const cBorder = pctC === null || pctC === undefined ? '#94a3b8' : pctC > 15 ? '#dc2626' : pctC > 10 ? '#ca8a04' : '#16a34a';
                        return (
                          <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${cBorder}` }}>
                            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>6) TRABAJOS CORRECTIVOS</span>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                              <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: cColor }}>
                                {pctC !== null && pctC !== undefined ? `${pctC}%` : 'S/D'}
                              </span>
                              <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                                {metrics.rivKPIs.hhMetrics?.hhCorrectivo} hs
                              </span>
                            </div>
                            <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Tareas en "Fallas" | Meta: &lt; 10%</span>
                            <span style={{ background: cBg, color: cColor, fontSize: '0.75rem', fontWeight: 'bold', padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'inline-block', marginTop: '0.4rem' }}>
                              {pctC !== null && pctC !== undefined ? (pctC <= 10 ? '✓ En meta' : pctC <= 15 ? '⚠ En rango' : '✗ Fuera de meta') : 'Sin datos'}
                            </span>
                          </div>
                        );
                      })()}

                      {/* 7) % HH Preventivos */}
                      <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #16a34a' }}>
                        <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>7) TRABAJOS PREVENTIVOS</span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#16a34a' }}>
                            {metrics.rivKPIs.hhMetrics?.pctHHPreventivo}%
                          </span>
                          <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                            {metrics.rivKPIs.hhMetrics?.hhPreventivo} hs
                          </span>
                        </div>
                        <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Preventivos condicional/sistemáticos</span>

                        {metrics.rivKPIs.hhMetrics?.preventivoBreakdown && metrics.rivKPIs.hhMetrics.preventivoBreakdown.length > 0 && (
                          <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #bbf7d0', fontSize: '0.75rem', color: '#475569' }}>
                            <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              {metrics.rivKPIs.hhMetrics.preventivoBreakdown.map((item, idx) => (
                              <div key={`riv_prev_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                  <span>• {item.name}:</span>
                                  <strong>{item.hours} hs</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 8) % HH Varios */}
                      <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
                        <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>8) TRABAJOS VARIOS</span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#2563eb' }}>
                            {metrics.rivKPIs.hhMetrics?.pctHHVarios}%
                          </span>
                          <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                            {metrics.rivKPIs.hhMetrics?.hhVarios} hs
                          </span>
                        </div>
                        <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Mantenimiento edilicio / varios</span>

                        {metrics.rivKPIs.hhMetrics?.variosBreakdown && metrics.rivKPIs.hhMetrics.variosBreakdown.length > 0 && (
                          <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #cbd5e1', fontSize: '0.75rem', color: '#475569' }}>
                            <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              {metrics.rivKPIs.hhMetrics.variosBreakdown.map((item, idx) => (
                              <div key={`riv_var_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                  <span>• {item.name}:</span>
                                  <strong>{item.hours} hs</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 9) % HH Ausentismo */}
                      <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #d97706' }}>
                        <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold' }}>9) AUSENTISMO / NO PRODUCTIVO</span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>
                            {metrics.rivKPIs.hhMetrics?.pctHHAusentismo}%
                          </span>
                          <span style={{ fontSize: '0.9rem', color: '#475569' }}>
                            {metrics.rivKPIs.hhMetrics?.hhAusentismo} hs
                          </span>
                        </div>
                        <span style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>Ausentismo / no productivo</span>

                        {metrics.rivKPIs.hhMetrics?.ausentismoBreakdown && metrics.rivKPIs.hhMetrics.ausentismoBreakdown.length > 0 && (
                          <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px dashed #fed7aa', fontSize: '0.75rem', color: '#475569' }}>
                            <strong style={{ display: 'block', marginBottom: '0.25rem', color: '#1e293b' }}>Desglose por subcategoría:</strong>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              {metrics.rivKPIs.hhMetrics.ausentismoBreakdown.map((item, idx) => (
                              <div key={`riv_aus_${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                                  <span>• {item.name}:</span>
                                  <strong>{item.hours} hs</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                    </div>
                  </div>
                </div>
              </>
            )}

            {/* CUMPLIMIENTO PREVENTIVOS Y AUTÓNOMOS PARA TODAS LAS PLANTAS */}
            {renderMtoComplianceSection()}

            {/* SECCIONES DE CUMPLIMIENTO POR SECTOR PARA PLANTA CBA */}
            {user.plant === 'CBA' && metrics?.cbaKPIs?.sectorCompliance && (
              <div style={{ marginTop: '0.5rem', marginBottom: '2.5rem' }}>
                <div style={{ background: '#f8fafc', borderLeft: '6px solid #6366f1', padding: '0.9rem 1.25rem', borderRadius: '8px', marginBottom: '1.25rem' }}>
                  <h3 style={{ margin: 0, color: '#1e293b', fontSize: '1.2rem', fontWeight: 800 }}>
                    🏢 Cumplimiento de Mantenimiento por Sector (CBA)
                  </h3>
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                    Desglose de autónomos y preventivos según el sector al que pertenece cada equipo
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {[
                    { key: 'deposito', label: 'Depósito', icon: '📦', color: '#0284c7' },
                    { key: 'planta', label: 'Planta', icon: '🏢', color: '#8b5cf6' },
                    { key: 'produccion', label: 'Producción', icon: '⚙️', color: '#f59e0b' },
                    { key: 'urbantek', label: 'Urbantek', icon: '🏭', color: '#10b981' }
                  ].map(sec => {
                    const secData = metrics.cbaKPIs.sectorCompliance[sec.key] || {};
                    const prev = secData.preventivos || {};
                    const auto = secData.autonomos || {};

                    const pctRep = prev.porcentaje_reprogramado;
                    const repBorderColor = pctRep === null ? '#94a3b8' : (pctRep >= 25 ? '#dc2626' : '#16a34a');
                    const repBadgeBg = pctRep === null ? '#f1f5f9' : (pctRep >= 25 ? '#fee2e2' : '#dcfce7');
                    const repBadgeColor = pctRep === null ? '#64748b' : (pctRep >= 25 ? '#991b1b' : '#166534');

                    const pctPost = auto.porcentaje_postergado;
                    const postBorderColor = pctPost === null || pctPost === 0 ? '#94a3b8' : '#f59e0b';
                    const postBadgeBg = pctPost === null ? '#f1f5f9' : (pctPost === 0 ? '#dcfce7' : '#fef3c7');
                    const postBadgeColor = pctPost === null ? '#64748b' : (pctPost === 0 ? '#166534' : '#92400e');

                    return (
                      <div key={sec.key} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', borderBottom: `2px solid ${sec.color}33`, paddingBottom: '0.6rem', marginBottom: '1rem' }}>
                          <span style={{ fontSize: '1.2rem' }}>{sec.icon}</span>
                          <h4 style={{ margin: 0, color: '#1e293b', fontSize: '1.1rem', fontWeight: 700 }}>
                            Sector: {sec.label}
                          </h4>
                          <span style={{ marginLeft: 'auto', background: `${sec.color}15`, color: sec.color, fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '4px', textTransform: 'uppercase' }}>
                            {sec.label}
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
                          {/* 1. % Cumplimiento Preventivos */}
                          <div className="card" style={{
                            padding: '1.1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${prev.porcentaje_cumplimiento === null ? '#94a3b8' : (prev.porcentaje_cumplimiento === 100 ? '#16a34a' : '#dc2626')}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1rem', display: 'block', color: '#1e293b' }}>
                                % Cumplimiento Preventivos
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Meta: 100% | Cumplidos: <strong>{prev.total_cumplidas || 0}</strong> de <strong>{prev.total_programadas || 0}</strong>
                              </span>
                            </div>
                            {renderComplianceBadge(prev.porcentaje_cumplimiento, 'PREVENTIVO')}
                          </div>

                          {/* 2. % Cumplimiento Autónomos */}
                          <div className="card" style={{
                            padding: '1.1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${auto.porcentaje_cumplimiento === null ? '#94a3b8' : (auto.porcentaje_cumplimiento >= 90 ? '#16a34a' : '#dc2626')}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1rem', display: 'block', color: '#1e293b' }}>
                                % Cumplimiento Autónomos
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Meta: ≥ 90% | Cumplidos: <strong>{auto.total_cumplidas || 0}</strong> de <strong>{auto.total_programadas || 0}</strong>
                              </span>
                            </div>
                            {renderComplianceBadge(auto.porcentaje_cumplimiento, 'AUTONOMO')}
                          </div>

                          {/* 3. % Preventivos Reprogramados */}
                          <div className="card" style={{
                            padding: '1.1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderLeft: `4px solid ${repBorderColor}`
                          }}>
                            <div>
                              <strong style={{ fontSize: '1rem', display: 'block', color: '#1e293b' }}>
                                % Preventivos Reprogramados
                              </strong>
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                Umbral: &lt; 25% | Reprogramados: <strong>{prev.total_reprogramadas || 0}</strong> de <strong>{prev.total_programadas || 0}</strong>
                              </span>
                              {pctRep !== null && pctRep >= 25 && (
                                <span style={{ display: 'block', fontSize: '0.75rem', color: '#991b1b', marginTop: '0.2rem', fontWeight: 600 }}>
                                  ⚠️ Postergaciones altas
                                </span>
                              )}
                            </div>
                            <span style={{ background: repBadgeBg, color: repBadgeColor, padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 'bold' }}>
                              {pctRep !== null ? `${pctRep}%` : 'S/D'}
                            </span>
                          </div>

                          {/* 4. % Autónomos Postergados */}
                          <div className="card" style={{
                            padding: '1.1rem',
                            borderLeft: `4px solid ${postBorderColor}`
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <div>
                                <strong style={{ fontSize: '1rem', display: 'block', color: '#1e293b' }}>
                                  % Autónomos Postergados
                                </strong>
                                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                  Postergados: <strong>{auto.total_postergadas || 0}</strong> de <strong>{auto.total_programadas || 0}</strong>
                                </span>
                              </div>
                              <span style={{ background: postBadgeBg, color: postBadgeColor, padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                                {pctPost !== null ? `${pctPost}%` : 'S/D'}
                              </span>
                            </div>
                            {auto.desglose_postergados && auto.total_postergadas > 0 && (
                              <div style={{ marginTop: '0.6rem', borderTop: '1px solid #fde68a', paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                {auto.desglose_postergados.map(d => d.cantidad > 0 && (
                                  <div key={d.motivo} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                                    <span style={{ color: '#78350f', fontWeight: 500 }}>{d.motivo}</span>
                                    <span style={{ fontWeight: 700, color: '#92400e', background: '#fef3c7', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>{d.cantidad}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Rendimiento Operarios y Máquinas Intervenidas */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: '1.5rem', alignItems: 'start' }}>
              {/* Rendimiento Operarios */}
              <div className="card" style={{ padding: '1.25rem' }}>
                <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '0.75rem', color: 'var(--primary)', fontSize: '1.1rem' }}>⏱️ Rendimiento Operarios</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: '0.75rem' }}>Horas trabajadas (solo aprobadas).</p>

                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                      <th style={{ padding: '0.5rem 0.6rem' }}>Operario</th>
                      <th style={{ padding: '0.5rem 0.4rem', textAlign: 'center' }}>Tareas</th>
                      <th style={{ padding: '0.5rem 0.6rem', textAlign: 'right' }}>Horas Totales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics?.operatorMetrics?.map((op, i) => (
                                  <tr key={`op_m_${op.id || i}`} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '0.5rem 0.6rem', fontWeight: 600 }}>{op.operator_name}</td>
                        <td style={{ padding: '0.5rem 0.4rem', textAlign: 'center' }}>{op.total_tasks}</td>
                        <td style={{ padding: '0.5rem 0.6rem', textAlign: 'right', color: '#0ea5e9', fontWeight: 'bold' }}>{formatMinutesToHours(op.total_minutes)}</td>
                      </tr>
                    ))}
                    {(!metrics?.operatorMetrics || metrics.operatorMetrics.length === 0) && (
                      <tr><td colSpan="3" style={{ padding: '1rem', textAlign: 'center' }}>Sin datos en este período</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Máquinas Intervenidas */}
              <div className="card" style={{ padding: '1.25rem' }}>
                <h3 style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.5rem', marginBottom: '0.75rem', color: '#b91c1c', fontSize: '1.1rem' }}>⚙️ Máquinas Más Intervenidas y Confiabilidad</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: '0.75rem' }}>Top máquinas con mayor cantidad de intervenciones y sus indicadores de TMDR y TMEF.</p>

                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e5e7eb' }}>
                      <th style={{ padding: '0.65rem 0.75rem' }}>Máquina</th>
                      <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center' }}>Total Tareas</th>
                      <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center' }}>Fallas</th>
                      <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center' }}>Parada Falla</th>
                      <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center', color: '#ea580c' }}>TMDR</th>
                      <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center', color: '#0284c7' }}>TMEF</th>
                      <th style={{ padding: '0.65rem 0.5rem', textAlign: 'center', color: '#b91c1c' }}>Inf.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics?.machineMetrics?.map((m, i) => (
                                  <tr key={`mach_m_${m.id || i}`} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '0.65rem 0.75rem', fontWeight: 600 }}>{m.name}</td>
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center' }}>{m.interventions}</td>
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 'bold', color: m.failure_interventions > 0 ? '#dc2626' : '#16a34a' }}>
                          {m.failure_interventions || 0}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', color: '#475569' }}>
                          {m.failure_stop_minutes > 0 ? formatMinutesToHours(m.failure_stop_minutes) : '-'}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 'bold', color: '#ea580c' }}>
                          {m.tmdr_minutes > 0 ? formatMinutesToHours(Math.round(m.tmdr_minutes)) : '-'}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 'bold', color: '#0284c7' }}>
                          {m.tmef_hours !== null ? `${m.tmef_hours} hs` : (m.operating_hours > 0 ? `${m.operating_hours} hs (Sin fallas)` : '-')}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleGenerateMachineReport(m)}
                            disabled={generatingReportMachineId === m.id}
                            title="Generar informe en PDF de intervenciones"
                            style={{
                              background: '#b91c1c',
                              color: '#ffffff',
                              border: 'none',
                              padding: '0.35rem 0.6rem',
                              borderRadius: '6px',
                              cursor: generatingReportMachineId === m.id ? 'wait' : 'pointer',
                              fontSize: '0.95rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                              transition: 'background-color 0.15s ease'
                            }}
                            onMouseOver={(e) => e.currentTarget.style.background = '#991b1b'}
                            onMouseOut={(e) => e.currentTarget.style.background = '#b91c1c'}
                          >
                            {generatingReportMachineId === m.id ? (
                              <span style={{ fontSize: '0.75rem' }}>⏳</span>
                            ) : (
                              <span>📄</span>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(!metrics?.machineMetrics || metrics.machineMetrics.length === 0) && (
                      <tr><td colSpan="7" style={{ padding: '1rem', textAlign: 'center' }}>Sin datos en este período</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* TAB: TABLERO ANUAL */}
        {activeTab === 'annual_board' && (
          <AnnualBoardTab user={user} />
        )}

        {/* TAB: SHIFTS */}
        {activeTab === 'shifts' && (
          <div className="card" style={{ padding: '2rem' }}>
            <h2 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>Horarios de Turnos - {user.plant}</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Configura el rango horario que abarca cada turno en esta planta. Al seleccionar un turno, los operarios solo podrán cargar horas dentro del rango definido.</p>
            
            <div style={{ display: 'grid', gap: '1.5rem', maxWidth: '600px' }}>
              {shiftConfigs.map((sc, i) => (
                <div key={sc.shift_name} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', alignItems: 'flex-end', background: '#f8fafc', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div>
                    <strong style={{ display: 'block', marginBottom: '0.5rem', fontSize: '1.1rem' }}>{sc.shift_name}</strong>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem', color: '#64748b' }}>Hora Inicio</label>
                    <input type="time" value={sc.start_time} onChange={(e) => {
                      const newConfigs = [...shiftConfigs];
                      newConfigs[i].start_time = e.target.value;
                      setShiftConfigs(newConfigs);
                    }} style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem', color: '#64748b' }}>Hora Fin</label>
                    <input type="time" value={sc.end_time} onChange={(e) => {
                      const newConfigs = [...shiftConfigs];
                      newConfigs[i].end_time = e.target.value;
                      setShiftConfigs(newConfigs);
                    }} style={{ width: '100%', padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
                  </div>
                </div>
              ))}
              
              <button 
                className="btn btn-primary" 
                style={{ marginTop: '1rem', padding: '0.75rem', fontSize: '1.1rem' }}
                onClick={async () => {
                  try {
                    setLoading(true);
                    await fetch('/api/shifts', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ plant: user.plant, shifts: shiftConfigs })
                    });
                    alert('Horarios guardados correctamente');
                  } catch(e) {
                    alert('Error al guardar');
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                Guardar Horarios
              </button>
            </div>
          </div>
        )}

        {/* TAB: AUTÓNOMOS */}
        {activeTab === 'autonomos' && (
          <AutonomosTab plant={user?.plant} machines={plantMachines} />
        )}

        {/* TAB: PREVENTIVOS */}
        {activeTab === 'preventivos' && (
          <PreventivosTab plant={user?.plant} machines={plantMachines} />
        )}

        {/* TAB: TAREAS PROGRAMADAS */}
        {activeTab === 'tareas_programadas' && (
          <TareasProgramadasTab plant={user?.plant} machines={plantMachines} />
        )}

        {/* TAB: RPCMC002 */}
        {activeTab === 'rpcmc002' && (
          <Rpcmc002Tab plant={user?.plant} />
        )}

        {/* TAB: HORÓMETROS */}
        {activeTab === 'horometros' && (
          <HorometrosTab user={user} plantMachines={plantMachines} />
        )}

      </main>

      {/* MODAL DE EDICIÓN */}
      {editingTask && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem',
          backdropFilter: 'blur(3px)',
          overflowY: 'auto'
        }}>
          <div className="card" style={{
            width: '100%',
            maxWidth: '580px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            margin: 'auto',
            padding: 0,
            borderRadius: '12px',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            background: '#fff',
            overflow: 'hidden'
          }}>
            {/* Header Fijo */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid #e2e8f0',
              background: '#f8fafc'
            }}>
              <div>
                <h3 style={{ margin: 0, color: 'var(--primary)', fontSize: '1.15rem' }}>
                  ✏️ Editar Tarea de {editingTask.operator_name || 'Operario'}
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {editingTask.task_date_fmt || editingTask.task_date} • {editingTask.shift}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#94a3b8', lineHeight: 1 }}
              >
                &times;
              </button>
            </div>

            {/* Cuerpo con Scroll */}
            <div style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}>
              {/* Selector de Tipo de Registro y Campos Dinámicos */}
              {(() => {
                const normType = editingTask.task_type || 'Mantenimiento de máquina (OT)';
                const isMaquina = normType.toLowerCase().includes('maquina') || normType.toLowerCase().includes('máquina');
                const isEdilicio = normType.toLowerCase().includes('edilicio');
                const isAusentismo = normType.toLowerCase().includes('ausentismo');

                return (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                          📅 Fecha de la Tarea
                        </label>
                        <input
                          type="date"
                          value={editingTask.task_date_raw || (editingTask.task_date ? String(editingTask.task_date).slice(0, 10) : '')}
                          onChange={e => setEditingTask({ ...editingTask, task_date_raw: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '0.55rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.9rem',
                            fontWeight: 600
                          }}
                        />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                          Tipo de Registro
                        </label>
                      <select
                        className="form-control"
                        value={isMaquina ? 'Mantenimiento de máquina (OT)' : isEdilicio ? 'Mantenimiento edilicio / varios' : isAusentismo ? 'Ausentismo / no productivo' : normType}
                        onChange={e => {
                          const newType = e.target.value;
                          const newIsMach = newType.toLowerCase().includes('maquina') || newType.toLowerCase().includes('máquina');
                          setEditingTask({
                            ...editingTask,
                            task_type: newType,
                            machine_id: newIsMach ? editingTask.machine_id : '',
                            nature: newIsMach ? editingTask.nature : '',
                            category: !newIsMach ? editingTask.category : '',
                            affects_availability: newIsMach ? editingTask.affects_availability : false
                          });
                        }}
                        style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                      >
                        <option value="Mantenimiento de máquina (OT)">Mantenimiento de máquina (OT)</option>
                        <option value="Mantenimiento edilicio / varios">Mantenimiento edilicio / varios</option>
                        <option value="Ausentismo / no productivo">Ausentismo / no productivo</option>
                      </select>
                      </div>
                    </div>

                    {/* Si es Mantenimiento de máquina: Selector de Máquina y Naturaleza */}
                    {isMaquina && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                            Máquina *
                          </label>
                          <select
                            className="form-control"
                            value={editingTask.machine_id || ''}
                            onChange={e => setEditingTask({ ...editingTask, machine_id: e.target.value })}
                            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                          >
                            <option value="">-- Seleccionar máquina --</option>
                            {plantMachines.map(m => (
                              <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group" style={{ margin: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                            Naturaleza *
                          </label>
                          <select
                            className="form-control"
                            value={editingTask.nature || ''}
                            onChange={e => setEditingTask({ ...editingTask, nature: e.target.value })}
                            style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                          >
                            <option value="">-- Seleccionar naturaleza --</option>
                            {(() => {
                              const currentMachine = plantMachines.find(m => m.id === editingTask.machine_id);
                              const dbProgs = (formDataOptions.programasCatalogo || []).filter(p => {
                                if (p.tipo_mantenimiento?.toUpperCase() !== 'PREVENTIVO') return false;
                                const mName = currentMachine?.name || '';
                                const mCod = mName.split(' ')[0] || '';
                                const pCod = (p.codigo_maquina || '').trim().toUpperCase();
                                if (pCod === mCod.toUpperCase()) return true;
                                if (mName.toUpperCase() === pCod || mName.toUpperCase().startsWith(pCod + ' ') || mName.toUpperCase().startsWith(pCod + '-')) return true;
                                return false;
                              });

                              let machinePreventivos = [];
                              if (dbProgs.length > 0) {
                                machinePreventivos = dbProgs.map(p => {
                                  if (p.nombre_tarea) return `Preventivo - ${p.nombre_tarea} (${p.nro_registro})`;
                                  const fLabel = p.frecuencia.charAt(0).toUpperCase() + p.frecuencia.slice(1).toLowerCase();
                                  return `Preventivo ${fLabel} (${p.nro_registro})`;
                                });
                              } else if (currentMachine && isMachineInCatalogo(currentMachine.name)) {
                                machinePreventivos = getPreventivoOptionsForOperario(currentMachine.name);
                              }

                              const baseNatures = (formDataOptions.natureTypes && formDataOptions.natureTypes.length > 0 
                                ? formDataOptions.natureTypes 
                                : [
                                    'Falla',
                                    'Preventivo condicional',
                                    'Inspección',
                                    'Preventivo diario',
                                    'Preventivo semanal',
                                    'Preventivo mensual',
                                    'Preventivo trimestral',
                                    'Preventivo semestral',
                                    'Preventivo anual',
                                    'Mejoras',
                                    'Montaje'
                                  ]
                              );

                              if (machinePreventivos.length > 0) {
                                const nonPrev = baseNatures.filter(n => {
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
                                    <optgroup label="📋 Otras naturalezas">
                                      <option value="Preventivo condicional">Preventivo condicional</option>
                                      {nonPrev.map(nat => (
                                        <option key={nat} value={nat}>{nat}</option>
                                      ))}
                                    </optgroup>
                                    {editingTask.nature && !machinePreventivos.includes(editingTask.nature) && !nonPrev.includes(editingTask.nature) && (
                                      <option value={editingTask.nature}>{editingTask.nature} (Actual)</option>
                                    )}
                                  </>
                                );
                              }

                              return (
                                <>
                                  {baseNatures.map(nat => (
                                    <option key={nat} value={nat}>{nat}</option>
                                  ))}
                                  {editingTask.nature && !baseNatures.includes(editingTask.nature) && (
                                    <option value={editingTask.nature}>{editingTask.nature} (Actual)</option>
                                  )}
                                </>
                              );
                            })()}
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Sección Disponibilidad Productiva y Parada si es Máquina */}
                    {isMaquina && (
                      <div style={{
                        background: editingTask.affects_availability ? '#fff7ed' : '#f8fafc',
                        border: `1px solid ${editingTask.affects_availability ? '#fdba74' : '#e2e8f0'}`,
                        borderRadius: '8px',
                        padding: '1rem',
                        transition: 'all 0.2s'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <label style={{
                              display: 'block',
                              fontSize: '0.9rem',
                              fontWeight: 700,
                              color: editingTask.affects_availability ? '#c2410c' : '#334155',
                              margin: 0
                            }}>
                              ⚠️ ¿Afectó la Disponibilidad Productiva?
                            </label>
                            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {editingTask.affects_availability ? 'La parada computará tiempo de inactividad a la máquina en los indicadores' : 'La máquina no paró o no afectó la disponibilidad'}
                            </span>
                          </div>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={!!editingTask.affects_availability}
                              onChange={e => {
                                const checked = e.target.checked;
                                setEditingTask({
                                  ...editingTask,
                                  affects_availability: checked,
                                  start_out_date: editingTask.start_out_date || editingTask.task_date_raw || '',
                                  start_out_time: editingTask.start_out_time || editingTask.start_time || '',
                                  end_out_date: editingTask.end_out_date || editingTask.task_date_raw || '',
                                  end_out_time: editingTask.end_out_time || editingTask.end_time || '',
                                  final_state: editingTask.final_state || 'Funcional'
                                });
                              }}
                              style={{ width: '1.25rem', height: '1.25rem', cursor: 'pointer' }}
                            />
                            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: editingTask.affects_availability ? '#c2410c' : '#64748b' }}>
                              {editingTask.affects_availability ? 'SÍ AFECTÓ' : 'NO AFECTÓ'}
                            </span>
                          </label>
                        </div>

                        {editingTask.affects_availability && (
                          <div style={{ marginTop: '1rem', borderTop: '1px solid #fed7aa', paddingTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                            {/* Inicio de Parada */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#9a3412', marginBottom: '0.25rem' }}>
                                  Fecha Inicio Parada
                                </label>
                                <input
                                  type="date"
                                  className="form-control"
                                  value={editingTask.start_out_date || ''}
                                  onChange={e => setEditingTask({ ...editingTask, start_out_date: e.target.value })}
                                  style={{ fontSize: '0.85rem', padding: '0.45rem' }}
                                />
                              </div>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#9a3412', marginBottom: '0.25rem' }}>
                                  Hora Inicio Parada
                                </label>
                                <input
                                  type="time"
                                  className="form-control"
                                  value={editingTask.start_out_time || ''}
                                  onChange={e => setEditingTask({ ...editingTask, start_out_time: e.target.value })}
                                  style={{ fontSize: '0.85rem', padding: '0.45rem' }}
                                />
                              </div>
                            </div>

                            {/* Estado Final — controla si fin de parada está disponible */}
                            <div className="form-group" style={{ margin: 0 }}>
                              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#9a3412', marginBottom: '0.25rem' }}>
                                Estado Final de la Máquina
                              </label>
                              <select
                                className="form-control"
                                value={editingTask.final_state || 'Funcional'}
                                onChange={e => {
                                  const newState = e.target.value;
                                  setEditingTask({
                                    ...editingTask,
                                    final_state: newState,
                                    // Si pasa a No Funcional, borrar fecha/hora de fin (no tiene sentido aún)
                                    end_out_date: newState === 'No Funcional' ? '' : editingTask.end_out_date,
                                    end_out_time: newState === 'No Funcional' ? '' : editingTask.end_out_time,
                                  });
                                }}
                                style={{ fontSize: '0.85rem', padding: '0.45rem' }}
                              >
                                <option value="Funcional">Funcional (Máquina Operativa)</option>
                                <option value="No Funcional">No Funcional (Sigue Parada)</option>
                              </select>
                            </div>

                            {/* Fin de Parada — deshabilitado si No Funcional */}
                            <div style={{
                              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem',
                              opacity: editingTask.final_state === 'No Funcional' ? 0.45 : 1,
                              transition: 'opacity 0.2s',
                              pointerEvents: editingTask.final_state === 'No Funcional' ? 'none' : 'auto'
                            }}>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#9a3412', marginBottom: '0.25rem' }}>
                                  Fecha Fin Parada
                                </label>
                                <input
                                  type="date"
                                  className="form-control"
                                  value={editingTask.end_out_date || ''}
                                  disabled={editingTask.final_state === 'No Funcional'}
                                  onChange={e => setEditingTask({ ...editingTask, end_out_date: e.target.value })}
                                  style={{ fontSize: '0.85rem', padding: '0.45rem', backgroundColor: editingTask.final_state === 'No Funcional' ? '#f1f5f9' : 'white' }}
                                />
                              </div>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#9a3412', marginBottom: '0.25rem' }}>
                                  Hora Fin Parada
                                </label>
                                <input
                                  type="time"
                                  className="form-control"
                                  value={editingTask.end_out_time || ''}
                                  disabled={editingTask.final_state === 'No Funcional'}
                                  onChange={e => setEditingTask({ ...editingTask, end_out_time: e.target.value })}
                                  style={{ fontSize: '0.85rem', padding: '0.45rem', backgroundColor: editingTask.final_state === 'No Funcional' ? '#f1f5f9' : 'white' }}
                                />
                              </div>
                            </div>

                            {/* Aviso cuando la máquina sigue parada */}
                            {editingTask.final_state === 'No Funcional' && (
                              <div style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                background: '#fef2f2', border: '1px solid #fecaca',
                                borderRadius: '6px', padding: '0.55rem 0.75rem',
                                fontSize: '0.78rem', color: '#991b1b', fontWeight: 500
                              }}>
                                <span>🔴</span>
                                <span>La máquina sigue parada. El fin de parada se registrará automáticamente cuando se cargue la tarea de reparación o cuando se cambie el estado a <strong>Funcional</strong>.</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Si es Mantenimiento edilicio / varios: Selector de Categoría Edilicia */}
                    {isEdilicio && (
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                          Categoría Edilicia *
                        </label>
                        <select
                          className="form-control"
                          value={editingTask.category || ''}
                          onChange={e => setEditingTask({ ...editingTask, category: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        >
                          <option value="">-- Seleccionar categoría --</option>
                          {(formDataOptions.buildingCategories && formDataOptions.buildingCategories.length > 0
                            ? formDataOptions.buildingCategories
                            : [
                                'Orden y limpieza',
                                'Reunión, capacitación o asamblea',
                                'Planta general',
                                'Taller o pañol',
                                'Asistencia a logística',
                                'Asistencia a producción',
                                'Asistencia a comercio',
                                'Tareas administrativas',
                                'Colaboración con operaciones',
                                'Supervisión a terceros y/o asistencia',
                                'Contacto con proveedores',
                                'Reparaciones a transporte SGV',
                                'Reparaciones a transporte terciarizado',
                                'Retiro a comprar insumos/repuestos'
                              ]
                          ).map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Si es Ausentismo / no productivo: Motivo */}
                    {isAusentismo && (
                      <div className="form-group" style={{ margin: 0 }}>
                        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                          Motivo de Ausentismo *
                        </label>
                        <select
                          className="form-control"
                          value={editingTask.category || ''}
                          onChange={e => setEditingTask({ ...editingTask, category: e.target.value })}
                          style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                        >
                          <option value="">-- Seleccionar motivo --</option>
                          {(formDataOptions.absenceReasons && formDataOptions.absenceReasons.length > 0
                            ? formDataOptions.absenceReasons
                            : [
                                'Carpeta médica',
                                'Vacaciones',
                                'Salidas personales o retiros',
                                'Feriados'
                              ]
                          ).map(reason => (
                            <option key={reason} value={reason}>{reason}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Selector y Edición de Operarios Acompañantes */}
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '0.85rem 1rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: (editingTask.companions || []).length > 0 ? '0.75rem' : 0 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', margin: 0 }}>
                      👥 Operarios Acompañantes
                    </label>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Operario principal: <strong>{editingTask.operator_name || 'Operario'}</strong>
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 500 }}>Cantidad:</span>
                    <select
                      value={(editingTask.companions || []).length}
                      onChange={(e) => {
                        const count = parseInt(e.target.value, 10);
                        const cur = editingTask.companions || [];
                        const next = Array(count).fill("").map((_, i) => cur[i] || "");
                        setEditingTask({ ...editingTask, companions: next });
                      }}
                      style={{
                        padding: '0.35rem 0.6rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.85rem',
                        fontWeight: 600
                      }}
                    >
                      <option value="0">0 (Solo el operario principal)</option>
                      {Array.from({ length: Math.max(1, operariosList.length - 1) }).map((_, i) => (
                        <option key={i + 1} value={i + 1}>{i + 1} acompañante{i > 0 ? 's' : ''}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {(editingTask.companions || []).length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
                    {(editingTask.companions || []).map((comp, cIdx) => (
                      <div key={cIdx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <label style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                          Acompañante {cIdx + 1}
                        </label>
                        <select
                          className="form-control"
                          value={comp || ''}
                          onChange={(e) => {
                            const updated = [...(editingTask.companions || [])];
                            updated[cIdx] = e.target.value;
                            setEditingTask({ ...editingTask, companions: updated });
                          }}
                          style={{
                            padding: '0.45rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            fontSize: '0.85rem'
                          }}
                        >
                          <option value="">-- Seleccionar acompañante --</option>
                          {operariosList
                            .filter(o => o.id !== editingTask.operator_id && (!(editingTask.companions || []).includes(o.id) || o.id === comp))
                            .map(o => (
                              <option key={o.id} value={o.id}>{o.full_name}</option>
                            ))
                          }
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>Hora Desde</label>
                  <input
                    type="time"
                    className="form-control"
                    value={editingTask.start_time || ''}
                    onChange={e => setEditingTask({ ...editingTask, start_time: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>Hora Hasta</label>
                  <input
                    type="time"
                    className="form-control"
                    value={editingTask.end_time || ''}
                    onChange={e => setEditingTask({ ...editingTask, end_time: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>Descripción</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={editingTask.description || ''}
                  onChange={e => setEditingTask({ ...editingTask, description: e.target.value })}
                ></textarea>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>Desviación Detectada</label>
                <textarea
                  className="form-control"
                  rows="2"
                  value={editingTask.deviation || ''}
                  onChange={e => setEditingTask({ ...editingTask, deviation: e.target.value })}
                ></textarea>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>Observaciones del Supervisor</label>
                <textarea
                  className="form-control"
                  rows="2"
                  placeholder="Notas internas del supervisor..."
                  value={editingTask.supervisor_obs || ''}
                  onChange={e => setEditingTask({ ...editingTask, supervisor_obs: e.target.value })}
                ></textarea>
              </div>
            </div>

            {/* Footer Fijo con Botones */}
            <div style={{
              display: 'flex',
              gap: '0.75rem',
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc'
            }}>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="btn"
                style={{ flex: 1, background: '#e2e8f0', color: '#475569', fontWeight: 600, padding: '0.6rem' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveTaskEdit}
                className="btn btn-primary"
                style={{ flex: 1, fontWeight: 600, padding: '0.6rem' }}
              >
                💾 Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Auditoría de Checklist Preventivo */}
      {checklistAuditTaskId && (
        <SupervisorChecklistAuditModal
          isOpen={!!checklistAuditTaskId}
          onClose={() => setChecklistAuditTaskId(null)}
          taskId={checklistAuditTaskId}
          plantName={user?.plant || 'GENERAL'}
        />
      )}
    </>
  );
}
