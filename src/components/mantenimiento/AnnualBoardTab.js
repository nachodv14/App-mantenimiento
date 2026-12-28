"use client";

import { useState, useEffect } from "react";

export default function AnnualBoardTab({ user }) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [boardScope, setBoardScope] = useState('PLANTA'); // 'PLANTA' o 'COMERCIO'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Modal para cargar/editar valores manuales de meses históricos (<= Sep 2026) o Gastos
  const [manualModal, setManualModal] = useState({
    isOpen: false,
    metric_code: '',
    metric_name: '',
    month: 1,
    value: ''
  });
  const [savingManual, setSavingManual] = useState(false);

  // Modal para editar los 3 límites del semáforo (Verde, Amarillo, Rojo)
  const [thresholdModal, setThresholdModal] = useState({
    isOpen: false,
    metric_code: '',
    metric_name: '',
    green_limit: '',
    yellow_limit: '',
    red_limit: ''
  });
  const [savingThreshold, setSavingThreshold] = useState(false);

  const fetchBoardData = async () => {
    if (!user?.plant) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/annual-board?plant=${user.plant}&year=${selectedYear}&scope=${boardScope}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok) {
        setData(json);
      } else {
        alert(json.error || 'Error al obtener datos del tablero anual');
      }
    } catch (err) {
      console.error('Error fetching annual board data:', err);
      alert('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoardData();
  }, [selectedYear, boardScope, user?.plant]);

  // Lista de meses
  const monthLabels = [
    { num: 1, key: `ene-${String(selectedYear).slice(-2)}` },
    { num: 2, key: `feb-${String(selectedYear).slice(-2)}` },
    { num: 3, key: `mar-${String(selectedYear).slice(-2)}` },
    { num: 4, key: `abr-${String(selectedYear).slice(-2)}` },
    { num: 5, key: `may-${String(selectedYear).slice(-2)}` },
    { num: 6, key: `jun-${String(selectedYear).slice(-2)}` },
    { num: 7, key: `jul-${String(selectedYear).slice(-2)}` },
    { num: 8, key: `ago-${String(selectedYear).slice(-2)}` },
    { num: 9, key: `sep-${String(selectedYear).slice(-2)}` },
    { num: 10, key: `oct-${String(selectedYear).slice(-2)}` },
    { num: 11, key: `nov-${String(selectedYear).slice(-2)}` },
    { num: 12, key: `dic-${String(selectedYear).slice(-2)}` }
  ];

  // Helper para verificar si un mes/año califica como histórico editable a mano (<= Septiembre 2026)
  const isHistoricalEditable = (mNum) => {
    if (selectedYear < 2026) return true;
    if (selectedYear === 2026 && mNum <= 9) return true;
    return false;
  };

  // Helper para evaluar una regla de condición (ej: ">94", "<=10", "90-94", "10")
  const testRule = (val, ruleStr, fallbackOp = 'gte') => {
    if (val === null || val === undefined || isNaN(val)) return false;
    if (!ruleStr || typeof ruleStr !== 'string') return false;
    const s = ruleStr.trim().replace('%', '').replace('$', '').trim();
    if (!s) return false;

    // Rango: ej "90-94" o "90 a 94" o "90 - 94"
    if (s.includes('-') && !s.startsWith('-')) {
      const parts = s.split('-').map(p => parseFloat(p.trim())).filter(p => !isNaN(p));
      if (parts.length === 2) {
        const min = Math.min(parts[0], parts[1]);
        const max = Math.max(parts[0], parts[1]);
        return val >= min && val <= max;
      }
    }
    if (s.toLowerCase().includes(' a ')) {
      const parts = s.toLowerCase().split(' a ').map(p => parseFloat(p.trim())).filter(p => !isNaN(p));
      if (parts.length === 2) {
        const min = Math.min(parts[0], parts[1]);
        const max = Math.max(parts[0], parts[1]);
        return val >= min && val <= max;
      }
    }

    if (s.startsWith('>=')) {
      const num = parseFloat(s.slice(2).trim());
      return !isNaN(num) && val >= num;
    }
    if (s.startsWith('<=')) {
      const num = parseFloat(s.slice(2).trim());
      return !isNaN(num) && val <= num;
    }
    if (s.startsWith('>')) {
      const num = parseFloat(s.slice(1).trim());
      return !isNaN(num) && val > num;
    }
    if (s.startsWith('<')) {
      const num = parseFloat(s.slice(1).trim());
      return !isNaN(num) && val < num;
    }
    if (s.startsWith('=')) {
      const num = parseFloat(s.slice(1).trim());
      return !isNaN(num) && val === num;
    }

    // Número simple
    const num = parseFloat(s);
    if (!isNaN(num)) {
      if (fallbackOp === 'gte') return val >= num;
      if (fallbackOp === 'lte') return val <= num;
      if (fallbackOp === 'gt') return val > num;
      if (fallbackOp === 'lt') return val < num;
      return val === num;
    }
    return false;
  };

  // Helper para determinar color de celda según semáforo con las 3 opciones de límites
  const getCellColor = (val, metricCode, defaultOperator, defaultGreen, defaultYellow, defaultRed) => {
    if (val === null || val === undefined || isNaN(val)) {
      return { bg: '#ffffff', color: '#94a3b8', text: '-' };
    }

    const custom = data?.thresholds?.[metricCode];
    const gRule = custom?.green_limit !== undefined && custom?.green_limit !== null ? String(custom.green_limit) : defaultGreen;
    const yRule = custom?.yellow_limit !== undefined && custom?.yellow_limit !== null ? String(custom.yellow_limit) : defaultYellow;
    const rRule = custom?.red_limit !== undefined && custom?.red_limit !== null ? String(custom.red_limit) : defaultRed;

    // Si tiene regla verde definida y cumple
    if (gRule && testRule(val, gRule, defaultOperator === 'LOWER_IS_BETTER' ? 'lte' : 'gte')) {
      return { bg: '#4ade80', color: '#064e3b', text: String(val) };
    }

    // Si tiene regla amarilla definida y cumple
    if (yRule && testRule(val, yRule, 'range')) {
      return { bg: '#fef08a', color: '#854d0e', text: String(val) };
    }

    // Si tiene regla roja definida y cumple
    if (rRule && testRule(val, rRule, defaultOperator === 'LOWER_IS_BETTER' ? 'gt' : 'lt')) {
      return { bg: '#f87171', color: '#7f1d1d', text: String(val) };
    }

    // Fallback: si no cumple ninguna o no estaban configuradas
    return { bg: '#ffffff', color: '#1e293b', text: String(val) };
  };

  // Helper para buscar disponibilidad de máquina por código en el mapa del mes
  const getMachVal = (monthData, code) => {
    if (!monthData?.machineAvails) return null;
    const key = Object.keys(monthData.machineAvails).find(k => k.toUpperCase().includes(code.toUpperCase()));
    return key ? monthData.machineAvails[key] : null;
  };

  // Construcción de la lista de filas/indicadores EXACTAMENTE igual a la solapa "Indicadores" de cada planta
  const buildBoardRows = () => {
    if (!data) return [];
    const rows = [];
    let idx = 1;

    const plant = user?.plant;
    const scope = boardScope;

    const addRow = (config) => {
      rows.push({
        num: idx++,
        process: config.process || 'MTO',
        eje: config.eje || 'EFICACIA',
        objective: config.objective,
        metricCode: config.metricCode,
        unit: config.unit || '%',
        isManual: config.isManual || false,
        defaultOperator: config.defaultOperator || 'HIGHER_IS_BETTER',
        defaultGreen: config.defaultGreen,
        defaultYellow: config.defaultYellow,
        defaultRed: config.defaultRed,
        getValue: (m, mNum) => {
          // Si hay un valor manual histórico cargado para esta métrica y este mes, tiene prioridad
          const manualVal = data.manualMetrics?.[config.metricCode]?.[mNum];
          if (manualVal !== undefined && manualVal !== null) {
            return manualVal;
          }
          return config.getValue(m, mNum);
        }
      });
    };

    // =========================================================================
    // SL2 - PLANTA INDUSTRIAL (Exactamente los 9 equipos clave de la solapa Indicadores + Gastos + HH + Cumplimiento)
    // =========================================================================
    if (plant === 'SL2' && scope === 'PLANTA') {
      addRow({ objective: 'DISPONIBILIDAD FL02', metricCode: 'AVAIL_FL02', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'FL02') });
      addRow({ objective: 'DISPONIBILIDAD M01', metricCode: 'AVAIL_M01', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'M01') });
      addRow({ objective: 'DISPONIBILIDAD M03', metricCode: 'AVAIL_M03', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'M03') });
      addRow({ objective: 'DISPONIBILIDAD M05', metricCode: 'AVAIL_M05', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'M05') });
      addRow({ objective: 'DISPONIBILIDAD M06', metricCode: 'AVAIL_M06', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'M06') });
      addRow({ objective: 'DISPONIBILIDAD M07', metricCode: 'AVAIL_M07', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'M07') });
      
      // 7) Disponibilidad media P05-P06
      addRow({
        objective: 'DISPONIBILIDAD MEDIA P05-P06',
        metricCode: 'AVAIL_MEDIA_P05P06',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=98',
        defaultYellow: '95-98',
        defaultRed: '<95',
        getValue: (m) => {
          const v1 = getMachVal(m, 'P05');
          const v2 = getMachVal(m, 'P06');
          if (v1 === null && v2 === null) return null;
          if (v1 !== null && v2 !== null) return Math.round((v1 + v2) / 2);
          return v1 !== null ? v1 : v2;
        }
      });

      // 8) GASTOS INSUMOS Y SERVICIOS (Fila manual en Planta Industrial)
      addRow({
        process: 'MTO',
        eje: 'EFICIENCIA',
        objective: 'GASTOS INSUMOS Y SERVICIOS',
        metricCode: 'GASTOS_INSUMOS_SERVICIOS',
        unit: '$',
        isManual: true,
        defaultOperator: 'LOWER_IS_BETTER',
        defaultGreen: '<=25000',
        defaultYellow: '25000-35000',
        defaultRed: '>35000',
        getValue: (_, mNum) => data.manualMetrics?.['GASTOS_INSUMOS_SERVICIOS']?.[mNum]
      });

      // 9) Menor disponibilidad Puentes Grúas
      addRow({
        objective: 'MENOR DISPONIBILIDAD PUENTES GRUAS',
        metricCode: 'AVAIL_MIN_PUENTES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=96',
        defaultYellow: '93-96',
        defaultRed: '<93',
        getValue: (m) => {
          const vals = Object.entries(m.machineAvails || {})
            .filter(([k, v]) => (k.toLowerCase().includes('puente') || k.toUpperCase().startsWith('R')) && v !== null)
            .map(([, v]) => v);
          return vals.length > 0 ? Math.min(...vals) : null;
        }
      });

      // 10) Disponibilidad media Autoelevadores
      addRow({
        objective: 'DISPONIBILIDAD MEDIA AUTOELEVADORES',
        metricCode: 'AVAIL_MEDIA_AUTOELEVADORES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=94',
        defaultYellow: '90-94',
        defaultRed: '<90',
        getValue: (m) => {
          const vals = Object.entries(m.machineAvails || {})
            .filter(([k, v]) => (k.toLowerCase().includes('autoelevador') || k.toUpperCase().startsWith('S')) && v !== null)
            .map(([, v]) => v);
          return vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
        }
      });

      // Horas Hombre (10 al 13 de SL2)
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS CORRECTIVOS', metricCode: 'HH_CORRECTIVO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-15', defaultRed: '>15', getValue: (m) => m.pctHHCorrectivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS PREVENTIVOS', metricCode: 'HH_PREVENTIVO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=40', defaultYellow: '25-40', defaultRed: '<25', getValue: (m) => m.pctHHPreventivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS VARIOS', metricCode: 'HH_VARIOS', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctHHVarios });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE NO LABORABLES', metricCode: 'HH_AUSENTISMO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=5', defaultYellow: '5-10', defaultRed: '>10', getValue: (m) => m.pctHHAusentismo });

      // Cumplimiento MTO
      addRow({ objective: 'CUMPLIMIENTO PLAN PREVENTIVOS (%)', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: 'CUMPLIMIENTO PLAN AUTONOMOS (%)', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% DE MANTENIMIENTOS PREVENTIVOS POSTERGADOS', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% DE MANTENIMIENTOS AUTONOMOS POSTERGADOS', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.pctAutoPostergados });
      addRow({ objective: 'CUMPLIMIENTO DE TAREAS PROGRAMADAS (%)', metricCode: 'MTO_CUMP_TP', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=85', defaultYellow: '70-84', defaultRed: '<70', getValue: (m) => m.pctTareasProgramadas });
    }

    // =========================================================================
    // SL1 - PLANTA INDUSTRIAL
    // =========================================================================
    else if (plant === 'SL1' && scope === 'PLANTA') {
      addRow({ objective: 'DISPONIBILIDAD H08', metricCode: 'AVAIL_H08', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'H08') });
      addRow({ objective: 'DISPONIBILIDAD H09', metricCode: 'AVAIL_H09', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'H09') });
      addRow({ objective: 'DISPONIBILIDAD MEP02', metricCode: 'AVAIL_MEP02', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'MEP02') });
      addRow({ objective: 'DISPONIBILIDAD TR04', metricCode: 'AVAIL_TR04', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=96', defaultYellow: '93-96', defaultRed: '<93', getValue: (m) => getMachVal(m, 'TR04') });
      addRow({
        objective: 'DISPONIBILIDAD MEDIA P08-P09',
        metricCode: 'AVAIL_MEDIA_P08P09',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=98',
        defaultYellow: '95-98',
        defaultRed: '<95',
        getValue: (m) => {
          const v1 = getMachVal(m, 'P08');
          const v2 = getMachVal(m, 'P09');
          if (v1 === null && v2 === null) return null;
          if (v1 !== null && v2 !== null) return Math.round((v1 + v2) / 2);
          return v1 !== null ? v1 : v2;
        }
      });

      // GASTOS INSUMOS Y SERVICIOS (Fila manual en Planta Industrial)
      addRow({
        process: 'MTO',
        eje: 'EFICIENCIA',
        objective: 'GASTOS INSUMOS Y SERVICIOS',
        metricCode: 'GASTOS_INSUMOS_SERVICIOS',
        unit: '$',
        isManual: true,
        defaultOperator: 'LOWER_IS_BETTER',
        defaultGreen: '<=25000',
        defaultYellow: '25000-35000',
        defaultRed: '>35000',
        getValue: (_, mNum) => data.manualMetrics?.['GASTOS_INSUMOS_SERVICIOS']?.[mNum]
      });

      // Menor disponibilidad de Puentes Grúas
      addRow({
        objective: 'MENOR DISPONIBILIDAD DE PUENTES GRUAS',
        metricCode: 'AVAIL_MIN_PUENTES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=96',
        defaultYellow: '93-96',
        defaultRed: '<93',
        getValue: (m) => {
          const vals = Object.entries(m.machineAvails || {})
            .filter(([k, v]) => (k.toLowerCase().includes('puente') || k.toUpperCase().startsWith('R')) && v !== null)
            .map(([, v]) => v);
          return vals.length > 0 ? Math.min(...vals) : null;
        }
      });

      // Menor disponibilidad Tejedoras
      addRow({
        objective: 'MENOR DISPONIBILIDAD TEJEDORAS',
        metricCode: 'AVAIL_MIN_TEJEDORAS',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=94',
        defaultYellow: '90-94',
        defaultRed: '<90',
        getValue: (m) => {
          const vals = Object.entries(m.machineAvails || {})
            .filter(([k, v]) => k.toLowerCase().includes('tejedora') && v !== null)
            .map(([, v]) => v);
          return vals.length > 0 ? Math.min(...vals) : null;
        }
      });

      // Disponibilidad Media Autoelevadores
      addRow({
        objective: 'DISPONIBILIDAD MEDIA AUTOELEVADORES',
        metricCode: 'AVAIL_MEDIA_AUTOELEVADORES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=94',
        defaultYellow: '90-94',
        defaultRed: '<90',
        getValue: (m) => {
          const v1 = getMachVal(m, 'S16');
          const v2 = getMachVal(m, 'SA02');
          if (v1 === null && v2 === null) return null;
          if (v1 !== null && v2 !== null) return Math.round((v1 + v2) / 2);
          return v1 !== null ? v1 : v2;
        }
      });

      // Horas Hombre
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS CORRECTIVOS', metricCode: 'HH_CORRECTIVO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-15', defaultRed: '>15', getValue: (m) => m.pctHHCorrectivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS PREVENTIVOS', metricCode: 'HH_PREVENTIVO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=40', defaultYellow: '25-40', defaultRed: '<25', getValue: (m) => m.pctHHPreventivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS VARIOS', metricCode: 'HH_VARIOS', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctHHVarios });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE NO LABORABLES', metricCode: 'HH_AUSENTISMO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=5', defaultYellow: '5-10', defaultRed: '>10', getValue: (m) => m.pctHHAusentismo });

      // Cumplimiento MTO
      addRow({ objective: 'CUMPLIMIENTO PLAN PREVENTIVOS (%)', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: 'CUMPLIMIENTO PLAN AUTONOMOS (%)', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% DE MANTENIMIENTOS PREVENTIVOS POSTERGADOS', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% DE MANTENIMIENTOS AUTONOMOS POSTERGADOS', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.pctAutoPostergados });
      addRow({ objective: 'CUMPLIMIENTO DE TAREAS PROGRAMADAS (%)', metricCode: 'MTO_CUMP_TP', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=85', defaultYellow: '70-84', defaultRed: '<70', getValue: (m) => m.pctTareasProgramadas });
    }

    // =========================================================================
    // SL1 / SL2 - UNIDAD COMERCIAL SAN LUIS (SIN INDICADOR DE GASTOS)
    // =========================================================================
    else if ((plant === 'SL1' || plant === 'SL2') && scope === 'COMERCIO') {
      if (plant === 'SL1') {
        addRow({ objective: 'DISPONIBILIDAD R39 (Puente grúa FORVIS 5TN)', metricCode: 'AVAIL_R39', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'R39') });
        addRow({ objective: 'DISPONIBILIDAD R40 (Puente grúa MSV 7TN)', metricCode: 'AVAIL_R40', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'R40') });
        addRow({ objective: 'DISPONIBILIDAD R43 (Puente grúa Jaso 5TN)', metricCode: 'AVAIL_R43', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'R43') });
        addRow({ objective: 'DISPONIBILIDAD R44 (Puente grúa Jaso 3,2TN)', metricCode: 'AVAIL_R44', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'R44') });
        addRow({ objective: 'DISPONIBILIDAD S09 (Autoelevador Toyota 3,5TN)', metricCode: 'AVAIL_S09', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'S09') });
        addRow({ objective: 'DISPONIBILIDAD S14 (Autoelevador Xinchai 3TN)', metricCode: 'AVAIL_S14', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'S14') });
      } else {
        // En SL2 la solapa Indicadores muestra: P12, Q03, Q07, G09
        addRow({ objective: 'DISPONIBILIDAD P12 (Compresor FMT)', metricCode: 'AVAIL_P12', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'P12') });
        addRow({ objective: 'DISPONIBILIDAD Q03 (Guillotina chapas sinusoidal)', metricCode: 'AVAIL_Q03', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'Q03') });
        addRow({ objective: 'DISPONIBILIDAD Q07 (Guillotina chapas trapezoidal)', metricCode: 'AVAIL_Q07', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'Q07') });
        addRow({ objective: 'DISPONIBILIDAD G09 (Dobladora de hierro)', metricCode: 'AVAIL_G09', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '85-95', defaultRed: '<85', getValue: (m) => getMachVal(m, 'G09') });
      }

      // Cumplimiento MTO Comercio (sin gastos)
      addRow({ objective: 'CUMPLIMIENTO PLAN PREVENTIVOS (%) - COMERCIO', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: 'CUMPLIMIENTO PLAN AUTONOMOS (%) - COMERCIO', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% PREVENTIVOS REPROGRAMADOS - COMERCIO', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% AUTONOMOS POSTERGADOS - COMERCIO', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.pctAutoPostergados });
    }

    // =========================================================================
    // RAM - PLANTA RAMALLO (Los mismos de su solapa Indicadores)
    // =========================================================================
    else if (plant === 'RAM') {
      addRow({ objective: 'DISPONIBILIDAD H06', metricCode: 'AVAIL_H06', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=96', defaultYellow: '93-96', defaultRed: '<93', getValue: (m) => getMachVal(m, 'H06') });
      addRow({
        objective: 'DISPONIBILIDAD MEDIA REC01-REC02',
        metricCode: 'AVAIL_MEDIA_REC01REC02',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=96',
        defaultYellow: '93-96',
        defaultRed: '<93',
        getValue: (m) => {
          const v1 = getMachVal(m, 'REC01');
          const v2 = getMachVal(m, 'REC02');
          if (v1 === null && v2 === null) return null;
          if (v1 !== null && v2 !== null) return Math.round((v1 + v2) / 2);
          return v1 !== null ? v1 : v2;
        }
      });
      addRow({ objective: 'DISPONIBILIDAD MEP01', metricCode: 'AVAIL_MEP01', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=94', defaultYellow: '90-94', defaultRed: '<90', getValue: (m) => getMachVal(m, 'MEP01') });
      addRow({ objective: 'DISPONIBILIDAD P04', metricCode: 'AVAIL_P04', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=98', defaultYellow: '95-98', defaultRed: '<95', getValue: (m) => getMachVal(m, 'P04') });
      addRow({ objective: 'DISPONIBILIDAD TR02', metricCode: 'AVAIL_TR02', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=96', defaultYellow: '93-96', defaultRed: '<93', getValue: (m) => getMachVal(m, 'TR02') });
      addRow({ objective: 'DISPONIBILIDAD TR03', metricCode: 'AVAIL_TR03', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=96', defaultYellow: '93-96', defaultRed: '<93', getValue: (m) => getMachVal(m, 'TR03') });
      addRow({ objective: 'DISPONIBILIDAD DRUIDS01', metricCode: 'AVAIL_DRUIDS01', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=93', defaultYellow: '90-93', defaultRed: '<90', getValue: (m) => getMachVal(m, 'DRUIDS') });

      // Gastos Insumos
      addRow({
        process: 'MTO',
        eje: 'EFICIENCIA',
        objective: 'GASTOS INSUMOS Y SERVICIOS',
        metricCode: 'GASTOS_INSUMOS_SERVICIOS',
        unit: '$',
        isManual: true,
        defaultOperator: 'LOWER_IS_BETTER',
        defaultGreen: '<=30000',
        defaultYellow: '30000-40000',
        defaultRed: '>40000',
        getValue: (_, mNum) => data.manualMetrics?.['GASTOS_INSUMOS_SERVICIOS']?.[mNum]
      });

      // Menor disponibilidad Puentes Grúas
      addRow({
        objective: 'MENOR DISPONIBILIDAD PUENTES GRUAS',
        metricCode: 'AVAIL_MIN_PUENTES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=96',
        defaultYellow: '93-96',
        defaultRed: '<93',
        getValue: (m) => {
          const vals = Object.entries(m.machineAvails || {})
            .filter(([k, v]) => (k.toLowerCase().includes('puente') || k.toUpperCase().startsWith('R')) && v !== null)
            .map(([, v]) => v);
          return vals.length > 0 ? Math.min(...vals) : null;
        }
      });

      // Disponibilidad Media Autoelevadores RAM
      addRow({
        objective: 'DISPONIBILIDAD MEDIA AUTOELEVADORES',
        metricCode: 'AVAIL_MEDIA_AUTOELEVADORES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=94',
        defaultYellow: '90-94',
        defaultRed: '<90',
        getValue: (m) => {
          const vS05 = getMachVal(m, 'S05');
          const vS06 = getMachVal(m, 'S06');
          const vS07 = getMachVal(m, 'S07');
          const valid = [vS05, vS06, vS07].filter(v => v !== null && v !== undefined);
          return valid.length > 0 ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null;
        }
      });

      // Horas Hombre
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS CORRECTIVOS', metricCode: 'HH_CORRECTIVO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-15', defaultRed: '>15', getValue: (m) => m.pctHHCorrectivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS PREVENTIVOS', metricCode: 'HH_PREVENTIVO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=40', defaultYellow: '25-40', defaultRed: '<25', getValue: (m) => m.pctHHPreventivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS VARIOS', metricCode: 'HH_VARIOS', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctHHVarios });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE NO LABORABLES', metricCode: 'HH_AUSENTISMO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=5', defaultYellow: '5-10', defaultRed: '>10', getValue: (m) => m.pctHHAusentismo });

      // Cumplimiento MTO
      addRow({ objective: 'CUMPLIMIENTO PLAN PREVENTIVOS (%)', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: 'CUMPLIMIENTO PLAN AUTONOMOS (%)', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% DE MANTENIMIENTOS PREVENTIVOS POSTERGADOS', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% DE MANTENIMIENTOS AUTONOMOS POSTERGADOS', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.pctAutoPostergados });
      addRow({ objective: 'CUMPLIMIENTO DE TAREAS PROGRAMADAS (%)', metricCode: 'MTO_CUMP_TP', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=85', defaultYellow: '70-84', defaultRed: '<70', getValue: (m) => m.pctTareasProgramadas });
    }

    // =========================================================================
    // PY - PLANTA PARAGUAY
    // =========================================================================
    else if (plant === 'PY') {
      addRow({ objective: 'DISPONIBILIDAD P13', metricCode: 'AVAIL_P13', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'P13') });
      addRow({
        objective: 'MENOR DISPONIBILIDAD LINEA CLAVOS (CLA01, PU01, EM01)',
        metricCode: 'AVAIL_MIN_CLAVOS',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '',
        defaultYellow: '',
        defaultRed: '',
        getValue: (m) => {
          const vals = [getMachVal(m, 'CLA01'), getMachVal(m, 'PU01'), getMachVal(m, 'EM01')].filter(v => v !== null && v !== undefined);
          return vals.length > 0 ? Math.min(...vals) : null;
        }
      });
      addRow({ objective: 'DISPONIBILIDAD TREFILADORA TR01', metricCode: 'AVAIL_TR01', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'TR01') });
      addRow({ objective: 'DISPONIBILIDAD TREFILADORA TR05', metricCode: 'AVAIL_TR05', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'TR05') });
      addRow({ objective: 'DISPONIBILIDAD LINEA DE GALVANIZADO DRUIDS02', metricCode: 'AVAIL_DRUIDS02', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'DRUIDS02') });
      addRow({ objective: 'DISPONIBILIDAD DRUPAK01', metricCode: 'AVAIL_DRUPAK01', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'DRUPAK01') });
      addRow({
        objective: 'DISPONIBILIDAD MEDIA DE PUENTES GRUAS (R24)',
        metricCode: 'AVAIL_MEDIA_PUENTES_PY',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '',
        defaultYellow: '',
        defaultRed: '',
        getValue: (m) => getMachVal(m, 'R24')
      });
      addRow({ objective: 'DISPONIBILIDAD S13', metricCode: 'AVAIL_S13', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'S13') });
      addRow({ objective: 'DISPONIBILIDAD H05', metricCode: 'AVAIL_H05', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => getMachVal(m, 'H05') });

      // Horas Hombre
      addRow({ objective: '% H-H TRABAJOS CORRECTIVOS', metricCode: 'HH_CORRECTIVO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctHHCorrectivo });
      addRow({ objective: '% H-H TRABAJOS PREVENTIVOS', metricCode: 'HH_PREVENTIVO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctHHPreventivo });
      addRow({ objective: '% H-H TRABAJOS EDILICIOS', metricCode: 'HH_EDILICIO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctHHEdilicio });
      addRow({ objective: '% H-H NO LABORABLES', metricCode: 'HH_AUSENTISMO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctHHAusentismo });
      addRow({ objective: '% H-H PRODUCCION', metricCode: 'HH_PRODUCCION', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctHHProduccion });

      // Cumplimiento MTO
      addRow({ objective: '% DE CUMPLIMIENTO DEL PLAN PREVENTIVO', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: '% DE CUMPLIMIENTO DEL PLAN AUTONOMO', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% DE MANTENIMIENTOS PREVENTIVOS POSTERGADOS', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% DE MANTENIMIENTOS AUTONOMOS POSTERGADOS', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctAutoPostergados });
      addRow({ objective: 'CUMPLIMIENTO DE LAS TAREAS PROGRAMADAS (%)', metricCode: 'MTO_CUMP_TP', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '', defaultYellow: '', defaultRed: '', getValue: (m) => m.pctTareasProgramadas });
    }

    // =========================================================================
    // PIL - PLANTA PILAR (Los 3 equipos clave de su solapa Indicadores)
    // =========================================================================
    else if (plant === 'PIL') {
      addRow({ objective: 'DISPONIBILIDAD P10 (Compresor P10)', metricCode: 'AVAIL_P10', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=97', defaultYellow: '95-97', defaultRed: '<95', getValue: (m) => getMachVal(m, 'P10') });
      addRow({
        objective: 'MENOR DISPONIBILIDAD PUENTES GRUAS',
        metricCode: 'AVAIL_MIN_PUENTES',
        defaultOperator: 'HIGHER_IS_BETTER',
        defaultGreen: '>=97',
        defaultYellow: '95-97',
        defaultRed: '<95',
        getValue: (m) => {
          const vals = Object.entries(m.machineAvails || {})
            .filter(([k, v]) => (k.toLowerCase().includes('puente') || k.toUpperCase().startsWith('R')) && v !== null)
            .map(([, v]) => v);
          return vals.length > 0 ? Math.min(...vals) : null;
        }
      });
      addRow({ objective: 'DISPONIBILIDAD S11 (Autoelevador S11)', metricCode: 'AVAIL_S11', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=95', defaultYellow: '90-95', defaultRed: '<90', getValue: (m) => getMachVal(m, 'S11') });

      // Gastos Insumos
      addRow({
        process: 'MTO',
        eje: 'EFICIENCIA',
        objective: 'GASTOS INSUMOS Y SERVICIOS',
        metricCode: 'GASTOS_INSUMOS_SERVICIOS',
        unit: '$',
        isManual: true,
        defaultOperator: 'LOWER_IS_BETTER',
        defaultGreen: '<=20000',
        defaultYellow: '20000-30000',
        defaultRed: '>30000',
        getValue: (_, mNum) => data.manualMetrics?.['GASTOS_INSUMOS_SERVICIOS']?.[mNum]
      });

      // Horas Hombre
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS CORRECTIVOS', metricCode: 'HH_CORRECTIVO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-15', defaultRed: '>15', getValue: (m) => m.pctHHCorrectivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS PREVENTIVOS', metricCode: 'HH_PREVENTIVO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=40', defaultYellow: '25-40', defaultRed: '<25', getValue: (m) => m.pctHHPreventivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS VARIOS', metricCode: 'HH_VARIOS', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctHHVarios });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE NO LABORABLES', metricCode: 'HH_AUSENTISMO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=5', defaultYellow: '5-10', defaultRed: '>10', getValue: (m) => m.pctHHAusentismo });

      // Cumplimiento MTO
      addRow({ objective: 'CUMPLIMIENTO PLAN PREVENTIVOS (%)', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: 'CUMPLIMIENTO PLAN AUTONOMOS (%)', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% DE MANTENIMIENTOS PREVENTIVOS POSTERGADOS', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% DE MANTENIMIENTOS AUTONOMOS POSTERGADOS', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.pctAutoPostergados });
      addRow({ objective: 'CUMPLIMIENTO DE TAREAS PROGRAMADAS (%)', metricCode: 'MTO_CUMP_TP', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=85', defaultYellow: '70-84', defaultRed: '<70', getValue: (m) => m.pctTareasProgramadas });
    }

    // =========================================================================
    // CBA - PLANTA CORDOBA (Los 48 equipos de su solapa Indicadores + Sectores)
    // =========================================================================
    else if (plant === 'CBA') {
      const cbaCodes = [
        { code: 'H01', desc: 'Schnell Formula' },
        { code: 'H02', desc: 'Schnell Coil' },
        { code: 'H03', desc: 'Schnell Pilotera CM PRO 1600' },
        { code: 'H04', desc: 'Schnell Acu6' },
        { code: 'H07', desc: 'Reta 12' },
        { code: 'P03', desc: 'Compresor Schulz Tornillo' },
        { code: 'T01', desc: 'Máquina T01' },
        { code: 'S02', desc: 'Autoelevador S02' },
        { code: 'S03', desc: 'Autoelevador S03' },
        { code: 'S04', desc: 'Autoelevador S04' },
        { code: 'PL01', desc: 'Planchadora Marafon' },
        { code: 'SR01', desc: 'Fraccionadora alambre' },
        { code: 'SR07', desc: 'Fraccionadora alambre' },
        { code: 'SR11', desc: 'Fraccionadora alambre' },
        { code: 'SR13', desc: 'Fraccionadora alambre grande' },
        { code: 'SR02', desc: 'Máquina de púas' },
        { code: 'SR03', desc: 'Máquina de púas' },
        { code: 'U01', desc: 'Separadora hierros' },
        { code: 'G07', desc: 'Dobladora de hierros' },
        { code: 'Q01', desc: 'Guillotina chapa acanalada' },
        { code: 'Q02', desc: 'Guillotina chapa trapezoidal' },
        { code: 'R03', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R04', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R05', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R06', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R20', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R21', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R22', desc: 'Puente Grúa PRODUCCION' },
        { code: 'R07', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R08', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R09', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R10', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R11', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R12', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R13', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R14', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R15', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R16', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R17', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R18', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R19', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R23', desc: 'Puente Grúa DEPOSITO' },
        { code: 'R24', desc: 'Puente Grúa DEPOSITO' },
        { code: 'UR07', desc: 'Punzonadora neumatica aluminio' },
        { code: 'UR13', desc: 'Soldadora doble cabezal ozgenc' },
        { code: 'UR15', desc: 'Soldadora pvc 4 cabazales' },
        { code: 'UR16', desc: 'Limpiadora ozgenc' },
        { code: 'X100', desc: 'Balanza de camiones' }
      ];

      cbaCodes.forEach(item => {
        const isHighTarget = item.code === 'P03' || item.code === 'T01';
        addRow({
          objective: `DISPONIBILIDAD ${item.code} (${item.desc})`,
          metricCode: `AVAIL_${item.code}`,
          defaultOperator: 'HIGHER_IS_BETTER',
          defaultGreen: isHighTarget ? '>=98' : '>=98',
          defaultYellow: isHighTarget ? '96-98' : '93-98',
          defaultRed: isHighTarget ? '<96' : '<93',
          getValue: (m) => getMachVal(m, item.code)
        });
      });

      // Gastos Insumos
      addRow({
        process: 'MTO',
        eje: 'EFICIENCIA',
        objective: 'GASTOS INSUMOS Y SERVICIOS',
        metricCode: 'GASTOS_INSUMOS_SERVICIOS',
        unit: '$',
        isManual: true,
        defaultOperator: 'LOWER_IS_BETTER',
        defaultGreen: '<=30000',
        defaultYellow: '30000-40000',
        defaultRed: '>40000',
        getValue: (_, mNum) => data.manualMetrics?.['GASTOS_INSUMOS_SERVICIOS']?.[mNum]
      });

      // Horas Hombre (49 al 52 de CBA)
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS CORRECTIVOS', metricCode: 'HH_CORRECTIVO', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=5', defaultYellow: '5-15', defaultRed: '>15', getValue: (m) => m.pctHHCorrectivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS PREVENTIVOS', metricCode: 'HH_PREVENTIVO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=50', defaultYellow: '30-50', defaultRed: '<30', getValue: (m) => m.pctHHPreventivo });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE TRABAJOS VARIOS', metricCode: 'HH_VARIOS', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctHHVarios });
      addRow({ objective: 'PORCENTAJE HORAS HOMBRE NO LABORABLES', metricCode: 'HH_AUSENTISMO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '<=5', defaultYellow: '5-10', defaultRed: '>10', getValue: (m) => m.pctHHAusentismo });

      // Cumplimiento General CBA
      addRow({ objective: 'CUMPLIMIENTO PLAN PREVENTIVOS (%) - GENERAL', metricCode: 'MTO_CUMP_PREV', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.pctCumplimientoPrev });
      addRow({ objective: 'CUMPLIMIENTO PLAN AUTONOMOS (%) - GENERAL', metricCode: 'MTO_CUMP_AUTO', defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.pctCumplimientoAuto });
      addRow({ objective: '% PREVENTIVOS REPROGRAMADOS - GENERAL', metricCode: 'MTO_PREV_REPROG', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.pctPrevReprogramados });
      addRow({ objective: '% AUTONOMOS POSTERGADOS - GENERAL', metricCode: 'MTO_AUTO_POST', defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.pctAutoPostergados });

      // Cumplimiento por Sector CBA
      const sectors = [
        { key: 'deposito', name: 'DEPÓSITO' },
        { key: 'urbantek', name: 'URBANTEK' },
        { key: 'servet', name: 'SERVET' },
        { key: 'produccion', name: 'PRODUCCIÓN' }
      ];

      sectors.forEach(sec => {
        addRow({ objective: `CUMPLIMIENTO PREVENTIVOS (%) - ${sec.name}`, metricCode: `CUMP_PREV_${sec.key}`, defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=100', defaultYellow: '90-99', defaultRed: '<90', getValue: (m) => m.sectorMto?.[sec.key]?.pctPrev });
        addRow({ objective: `CUMPLIMIENTO AUTÓNOMOS (%) - ${sec.name}`, metricCode: `CUMP_AUTO_${sec.key}`, defaultOperator: 'HIGHER_IS_BETTER', defaultGreen: '>=90', defaultYellow: '80-89', defaultRed: '<80', getValue: (m) => m.sectorMto?.[sec.key]?.pctAuto });
        addRow({ objective: `% REPROGRAMADOS PREVENTIVOS - ${sec.name}`, metricCode: `REPROG_PREV_${sec.key}`, defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=25', defaultYellow: '25-35', defaultRed: '>35', getValue: (m) => m.sectorMto?.[sec.key]?.pctRep });
        addRow({ objective: `% POSTERGADOS AUTÓNOMOS - ${sec.name}`, metricCode: `POST_AUTO_${sec.key}`, defaultOperator: 'LOWER_IS_BETTER', defaultGreen: '<=10', defaultYellow: '10-20', defaultRed: '>20', getValue: (m) => m.sectorMto?.[sec.key]?.pctPost });
      });
    }

    return rows;
  };

  const rows = buildBoardRows();

  // Guardar valor manual
  const handleSaveManual = async (e) => {
    e.preventDefault();
    setSavingManual(true);
    try {
      const res = await fetch('/api/annual-board/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_manual_metric',
          plant: user?.plant,
          scope: boardScope,
          metric_code: manualModal.metric_code,
          year: selectedYear,
          month: manualModal.month,
          numeric_value: manualModal.value
        })
      });
      const json = await res.json();
      if (res.ok) {
        setManualModal({ ...manualModal, isOpen: false });
        fetchBoardData();
      } else {
        alert(json.error || 'Error al guardar');
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión');
    } finally {
      setSavingManual(false);
    }
  };

  // Guardar los 3 umbrales (Verde, Amarillo, Rojo)
  const handleSaveThreshold = async (e) => {
    e.preventDefault();
    setSavingThreshold(true);
    try {
      const res = await fetch('/api/annual-board/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_threshold',
          plant: user?.plant,
          scope: boardScope,
          metric_code: thresholdModal.metric_code,
          green_limit: thresholdModal.green_limit,
          yellow_limit: thresholdModal.yellow_limit,
          red_limit: thresholdModal.red_limit
        })
      });
      const json = await res.json();
      if (res.ok) {
        setThresholdModal({ ...thresholdModal, isOpen: false });
        fetchBoardData();
      } else {
        alert(json.error || 'Error al guardar');
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión');
    } finally {
      setSavingThreshold(false);
    }
  };

  // Exportar a Excel con formato idéntico a la planilla
  const exportToExcel = () => {
    if (!rows || rows.length === 0) return;

    let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
      <style>
        body { font-family: Calibri, 'Segoe UI', Arial, sans-serif; font-size: 10pt; }
        table { border-collapse: collapse; }
        th { border: 1px solid #000; padding: 6px; text-align: center; font-weight: bold; }
        td { border: 1px solid #000; padding: 6px; text-align: center; font-size: 10pt; font-weight: bold; }
      </style>
    </head>
    <body>
      <h2>Tablero Anual de Indicadores - ${user?.plant} (${boardScope === 'COMERCIO' ? 'UN Comercial San Luis' : 'Planta Industrial'}) - Año ${selectedYear}</h2>
      <table border="1">
        <thead>
          <tr>
            <th rowspan="2" style="background-color: #c7d2fe; color: #000; width: 40px;">N°</th>
            <th rowspan="2" style="background-color: #c7d2fe; color: #000; width: 80px;">PROCESO</th>
            <th rowspan="2" style="background-color: #c7d2fe; color: #000; width: 100px;">EJE DE MEDICION</th>
            <th rowspan="2" style="background-color: #c7d2fe; color: #000; width: 280px; text-align: left;">QUE SE MIDE (OBJETIVO)</th>
            ${monthLabels.map(m => `
              <th style="background-color: #fed7aa; color: #000; width: 65px;">${m.key}</th>
            `).join('')}
          </tr>
          <tr>
            ${monthLabels.map(() => `
              <th style="background-color: #000000; color: #ffffff;">DATOS</th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
    `;

    rows.forEach(r => {
      html += `
        <tr>
          <td style="background-color: #ffffff; color: #000; font-weight: bold;">${r.num}</td>
          <td style="background-color: #ffffff; color: #000; font-weight: bold;">${r.process}</td>
          <td style="background-color: #ffffff; color: #000; font-weight: bold;">${r.eje}</td>
          <td style="background-color: #ffffff; color: #000; font-weight: bold; text-align: left;">${r.objective}</td>
      `;

      monthLabels.forEach(m => {
        const mData = data?.monthlyMetrics?.[m.num] || {};
        const val = r.getValue(mData, m.num);
        const cell = getCellColor(val, r.metricCode, r.defaultOperator, r.defaultGreen, r.defaultYellow, r.defaultRed);
        html += `<td style="background-color: ${cell.bg}; color: ${cell.color}; font-weight: bold;">${cell.text}</td>`;
      });

      html += `</tr>`;
    });

    html += `
        </tbody>
      </table>
    </body>
    </html>
    `;

    const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Tablero_Anual_${user?.plant}_${boardScope}_${selectedYear}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isComercioAllowed = user?.plant === 'SL1' || user?.plant === 'SL2';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '3rem' }}>
      
      {/* Barra de Controles: Selector de Año, Switch Planta/Comercio y Botón Exportar */}
      <div className="card" style={{ padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', background: '#fff', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          {/* Selector de Año */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <label style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#1e293b' }}>
              📅 Año:
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '1rem',
                fontWeight: 'bold',
                color: 'var(--primary)',
                background: '#f8fafc',
                cursor: 'pointer'
              }}
            >
              {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Subtabs Planta / Comercio para SL1 y SL2 */}
          {isComercioAllowed && (
            <div style={{ display: 'flex', background: '#e2e8f0', padding: '0.25rem', borderRadius: '8px', gap: '0.25rem' }}>
              <button
                type="button"
                onClick={() => setBoardScope('PLANTA')}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: boardScope === 'PLANTA' ? '#fff' : 'transparent',
                  color: boardScope === 'PLANTA' ? 'var(--primary)' : '#64748b',
                  boxShadow: boardScope === 'PLANTA' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                }}
              >
                🏭 Planta Industrial
              </button>
              <button
                type="button"
                onClick={() => setBoardScope('COMERCIO')}
                style={{
                  padding: '0.45rem 1rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: boardScope === 'COMERCIO' ? '#0284c7' : 'transparent',
                  color: boardScope === 'COMERCIO' ? '#fff' : '#64748b',
                  boxShadow: boardScope === 'COMERCIO' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                }}
              >
                🏪 UN Comercial San Luis
              </button>
            </div>
          )}
        </div>

        {/* Botones de Acción */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            onClick={fetchBoardData}
            disabled={loading}
            className="btn"
            style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '0.5rem 0.9rem', fontSize: '0.85rem', fontWeight: 600 }}
            title="Recalcular indicadores"
          >
            🔄 {loading ? 'Cargando...' : 'Actualizar'}
          </button>
          <button
            onClick={exportToExcel}
            className="btn btn-primary"
            style={{ padding: '0.5rem 1.1rem', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            📊 Exportar a Excel
          </button>
        </div>
      </div>

      {/* Tabla del Tablero Anual */}
      <div className="card" style={{ padding: '0', overflowX: 'auto', borderRadius: '10px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid #cbd5e1' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.88rem' }}>
          <thead>
            {/* Fila 1 Cabecera: Columnas Fijas + Meses */}
            <tr>
              <th rowSpan={2} style={{ background: '#c7d2fe', color: '#1e1b4b', padding: '0.6rem 0.4rem', border: '1px solid #94a3b8', width: '40px', fontWeight: 800 }}>
                Nº
              </th>
              <th rowSpan={2} style={{ background: '#c7d2fe', color: '#1e1b4b', padding: '0.6rem 0.5rem', border: '1px solid #94a3b8', width: '75px', fontWeight: 800 }}>
                PROCESO
              </th>
              <th rowSpan={2} style={{ background: '#c7d2fe', color: '#1e1b4b', padding: '0.6rem 0.5rem', border: '1px solid #94a3b8', width: '105px', fontWeight: 800 }}>
                EJE DE MEDICION
              </th>
              <th rowSpan={2} style={{ background: '#c7d2fe', color: '#1e1b4b', padding: '0.6rem 0.8rem', border: '1px solid #94a3b8', textAlign: 'left', minWidth: '280px', fontWeight: 800 }}>
                QUE SE MIDE (OBJETIVO)
              </th>
              {monthLabels.map(m => (
                <th key={m.key} style={{ background: '#fed7aa', color: '#7c2d12', padding: '0.5rem 0.3rem', border: '1px solid #94a3b8', width: '60px', fontWeight: 800, fontSize: '0.82rem' }}>
                  {m.key}
                </th>
              ))}
              <th rowSpan={2} style={{ background: '#c7d2fe', color: '#1e1b4b', padding: '0.6rem 0.5rem', border: '1px solid #94a3b8', width: '85px', fontWeight: 800 }}>
                CONFIG
              </th>
            </tr>
            {/* Fila 2 Cabecera: DATOS en negro */}
            <tr>
              {monthLabels.map(m => (
                <th key={`datos-${m.key}`} style={{ background: '#0f172a', color: '#ffffff', padding: '0.35rem 0.2rem', border: '1px solid #94a3b8', fontSize: '0.72rem', letterSpacing: '0.05em', fontWeight: 800 }}>
                  DATOS
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              return (
                <tr key={row.metricCode} style={{ borderBottom: '1px solid #cbd5e1' }}>
                  {/* N° */}
                  <td style={{ background: '#f8fafc', fontWeight: 700, padding: '0.6rem 0.3rem', border: '1px solid #cbd5e1', color: '#1e293b' }}>
                    {row.num}
                  </td>
                  {/* PROCESO */}
                  <td style={{ background: '#fff', fontWeight: 600, padding: '0.6rem 0.3rem', border: '1px solid #cbd5e1', color: '#334155' }}>
                    {row.process}
                  </td>
                  {/* EJE DE MEDICION */}
                  <td style={{ background: '#fff', fontWeight: 600, padding: '0.6rem 0.3rem', border: '1px solid #cbd5e1', color: '#334155' }}>
                    {row.eje}
                  </td>
                  {/* QUE SE MIDE */}
                  <td style={{ background: '#fff', fontWeight: 700, padding: '0.6rem 0.75rem', border: '1px solid #cbd5e1', textAlign: 'left', color: '#0f172a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <span>{row.objective}</span>
                      {row.isManual && (
                        <span style={{ fontSize: '0.68rem', background: '#ffedd5', color: '#c2410c', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: 700 }}>
                          MANUAL
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 12 Celdas Mensuales */}
                  {monthLabels.map(m => {
                    const mData = data?.monthlyMetrics?.[m.num] || {};
                    const rawVal = row.getValue(mData, m.num);
                    const cell = getCellColor(rawVal, row.metricCode, row.defaultOperator, row.defaultGreen, row.defaultYellow, row.defaultRed);
                    const canEditCell = row.isManual || isHistoricalEditable(m.num);

                    return (
                      <td
                        key={m.key}
                        onClick={() => {
                          if (canEditCell) {
                            setManualModal({
                              isOpen: true,
                              metric_code: row.metricCode,
                              metric_name: row.objective,
                              month: m.num,
                              value: rawVal !== null && rawVal !== undefined ? rawVal : ''
                            });
                          }
                        }}
                        style={{
                          background: cell.bg,
                          color: cell.color,
                          fontWeight: 800,
                          padding: '0.55rem 0.2rem',
                          border: '1px solid #94a3b8',
                          fontSize: '0.9rem',
                          cursor: canEditCell ? 'pointer' : 'default',
                          userSelect: 'none'
                        }}
                        title={
                          row.isManual
                            ? 'Haz clic para editar este valor manual'
                            : isHistoricalEditable(m.num)
                              ? 'Mes histórico (<= Sep 2026): Haz clic para completar o editar valor faltante'
                              : undefined
                        }
                      >
                        {cell.text}
                      </td>
                    );
                  })}

                  {/* Columna CONFIG: Botones de Umbral ⚙️ y Carga Histórica ✏️ */}
                  <td style={{ background: '#fff', padding: '0.4rem', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.35rem' }}>
                      {/* Botón para Configurar Umbrales de Semáforo */}
                      <button
                        onClick={() => {
                          const custom = data?.thresholds?.[row.metricCode];
                          setThresholdModal({
                            isOpen: true,
                            metric_code: row.metricCode,
                            metric_name: row.objective,
                            green_limit: custom?.green_limit !== undefined && custom?.green_limit !== null ? custom.green_limit : (row.defaultGreen ?? ''),
                            yellow_limit: custom?.yellow_limit !== undefined && custom?.yellow_limit !== null ? custom.yellow_limit : (row.defaultYellow ?? ''),
                            red_limit: custom?.red_limit !== undefined && custom?.red_limit !== null ? custom.red_limit : (row.defaultRed ?? '')
                          });
                        }}
                        title="Configurar los 3 límites del semáforo (Verde, Amarillo, Rojo)"
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #cbd5e1',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          padding: '0.25rem 0.45rem',
                          fontSize: '0.85rem'
                        }}
                      >
                        ⚙️
                      </button>

                      {/* Botón para Completar a Mano Valores Faltantes Históricos (<= Sep 2026) */}
                      {(selectedYear < 2026 || selectedYear === 2026) && (
                        <button
                          onClick={() => {
                            // Abrir modal seleccionando el mes 1 por defecto de ese año histórico
                            const mNum = 1;
                            const mData = data?.monthlyMetrics?.[mNum] || {};
                            const curVal = row.getValue(mData, mNum);
                            setManualModal({
                              isOpen: true,
                              metric_code: row.metricCode,
                              metric_name: row.objective,
                              month: mNum,
                              value: curVal !== null && curVal !== undefined ? curVal : ''
                            });
                          }}
                          title="Completar a mano valores faltantes históricos (Septiembre 2026 hacia atrás)"
                          style={{
                            background: '#f0fdf4',
                            border: '1px solid #bbf7d0',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            padding: '0.25rem 0.45rem',
                            fontSize: '0.85rem',
                            color: '#166534'
                          }}
                        >
                          ✏️
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {(!rows || rows.length === 0) && (
              <tr>
                <td colSpan={17} style={{ padding: '3rem', color: '#64748b' }}>
                  No se encontraron indicadores configurados para esta planta.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL PARA CARGAR / EDITAR VALOR MANUAL O HISTÓRICO */}
      {manualModal.isOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div className="card" style={{ width: '100%', maxWidth: '480px', background: '#fff', padding: '1.75rem', borderRadius: '10px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary)', fontSize: '1.2rem' }}>
              ✏️ Cargar Valor Manual / Histórico
            </h3>
            <p style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', color: '#64748b' }}>
              Indicador: <strong>{manualModal.metric_name}</strong>
            </p>

            <form onSubmit={handleSaveManual}>
              {/* Selector de Mes para facilitar la carga de meses históricos de ese año */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.35rem' }}>
                  Mes a cargar / editar:
                </label>
                <select
                  value={manualModal.month}
                  onChange={(e) => {
                    const nextM = parseInt(e.target.value, 10);
                    const curRow = rows.find(r => r.metricCode === manualModal.metric_code);
                    const mData = data?.monthlyMetrics?.[nextM] || {};
                    const curVal = curRow ? curRow.getValue(mData, nextM) : '';
                    setManualModal({
                      ...manualModal,
                      month: nextM,
                      value: curVal !== null && curVal !== undefined ? curVal : ''
                    });
                  }}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600 }}
                >
                  {monthLabels
                    .filter(m => isHistoricalEditable(m.num) || manualModal.metric_code === 'GASTOS_INSUMOS_SERVICIOS')
                    .map(m => (
                      <option key={m.num} value={m.num}>
                        Mes {m.num} ({m.key})
                      </option>
                    ))
                  }
                </select>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '0.2rem' }}>
                  Solo habilitado para Septiembre de 2026 hacia atrás (o gastos mensuales).
                </span>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', marginBottom: '0.35rem' }}>
                  Valor numérico:
                </label>
                <input
                  type="number"
                  step="any"
                  autoFocus
                  value={manualModal.value}
                  onChange={(e) => setManualModal({ ...manualModal, value: e.target.value })}
                  placeholder="Ej: 98 o 36747"
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 'bold' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setManualModal({ ...manualModal, isOpen: false })}
                  className="btn"
                  style={{ background: '#e2e8f0', color: '#475569' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="btn btn-primary"
                >
                  {savingManual ? 'Guardando...' : '💾 Guardar Valor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA CONFIGURAR LOS 3 UMBRALES DE SEMÁFORO (VERDE, AMARILLO, ROJO) */}
      {thresholdModal.isOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div className="card" style={{ width: '100%', maxWidth: '520px', background: '#fff', padding: '1.75rem', borderRadius: '10px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--primary)', fontSize: '1.2rem' }}>
              ⚙️ Configurar Umbrales de Semáforo
            </h3>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: '#64748b' }}>
              Indicador: <strong>{thresholdModal.metric_name}</strong>
            </p>

            <form onSubmit={handleSaveThreshold}>
              
              {/* 1. Límite Verde */}
              <div style={{ marginBottom: '1rem', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '0.85rem', borderRadius: '8px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#166534', marginBottom: '0.3rem' }}>
                  🟢 Límite Verde:
                </label>
                <input
                  type="text"
                  value={thresholdModal.green_limit}
                  onChange={(e) => setThresholdModal({ ...thresholdModal, green_limit: e.target.value })}
                  placeholder="Ej: >=94 o <=10 o 94"
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #86efac', fontSize: '0.95rem', fontWeight: 600 }}
                />
                <span style={{ fontSize: '0.75rem', color: '#15803d', display: 'block', marginTop: '0.25rem' }}>
                  Menor o mayor a X valor da en verde según corresponda al indicador (ej: <code>&gt;=94</code> o <code>&lt;=10</code>).
                </span>
              </div>

              {/* 2. Límite Amarillo */}
              <div style={{ marginBottom: '1rem', background: '#fefce8', border: '1px solid #fef08a', padding: '0.85rem', borderRadius: '8px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#854d0e', marginBottom: '0.3rem' }}>
                  🟡 Límite Amarillo:
                </label>
                <input
                  type="text"
                  value={thresholdModal.yellow_limit}
                  onChange={(e) => setThresholdModal({ ...thresholdModal, yellow_limit: e.target.value })}
                  placeholder="Ej: 90-94 o 10-15"
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #fde047', fontSize: '0.95rem', fontWeight: 600 }}
                />
                <span style={{ fontSize: '0.75rem', color: '#a16207', display: 'block', marginTop: '0.25rem' }}>
                  Rango intermedio entre X valor y X valor da en amarillo (ej: <code>90-94</code> o <code>10-15</code>).
                </span>
              </div>

              {/* 3. Límite Rojo */}
              <div style={{ marginBottom: '1.5rem', background: '#fef2f2', border: '1px solid #fecaca', padding: '0.85rem', borderRadius: '8px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'bold', color: '#991b1b', marginBottom: '0.3rem' }}>
                  🔴 Límite Rojo:
                </label>
                <input
                  type="text"
                  value={thresholdModal.red_limit}
                  onChange={(e) => setThresholdModal({ ...thresholdModal, red_limit: e.target.value })}
                  placeholder="Ej: <90 o >15 o 90"
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #fca5a5', fontSize: '0.95rem', fontWeight: 600 }}
                />
                <span style={{ fontSize: '0.75rem', color: '#b91c1c', display: 'block', marginTop: '0.25rem' }}>
                  Mayor o menor a X valor da en rojo según corresponda al indicador (ej: <code>&lt;90</code> o <code>&gt;15</code>).
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setThresholdModal({ ...thresholdModal, isOpen: false })}
                  className="btn"
                  style={{ background: '#e2e8f0', color: '#475569' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingThreshold}
                  className="btn btn-primary"
                >
                  {savingThreshold ? 'Guardando...' : '💾 Guardar Umbrales'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
