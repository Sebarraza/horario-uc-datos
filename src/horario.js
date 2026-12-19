/*
=====================================================================
  PROPÓSITO
  - Calcular cómo se ve la semana a partir de los ramos elegidos,
    usando los módulos de la UC.

  DESCRIPCIÓN
  - Separa las clases semanales de las pruebas.
  - Ubica cada clase en los módulos y días que ocupa.
  - Clasifica cada clase por tipo (cátedra, ayudantía, etc.) para
    pintarla con su color.
  - Detecta los topes de horario por módulo.
=====================================================================
*/
import { sinTildes } from "./datos.js";

export const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const DIAS_COMPLETOS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];
export const MESES_CORTOS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic"
];

// Módulos horarios de la UC
export const MODULOS = [
  { numero: 1, inicio: "0820", fin: "0930" },
  { numero: 2, inicio: "0940", fin: "1050" },
  { numero: 3, inicio: "1100", fin: "1210" },
  { numero: 4, inicio: "1220", fin: "1330" },
  { numero: 5, inicio: "1450", fin: "1600" },
  { numero: 6, inicio: "1610", fin: "1720" },
  { numero: 7, inicio: "1730", fin: "1840" },
  { numero: 8, inicio: "1850", fin: "2000" },
  { numero: 9, inicio: "2010", fin: "2120" }
];

// Tipos de clase en el mismo orden que la leyenda de la UC
export const TIPOS = [
  { clave: "catedra", nombre: "Cátedra" },
  { clave: "ayudantia", nombre: "Ayudantía" },
  { clave: "laboratorio", nombre: "Laboratorio" },
  { clave: "terreno", nombre: "Terreno" },
  { clave: "taller", nombre: "Taller" },
  { clave: "practica", nombre: "Práctica" },
  { clave: "tesis", nombre: "Tesis" },
  { clave: "otro", nombre: "Otro" }
];

export function aMinutos(hora) {
  if (!hora) {
    return null;
  }
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(2, 4));
}

export function formatoHora(hora) {
  if (!hora) {
    return "";
  }
  return hora.slice(0, 2) + ":" + hora.slice(2, 4);
}

export function esEvaluacion(bloque) {
  // Los horarios guardados antes traían un código de tipo; los nuevos, solo el nombre
  if (/^(EXAM|INT)/.test(bloque.tipo ?? "")) {
    return true;
  }
  return /exam|interrog|prueba/i.test(bloque.tipoNombre ?? "");
}

export function categoriaTipo(tipoNombre) {
  const texto = sinTildes(tipoNombre ?? "");
  const claves = ["catedra", "ayudantia", "laboratorio", "terreno", "taller", "practica", "tesis"];
  for (const clave of claves) {
    if (texto.startsWith(clave)) {
      return clave;
    }
  }
  return "otro";
}

export function bloquesSemanales(seccion) {
  return seccion.bloques.filter(function (b) {
    return !esEvaluacion(b) && b.inicio && b.fin && b.dias.length > 0;
  });
}

export function resumenBloques(seccion) {
  const lineas = [];
  for (const b of bloquesSemanales(seccion)) {
    const dias = b.dias.map(function (d) { return DIAS[d] || "Dom"; }).join(", ");
    lineas.push(b.tipoNombre + ": " + dias + " " + formatoHora(b.inicio) + "–" + formatoHora(b.fin));
  }
  if (lineas.length === 0) {
    lineas.push("Sin horario publicado todavía");
  }
  return lineas;
}

