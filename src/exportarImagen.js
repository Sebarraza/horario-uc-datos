/*
=====================================================================
  PROPÓSITO
  - Exportar el horario semanal (individual o en conjunto) como
    imagen descargable en PNG, JPG, WebP o SVG, con soporte para
    tema claro y oscuro.

  DESCRIPCIÓN
  - Calcula un layout único (medidas, filas dinámicas según topes o
    clases apiladas, leyenda adaptable) compartido entre SVG y Canvas.
  - Genera SVG vectorial directamente (usado tanto para la vista
    previa en vivo como para descargas en formato .svg).
  - Dibuja en Canvas 2D a escala 2x (alta densidad) para descargar en
    PNG, JPG o WebP sin dependencias externas.
=====================================================================
*/
import { DIAS_COMPLETOS, MODULOS, TIPOS, formatoHora, inicialesNombre } from "./horario.js";

export const FORMATOS_IMAGEN = [
  { id: "png", nombre: "PNG", extension: "png", mime: "image/png", descripcion: "Alta calidad, sin pérdida" },
  { id: "jpg", nombre: "JPG", extension: "jpg", mime: "image/jpeg", descripcion: "Más liviano y universal" },
  { id: "webp", nombre: "WebP", extension: "webp", mime: "image/webp", descripcion: "Compacto y muy nítido" },
  { id: "svg", nombre: "SVG", extension: "svg", mime: "image/svg+xml", descripcion: "Vectorial, sin pixelado" }
];

const FUENTE = '"Atkinson Hyperlegible", "Segoe UI", system-ui, -apple-system, sans-serif';
const MODULO_ANTES_ALMUERZO = 4;

const PALETAS = {
  claro: {
    fondo: "#EEF2F7",
    superficie: "#FFFFFF",
    superficie2: "#F6F8FB",
    texto: "#18222F",
    textoSuave: "#5E6B7C",
    linea: "#E1E6EE",
    lineaFuerte: "#C9D2DE",
    amarillo: "#F2B705",
    amarilloTexto: "#2B2000",
    tope: "#D2382A",
    libreBg: "#ECF9F0",
    libreBorde: "#A6DEB7",
    comunBg: "#18222F",
    comunTexto: "#FFFFFF",
    inicialBg: "rgba(0, 0, 0, 0.11)",
    tipos: {
      catedra: { bg: "#FFE0AE", t: "#7C4A00" },
      ayudantia: { bg: "#CBEED2", t: "#1D6230" },
      laboratorio: { bg: "#D2E3FA", t: "#1B4A8A" },
      terreno: { bg: "#F8D6F3", t: "#842B76" },
      taller: { bg: "#E0D7FA", t: "#4F3797" },
      practica: { bg: "#E8E5C2", t: "#5D5920" },
      tesis: { bg: "#CBF0ED", t: "#1A6560" },
      otro: { bg: "#FAD1CC", t: "#92271D" }
    },
    personas: [
      { bg: "#D2E3FA", t: "#164484", dot: "#1E6BE0" },
      { bg: "#CBEED2", t: "#1A5C2C", dot: "#1F9D45" },
      { bg: "#E3D7FA", t: "#4E3199", dot: "#7346E3" },
      { bg: "#FFE0AE", t: "#7C4A00", dot: "#D97706" },
      { bg: "#FAD3E7", t: "#8A245C", dot: "#D63384" },
      { bg: "#CBF0ED", t: "#16605B", dot: "#0D9488" },
      { bg: "#FAD1CC", t: "#8F251B", dot: "#DC3545" },
      { bg: "#E6E3BF", t: "#58541A", dot: "#8C8216" }
    ]
  },
  oscuro: {
    fondo: "#0F151C",
    superficie: "#18212B",
    superficie2: "#1E2833",
    texto: "#E6ECF2",
    textoSuave: "#98A6B6",
    linea: "#283441",
    lineaFuerte: "#364556",
    amarillo: "#F5C842",
    amarilloTexto: "#2B2000",
    tope: "#FF7E70",
    libreBg: "#142B1E",
    libreBorde: "#26573A",
    comunBg: "#E6ECF2",
    comunTexto: "#121A24",
    inicialBg: "rgba(0, 0, 0, 0.28)",
    tipos: {
      catedra: { bg: "#4A3517", t: "#FFD9A0" },
      ayudantia: { bg: "#1E3E26", t: "#A9E3B4" },
      laboratorio: { bg: "#1D3352", t: "#B7D2F7" },
      terreno: { bg: "#452440", t: "#F2BDE9" },
      taller: { bg: "#2F2752", t: "#CEC2F6" },
      practica: { bg: "#3A3820", t: "#E0DCA6" },
      tesis: { bg: "#173E3B", t: "#A8E6E0" },
      otro: { bg: "#4A2420", t: "#F7B6AD" }
    },
    personas: [
      { bg: "#1D3554", t: "#B7D4F8", dot: "#5FA0F5" },
      { bg: "#1C3E27", t: "#A9E6B7", dot: "#44C767" },
      { bg: "#312554", t: "#D0C2FA", dot: "#9E7CF7" },
      { bg: "#4A3415", t: "#FFD89B", dot: "#F59E0B" },
      { bg: "#4A2139", t: "#F7B8DA", dot: "#EC66A8" },
      { bg: "#163E3B", t: "#A8EAE3", dot: "#2DD4BF" },
      { bg: "#4A2320", t: "#F8B6AF", dot: "#F87171" },
      { bg: "#3B391E", t: "#E4DF9E", dot: "#C9BD40" }
    ]
  }
};

