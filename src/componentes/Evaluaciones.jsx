/*
=====================================================================
  PROPÓSITO
  - Mostrar un resumen compacto de las evaluaciones en la tarjeta
    "Mis evaluaciones" y abrir el calendario mensual completo en un
    cuadro modal (con exportación a iCalendar .ics).

  DESCRIPCIÓN
  - En la tarjeta principal agrupa las pruebas por ramo mostrando su
    fecha exacta (si está publicada) y un botón "Ver calendario completo".
  - Al abrir el calendario completo, dibuja todos los meses continuos
    desde la primera hasta la última evaluación fechada, con las
    semanas de lunes a domingo y cada prueba en su día.
  - Al tocar una evaluación muestra su detalle completo (nombre del
    ramo, hora, sala y aviso de tope si coincide con otra).
  - Permite descargar un archivo .ics para Google Calendar / Apple Calendar.
=====================================================================
*/
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DIAS_LARGOS,
  MESES,
  MESES_CORTOS,
  esEvaluacion,
  formatoHora,
  generarICS,
  parsearFechaISO,
  rangoMesesEvaluaciones,
  recopilarEvaluaciones,
  semanasDelMes
} from "../horario.js";
import { IconoQuitar } from "./Iconos.jsx";

const DIAS_CAL = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

