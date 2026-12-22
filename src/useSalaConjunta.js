/*
=====================================================================
  PROPÓSITO
  - Manejar una sala de horario en conjunto sincronizada en tiempo
    real con Firebase Firestore, identificada por un link fijo (?sala=).

  DESCRIPCIÓN
  - Detecta automáticamente si la URL trae ?sala=<id>.
  - Permite crear una sala nueva, unirse por link/código, cambiar de
    nombre, ocultar/mostrar integrantes temporalmente y salir.
  - Mantiene una identidad local (miId) en localStorage para saber
    cuál integrante de la sala eres tú al recargar la página.
=====================================================================
*/
import { useEffect, useMemo, useState } from "react";
import { deleteField, doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { db, firebaseConfigurado } from "./firebase.js";

const CLAVE_PERFIL = "horario-uc-perfil-v1";
const CLAVE_SALAS = "horario-uc-salas-v1";
const ALFABETO_ID = "abcdefghjkmnpqrstuvwxyz23456789";
export const TOTAL_COLORES_GRUPO = 8;

function cargarSalasGuardadas() {
  try {
    const texto = localStorage.getItem(CLAVE_SALAS);
    if (!texto) {
      return [];
    }
    const lista = JSON.parse(texto);
    if (!Array.isArray(lista)) {
      return [];
    }
    return lista
      .filter(function (item) {
        return item && typeof item.id === "string" && item.id.length >= 6;
      })
      .map(function (item) {
        return {
          id: item.id,
          titulo: typeof item.titulo === "string" ? item.titulo : "Grupo",
          horarioEnlazado: typeof item.horarioEnlazado === "string" ? item.horarioEnlazado : ""
        };
      });
  } catch (error) {
    console.warn("No se pudo leer la lista de salas guardadas", error);
    return [];
  }
}

function guardarSalasGuardadas(lista) {
  try {
    localStorage.setItem(CLAVE_SALAS, JSON.stringify(lista));
  } catch (error) {
    console.warn("No se pudo guardar la lista de salas", error);
  }
}

function generarId(largo) {
  let resultado = "";
  const bytes = new Uint8Array(largo);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < largo; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < largo; i++) {
    resultado += ALFABETO_ID[bytes[i] % ALFABETO_ID.length];
  }
  return resultado;
}

function cargarPerfil() {
  try {
    const texto = localStorage.getItem(CLAVE_PERFIL);
    if (texto) {
      const datos = JSON.parse(texto);
      if (datos && typeof datos.id === "string" && datos.id.length >= 6) {
        return {
          id: datos.id,
          nombre: typeof datos.nombre === "string" ? datos.nombre : ""
        };
      }
    }
  } catch (error) {
    console.warn("No se pudo leer el perfil local", error);
  }
  const nuevo = { id: "u_" + generarId(8), nombre: "" };
  try {
    localStorage.setItem(CLAVE_PERFIL, JSON.stringify(nuevo));
  } catch (error) {
    console.warn("No se pudo guardar el perfil local", error);
  }
  return nuevo;
}

function guardarPerfil(perfil) {
  try {
    localStorage.setItem(CLAVE_PERFIL, JSON.stringify(perfil));
  } catch (error) {
    console.warn("No se pudo guardar el perfil local", error);
  }
}

export function extraerIdSala(texto) {
  const limpio = (texto || "").trim();
  if (!limpio) {
    return "";
  }
  try {
    if (limpio.includes("sala=")) {
      const url = new URL(limpio.startsWith("http") ? limpio : "https://ejemplo.cl/" + limpio.replace(/^\?/, "?"));
      const parametro = url.searchParams.get("sala");
      if (parametro) {
        return parametro.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
      }
    }
  } catch {
    // Si no es una URL válida, intentamos extraer el parámetro a mano
    const match = limpio.match(/sala=([a-zA-Z0-9_-]{6,24})/);
    if (match) {
      return match[1].toLowerCase();
    }
  }
  return limpio.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
}

