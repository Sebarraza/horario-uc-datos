/*
=====================================================================
  PROPÓSITO
  - Dibujar el horario semanal por módulos, tanto en modo individual
    como en modo Horario en conjunto (con varios integrantes).

  DESCRIPCIÓN
  - Muestra una fila por módulo, con la pausa de almuerzo marcada.
  - En modo individual pinta cada clase según su tipo (cátedra, etc.).
  - En modo conjunto pinta cada clase según quién la tiene, agrupa
    los ramos en común y resalta los bloques libres para todos.
  - Marca los topes y muestra con borde punteado la sección que se
    está mirando en el buscador.
  - En el celular oculta la columna del sábado si no tiene clases,
    para que la semana quepa sin deslizar hacia el lado.
=====================================================================
*/
import { useState } from "react";
import { DIAS_LARGOS, MODULOS, TIPOS, formatoHora, inicialesNombre } from "../horario.js";
import { IconoDescargar } from "./Iconos.jsx";
import ExportarHorario from "./ExportarHorario.jsx";

const LETRAS_DIAS = ["L", "M", "W", "J", "V", "S"];

// El almuerzo va después del módulo 4
const MODULO_ANTES_ALMUERZO = 4;

function Clase({ entrada, modoGrupo }) {
  let clase = "clase";
  if (modoGrupo && !entrada.esVista) {
    if (entrada.enComun) {
      clase += " clase-comun";
    } else if (entrada.duenos && entrada.duenos.length > 0) {
      clase += " clase-persona persona-" + entrada.duenos[0].color;
    } else {
      clase += " tipo-" + entrada.categoria;
    }
  } else {
    clase += " tipo-" + entrada.categoria;
  }

  if (entrada.esVista) {
    clase += " vista";
  }
  if (entrada.tope) {
    clase += " tope";
  }

  let detalle = entrada.seccion.nombre + ", " + entrada.bloque.tipoNombre;
  if (entrada.bloque.sala) {
    detalle += ", sala " + entrada.bloque.sala;
  }
  if (modoGrupo && !entrada.esVista && entrada.duenos && entrada.duenos.length > 0) {
    const nombres = entrada.duenos.map(function (d) { return d.nombre; }).join(", ");
    detalle = nombres + " — " + detalle;
  }

  if (modoGrupo && !entrada.esVista && entrada.duenos && entrada.duenos.length > 0) {
    return (
      <div className={clase} title={detalle}>
        {entrada.enComun ? (
          <span className="clase-puntos" aria-hidden="true">
            {entrada.duenos.map(function (d) {
              return <span key={d.id} className={"punto-mini persona-" + d.color}></span>;
            })}
          </span>
        ) : (
          <span className="clase-inicial">{inicialesNombre(entrada.duenos[0].nombre)}</span>
        )}
        <span className="clase-sigla">{entrada.seccion.sigla}</span>
        <span className="clase-seccion">-{entrada.seccion.seccion}</span>
      </div>
    );
  }

  return (
    <div className={clase} title={detalle}>
      <span className="clase-sigla">{entrada.seccion.sigla}</span>
      <span className="clase-seccion">-{entrada.seccion.seccion}</span>
    </div>
  );
}

