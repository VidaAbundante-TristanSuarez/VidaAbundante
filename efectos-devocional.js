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

// Mezcla las dos superficies reales: sirve con foto recortada, difuminada,
// degradado y texturas. No depende de Canvas.filter (WebView de Android).
export function suavizarUnionFondos(ctx, fondoFase2, {ancho, corte, alto = 150 * ancho / 1080,
  crear = () => document.createElement('canvas')} = {}) {
  const banda = Math.floor(Math.min(alto, corte, fondoFase2?.height || 0));
  if (banda < 1 || !(ancho > 0)) return;
  const crearBanda = () => {
    const canvas = crear(); canvas.width = ancho; canvas.height = banda * 2;
    const contexto = canvas.getContext('2d');
    if (!contexto) throw new Error('No pude preparar la transición entre los fondos.');
    return {canvas, contexto};
  };
  const superior = crearBanda(), inferior = crearBanda();
  try {
    const arriba = superior.contexto, abajo = inferior.contexto;
    // Prolongar cada borde por reflexión permite cruzarlos a ambos lados de
    // la unión sin desplazar el encuadre ni estirar una fila de píxeles.
    arriba.drawImage(ctx.canvas, 0, corte - banda, ancho, banda, 0, 0, ancho, banda);
    arriba.save(); arriba.translate(0, banda * 2); arriba.scale(1, -1);
    arriba.drawImage(ctx.canvas, 0, corte - banda, ancho, banda, 0, 0, ancho, banda);
    arriba.restore();
    abajo.save(); abajo.translate(0, banda); abajo.scale(1, -1);
    abajo.drawImage(fondoFase2, 0, 0, ancho, banda, 0, 0, ancho, banda);
    abajo.restore();
    abajo.drawImage(fondoFase2, 0, 0, ancho, banda, 0, banda, ancho, banda);

    // La curva tiene pendiente cero en sus extremos: no deja otra raya donde
    // empieza o termina la transición. No se agrega ninguna franja de color.
    const mascara = abajo.createLinearGradient(0, 0, 0, banda * 2);
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, alpha = t * t * t * (t * (t * 6 - 15) + 10);
      mascara.addColorStop(t, `rgba(0,0,0,${alpha})`);
    }
    abajo.globalCompositeOperation = 'destination-in';
    abajo.fillStyle = mascara; abajo.fillRect(0, 0, ancho, banda * 2);
    ctx.save();
    try {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
      ctx.drawImage(superior.canvas, 0, corte - banda);
      ctx.drawImage(inferior.canvas, 0, corte - banda);
    } finally {ctx.restore();}
  } finally {
    superior.canvas.width = superior.canvas.height = 1;
    inferior.canvas.width = inferior.canvas.height = 1;
  }
}
