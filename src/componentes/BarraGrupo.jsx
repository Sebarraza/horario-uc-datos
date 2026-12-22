/*
=====================================================================
  PROPÓSITO
  - Mostrar el formulario para crear o entrar a un grupo (cuando se
    elige esa opción en el encabezado) y administrar el grupo activo.

  DESCRIPCIÓN
  - Cuando estás en tu horario personal y no abriste ningún formulario,
    no ocupa espacio en pantalla.
  - Al abrir un link de sala, pide tu nombre para unirte con tu horario.
  - Dentro de un grupo activo muestra los integrantes con su color,
    permite copiar el link fijo, renombrar el grupo o tu nombre, quitar
    el grupo de tu lista y elegir si los cursos se aplican a todos o
    solo a ti.
=====================================================================
*/
import { useEffect, useState } from "react";
import { urlDeSala } from "../useSalaConjunta.js";

export default function BarraGrupo({
  sala, horariosPersonales, nombreHorarioActivo, viendoGrupo, alCambiarVistaGrupo,
  accionGrupo, alCerrarAccionGrupo
}) {
  const [edicionInterna, setEdicionInterna] = useState(""); // "" | "renombrar" | "renombrar-grupo"
  const [nombreInput, setNombreInput] = useState(sala.miNombre || "");
  const [tituloGrupoInput, setTituloGrupoInput] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const nombresHorarios = Object.keys(horariosPersonales || {});

  function calcularHorarioPorDefecto() {
    if (nombreHorarioActivo && horariosPersonales?.[nombreHorarioActivo]) {
      return nombreHorarioActivo;
    }
    return nombresHorarios[0] || "";
  }

  const [horarioElegido, setHorarioElegido] = useState(calcularHorarioPorDefecto);

  useEffect(function () {
    if (accionGrupo === "crear") {
      setNombreInput(sala.miNombre || "");
      setTituloGrupoInput("");
      setHorarioElegido(calcularHorarioPorDefecto());
      setEdicionInterna("");
    } else if (accionGrupo === "entrar") {
      setLinkInput("");
      setEdicionInterna("");
    }
  }, [accionGrupo, sala.miNombre]);

  useEffect(function () {
    if (sala.salaId && !sala.estoyEnSala) {
      setHorarioElegido(calcularHorarioPorDefecto());
    }
  }, [sala.salaId, sala.estoyEnSala]);

  // Siempre apunta a un horario personal existente (por defecto el activo)
  const horarioValido = horarioElegido && horariosPersonales?.[horarioElegido]
    ? horarioElegido
    : calcularHorarioPorDefecto();
  const seccionesElegidas = horarioValido ? (horariosPersonales[horarioValido] || []) : [];
  const nrcsIniciales = seccionesElegidas.map(function (s) { return s.nrc; });
  const tituloActual = sala.salaActualInfo?.titulo || "Horario en conjunto";

  function etiquetaOpcionHorario(nombre) {
    const cantidad = (horariosPersonales?.[nombre] || []).length;
    const detalle = cantidad === 0
      ? "vacío"
      : cantidad === 1
        ? "1 curso"
        : cantidad + " cursos";
    return nombre + " (" + detalle + ")";
  }

  function renderSelectorHorario(textoEtiqueta) {
    if (nombresHorarios.length === 0) {
      return null;
    }
    return (
      <label className="grupo-selector-horario">
        <span>{textoEtiqueta}</span>
        <select
          value={horarioValido}
          onChange={function (e) { setHorarioElegido(e.target.value); }}
        >
          {nombresHorarios.map(function (nombre) {
            return (
              <option key={nombre} value={nombre}>
                {etiquetaOpcionHorario(nombre)}
              </option>
            );
          })}
        </select>
        <span className="ayuda">
          Este grupo solo sincronizará los cambios que hagas en {horarioValido} (editar dentro del grupo no altera tus horarios personales).
        </span>
      </label>
    );
  }

  async function manejarCrear(e) {
    e.preventDefault();
    setOcupado(true);
    const id = await sala.crearSala(nombreInput, nrcsIniciales, tituloGrupoInput, horarioValido);
    setOcupado(false);
    if (id) {
      setTituloGrupoInput("");
      alCerrarAccionGrupo();
      alCambiarVistaGrupo(true);
    }
  }

  async function manejarEntrar(e) {
    e.preventDefault();
    const ok = await sala.abrirSala(linkInput);
    if (ok) {
      setLinkInput("");
      alCerrarAccionGrupo();
      alCambiarVistaGrupo(true);
    }
  }

  async function manejarUnirme(e) {
    e.preventDefault();
    setOcupado(true);
    const ok = await sala.unirmeASalaActual(nombreInput, nrcsIniciales, tituloGrupoInput, horarioValido);
    setOcupado(false);
    if (ok) {
      setTituloGrupoInput("");
      alCambiarVistaGrupo(true);
    }
  }

  const horarioEnlazadoActual = sala.salaActualInfo?.horarioEnlazado && horariosPersonales?.[sala.salaActualInfo.horarioEnlazado]
    ? sala.salaActualInfo.horarioEnlazado
    : "";

  async function manejarRenombrar(e) {
    e.preventDefault();
    if (!nombreInput.trim()) {
      return;
    }
    setOcupado(true);
    await sala.cambiarMiNombre(nombreInput);
    setOcupado(false);
    setEdicionInterna("");
  }

  function manejarRenombrarGrupo(e) {
    e.preventDefault();
    if (!tituloGrupoInput.trim()) {
      return;
    }
    sala.renombrarSalaLocal(sala.salaId, tituloGrupoInput);
    setEdicionInterna("");
  }

  async function copiarLink() {
    const enlace = urlDeSala(sala.salaId);
    if (!enlace) {
      return;
    }
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(function () { setCopiado(false); }, 2200);
    } catch {
      window.prompt("Copia este link fijo de la sala:", enlace);
    }
  }

  function salirDeEsteGrupo() {
    if (confirm("¿Salir del grupo \"" + tituloActual + "\"?")) {
      sala.salirDelGrupo(sala.salaId);
    }
  }

  // Panel desplegable al presionar "+ Nuevo grupo" o "Entrar a grupo" en el encabezado
  const panelAccion = accionGrupo ? (
    <section className="tarjeta barra-grupo" aria-label={accionGrupo === "crear" ? "Crear nuevo grupo" : "Entrar a un grupo"}>
      <div className="grupo-cabecera">
        <div className="grupo-titulo">
          <h2>{accionGrupo === "crear" ? "Crear nuevo grupo" : "Entrar a un grupo con link"}</h2>
          <span className="ayuda">
            {accionGrupo === "crear"
              ? "Se creará un link fijo para compartir con tus amigos y sincronizar en tiempo real."
              : "Pega el link o código de sala que te compartieron."}
          </span>
        </div>
        <button type="button" className="boton-grupo" onClick={alCerrarAccionGrupo}>
          Cerrar
        </button>
      </div>

      {!sala.firebaseConfigurado && (
        <p className="grupo-aviso">
          Para activar los grupos en tiempo real, completa tus credenciales de Firebase en <code>.env.local</code> y reinicia el servidor.
        </p>
      )}

      {accionGrupo === "crear" && (
        <form className="grupo-form" onSubmit={manejarCrear}>
          <input
            type="text"
            value={tituloGrupoInput}
            onChange={function (e) { setTituloGrupoInput(e.target.value); }}
            placeholder="Nombre del grupo (ej. Amigos Ing)"
            maxLength={28}
            autoFocus
          />
          <input
            type="text"
            value={nombreInput}
            onChange={function (e) { setNombreInput(e.target.value); }}
            placeholder="Tu nombre (ej. Andrés)"
            maxLength={24}
          />
          <button
            type="submit"
            className="boton-grupo primario"
            disabled={ocupado || !sala.firebaseConfigurado}
          >
            {ocupado ? "Creando…" : "Crear grupo"}
          </button>
          {renderSelectorHorario("Horario que quieres sincronizar con este grupo")}
        </form>
      )}

      {accionGrupo === "entrar" && (
        <form className="grupo-form" onSubmit={manejarEntrar}>
          <input
            type="text"
            value={linkInput}
            onChange={function (e) { setLinkInput(e.target.value); }}
            placeholder="Pega el link o código de la sala"
            autoFocus
          />
          <button
            type="submit"
            className="boton-grupo primario"
            disabled={!sala.firebaseConfigurado}
          >
            Entrar
          </button>
        </form>
      )}

      {sala.error && <p className="mensaje error grupo-mensaje">{sala.error}</p>}
    </section>
  ) : null;

  // Si estás mirando tu horario personal, solo mostramos el panel si elegiste crear/entrar
  if (!sala.salaId || !viendoGrupo) {
    return panelAccion;
  }

  // Conectando o con error / no encontrada
  if (sala.estado === "conectando") {
    return (
      <>
        {panelAccion}
        <section className="tarjeta barra-grupo" aria-label="Horario en conjunto">
          <div className="grupo-cabecera">
            <p className="ayuda">Conectando a {tituloActual} en tiempo real…</p>
            <button type="button" className="boton-grupo" onClick={function () { alCambiarVistaGrupo(false); }}>
              Ver mi horario
            </button>
          </div>
        </section>
      </>
    );
  }

  if (sala.estado === "error" || sala.estado === "no_encontrada") {
    return (
      <>
        {panelAccion}
        <section className="tarjeta barra-grupo" aria-label="Horario en conjunto">
          <div className="grupo-cabecera">
            <p className="mensaje error">{sala.error || "No se pudo abrir la sala."}</p>
            <div className="grupo-acciones">
              {sala.salaActualInfo && (
                <button type="button" className="boton-grupo peligro" onClick={salirDeEsteGrupo}>
                  Salir del grupo
                </button>
              )}
              <button type="button" className="boton-grupo" onClick={sala.salirDeSala}>
                Volver a mi horario
              </button>
            </div>
          </div>
        </section>
      </>
    );
  }

  // Sala abierta por link pero todavía no me uno con mi nombre
  if (!sala.estoyEnSala) {
    const nombresPresentes = sala.integrantes.map(function (p) { return p.nombre; }).join(", ");
    return (
      <>
        {panelAccion}
        <section className="tarjeta barra-grupo" aria-label="Unirse a horario en conjunto">
          <div className="grupo-cabecera">
            <div className="grupo-titulo">
              <h2>
                <span className="punto-vivo" aria-hidden="true"></span>
                Te invitaron a un horario en conjunto
              </h2>
              {nombresPresentes && (
                <span className="ayuda">En este grupo: {nombresPresentes}</span>
              )}
            </div>
            <button type="button" className="boton-grupo" onClick={sala.salirDeSala}>Cancelar</button>
          </div>
          <form className="grupo-form" onSubmit={manejarUnirme}>
            <input
              type="text"
              value={nombreInput}
              onChange={function (e) { setNombreInput(e.target.value); }}
              placeholder="Tu nombre (ej. Diego)"
              maxLength={24}
              autoFocus
              required
            />
            <input
              type="text"
              value={tituloGrupoInput}
              onChange={function (e) { setTituloGrupoInput(e.target.value); }}
              placeholder="Nombre para guardar el grupo (opcional)"
              maxLength={28}
            />
            <button type="submit" className="boton-grupo primario" disabled={ocupado}>
              {ocupado
                ? "Uniéndose…"
                : horarioValido
                  ? "Unirme con " + horarioValido
                  : "Unirme al grupo"}
            </button>
            {renderSelectorHorario("Horario que quieres sincronizar con este grupo")}
          </form>
          {sala.error && <p className="mensaje error grupo-mensaje">{sala.error}</p>}
        </section>
      </>
    );
  }

  // Dentro del grupo en vivo (solo controles de este grupo)
  return (
    <>
      {panelAccion}
      <section className="tarjeta barra-grupo activa" aria-label="Horario en conjunto">
        <div className="grupo-cabecera">
          <div className="grupo-titulo">
            <h2>
              <span className="punto-vivo" aria-hidden="true"></span>
              {tituloActual}
              <span className="codigo-sala" title="Código de sala">#{sala.salaId}</span>
            </h2>
            <span className="ayuda">
              {sala.integrantes.length === 1
                ? "Comparte el link para que tus amigos entren y se sincronicen en vivo."
                : "Toca un nombre para mostrar u ocultar su horario."}
            </span>
          </div>
          <div className="grupo-acciones">
            <button type="button" className="boton-grupo primario" onClick={copiarLink}>
              {copiado ? "¡Link copiado!" : "Copiar link"}
            </button>
            <button
              type="button"
              className="boton-grupo"
              onClick={function () {
                setTituloGrupoInput(tituloActual);
                setEdicionInterna(edicionInterna === "renombrar-grupo" ? "" : "renombrar-grupo");
              }}
            >
              Renombrar grupo
            </button>
            <button
              type="button"
              className="boton-grupo"
              onClick={function () {
                setNombreInput(sala.miNombre || "");
                setEdicionInterna(edicionInterna === "renombrar" ? "" : "renombrar");
              }}
            >
              Mi nombre
            </button>
            <button type="button" className="boton-grupo peligro" onClick={salirDeEsteGrupo}>
              Salir del grupo
            </button>
          </div>
        </div>

        {edicionInterna === "renombrar" && (
          <form className="grupo-form" onSubmit={manejarRenombrar}>
            <input
              type="text"
              value={nombreInput}
              onChange={function (e) { setNombreInput(e.target.value); }}
              placeholder="Tu nombre visible"
              maxLength={24}
              autoFocus
            />
            <button type="submit" className="boton-grupo primario" disabled={ocupado}>
              Guardar
            </button>
            <button type="button" className="boton-grupo" onClick={function () { setEdicionInterna(""); }}>
              Cancelar
            </button>
          </form>
        )}

        {edicionInterna === "renombrar-grupo" && (
          <form className="grupo-form" onSubmit={manejarRenombrarGrupo}>
            <input
              type="text"
              value={tituloGrupoInput}
              onChange={function (e) { setTituloGrupoInput(e.target.value); }}
              placeholder="Nombre de este grupo"
              maxLength={28}
              autoFocus
            />
            <button type="submit" className="boton-grupo primario">
              Guardar
            </button>
            <button type="button" className="boton-grupo" onClick={function () { setEdicionInterna(""); }}>
              Cancelar
            </button>
          </form>
        )}

        <div className="grupo-participantes" role="list" aria-label="Integrantes de la sala">
          {sala.integrantes.map(function (persona) {
            let claseChip = "chip-persona persona-" + persona.color;
            if (!persona.visible) {
              claseChip += " oculto";
            }
            return (
              <div key={persona.id} className={claseChip} role="listitem">
                <button
                  type="button"
                  className="chip-toggle"
                  aria-pressed={persona.visible}
                  title={persona.visible ? "Ocultar de la grilla" : "Mostrar en la grilla"}
                  onClick={function () { sala.alternarVisibilidad(persona.id); }}
                >
                  <span className={"punto-persona persona-" + persona.color} aria-hidden="true"></span>
                  <span className="chip-nombre">
                    {persona.nombre}
                    {persona.esYo && " (tú)"}
                  </span>
                  <span className="chip-cuenta">{persona.nrcs.length}</span>
                </button>
              </div>
            );
          })}
        </div>

        {horarioEnlazadoActual && (
          <div className="grupo-enlace">
            <div className="grupo-enlace-info">
              <span className="grupo-enlace-etiqueta">Horario sincronizado:</span>
              <span className="insignia-enlace">{horarioEnlazadoActual}</span>
            </div>
            <button
              type="button"
              className="boton-quitar-enlace"
              onClick={function () { sala.quitarSincronizacionSala(sala.salaId); }}
            >
              Quitar sincronización
            </button>
            <span className="ayuda grupo-enlace-nota">
              Los cambios que hagas en {horarioEnlazadoActual} se reflejan automáticamente en este grupo.
            </span>
          </div>
        )}

        <div className="grupo-destino">
          <span className="ayuda">Al agregar o quitar cursos en el buscador:</span>
          <div className="destino-botones" role="group" aria-label="A quién aplicar cambios de cursos">
            <button
              type="button"
              aria-pressed={sala.destinoAgregar === "todos"}
              onClick={function () { sala.setDestinoAgregar("todos"); }}
            >
              Para todos ({sala.integrantesVisibles.length})
            </button>
            <button
              type="button"
              aria-pressed={sala.destinoAgregar === "yo"}
              onClick={function () { sala.setDestinoAgregar("yo"); }}
            >
              Solo para mí
            </button>
          </div>
        </div>

        {sala.error && <p className="mensaje error grupo-mensaje">{sala.error}</p>}
      </section>
    </>
  );
}
