/*
=====================================================================
  PROPÓSITO
  - Permitir buscar cursos y agregarlos o quitarlos del horario.

  DESCRIPCIÓN
  - Busca por sigla o por nombre mientras se escribe.
  - Filtra por área de Formación General, campus, escuela y,
    opcionalmente, solo secciones sin topes (individual o grupal).
  - Cada ramo tiene un botón para ver sus requisitos.
  - Agrupa las secciones por ramo.
  - Al pasar el mouse sobre una sección, avisa para mostrarla en la semana.
  - En pantallas táctiles no se usa la vista previa, porque no existe el mouse.
=====================================================================
*/
import { useMemo } from "react";
import { evaluarSeccionEnGrupo, resumenBloques } from "../horario.js";
import { IconoLupa } from "./Iconos.jsx";
import { AREAS_FG, SIN_FILTROS, hayFiltros } from "../datos.js";

// Nombre visible de un área FG, por ejemplo "ARTS - Artes"
function nombreArea(codigo) {
  if (AREAS_FG[codigo]) {
    return codigo + " - " + AREAS_FG[codigo];
  }
  return codigo;
}

// Un menú desplegable de filtro; no se muestra si todavía no hay opciones
function MenuFiltro({ etiqueta, valor, opciones, textoTodos, nombreOpcion, alCambiar }) {
  if (opciones.length === 0) {
    return null;
  }
  return (
    <label className="filtro">
      <span>{etiqueta}</span>
      <select value={valor} onChange={function (e) { alCambiar(e.target.value); }}>
        <option value="">{textoTodos}</option>
        {opciones.map(function (opcion) {
          let texto = opcion;
          if (nombreOpcion) {
            texto = nombreOpcion(opcion);
          }
          return <option key={opcion} value={opcion}>{texto}</option>;
        })}
      </select>
    </label>
  );
}

function TarjetaSeccion({ seccion, elegida, evaluacion, modoGrupo, textoBotonAgregar, alAlternar, alVerPrevia }) {
  let clase = "seccion";
  let textoBoton = textoBotonAgregar || "Agregar";
  if (elegida) {
    clase += " elegida";
    textoBoton = "Quitar";
  }

  let profesores = "Profesor por confirmar";
  if (seccion.profesores.length > 0) {
    profesores = seccion.profesores.join(" y ");
  }

  let claseVacantes = "vacantes";
  if (Number(seccion.vacantes) === 0) {
    claseVacantes += " sin-cupo";
  }

  // Etiquetas discretas de disponibilidad (en grupo o individual)
  let etiquetaEstado = null;
  let etiquetaYaTienen = null;
  if (evaluacion) {
    if (modoGrupo) {
      if (evaluacion.yaLaTienen.length > 0) {
        const nombres = evaluacion.yaLaTienen.map(function (p) { return p.nombre; }).join(", ");
        etiquetaYaTienen = <span className="estado-seccion ya-tiene">Ya la tiene: {nombres}</span>;
      }
      if (evaluacion.sinTope) {
        etiquetaEstado = <span className="estado-seccion libre">Libre para todos</span>;
      } else {
        const conTope = evaluacion.topesCon.map(function (p) { return p.nombre; }).join(", ");
        etiquetaEstado = <span className="estado-seccion con-tope">Tope con {conTope}</span>;
      }
    } else if (!elegida && !evaluacion.sinTope) {
      etiquetaEstado = <span className="estado-seccion con-tope">Tope con tu horario</span>;
    }
  }

  return (
    <div
      className={clase}
      onPointerEnter={function (e) {
        // Solo con mouse: en el celular un toque no debe dejar la vista previa pegada
        if (e.pointerType === "mouse") {
          alVerPrevia(seccion);
        }
      }}
    >
      <div className="seccion-cabecera">
        <span className="titulo">Sección {seccion.seccion}</span>
        <span className="nrc">NRC {seccion.nrc}</span>
        <button type="button" onClick={function () { alAlternar(seccion); }}>{textoBoton}</button>
      </div>
      {(etiquetaEstado || etiquetaYaTienen) && (
        <div className="seccion-estados">
          {etiquetaEstado}
          {etiquetaYaTienen}
        </div>
      )}
      <p className="profesor">{profesores}</p>
      <ul className="bloques">
        {resumenBloques(seccion).map(function (linea, i) {
          return <li key={i}>{linea}</li>;
        })}
      </ul>
      <p className={claseVacantes}>{seccion.vacantes} vacantes de {seccion.cupos}</p>
    </div>
  );
}

