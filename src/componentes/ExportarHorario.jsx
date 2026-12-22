/*
=====================================================================
  PROPÓSITO
  - Mostrar un cuadro modal para previsualizar el horario semanal y
    descargarlo como imagen eligiendo formato (PNG, JPG, WebP o SVG)
    y tema (claro u oscuro).

  DESCRIPCIÓN
  - Renderiza una vista previa instantánea usando el SVG generado
    con el mismo layout de descarga.
  - Permite cambiar entre tema claro y oscuro antes de exportar.
  - Descarga el archivo con un nombre limpio según el horario o grupo.
=====================================================================
*/
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FORMATOS_IMAGEN,
  descargarImagenHorario,
  generarSvgHorario,
  nombreArchivoHorario
} from "../exportarImagen.js";
import { IconoDescargar, IconoQuitar } from "./Iconos.jsx";

function temaSistemaInicial() {
  if (typeof document !== "undefined") {
    const actual = document.documentElement.dataset.tema;
    if (actual === "claro" || actual === "oscuro") {
      return actual;
    }
  }
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
  }
  return "claro";
}

export default function ExportarHorario({
  celdas, modoGrupo, libres, participantes, titulo, subtitulo, alCerrar
}) {
  const dialogo = useRef(null);
  const [formato, setFormato] = useState("png");
  const [tema, setTema] = useState(temaSistemaInicial);
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState("");
  const [urlPrevia, setUrlPrevia] = useState("");

  useEffect(function () {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) {
      elemento.showModal();
    }
  }, []);

  const opcionesImagen = useMemo(function () {
    return {
      celdas: celdas,
      modoGrupo: modoGrupo,
      libres: libres,
      participantes: participantes,
      titulo: titulo || (modoGrupo ? "Horario en conjunto" : "Mi horario"),
      periodo: "2027-1",
      subtitulo: subtitulo || "",
      tema: tema
    };
  }, [celdas, modoGrupo, libres, participantes, titulo, subtitulo, tema]);

  // Genera una vista previa SVG segura mediante Blob URL
  useEffect(function () {
    const svg = generarSvgHorario(opcionesImagen);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    setUrlPrevia(url);
    return function () {
      URL.revokeObjectURL(url);
    };
  }, [opcionesImagen]);

  const formatoActual = FORMATOS_IMAGEN.find(function (f) { return f.id === formato; }) || FORMATOS_IMAGEN[0];
  const nombreArchivo = nombreArchivoHorario(opcionesImagen.titulo, formatoActual.extension);

  function alTocarFondo(evento) {
    if (evento.target === dialogo.current) {
      alCerrar();
    }
  }

  async function manejarDescarga() {
    setDescargando(true);
    setError("");
    try {
      await descargarImagenHorario(opcionesImagen, formato);
    } catch (err) {
      console.error("Error al exportar imagen:", err);
      setError("No se pudo generar la imagen. Intenta con otro formato.");
    } finally {
      setDescargando(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      className="dialogo-exportar"
      onClose={alCerrar}
      onClick={alTocarFondo}
      aria-labelledby="titulo-exportar"
    >
      <div className="dialogo-cuerpo">
        <div className="dialogo-cabecera">
          <div className="dialogo-titulo-grupo">
            <h2 id="titulo-exportar">Exportar horario como imagen</h2>
            <span className="total">{opcionesImagen.titulo}</span>
          </div>
          <button type="button" className="boton-icono" onClick={alCerrar} aria-label="Cerrar">
            <IconoQuitar />
          </button>
        </div>

        <div className="exportar-previa">
          {urlPrevia && (
            <img
              src={urlPrevia}
              alt={"Vista previa del horario " + opcionesImagen.titulo}
            />
          )}
        </div>

        <div className="exportar-controles">
          <div className="exportar-grupo">
            <span className="exportar-etiqueta">Formato de archivo</span>
            <div className="exportar-formatos" role="group" aria-label="Formato de imagen">
              {FORMATOS_IMAGEN.map(function (f) {
                return (
                  <button
                    key={f.id}
                    type="button"
                    className="opcion-formato"
                    aria-pressed={formato === f.id}
                    onClick={function () { setFormato(f.id); }}
                  >
                    <strong>{f.nombre}</strong>
                    <span>{f.descripcion}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="exportar-grupo">
            <span className="exportar-etiqueta">Tema de la imagen</span>
            <div className="exportar-temas" role="group" aria-label="Tema de la imagen">
              <button
                type="button"
                className="opcion-tema"
                aria-pressed={tema === "claro"}
                onClick={function () { setTema("claro"); }}
              >
                Claro
              </button>
              <button
                type="button"
                className="opcion-tema"
                aria-pressed={tema === "oscuro"}
                onClick={function () { setTema("oscuro"); }}
              >
                Oscuro
              </button>
            </div>
          </div>
        </div>

        {error && <p className="mensaje error exportar-error">{error}</p>}

        <div className="exportar-pie">
          <span className="ayuda exportar-archivo">Archivo: <code>{nombreArchivo}</code></span>
          <div className="exportar-botones">
            <button type="button" className="boton-grupo" onClick={alCerrar}>
              Cerrar
            </button>
            <button
              type="button"
              className="boton-grupo primario boton-exportar-descargar"
              disabled={descargando}
              onClick={manejarDescarga}
            >
              <IconoDescargar />
              <span>{descargando ? "Generando…" : "Descargar " + formatoActual.nombre}</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
