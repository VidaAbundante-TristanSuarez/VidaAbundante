export const efectosPaleta = [
  ['vertical', 'Vertical'],
  ['horizontal', 'Horizontal'],
  ['diagonal', 'Diagonal'],
  ['reverse', 'Diagonal inversa'],
  ['radial', 'Circular desde el centro'],
  ['corner', 'Circular desde una esquina'],
  ['conic', 'Abanico circular'],
  ['mesh', 'Mezcla de cuatro esquinas'],
  ['bands', 'Franjas de colores'],
  ['checker', 'Cuatro bloques']
];

export const cuartoColorPaleta = '#d8a0bc';
export const colorPaleta = (color, respaldo) => /^#[0-9a-f]{6}$/i.test(color) ? color : respaldo;
const rgb = color => [1, 3, 5].map(pos => parseInt(color.slice(pos, pos + 2), 16));
const mezcla = (a, b, t) => a.map((canal, i) => canal * (1 - t) + b[i] * t);

function esquinas(colores, bloques) {
  if (colores.length === 4) return colores;
  const [a, b, c] = colores;
  if (c) return [a, b, c, bloques ? a : c];
  return bloques ? [a, b, b, a] : [a, b, a, b];
}

function dibujarMezcla(ctx, ancho, alto, colores) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const superficie = canvas.getContext('2d');
  const datos = superficie.createImageData(canvas.width, canvas.height);
  const [a,b,c,d] = esquinas(colores, false).map(rgb);
  for (let y = 0; y < canvas.height; y++) {
    const parteY = y / (canvas.height - 1);
    const izquierda = mezcla(a, c, parteY), derecha = mezcla(b, d, parteY);
    for (let x = 0; x < canvas.width; x++) {
      const posicion = (y * canvas.width + x) * 4;
      datos.data.set(mezcla(izquierda, derecha, x / (canvas.width - 1)), posicion);
      datos.data[posicion + 3] = 255;
    }
  }
  superficie.putImageData(datos, 0, 0);
  ctx.drawImage(canvas, 0, 0, ancho, alto);
}

function dibujarAbanico(ctx, ancho, alto, colores) {
  const inicio = -Math.PI / 2;
  const radio = Math.hypot(ancho, alto) / 2 + 1;
  const paleta = colores.map(rgb);
  for (let i = 0; i < 360; i++) {
    const posicion = i * paleta.length / 360;
    const indice = Math.floor(posicion);
    const color = mezcla(paleta[indice], paleta[(indice + 1) % paleta.length], posicion - indice);
    ctx.fillStyle = 'rgb(' + color.map(Math.round).join(',') + ')';
    ctx.beginPath();
    ctx.moveTo(ancho / 2, alto / 2);
    ctx.arc(ancho / 2, alto / 2, radio, inicio + i * Math.PI / 180, inicio + (i + 1.1) * Math.PI / 180);
    ctx.closePath();
    ctx.fill();
  }
}

export function dibujarFondoPaleta(ctx, ancho, alto, colores, efecto) {
  if (colores.length === 1) {
    ctx.fillStyle = colores[0];
    ctx.fillRect(0, 0, ancho, alto);
    return;
  }
  if (efecto === 'mesh') {
    dibujarMezcla(ctx, ancho, alto, colores);
    return;
  }
  if (efecto === 'checker') {
    esquinas(colores, true).forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(i % 2 * ancho / 2, Math.floor(i / 2) * alto / 2, ancho / 2, alto / 2);
    });
    return;
  }
  if (efecto === 'conic' && !ctx.createConicGradient) {
    dibujarAbanico(ctx, ancho, alto, colores);
    return;
  }
  let gradiente;
  switch (efecto) {
    case 'horizontal': gradiente = ctx.createLinearGradient(0, 0, ancho, 0); break;
    case 'diagonal': gradiente = ctx.createLinearGradient(0, 0, ancho, alto); break;
    case 'reverse': gradiente = ctx.createLinearGradient(ancho, 0, 0, alto); break;
    case 'radial': gradiente = ctx.createRadialGradient(ancho / 2, alto / 2, 0, ancho / 2, alto / 2, Math.hypot(ancho, alto) / 2); break;
    case 'corner': gradiente = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(ancho, alto)); break;
    case 'conic': gradiente = ctx.createConicGradient(-Math.PI / 2, ancho / 2, alto / 2); break;
    default: gradiente = ctx.createLinearGradient(0, 0, 0, alto);
  }
  colores.forEach((color, i) => {
    if (efecto === 'bands') {
      gradiente.addColorStop(i / colores.length, color);
      gradiente.addColorStop((i + 1) / colores.length, color);
    } else gradiente.addColorStop(i / (efecto === 'conic' ? colores.length : colores.length - 1), color);
  });
  if (efecto === 'conic') gradiente.addColorStop(1, colores[0]);
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, ancho, alto);
}

const vistas = new Map();

export function fondoPaletaCSS(colores, efecto, ancho, alto, exportando = false) {
  const lado = Math.max(ancho, alto, 1);
  const escala = exportando ? 1 : Math.min(1, 384 / lado);
  const w = Math.max(1, Math.round(ancho * escala)), h = Math.max(1, Math.round(alto * escala));
  const clave = [efecto, w, h, ...colores].join(':');
  if (!exportando && vistas.has(clave)) return vistas.get(clave);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  dibujarFondoPaleta(canvas.getContext('2d'), w, h, colores, efecto);
  const fondo = 'url("' + canvas.toDataURL('image/png') + '")';
  canvas.width = canvas.height = 0;
  if (!exportando) {
    if (vistas.size >= 8) vistas.delete(vistas.keys().next().value);
    vistas.set(clave, fondo);
  }
  return fondo;
}
