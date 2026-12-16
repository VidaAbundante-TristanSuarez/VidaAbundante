// Efectos compartidos por la preview de letras y la imagen final del devocional.
export function sombraIluminacionTexto(iluminacion = {}, escala = 1) {
  if (iluminacion.activa === false) return '';
  const opacidad = Math.max(0, Math.min(1, Number(iluminacion.opacidad ?? .8) || 0));
  if (!opacidad) return '';
  const color = /^#[\da-f]{6}$/i.test(iluminacion.color || '') ? iluminacion.color : '#ffffff';
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const s = Math.max(.01, Number(escala) || 1);
  const px = valor => `${(valor * s).toFixed(2)}px`;
  const colorLuz = `rgba(${rgb.join(',')},${opacidad})`;
  // Una sola sombra difusa quedaba casi oculta bajo el contorno existente.
  // Este núcleo ensancha la silueta de cada glifo; la luz exterior le da
  // suavidad sin depender de aumentar el desenfoque y perder intensidad.
  const nucleo = Array.from({length:8}, (_, i) => {
    const angulo = i * Math.PI / 4;
    return `${px(Math.cos(angulo) * 7)} ${px(Math.sin(angulo) * 7)} ${px(3)} ${colorLuz}`;
  });
  return [...nucleo, `0 0 ${px(12)} ${colorLuz}`,
    `0 0 ${px(24)} rgba(${rgb.join(',')},${opacidad * .75})`].join(',');
}

export function actualizarBotonLuzWrapper(boton, luz) {
  if (!boton) return;
  boton.innerHTML = `<i class="fa-solid ${luz ? 'fa-wand-magic-sparkles' : 'fa-circle-half-stroke'}" aria-hidden="true"></i>`;
  boton.setAttribute('aria-pressed', String(luz));
  boton.title = luz ? 'Iluminación activa. Cambiar a wrapper' : 'Wrapper activo. Cambiar a iluminación';
  boton.setAttribute('aria-label', boton.title);
}

// Suavizar sólo la costura ya compuesta. Los píxeles conservan su orden:
// no se reflejan bordes, no se estiran filas ni se desplaza ningún recorte.
// El filtro vertical evita Canvas.filter para funcionar también en WebView.
export function suavizarUnionFondos(ctx, fondoFase2, {ancho, corte, alto = 48 * ancho / 1080} = {}) {
  const banda = Math.floor(Math.min(alto, corte, fondoFase2?.height || 0));
  if (banda < 1 || !(ancho > 0)) return;
  const h = banda * 2, w = Math.floor(ancho), y0 = Math.round(corte) - banda;
  const imagen = ctx.getImageData(0, y0, w, h);
  const original = imagen.data.slice();
  let suavizada = original;
  const radio = Math.max(1, Math.round(banda / 5)), divisor = radio * 2 + 1;
  for (let pasada = 0; pasada < 3; pasada++) {
    const siguiente = new Uint8ClampedArray(original.length);
    for (let x = 0; x < w; x++) for (let canal = 0; canal < 4; canal++) {
      const indice = y => (Math.max(0, Math.min(h - 1, y)) * w + x) * 4 + canal;
      let suma = 0;
      for (let k = -radio; k <= radio; k++) suma += suavizada[indice(k)];
      for (let y = 0; y < h; y++) {
        siguiente[(y * w + x) * 4 + canal] = suma / divisor;
        suma += suavizada[indice(y + radio + 1)] - suavizada[indice(y - radio)];
      }
    }
    suavizada = siguiente;
  }
  for (let y = 0; y < h; y++) {
    const t = Math.min(1, Math.abs(y + .5 - banda) / banda);
    const peso = 1 - t * t * (3 - 2 * t);
    for (let i = y * w * 4; i < (y + 1) * w * 4; i++) imagen.data[i] = original[i] * (1 - peso) + suavizada[i] * peso;
  }
  ctx.putImageData(imagen, 0, y0);
}