function escaparXml(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncarTexto(texto, maxCaracteres) {
  const limpio = String(texto ?? "");
  if (limpio.length <= maxCaracteres) {
    return limpio;
  }
  return limpio.slice(0, Math.max(1, maxCaracteres - 1)) + "…";
}

function coloresDeEntrada(entrada, modoGrupo, paleta) {
  if (modoGrupo) {
    if (entrada.enComun) {
      return { bg: paleta.comunBg, t: paleta.comunTexto };
    }
    if (entrada.duenos && entrada.duenos.length > 0) {
      const idx = entrada.duenos[0].color % paleta.personas.length;
      return paleta.personas[idx];
    }
  }
  return paleta.tipos[entrada.categoria] || paleta.tipos.otro;
}

function construirLeyenda(modoGrupo, participantes, paleta) {
  const items = [];
  if (modoGrupo) {
    for (const p of participantes || []) {
      const col = paleta.personas[p.color % paleta.personas.length];
      items.push({
        etiqueta: p.nombre + (p.esYo ? " (tú)" : ""),
        bg: col.bg,
        borde: col.dot
      });
    }
    items.push({ etiqueta: "Ramo en común", bg: paleta.comunBg, borde: null });
    items.push({ etiqueta: "Libre para todos", bg: paleta.libreBg, borde: paleta.libreBorde });
  } else {
    for (const tipo of TIPOS) {
      const col = paleta.tipos[tipo.clave] || paleta.tipos.otro;
      items.push({ etiqueta: tipo.nombre, bg: col.bg, borde: null });
    }
  }
  return items;
}

function calcularLayout(opciones) {
  const {
    celdas = [],
    modoGrupo = false,
    libres = null,
    participantes = [],
    titulo = "Mi horario",
    periodo = "2027-1",
    subtitulo = "",
    tema = "claro"
  } = opciones;

  const paleta = PALETAS[tema] || PALETAS.claro;

  // Filtra cualquier vista previa temporal del buscador
  const celdasLimpias = MODULOS.map(function (_, m) {
    const fila = celdas[m] || [];
    return [0, 1, 2, 3, 4, 5].map(function (d) {
      return (fila[d] || []).filter(function (e) { return !e.esVista; });
    });
  });

  let haySabado = false;
  for (const fila of celdasLimpias) {
    if (fila[5] && fila[5].length > 0) {
      haySabado = true;
      break;
    }
  }
  const numDias = haySabado ? 6 : 5;

  const ancho = 1120;
  const margen = 22;
  const padding = 24;
  const tarjetaX = margen;
  const tarjetaY = margen;
  const tarjetaW = ancho - margen * 2;
  const interiorX = tarjetaX + padding;
  const interiorW = tarjetaW - padding * 2;

  const cabeceraH = 44;
  const tablaTop = tarjetaY + padding + cabeceraH + 14;
  const colHoraW = 72;
  const tablaX = interiorX + colHoraW;
  const tablaW = interiorW - colHoraW;
  const colDiaW = tablaW / numDias;
  const tablaHeadH = 30;

  // Construye las filas (9 módulos + fila de almuerzo después del módulo 4)
  const filas = [];
  let y = tablaTop + tablaHeadH;

  MODULOS.forEach(function (modulo, m) {
    let maxEnFila = 0;
    for (let d = 0; d < numDias; d++) {
      if (celdasLimpias[m][d].length > maxEnFila) {
        maxEnFila = celdasLimpias[m][d].length;
      }
    }
    const altoFila = maxEnFila <= 1
      ? 54
      : Math.max(54, maxEnFila * 28 + (maxEnFila - 1) * 4 + 12);

    filas.push({
      tipo: "modulo",
      moduloIndex: m,
      modulo: modulo,
      y: y,
      h: altoFila,
      celdas: celdasLimpias[m].slice(0, numDias)
    });
    y += altoFila;

    if (modulo.numero === MODULO_ANTES_ALMUERZO) {
      const altoAlmuerzo = 28;
      filas.push({
        tipo: "almuerzo",
        y: y,
        h: altoAlmuerzo
      });
      y += altoAlmuerzo;
    }
  });

  const tablaBottom = y;

  // Posiciona la leyenda en filas con ajuste automático de ancho
  const leyendaItems = construirLeyenda(modoGrupo, participantes, paleta);
  const leyendaTop = tablaBottom + 18;
  const leyendaPosiciones = [];
  let lx = interiorX;
  let ly = leyendaTop;
  const altoFilaLeyenda = 24;

  for (const item of leyendaItems) {
    const anchoEstimado = 18 + item.etiqueta.length * 7.2 + 20;
    if (lx > interiorX && lx + anchoEstimado > interiorX + interiorW) {
      lx = interiorX;
      ly += altoFilaLeyenda;
    }
    leyendaPosiciones.push({ ...item, x: lx, y: ly });
    lx += anchoEstimado;
  }

  const leyendaBottom = leyendaPosiciones.length > 0 ? ly + 18 : tablaBottom;
  const tarjetaH = (leyendaBottom - tarjetaY) + padding;
  const alto = tarjetaH + margen * 2;

  return {
    ancho: ancho,
    alto: alto,
    paleta: paleta,
    titulo: titulo,
    periodo: periodo,
    subtitulo: subtitulo,
    modoGrupo: modoGrupo,
    libres: libres,
    numDias: numDias,
    tarjetaX: tarjetaX,
    tarjetaY: tarjetaY,
    tarjetaW: tarjetaW,
    tarjetaH: tarjetaH,
    interiorX: interiorX,
    interiorW: interiorW,
    tablaTop: tablaTop,
    tablaX: tablaX,
    tablaW: tablaW,
    tablaHeadH: tablaHeadH,
    tablaBottom: tablaBottom,
    colHoraW: colHoraW,
    colDiaW: colDiaW,
    filas: filas,
    leyenda: leyendaPosiciones
  };
}

// Genera el documento SVG completo (se usa para vista previa y descarga .svg)
export function generarSvgHorario(opciones) {
  const L = calcularLayout(opciones);
  const P = L.paleta;
  const partes = [];

  partes.push(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + L.ancho + " " + L.alto +
    '" width="' + L.ancho + '" height="' + L.alto + '">'
  );
  partes.push(
    "<style>" +
    "text { font-family: " + FUENTE + "; }" +
    "</style>"
  );

  // Fondo exterior y tarjeta principal
  partes.push('<rect x="0" y="0" width="' + L.ancho + '" height="' + L.alto + '" fill="' + P.fondo + '" />');
  partes.push(
    '<rect x="' + L.tarjetaX + '" y="' + L.tarjetaY + '" width="' + L.tarjetaW + '" height="' + L.tarjetaH +
    '" rx="14" fill="' + P.superficie + '" stroke="' + P.linea + '" stroke-width="1" />'
  );

  // Cabecera: título, insignia de periodo y marca derecha
  const headerY = L.tarjetaY + 24 + 24;
  const tituloCorto = truncarTexto(L.titulo, 42);
  partes.push(
    '<text x="' + L.interiorX + '" y="' + headerY + '" fill="' + P.texto +
    '" font-size="22" font-weight="700">' + escaparXml(tituloCorto) + "</text>"
  );

  const badgeX = L.interiorX + Math.min(tituloCorto.length * 12.2 + 16, 460);
  const badgeW = 64;
  partes.push(
    '<rect x="' + badgeX + '" y="' + (headerY - 18) + '" width="' + badgeW + '" height="22" rx="11" fill="' + P.amarillo + '" />'
  );
  partes.push(
    '<text x="' + (badgeX + badgeW / 2) + '" y="' + (headerY - 3) + '" fill="' + P.amarilloTexto +
    '" font-size="12.5" font-weight="700" text-anchor="middle">' + escaparXml(L.periodo) + "</text>"
  );

  const textoDerecha = L.subtitulo ? L.subtitulo + " · BuscaCursos Zero" : "BuscaCursos Zero";
  partes.push(
    '<text x="' + (L.interiorX + L.interiorW) + '" y="' + (headerY - 2) + '" fill="' + P.textoSuave +
    '" font-size="13" font-weight="600" text-anchor="end">' + escaparXml(textoDerecha) + "</text>"
  );

  // Encabezados de los días
  const diaTextY = L.tablaTop + 19;
  for (let d = 0; d < L.numDias; d++) {
    const cx = L.tablaX + d * L.colDiaW + L.colDiaW / 2;
    partes.push(
      '<text x="' + cx + '" y="' + diaTextY + '" fill="' + P.textoSuave +
      '" font-size="13.5" font-weight="700" text-anchor="middle">' + escaparXml(DIAS_COMPLETOS[d]) + "</text>"
    );
  }

  // Contenedor redondeado de la tabla con clipPath
  const gridY = L.tablaTop + L.tablaHeadH;
  const gridH = L.tablaBottom - gridY;
  partes.push(
    '<defs><clipPath id="clip-grilla"><rect x="' + L.tablaX + '" y="' + gridY +
    '" width="' + L.tablaW + '" height="' + gridH + '" rx="10" /></clipPath></defs>'
  );
  partes.push('<g clip-path="url(#clip-grilla)">');

  // Fondo base de la grilla
  partes.push('<rect x="' + L.tablaX + '" y="' + gridY + '" width="' + L.tablaW + '" height="' + gridH + '" fill="' + P.superficie + '" />');

  // Celdas y bloques de cada fila
  for (const fila of L.filas) {
    if (fila.tipo === "almuerzo") {
      partes.push(
        '<rect x="' + L.tablaX + '" y="' + fila.y + '" width="' + L.tablaW + '" height="' + fila.h +
        '" fill="' + P.superficie2 + '" />'
      );
      partes.push(
        '<text x="' + (L.tablaX + L.tablaW / 2) + '" y="' + (fila.y + fila.h / 2 + 4.5) +
        '" fill="' + P.textoSuave + '" font-size="11.5" font-weight="600" letter-spacing="4" text-anchor="middle">ALMUERZO</text>'
      );
      continue;
    }

    for (let d = 0; d < L.numDias; d++) {
      const cx = L.tablaX + d * L.colDiaW;
      const esLibre = Boolean(L.modoGrupo && L.libres && L.libres[fila.moduloIndex] && L.libres[fila.moduloIndex][d]);
      if (esLibre) {
        partes.push(
          '<rect x="' + cx + '" y="' + fila.y + '" width="' + L.colDiaW + '" height="' + fila.h +
          '" fill="' + P.libreBg + '" />'
        );
      }
    }
  }

  // Líneas de grilla horizontales y verticales
  for (let i = 1; i < L.filas.length; i++) {
    const ly = L.filas[i].y;
    partes.push(
      '<line x1="' + L.tablaX + '" y1="' + ly + '" x2="' + (L.tablaX + L.tablaW) + '" y2="' + ly +
      '" stroke="' + P.linea + '" stroke-width="1" />'
    );
  }
  for (let d = 1; d < L.numDias; d++) {
    const lx = L.tablaX + d * L.colDiaW;
    // Interrumpe las líneas verticales en la fila de almuerzo
    const filaAlm = L.filas.find(function (f) { return f.tipo === "almuerzo"; });
    if (filaAlm) {
      partes.push('<line x1="' + lx + '" y1="' + gridY + '" x2="' + lx + '" y2="' + filaAlm.y + '" stroke="' + P.linea + '" stroke-width="1" />');
      partes.push('<line x1="' + lx + '" y1="' + (filaAlm.y + filaAlm.h) + '" x2="' + lx + '" y2="' + L.tablaBottom + '" stroke="' + P.linea + '" stroke-width="1" />');
    } else {
      partes.push('<line x1="' + lx + '" y1="' + gridY + '" x2="' + lx + '" y2="' + L.tablaBottom + '" stroke="' + P.linea + '" stroke-width="1" />');
    }
  }

  // Clases dentro de cada celda
  for (const fila of L.filas) {
    if (fila.tipo !== "modulo") {
      continue;
    }
    for (let d = 0; d < L.numDias; d++) {
      const entradas = fila.celdas[d];
      if (!entradas || entradas.length === 0) {
        continue;
      }
      const pad = 5;
      const gap = 4;
      const boxW = L.colDiaW - pad * 2;
      const compacta = entradas.length > 1;
      const boxH = compacta
        ? Math.floor((fila.h - pad * 2 - gap * (entradas.length - 1)) / entradas.length)
        : fila.h - pad * 2;

      entradas.forEach(function (entrada, idx) {
        const bx = L.tablaX + d * L.colDiaW + pad;
        const by = fila.y + pad + idx * (boxH + gap);
        const col = coloresDeEntrada(entrada, L.modoGrupo, P);
        const borde = entrada.tope ? P.tope : "none";
        const grosor = entrada.tope ? 2 : 0;

        partes.push(
          '<rect x="' + bx + '" y="' + by + '" width="' + boxW + '" height="' + boxH +
          '" rx="7" fill="' + col.bg + '" stroke="' + borde + '" stroke-width="' + grosor + '" />'
        );

        const siglaCompleta = entrada.seccion.sigla + "-" + entrada.seccion.seccion;

        if (L.modoGrupo && entrada.duenos && entrada.duenos.length > 0) {
          const cy = by + boxH / 2 + 4.5;
          let textX = bx + 9;
          if (entrada.enComun) {
            const maxPuntos = Math.min(entrada.duenos.length, 4);
            for (let k = 0; k < maxPuntos; k++) {
              const dotCol = P.personas[entrada.duenos[k].color % P.personas.length].dot;
              partes.push(
                '<circle cx="' + (textX + 3.5 + k * 9) + '" cy="' + (by + boxH / 2) +
                '" r="3.5" fill="' + dotCol + '" />'
              );
            }
            textX += maxPuntos * 9 + 5;
          } else {
            const ini = inicialesNombre(entrada.duenos[0].nombre);
            const pillW = 24;
            const pillH = 16;
            partes.push(
              '<rect x="' + (bx + 6) + '" y="' + (by + (boxH - pillH) / 2) +
              '" width="' + pillW + '" height="' + pillH + '" rx="4" fill="' + P.inicialBg + '" />'
            );
            partes.push(
              '<text x="' + (bx + 6 + pillW / 2) + '" y="' + (by + boxH / 2 + 3.5) +
              '" fill="' + col.t + '" font-size="9.5" font-weight="700" text-anchor="middle">' +
              escaparXml(ini) + "</text>"
            );
            textX = bx + 6 + pillW + 6;
          }

          partes.push(
            '<text x="' + textX + '" y="' + cy + '" fill="' + col.t +
            '" font-size="12.5" font-weight="700">' +
            escaparXml(truncarTexto(siglaCompleta, 14)) + "</text>"
          );
        } else if (!compacta) {
          const detalle = entrada.bloque.sala
            ? entrada.bloque.tipoNombre + " · " + entrada.bloque.sala
            : entrada.bloque.tipoNombre;
          partes.push(
            '<text x="' + (bx + boxW / 2) + '" y="' + (by + boxH / 2 - 2) + '" fill="' + col.t +
            '" font-size="13" font-weight="700" text-anchor="middle">' +
            escaparXml(siglaCompleta) + "</text>"
          );
          partes.push(
            '<text x="' + (bx + boxW / 2) + '" y="' + (by + boxH / 2 + 13) + '" fill="' + col.t +
            '" fill-opacity="0.82" font-size="10.5" font-weight="400" text-anchor="middle">' +
            escaparXml(truncarTexto(detalle, Math.floor(boxW / 6.2))) + "</text>"
          );
        } else {
          partes.push(
            '<text x="' + (bx + boxW / 2) + '" y="' + (by + boxH / 2 + 4.5) + '" fill="' + col.t +
            '" font-size="12" font-weight="700" text-anchor="middle">' +
            escaparXml(siglaCompleta) + "</text>"
          );
        }
      });
    }
  }

  partes.push("</g>");

  // Borde exterior de la grilla
  partes.push(
    '<rect x="' + L.tablaX + '" y="' + gridY + '" width="' + L.tablaW + '" height="' + gridH +
    '" rx="10" fill="none" stroke="' + P.linea + '" stroke-width="1" />'
  );

  // Etiquetas de horas a la izquierda
  const horaX = L.tablaX - 10;
  for (const fila of L.filas) {
    if (fila.tipo === "almuerzo") {
      partes.push(
        '<text x="' + horaX + '" y="' + (fila.y + fila.h / 2 + 4) + '" fill="' + P.textoSuave +
        '" font-size="12" text-anchor="end">13:30</text>'
      );
    } else {
      const cy = fila.y + fila.h / 2;
      partes.push(
        '<text x="' + horaX + '" y="' + (cy - 1) + '" fill="' + P.texto +
        '" font-size="12.5" font-weight="600" text-anchor="end">' +
        formatoHora(fila.modulo.inicio) + "</text>"
      );
      partes.push(
        '<text x="' + horaX + '" y="' + (cy + 12.5) + '" fill="' + P.textoSuave +
        '" font-size="10.5" text-anchor="end">' +
        formatoHora(fila.modulo.fin) + "</text>"
      );
    }
  }

  // Leyenda inferior
  for (const item of L.leyenda) {
    partes.push(
      '<rect x="' + item.x + '" y="' + item.y + '" width="12" height="12" rx="3" fill="' + item.bg +
      '"' + (item.borde ? ' stroke="' + item.borde + '" stroke-width="1"' : "") + " />"
    );
    partes.push(
      '<text x="' + (item.x + 18) + '" y="' + (item.y + 10.5) + '" fill="' + P.textoSuave +
      '" font-size="12.5">' + escaparXml(item.etiqueta) + "</text>"
    );
  }

  partes.push("</svg>");
  return partes.join("");
}

function trazarRectRedondeado(ctx, x, y, w, h, r) {
  const radio = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radio, y);
  ctx.arcTo(x + w, y, x + w, y + h, radio);
  ctx.arcTo(x + w, y + h, x, y + h, radio);
  ctx.arcTo(x, y + h, x, y, radio);
  ctx.arcTo(x, y, x + w, y, radio);
  ctx.closePath();
}

