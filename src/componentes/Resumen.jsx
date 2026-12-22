/*
=====================================================================
  PROPÓSITO
  - Listar los ramos del horario (individual o en conjunto) y sus
    evaluaciones.

  DESCRIPCIÓN
  - En modo individual muestra "Mis cursos" con créditos, búsqueda de
    otras secciones y botón para quitar.
  - En modo grupo muestra "Cursos del grupo" con un indicador de qué
    integrantes toman cada ramo, permitiendo quitarlo de una persona
    específica o del grupo completo.
  - Acompaña el listado con las evaluaciones correspondientes.
=====================================================================
*/
import { useMemo } from "react";
import { IconoGrupo, IconoLupa, IconoQuitar } from "./Iconos.jsx";
import Evaluaciones from "./Evaluaciones.jsx";

function MisCursos({ lista, alQuitar, alBuscar }) {
  let creditos = 0;
  let faltanCreditos = false;
  for (const s of lista) {
    if (s.creditos === null || s.creditos === undefined) {
      faltanCreditos = true;
    } else {
      creditos += Number(s.creditos) || 0;
    }
  }

  let textoCursos = lista.length + " cursos";
  if (lista.length === 1) {
    textoCursos = "1 curso";
  }
  let textoTotal = textoCursos + ", " + creditos + " créditos";
  if (faltanCreditos) {
    textoTotal = textoCursos;
  }

  let contenido = (
    <p className="vacio">
      <span className="solo-escritorio">Todavía no agregas ramos. Búscalos a la izquierda y aprieta Agregar.</span>
      <span className="solo-movil">Todavía no agregas ramos. Búscalos en Buscar y aprieta Agregar.</span>
    </p>
  );
  if (lista.length > 0) {
    contenido = (
      <ul className="lista-cursos">
        {lista.map(function (s) {
          let profesores = "Profesor por confirmar";
          if (s.profesores.length > 0) {
            profesores = s.profesores.join(" y ");
          }
          return (
            <li key={s.nrc}>
              <div className="curso-texto">
                <p className="curso-linea">
                  <strong>{s.sigla}-{s.seccion}</strong>
                  <span>{s.nombre}</span>
                </p>
                <p className="curso-detalle">NRC {s.nrc}, {profesores}</p>
              </div>
              <div className="curso-acciones">
                <button
                  type="button"
                  className="boton-icono"
                  aria-label={"Buscar otras secciones de " + s.sigla}
                  title="Ver otras secciones"
                  onClick={function () { alBuscar(s.sigla); }}
                >
                  <IconoLupa />
                </button>
                <button
                  type="button"
                  className="boton-icono quitar"
                  aria-label={"Quitar " + s.sigla}
                  title="Quitar del horario"
                  onClick={function () { alQuitar(s); }}
                >
                  <IconoQuitar />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>Mis cursos</h2>
        {lista.length > 0 && <span className="total">{textoTotal}</span>}
      </div>
      {contenido}
    </div>
  );
}

function CursosGrupo({
  cursosGrupo, puedeEditar, hayIntegrantesVisibles,
  alQuitar, alQuitarDePersona, alBuscar
}) {
  const textoTotal = cursosGrupo.length === 1 ? "1 curso" : cursosGrupo.length + " cursos";

  let contenido;
  if (!hayIntegrantesVisibles) {
    contenido = (
      <p className="vacio">
        No hay integrantes visibles. Toca un nombre arriba para mostrar sus cursos.
      </p>
    );
  } else if (cursosGrupo.length === 0) {
    contenido = (
      <p className="vacio">
        <span className="solo-escritorio">Todavía no hay ramos en este grupo. Búscalos a la izquierda y aprieta Agregar.</span>
        <span className="solo-movil">Todavía no hay ramos en este grupo. Búscalos en Buscar y aprieta Agregar.</span>
      </p>
    );
  } else {
    contenido = (
      <ul className="lista-cursos">
        {cursosGrupo.map(function (item) {
          const s = item.seccion;
          const duenos = item.duenos;
          let profesores = "Profesor por confirmar";
          if (s.profesores.length > 0) {
            profesores = s.profesores.join(" y ");
          }
          const listaNombres = duenos.map(function (p) {
            return p.nombre + (p.esYo ? " (tú)" : "");
          }).join(", ");

          return (
            <li key={s.nrc}>
              <div className="curso-texto">
                <p className="curso-linea">
                  <strong>{s.sigla}-{s.seccion}</strong>
                  <span>{s.nombre}</span>
                </p>
                <p className="curso-detalle">NRC {s.nrc}, {profesores}</p>
                <div className="curso-integrantes" aria-label={"Integrantes que toman " + s.sigla}>
                  <span
                    className="curso-integrantes-icono"
                    title={"Lo toman: " + listaNombres}
                    aria-hidden="true"
                  >
                    <IconoGrupo />
                  </span>
                  {duenos.map(function (persona) {
                    const etiqueta = persona.nombre + (persona.esYo ? " (tú)" : "");
                    return (
                      <span
                        key={persona.id}
                        className={"curso-dueno persona-" + persona.color}
                        title={etiqueta}
                      >
                        <span className={"punto-mini persona-" + persona.color} aria-hidden="true"></span>
                        <span className="curso-dueno-nombre">{etiqueta}</span>
                        {puedeEditar && duenos.length > 1 && (
                          <button
                            type="button"
                            className="curso-dueno-quitar"
                            aria-label={"Quitar " + s.sigla + " solo a " + persona.nombre}
                            title={"Quitar solo a " + persona.nombre}
                            onClick={function () { alQuitarDePersona(s, persona.id); }}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="curso-acciones">
                <button
                  type="button"
                  className="boton-icono"
                  aria-label={"Buscar otras secciones de " + s.sigla}
                  title="Ver otras secciones"
                  onClick={function () { alBuscar(s.sigla); }}
                >
                  <IconoLupa />
                </button>
                {puedeEditar && (
                  <button
                    type="button"
                    className="boton-icono quitar"
                    aria-label={"Quitar " + s.sigla + " del grupo"}
                    title={duenos.length > 1 ? "Quitar a todos del grupo" : "Quitar del grupo"}
                    onClick={function () { alQuitar(s); }}
                  >
                    <IconoQuitar />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>Cursos del grupo</h2>
        {cursosGrupo.length > 0 && <span className="total">{textoTotal}</span>}
      </div>
      {contenido}
    </div>
  );
}

export default function Resumen({
  lista, modoGrupo, cursosGrupo, puedeEditarGrupo, hayIntegrantesVisibles,
  alQuitar, alQuitarDePersona, alBuscar
}) {
  const { seccionesGrupo, duenosPorNrc } = useMemo(function () {
    const secciones = [];
    const mapa = new Map();
    for (const item of cursosGrupo || []) {
      secciones.push(item.seccion);
      mapa.set(item.seccion.nrc, item.duenos);
    }
    return { seccionesGrupo: secciones, duenosPorNrc: mapa };
  }, [cursosGrupo]);

  if (modoGrupo) {
    return (
      <div className="resumen">
        <CursosGrupo
          cursosGrupo={cursosGrupo || []}
          puedeEditar={puedeEditarGrupo}
          hayIntegrantesVisibles={hayIntegrantesVisibles}
          alQuitar={alQuitar}
          alQuitarDePersona={alQuitarDePersona}
          alBuscar={alBuscar}
        />
        <Evaluaciones
          lista={seccionesGrupo}
          modoGrupo={true}
          duenosPorNrc={duenosPorNrc}
        />
      </div>
    );
  }

  return (
    <div className="resumen">
      <MisCursos lista={lista} alQuitar={alQuitar} alBuscar={alBuscar} />
      <Evaluaciones lista={lista} />
    </div>
  );
}