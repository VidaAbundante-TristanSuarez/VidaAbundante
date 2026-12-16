// Efectos compartidos por la preview de letras y la imagen final del devocional.
export function sombraIluminacionTexto(iluminacion = {}, escala = 1) {
  if (iluminacion.activa === false) return '';
  const opacidad = Math.max(0, Math.min(1, Number(iluminacion.opacidad ?? .8) || 0));
  if (!opacidad) return '';
  const color = /^#[\da-f]{6}$/i.test(iluminacion.color || '') ? iluminacion.color : '#ffffff';
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const radio = 10 * Math.max(.01, Number(escala) || 1);
  // Una sombra centrada y translúcida sigue los glifos, también en palabras
  // con fuentes, tamaños, negrita, cursiva o subrayado diferentes.
  return `0 0 ${radio.toFixed(2)}px rgba(${rgb.join(',')},${opacidad})`;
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