function capitalizar(texto) {
  if (!texto) {
    return "";
  }
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function textoCuandoPrueba(b) {
  const tieneExacta = b.fechaInicio && b.fechaInicio === b.fechaFin;
  const parsed = tieneExacta ? parsearFechaISO(b.fechaInicio) : null;
  let cuando = "";
  if (parsed) {
    cuando = DIAS_LARGOS[parsed.diaSemana].slice(0, 3) + " " + parsed.dia + " " + MESES_CORTOS[parsed.mes - 1];
  } else {
    cuando = b.dias.map(function (d) { return DIAS_LARGOS[d]; }).join(", ");
    if (!cuando) {
      cuando = "fecha por publicar";
    }
  }
  if (b.inicio && b.fin) {
    cuando += ", " + formatoHora(b.inicio) + "–" + formatoHora(b.fin);
  }
  return cuando;
}

function ModalCalendario({ datos, meses, modoGrupo, alCerrar, alExportar }) {
  const dialogo = useRef(null);
  const [seleccionada, setSeleccionada] = useState(null);

  useEffect(function () {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) {
      elemento.showModal();
    }
  }, []);

  const activa = useMemo(function () {
    if (!seleccionada) {
      return null;
    }
    return datos.fechadas.find(function (ev) { return ev.id === seleccionada; }) || null;
  }, [seleccionada, datos.fechadas]);

  function alTocar(evento) {
    if (evento.target === dialogo.current) {
      alCerrar();
    }
  }

  return (
    <dialog
      ref={dialogo}
      className="dialogo-calendario"
      onClose={alCerrar}
      onClick={alTocar}
      aria-labelledby="titulo-calendario"
    >
      <div className="dialogo-cuerpo">
        <div className="dialogo-cabecera">
          <div className="dialogo-titulo-grupo">
            <h2 id="titulo-calendario">
              {modoGrupo ? "Calendario de evaluaciones del grupo" : "Calendario de evaluaciones"}
            </h2>
            {datos.totalTopes > 0 ? (
              <span className="insignia-tope">
                {datos.totalTopes === 1 ? "1 tope" : datos.totalTopes + " topes"}
              </span>
            ) : (
              <span className="total">
                {datos.fechadas.length === 1 ? "1 evaluación" : datos.fechadas.length + " evaluaciones"}
              </span>
            )}
          </div>
          <button type="button" className="boton-icono" onClick={alCerrar} aria-label="Cerrar calendario">
            <IconoQuitar />
          </button>
        </div>

        {activa && (
          <div className={"eval-detalle-barra" + (activa.topeHorario ? " tope" : "")}>
            <div className="eval-detalle-texto">
              <strong>
                {activa.corta} {activa.seccion.sigla}-{activa.seccion.seccion}
              </strong>
              {" — "}
              {activa.seccion.nombre}
              <span className="eval-detalle-meta">
                {capitalizar(DIAS_LARGOS[activa.diaSemana])} {activa.dia} de {MESES[activa.mes - 1]}
                {activa.bloque.inicio && activa.bloque.fin
                  ? " · " + formatoHora(activa.bloque.inicio) + "–" + formatoHora(activa.bloque.fin)
                  : ""}
                {activa.bloque.sala ? " · Sala " + activa.bloque.sala : ""}
                {activa.topeHorario ? " · Tope de horario" : activa.mismoDia ? " · Coincide el mismo día" : ""}
              </span>
            </div>
            <button
              type="button"
              className="eval-detalle-cerrar"
              aria-label="Cerrar detalle"
              onClick={function () { setSeleccionada(null); }}
            >
              ×
            </button>
          </div>
        )}

        <div className="cal-semestre">
          {meses.map(function (m) {
            const semanas = semanasDelMes(m.anio, m.mes);
            return (
              <section key={m.clave} className="cal-mes" aria-label={capitalizar(MESES[m.mes - 1]) + " " + m.anio}>
                <h3 className="cal-mes-barra">
                  {capitalizar(MESES[m.mes - 1])} {m.anio}
                </h3>
                <table className="cal-tabla">
                  <thead>
                    <tr>
                      {DIAS_CAL.map(function (d, i) {
                        return <th key={d} scope="col" title={DIAS_LARGOS[i]}>{d}</th>;
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {semanas.map(function (semana, sIdx) {
                      return (
                        <tr key={m.clave + "-s" + sIdx}>
                          {semana.map(function (celda, dIdx) {
                            if (!celda) {
                              return <td key={"v-" + dIdx} className="cal-dia vacio" aria-hidden="true" />;
                            }
                            const evs = datos.porFecha[celda.clave] || [];
                            return (
                              <td key={celda.clave} className={"cal-dia" + (evs.length > 0 ? " con-eval" : "")}>
                                <div className="cal-dia-num">{celda.dia}</div>
                                {evs.length > 0 && (
                                  <div className="cal-dia-eventos">
                                    {evs.map(function (ev) {
                                      let clase = "cal-evento";
                                      if (ev.esExamen) {
                                        clase += " examen";
                                      }
                                      if (ev.topeHorario) {
                                        clase += " tope";
                                      }
                                      if (activa && activa.id === ev.id) {
                                        clase += " activo";
                                      }
                                      const hora =
                                        ev.bloque.inicio && ev.bloque.fin
                                          ? ", " + formatoHora(ev.bloque.inicio) + "–" + formatoHora(ev.bloque.fin)
                                          : "";
                                      const sala = ev.bloque.sala ? ", sala " + ev.bloque.sala : "";
                                      const tooltip =
                                        ev.seccion.sigla + "-" + ev.seccion.seccion + " " +
                                        ev.seccion.nombre + " — " + ev.bloque.tipoNombre + hora + sala;

                                      return (
                                        <button
                                          key={ev.id}
                                          type="button"
                                          className={clase}
                                          title={tooltip}
                                          aria-pressed={Boolean(activa && activa.id === ev.id)}
                                          onClick={function () {
                                            setSeleccionada(function (prev) {
                                              return prev === ev.id ? null : ev.id;
                                            });
                                          }}
                                        >
                                          <span className="cal-ev-tipo">{ev.corta}</span>
                                          <span className="cal-ev-sigla">{ev.seccion.sigla}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            );
          })}
        </div>

        <div className="cal-acciones">
          <button type="button" className="boton-ics" onClick={alExportar}>
            Exportar fechas a archivo iCalendar (.ics)
          </button>
          <span className="ayuda">
            Compatible con Google Calendar, Apple Calendar y Outlook.
          </span>
        </div>

        {datos.sinFecha.length > 0 && (
          <div className="eval-sin-fecha">
            <h3>Sin fecha exacta publicada</h3>
            <ul>
              {datos.sinFecha.map(function (item) {
                return (
                  <li key={item.id}>
                    <span className="prueba-nombre">
                      <strong>{item.seccion.sigla}-{item.seccion.seccion}</strong> · {item.bloque.tipoNombre}
                    </span>
                    <span className="prueba-cuando">{textoCuandoPrueba(item.bloque)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </dialog>
  );
}

export default function Evaluaciones({ lista, modoGrupo, duenosPorNrc }) {
  const [calendarioAbierto, setCalendarioAbierto] = useState(false);

  const datos = useMemo(function () {
    return recopilarEvaluaciones(lista);
  }, [lista]);

  const meses = useMemo(function () {
    return rangoMesesEvaluaciones(datos.fechadas);
  }, [datos.fechadas]);

  const grupos = useMemo(function () {
    const listaGrupos = [];
    for (const s of lista) {
      const pruebas = s.bloques.filter(esEvaluacion);
      if (pruebas.length > 0) {
        listaGrupos.push({ s: s, pruebas: pruebas });
      }
    }
    return listaGrupos;
  }, [lista]);

  function exportarICS() {
    if (datos.fechadas.length === 0) {
      return;
    }
    const contenido = generarICS(datos.fechadas);
    const blob = new Blob([contenido], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "evaluaciones-uc.ics";
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>{modoGrupo ? "Evaluaciones del grupo" : "Mis evaluaciones"}</h2>
        {datos.fechadas.length > 0 && (
          <button
            type="button"
            className="boton-calendario"
            onClick={function () { setCalendarioAbierto(true); }}
          >
            Ver calendario
          </button>
        )}
      </div>

      {grupos.length === 0 ? (
        <p className="vacio">
          {modoGrupo
            ? "Los ramos del grupo aún no tienen pruebas publicadas."
            : "Tus ramos aún no tienen pruebas publicadas."}
        </p>
      ) : (
        <>
          {datos.totalTopes > 0 && (
            <p className="aviso-tope-eval">
              Hay {datos.totalTopes === 1 ? "1 tope horario" : datos.totalTopes + " topes horarios"} entre evaluaciones.
            </p>
          )}
          {grupos.map(function (g) {
            const duenos = modoGrupo && duenosPorNrc ? duenosPorNrc.get(g.s.nrc) : null;
            const nombresDuenos = duenos
              ? duenos.map(function (p) { return p.nombre + (p.esYo ? " (tú)" : ""); }).join(", ")
              : "";
            return (
              <div className="grupo-pruebas" key={g.s.nrc}>
                <div className="grupo-pruebas-cabecera">
                  <h3>{g.s.sigla}-{g.s.seccion}</h3>
                  {duenos && duenos.length > 0 && (
                    <span className="clase-puntos" title={"Integrantes: " + nombresDuenos}>
                      {duenos.map(function (d) {
                        return <span key={d.id} className={"punto-mini persona-" + d.color}></span>;
                      })}
                    </span>
                  )}
                </div>
                <ul>
                  {g.pruebas.map(function (b, i) {
                    return (
                      <li key={i}>
                        <span className="prueba-nombre">{b.tipoNombre}</span>
                        <span className="prueba-cuando">{textoCuandoPrueba(b)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {datos.fechadas.length === 0 && (
            <p className="ayuda">Estos ramos todavía no publican fecha exacta en Banner.</p>
          )}
        </>
      )}

      {calendarioAbierto && datos.fechadas.length > 0 && (
        <ModalCalendario
          datos={datos}
          meses={meses}
          modoGrupo={modoGrupo}
          alCerrar={function () { setCalendarioAbierto(false); }}
          alExportar={exportarICS}
        />
      )}
    </div>
  );
}