function ajustarTextoCanvas(ctx, texto, maxAncho) {
  const limpio = String(texto ?? "");
  if (ctx.measureText(limpio).width <= maxAncho) {
    return limpio;
  }
  let fin = limpio.length;
  while (fin > 1 && ctx.measureText(limpio.slice(0, fin - 1) + "…").width > maxAncho) {
    fin -= 1;
  }
  return limpio.slice(0, Math.max(1, fin - 1)) + "…";
}

function dibujarEnCanvas(opciones) {
  const L = calcularLayout(opciones);
  const P = L.paleta;
  const escala = 2;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(L.ancho * escala);
  canvas.height = Math.round(L.alto * escala);

  const ctx = canvas.getContext("2d");
  ctx.scale(escala, escala);
  ctx.textBaseline = "alphabetic";

  // Fondo exterior y tarjeta principal
  ctx.fillStyle = P.fondo;
  ctx.fillRect(0, 0, L.ancho, L.alto);

  trazarRectRedondeado(ctx, L.tarjetaX, L.tarjetaY, L.tarjetaW, L.tarjetaH, 14);
  ctx.fillStyle = P.superficie;
  ctx.fill();
  ctx.strokeStyle = P.linea;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Cabecera
  const headerY = L.tarjetaY + 24 + 24;
  ctx.font = "700 22px " + FUENTE;
  ctx.fillStyle = P.texto;
  ctx.textAlign = "left";
  const tituloAjustado = ajustarTextoCanvas(ctx, L.titulo, 440);
  ctx.fillText(tituloAjustado, L.interiorX, headerY);

  const anchoTitulo = ctx.measureText(tituloAjustado).width;
  const badgeX = L.interiorX + anchoTitulo + 12;
  const badgeW = 64;
  trazarRectRedondeado(ctx, badgeX, headerY - 18, badgeW, 22, 11);
  ctx.fillStyle = P.amarillo;
  ctx.fill();
  ctx.font = "700 12.5px " + FUENTE;
  ctx.fillStyle = P.amarilloTexto;
  ctx.textAlign = "center";
  ctx.fillText(L.periodo, badgeX + badgeW / 2, headerY - 3);

  const textoDerecha = L.subtitulo ? L.subtitulo + " · BuscaCursos Zero" : "BuscaCursos Zero";
  ctx.font = "600 13px " + FUENTE;
  ctx.fillStyle = P.textoSuave;
  ctx.textAlign = "right";
  ctx.fillText(textoDerecha, L.interiorX + L.interiorW, headerY - 2);

  // Encabezados de días
  const diaTextY = L.tablaTop + 19;
  ctx.font = "700 13.5px " + FUENTE;
  ctx.fillStyle = P.textoSuave;
  ctx.textAlign = "center";
  for (let d = 0; d < L.numDias; d++) {
    const cx = L.tablaX + d * L.colDiaW + L.colDiaW / 2;
    ctx.fillText(DIAS_COMPLETOS[d], cx, diaTextY);
  }

  // Área recortada de la grilla
  const gridY = L.tablaTop + L.tablaHeadH;
  const gridH = L.tablaBottom - gridY;
  ctx.save();
  trazarRectRedondeado(ctx, L.tablaX, gridY, L.tablaW, gridH, 10);
  ctx.clip();

  ctx.fillStyle = P.superficie;
  ctx.fillRect(L.tablaX, gridY, L.tablaW, gridH);

  // Fondos de almuerzo y celdas libres
  for (const fila of L.filas) {
    if (fila.tipo === "almuerzo") {
      ctx.fillStyle = P.superficie2;
      ctx.fillRect(L.tablaX, fila.y, L.tablaW, fila.h);
      ctx.font = "600 11.5px " + FUENTE;
      ctx.fillStyle = P.textoSuave;
      ctx.textAlign = "center";
      ctx.fillText("A L M U E R Z O", L.tablaX + L.tablaW / 2, fila.y + fila.h / 2 + 4.5);
      continue;
    }

    for (let d = 0; d < L.numDias; d++) {
      const esLibre = Boolean(L.modoGrupo && L.libres && L.libres[fila.moduloIndex] && L.libres[fila.moduloIndex][d]);
      if (esLibre) {
        ctx.fillStyle = P.libreBg;
        ctx.fillRect(L.tablaX + d * L.colDiaW, fila.y, L.colDiaW, fila.h);
      }
    }
  }

  // Líneas de la grilla
  ctx.strokeStyle = P.linea;
  ctx.lineWidth = 1;
  for (let i = 1; i < L.filas.length; i++) {
    const ly = Math.round(L.filas[i].y) + 0.5;
    ctx.beginPath();
    ctx.moveTo(L.tablaX, ly);
    ctx.lineTo(L.tablaX + L.tablaW, ly);
    ctx.stroke();
  }
  const filaAlm = L.filas.find(function (f) { return f.tipo === "almuerzo"; });
  for (let d = 1; d < L.numDias; d++) {
    const lx = Math.round(L.tablaX + d * L.colDiaW) + 0.5;
    if (filaAlm) {
      ctx.beginPath();
      ctx.moveTo(lx, gridY);
      ctx.lineTo(lx, filaAlm.y);
      ctx.moveTo(lx, filaAlm.y + filaAlm.h);
      ctx.lineTo(lx, L.tablaBottom);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(lx, gridY);
      ctx.lineTo(lx, L.tablaBottom);
      ctx.stroke();
    }
  }

  // Clases en cada celda
  for (const fila of L.filas) {
    if (fila.tipo !== "modulo") {
      continue;
    }
    for (let d = 0; d < L.numDias; d++) {
      const entradas = fila.celdas[d];
      if (!entradas || entradas.length === 0) {
        continue;
      }
      const pad = 5;
      const gap = 4;
      const boxW = L.colDiaW - pad * 2;
      const compacta = entradas.length > 1;
      const boxH = compacta
        ? Math.floor((fila.h - pad * 2 - gap * (entradas.length - 1)) / entradas.length)
        : fila.h - pad * 2;

      entradas.forEach(function (entrada, idx) {
        const bx = L.tablaX + d * L.colDiaW + pad;
        const by = fila.y + pad + idx * (boxH + gap);
        const col = coloresDeEntrada(entrada, L.modoGrupo, P);

        trazarRectRedondeado(ctx, bx, by, boxW, boxH, 7);
        ctx.fillStyle = col.bg;
        ctx.fill();
        if (entrada.tope) {
          ctx.strokeStyle = P.tope;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        const siglaCompleta = entrada.seccion.sigla + "-" + entrada.seccion.seccion;

        if (L.modoGrupo && entrada.duenos && entrada.duenos.length > 0) {
          const cy = by + boxH / 2 + 4.5;
          let textX = bx + 9;
          if (entrada.enComun) {
            const maxPuntos = Math.min(entrada.duenos.length, 4);
            for (let k = 0; k < maxPuntos; k++) {
              const dotCol = P.personas[entrada.duenos[k].color % P.personas.length].dot;
              ctx.beginPath();
              ctx.arc(textX + 3.5 + k * 9, by + boxH / 2, 3.5, 0, Math.PI * 2);
              ctx.fillStyle = dotCol;
              ctx.fill();
            }
            textX += maxPuntos * 9 + 5;
          } else {
            const ini = inicialesNombre(entrada.duenos[0].nombre);
            const pillW = 24;
            const pillH = 16;
            trazarRectRedondeado(ctx, bx + 6, by + (boxH - pillH) / 2, pillW, pillH, 4);
            ctx.fillStyle = P.inicialBg;
            ctx.fill();
            ctx.font = "700 9.5px " + FUENTE;
            ctx.fillStyle = col.t;
            ctx.textAlign = "center";
            ctx.fillText(ini, bx + 6 + pillW / 2, by + boxH / 2 + 3.5);
            textX = bx + 6 + pillW + 6;
          }

          ctx.font = "700 12.5px " + FUENTE;
          ctx.fillStyle = col.t;
          ctx.textAlign = "left";
          const anchoDisp = bx + boxW - textX - 6;
          ctx.fillText(ajustarTextoCanvas(ctx, siglaCompleta, anchoDisp), textX, cy);
        } else if (!compacta) {
          const detalle = entrada.bloque.sala
            ? entrada.bloque.tipoNombre + " · " + entrada.bloque.sala
            : entrada.bloque.tipoNombre;
          ctx.font = "700 13px " + FUENTE;
          ctx.fillStyle = col.t;
          ctx.textAlign = "center";
          ctx.fillText(ajustarTextoCanvas(ctx, siglaCompleta, boxW - 10), bx + boxW / 2, by + boxH / 2 - 2);

          ctx.save();
          ctx.globalAlpha = 0.82;
          ctx.font = "400 10.5px " + FUENTE;
          ctx.fillText(ajustarTextoCanvas(ctx, detalle, boxW - 10), bx + boxW / 2, by + boxH / 2 + 13);
          ctx.restore();
        } else {
          ctx.font = "700 12px " + FUENTE;
          ctx.fillStyle = col.t;
          ctx.textAlign = "center";
          ctx.fillText(ajustarTextoCanvas(ctx, siglaCompleta, boxW - 8), bx + boxW / 2, by + boxH / 2 + 4.5);
        }
      });
    }
  }

  ctx.restore();

  // Borde exterior de la grilla
  trazarRectRedondeado(ctx, L.tablaX, gridY, L.tablaW, gridH, 10);
  ctx.strokeStyle = P.linea;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Etiquetas de horas a la izquierda
  const horaX = L.tablaX - 10;
  ctx.textAlign = "right";
  for (const fila of L.filas) {
    if (fila.tipo === "almuerzo") {
      ctx.font = "400 12px " + FUENTE;
      ctx.fillStyle = P.textoSuave;
      ctx.fillText("13:30", horaX, fila.y + fila.h / 2 + 4);
    } else {
      const cy = fila.y + fila.h / 2;
      ctx.font = "600 12.5px " + FUENTE;
      ctx.fillStyle = P.texto;
      ctx.fillText(formatoHora(fila.modulo.inicio), horaX, cy - 1);
      ctx.font = "400 10.5px " + FUENTE;
      ctx.fillStyle = P.textoSuave;
      ctx.fillText(formatoHora(fila.modulo.fin), horaX, cy + 12.5);
    }
  }

  // Leyenda inferior
  ctx.font = "400 12.5px " + FUENTE;
  ctx.textAlign = "left";
  for (const item of L.leyenda) {
    trazarRectRedondeado(ctx, item.x, item.y, 12, 12, 3);
    ctx.fillStyle = item.bg;
    ctx.fill();
    if (item.borde) {
      ctx.strokeStyle = item.borde;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = P.textoSuave;
    ctx.fillText(item.etiqueta, item.x + 18, item.y + 10.5);
  }

  return canvas;
}

export function nombreArchivoHorario(titulo, extension) {
  const base = String(titulo || "horario")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "horario";
  return base + "-2027-1." + extension;
}

export function generarBlobImagen(opciones, formatoId) {
  const formato = FORMATOS_IMAGEN.find(function (f) { return f.id === formatoId; }) || FORMATOS_IMAGEN[0];

  if (formato.id === "svg") {
    const svg = generarSvgHorario(opciones);
    return Promise.resolve({
      blob: new Blob([svg], { type: formato.mime + ";charset=utf-8" }),
      extension: formato.extension
    });
  }

  const canvas = dibujarEnCanvas(opciones);
  const calidad = formato.id === "png" ? undefined : 0.94;

  return new Promise(function (resolve, reject) {
    canvas.toBlob(
      function (blob) {
        if (!blob) {
          reject(new Error("No se pudo generar la imagen."));
          return;
        }
        // Si el navegador no soporta WebP y devolvió PNG, ajustamos la extensión
        const extensionFinal = formato.id === "webp" && blob.type === "image/png"
          ? "png"
          : formato.extension;
        resolve({ blob: blob, extension: extensionFinal });
      },
      formato.mime,
      calidad
    );
  });
}

export async function descargarImagenHorario(opciones, formatoId) {
  const { blob, extension } = await generarBlobImagen(opciones, formatoId);
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivoHorario(opciones.titulo, extension);
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  return extension;
}