export function armarCeldas(lista, vistaPrevia) {
  // celdas[módulo][día] guarda las clases que caen en ese cuadro
  const celdas = MODULOS.map(function () {
    return DIAS.map(function () { return []; });
  });

  const secciones = lista.slice();
  let vista = null;
  const yaElegida = vistaPrevia && lista.some(function (s) { return s.nrc === vistaPrevia.nrc; });
  if (vistaPrevia && !yaElegida) {
    vista = vistaPrevia;
    secciones.push(vista);
  }

  for (const s of secciones) {
    for (const b of bloquesSemanales(s)) {
      const inicio = aMinutos(b.inicio);
      const fin = aMinutos(b.fin);
      for (const d of b.dias) {
        if (d > 5) {
          continue;
        }
        MODULOS.forEach(function (modulo, m) {
          const pisaModulo = inicio < aMinutos(modulo.fin) && fin > aMinutos(modulo.inicio);
          const repetida = celdas[m][d].some(function (e) { return e.seccion.nrc === s.nrc && e.bloque === b; });
          if (pisaModulo && !repetida) {
            celdas[m][d].push({
              seccion: s,
              bloque: b,
              categoria: categoriaTipo(b.tipoNombre),
              esVista: s === vista,
              tope: false
            });
          }
        });
      }
    }
  }

  // Un tope es un cuadro con clases de dos secciones distintas
  const topes = [];
  celdas.forEach(function (fila, m) {
    fila.forEach(function (celda, d) {
      const reales = new Set();
      for (const e of celda) {
        if (!e.esVista) {
          reales.add(e.seccion.nrc);
        }
      }
      const distintas = new Set(celda.map(function (e) { return e.seccion.nrc; }));
      for (const e of celda) {
        // La sección en vista previa solo se marca a sí misma, no a los ramos ya elegidos
        if (e.esVista) {
          e.tope = distintas.size > 1;
        } else {
          e.tope = reales.size > 1;
        }
      }
      if (reales.size > 1) {
        const siglas = [];
        for (const e of celda) {
          if (!e.esVista) {
            siglas.push(e.seccion.sigla + "-" + e.seccion.seccion);
          }
        }
        topes.push({ dia: d, modulo: MODULOS[m].numero, siglas: siglas });
      }
    });
  });

  return { celdas: celdas, topes: topes };
}

function dosDigitos(n) {
  return String(n).padStart(2, "0");
}

export function claveFecha(anio, mes, dia) {
  return anio + "-" + dosDigitos(mes) + "-" + dosDigitos(dia);
}

// Convierte "YYYY-MM-DD" a fecha local sin desfases de zona horaria
export function parsearFechaISO(texto) {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return null;
  }
  const partes = texto.split("-").map(Number);
  const anio = partes[0];
  const mes = partes[1];
  const dia = partes[2];
  const fecha = new Date(anio, mes - 1, dia);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) {
    return null;
  }
  // 0 = lunes ... 6 = domingo
  const diaSemana = (fecha.getDay() + 6) % 7;
  return { anio: anio, mes: mes, dia: dia, diaSemana: diaSemana, fecha: fecha, clave: texto };
}

function fechaExactaEvaluacion(bloque) {
  if (!bloque.fechaInicio || bloque.fechaInicio !== bloque.fechaFin) {
    return null;
  }
  return parsearFechaISO(bloque.fechaInicio);
}

function etiquetaEvaluacion(tipoNombre) {
  const texto = sinTildes(tipoNombre ?? "");
  const matchInt = texto.match(/interrogacion\s*(\d+)/);
  if (matchInt) {
    return "I" + matchInt[1];
  }
  if (texto.includes("exam")) {
    return "EX";
  }
  return tipoNombre || "Prueba";
}

function inicioDeSemana(fecha) {
  const diaSemana = (fecha.getDay() + 6) % 7;
  const lunes = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - diaSemana);
  const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
  return { lunes: lunes, domingo: domingo };
}

function tituloSemana(lunes, domingo) {
  const mesLunes = MESES_CORTOS[lunes.getMonth()];
  const mesDomingo = MESES_CORTOS[domingo.getMonth()];
  if (lunes.getMonth() === domingo.getMonth()) {
    return "Semana del " + lunes.getDate() + " al " + domingo.getDate() + " " + mesLunes;
  }
  return "Semana del " + lunes.getDate() + " " + mesLunes + " al " + domingo.getDate() + " " + mesDomingo;
}

