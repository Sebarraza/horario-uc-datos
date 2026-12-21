/*
=====================================================================
  PROPÓSITO
  - Mostrar el título y ofrecer menús desplegables tipo acordeón para
    cambiar entre tus horarios guardados y los grupos de Horario en
    conjunto sin saturar la barra superior.

  DESCRIPCIÓN
  - Agrupa el selector desplegable de horarios junto al botón "+ Nuevo"
    en una barra segmentada compacta.
  - Agrupa los grupos guardados y las acciones de crear/entrar en un
    desplegable propio de Grupos.
  - Mantiene las acciones rápidas de copiar y borrar horario al costado.
=====================================================================
*/
import { useEffect, useRef, useState } from "react";
import {
  IconoBasura,
  IconoCalendario,
  IconoCheck,
  IconoChevron,
  IconoCopiar,
  IconoGrupo,
  IconoMas
} from "./Iconos.jsx";

export default function Encabezado({
  nombres, conteosHorarios, activo, alElegir, alCrear, alCopiar, alBorrar,
  salasGuardadas, salaActivaId, viendoGrupo, alElegirSala,
  alNuevoGrupo, alEntrarGrupo, accionGrupoActiva
}) {
  // Acordeón abierto en el encabezado: "" | "horarios" | "grupos"
  const [menuAbierto, setMenuAbierto] = useState("");
  const contenedorRef = useRef(null);

  const grupos = (salasGuardadas || []).slice();
  if (salaActivaId && !grupos.some(function (g) { return g.id === salaActivaId; })) {
    grupos.push({ id: salaActivaId, titulo: "En conjunto" });
  }
  const grupoActivo = grupos.find(function (g) { return g.id === salaActivaId; }) || null;

  useEffect(function () {
    if (!menuAbierto) {
      return;
    }
    function alHacerClicAfuera(evento) {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target)) {
        setMenuAbierto("");
      }
    }
    function alPresionarTecla(evento) {
      if (evento.key === "Escape") {
        setMenuAbierto("");
      }
    }
    document.addEventListener("pointerdown", alHacerClicAfuera);
    document.addEventListener("keydown", alPresionarTecla);
    return function () {
      document.removeEventListener("pointerdown", alHacerClicAfuera);
      document.removeEventListener("keydown", alPresionarTecla);
    };
  }, [menuAbierto]);

  function alternarMenu(tipo) {
    setMenuAbierto(function (prev) { return prev === tipo ? "" : tipo; });
  }

  function elegirHorario(nombre) {
    setMenuAbierto("");
    alElegir(nombre);
  }

  function crearNuevoHorario() {
    setMenuAbierto("");
    alCrear();
  }

  function copiarHorarioActual() {
    setMenuAbierto("");
    alCopiar();
  }

  function elegirGrupo(id) {
    setMenuAbierto("");
    alElegirSala(id);
  }

  function abrirNuevoGrupo() {
    setMenuAbierto("");
    alNuevoGrupo();
  }

  function abrirEntrarGrupo() {
    setMenuAbierto("");
    alEntrarGrupo();
  }

  const horariosAbierto = menuAbierto === "horarios";
  const gruposAbierto = menuAbierto === "grupos";

  return (
    <header className="encabezado">
      <div className="marca">
        <h1>BuscaCursos Zero</h1>
        <span className="periodo">2027-1</span>
      </div>

      <nav className="pestanas" ref={contenedorRef} aria-label="Horarios y grupos">
        {/* Acordeón de horarios + botón Nuevo en barra segmentada */}
        <div className="selector-desplegable">
          <div className="segmento-horarios">
            <button
              type="button"
              className={"boton-selector selector-horarios" + (!viendoGrupo ? " activo" : "")}
              aria-expanded={horariosAbierto}
              aria-haspopup="true"
              aria-controls="panel-acordeon-horarios"
              onClick={function () { alternarMenu("horarios"); }}
            >
              <IconoCalendario />
              <span className="selector-texto">{activo}</span>
              {nombres.length > 1 && (
                <span className="selector-contador" aria-label={nombres.length + " horarios"}>
                  {nombres.length}
                </span>
              )}
              <span className={"selector-flecha" + (horariosAbierto ? " abierta" : "")}>
                <IconoChevron />
              </span>
            </button>
            <button
              type="button"
              className="boton-segmento-nuevo"
              title="Crear un nuevo horario vacío"
              onClick={crearNuevoHorario}
            >
              <IconoMas />
              <span>Nuevo</span>
            </button>
          </div>

          {horariosAbierto && (
            <div id="panel-acordeon-horarios" className="panel-acordeon panel-horarios" role="region" aria-label="Lista de horarios">
              <div className="acordeon-cabecera">
                <span>Mis horarios</span>
                <span className="acordeon-total">{nombres.length}</span>
              </div>
              <ul className="acordeon-lista">
                {nombres.map(function (nombre) {
                  const esActivoPersonal = nombre === activo;
                  const activaEnVista = !viendoGrupo && esActivoPersonal;
                  const cantidad = (conteosHorarios && conteosHorarios[nombre]) || 0;
                  const etiquetaCursos = cantidad === 0
                    ? "Vacío"
                    : cantidad === 1
                      ? "1 curso"
                      : cantidad + " cursos";
                  return (
                    <li key={nombre} className="acordeon-fila">
                      <button
                        type="button"
                        className={"acordeon-opcion" + (activaEnVista ? " activa" : "")}
                        aria-current={activaEnVista ? "true" : undefined}
                        onClick={function () { elegirHorario(nombre); }}
                      >
                        <IconoCalendario />
                        <span className="acordeon-nombre">{nombre}</span>
                        <span className="acordeon-meta">{etiquetaCursos}</span>
                        {esActivoPersonal && (
                          <span className="acordeon-check" aria-hidden="true">
                            <IconoCheck />
                          </span>
                        )}
                      </button>
                      {nombres.length > 1 && (
                        <button
                          type="button"
                          className="acordeon-borrar"
                          title={"Borrar " + nombre}
                          aria-label={"Borrar " + nombre}
                          onClick={function () { alBorrar(nombre); }}
                        >
                          <IconoBasura />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="acordeon-pie">
                <button type="button" className="acordeon-accion" onClick={crearNuevoHorario}>
                  <IconoMas />
                  <span>Nuevo horario vacío</span>
                </button>
                <button type="button" className="acordeon-accion" onClick={copiarHorarioActual}>
                  <IconoCopiar />
                  <span>Copiar {activo}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Acordeón de grupos */}
        <div className="selector-desplegable">
          <button
            type="button"
            className={
              "boton-selector selector-grupos" +
              (viendoGrupo ? " activo" : "") +
              (accionGrupoActiva ? " con-accion" : "")
            }
            aria-expanded={gruposAbierto}
            aria-haspopup="true"
            aria-controls="panel-acordeon-grupos"
            onClick={function () { alternarMenu("grupos"); }}
          >
            {viendoGrupo ? (
              <span className="punto-vivo-mini" aria-hidden="true"></span>
            ) : (
              <IconoGrupo />
            )}
            <span className="selector-texto">
              {viendoGrupo ? (grupoActivo?.titulo || "En conjunto") : "Grupos"}
            </span>
            {grupos.length > 0 && (
              <span className="selector-contador" aria-label={grupos.length + " grupos"}>
                {grupos.length}
              </span>
            )}
            <span className={"selector-flecha" + (gruposAbierto ? " abierta" : "")}>
              <IconoChevron />
            </span>
          </button>

          {gruposAbierto && (
            <div id="panel-acordeon-grupos" className="panel-acordeon panel-grupos" role="region" aria-label="Lista de grupos">
              <div className="acordeon-cabecera">
                <span>Grupos en conjunto</span>
                {grupos.length > 0 && <span className="acordeon-total">{grupos.length}</span>}
              </div>

              {grupos.length > 0 ? (
                <ul className="acordeon-lista">
                  {grupos.map(function (grupo) {
                    const activa = Boolean(viendoGrupo && salaActivaId === grupo.id);
                    return (
                      <li key={"sala-" + grupo.id} className="acordeon-fila">
                        <button
                          type="button"
                          className={"acordeon-opcion opcion-grupo" + (activa ? " activa" : "")}
                          aria-current={activa ? "true" : undefined}
                          onClick={function () { elegirGrupo(grupo.id); }}
                        >
                          <span className="punto-vivo-mini" aria-hidden="true"></span>
                          <span className="acordeon-nombre">{grupo.titulo}</span>
                          <span className="acordeon-meta">#{grupo.id.slice(0, 6)}</span>
                          {activa && (
                            <span className="acordeon-check" aria-hidden="true">
                              <IconoCheck />
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="acordeon-vacio">
                  Aún no te unes a ningún grupo. Crea uno para armar horario en vivo o entra con un link.
                </p>
              )}

              <div className="acordeon-pie">
                <button
                  type="button"
                  className={"acordeon-accion accion-grupo-destacada" + (accionGrupoActiva === "crear" ? " activa" : "")}
                  onClick={abrirNuevoGrupo}
                >
                  <IconoMas />
                  <span>Nuevo grupo</span>
                </button>
                <button
                  type="button"
                  className={"acordeon-accion" + (accionGrupoActiva === "entrar" ? " activa" : "")}
                  onClick={abrirEntrarGrupo}
                >
                  <IconoGrupo />
                  <span>Entrar a grupo</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Acciones rápidas del horario */}
        <div className="acciones-horario">
          <button
            type="button"
            className="boton-encabezado boton-copiar"
            title={"Copiar " + activo}
            onClick={copiarHorarioActual}
          >
            <IconoCopiar />
            <span>Copiar horario</span>
          </button>
          {nombres.length > 1 && (
            <button
              type="button"
              className="boton-encabezado boton-borrar"
              title={"Borrar " + activo}
              onClick={function () { alBorrar(activo); }}
            >
              <IconoBasura />
              <span>Borrar horario</span>
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