function agrupar(resultados) {
  const grupos = new Map();
  for (const s of resultados) {
    if (!grupos.has(s.sigla)) {
      grupos.set(s.sigla, []);
    }
    grupos.get(s.sigla).push(s);
  }
  return Array.from(grupos.entries());
}

export default function Buscador(props) {
  const {
    cargando, errorCarga, consulta, buscado, resultados, total,
    elegidas, alBuscar, alAlternar, alVerPrevia,
    filtros, opciones, alFiltrar, alVerRequisitos,
    soloSinTopes, alCambiarSoloSinTopes, mapaOcupacion, modoGrupo, textoBotonAgregar
  } = props;
  const conFiltros = hayFiltros(filtros);

  function cambiarFiltro(nombre, valor) {
    alFiltrar({ ...filtros, [nombre]: valor });
  }

  function enviar(evento) {
    evento.preventDefault();
    alBuscar(consulta);
  }

  function estaElegida(nrc) {
    return elegidas.some(function (s) { return s.nrc === nrc; });
  }

  // Evalúa topes de cada resultado y filtra si "Solo sin topes" está activado
  const { resultadosVisibles, evaluacionesPorNrc, ocultasPorTope } = useMemo(function () {
    const mapaEval = new Map();
    const visibles = [];
    let ocultas = 0;
    for (const s of resultados) {
      const ev = mapaOcupacion && mapaOcupacion.length > 0
        ? evaluarSeccionEnGrupo(s, mapaOcupacion)
        : null;
      if (ev) {
        mapaEval.set(s.nrc, ev);
      }
      if (soloSinTopes && ev && !ev.sinTope) {
        ocultas += 1;
        continue;
      }
      visibles.push(s);
    }
    return { resultadosVisibles: visibles, evaluacionesPorNrc: mapaEval, ocultasPorTope: ocultas };
  }, [resultados, mapaOcupacion, soloSinTopes]);

  // Contenido de la zona de resultados según el estado
  let contenido = <p className="ayuda">Escribe una sigla, como IIC2233, o parte del nombre del ramo o del profesor. También puedes elegir solo un filtro, por ejemplo un área FG, para ver todos sus cursos.</p>;
  let sinResultados = "No hay cursos con ese texto en 2027. Revisa la sigla o prueba con parte del nombre.";
  let textoAcotar = "Escribe algo más específico para acotar.";
  if (conFiltros) {
    sinResultados = "No hay cursos que cumplan con esos filtros. Prueba quitando alguno.";
    textoAcotar = "Escribe una sigla o nombre, o agrega otro filtro, para acotar.";
  }
  if (errorCarga) {
    contenido = <p className="mensaje error">{errorCarga}</p>;
  } else if (cargando) {
    contenido = <p className="mensaje">Cargando cursos…</p>;
  } else if (buscado && resultados.length === 0) {
    contenido = <p className="mensaje">{sinResultados}</p>;
  } else if (buscado && resultadosVisibles.length === 0 && ocultasPorTope > 0) {
    contenido = (
      <div className="mensaje">
        Todas las secciones encontradas ({ocultasPorTope}) tienen tope de horario.{" "}
        <button
          type="button"
          className="enlace-inline"
          onClick={function () { alCambiarSoloSinTopes(false); }}
        >
          Mostrar igual con topes
        </button>
      </div>
    );
  } else if (resultadosVisibles.length > 0) {
    contenido = (
      <>
        <p className="ayuda solo-escritorio">Pasa el mouse sobre una sección para ver dónde caería en la semana.</p>
        <p className="ayuda solo-movil">Agrega secciones y revísalas en Mi horario, abajo.</p>
        {total > resultados.length && (
          <p className="mensaje">Se muestran {resultados.length} de {total} secciones. {textoAcotar}</p>
        )}
        {soloSinTopes && ocultasPorTope > 0 && (
          <p className="ayuda">Se ocultaron {ocultasPorTope} secciones con tope.</p>
        )}
        {agrupar(resultadosVisibles).map(function ([sigla, secciones]) {
          const primera = secciones[0];
          let cantidad = secciones.length + " secciones";
          if (secciones.length === 1) {
            cantidad = "1 sección";
          }
          let area = "";
          if (primera.areas.length > 0) {
            area = ", FG " + primera.areas.map(function (c) { return AREAS_FG[c] || c; }).join(" y ");
          }
          let creditos = "";
          if (primera.creditos !== null && primera.creditos !== undefined) {
            creditos = primera.creditos + " créditos, ";
          }
          return (
            <article className="curso" key={sigla}>
              <div className="curso-cabecera">
                <h2><span className="sigla">{sigla}</span> {primera.nombre}</h2>
                <button type="button" className="boton-requisitos" onClick={function () { alVerRequisitos(primera); }}>
                  Requisitos
                </button>
              </div>
              <p className="detalle">{creditos}{cantidad}, {primera.campus || "campus por confirmar"}{area}</p>
              {secciones.map(function (s) {
                return (
                  <TarjetaSeccion
                    key={s.nrc}
                    seccion={s}
                    elegida={estaElegida(s.nrc)}
                    evaluacion={evaluacionesPorNrc.get(s.nrc)}
                    modoGrupo={modoGrupo}
                    textoBotonAgregar={textoBotonAgregar}
                    alAlternar={alAlternar}
                    alVerPrevia={alVerPrevia}
                  />
                );
              })}
            </article>
          );
        })}
      </>
    );
  }

  return (
    <aside className="buscador" aria-label="Buscar cursos">
      <form onSubmit={enviar} className="campo-busqueda" role="search">
        <IconoLupa />
        <input
          value={consulta}
          onChange={function (e) { alBuscar(e.target.value); }}
          placeholder="Sigla o nombre para búsqueda rápida"
          aria-label="Buscar cursos por sigla o nombre"
          autoComplete="off"
          disabled={cargando}
        />
      </form>
      <div className="filtros">
        <MenuFiltro
          etiqueta="Área de Formación General"
          valor={filtros.area}
          opciones={opciones.areas}
          textoTodos="Todas"
          nombreOpcion={nombreArea}
          alCambiar={function (v) { cambiarFiltro("area", v); }}
        />
        <MenuFiltro
          etiqueta="Campus"
          valor={filtros.campus}
          opciones={opciones.campus}
          textoTodos="Todos"
          alCambiar={function (v) { cambiarFiltro("campus", v); }}
        />
        <MenuFiltro
          etiqueta="Escuela del curso"
          valor={filtros.escuela}
          opciones={opciones.escuelas}
          textoTodos="Todas"
          alCambiar={function (v) { cambiarFiltro("escuela", v); }}
        />
        <label className="filtro-check">
          <input
            type="checkbox"
            checked={soloSinTopes}
            onChange={function (e) { alCambiarSoloSinTopes(e.target.checked); }}
          />
          <span>{modoGrupo ? "Solo sin topes para el grupo" : "Solo secciones sin tope"}</span>
        </label>
        {conFiltros && (
          <button type="button" className="limpiar-filtros" onClick={function () { alFiltrar(SIN_FILTROS); }}>
            Quitar filtros
          </button>
        )}
      </div>
      <div className="resultados" onMouseLeave={function () { alVerPrevia(null); }}>
        {contenido}
      </div>
    </aside>
  );
}
