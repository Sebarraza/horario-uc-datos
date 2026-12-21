/*
=====================================================================
  PROPÓSITO
  - Ofrecer una forma cómoda de buscar cursos de la UC y armar
    horarios tentativos individuales o en conjunto con amigos.

  DESCRIPCIÓN
  - Lee los cursos desde el JSON que se actualiza cada día en el repositorio
    horario-uc-datos.
  - Permite buscar por sigla o por nombre mientras se escribe.
  - Permite filtrar por área de Formación General, campus, escuela y
    opcionalmente solo secciones sin topes.
  - Muestra los requisitos de cada ramo en un cuadro aparte; el archivo
    de requisitos se descarga recién la primera vez que se abre uno.
  - Al pasar el mouse sobre una sección, se ve dónde caería en la semana.
  - Avisa cuando dos clases chocan y suma los créditos.
  - Guarda varios horarios en el navegador para compararlos.
  - Permite crear o unirse a una sala de Horario en conjunto en tiempo
    real con un link fijo (?sala=...).
  - En el celular separa la búsqueda y el horario en dos vistas, con una
    barra inferior para cambiar entre ellas.
=====================================================================
*/
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Encabezado from "./componentes/Encabezado.jsx";
import Buscador from "./componentes/Buscador.jsx";
import BarraGrupo from "./componentes/BarraGrupo.jsx";
import Grilla from "./componentes/Grilla.jsx";
import Resumen from "./componentes/Resumen.jsx";
import useHorariosGuardados from "./useHorariosGuardados.js";
import useSalaConjunta from "./useSalaConjunta.js";
import Requisitos from "./componentes/Requisitos.jsx";
import { prepararCursos, buscarSecciones, opcionesFiltros, hayFiltros, SIN_FILTROS } from "./datos.js";
import { armarCeldas, armarCeldasGrupo, crearMapaOcupacion } from "./horario.js";

// Requisitos de cada ramo (prerrequisitos, restricciones y equivalencias)
const URL_REQUISITOS = "https://raw.githubusercontent.com/sheinkzx/horario-uc-datos/main/requisitos.json";

// Dirección del listado de cursos que el bot actualiza cada día a las 5 AM
const URL_CURSOS = "https://raw.githubusercontent.com/sheinkzx/horario-uc-datos/main/cursos202720.json";

// Máximo de secciones que se muestran por búsqueda
const LIMITE_RESULTADOS = 150;

