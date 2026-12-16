// Fondos derivados de la imagen original, sin red, IA remota ni archivos extra.
const crearCanvas = () => document.createElement('canvas');
const limitar = (n, min = 0, max = 255) => Math.max(min, Math.min(max, n));
const mezclar = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
const hex = rgb => '#' + rgb.map(v => Math.round(limitar(v)).toString(16).padStart(2, '0')).join('');
const rgb = color => /^#[\da-f]{6}$/i.test(color || '')
  ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : [0, 0, 0];
const lineal = Array.from({length: 256}, (_, i) => {
  const v = i / 255;
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
});
const desdeLineal = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const luminanciaRGB = c => .2126 * lineal[Math.round(limitar(c[0]))] + .7152 * lineal[Math.round(limitar(c[1]))] + .0722 * lineal[Math.round(limitar(c[2]))];
export const luminanciaColor = color => luminanciaRGB(rgb(color));
export function contrasteColores(a, b) {
  const x = luminanciaColor(a), y = luminanciaColor(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

function ajusteTexto(colorTexto) {
  const texto = luminanciaColor(colorTexto);
  const contrasteNegro = (texto + .05) / .05, contrasteBlanco = 1.05 / (texto + .05);
  const oscuro = contrasteNegro >= contrasteBlanco;
  const objetivo = Math.min(4.6, Math.max(contrasteNegro, contrasteBlanco) - .002);
  return {texto, oscuro, objetivo,
    limite: oscuro ? (texto + .05) / objetivo - .05 : objetivo * (texto + .05) - .05};
}

function ajustarRGB(c, ajuste) {
  const l = luminanciaRGB(c), {limite, oscuro, texto, objetivo} = ajuste;
  if (oscuro ? l <= limite : l >= limite) return c.map(v => Math.round(limitar(v)));
  const peso = oscuro ? limitar(limite / (l || 1), 0, 1) : limitar((limite - l) / (1 - l || 1), 0, 1);
  const resultado = c.map(v => {
    const canal = lineal[Math.round(limitar(v))];
    return Math.round(limitar(desdeLineal(oscuro ? canal * peso : canal + (1 - canal) * peso)));
  });
  // Compensar el redondeo a sRGB de ocho bits, también con letras grises.
  for (let i = 0; i < 8; i++) {
    const fondo = luminanciaRGB(resultado);
    if ((Math.max(fondo, texto) + .05) / (Math.min(fondo, texto) + .05) >= objetivo) break;
    for (let j = 0; j < 3; j++) resultado[j] = limitar(resultado[j] + (oscuro ? -1 : 1));
  }
  return resultado;
}

export function adaptarColorAlTexto(color, colorTexto) {
  return hex(ajustarRGB(rgb(color), ajusteTexto(colorTexto)));
}

function lienzo(ancho, alto, crear) {
  const canvas = crear(); canvas.width = ancho; canvas.height = alto;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) throw new Error('No pude preparar el fondo sugerido.');
  return {canvas, ctx};
}

function dibujarCover(ctx, imagen, w, h, variante = 0) {
  const iw = imagen.naturalWidth || imagen.width, ih = imagen.naturalHeight || imagen.height;
  if (!iw || !ih) throw new Error('El fondo de la fase 1 todavía no está listo.');
  const zoom = 1 + (variante % 4) * .035;
  const escala = Math.max(w / iw, h / ih) * zoom, dw = iw * escala, dh = ih * escala;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(imagen, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export function extraerPaletaFondo(imagen, crear = crearCanvas) {
  const {ctx} = lienzo(72, 72, crear);
  dibujarCover(ctx, imagen, 72, 72);
  const datos = ctx.getImageData(0, 0, 72, 72).data, cubos = new Map();
  const union = [0, 0, 0]; let muestrasUnion = 0;
  for (let i = 0; i < datos.length; i += 4) {
    const y = Math.floor(i / 4 / 72), c = [datos[i], datos[i + 1], datos[i + 2]];
    const peso = y >= 54 ? 1.5 : 1;
    const clave = c.map(v => v >> 5).join(',');
    const cubo = cubos.get(clave) || {suma: [0, 0, 0], peso: 0};
    c.forEach((v, j) => cubo.suma[j] += v * peso); cubo.peso += peso; cubos.set(clave, cubo);
    if (y >= 66) {c.forEach((v, j) => union[j] += v); muestrasUnion++;}
  }
  const candidatos = [...cubos.values()].sort((a, b) => b.peso - a.peso)
    .map(c => ({valor:c.suma.map(v => v / c.peso), peso:c.peso}));
  const colores = candidatos.length ? [candidatos[0].valor] : [];
  // Una foto con nieve o cielo claro no debe aportar cuatro grises y perder
  // el azul del lago o el verde de los árboles. Conservar también sus acentos
  // presentes en una superficie significativa, sin inventar colores nuevos.
  while (colores.length && colores.length < 4) {
    let mejor = null, puntuacion = 0;
    for (const c of candidatos) {
      if (c.peso < 72 * 72 * .003) continue;
      const distancia = Math.min(...colores.map(actual => actual.reduce((n, v, j) => n + (v - c.valor[j]) ** 2, 0)));
      if (distancia < 60 ** 2) continue;
      const croma = Math.max(...c.valor) - Math.min(...c.valor);
      const valor = c.peso ** .65 * Math.sqrt(distancia) * (1 + croma / 24);
      if (valor > puntuacion) {mejor = c.valor; puntuacion = valor;}
    }
    if (!mejor) break;
    colores.push(mejor);
  }
  if (!colores.length) throw new Error('No pude leer los colores del fondo.');
  while (colores.length < 4) colores.push(colores[colores.length - 1].slice());
  return {colores: colores.map(hex), union: hex(union.map(v => v / muestrasUnion))};
}

// Desenfoque de caja separable en una muestra pequeña: funciona también en
// WebView sin CanvasRenderingContext2D.filter y no muestra una miniatura borrosa
// mientras espera una imagen de mayor resolución.
function difuminar(datos, w, h, radio = 4) {
  let origen = new Uint8ClampedArray(datos);
  for (let pasada = 0; pasada < 3; pasada++) {
    for (const horizontal of [true, false]) {
      const destino = new Uint8ClampedArray(origen.length), largo = horizontal ? w : h;
      const filas = horizontal ? h : w;
      for (let fila = 0; fila < filas; fila++) {
        const indice = pos => (horizontal ? fila * w + pos : pos * w + fila) * 4;
        const suma = [0, 0, 0];
        for (let k = -radio; k <= radio; k++) {
          const p = indice(limitar(k, 0, largo - 1));
          for (let c = 0; c < 3; c++) suma[c] += origen[p + c];
        }
        for (let pos = 0; pos < largo; pos++) {
          const p = indice(pos);
          for (let c = 0; c < 3; c++) destino[p + c] = suma[c] / (2 * radio + 1);
          destino[p + 3] = 255;
          const sale = indice(limitar(pos - radio, 0, largo - 1));
          const entra = indice(limitar(pos + radio + 1, 0, largo - 1));
          for (let c = 0; c < 3; c++) suma[c] += origen[entra + c] - origen[sale + c];
        }
      }
      origen = destino;
    }
  }
  return origen;
}

export function crearFondoArmonizado({imagen, paleta, colorTexto = '#000000', estilo = 'manchas', variante = 0, crear = crearCanvas}) {
  const gama = paleta || extraerPaletaFondo(imagen, crear), ajuste = ajusteTexto(colorTexto);
  const coloresOriginales = gama.colores.map(rgb);
  const tonalizar = c => ajustarRGB(mezclar(c, ajuste.oscuro ? [0, 0, 0] : [255, 255, 255], ajuste.oscuro ? .5 : .76), ajuste);
  const colores = coloresOriginales.map(tonalizar);
  const {canvas: muestra, ctx: mc} = lienzo(48, 38, crear);
  const v = Math.max(0, Math.floor(Number(variante) || 0)) % 12;
  let datos;
  if (estilo === 'suavizado') {
    dibujarCover(mc, imagen, 48, 38, v);
    datos = mc.getImageData(0, 0, 48, 38);
    datos.data.set(difuminar(datos.data, 48, 38, 3 + v % 3));
    for (let i = 0; i < datos.data.length; i += 4) {
      const valor = mezclar([datos.data[i], datos.data[i + 1], datos.data[i + 2]], coloresOriginales[0], .16);
      datos.data.set(tonalizar(valor), i);
    }
  } else {
    datos = mc.createImageData(48, 38);
    const puntos = [[.15,.18],[.88,.22],[.18,.87],[.84,.85]];
    for (let y = 0; y < 38; y++) for (let x = 0; x < 48; x++) {
      let suma = colores[0].map(c => c * .7), total = .7;
      puntos.forEach(([px, py], j) => {
        const desplazamiento = Math.sin((v + 1) * (j + 2)) * .12;
        const distancia = ((x / 47 - px - desplazamiento) / .62) ** 2 + ((y / 37 - py + desplazamiento) / .56) ** 2;
        const peso = Math.exp(-distancia * 2.6) * 1.3;
        const color = colores[1 + ((j + v) % 3)];
        suma = suma.map((c, k) => c + color[k] * peso); total += peso;
      });
      const p = (y * 48 + x) * 4;
      datos.data.set(suma.map(c => c / total), p); datos.data[p + 3] = 255;
    }
  }
  // La franja inicial recoge el color del borde inferior de la fase 1.
  const unionOriginal = rgb(gama.union), union = tonalizar(unionOriginal);
  for (let y = 0; y < 38; y++) for (let x = 0; x < 48; x++) {
    const p = (y * 48 + x) * 4, peso = .44 * Math.exp(-y / 5);
    const c = mezclar([datos.data[p], datos.data[p + 1], datos.data[p + 2]], union, peso);
    datos.data.set(ajustarRGB(c, ajuste), p); datos.data[p + 3] = 255;
  }
  mc.putImageData(datos, 0, 0);
  const {canvas, ctx} = lienzo(540, 420, crear);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(muestra, 0, 0, 540, 420);
  // Verificar la superficie final tras interpolar, no solo cuatro muestras.
  const final = ctx.getImageData(0, 0, 540, 420);
  for (let i = 0; i < final.data.length; i += 4) {
    const c = ajustarRGB([final.data[i], final.data[i + 1], final.data[i + 2]], ajuste);
    final.data.set(c, i); final.data[i + 3] = 255;
  }
  ctx.putImageData(final, 0, 0);
  const borde = [0, 0, 0];
  for (let x = 0; x < 540; x++) for (let c = 0; c < 3; c++) borde[c] += final.data[x * 4 + c] / 540;
  return {canvas, colores: colores.map(hex), union: hex(borde), oscuro: ajuste.oscuro, estilo, variante: v};
}