// Reúne evaluaciones con fecha exacta (para mini calendario y vista semanal) y las pendientes
export function recopilarEvaluaciones(lista) {
  const fechadas = [];
  const sinFecha = [];

  for (const s of lista) {
    const pruebas = s.bloques.filter(esEvaluacion);
    pruebas.forEach(function (b, idx) {
      const parsed = fechaExactaEvaluacion(b);
      if (parsed) {
        fechadas.push({
          id: s.nrc + "-" + idx + "-" + parsed.clave,
          seccion: s,
          bloque: b,
          fecha: parsed.clave,
          anio: parsed.anio,
          mes: parsed.mes,
          dia: parsed.dia,
          diaSemana: parsed.diaSemana,
          date: parsed.fecha,
          corta: etiquetaEvaluacion(b.tipoNombre),
          esExamen: /exam/i.test(b.tipoNombre ?? ""),
          mismoDia: false,
          topeHorario: false
        });
      } else {
        sinFecha.push({
          id: s.nrc + "-" + idx + "-sf",
          seccion: s,
          bloque: b,
          corta: etiquetaEvaluacion(b.tipoNombre)
        });
      }
    });
  }

  fechadas.sort(function (a, b) {
    if (a.fecha !== b.fecha) {
      return a.fecha.localeCompare(b.fecha);
    }
    const horaA = a.bloque.inicio || "9999";
    const horaB = b.bloque.inicio || "9999";
    if (horaA !== horaB) {
      return horaA.localeCompare(horaB);
    }
    return a.seccion.sigla.localeCompare(b.seccion.sigla);
  });

  const porFecha = {};
  for (const ev of fechadas) {
    if (!porFecha[ev.fecha]) {
      porFecha[ev.fecha] = [];
    }
    porFecha[ev.fecha].push(ev);
  }

  // Detecta días con más de una evaluación y choques horarios exactos
  let totalTopes = 0;
  for (const fecha of Object.keys(porFecha)) {
    const delDia = porFecha[fecha];
    const cursosDistintos = new Set(delDia.map(function (e) { return e.seccion.nrc; }));
    if (cursosDistintos.size > 1) {
      for (const e of delDia) {
        e.mismoDia = true;
      }
      for (let i = 0; i < delDia.length; i++) {
        for (let j = i + 1; j < delDia.length; j++) {
          const a = delDia[i];
          const b = delDia[j];
          if (a.seccion.nrc === b.seccion.nrc) {
            continue;
          }
          const iniA = aMinutos(a.bloque.inicio);
          const finA = aMinutos(a.bloque.fin);
          const iniB = aMinutos(b.bloque.inicio);
          const finB = aMinutos(b.bloque.fin);
          if (iniA !== null && finA !== null && iniB !== null && finB !== null) {
            if (iniA < finB && finA > iniB) {
              a.topeHorario = true;
              b.topeHorario = true;
              totalTopes++;
            }
          }
        }
      }
    }
  }

  // Agrupa por semana (lunes a domingo)
  const mapaSemanas = new Map();
  for (const ev of fechadas) {
    const { lunes, domingo } = inicioDeSemana(ev.date);
    const clave = claveFecha(lunes.getFullYear(), lunes.getMonth() + 1, lunes.getDate());
    if (!mapaSemanas.has(clave)) {
      mapaSemanas.set(clave, {
        clave: clave,
        titulo: tituloSemana(lunes, domingo),
        mesInicio: lunes.getMonth() + 1,
        anioInicio: lunes.getFullYear(),
        mesFin: domingo.getMonth() + 1,
        anioFin: domingo.getFullYear(),
        evaluaciones: []
      });
    }
    mapaSemanas.get(clave).evaluaciones.push(ev);
  }

  // Meses con evaluaciones para navegar rápido en el mini calendario
  const mapaMeses = new Map();
  for (const ev of fechadas) {
    const claveMes = ev.anio + "-" + dosDigitos(ev.mes);
    if (!mapaMeses.has(claveMes)) {
      mapaMeses.set(claveMes, {
        clave: claveMes,
        anio: ev.anio,
        mes: ev.mes,
        nombreCorto: MESES_CORTOS[ev.mes - 1],
        cantidad: 0
      });
    }
    mapaMeses.get(claveMes).cantidad++;
  }

  return {
    fechadas: fechadas,
    sinFecha: sinFecha,
    porFecha: porFecha,
    semanas: Array.from(mapaSemanas.values()),
    meses: Array.from(mapaMeses.values()),
    totalTopes: totalTopes
  };
}

