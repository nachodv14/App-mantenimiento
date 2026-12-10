/**
 * Catálogo y matriz de asignación de mantenimiento por máquina
 * Basado en la matriz oficial de frecuencias y registros RPMTO.
 */

export const MANTENIMIENTO_CATALOGO = [
  // EXTINTORES
  {
    codigo: 'EXTINTORES',
    aliases: ['EXTINTORES', 'EXTINTOR'],
    equipo: 'EXTINTORES',
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO213'
  },

  // TABLEROS ELECTRICOS
  {
    codigo: 'TABLEROS ELECTRICOS',
    aliases: ['TABLEROS ELECTRICOS', 'TABLERO ELECTRICO', 'TABLEROS'],
    equipo: 'TABLEROS ELECTRICOS',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO180'
  },

  // ELEMENTOS DE IZAJE (Aplica a todas las plantas: perchas, eslingas, fajas, etc.)
  {
    codigo: 'ELEMENTOS DE IZAJE',
    aliases: ['ELEMENTOS DE IZAJE', 'ELEMENTO DE IZAJE', 'IZAJE', 'PERCHAS', 'PERCHA', 'ESLINGAS', 'ESLINGA', 'FAJAS', 'FAJA', 'GRILLETES', 'GRILLETE'],
    equipo: 'ELEMENTOS DE IZAJE',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO201'
  },

  // FL02 - FLEJADORA
  {
    codigo: 'FL02',
    aliases: ['FL02', 'FLEJADORA'],
    equipo: 'FLEJADORA',
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO215'
  },
  {
    codigo: 'FL02',
    aliases: ['FL02', 'FLEJADORA'],
    equipo: 'FLEJADORA',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO216'
  },

  // M01 - CONFORM GALLEGA MEP 2"
  {
    codigo: 'M01',
    aliases: ['M01'],
    equipo: 'CONFORM GALLEGA MEP 2" / 2mm termathool 200KW',
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO173'
  },
  {
    codigo: 'M01',
    aliases: ['M01'],
    equipo: 'CONFORM GALLEGA MEP 2" / 2mm termathool 200KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO174'
  },
  {
    codigo: 'M01',
    aliases: ['M01'],
    equipo: 'CONFORM GALLEGA MEP 2" / 2mm termathool 200KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO175'
  },
  {
    codigo: 'M01',
    aliases: ['M01'],
    equipo: 'CONFORM GALLEGA MEP 2" / 2mm termathool 200KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO176'
  },
  {
    codigo: 'M01',
    aliases: ['M01'],
    equipo: 'CONFORM GALLEGA MEP 2" / 2mm termathool 200KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO177'
  },

  // M03 - CONFORMADORA DE CAÑOS (NO tiene autónomo)
  {
    codigo: 'M03',
    aliases: ['M03'],
    equipo: 'CONFORMADORA DE CAÑOS',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO174'
  },
  {
    codigo: 'M03',
    aliases: ['M03'],
    equipo: 'CONFORMADORA DE CAÑOS',
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO175'
  },
  {
    codigo: 'M03',
    aliases: ['M03'],
    equipo: 'CONFORMADORA DE CAÑOS',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO176'
  },
  {
    codigo: 'M03',
    aliases: ['M03'],
    equipo: 'CONFORMADORA DE CAÑOS',
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO177'
  },

  // M05 - CONFORMADORA DE PERFIL C
  {
    codigo: 'M05',
    aliases: ['M05'],
    equipo: 'CONFORMADORA DE PERFIL C',
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO173'
  },
  {
    codigo: 'M05',
    aliases: ['M05'],
    equipo: 'CONFORMADORA DE PERFIL C',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO174'
  },
  {
    codigo: 'M05',
    aliases: ['M05'],
    equipo: 'CONFORMADORA DE PERFIL C',
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO175'
  },
  {
    codigo: 'M05',
    aliases: ['M05'],
    equipo: 'CONFORMADORA DE PERFIL C',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO176'
  },
  {
    codigo: 'M05',
    aliases: ['M05'],
    equipo: 'CONFORMADORA DE PERFIL C',
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO177'
  },

  // M06 - CONFORMADORA 1 1/2"
  {
    codigo: 'M06',
    aliases: ['M06'],
    equipo: 'CONFORMADORA 1 1/2" / 2mm con soldadora termathool 100 KW',
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO173'
  },
  {
    codigo: 'M06',
    aliases: ['M06'],
    equipo: 'CONFORMADORA 1 1/2" / 2mm con soldadora termathool 100 KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO174'
  },
  {
    codigo: 'M06',
    aliases: ['M06'],
    equipo: 'CONFORMADORA 1 1/2" / 2mm con soldadora termathool 100 KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO175'
  },
  {
    codigo: 'M06',
    aliases: ['M06'],
    equipo: 'CONFORMADORA 1 1/2" / 2mm con soldadora termathool 100 KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO176'
  },
  {
    codigo: 'M06',
    aliases: ['M06'],
    equipo: 'CONFORMADORA 1 1/2" / 2mm con soldadora termathool 100 KW',
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO177'
  },

  // P05 - Compresor CSB tornillo 8 BAR CECCATO (NO tiene autónomo)
  {
    codigo: 'P05',
    aliases: ['P05'],
    equipo: 'Compresor CSB tornillo 8 BAR CECCATO',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO179'
  },
  {
    codigo: 'P05',
    aliases: ['P05'],
    equipo: 'Compresor CSB tornillo 8 BAR CECCATO',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO166'
  },

  // P06 - Compresor Schulz SRP 3030 30 HP (NO tiene autónomo)
  {
    codigo: 'P06',
    aliases: ['P06'],
    equipo: 'Compresor Schulz SRP 3030 30 HP',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO035'
  },

  // P12 - COMPRESOR DE AIRE FMT - TB-100350 - COMERCIO (NO tiene autónomo)
  {
    codigo: 'P12',
    aliases: ['P12'],
    equipo: 'COMPRESOR DE AIRE FMT - TB-100350 - COMERCIO',
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO038'
  },
  {
    codigo: 'P12',
    aliases: ['P12'],
    equipo: 'COMPRESOR DE AIRE FMT - TB-100350 - COMERCIO',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO143'
  },

  // Puentes Grúa: CBA (R01 a R23), SL2, SL1, RAM, PIL (R25 a R49), RIV (R50, R51)
  ...['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15', 'R16', 'R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R23', 'R25', 'R26', 'R27', 'R28', 'R29', 'R30', 'R31', 'R32', 'R33', 'R34', 'R35', 'R36', 'R37', 'R38', 'R39', 'R40', 'R41', 'R42', 'R43', 'R44', 'R45', 'R46', 'R47', 'R48', 'R49', 'R50', 'R51'].flatMap(cod => [
    {
      codigo: cod,
      aliases: [cod],
      equipo: `PUENTE GRUA ${cod}`,
      tipo: 'AUTONOMO',
      frecuencia: 'SEMANAL',
      nro_registro: 'RPMTO044'
    },
    {
      codigo: cod,
      aliases: [cod],
      equipo: `PUENTE GRUA ${cod}`,
      tipo: 'PREVENTIVO',
      frecuencia: 'TRIMESTRAL',
      nro_registro: 'RPMTO045'
    },
    {
      codigo: cod,
      aliases: [cod],
      equipo: `PUENTE GRUA ${cod}`,
      tipo: 'PREVENTIVO',
      frecuencia: 'SEMESTRAL',
      nro_registro: 'RPMTO046'
    },
    {
      codigo: cod,
      aliases: [cod],
      equipo: `PUENTE GRUA ${cod}`,
      tipo: 'PREVENTIVO',
      frecuencia: 'ANUAL',
      nro_registro: 'RPMTO047'
    }
  ]),

  // Autoelevadores: CBA (S02, S03, S04, S15), SL2 (S08, S10, SA04), SL1 (S09, S14, S16, SA02), RAM (S05, S06, S07), PIL (S11), RIV (S12)
  ...['S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10', 'S11', 'S12', 'S14', 'S15', 'S16', 'SA02', 'SA04'].flatMap(cod => [
    {
      codigo: cod,
      aliases: [cod],
      equipo: `AUTOELEVADOR ${cod}`,
      tipo: 'AUTONOMO',
      frecuencia: 'DIARIO',
      nro_registro: 'RPMTO048'
    },
    {
      codigo: cod,
      aliases: [cod],
      equipo: `AUTOELEVADOR ${cod}`,
      tipo: 'PREVENTIVO',
      frecuencia: 'SEMANAL',
      nro_registro: 'RPMTO049'
    },
    {
      codigo: cod,
      aliases: [cod],
      equipo: `AUTOELEVADOR ${cod}`,
      tipo: 'PREVENTIVO',
      frecuencia: '250 HS',
      nro_registro: 'RPMTO050'
    },
    {
      codigo: cod,
      aliases: [cod],
      equipo: `AUTOELEVADOR ${cod}`,
      tipo: 'PREVENTIVO',
      frecuencia: '1000 HS',
      nro_registro: 'RPMTO051'
    }
  ]),

  // SEC03 - SECADOR DE AIRE - SRS 190 - SCHULZ (NO tiene autónomo)
  {
    codigo: 'SEC03',
    aliases: ['SEC03'],
    equipo: 'SECADOR DE AIRE - SRS 190 - SCHULZ',
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO230'
  },


  {
    codigo: 'P11',
    aliases: ['P11'],
    equipo: "COMPRESOR P11",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO038'
  },

  {
    codigo: 'P11',
    aliases: ['P11'],
    equipo: "COMPRESOR P11",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO143'
  },

  {
    codigo: 'Q05',
    aliases: ['Q05'],
    equipo: "GUILLOTINA DE CHAPAS Q05",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO041'
  },

  {
    codigo: 'Q05',
    aliases: ['Q05'],
    equipo: "GUILLOTINA DE CHAPAS Q05",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },

  {
    codigo: 'Q05',
    aliases: ['Q05'],
    equipo: "GUILLOTINA DE CHAPAS Q05",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  // Q06 - GUILLOTINA DE CHAPAS TRAPEZOIDAL
  {
    codigo: 'Q06',
    aliases: ['Q06'],
    equipo: "GUILLOTINA DE CHAPAS TRAPEZOIDAL Q06",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO041'
  },
  {
    codigo: 'Q06',
    aliases: ['Q06'],
    equipo: "GUILLOTINA DE CHAPAS TRAPEZOIDAL Q06",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },
  {
    codigo: 'Q06',
    aliases: ['Q06'],
    equipo: "GUILLOTINA DE CHAPAS TRAPEZOIDAL Q06",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  {
    codigo: 'A01',
    aliases: ['A01'],
    equipo: "BALANCIN A01",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO005'
  },

  {
    codigo: 'A02',
    aliases: ['A02'],
    equipo: "BALANCIN A02",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO005'
  },

  {
    codigo: 'B01',
    aliases: ['B01'],
    equipo: "SIERRA AUTOMATICA COSEN B01",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO009'
  },

  {
    codigo: 'B01',
    aliases: ['B01'],
    equipo: "SIERRA AUTOMATICA COSEN B01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO081'
  },

  {
    codigo: 'B01',
    aliases: ['B01'],
    equipo: "SIERRA AUTOMATICA COSEN B01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO082'
  },

  {
    codigo: 'B02',
    aliases: ['B02'],
    equipo: "SIERRA MANUAL - DEPOSITO B02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO083'
  },

  {
    codigo: 'B02',
    aliases: ['B02'],
    equipo: "SIERRA MANUAL - DEPOSITO B02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO084'
  },

  {
    codigo: 'B02',
    aliases: ['B02'],
    equipo: "SIERRA MANUAL - DEPOSITO B02",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO009'
  },

  {
    codigo: 'B03',
    aliases: ['B03'],
    equipo: "SIERRA 45º B03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO083'
  },

  {
    codigo: 'B03',
    aliases: ['B03'],
    equipo: "SIERRA 45º B03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO084'
  },

  {
    codigo: 'B03',
    aliases: ['B03'],
    equipo: "SIERRA 45º B03",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO009'
  },

  {
    codigo: 'C02',
    aliases: ['C02'],
    equipo: "GUILLOTINA VARILLAS C02",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO020'
  },

  {
    codigo: 'C02',
    aliases: ['C02'],
    equipo: "GUILLOTINA VARILLAS C02",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO021'
  },

  {
    codigo: 'C03',
    aliases: ['C03'],
    equipo: "GUILLOTINA CHAPAS C03",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO005'
  },

  {
    codigo: 'C04',
    aliases: ['C04'],
    equipo: "GUILLOTINA VARILLAS C04",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO021'
  },

  {
    codigo: 'C04',
    aliases: ['C04'],
    equipo: "GUILLOTINA VARILLAS C04",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO114'
  },

  {
    codigo: 'C05',
    aliases: ['C05'],
    equipo: "GUILLOTINA VARILLAS C05",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO020'
  },

  {
    codigo: 'C05',
    aliases: ['C05'],
    equipo: "GUILLOTINA VARILLAS C05",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO021'
  },

  {
    codigo: 'C05',
    aliases: ['C05'],
    equipo: "GUILLOTINA VARILLAS C05",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO114'
  },

  {
    codigo: 'E01',
    aliases: ['E01'],
    equipo: "BALANCIN TROQUELADO ACANALADO E01",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO005'
  },

  {
    codigo: 'E02',
    aliases: ['E02'],
    equipo: "BALANCIN TROQUELADO TRAPEZOIDAL E02",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO005'
  },

  {
    codigo: 'F01',
    aliases: ['F01'],
    equipo: "PLEGADORA CHAPAS F01",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO023'
  },

  {
    codigo: 'G01',
    aliases: ['G01'],
    equipo: "DOBLADORA HIERROS G01",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO024'
  },

  {
    codigo: 'G01',
    aliases: ['G01'],
    equipo: "DOBLADORA HIERROS G01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO085'
  },

  {
    codigo: 'G01',
    aliases: ['G01'],
    equipo: "DOBLADORA HIERROS G01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO086'
  },

  {
    codigo: 'G02',
    aliases: ['G02'],
    equipo: "DOBLADORA HIERROS G02",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO024'
  },

  {
    codigo: 'G02',
    aliases: ['G02'],
    equipo: "DOBLADORA HIERROS G02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO085'
  },

  {
    codigo: 'G02',
    aliases: ['G02'],
    equipo: "DOBLADORA HIERROS G02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO086'
  },

  {
    codigo: 'G03',
    aliases: ['G03'],
    equipo: "DOBLADORA HIERROS G03",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO024'
  },

  {
    codigo: 'G03',
    aliases: ['G03'],
    equipo: "DOBLADORA HIERROS G03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO085'
  },

  {
    codigo: 'G03',
    aliases: ['G03'],
    equipo: "DOBLADORA HIERROS G03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO086'
  },

  {
    codigo: 'G04',
    aliases: ['G04'],
    equipo: "DOBLADORA HIERROS G04",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO024'
  },

  {
    codigo: 'G04',
    aliases: ['G04'],
    equipo: "DOBLADORA HIERROS G04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO085'
  },

  {
    codigo: 'G04',
    aliases: ['G04'],
    equipo: "DOBLADORA HIERROS G04",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO086'
  },

  {
    codigo: 'G07',
    aliases: ['G07'],
    equipo: "DOBLADORA HIERRO LONGITUDINAL 6M G07",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO025'
  },

  {
    codigo: 'G07',
    aliases: ['G07'],
    equipo: "DOBLADORA HIERRO LONGITUDINAL 6M G07",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO026'
  },

  {
    codigo: 'G07',
    aliases: ['G07'],
    equipo: "DOBLADORA HIERRO LONGITUDINAL 6M G07",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO027'
  },

  {
    codigo: 'H01',
    aliases: ['H01'],
    equipo: "SCHNELL FORMULA ESTRIBADORA AUTOMATICA H01",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO028'
  },

  {
    codigo: 'H01',
    aliases: ['H01'],
    equipo: "SCHNELL FORMULA ESTRIBADORA AUTOMATICA H01",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO142'
  },

  {
    codigo: 'H01',
    aliases: ['H01'],
    equipo: "SCHNELL FORMULA ESTRIBADORA AUTOMATICA H01",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO029'
  },

  {
    codigo: 'H01',
    aliases: ['H01'],
    equipo: "SCHNELL FORMULA ESTRIBADORA AUTOMATICA H01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO030'
  },

  {
    codigo: 'H01',
    aliases: ['H01'],
    equipo: "SCHNELL FORMULA ESTRIBADORA AUTOMATICA H01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO031'
  },

  {
    codigo: 'H02',
    aliases: ['H02'],
    equipo: "SCHNELL COIL ESTRIBADORA AUTOMATICA H02",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO028'
  },

  {
    codigo: 'H02',
    aliases: ['H02'],
    equipo: "SCHNELL COIL ESTRIBADORA AUTOMATICA H02",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO142'
  },

  {
    codigo: 'H02',
    aliases: ['H02'],
    equipo: "SCHNELL COIL ESTRIBADORA AUTOMATICA H02",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO029'
  },

  {
    codigo: 'H02',
    aliases: ['H02'],
    equipo: "SCHNELL COIL ESTRIBADORA AUTOMATICA H02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO030'
  },

  {
    codigo: 'H02',
    aliases: ['H02'],
    equipo: "SCHNELL COIL ESTRIBADORA AUTOMATICA H02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO031'
  },

  {
    codigo: 'H03',
    aliases: ['H03'],
    equipo: "SCHNELL CM PRO 1600 PILOTERA H03",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO039'
  },

  {
    codigo: 'H03',
    aliases: ['H03'],
    equipo: "SCHNELL CM PRO 1600 PILOTERA H03",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO233'
  },

  {
    codigo: 'H03',
    aliases: ['H03'],
    equipo: "SCHNELL CM PRO 1600 PILOTERA H03",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO202'
  },

  {
    codigo: 'H03',
    aliases: ['H03'],
    equipo: "SCHNELL CM PRO 1600 PILOTERA H03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO040'
  },

  {
    codigo: 'H03',
    aliases: ['H03'],
    equipo: "SCHNELL CM PRO 1600 PILOTERA H03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO063'
  },

  {
    codigo: 'H04',
    aliases: ['H04'],
    equipo: "SCHNELL ACU 6 ESTRIBADORA AUTOMATICA H04",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO028'
  },

  {
    codigo: 'H04',
    aliases: ['H04'],
    equipo: "SCHNELL ACU 6 ESTRIBADORA AUTOMATICA H04",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO142'
  },

  {
    codigo: 'H04',
    aliases: ['H04'],
    equipo: "SCHNELL ACU 6 ESTRIBADORA AUTOMATICA H04",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO029'
  },

  {
    codigo: 'H04',
    aliases: ['H04'],
    equipo: "SCHNELL ACU 6 ESTRIBADORA AUTOMATICA H04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO030'
  },

  {
    codigo: 'H04',
    aliases: ['H04'],
    equipo: "SCHNELL ACU 6 ESTRIBADORA AUTOMATICA H04",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO031'
  },

  {
    codigo: 'P01',
    aliases: ['P01'],
    equipo: "COMPRESOR A TORNILLO 30HP P01",
    tipo: 'AUTONOMO',
    frecuencia: 'DIARIO',
    nro_registro: 'RPMTO034'
  },

  {
    codigo: 'P01',
    aliases: ['P01'],
    equipo: "COMPRESOR A TORNILLO 30HP P01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO035'
  },

  {
    codigo: 'P01',
    aliases: ['P01'],
    equipo: "COMPRESOR A TORNILLO 30HP P01",
    tipo: 'PREVENTIVO',
    frecuencia: '1000 HS',
    nro_registro: 'RPMTO036'
  },

  {
    codigo: 'P01',
    aliases: ['P01'],
    equipo: "COMPRESOR A TORNILLO 30HP P01",
    tipo: 'PREVENTIVO',
    frecuencia: '3000 HS',
    nro_registro: 'RPMTO037'
  },

  {
    codigo: 'P02',
    aliases: ['P02'],
    equipo: "COMPRESOR A PISTON 20HP P02",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO038'
  },

  {
    codigo: 'P02',
    aliases: ['P02'],
    equipo: "COMPRESOR A PISTON 20HP P02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO143'
  },

  // SG04 - COMPRESOR SCHULL 7,5 HP
  {
    codigo: 'SG04',
    aliases: ['SG04'],
    equipo: "COMPRESOR SCHULL 7,5 HP SG04",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO038'
  },
  {
    codigo: 'SG04',
    aliases: ['SG04'],
    equipo: "COMPRESOR SCHULL 7,5 HP SG04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO143'
  },

  {
    codigo: 'P03',
    aliases: ['P03'],
    equipo: "COMPRESOR A TORNILLO 75HP P03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO144'
  },

  {
    codigo: 'P03',
    aliases: ['P03'],
    equipo: "COMPRESOR A TORNILLO 75HP P03",
    tipo: 'PREVENTIVO',
    frecuencia: '1000 HS',
    nro_registro: 'RPMTO145'
  },

  {
    codigo: 'P03',
    aliases: ['P03'],
    equipo: "COMPRESOR A TORNILLO 75HP P03",
    tipo: 'PREVENTIVO',
    frecuencia: '3000 HS',
    nro_registro: 'RPMTO146'
  },

  {
    codigo: 'PL01',
    aliases: ['PL01'],
    equipo: "PLANCHADORA Y CORTE DE CHAPAS PL01",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO116'
  },

  {
    codigo: 'PL01',
    aliases: ['PL01'],
    equipo: "PLANCHADORA Y CORTE DE CHAPAS PL01",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO117'
  },

  {
    codigo: 'PL01',
    aliases: ['PL01'],
    equipo: "PLANCHADORA Y CORTE DE CHAPAS PL01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO118'
  },

  {
    codigo: 'PL01',
    aliases: ['PL01'],
    equipo: "PLANCHADORA Y CORTE DE CHAPAS PL01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO119'
  },

  {
    codigo: 'Q01',
    aliases: ['Q01'],
    equipo: "CORTADORA DE CHAPA ACANALADA Q01",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO041'
  },

  {
    codigo: 'Q01',
    aliases: ['Q01'],
    equipo: "CORTADORA DE CHAPA ACANALADA Q01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },

  {
    codigo: 'Q01',
    aliases: ['Q01'],
    equipo: "CORTADORA DE CHAPA ACANALADA Q01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  {
    codigo: 'Q02',
    aliases: ['Q02'],
    equipo: "CORTADORA DE CHAPA TRAPEZOIDAL Q02",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO041'
  },

  {
    codigo: 'Q02',
    aliases: ['Q02'],
    equipo: "CORTADORA DE CHAPA TRAPEZOIDAL Q02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },

  {
    codigo: 'Q02',
    aliases: ['Q02'],
    equipo: "CORTADORA DE CHAPA TRAPEZOIDAL Q02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  {
    codigo: 'SR01',
    aliases: ['SR01'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR01",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO108'
  },

  {
    codigo: 'SR01',
    aliases: ['SR01'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR01",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO109'
  },

  {
    codigo: 'SR01',
    aliases: ['SR01'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO110'
  },

  {
    codigo: 'SR01',
    aliases: ['SR01'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO111'
  },

  {
    codigo: 'SR02',
    aliases: ['SR02'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR02",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO112'
  },

  {
    codigo: 'SR02',
    aliases: ['SR02'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR02",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO227'
  },

  {
    codigo: 'SR03',
    aliases: ['SR03'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR03",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO112'
  },

  {
    codigo: 'SR03',
    aliases: ['SR03'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR03",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO227'
  },

  {
    codigo: 'SR07',
    aliases: ['SR07'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR07",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO108'
  },

  {
    codigo: 'SR07',
    aliases: ['SR07'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR07",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO109'
  },

  {
    codigo: 'SR07',
    aliases: ['SR07'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR07",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO110'
  },

  {
    codigo: 'SR07',
    aliases: ['SR07'],
    equipo: "FRACCIONADORA ALAMBRE ANGELI SR07",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO111'
  },

  {
    codigo: 'SR10',
    aliases: ['SR10'],
    equipo: "FRACCIONADORA ALAMBRE 2 CABEZAL SR10",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO136'
  },

  {
    codigo: 'SR10',
    aliases: ['SR10'],
    equipo: "FRACCIONADORA ALAMBRE 2 CABEZAL SR10",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO137'
  },

  {
    codigo: 'SR10',
    aliases: ['SR10'],
    equipo: "FRACCIONADORA ALAMBRE 2 CABEZAL SR10",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO138'
  },

  {
    codigo: 'SR10',
    aliases: ['SR10'],
    equipo: "FRACCIONADORA ALAMBRE 2 CABEZAL SR10",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO139'
  },

  {
    codigo: 'SR11',
    aliases: ['SR11'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G. SR11",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO136'
  },

  {
    codigo: 'SR11',
    aliases: ['SR11'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G. SR11",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO137'
  },

  {
    codigo: 'SR11',
    aliases: ['SR11'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G. SR11",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO138'
  },

  {
    codigo: 'SR11',
    aliases: ['SR11'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G. SR11",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO139'
  },

  {
    codigo: 'SR13',
    aliases: ['SR13'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G.(nueva) SR13",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO112'
  },

  {
    codigo: 'SR13',
    aliases: ['SR13'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G.(nueva) SR13",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO137'
  },

  {
    codigo: 'SR13',
    aliases: ['SR13'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G.(nueva) SR13",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO138'
  },

  {
    codigo: 'SR13',
    aliases: ['SR13'],
    equipo: "FRACCIONADORA ALAMBRE TROMPA G.(nueva) SR13",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO139'
  },

  {
    codigo: 'SR14',
    aliases: ['SR14'],
    equipo: "ZUNCHADORA DE BANCO FLEJE PET SR14",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO140'
  },

  {
    codigo: 'SR14',
    aliases: ['SR14'],
    equipo: "ZUNCHADORA DE BANCO FLEJE PET SR14",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO141'
  },

  {
    codigo: 'SR19',
    aliases: ['SR19'],
    equipo: "ZUNCHADORA DE BANCO FLEJE PET SR19",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO140'
  },

  {
    codigo: 'SR19',
    aliases: ['SR19'],
    equipo: "ZUNCHADORA DE BANCO FLEJE PET SR19",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO141'
  },

  {
    codigo: 'SR21',
    aliases: ['SR21'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR21",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO112'
  },

  {
    codigo: 'SR21',
    aliases: ['SR21'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR21",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO227'
  },

  {
    codigo: 'SR22',
    aliases: ['SR22'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR22",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO112'
  },

  {
    codigo: 'SR22',
    aliases: ['SR22'],
    equipo: "MAQUINA PROCESADO ALAMBRE PUA SR22",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO227'
  },

  {
    codigo: 'T01',
    aliases: ['T01'],
    equipo: "GRUPO ELECTROGENO BOUNOUS 310 KVA T01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO052'
  },

  {
    codigo: 'T01',
    aliases: ['T01'],
    equipo: "GRUPO ELECTROGENO BOUNOUS 310 KVA T01",
    tipo: 'PREVENTIVO',
    frecuencia: '200 HS',
    nro_registro: 'RPMTO053'
  },

  {
    codigo: 'T01',
    aliases: ['T01'],
    equipo: "GRUPO ELECTROGENO BOUNOUS 310 KVA T01",
    tipo: 'PREVENTIVO',
    frecuencia: '400 HS',
    nro_registro: 'RPMTO054'
  },

  {
    codigo: 'T01',
    aliases: ['T01'],
    equipo: "GRUPO ELECTROGENO BOUNOUS 310 KVA T01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO056'
  },

  {
    codigo: 'UR01',
    aliases: ['UR01'],
    equipo: "SIERRA CIRCULAR DOBLE CABEZAL AL UR01",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO087'
  },

  {
    codigo: 'UR01',
    aliases: ['UR01'],
    equipo: "SIERRA CIRCULAR DOBLE CABEZAL AL UR01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO088'
  },

  {
    codigo: 'UR02',
    aliases: ['UR02'],
    equipo: "FRESADORA SOLDADURA PVC UR02",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO089'
  },

  {
    codigo: 'UR02',
    aliases: ['UR02'],
    equipo: "FRESADORA SOLDADURA PVC UR02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO090'
  },

  {
    codigo: 'UR03',
    aliases: ['UR03'],
    equipo: "SOLDADORA TERMOFUSION DOBLE CABEZAL UR03",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO091'
  },

  {
    codigo: 'UR03',
    aliases: ['UR03'],
    equipo: "SOLDADORA TERMOFUSION DOBLE CABEZAL UR03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO092'
  },

  {
    codigo: 'UR04',
    aliases: ['UR04'],
    equipo: "FRESADORA 3 CABEZAL (COPIADORA) UR04",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO093'
  },

  {
    codigo: 'UR04',
    aliases: ['UR04'],
    equipo: "FRESADORA 3 CABEZAL (COPIADORA) UR04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO094'
  },

  {
    codigo: 'UR05',
    aliases: ['UR05'],
    equipo: "SIERRA CIRCULAR DOBLE CABEZAL PVC UR05",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO095'
  },

  {
    codigo: 'UR05',
    aliases: ['UR05'],
    equipo: "SIERRA CIRCULAR DOBLE CABEZAL PVC UR05",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO096'
  },

  {
    codigo: 'UR07',
    aliases: ['UR07'],
    equipo: "SIERRA CIRCULAR DOBLE CABEZAL PVC UR07",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO097'
  },

  {
    codigo: 'UR07',
    aliases: ['UR07'],
    equipo: "SIERRA CIRCULAR DOBLE CABEZAL PVC UR07",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO098'
  },

  {
    codigo: 'UR08',
    aliases: ['UR08'],
    equipo: "SIERRA SIN FIN UR08",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO099'
  },

  {
    codigo: 'UR08',
    aliases: ['UR08'],
    equipo: "SIERRA SIN FIN UR08",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO100'
  },

  {
    codigo: 'UR09',
    aliases: ['UR09'],
    equipo: "VINCULADORA NEUMATICA OZEGENC UR09",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO125'
  },

  {
    codigo: 'UR09',
    aliases: ['UR09'],
    equipo: "VINCULADORA NEUMATICA OZEGENC UR09",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO126'
  },

  {
    codigo: 'UR11',
    aliases: ['UR11'],
    equipo: "JUNQUILLADORA ELUMATEC UR11",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO101'
  },

  {
    codigo: 'UR11',
    aliases: ['UR11'],
    equipo: "JUNQUILLADORA ELUMATEC UR11",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO121'
  },

  {
    codigo: 'UR12',
    aliases: ['UR12'],
    equipo: "PULMON NEUMATICO UR12",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO103'
  },

  {
    codigo: 'UR13',
    aliases: ['UR13'],
    equipo: "SOLDADORA PVC DOBLE CABEZAL OZGENC UR13",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO091'
  },

  {
    codigo: 'UR13',
    aliases: ['UR13'],
    equipo: "SOLDADORA PVC DOBLE CABEZAL OZGENC UR13",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO092'
  },

  {
    codigo: 'UR14',
    aliases: ['UR14'],
    equipo: "CENTRO MECANIZADO Y CORTE PERFILERIA OZGENC UR14",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO104'
  },

  {
    codigo: 'UR14',
    aliases: ['UR14'],
    equipo: "CENTRO MECANIZADO Y CORTE PERFILERIA OZGENC UR14",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO105'
  },

  {
    codigo: 'UR14',
    aliases: ['UR14'],
    equipo: "CENTRO MECANIZADO Y CORTE PERFILERIA OZGENC UR14",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO106'
  },

  {
    codigo: 'UR14',
    aliases: ['UR14'],
    equipo: "CENTRO MECANIZADO Y CORTE PERFILERIA OZGENC UR14",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO107'
  },

  {
    codigo: 'UR15',
    aliases: ['UR15'],
    equipo: "SOLDADORA PVC 4 CABEZALES OZGENC UR15",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO127'
  },

  {
    codigo: 'UR15',
    aliases: ['UR15'],
    equipo: "SOLDADORA PVC 4 CABEZALES OZGENC UR15",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO128'
  },

  {
    codigo: 'UR15',
    aliases: ['UR15'],
    equipo: "SOLDADORA PVC 4 CABEZALES OZGENC UR15",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO129'
  },

  {
    codigo: 'UR15',
    aliases: ['UR15'],
    equipo: "SOLDADORA PVC 4 CABEZALES OZGENC UR15",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO130'
  },

  {
    codigo: 'UR16',
    aliases: ['UR16'],
    equipo: "LIMPIADORA OZGENC UR16",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO131'
  },

  {
    codigo: 'UR16',
    aliases: ['UR16'],
    equipo: "LIMPIADORA OZGENC UR16",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO132'
  },

  {
    codigo: 'UR16',
    aliases: ['UR16'],
    equipo: "LIMPIADORA OZGENC UR16",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO133'
  },

  {
    codigo: 'UR17',
    aliases: ['UR17'],
    equipo: "JUNQUILLADORA OZGENC UR17",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO122'
  },

  {
    codigo: 'UR17',
    aliases: ['UR17'],
    equipo: "JUNQUILLADORA OZGENC UR17",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO123'
  },

  {
    codigo: 'UR17',
    aliases: ['UR17'],
    equipo: "JUNQUILLADORA OZGENC UR17",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO124'
  },

  {
    codigo: 'UR19',
    aliases: ['UR19'],
    equipo: "VENTOSA ELECTRICA DE 3 SOPAPAS UR19",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO134'
  },

  {
    codigo: 'UR19',
    aliases: ['UR19'],
    equipo: "VENTOSA ELECTRICA DE 3 SOPAPAS UR19",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO135'
  },

  {
    codigo: 'UR20',
    aliases: ['UR20'],
    equipo: "SIERRA SIN FIN UR20",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO099'
  },

  {
    codigo: 'UR20',
    aliases: ['UR20'],
    equipo: "SIERRA SIN FIN UR20",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO100'
  },

  {
    codigo: 'UR21',
    aliases: ['UR21'],
    equipo: "SIERRA DOBLE CABEZAL UR21",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO087'
  },

  {
    codigo: 'UR21',
    aliases: ['UR21'],
    equipo: "SIERRA DOBLE CABEZAL UR21",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO088'
  },

  {
    codigo: 'ALA02',
    aliases: ['ALA02', 'ALA01', 'ALIMENTADOR DE ALAMBRE'],
    equipo: "ALIMENTADOR DE ALAMBRE",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO206'
  },

  {
    codigo: 'ALA02',
    aliases: ['ALA02', 'ALA01', 'ALIMENTADOR DE ALAMBRE'],
    equipo: "ALIMENTADOR DE ALAMBRE",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO207'
  },

  {
    codigo: 'AU01',
    aliases: ['AU01'],
    equipo: "Auto Volkswagen GOL 1.6 - 9BWCB05W06T109642 - UNF369351 - 2006",
    tipo: 'PREVENTIVO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO238'
  },

  {
    codigo: 'CLA02',
    aliases: ['CLA02', 'CLA01'],
    equipo: "CLAVOS ENKOTEC M101",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO203'
  },

  {
    codigo: 'CLA02',
    aliases: ['CLA02', 'CLA01'],
    equipo: "CLAVOS ENKOTEC M101",
    tipo: 'AUTONOMO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO204'
  },

  {
    codigo: 'CLA02',
    aliases: ['CLA02', 'CLA01'],
    equipo: "CLAVOS ENKOTEC M101",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO205'
  },

  {
    codigo: 'EM02',
    aliases: ['EM02'],
    equipo: "EMPAQUETADORA FEIYU YC-420B",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO211'
  },

  {
    codigo: 'EM02',
    aliases: ['EM02'],
    equipo: "EMPAQUETADORA FEIYU YC-420B",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO212'
  },

  {
    codigo: 'ESP01',
    aliases: ['ESP01'],
    equipo: "ESPIRALADORA ENKOTEC TR01",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO208'
  },

  {
    codigo: 'ESP01',
    aliases: ['ESP01'],
    equipo: "ESPIRALADORA ENKOTEC TR01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO209'
  },

  {
    codigo: 'ESP01',
    aliases: ['ESP01'],
    equipo: "ESPIRALADORA ENKOTEC TR01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO210'
  },

  {
    codigo: 'H08',
    aliases: ['H08'],
    equipo: "Schnell Reta Enderezadora",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO028'
  },

  {
    codigo: 'H08',
    aliases: ['H08'],
    equipo: "Schnell Reta Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO142'
  },

  {
    codigo: 'H08',
    aliases: ['H08'],
    equipo: "Schnell Reta Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO029'
  },

  {
    codigo: 'H08',
    aliases: ['H08'],
    equipo: "Schnell Reta Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO030'
  },

  {
    codigo: 'H08',
    aliases: ['H08'],
    equipo: "Schnell Reta Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO031'
  },

  {
    codigo: 'H09',
    aliases: ['H09'],
    equipo: "MEP BITRONIC 16-2 Enderezadora",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO217'
  },

  {
    codigo: 'H09',
    aliases: ['H09'],
    equipo: "MEP BITRONIC 16-2 Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO218'
  },

  {
    codigo: 'H09',
    aliases: ['H09'],
    equipo: "MEP BITRONIC 16-2 Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO219'
  },

  {
    codigo: 'H09',
    aliases: ['H09'],
    equipo: "MEP BITRONIC 16-2 Enderezadora",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO220'
  },

  {
    codigo: 'MEP02',
    aliases: ['MEP02'],
    equipo: "MALLADORA MEP P-WELD-HA",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO165'
  },

  {
    codigo: 'MEP02',
    aliases: ['MEP02'],
    equipo: "MALLADORA MEP P-WELD-HA",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO147'
  },

  {
    codigo: 'MEP02',
    aliases: ['MEP02'],
    equipo: "MALLADORA MEP P-WELD-HA",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO148'
  },

  {
    codigo: 'MEP02',
    aliases: ['MEP02'],
    equipo: "MALLADORA MEP P-WELD-HA",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO149'
  },

  {
    codigo: 'MEP02',
    aliases: ['MEP02'],
    equipo: "MALLADORA MEP P-WELD-HA",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO150'
  },

  {
    codigo: 'P08',
    aliases: ['P08'],
    equipo: "COMPRESOR SULLAIR 4509",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO190'
  },

  {
    codigo: 'P08',
    aliases: ['P08'],
    equipo: "COMPRESOR SULLAIR 4509",
    tipo: 'PREVENTIVO',
    frecuencia: '2000 HS',
    nro_registro: 'RPMTO159'
  },

  {
    codigo: 'P08',
    aliases: ['P08'],
    equipo: "COMPRESOR SULLAIR 4509",
    tipo: 'PREVENTIVO',
    frecuencia: '8000 HS',
    nro_registro: 'RPMTO158'
  },

  {
    codigo: 'P09',
    aliases: ['P09'],
    equipo: "COMPRESOR SULLAIR 4509",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO190'
  },

  {
    codigo: 'P09',
    aliases: ['P09'],
    equipo: "COMPRESOR SULLAIR 4509",
    tipo: 'PREVENTIVO',
    frecuencia: '2000 HS',
    nro_registro: 'RPMTO159'
  },

  {
    codigo: 'P09',
    aliases: ['P09'],
    equipo: "COMPRESOR SULLAIR 4509",
    tipo: 'PREVENTIVO',
    frecuencia: '8000 HS',
    nro_registro: 'RPMTO158'
  },

  {
    codigo: 'Q03',
    aliases: ['Q03'],
    equipo: "GUILLOTINA Q03",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO041'
  },

  {
    codigo: 'Q03',
    aliases: ['Q03'],
    equipo: "GUILLOTINA Q03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },

  {
    codigo: 'Q03',
    aliases: ['Q03'],
    equipo: "GUILLOTINA Q03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  {
    codigo: 'Q04',
    aliases: ['Q04'],
    equipo: "GUILLOTINA Q04",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO041'
  },

  {
    codigo: 'Q04',
    aliases: ['Q04'],
    equipo: "GUILLOTINA Q04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },

  {
    codigo: 'Q04',
    aliases: ['Q04'],
    equipo: "GUILLOTINA Q04",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  {
    codigo: 'Q07',
    aliases: ['Q07'],
    equipo: "GUILLOTINA Q07",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO041'
  },

  {
    codigo: 'Q07',
    aliases: ['Q07'],
    equipo: "GUILLOTINA Q07",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO042'
  },

  {
    codigo: 'Q07',
    aliases: ['Q07'],
    equipo: "GUILLOTINA Q07",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO043'
  },

  {
    codigo: 'SEC02',
    aliases: ['SEC02'],
    equipo: "SECADOR SULLAIR RF-A-350-NPT-230-1-50-AC",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO230'
  },

  {
    codigo: 'SEC02',
    aliases: ['SEC02'],
    equipo: "SECADOR SULLAIR RF-A-350-NPT-230-1-50-AC",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO231'
  },

  {
    codigo: 'SEC02',
    aliases: ['SEC02'],
    equipo: "SECADOR SULLAIR RF-A-350-NPT-230-1-50-AC",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO232'
  },

  {
    codigo: 'TEJ01',
    aliases: ['TEJ01'],
    equipo: "TEJEDORA TEJ01",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ01',
    aliases: ['TEJ01'],
    equipo: "TEJEDORA TEJ01",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ01',
    aliases: ['TEJ01'],
    equipo: "TEJEDORA TEJ01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ01',
    aliases: ['TEJ01'],
    equipo: "TEJEDORA TEJ01",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ02',
    aliases: ['TEJ02'],
    equipo: "TEJEDORA TEJ02",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ02',
    aliases: ['TEJ02'],
    equipo: "TEJEDORA TEJ02",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ02',
    aliases: ['TEJ02'],
    equipo: "TEJEDORA TEJ02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ02',
    aliases: ['TEJ02'],
    equipo: "TEJEDORA TEJ02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ03',
    aliases: ['TEJ03'],
    equipo: "TEJEDORA TEJ03",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ03',
    aliases: ['TEJ03'],
    equipo: "TEJEDORA TEJ03",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ03',
    aliases: ['TEJ03'],
    equipo: "TEJEDORA TEJ03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ03',
    aliases: ['TEJ03'],
    equipo: "TEJEDORA TEJ03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ04',
    aliases: ['TEJ04'],
    equipo: "TEJEDORA TEJ04",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ04',
    aliases: ['TEJ04'],
    equipo: "TEJEDORA TEJ04",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ04',
    aliases: ['TEJ04'],
    equipo: "TEJEDORA TEJ04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ04',
    aliases: ['TEJ04'],
    equipo: "TEJEDORA TEJ04",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ05',
    aliases: ['TEJ05'],
    equipo: "TEJEDORA TEJ05",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ05',
    aliases: ['TEJ05'],
    equipo: "TEJEDORA TEJ05",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ05',
    aliases: ['TEJ05'],
    equipo: "TEJEDORA TEJ05",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ05',
    aliases: ['TEJ05'],
    equipo: "TEJEDORA TEJ05",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ06',
    aliases: ['TEJ06'],
    equipo: "TEJEDORA TEJ06",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ06',
    aliases: ['TEJ06'],
    equipo: "TEJEDORA TEJ06",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ06',
    aliases: ['TEJ06'],
    equipo: "TEJEDORA TEJ06",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ06',
    aliases: ['TEJ06'],
    equipo: "TEJEDORA TEJ06",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ07',
    aliases: ['TEJ07'],
    equipo: "TEJEDORA TEJ07",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ07',
    aliases: ['TEJ07'],
    equipo: "TEJEDORA TEJ07",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ07',
    aliases: ['TEJ07'],
    equipo: "TEJEDORA TEJ07",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ07',
    aliases: ['TEJ07'],
    equipo: "TEJEDORA TEJ07",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ08',
    aliases: ['TEJ08'],
    equipo: "TEJEDORA TEJ08",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ08',
    aliases: ['TEJ08'],
    equipo: "TEJEDORA TEJ08",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ08',
    aliases: ['TEJ08'],
    equipo: "TEJEDORA TEJ08",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ08',
    aliases: ['TEJ08'],
    equipo: "TEJEDORA TEJ08",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ09',
    aliases: ['TEJ09'],
    equipo: "TEJEDORA TEJ09",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ09',
    aliases: ['TEJ09'],
    equipo: "TEJEDORA TEJ09",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ09',
    aliases: ['TEJ09'],
    equipo: "TEJEDORA TEJ09",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ09',
    aliases: ['TEJ09'],
    equipo: "TEJEDORA TEJ09",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ12',
    aliases: ['TEJ12'],
    equipo: "TEJEDORA TEJ12",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ12',
    aliases: ['TEJ12'],
    equipo: "TEJEDORA TEJ12",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ12',
    aliases: ['TEJ12'],
    equipo: "TEJEDORA TEJ12",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ12',
    aliases: ['TEJ12'],
    equipo: "TEJEDORA TEJ12",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'TEJ13',
    aliases: ['TEJ13'],
    equipo: "TEJEDORA TEJ13",
    tipo: 'AUTONOMO',
    frecuencia: 'QUINCENAL',
    nro_registro: 'RPMTO161'
  },

  {
    codigo: 'TEJ13',
    aliases: ['TEJ13'],
    equipo: "TEJEDORA TEJ13",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO162'
  },

  {
    codigo: 'TEJ13',
    aliases: ['TEJ13'],
    equipo: "TEJEDORA TEJ13",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO163'
  },

  {
    codigo: 'TEJ13',
    aliases: ['TEJ13'],
    equipo: "TEJEDORA TEJ13",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO164'
  },

  {
    codigo: 'G10',
    aliases: ['G10'],
    equipo: "DOBLADORA DE COLUMNAS NEUMATICA",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO228'
  },

  {
    codigo: 'G10',
    aliases: ['G10'],
    equipo: "DOBLADORA DE COLUMNAS NEUMATICA",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO229'
  },

  {
    codigo: 'P10',
    aliases: ['P10'],
    equipo: "COMPRESOR SCHULZ SRP 3030 30 HP",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO038'
  },

  {
    codigo: 'P10',
    aliases: ['P10'],
    equipo: "COMPRESOR SCHULZ SRP 3030 30 HP",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO143'
  },

  {
    codigo: 'T02',
    aliases: ['T02'],
    equipo: "GRUPO ELECTROGENO T02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO052'
  },

  {
    codigo: 'T02',
    aliases: ['T02'],
    equipo: "GRUPO ELECTROGENO T02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO056'
  },

  {
    codigo: 'T03',
    aliases: ['T03'],
    equipo: "GRUPO ELECTROGENO T03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO052'
  },

  {
    codigo: 'T03',
    aliases: ['T03'],
    equipo: "GRUPO ELECTROGENO T03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO056'
  },

  {
    codigo: 'DRUIDS01',
    aliases: ['DRUIDS01', 'DRUIDS'],
    equipo: "Galvanizadora 8 hilos Druids - Nº Serie: 50960",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO200'
  },

  {
    codigo: 'DRUIDS01',
    aliases: ['DRUIDS01', 'DRUIDS'],
    equipo: "Galvanizadora 8 hilos Druids - Nº Serie: 50960",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO199'
  },

  {
    codigo: 'DRUIDS01',
    aliases: ['DRUIDS01', 'DRUIDS'],
    equipo: "Galvanizadora 8 hilos Druids - Nº Serie: 50960",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO198'
  },

  {
    codigo: 'DRUIDS01',
    aliases: ['DRUIDS01', 'DRUIDS'],
    equipo: "Galvanizadora 8 hilos Druids - Nº Serie: 50960",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO197'
  },

  {
    codigo: 'H06',
    aliases: ['H06'],
    equipo: "ENDEREZADORA SCHNELL RETA 12",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO028'
  },

  {
    codigo: 'H06',
    aliases: ['H06'],
    equipo: "ENDEREZADORA SCHNELL RETA 12",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO142'
  },

  {
    codigo: 'H06',
    aliases: ['H06'],
    equipo: "ENDEREZADORA SCHNELL RETA 12",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO029'
  },

  {
    codigo: 'H06',
    aliases: ['H06'],
    equipo: "ENDEREZADORA SCHNELL RETA 12",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO030'
  },

  {
    codigo: 'H06',
    aliases: ['H06'],
    equipo: "ENDEREZADORA SCHNELL RETA 12",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO031'
  },

  {
    codigo: 'HD01',
    aliases: ['HD01', 'HIDROLAVADORA'],
    equipo: "HIDROLAVADORA HD01",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO185'
  },

  {
    codigo: 'HD02',
    aliases: ['HD02', 'HIDROLAVADORA'],
    equipo: "HIDROLAVADORA HD02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO185'
  },

  {
    codigo: 'MEP01',
    aliases: ['MEP01'],
    equipo: "MALLADORA MEP MRP-COMBI",
    tipo: 'AUTONOMO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO165'
  },

  {
    codigo: 'MEP01',
    aliases: ['MEP01'],
    equipo: "MALLADORA MEP MRP-COMBI",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO147'
  },

  {
    codigo: 'MEP01',
    aliases: ['MEP01'],
    equipo: "MALLADORA MEP MRP-COMBI",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO148'
  },

  {
    codigo: 'MEP01',
    aliases: ['MEP01'],
    equipo: "MALLADORA MEP MRP-COMBI",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO149'
  },

  {
    codigo: 'MEP01',
    aliases: ['MEP01'],
    equipo: "MALLADORA MEP MRP-COMBI",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO150'
  },

  {
    codigo: 'P04',
    aliases: ['P04'],
    equipo: "COMPRESOR SULLAIR S ENERGY 5507",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMANAL',
    nro_registro: 'RPMTO190'
  },

  {
    codigo: 'P04',
    aliases: ['P04'],
    equipo: "COMPRESOR SULLAIR S ENERGY 5507",
    tipo: 'PREVENTIVO',
    frecuencia: '2000 HS',
    nro_registro: 'RPMTO159'
  },

  {
    codigo: 'P04',
    aliases: ['P04'],
    equipo: "COMPRESOR SULLAIR S ENERGY 5507",
    tipo: 'PREVENTIVO',
    frecuencia: '8000 HS',
    nro_registro: 'RPMTO158'
  },

  {
    codigo: 'REC01',
    aliases: ['REC01'],
    equipo: "HORNO RECOCIDO ALAMBRE SCHMITZ & APELT",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO182'
  },

  {
    codigo: 'REC01',
    aliases: ['REC01'],
    equipo: "HORNO RECOCIDO ALAMBRE SCHMITZ & APELT",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO183'
  },

  {
    codigo: 'REC01',
    aliases: ['REC01'],
    equipo: "HORNO RECOCIDO ALAMBRE SCHMITZ & APELT",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO184'
  },

  {
    codigo: 'REC02',
    aliases: ['REC02'],
    equipo: "HORNO RECOCIDO ALAMBRE SCHMITZ & APELT",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO182'
  },

  {
    codigo: 'REC02',
    aliases: ['REC02'],
    equipo: "HORNO RECOCIDO ALAMBRE SCHMITZ & APELT",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO183'
  },

  {
    codigo: 'REC02',
    aliases: ['REC02'],
    equipo: "HORNO RECOCIDO ALAMBRE SCHMITZ & APELT",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO184'
  },

  {
    codigo: 'SEC01',
    aliases: ['SEC01'],
    equipo: "SECADOR DE AIRE SULLAIR RD400",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO155'
  },

  {
    codigo: 'SEC01',
    aliases: ['SEC01'],
    equipo: "SECADOR DE AIRE SULLAIR RD400",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO156'
  },

  {
    codigo: 'SEC01',
    aliases: ['SEC01'],
    equipo: "SECADOR DE AIRE SULLAIR RD400",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO157'
  },

  {
    codigo: 'TR02',
    aliases: ['TR02'],
    equipo: "TREFILADORA TR02",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO151'
  },

  {
    codigo: 'TR02',
    aliases: ['TR02'],
    equipo: "TREFILADORA TR02",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO152'
  },

  {
    codigo: 'TR02',
    aliases: ['TR02'],
    equipo: "TREFILADORA TR02",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO153'
  },

  {
    codigo: 'TR02',
    aliases: ['TR02'],
    equipo: "TREFILADORA TR02",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO154'
  },

  {
    codigo: 'TR03',
    aliases: ['TR03'],
    equipo: "TREFILADORA TR03",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO151'
  },

  {
    codigo: 'TR03',
    aliases: ['TR03'],
    equipo: "TREFILADORA TR03",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO152'
  },

  {
    codigo: 'TR03',
    aliases: ['TR03'],
    equipo: "TREFILADORA TR03",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO153'
  },

  {
    codigo: 'TR03',
    aliases: ['TR03'],
    equipo: "TREFILADORA TR03",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO154'
  },

  {
    codigo: 'TR04',
    aliases: ['TR04'],
    equipo: "TREFILADORA TR04",
    tipo: 'PREVENTIVO',
    frecuencia: 'MENSUAL',
    nro_registro: 'RPMTO151'
  },

  {
    codigo: 'TR04',
    aliases: ['TR04'],
    equipo: "TREFILADORA TR04",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nro_registro: 'RPMTO152'
  },

  {
    codigo: 'TR04',
    aliases: ['TR04'],
    equipo: "TREFILADORA TR04",
    tipo: 'PREVENTIVO',
    frecuencia: 'SEMESTRAL',
    nro_registro: 'RPMTO153'
  },

  {
    codigo: 'TR04',
    aliases: ['TR04'],
    equipo: "TREFILADORA TR04",
    tipo: 'PREVENTIVO',
    frecuencia: 'ANUAL',
    nro_registro: 'RPMTO154'
  },

  {
    codigo: 'X100',
    aliases: ['X100'],
    equipo: 'BALANZA CAMIONES 100 TN - PEM 20A.10.2',
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nombre_tarea: 'Contrastación trimestral',
    nro_registro: 'RPCMC004'
  },

  {
    codigo: 'X101',
    aliases: ['X101'],
    equipo: "BASCULA CAMIONES DATTA 100 TN",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nombre_tarea: 'Contrastación trimestral',
    nro_registro: 'RPCMC004'
  },

  {
    codigo: 'X102',
    aliases: ['X102'],
    equipo: "BASCULA CAMIONES GAMA 80TN - D2002E",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nombre_tarea: 'Contrastación trimestral',
    nro_registro: 'RPCMC004'
  },

  {
    codigo: 'X103',
    aliases: ['X103'],
    equipo: "BASCULA CAMIONES DATTA 80 TN",
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nombre_tarea: 'Contrastación trimestral',
    nro_registro: 'RPCMC004'
  },

  // BALANZAS (Todas las balanzas de todas las plantas tienen Contrastación trimestral - RPCMC001)
  ...[
    'X03', 'X04', 'X05', 'X06', 'X07', 'X08', 'X09', 'X10',
    'X11', 'X12', 'X13', 'X14', 'X15', 'X16', 'X17', 'X18', 'X21', 'X22', 'X23', 'X24', 'X25',
    'X26', 'X27', 'X28', 'X29', 'X30', 'X31', 'X32', 'X33', 'X34', 'X35', 'X36', 'X37',
    'X38', 'X39', 'X40', 'X41', 'X42', 'X43', 'X44', 'X47', 'X48', 'X49', 'X50', 'X51',
    'X53', 'X54', 'X55', 'X56', 'X57', 'X58', 'X59', 'X60',
    'XB01', 'XB2', 'XN3N', 'XN3S', 'XN4S', 'XSR1', 'XSR2', 'XUR01'
  ].map(cod => ({
    codigo: cod,
    aliases: [cod],
    equipo: `BALANZA ${cod}`,
    tipo: 'PREVENTIVO',
    frecuencia: 'TRIMESTRAL',
    nombre_tarea: 'Contrastación trimestral',
    nro_registro: 'RPCMC001'
  }))
];

/**
 * Detecta si el string hace referencia a una balanza o báscula
 */
export function isBalanzaMachine(machineStr) {
  if (!machineStr || typeof machineStr !== 'string') return false;
  const strUpper = machineStr.trim().toUpperCase();
  if (strUpper.includes('BALANZA') || strUpper.includes('BASCULA') || strUpper.includes('BÁSCULA')) {
    return true;
  }
  // Detectar códigos que empiezan con X (ej. X38, X39, X01, etc.)
  const matchX = strUpper.match(/\bX[A-Z0-9]+\b/);
  if (matchX) return true;
  return false;
}

/**
 * Normaliza y extrae el código o coincidencia en el catálogo para un nombre o código de máquina
 */
export function getMachineCode(machineStr) {
  if (!machineStr || typeof machineStr !== 'string') return null;
  const strUpper = machineStr.trim().toUpperCase();

  // 1. Coincidencia exacta o inicio de cadena con separador (ej: "FL02 - Flejadora")
  for (const item of MANTENIMIENTO_CATALOGO) {
    for (const alias of item.aliases) {
      const aliasUpper = alias.toUpperCase();
      if (strUpper === aliasUpper) return item.codigo;
      if (strUpper.startsWith(aliasUpper + ' ') || 
          strUpper.startsWith(aliasUpper + '-') || 
          strUpper.startsWith(aliasUpper + ':')) {
        return item.codigo;
      }
    }
  }

  // 2. Coincidencia por palabra contenida
  for (const item of MANTENIMIENTO_CATALOGO) {
    for (const alias of item.aliases) {
      const regex = new RegExp(`\\b${alias.toUpperCase()}\\b`);
      if (regex.test(strUpper)) {
        return item.codigo;
      }
    }
  }

  // 3. Si es una balanza no explícitamente listada, extraer su código o usar código genérico de balanza
  if (isBalanzaMachine(machineStr)) {
    const matchX = strUpper.match(/\bX[A-Z0-9]+\b/);
    if (matchX) {
      return matchX[0];
    }
    return 'BALANZA';
  }

  return null;
}

/**
 * Verifica si una máquina está registrada en el catálogo de mantenimientos
 */
export function isMachineInCatalogo(machineStr) {
  return getMachineCode(machineStr) !== null;
}

/**
 * Obtiene los mantenimientos definidos para una máquina, opcionalmente filtrados por tipo ('PREVENTIVO' o 'AUTONOMO')
 */
export function getMantenimientosForMachine(machineStr, tipo = null) {
  const code = getMachineCode(machineStr);
  if (!code) {
    if (isBalanzaMachine(machineStr)) {
      if (tipo && tipo.toUpperCase() === 'AUTONOMO') return [];
      return [{
        codigo: 'BALANZA',
        aliases: ['BALANZA'],
        equipo: machineStr || 'BALANZA',
        tipo: 'PREVENTIVO',
        frecuencia: 'TRIMESTRAL',
        nombre_tarea: 'Contrastación trimestral',
        nro_registro: 'RPCMC001'
      }];
    }
    return [];
  }

  const items = MANTENIMIENTO_CATALOGO.filter(item => {
    if (item.codigo !== code) return false;
    if (tipo && item.tipo !== tipo.toUpperCase()) return false;
    return true;
  });

  if (items.length === 0 && isBalanzaMachine(machineStr)) {
    if (tipo && tipo.toUpperCase() === 'AUTONOMO') return [];
    return [{
      codigo: code,
      aliases: [code],
      equipo: machineStr || `BALANZA ${code}`,
      tipo: 'PREVENTIVO',
      frecuencia: 'TRIMESTRAL',
      nombre_tarea: 'Contrastación trimestral',
      nro_registro: 'RPCMC001'
    }];
  }

  return items;
}

/**
 * Obtiene las opciones de Preventivo para el desplegable del Operario
 * Formato: "Preventivo [Frecuencia] ([Registro])" o "Preventivo Contrastación trimestral (RPCMC001)"
 */
export function getPreventivoOptionsForOperario(machineStr) {
  const preventivos = getMantenimientosForMachine(machineStr, 'PREVENTIVO');
  if (!preventivos || preventivos.length === 0) return [];

  return preventivos.map(p => {
    if (p.nombre_tarea) {
      return `Preventivo - ${p.nombre_tarea} (${p.nro_registro})`;
    }
    const frecLabel = p.frecuencia.charAt(0).toUpperCase() + p.frecuencia.slice(1).toLowerCase();
    return `Preventivo ${frecLabel} (${p.nro_registro})`;
  });
}

/**
 * Obtiene el número de registro RPMTO o RPCMC exacto para una máquina, tipo y frecuencia
 */
export function getRegistroMantenimiento(machineStr, tipo, frecuencia) {
  const mantenimientos = getMantenimientosForMachine(machineStr, tipo);
  if (!mantenimientos || mantenimientos.length === 0) return null;

  if (!frecuencia) {
    return mantenimientos[0]?.nro_registro || null;
  }

  const frecUpper = frecuencia.trim().toUpperCase();
  const match = mantenimientos.find(m => m.frecuencia.toUpperCase() === frecUpper);
  if (match) return match.nro_registro;

  return mantenimientos[0]?.nro_registro || null;
}


