/*
=====================================================================
  PROPÓSITO
  - Mostrar el título y permitir cambiar entre tus horarios guardados
    y los grupos de Horario en conjunto, además de crear o entrar a
    nuevos grupos desde la misma barra.

  DESCRIPCIÓN
  - Muestra una pestaña por cada horario personal armado.
  - Muestra una pestaña por cada grupo guardado.
  - Incluye al costado las acciones para crear o entrar a un grupo,
    copiar o borrar el horario actual.
=====================================================================
*/
export default function Encabezado({
  nombres, activo, alElegir, alCopiar, alBorrar,
  salasGuardadas, salaActivaId, viendoGrupo, alElegirSala,
  alNuevoGrupo, alEntrarGrupo, accionGrupoActiva
}) {
  const grupos = (salasGuardadas || []).slice();
  if (salaActivaId && !grupos.some(function (g) { return g.id === salaActivaId; })) {
    grupos.push({ id: salaActivaId, titulo: "En conjunto" });
  }

  return (
    <header className="encabezado">
      <div className="marca">
        <h1>BuscaCursos Zero</h1>
        <span className="periodo">2027-1</span>
      </div>
      <nav className="pestanas" aria-label="Horarios y grupos">
        {nombres.map(function (nombre) {
          const activa = !viendoGrupo && nombre === activo;
          return (
            <button
              key={nombre}
              type="button"
              aria-pressed={activa}
              onClick={function () { alElegir(nombre); }}
            >
              {nombre}
            </button>
          );
        })}
        {grupos.map(function (grupo) {
          const activa = Boolean(viendoGrupo && salaActivaId === grupo.id);
          return (
            <button
              key={"sala-" + grupo.id}
              type="button"
              className="pestana-grupo"
              aria-pressed={activa}
              onClick={function () { alElegirSala(grupo.id); }}
            >
              <span className="punto-vivo-mini" aria-hidden="true"></span>
              {grupo.titulo}
            </button>
          );
        })}
        <button
          type="button"
          className="accion"
          aria-pressed={accionGrupoActiva === "crear"}
          onClick={alNuevoGrupo}
        >
          + Nuevo grupo
        </button>
        <button
          type="button"
          className="accion"
          aria-pressed={accionGrupoActiva === "entrar"}
          onClick={alEntrarGrupo}
        >
          Entrar a grupo
        </button>
        <button type="button" className="accion" onClick={alCopiar}>Copiar horario</button>
        {nombres.length > 1 && (
          <button type="button" className="accion" onClick={alBorrar}>Borrar horario</button>
        )}
      </nav>
    </header>
  );
}