// Genera las celdas (lunes a domingo) para dibujar un mes en el mini calendario
export function celdasDelMes(anio, mes) {
  const primero = new Date(anio, mes - 1, 1);
  const diasEnMes = new Date(anio, mes, 0).getDate();
  const offsetInicio = (primero.getDay() + 6) % 7;
  const celdas = [];

  for (let i = 0; i < offsetInicio; i++) {
    celdas.push(null);
  }
  for (let dia = 1; dia <= diasEnMes; dia++) {
    celdas.push({
      dia: dia,
      clave: claveFecha(anio, mes, dia)
    });
  }
  while (celdas.length % 7 !== 0) {
    celdas.push(null);
  }
  return celdas;
}

// Genera las semanas (filas de lunes a domingo) para dibujar un mes en el calendario
export function semanasDelMes(anio, mes) {
  const celdas = celdasDelMes(anio, mes);
  const filas = [];
  for (let i = 0; i < celdas.length; i += 7) {
    filas.push(celdas.slice(i, i + 7));
  }
  return filas;
}

// Devuelve todos los meses continuos desde la primera hasta la última evaluación fechada
export function rangoMesesEvaluaciones(fechadas) {
  if (!fechadas || fechadas.length === 0) {
    return [];
  }
  const primero = fechadas[0];
  const ultimo = fechadas[fechadas.length - 1];
  const resultado = [];
  let anio = primero.anio;
  let mes = primero.mes;

  while (anio < ultimo.anio || (anio === ultimo.anio && mes <= ultimo.mes)) {
    resultado.push({
      clave: anio + "-" + dosDigitos(mes),
      anio: anio,
      mes: mes
    });
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
  return resultado;
}

function escaparICS(texto) {
  return String(texto ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// Genera el contenido de un archivo .ics (iCalendar) con las evaluaciones fechadas
export function generarICS(fechadas) {
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BuscaCursos Zero//Calendario de Evaluaciones UC//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH"
  ];

  const ahora = new Date();
  const sello =
    ahora.getUTCFullYear() +
    dosDigitos(ahora.getUTCMonth() + 1) +
    dosDigitos(ahora.getUTCDate()) +
    "T" +
    dosDigitos(ahora.getUTCHours()) +
    dosDigitos(ahora.getUTCMinutes()) +
    dosDigitos(ahora.getUTCSeconds()) +
    "Z";

  for (const ev of fechadas) {
    const fechaSinGuion = ev.fecha.replace(/-/g, "");
    const resumen = ev.corta + " " + ev.seccion.sigla + "-" + ev.seccion.seccion + " — " + ev.seccion.nombre;
    const descripcion = ev.bloque.tipoNombre + " de " + ev.seccion.nombre + " (NRC " + ev.seccion.nrc + ")";

    lineas.push("BEGIN:VEVENT");
    lineas.push("UID:" + ev.id + "@horario-uc");
    lineas.push("DTSTAMP:" + sello);
    if (ev.bloque.inicio && ev.bloque.fin) {
      lineas.push("DTSTART;TZID=America/Santiago:" + fechaSinGuion + "T" + ev.bloque.inicio + "00");
      lineas.push("DTEND;TZID=America/Santiago:" + fechaSinGuion + "T" + ev.bloque.fin + "00");
    } else {
      const siguiente = new Date(ev.anio, ev.mes - 1, ev.dia + 1);
      const finDia =
        siguiente.getFullYear() +
        dosDigitos(siguiente.getMonth() + 1) +
        dosDigitos(siguiente.getDate());
      lineas.push("DTSTART;VALUE=DATE:" + fechaSinGuion);
      lineas.push("DTEND;VALUE=DATE:" + finDia);
    }
    lineas.push("SUMMARY:" + escaparICS(resumen));
    lineas.push("DESCRIPTION:" + escaparICS(descripcion));
    if (ev.bloque.sala) {
      lineas.push("LOCATION:" + escaparICS(ev.bloque.sala));
    }
    lineas.push("END:VEVENT");
  }

  lineas.push("END:VCALENDAR");
  return lineas.join("\r\n");
}

// =====================================================================
//  HORARIO EN CONJUNTO (MÚLTIPLES INTEGRANTES)
// =====================================================================

export function inicialesNombre(nombre) {
  const partes = (nombre || "?").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return "?";
  }
  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }
  return (partes[0][0] + partes[1][0]).toUpperCase();
}

