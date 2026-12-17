export function conPausasNarracion(valor = "") {
  return String(valor || "").replace(/\r\n?/g, "\n").trim()
    .split(/(\n[\t ]*\n+)/).map((parte, indice) => {
      if (indice % 2) return parte;
      const texto = parte.trimEnd();
      if (!texto.trim()) return texto;
      // La puntuación puede estar antes de una comilla o un paréntesis de cierre.
      const final = texto.replace(/["'»”’\])}]+$/u, "");
      return /[.!?…:;]$/u.test(final) ? texto : texto + ".";
    }).join("");
}

export const VOZ_VERSICULO_DEVOCIONAL = "es-US-Neural2-B";
export const VOZ_COMENTARIO_NARRACION = "es-US-Wavenet-C";

// Las comillas sólo cambian la voz al generar: el texto editable y sus
// bloques originales se conservan. Una comilla sin cerrar no activa el cambio.
export function segmentosConVozDeComillas(segmentos = []) {
  return segmentos.flatMap(segmento => {
    const texto = String(segmento?.texto || "");
    const tipo = segmento?.tipo === "comentario" ? "comentario" : "biblia";
    const partes = [];
    const agregar = (contenido, voz) => {
      if (!contenido) return;
      const anterior = partes.at(-1);
      if (anterior?.tipo === voz) anterior.texto += contenido;
      else partes.push({...segmento, tipo:voz, texto:contenido});
    };
    const comillas = /"([^"]*)"|“([^”]*)”|«([^»]*)»/gu;
    let cursor = 0;
    for (const cita of texto.matchAll(comillas)) {
      const contenido = cita[1] ?? cita[2] ?? cita[3];
      if (!contenido.trim()) continue;
      agregar(texto.slice(cursor, cita.index), tipo);
      agregar(contenido, "comentario");
      cursor = cita.index + cita[0].length;
    }
    agregar(texto.slice(cursor), tipo);
    // No pedir a TTS un punto o una coma solos al cerrar una cita.
    for (let i = partes.length - 1; i > 0; i--) {
      if (!/[\p{L}\p{N}]/u.test(partes[i].texto)) {
        partes[i - 1].texto += partes[i].texto;
        partes.splice(i, 1);
      }
    }
    if (partes.length > 1 && !/[\p{L}\p{N}]/u.test(partes[0].texto)) {
      partes[1].texto = partes[0].texto + partes[1].texto;
      partes.shift();
    }
    return partes.filter(parte => parte.texto.trim());
  });
}

export function segmentosDevocional(p1 = {}, p2 = {}) {
  const segmentos = [
    {tipo: "comentario", texto: ["Devocional.", conPausasNarracion(p1.fecha)].filter(Boolean).join("\n")},
    {tipo: "biblia", texto: p1.versiculo},
    {tipo: "comentario", texto: p1.cita},
    {tipo: "comentario", texto: p2.reflexion?.trim() ? "Reflexión:" : ""},
    {tipo: "biblia", texto: p2.reflexion},
    {tipo: "comentario", texto: p2.oracion?.trim() ? "Oración:" : ""},
    {tipo: "biblia", texto: p2.oracion}
  ];
  return segmentos.map(seg => ({...seg, texto: conPausasNarracion(seg.texto)})).filter(seg => seg.texto);
}