function leerSalaDesdeUrl() {
  if (typeof window === "undefined") {
    return "";
  }
  const params = new URLSearchParams(window.location.search);
  return extraerIdSala(params.get("sala") || "");
}

function actualizarUrlSala(salaId) {
  if (typeof window === "undefined") {
    return;
  }
  const url = new URL(window.location.href);
  if (salaId) {
    url.searchParams.set("sala", salaId);
  } else {
    url.searchParams.delete("sala");
  }
  window.history.replaceState({}, "", url.toString());
}

export function urlDeSala(salaId) {
  if (typeof window === "undefined" || !salaId) {
    return "";
  }
  const url = new URL(window.location.href);
  url.searchParams.set("sala", salaId);
  return url.toString();
}

function elegirColorLibre(integrantesMap) {
  const usados = new Set(
    Object.values(integrantesMap || {}).map(function (m) { return m.color; })
  );
  for (let i = 0; i < TOTAL_COLORES_GRUPO; i++) {
    if (!usados.has(i)) {
      return i;
    }
  }
  return Object.keys(integrantesMap || {}).length % TOTAL_COLORES_GRUPO;
}

export default function useSalaConjunta() {
  const [perfil, setPerfil] = useState(cargarPerfil);
  const [salasGuardadas, setSalasGuardadas] = useState(cargarSalasGuardadas);
  const [salaId, setSalaId] = useState(leerSalaDesdeUrl);
  const [integrantesMap, setIntegrantesMap] = useState({});
  const [estado, setEstado] = useState("inactivo"); // inactivo | conectando | conectado | error | no_encontrada
  const [error, setError] = useState("");
  const [ocultos, setOcultos] = useState(function () { return new Set(); });
  const [destinoAgregar, setDestinoAgregar] = useState("todos"); // "todos" | "yo"

  function registrarSalaEnLista(id, tituloOpcional, horarioEnlazadoOpcional) {
    if (!id) {
      return;
    }
    setSalasGuardadas(function (prev) {
      const tituloLimpio = (tituloOpcional || "").trim().slice(0, 28);
      const existente = prev.find(function (s) { return s.id === id; });
      let siguiente;
      if (existente) {
        siguiente = prev.map(function (s) {
          if (s.id !== id) {
            return s;
          }
          return {
            id: s.id,
            titulo: tituloLimpio || s.titulo,
            horarioEnlazado: horarioEnlazadoOpcional !== undefined
              ? horarioEnlazadoOpcional
              : (s.horarioEnlazado || "")
          };
        });
      } else {
        const tituloPorDefecto = tituloLimpio || ("Grupo " + (prev.length + 1));
        siguiente = prev.concat([{
          id: id,
          titulo: tituloPorDefecto,
          horarioEnlazado: horarioEnlazadoOpcional || ""
        }]);
      }
      guardarSalasGuardadas(siguiente);
      return siguiente;
    });
  }

  // Suscripción en tiempo real a la sala activa
  useEffect(function () {
    if (!salaId) {
      setIntegrantesMap({});
      setEstado("inactivo");
      setError("");
      return;
    }
    if (!firebaseConfigurado || !db) {
      setEstado("error");
      setError("Falta configurar las credenciales de Firebase en .env.local.");
      return;
    }

    setEstado("conectando");
    setError("");
    const refSala = doc(db, "salas", salaId);

    const cancelar = onSnapshot(
      refSala,
      function (snap) {
        if (!snap.exists()) {
          setIntegrantesMap({});
          setEstado("no_encontrada");
          setError("No se encontró esta sala. Revisa que el link esté completo.");
          return;
        }
        const datos = snap.data() || {};
        const mapa = datos.integrantes && typeof datos.integrantes === "object"
          ? datos.integrantes
          : {};
        setIntegrantesMap(mapa);
        setEstado("conectado");
        setError("");

        // Si ya soy integrante de esta sala, aseguro que esté en mi lista local de grupos
        const yo = mapa[perfil.id];
        if (yo) {
          registrarSalaEnLista(salaId);
        }
      },
      function (err) {
        console.error("Error al escuchar la sala:", err);
        setEstado("error");
        setError("No se pudo conectar con la sala. Revisa tu conexión o las reglas de Firestore.");
      }
    );

    return cancelar;
  }, [salaId, perfil.id]);

  // Lista ordenada de integrantes (yo primero, luego alfabético)
  const integrantes = useMemo(function () {
    return Object.entries(integrantesMap)
      .map(function ([id, datos]) {
        return {
          id: id,
          nombre: (datos && datos.nombre) || "Sin nombre",
          color: typeof datos?.color === "number" ? datos.color % TOTAL_COLORES_GRUPO : 0,
          nrcs: Array.isArray(datos?.nrcs) ? datos.nrcs : [],
          esYo: id === perfil.id,
          visible: !ocultos.has(id)
        };
      })
      .sort(function (a, b) {
        if (a.esYo !== b.esYo) {
          return a.esYo ? -1 : 1;
        }
        return a.nombre.localeCompare(b.nombre, "es");
      });
  }, [integrantesMap, perfil.id, ocultos]);

  const estoyEnSala = Boolean(salaId && integrantesMap[perfil.id]);
  const integrantesVisibles = useMemo(function () {
    return integrantes.filter(function (m) { return m.visible; });
  }, [integrantes]);

  function actualizarPerfilNombre(nombreLimpio) {
    setPerfil(function (prev) {
      const siguiente = { ...prev, nombre: nombreLimpio };
      guardarPerfil(siguiente);
      return siguiente;
    });
  }

  async function crearSala(nombreIngresado, nrcsIniciales, tituloSala, horarioEnlazado) {
    if (!firebaseConfigurado || !db) {
      setError("Falta configurar Firebase en .env.local para crear una sala en tiempo real.");
      return null;
    }
    const nombreLimpio = (nombreIngresado || "").trim().slice(0, 24) || "Yo";
    const nuevoId = generarId(10);
    const nrcs = Array.from(new Set(nrcsIniciales || []));

    actualizarPerfilNombre(nombreLimpio);
    setOcultos(new Set());
    setDestinoAgregar("todos");

    try {
      await setDoc(doc(db, "salas", nuevoId), {
        integrantes: {
          [perfil.id]: {
            nombre: nombreLimpio,
            color: 0,
            nrcs: nrcs
          }
        },
        actualizadoEn: Date.now()
      });
      registrarSalaEnLista(nuevoId, tituloSala, horarioEnlazado || "");
      actualizarUrlSala(nuevoId);
      setSalaId(nuevoId);
      return nuevoId;
    } catch (err) {
      console.error("Error al crear sala:", err);
      setError("No se pudo crear la sala. Revisa la configuración de Firebase y las reglas.");
      return null;
    }
  }

  async function abrirSala(textoLinkOId) {
    const id = extraerIdSala(textoLinkOId);
    if (!id || id.length < 6) {
      setError("Pega un link válido o un código de sala de al menos 6 caracteres.");
      return false;
    }
    setError("");
    setOcultos(new Set());
    actualizarUrlSala(id);
    setSalaId(id);
    return true;
  }

  async function unirmeASalaActual(nombreIngresado, nrcsIniciales, tituloSala, horarioEnlazado) {
    if (!salaId || !firebaseConfigurado || !db) {
      return false;
    }
    const nombreLimpio = (nombreIngresado || "").trim().slice(0, 24) || "Amigo";
    const nrcs = Array.from(new Set(nrcsIniciales || []));
    actualizarPerfilNombre(nombreLimpio);

    try {
      const refSala = doc(db, "salas", salaId);
      const snap = await getDoc(refSala);
      if (!snap.exists()) {
        setError("Esta sala ya no existe.");
        return false;
      }
      const mapaActual = snap.data()?.integrantes || {};
      if (!mapaActual[perfil.id] && Object.keys(mapaActual).length >= 12) {
        setError("La sala ya alcanzó el máximo de 12 integrantes.");
        return false;
      }
      const color = mapaActual[perfil.id]?.color ?? elegirColorLibre(mapaActual);
      await updateDoc(refSala, {
        ["integrantes." + perfil.id]: {
          nombre: nombreLimpio,
          color: color,
          nrcs: nrcs
        },
        actualizadoEn: Date.now()
      });
      registrarSalaEnLista(salaId, tituloSala, horarioEnlazado || "");
      return true;
    } catch (err) {
      console.error("Error al unirse a la sala:", err);
      setError("No se pudo unir a la sala. Intenta de nuevo.");
      return false;
    }
  }

  async function guardarNrcsMultiples(nrcsPorId) {
    if (!salaId || !firebaseConfigurado || !db) {
      return;
    }
    const cambios = { actualizadoEn: Date.now() };
    let hayCambios = false;
    for (const [id, listaNrcs] of Object.entries(nrcsPorId)) {
      const actual = integrantesMap[id];
      if (!actual) {
        continue;
      }
      const unicos = Array.from(new Set(listaNrcs));
      cambios["integrantes." + id] = {
        nombre: actual.nombre,
        color: actual.color,
        nrcs: unicos
      };
      hayCambios = true;
    }
    if (!hayCambios) {
      return;
    }
    try {
      await updateDoc(doc(db, "salas", salaId), cambios);
    } catch (err) {
      console.error("Error al actualizar cursos en la sala:", err);
      setError("No se pudieron guardar los cambios en la sala.");
    }
  }

  async function cambiarMiNombre(nuevoNombre) {
    const nombreLimpio = (nuevoNombre || "").trim().slice(0, 24);
    if (!nombreLimpio) {
      return;
    }
    actualizarPerfilNombre(nombreLimpio);
    if (!salaId || !estoyEnSala || !db) {
      return;
    }
    const actual = integrantesMap[perfil.id];
    try {
      await updateDoc(doc(db, "salas", salaId), {
        ["integrantes." + perfil.id]: {
          nombre: nombreLimpio,
          color: actual.color,
          nrcs: actual.nrcs || []
        },
        actualizadoEn: Date.now()
      });
    } catch (err) {
      console.error("Error al renombrar integrante:", err);
    }
  }

  function alternarVisibilidad(id) {
    setOcultos(function (prev) {
      const siguiente = new Set(prev);
      if (siguiente.has(id)) {
        siguiente.delete(id);
      } else {
        siguiente.add(id);
      }
      return siguiente;
    });
  }

  function renombrarSalaLocal(id, nuevoTitulo) {
    const limpio = (nuevoTitulo || "").trim().slice(0, 28);
    if (!id || !limpio) {
      return;
    }
    registrarSalaEnLista(id, limpio);
  }

  function quitarSincronizacionSala(id) {
    if (!id) {
      return;
    }
    registrarSalaEnLista(id, "", "");
  }

  function renombrarHorarioEnlazado(nombreAnterior, nombreNuevo) {
    if (!nombreAnterior || !nombreNuevo || nombreAnterior === nombreNuevo) {
      return;
    }
    setSalasGuardadas(function (prev) {
      let cambio = false;
      const siguiente = prev.map(function (s) {
        if (s.horarioEnlazado === nombreAnterior) {
          cambio = true;
          return { ...s, horarioEnlazado: nombreNuevo };
        }
        return s;
      });
      if (!cambio) {
        return prev;
      }
      guardarSalasGuardadas(siguiente);
      return siguiente;
    });
  }

  function desenlazarHorarios(nombresEliminados) {
    const eliminados = new Set(nombresEliminados || []);
    if (eliminados.size === 0) {
      return;
    }
    setSalasGuardadas(function (prev) {
      let cambio = false;
      const siguiente = prev.map(function (s) {
        if (s.horarioEnlazado && eliminados.has(s.horarioEnlazado)) {
          cambio = true;
          return { ...s, horarioEnlazado: "" };
        }
        return s;
      });
      if (!cambio) {
        return prev;
      }
      guardarSalasGuardadas(siguiente);
      return siguiente;
    });
  }

  async function sincronizarHorarioConSalasEnlazadas(nombreHorario, listaNrcs) {
    if (!firebaseConfigurado || !db || !nombreHorario) {
      return;
    }
    const salasDestino = salasGuardadas.filter(function (s) {
      return s.horarioEnlazado === nombreHorario;
    });
    if (salasDestino.length === 0) {
      return;
    }
    const unicos = Array.from(new Set(listaNrcs || []));
    for (const salaDestino of salasDestino) {
      try {
        const refSala = doc(db, "salas", salaDestino.id);
        let actual = salaDestino.id === salaId ? integrantesMap[perfil.id] : null;
        if (!actual) {
          const snap = await getDoc(refSala);
          if (!snap.exists()) {
            continue;
          }
          actual = snap.data()?.integrantes?.[perfil.id] || null;
        }
        if (!actual) {
          continue;
        }
        await updateDoc(refSala, {
          ["integrantes." + perfil.id]: {
            nombre: actual.nombre,
            color: actual.color,
            nrcs: unicos
          },
          actualizadoEn: Date.now()
        });
      } catch (err) {
        console.error("Error al sincronizar horario enlazado en grupo " + salaDestino.id + ":", err);
      }
    }
  }

  async function salirDelGrupo(id) {
    const objetivo = id || salaId;
    if (objetivo && db && integrantesMap[perfil.id] && objetivo === salaId) {
      try {
        await updateDoc(doc(db, "salas", objetivo), {
          ["integrantes." + perfil.id]: deleteField(),
          actualizadoEn: Date.now()
        });
      } catch (err) {
        console.error("Error al salir del grupo:", err);
      }
    }
    setSalasGuardadas(function (prev) {
      const siguiente = prev.filter(function (s) { return s.id !== objetivo; });
      guardarSalasGuardadas(siguiente);
      return siguiente;
    });
    if (objetivo === salaId) {
      salirDeSala();
    }
  }

  function salirDeSala() {
    actualizarUrlSala("");
    setSalaId("");
    setIntegrantesMap({});
    setOcultos(new Set());
    setError("");
  }

  const salaActualInfo = salasGuardadas.find(function (s) { return s.id === salaId; }) || null;

  return {
    firebaseConfigurado: firebaseConfigurado,
    miId: perfil.id,
    miNombre: perfil.nombre,
    salaId: salaId,
    salaActualInfo: salaActualInfo,
    salasGuardadas: salasGuardadas,
    estado: estado,
    error: error,
    estoyEnSala: estoyEnSala,
    integrantes: integrantes,
    integrantesVisibles: integrantesVisibles,
    destinoAgregar: destinoAgregar,
    setDestinoAgregar: setDestinoAgregar,
    crearSala: crearSala,
    abrirSala: abrirSala,
    unirmeASalaActual: unirmeASalaActual,
    guardarNrcsMultiples: guardarNrcsMultiples,
    cambiarMiNombre: cambiarMiNombre,
    renombrarSalaLocal: renombrarSalaLocal,
    quitarSincronizacionSala: quitarSincronizacionSala,
    renombrarHorarioEnlazado: renombrarHorarioEnlazado,
    desenlazarHorarios: desenlazarHorarios,
    sincronizarHorarioConSalasEnlazadas: sincronizarHorarioConSalasEnlazadas,
    salirDelGrupo: salirDelGrupo,
    alternarVisibilidad: alternarVisibilidad,
    salirDeSala: salirDeSala
  };
}