// Devuelve los pares [moduloIdx, diaIdx] que pisa una sección en la semana
function celdasDeSeccion(seccion) {
  const ocupadas = [];
  const vistas = new Set();
  for (const b of bloquesSemanales(seccion)) {
    const inicio = aMinutos(b.inicio);
    const fin = aMinutos(b.fin);
    for (const d of b.dias) {
      if (d > 5) {
        continue;
      }
      MODULOS.forEach(function (modulo, m) {
        if (inicio < aMinutos(modulo.fin) && fin > aMinutos(modulo.inicio)) {
          const clave = m + "-" + d;
          if (!vistas.has(clave)) {
            vistas.add(clave);
            ocupadas.push([m, d]);
          }
        }
      });
    }
  }
  return ocupadas;
}

// Arma la grilla semanal combinando varios integrantes, agrupando ramos en común
export function armarCeldasGrupo(participantes, vistaPrevia) {
  const celdas = MODULOS.map(function () {
    return DIAS.map(function () { return []; });
  });

  // 1. Agrega clases reales de cada integrante, agrupando el mismo NRC en una sola tarjeta
  for (const persona of participantes) {
    const dueno = {
      id: persona.id,
      nombre: persona.nombre,
      color: persona.color,
      esYo: persona.esYo
    };
    for (const s of persona.secciones) {
      for (const b of bloquesSemanales(s)) {
        const inicio = aMinutos(b.inicio);
        const fin = aMinutos(b.fin);
        for (const d of b.dias) {
          if (d > 5) {
            continue;
          }
          MODULOS.forEach(function (modulo, m) {
            const pisaModulo = inicio < aMinutos(modulo.fin) && fin > aMinutos(modulo.inicio);
            if (!pisaModulo) {
              return;
            }
            const existente = celdas[m][d].find(function (e) {
              return !e.esVista && e.seccion.nrc === s.nrc && e.bloque.tipoNombre === b.tipoNombre && e.bloque.inicio === b.inicio;
            });
            if (existente) {
              const yaEsta = existente.duenos.some(function (x) { return x.id === dueno.id; });
              if (!yaEsta) {
                existente.duenos.push(dueno);
              }
            } else {
              celdas[m][d].push({
                seccion: s,
                bloque: b,
                categoria: categoriaTipo(b.tipoNombre),
                duenos: [dueno],
                enComun: false,
                todos: false,
                esVista: false,
                tope: false
              });
            }
          });
        }
      }
    }
  }

  // 2. Marca ramos en común, detecta topes por persona y calcula bloques libres para todos
  const topes = [];
  const libres = MODULOS.map(function () {
    return DIAS.map(function () { return false; });
  });

  celdas.forEach(function (fila, m) {
    fila.forEach(function (celda, d) {
      libres[m][d] = celda.length === 0;

      // Topes reales: una misma persona con 2+ NRCs distintos en el mismo bloque
      const nrcsPorPersona = new Map();
      const siglasPorPersona = new Map();
      for (const e of celda) {
        e.enComun = e.duenos.length > 1;
        e.todos = participantes.length > 1 && e.duenos.length === participantes.length;
        for (const dueno of e.duenos) {
          if (!nrcsPorPersona.has(dueno.id)) {
            nrcsPorPersona.set(dueno.id, new Set());
            siglasPorPersona.set(dueno.id, { nombre: dueno.nombre, siglas: [] });
          }
          if (!nrcsPorPersona.get(dueno.id).has(e.seccion.nrc)) {
            nrcsPorPersona.get(dueno.id).add(e.seccion.nrc);
            siglasPorPersona.get(dueno.id).siglas.push(e.seccion.sigla + "-" + e.seccion.seccion);
          }
        }
      }

      const personasConTope = new Set();
      for (const [personaId, conjunto] of nrcsPorPersona.entries()) {
        if (conjunto.size > 1) {
          personasConTope.add(personaId);
          const info = siglasPorPersona.get(personaId);
          topes.push({
            dia: d,
            modulo: MODULOS[m].numero,
            persona: info.nombre,
            siglas: info.siglas
          });
        }
      }

      for (const e of celda) {
        e.tope = e.duenos.some(function (dueno) { return personasConTope.has(dueno.id); });
      }
    });
  });

  // 3. Agrega vista previa del buscador y marca si choca con alguien del grupo
  if (vistaPrevia) {
    const yaEnTodos = participantes.length > 0 && participantes.every(function (p) {
      return p.secciones.some(function (s) { return s.nrc === vistaPrevia.nrc; });
    });
    if (!yaEnTodos) {
      for (const b of bloquesSemanales(vistaPrevia)) {
        const inicio = aMinutos(b.inicio);
        const fin = aMinutos(b.fin);
        for (const d of b.dias) {
          if (d > 5) {
            continue;
          }
          MODULOS.forEach(function (modulo, m) {
            const pisaModulo = inicio < aMinutos(modulo.fin) && fin > aMinutos(modulo.inicio);
            const repetida = celdas[m][d].some(function (e) { return e.esVista && e.bloque === b; });
            if (pisaModulo && !repetida) {
              const choca = celdas[m][d].some(function (e) {
                return !e.esVista && e.seccion.nrc !== vistaPrevia.nrc;
              });
              celdas[m][d].push({
                seccion: vistaPrevia,
                bloque: b,
                categoria: categoriaTipo(b.tipoNombre),
                duenos: [],
                enComun: false,
                todos: false,
                esVista: true,
                tope: choca
              });
            }
          });
        }
      }
    }
  }

  // 4. Recopila ramos compartidos (mismo NRC en 2+ integrantes visibles)
  const porNrc = new Map();
  for (const persona of participantes) {
    const dueno = {
      id: persona.id,
      nombre: persona.nombre,
      color: persona.color,
      esYo: persona.esYo
    };
    for (const s of persona.secciones) {
      if (!porNrc.has(s.nrc)) {
        porNrc.set(s.nrc, { seccion: s, duenos: [] });
      }
      porNrc.get(s.nrc).duenos.push(dueno);
    }
  }
  const ramosComunes = Array.from(porNrc.values())
    .filter(function (item) { return item.duenos.length >= 2; })
    .sort(function (a, b) { return a.seccion.sigla.localeCompare(b.seccion.sigla); });

  return { celdas: celdas, topes: topes, libres: libres, ramosComunes: ramosComunes };
}