export default function Grilla({
  celdas, topes, modoGrupo, libres, participantes, ramosComunes,
  tituloExportar, subtituloExportar
}) {
  const [exportarAbierto, setExportarAbierto] = useState(false);

  let textoTopes = topes.length + " topes";
  if (topes.length === 1) {
    textoTopes = "1 tope";
  }

  // Revisa si alguna clase cae el sábado (última columna)
  let haySabado = false;
  for (const fila of celdas) {
    if (fila[5] && fila[5].length > 0) {
      haySabado = true;
    }
  }
  let claseTabla = "tabla-horario";
  if (!haySabado) {
    claseTabla += " sin-sabado";
  }

  const filas = [];
  MODULOS.forEach(function (modulo, m) {
    filas.push(
      <tr key={modulo.numero}>
        <th scope="row" className="hora">{formatoHora(modulo.inicio)}</th>
        {celdas[m].map(function (celda, d) {
          const esLibre = Boolean(modoGrupo && libres && libres[m] && libres[m][d]);
          return (
            <td
              key={d}
              className={esLibre ? "celda-libre" : undefined}
              title={esLibre ? "Libre para todos" : undefined}
            >
              {celda.map(function (entrada, i) {
                return (
                  <Clase
                    key={entrada.seccion.nrc + "-" + i + (entrada.esVista ? "-v" : "")}
                    entrada={entrada}
                    modoGrupo={modoGrupo}
                  />
                );
              })}
            </td>
          );
        })}
      </tr>
    );
    if (modulo.numero === MODULO_ANTES_ALMUERZO) {
      filas.push(
        <tr key="almuerzo" className="almuerzo">
          <th scope="row" className="hora">13:30</th>
          <td colSpan={5}>Almuerzo</td>
          {/* Celda aparte para el sábado, así se puede ocultar en el celular */}
          <td className="almuerzo-sabado"></td>
        </tr>
      );
    }
  });

  return (
    <div className="tarjeta">
      <div className="tarjeta-cabecera">
        <div className="grilla-titulo-grupo">
          <h2>{modoGrupo ? "Semana en conjunto" : "Semana"}</h2>
          {topes.length > 0 && (
            <span className="insignia-tope">{textoTopes}</span>
          )}
        </div>
        <button
          type="button"
          className="boton-exportar"
          onClick={function () { setExportarAbierto(true); }}
        >
          <IconoDescargar />
          <span>Exportar imagen</span>
        </button>
      </div>

      <div className="tabla-contenedor">
        <table className={claseTabla}>
          <thead>
            <tr>
              <th aria-hidden="true"></th>
              {LETRAS_DIAS.map(function (letra, d) {
                return <th key={letra} scope="col" title={DIAS_LARGOS[d]}>{letra}</th>;
              })}
            </tr>
          </thead>
          <tbody>{filas}</tbody>
        </table>
      </div>

      {modoGrupo ? (
        <ul className="leyenda">
          {(participantes || []).map(function (p) {
            return (
              <li key={p.id}>
                <span className={"muestra persona-" + p.color}></span>
                {p.nombre}{p.esYo ? " (tú)" : ""}
              </li>
            );
          })}
          <li>
            <span className="muestra muestra-comun"></span>
            Ramo en común
          </li>
          <li>
            <span className="muestra muestra-libre"></span>
            Libre para todos
          </li>
        </ul>
      ) : (
        <ul className="leyenda">
          {TIPOS.map(function (tipo) {
            return (
              <li key={tipo.clave}>
                <span className={"muestra tipo-" + tipo.clave}></span>
                {tipo.nombre}
              </li>
            );
          })}
        </ul>
      )}

      {modoGrupo && ramosComunes && ramosComunes.length > 0 && (
        <div className="ramos-comunes">
          <p className="ramos-comunes-titulo">Ramos que comparten:</p>
          <ul>
            {ramosComunes.map(function (item) {
              const nombres = item.duenos.map(function (d) { return d.nombre; }).join(", ");
              return (
                <li key={item.seccion.nrc}>
                  <strong>{item.seccion.sigla}-{item.seccion.seccion}</strong> {item.seccion.nombre}
                  <span className="ramos-comunes-quienes"> ({nombres})</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {topes.length > 0 && (
        <ul className="lista-topes">
          {topes.map(function (t, i) {
            const prefijo = t.persona ? "Tope de " + t.persona + " el " : "Tope el ";
            return (
              <li key={i}>
                {prefijo}{DIAS_LARGOS[t.dia]} a las {formatoHora(MODULOS[t.modulo - 1].inicio)}: {t.siglas.join(" con ")}
              </li>
            );
          })}
        </ul>
      )}

      {exportarAbierto && (
        <ExportarHorario
          celdas={celdas}
          modoGrupo={modoGrupo}
          libres={libres}
          participantes={participantes}
          titulo={tituloExportar}
          subtitulo={subtituloExportar}
          alCerrar={function () { setExportarAbierto(false); }}
        />
      )}
    </div>
  );
}