export default function App() {
  const [indice, setIndice] = useState(null);
  const [errorCarga, setErrorCarga] = useState("");
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState([]);
  const [totalResultados, setTotalResultados] = useState(0);
  const [buscado, setBuscado] = useState(false);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [soloSinTopes, setSoloSinTopes] = useState(false);
  // Ramo cuyo cuadro de requisitos está abierto (null si no hay ninguno)
  const [ramoRequisitos, setRamoRequisitos] = useState(null);
  const [requisitos, setRequisitos] = useState(null);
  const [errorRequisitos, setErrorRequisitos] = useState("");
  const pidiendoRequisitos = useRef(false);
  const [guardado, setGuardado] = useHorariosGuardados();
  // Vista visible en el celular: "buscar" u "horario" (en pantallas grandes se ven ambas)
  const [vistaMovil, setVistaMovil] = useState("buscar");

  // Carga del listado de cursos desde GitHub
  useEffect(function () {
    fetch(URL_CURSOS)
      .then(function (respuesta) {
        if (!respuesta.ok) {
          throw new Error("HTTP " + respuesta.status);
        }
        return respuesta.json();
      })
      .then(function (filas) {
        setIndice(prepararCursos(filas));
      })
      .catch(function (error) {
        console.error(error);
        setErrorCarga("No se pudo cargar el listado de cursos. Revisa tu conexión e intenta recargar la página.");
      });
  }, []);

  // Índice rápido NRC -> sección actualizada del JSON
  const porNrc = useMemo(function () {
    const mapa = new Map();
    if (indice) {
      for (const item of indice) {
        mapa.set(item.seccion.nrc, item.seccion);
      }
    }
    return mapa;
  }, [indice]);

  // Ref para sincronizar cambios remotos de la sala hacia mi horario local sin ciclos
  const porNrcRef = useRef(porNrc);
  porNrcRef.current = porNrc;
  const nrcsPendientesRemotos = useRef(null);

  const aplicarNrcsRemotosAMiHorario = useCallback(function (nrcs) {
    const mapa = porNrcRef.current;
    if (mapa.size === 0) {
      nrcsPendientesRemotos.current = nrcs;
      return;
    }
    const secciones = [];
    for (const nrc of nrcs) {
      const s = mapa.get(nrc);
      if (s) {
        secciones.push(s);
      }
    }
    setGuardado(function (previo) {
      const actual = previo.horarios[previo.activo] || [];
      const firmaActual = actual.map(function (s) { return s.nrc; }).join(",");
      const firmaNueva = secciones.map(function (s) { return s.nrc; }).join(",");
      if (firmaActual === firmaNueva) {
        return previo;
      }
      const horarios = { ...previo.horarios };
      horarios[previo.activo] = secciones;
      return { ...previo, horarios: horarios };
    });
  }, [setGuardado]);

  // Si llegaron NRCs remotos antes de que terminara de cargar el JSON de cursos, los aplicamos al cargar
  useEffect(function () {
    if (porNrc.size > 0 && nrcsPendientesRemotos.current) {
      const pendientes = nrcsPendientesRemotos.current;
      nrcsPendientesRemotos.current = null;
      aplicarNrcsRemotosAMiHorario(pendientes);
    }
  }, [porNrc, aplicarNrcsRemotosAMiHorario]);

  const sala = useSalaConjunta({
    alCambiarMisNrcsRemotos: aplicarNrcsRemotosAMiHorario
  });

  // Permite alternar entre ver tu horario personal y el Horario en conjunto sin salir de la sala
  const [viendoGrupo, setViendoGrupo] = useState(function () {
    return Boolean(sala.salaId);
  });
  // Formulario global abierto desde el encabezado: "" | "crear" | "entrar"
  const [accionGrupo, setAccionGrupo] = useState("");

  useEffect(function () {
    if (!sala.salaId) {
      setViendoGrupo(false);
    }
  }, [sala.salaId]);

  const lista = useMemo(function () {
    const actual = guardado.horarios[guardado.activo] || [];
    if (porNrc.size === 0) {
      return actual;
    }
    return actual.map(function (s) {
      return porNrc.get(s.nrc) || s;
    });
  }, [guardado, porNrc]);

  // Opciones de los menús de filtro, calculadas una vez al cargar los cursos
  const opciones = useMemo(function () {
    if (!indice) {
      return { campus: [], escuelas: [], areas: [] };
    }
    return opcionesFiltros(indice);
  }, [indice]);

  // Participantes visibles de la sala resueltos a secciones completas
  const modoGrupo = Boolean(viendoGrupo && sala.estado === "conectado" && sala.integrantes.length > 0);

  const participantesVisibles = useMemo(function () {
    if (!modoGrupo) {
      return [];
    }
    const localesPorNrc = new Map();
    for (const s of lista) {
      localesPorNrc.set(s.nrc, s);
    }
    return sala.integrantesVisibles.map(function (persona) {
      const secciones = [];
      for (const nrc of persona.nrcs) {
        const s = porNrc.get(nrc) || localesPorNrc.get(nrc);
        if (s) {
          secciones.push(s);
        }
      }
      return {
        id: persona.id,
        nombre: persona.nombre,
        color: persona.color,
        esYo: persona.esYo,
        secciones: secciones
      };
    });
  }, [modoGrupo, sala.integrantesVisibles, porNrc, lista]);

  const { celdas, topes, libres, ramosComunes } = useMemo(function () {
    if (modoGrupo) {
      return armarCeldasGrupo(participantesVisibles, vistaPrevia);
    }
    const individual = armarCeldas(lista, vistaPrevia);
    return { celdas: individual.celdas, topes: individual.topes, libres: null, ramosComunes: [] };
  }, [modoGrupo, participantesVisibles, lista, vistaPrevia]);

  // Mapa de ocupación para el filtro "Solo sin topes" y las etiquetas del buscador
  const mapaOcupacion = useMemo(function () {
    if (modoGrupo) {
      return crearMapaOcupacion(participantesVisibles);
    }
    if (lista.length === 0) {
      return [];
    }
    return crearMapaOcupacion([
      { id: "yo", nombre: "Tú", color: 0, esYo: true, secciones: lista }
    ]);
  }, [modoGrupo, participantesVisibles, lista]);

  function buscar(texto, filtrosUsados) {
    if (filtrosUsados === undefined) {
      filtrosUsados = filtros;
    }
    setConsulta(texto);
    const limpia = texto.trim();
    // Con menos de 2 letras y sin filtros no se busca, para no llenar la lista de resultados
    let muyCorta = limpia.length < 2;
    if (limpia.length === 0 && hayFiltros(filtrosUsados)) {
      muyCorta = false;
    }
    if (!indice || muyCorta) {
      setResultados([]);
      setTotalResultados(0);
      setBuscado(false);
      return;
    }
    const encontradas = buscarSecciones(indice, limpia, filtrosUsados);
    setTotalResultados(encontradas.length);
    setResultados(encontradas.slice(0, LIMITE_RESULTADOS));
    setBuscado(true);
  }

  // Abre el cuadro de requisitos; la primera vez descarga el archivo
  function verRequisitos(seccion) {
    setRamoRequisitos({ sigla: seccion.sigla, nombre: seccion.nombre });
    if (requisitos || pidiendoRequisitos.current) {
      return;
    }
    pidiendoRequisitos.current = true;
    setErrorRequisitos("");
    fetch(URL_REQUISITOS)
      .then(function (respuesta) {
        if (!respuesta.ok) {
          throw new Error("HTTP " + respuesta.status);
        }
        return respuesta.json();
      })
      .then(function (datos) {
        setRequisitos(datos);
      })
      .catch(function (error) {
        console.error(error);
        setErrorRequisitos("No se pudieron cargar los requisitos. Revisa tu conexión e intenta de nuevo.");
      })
      .finally(function () {
        pidiendoRequisitos.current = false;
      });
  }

  // Al tocar una sigla dentro de los requisitos, se cierra el cuadro y se busca ese ramo
  function buscarDesdeRequisitos(sigla) {
    setRamoRequisitos(null);
    buscarDesdeResumen(sigla);
  }

  // Cambia un filtro y repite la búsqueda con el texto que ya estaba escrito
  function filtrar(nuevos) {
    setFiltros(nuevos);
    buscar(consulta, nuevos);
  }

  function calcularSiguienteListaLocal(actual, seccion, forzarAccion) {
    const tieneNrc = actual.some(function (s) { return s.nrc === seccion.nrc; });
    const quitar = forzarAccion === "quitar" || (forzarAccion !== "agregar" && tieneNrc);
    if (quitar) {
      return actual.filter(function (s) { return s.nrc !== seccion.nrc; });
    }
    if (tieneNrc) {
      return actual;
    }
    const nueva = actual.slice();
    const mismoRamo = nueva.findIndex(function (s) { return s.sigla === seccion.sigla; });
    if (mismoRamo !== -1) {
      nueva.splice(mismoRamo, 1, seccion);
    } else {
      nueva.push(seccion);
    }
    return nueva;
  }

  function alternar(seccion, soloLocal) {
    const enSalaActiva = Boolean(!soloLocal && sala.estoyEnSala && modoGrupo);

    if (enSalaActiva) {
      const objetivos = sala.destinoAgregar === "todos"
        ? participantesVisibles
        : participantesVisibles.filter(function (p) { return p.esYo; });

      // Si todos los objetivos ya tienen esta sección, se quita; si no, se agrega a todos los objetivos
      const todosLaTienen = objetivos.length > 0 && objetivos.every(function (p) {
        return p.secciones.some(function (s) { return s.nrc === seccion.nrc; });
      });
      const accion = todosLaTienen ? "quitar" : "agregar";

      const nrcsPorId = {};
      let meIncluye = false;
      for (const persona of objetivos) {
        if (persona.esYo) {
          meIncluye = true;
        }
        const siguienteSecciones = calcularSiguienteListaLocal(persona.secciones, seccion, accion);
        nrcsPorId[persona.id] = siguienteSecciones.map(function (s) { return s.nrc; });
      }

      if (meIncluye) {
        setGuardado(function (previo) {
          const actual = previo.horarios[previo.activo] || [];
          const nueva = calcularSiguienteListaLocal(actual, seccion, accion);
          const horarios = { ...previo.horarios };
          horarios[previo.activo] = nueva;
          return { ...previo, horarios: horarios };
        });
      }
      sala.guardarNrcsMultiples(nrcsPorId);
      setVistaPrevia(null);
      return;
    }

    // Modo individual (o quitar desde "Mis cursos")
    let nuevaListaNrcs = null;
    setGuardado(function (previo) {
      const actual = previo.horarios[previo.activo] || [];
      const nueva = calcularSiguienteListaLocal(actual, seccion);
      nuevaListaNrcs = nueva.map(function (s) { return s.nrc; });
      const horarios = { ...previo.horarios };
      horarios[previo.activo] = nueva;
      return { ...previo, horarios: horarios };
    });
    if (sala.estoyEnSala && nuevaListaNrcs) {
      sala.guardarNrcsMultiples({ [sala.miId]: nuevaListaNrcs });
    }
    setVistaPrevia(null);
  }

  function cambiarVistaMovil(vista) {
    setVistaMovil(vista);
    setVistaPrevia(null);
    window.scrollTo(0, 0);
  }

  // Desde "Mis cursos" se busca un ramo y, en el celular, se pasa a la vista de búsqueda
  function buscarDesdeResumen(texto) {
    buscar(texto);
    cambiarVistaMovil("buscar");
  }

  function elegirHorario(nombre) {
    setViendoGrupo(false);
    setGuardado(function (previo) {
      return { ...previo, activo: nombre };
    });
    if (sala.estoyEnSala && guardado.horarios[nombre]) {
      const nrcs = guardado.horarios[nombre].map(function (s) { return s.nrc; });
      sala.guardarNrcsMultiples({ [sala.miId]: nrcs });
    }
  }

  function siguienteNombreHorario(horarios) {
    const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (const letra of letras) {
      if (!horarios["Horario " + letra]) {
        return "Horario " + letra;
      }
    }
    let numero = 27;
    while (horarios["Horario " + numero]) {
      numero += 1;
    }
    return "Horario " + numero;
  }

  function crearHorario() {
    setViendoGrupo(false);
    setGuardado(function (previo) {
      const nombre = siguienteNombreHorario(previo.horarios);
      const horarios = { ...previo.horarios };
      horarios[nombre] = [];
      return { horarios: horarios, activo: nombre };
    });
  }

  function copiarHorario() {
    setViendoGrupo(false);
    setGuardado(function (previo) {
      const nombre = siguienteNombreHorario(previo.horarios);
      const horarios = { ...previo.horarios };
      horarios[nombre] = (previo.horarios[previo.activo] || []).slice();
      return { horarios: horarios, activo: nombre };
    });
  }

  function borrarHorario(nombreObjetivo) {
    const objetivo = typeof nombreObjetivo === "string" ? nombreObjetivo : guardado.activo;
    if (!guardado.horarios[objetivo] || Object.keys(guardado.horarios).length <= 1) {
      return;
    }
    if (!confirm("¿Borrar " + objetivo + "?")) {
      return;
    }
    setGuardado(function (previo) {
      if (!previo.horarios[objetivo] || Object.keys(previo.horarios).length <= 1) {
        return previo;
      }
      const horarios = { ...previo.horarios };
      delete horarios[objetivo];
      const siguienteActivo = previo.activo === objetivo ? Object.keys(horarios)[0] : previo.activo;
      return { horarios: horarios, activo: siguienteActivo };
    });
  }

  const conteosHorarios = useMemo(function () {
    const conteos = {};
    for (const [nombre, secciones] of Object.entries(guardado.horarios)) {
      conteos[nombre] = Array.isArray(secciones) ? secciones.length : 0;
    }
    return conteos;
  }, [guardado.horarios]);

  // En modo grupo "Para todos", una sección se marca elegida si todos los visibles la tienen
  const elegidasBuscador = useMemo(function () {
    if (modoGrupo && sala.estoyEnSala && sala.destinoAgregar === "todos" && participantesVisibles.length > 0) {
      const primero = participantesVisibles[0].secciones;
      return primero.filter(function (s) {
        return participantesVisibles.every(function (p) {
          return p.secciones.some(function (x) { return x.nrc === s.nrc; });
        });
      });
    }
    return lista;
  }, [modoGrupo, sala.estoyEnSala, sala.destinoAgregar, participantesVisibles, lista]);

  const textoBotonAgregar = modoGrupo && sala.estoyEnSala && sala.destinoAgregar === "todos" && participantesVisibles.length > 1
    ? "Agregar a todos"
    : "Agregar";

  function elegirSala(id) {
    setAccionGrupo("");
    if (sala.salaId !== id) {
      sala.abrirSala(id);
    }
    setViendoGrupo(true);
    setVistaMovil("horario");
  }

  function alternarAccionGrupo(tipo) {
    setAccionGrupo(function (prev) { return prev === tipo ? "" : tipo; });
    setVistaMovil("horario");
  }

  return (
    <div className="pagina">
      <Encabezado
        nombres={Object.keys(guardado.horarios)}
        conteosHorarios={conteosHorarios}
        activo={guardado.activo}
        alElegir={elegirHorario}
        alCrear={crearHorario}
        alCopiar={copiarHorario}
        alBorrar={borrarHorario}
        salasGuardadas={sala.salasGuardadas}
        salaActivaId={sala.salaId}
        viendoGrupo={viendoGrupo}
        alElegirSala={elegirSala}
        alNuevoGrupo={function () { alternarAccionGrupo("crear"); }}
        alEntrarGrupo={function () { alternarAccionGrupo("entrar"); }}
        accionGrupoActiva={accionGrupo}
      />
      <main className={"vista-" + vistaMovil}>
        <Buscador
          cargando={indice === null && !errorCarga}
          errorCarga={errorCarga}
          consulta={consulta}
          buscado={buscado}
          resultados={resultados}
          total={totalResultados}
          elegidas={elegidasBuscador}
          alBuscar={buscar}
          filtros={filtros}
          opciones={opciones}
          alFiltrar={filtrar}
          alVerRequisitos={verRequisitos}
          alAlternar={function (s) { alternar(s, false); }}
          alVerPrevia={setVistaPrevia}
          soloSinTopes={soloSinTopes}
          alCambiarSoloSinTopes={setSoloSinTopes}
          mapaOcupacion={mapaOcupacion}
          modoGrupo={modoGrupo}
          textoBotonAgregar={textoBotonAgregar}
        />
        <section className="semana" aria-label="Mi horario">
          <BarraGrupo
            sala={sala}
            listaActual={lista}
            viendoGrupo={viendoGrupo}
            alCambiarVistaGrupo={setViendoGrupo}
            accionGrupo={accionGrupo}
            alCerrarAccionGrupo={function () { setAccionGrupo(""); }}
          />
          <Grilla
            celdas={celdas}
            topes={topes}
            modoGrupo={modoGrupo}
            libres={libres}
            participantes={participantesVisibles}
            ramosComunes={ramosComunes}
          />
          <Resumen
            lista={lista}
            alQuitar={function (s) { alternar(s, true); }}
            alBuscar={buscarDesdeResumen}
          />
        </section>
      </main>
      {ramoRequisitos && (
        <Requisitos
          sigla={ramoRequisitos.sigla}
          nombre={ramoRequisitos.nombre}
          requisitos={requisitos}
          error={errorRequisitos}
          alCerrar={function () { setRamoRequisitos(null); }}
          alBuscar={buscarDesdeRequisitos}
        />
      )}
      <nav className="barra-movil" aria-label="Cambiar de vista">
        <button
          type="button"
          aria-pressed={vistaMovil === "buscar"}
          onClick={function () { cambiarVistaMovil("buscar"); }}
        >
          Buscar
        </button>
        <button
          type="button"
          aria-pressed={vistaMovil === "horario"}
          onClick={function () { cambiarVistaMovil("horario"); }}
        >
          {modoGrupo ? "Grupo" : "Mi horario"}
          {lista.length > 0 && <span className="contador">{lista.length}</span>}
        </button>
      </nav>
    </div>
  );
}