// Precalcula qué celdas ocupa cada persona para evaluar rápido topes en el buscador
export function crearMapaOcupacion(participantes) {
  return participantes.map(function (persona) {
    const celdas = new Map(); // "m-d" -> Set(sigla)
    const nrcs = new Set();
    for (const s of persona.secciones) {
      nrcs.add(s.nrc);
      for (const [m, d] of celdasDeSeccion(s)) {
        const clave = m + "-" + d;
        if (!celdas.has(clave)) {
          celdas.set(clave, new Set());
        }
        celdas.get(clave).add(s.sigla);
      }
    }
    return {
      id: persona.id,
      nombre: persona.nombre,
      color: persona.color,
      esYo: persona.esYo,
      celdas: celdas,
      nrcs: nrcs
    };
  });
}

// Evalúa una sección frente al mapa de ocupación (sirve tanto solo como en grupo)
export function evaluarSeccionEnGrupo(seccion, mapaOcupacion) {
  const yaLaTienen = [];
  const topesCon = [];
  const celdasSeccion = celdasDeSeccion(seccion);

  for (const persona of mapaOcupacion) {
    if (persona.nrcs.has(seccion.nrc)) {
      yaLaTienen.push(persona);
      continue;
    }
    let choca = false;
    for (const [m, d] of celdasSeccion) {
      const siglasEnCelda = persona.celdas.get(m + "-" + d);
      if (siglasEnCelda) {
        // Si solo está la misma sigla, al agregar esta sección se reemplaza la anterior
        for (const sigla of siglasEnCelda) {
          if (sigla !== seccion.sigla) {
            choca = true;
            break;
          }
        }
      }
      if (choca) {
        break;
      }
    }
    if (choca) {
      topesCon.push(persona);
    }
  }

  return {
    sinTope: topesCon.length === 0,
    topesCon: topesCon,
    yaLaTienen: yaLaTienen
  };
}
