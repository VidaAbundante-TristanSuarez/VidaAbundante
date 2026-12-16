// Los índices siempre pertenecen al texto completo: no se cortan ni se
// reconstruyen los rangos de negrita, subrayado o resaltado de cada página.
export function colocarLineasNota(lineas) {
  const visibles = [...lineas];
  while (visibles.length && !visibles[0].original.trim()) visibles.shift();
  while (visibles.length && !visibles.at(-1).original.trim()) visibles.pop();
  let alto = 0;
  return {lineas: visibles.map((l, i) => {
    const y = alto + (i ? l.antes : 0);
    alto = y + l.alto;
    return {...l, y};
  }), get alto() {return alto;}};
}

function dividirParrafos(texto, inicio, fin) {
  const unidades = [], saltos = /\r?\n(?:[\t ]*\r?\n)*/g;
  saltos.lastIndex = inicio;
  let desde = inicio, salto;
  while ((salto = saltos.exec(texto)) && salto.index < fin) {
    const hasta = Math.min(fin, salto.index + salto[0].length);
    if (hasta > desde) unidades.push({inicio: desde, fin: hasta});
    desde = hasta;
  }
  if (desde < fin) unidades.push({inicio: desde, fin});
  return unidades;
}

function dividirOraciones(texto, inicio, fin) {
  const tramo = texto.slice(inicio, fin);
  if (typeof Intl.Segmenter === 'function') {
    return [...new Intl.Segmenter('es', {granularity: 'sentence'}).segment(tramo)]
      .map(s => ({inicio: inicio + s.index, fin: inicio + s.index + s.segment.length}));
  }
  const unidades = [], puntos = /[.!?…]["'»”)]*\s+/g;
  let desde = 0, punto;
  while ((punto = puntos.exec(tramo))) {
    const hasta = punto.index + punto[0].length;
    if (/(?:\bSr|\bSra|\bDr|\bDra|\betc|\bej|\bvs)\.$/i.test(tramo.slice(0, punto.index + 1))) continue;
    unidades.push({inicio: inicio + desde, fin: inicio + hasta}); desde = hasta;
  }
  if (desde < tramo.length) unidades.push({inicio: inicio + desde, fin});
  return unidades;
}

export function paginarNotaConSentido({texto, bloques, limite, medir}) {
  if (!(limite > 0)) throw new Error('No hay espacio para el texto. Mové el recuadro hacia arriba o reducí la letra.');
  const contenido = bloques.filter(b => b.tipo !== 'firma' && b.fin > b.inicio);
  if (!contenido.length) return [{desde: 0, hasta: 0, lineas: [], alto: 0}];
  const inicio = contenido[0].inicio, fin = contenido.at(-1).fin, cache = new Map();
  const calcular = (desde, hasta) => {
    const clave = `${desde}:${hasta}`;
    if (!cache.has(clave)) cache.set(clave, colocarLineasNota(medir(desde, hasta)));
    return cache.get(clave);
  };
  const cabe = (desde, hasta) => calcular(desde, hasta).alto <= limite;
  const paginas = [];
  let desdePagina = null, hastaPagina = null;
  const cerrar = () => {
    if (desdePagina !== null) {
      const resultado = calcular(desdePagina, hastaPagina);
      if (resultado.lineas.length) paginas.push({desde: desdePagina, hasta: hastaPagina, ...resultado});
    }
    desdePagina = hastaPagina = null;
  };
  const agregar = (desde, hasta) => {
    if (desdePagina === null) desdePagina = desde;
    hastaPagina = hasta;
  };

  if (cabe(inicio, fin)) {
    agregar(inicio, fin); cerrar(); return paginas;
  }

  // Si toda la nota requiere varias imágenes, el comentario no empieza con
  // una línea suelta debajo del bloque bíblico que sí cabe completo.
  const nota = contenido.find(b => b.tipo === 'nota');
  const tieneBiblia = contenido.some(b => b.tipo === 'versiculo');
  let comienzo = inicio;
  if (nota && tieneBiblia && cabe(inicio, nota.inicio)) {
    agregar(inicio, nota.inicio); cerrar(); comienzo = nota.inicio;
  }

  const agregarLargo = (desde, hasta) => {
    while (desde < hasta) {
      if (cabe(desdePagina ?? desde, hasta)) {agregar(desde, hasta); return;}
      if (desdePagina !== null) {cerrar(); continue;}
      const resultado = calcular(desde, hasta);
      let cantidad = 0, alto = 0;
      for (const l of resultado.lineas) {
        const siguiente = alto + (cantidad ? l.antes : 0) + l.alto;
        if (siguiente > limite) break;
        alto = siguiente; cantidad++;
      }
      if (!cantidad) throw new Error('Una línea no cabe en la imagen. Reducí la letra o mové el recuadro hacia arriba.');
      let corte = resultado.lineas[cantidad - 1].fin;
      // Una oración excepcionalmente larga puede partirse por líneas; evitar
      // dejar una sola línea en la siguiente imagen cuando es posible.
      if (cantidad > 2 && calcular(corte, hasta).lineas.length === 1) corte = resultado.lineas[--cantidad - 1].fin;
      if (corte <= desde) throw new Error('No pude encontrar un corte completo para esta línea.');
      agregar(desde, corte); cerrar(); desde = corte;
    }
  };

  for (const parrafo of dividirParrafos(texto, comienzo, fin)) {
    if (!texto.slice(parrafo.inicio, parrafo.fin).trim()) {if (desdePagina !== null) hastaPagina = parrafo.fin; continue;}
    if (cabe(desdePagina ?? parrafo.inicio, parrafo.fin)) {agregar(parrafo.inicio, parrafo.fin); continue;}
    if (cabe(parrafo.inicio, parrafo.fin)) {
      cerrar(); agregar(parrafo.inicio, parrafo.fin); continue;
    }
    for (const oracion of dividirOraciones(texto, parrafo.inicio, parrafo.fin)) {
      if (cabe(desdePagina ?? oracion.inicio, oracion.fin)) {agregar(oracion.inicio, oracion.fin); continue;}
      if (cabe(oracion.inicio, oracion.fin)) {
        cerrar(); agregar(oracion.inicio, oracion.fin);
      } else agregarLargo(oracion.inicio, oracion.fin);
    }
  }
  cerrar();
  return paginas;
}
