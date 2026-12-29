import { cargarMiniaturaImagen, normalizarUrlImagen, obtenerBlobImagen, proxyImagen, urlMiniaturaImagen, vistaArchivadaImagen } from "./carga-imagenes.js?v=20261109-medios-1";

// Utilidades compartidas por las dos pantallas. No requiere librerías nuevas.
const pendientes = new Map();
let guardarUsoRemoto = null;

export const fuentesEditorImagen = [
  { nombre: "Roboto", css: "Roboto, sans-serif" },
  { nombre: "Lexend", css: "Lexend, sans-serif" },
  { nombre: "Montserrat", css: "Montserrat, sans-serif" },
  { nombre: "Poppins", css: "Poppins, sans-serif" },
  { nombre: "Oswald", css: "Oswald, sans-serif" },
  { nombre: "Josefin Sans", css: "'Josefin Sans', sans-serif" },
  { nombre: "Lora", css: "Lora, serif" },
  { nombre: "Merriweather", css: "Merriweather, serif" },
  { nombre: "Libre Baskerville", css: "'Libre Baskerville', serif" },
  { nombre: "Alegreya", css: "Alegreya, serif" },
  { nombre: "Playfair Display", css: "'Playfair Display', serif" },
  { nombre: "DM Serif Display", css: "'DM Serif Display', serif" },
  { nombre: "Cinzel", css: "Cinzel, serif" },
  { nombre: "Cormorant", css: "Cormorant, serif" },
  { nombre: "Bebas Neue", css: "'Bebas Neue', sans-serif" },
  { nombre: "Abril Fatface", css: "'Abril Fatface', serif" },
  { nombre: "Lobster", css: "Lobster, cursive" },
  { nombre: "Caveat", css: "Caveat, cursive" },
  { nombre: "Dancing Script", css: "'Dancing Script', cursive" },
  { nombre: "Courgette", css: "Courgette, cursive" },
  { nombre: "Great Vibes", css: "'Great Vibes', cursive" },
  { nombre: "Comic Sans MS", css: "'Comic Sans MS', cursive" },
  { nombre: "Open Sans", css: "'Open Sans', sans-serif" },
  { nombre: "Anton", css: "'Anton', sans-serif" },
  { nombre: "Pacifico", css: "'Pacifico', cursive" },
  { nombre: "Raleway", css: "'Raleway', sans-serif" },
  { nombre: "Nunito", css: "'Nunito', sans-serif" },
  { nombre: "Nimbus Sans", css: "'SALMOS Nimbus Sans', sans-serif" },
  { nombre: "Nimbus Sans Narrow", css: "'SALMOS Nimbus Sans Narrow', sans-serif" },
  { nombre: "Nimbus Roman", css: "'SALMOS Nimbus Roman', serif" },
  { nombre: "Nimbus Mono", css: "'SALMOS Nimbus Mono', monospace" },
  { nombre: "URW Gothic", css: "'SALMOS URW Gothic', sans-serif" },
  { nombre: "URW Bookman", css: "'SALMOS URW Bookman', serif" },
  { nombre: "C059", css: "'SALMOS C059', serif" },
  { nombre: "P052", css: "'SALMOS P052', serif" },
  { nombre: "Z003 Script", css: "'SALMOS Z003 Script', cursive" },
  { nombre: "DejaVu Sans", css: "'SALMOS DejaVu Sans', sans-serif" },
  { nombre: "DejaVu Serif", css: "'SALMOS DejaVu Serif', serif" },
  { nombre: "DejaVu Mono", css: "'SALMOS DejaVu Mono', monospace" },
  { nombre: "Latin Modern Roman", css: "'SALMOS Latin Modern Roman', serif" },
  { nombre: "Latin Modern Caps", css: "'SALMOS Latin Modern Caps', serif" },
  { nombre: "Latin Modern Dunhill", css: "'SALMOS Latin Modern Dunhill', serif" },
  { nombre: "Latin Modern Slanted", css: "'SALMOS Latin Modern Slanted', serif" },
  { nombre: "Latin Modern Unslanted", css: "'SALMOS Latin Modern Unslanted', serif" },
  { nombre: "Latin Modern Sans", css: "'SALMOS Latin Modern Sans', sans-serif" },
  { nombre: "Latin Modern Demi", css: "'SALMOS Latin Modern Demi', sans-serif" },
  { nombre: "Latin Modern Quotation", css: "'SALMOS Latin Modern Quotation', sans-serif" },
  { nombre: "Latin Modern Mono", css: "'SALMOS Latin Modern Mono', monospace" },
  { nombre: "Latin Modern Mono Caps", css: "'SALMOS Latin Modern Mono Caps', monospace" },
  { nombre: "Latin Modern Mono Light", css: "'SALMOS Latin Modern Mono Light', monospace" },
  { nombre: "Latin Modern Mono Condensed", css: "'SALMOS Latin Modern Mono Condensed', monospace" },
  { nombre: "Latin Modern Mono Proportional", css: "'SALMOS Latin Modern Mono Proportional', monospace" },
  { nombre: "Latin Modern Mono Slanted", css: "'SALMOS Latin Modern Mono Slanted', monospace" }
];

const claveUso = () => `va_fondos_generados_uso_v1_${window.__UID || 'visitante'}`;
const claveFondo = url => {
  try { return new URL(url, location.href).href; } catch { return String(url); }
};
function leerUso() {
  try { return JSON.parse(localStorage.getItem(claveUso()) || '{}') || {}; }
  catch { return {}; }
}
export function configurarUsoFondos(guardar) { guardarUsoRemoto = guardar; }
export function combinarUsoFondos(remoto) {
  const uso = leerUso();
  let cambio = false;
  for (const seccion of ['biblia', 'devocionales']) {
    uso[seccion] ||= {};
    for (const [url, fecha] of Object.entries(remoto?.[seccion] || {})) {
      if (Number(fecha) > (Number(uso[seccion][url]) || 0)) {
        uso[seccion][url] = Number(fecha);
        cambio = true;
      }
    }
  }
  if (cambio) {
    try { localStorage.setItem(claveUso(), JSON.stringify(uso)); } catch {}
  }
  return cambio;
}
export function ordenarFondos(lista, seccion, {usoPrevio = () => 0, dias = 0} = {}) {
  const uso = leerUso()[seccion] || {}, ahora=Date.now();
  const fecha=url=>{const t=Math.max(Number(uso[claveFondo(url)])||0,Number(usoPrevio(url))||0);return dias&&t<ahora-dias*86400000?0:t;};
  return lista.map(url => ({url, fecha: fecha(url)}))
    .sort((a, b) => a.fecha - b.fecha)
    .map(item => item.url);
}
export function registrarUsoFondoGenerado(url, seccion, categorias) {
  if (!url) return false;
  const key = claveFondo(url);
  const esDeGaleria = Object.entries(categorias).some(([categoria, base]) =>
    (window.vaFondosObtenerLista?.(categoria) ?? base).some(src => claveFondo(src) === key));
  if (!esDeGaleria) return false;

  const uso = leerUso();
  uso[seccion] ||= {};
  const fecha = Object.values(uso[seccion]).reduce(
    (maxima, anterior) => Math.max(maxima, (Number(anterior) || 0) + 1), Date.now());
  uso[seccion][key] = fecha;
  try { localStorage.setItem(claveUso(), JSON.stringify(uso)); } catch {}
  try { Promise.resolve(guardarUsoRemoto?.(seccion, key, fecha)).catch(() => {}); } catch {}
  return true;
}
export async function cargarFondoBlob(url) {
  const key = claveFondo(url);
  let cache, desdeCache = false;
  if (!pendientes.has(key)) {
    const tarea = (async () => {
      let guardada;
      try {
        cache = await caches.open('va-fondos-imagen-v1');
        guardada = await cache.match(key);
        if (!guardada && new URL(key).origin !== location.origin) {
          guardada = await cache.match(proxyImagen(key, 'fondo.png'));
        }
      } catch {}
      if (guardada) {
        desdeCache = true;
        return guardada.blob();
      }

      return obtenerBlobImagen(key, 'fondo.png', {esperaDirecta: 14000, prioridad: 'high'});
    })().finally(() => pendientes.delete(key));
    pendientes.set(key, tarea);
  }
  const blob = await pendientes.get(key);
  const objeto = URL.createObjectURL(blob);
  try {
    await cargarImagenDecodificada(objeto);
    if (cache && !desdeCache) {
      (async () => {
        await cache.put(key, new Response(blob, {headers: {'Content-Type': blob.type}}));
        const keys = await cache.keys();
        for (const old of keys.slice(0, Math.max(0, keys.length - 24))) await cache.delete(old);
      })().catch(() => {});
    }
    return objeto;
  } catch (error) {
    URL.revokeObjectURL(objeto);
    cache?.delete(key).catch(() => {});
    throw error;
  }
}

export function prepararMiniaturas(cont) {
  cont.__vaFondosObserver?.disconnect();
  const cargar = async img => {
    const src = img.dataset.vaSrc;
    const original = img.dataset.vaOriginal;
    const vigente = () => img.dataset.vaSrc === src && img.dataset.vaOriginal === original;
    img.loading = 'eager';
    try {
      const archivada = vistaArchivadaImagen(src);
      const vista = archivada ? await archivada : '';
      const ligera = vista || (src !== original ? await cargarMiniaturaImagen(src) : src);
      if (!vigente()) {
        if (ligera?.startsWith('blob:')) URL.revokeObjectURL(ligera);
        return;
      }
      img.addEventListener('error', async () => {
        if (!vigente()) return;
        try {
          const blob = await obtenerBlobImagen(original, 'fondo.png');
          const respaldo = URL.createObjectURL(blob);
          if (vigente()) asignar(respaldo);
          else URL.revokeObjectURL(respaldo);
        } catch { if (vigente()) img.src = original; }
      }, {once: true});
      asignar(ligera);
    } catch {
      if (vigente()) img.src = proxyImagen(original, 'fondo.png');
    }
    function asignar(url) {
      if (url?.startsWith('blob:')) {
        const liberar = () => URL.revokeObjectURL(url);
        img.addEventListener('load', liberar, {once: true});
        img.addEventListener('error', liberar, {once: true});
      }
      img.src = url;
    }
  };
  let observer;
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (target.isConnected) cargar(target);
      }
    }, {root: cont, rootMargin: '80px', threshold: 0});
    cont.__vaFondosObserver = observer;
  }

  const visible = !!cont.getClientRects().length;
  return (img, url, indice, miniatura) => {
    const original = normalizarUrlImagen(url);
    const previa = urlMiniaturaImagen(original, miniatura);
    img.decoding = 'async';
    img.fetchPriority = 'auto';
    img.dataset.vaSrc = previa;
    img.dataset.vaOriginal = original;

    if (observer && !(visible && indice < 2)) {
      observer.observe(img);
    } else {
      cargar(img);
    }
  };
}

export function crearDialogoEditor(titulo) {
  if (document.querySelector('dialog.va-horario-dialog[open]')) return null;
  const dialogo = document.createElement('dialog');
  dialogo.className = 'va-horario-dialog';
  dialogo.setAttribute('aria-label', titulo);
  dialogo.innerHTML = `<header><h2></h2>
    <button type="button" class="va-horario-cerrar" aria-label="Cerrar">×</button></header>`;
  dialogo.querySelector('h2').textContent = titulo;
  dialogo.querySelector('.va-horario-cerrar').onclick = () => dialogo.close();
  const foco = document.activeElement;
  const viewport = window.visualViewport;
  const ajustar = () => {
    dialogo.style.setProperty('--va-horario-vw', viewport.width + 'px');
    dialogo.style.setProperty('--va-horario-vh', viewport.height + 'px');
    dialogo.style.setProperty('--va-horario-cx', (viewport.offsetLeft + viewport.width / 2) + 'px');
    dialogo.style.setProperty('--va-horario-cy', (viewport.offsetTop + viewport.height / 2) + 'px');
  };
  if (viewport) {
    ajustar();
    viewport.addEventListener('resize', ajustar);
    viewport.addEventListener('scroll', ajustar);
  }
  dialogo.addEventListener('close', () => {
    viewport?.removeEventListener('resize', ajustar);
    viewport?.removeEventListener('scroll', ajustar);
    dialogo.remove();
    foco?.focus({preventScroll: true});
  });
  document.body.appendChild(dialogo);
  return dialogo;
}

const galeriasRecursos = new WeakMap();

export function marcarRecursosGaleria(carril, urls, actual) {
  if (!carril) return;
  const seleccion = new Set(urls.filter(Boolean));
  for (const boton of carril.querySelectorAll('button[data-recurso]')) {
    const activo = boton.dataset.recurso ? seleccion.has(boton.dataset.recurso) : !seleccion.size;
    boton.classList.toggle('activo', activo);
    boton.setAttribute('aria-pressed', String(activo));
    const actualEditado = activo && !!actual && boton.dataset.recurso === actual;
    if (actualEditado) boton.setAttribute('aria-current', 'true');
    else boton.removeAttribute('aria-current');
  }
}

export function prepararGaleriaRecursos(carril, titulo, {selector = 'button[data-recurso]', conservar = false} = {}) {
  let estado = galeriasRecursos.get(carril);
  if (!estado) {
    estado = {izquierda: 0, indice: 0};
    galeriasRecursos.set(carril, estado);
    const fila = document.createElement('div');
    fila.className = 'va-galeria-fila';
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'va-galeria-expandir';
    boton.title = `Ver ${titulo.toLowerCase()} en tres renglones`;
    boton.setAttribute('aria-label', boton.title);
    boton.setAttribute('aria-haspopup', 'dialog');
    boton.innerHTML = '<i class="fa-solid fa-expand" aria-hidden="true"></i>';
    boton.onclick = () => abrirGaleriaRecursos(carril, titulo, estado, selector);
    carril.before(fila);
    fila.append(carril, boton);
    carril.addEventListener('scroll', () => {
      if (!carril.clientWidth || carril.scrollLeft === estado.izquierda) return;
      estado.izquierda = carril.scrollLeft;
      const izquierda = carril.getBoundingClientRect().left;
      estado.indice = Math.max(0, Array.from(carril.querySelectorAll(selector)).findIndex(el => el.getBoundingClientRect().right > izquierda));
    }, {passive: true});
  }
  if (carril.clientWidth && carril.scrollLeft) estado.izquierda = carril.scrollLeft;
  if (!conservar) carril.replaceChildren();
  return {
    prepararMiniatura: prepararMiniaturas(carril),
    restaurar() {
      if (carril.clientWidth) carril.scrollLeft = estado.izquierda;
    }
  };
}

function abrirGaleriaRecursos(carril, titulo, estado, selector) {
  const opciones = Array.from(carril.querySelectorAll(selector));
  if (!opciones.length) return;
  const dialogo = crearDialogoEditor(titulo);
  if (!dialogo) return;
  dialogo.classList.add('va-galeria-tres-renglones');
  dialogo.insertAdjacentHTML('beforeend', `
    <div class="va-galeria-cuadricula"></div>
    <footer>
      <button type="button" data-anterior aria-label="Página anterior"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <span aria-live="polite"></span>
      <button type="button" data-siguiente aria-label="Página siguiente"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
    </footer>`);
  const grilla = dialogo.querySelector('.va-galeria-cuadricula');
  const pie = dialogo.querySelector('footer');
  const anterior = pie.querySelector('[data-anterior]');
  const siguiente = pie.querySelector('[data-siguiente]');
  let indice = estado.indice;
  let pagina = 0, cupo = 0;

  function mostrar() {
    const columnas = Math.max(1, Math.min(9, Math.floor(grilla.clientWidth / 54)));
    cupo = columnas * 3;
    const total = Math.ceil(opciones.length / cupo);
    pagina = Math.min(total - 1, Math.max(0, Math.floor(indice / cupo)));
    grilla.style.setProperty('--va-galeria-columnas', String(columnas));
    grilla.replaceChildren();
    const preparar = prepararMiniaturas(grilla);
    opciones.slice(pagina * cupo, (pagina + 1) * cupo).forEach((opcion, i) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.title = opcion.title;
      const original = opcion.matches('img') ? opcion : opcion.querySelector('img');
      boton.setAttribute('aria-label', original?.alt || opcion.title || `${titulo} ${pagina * cupo + i + 1}`);
      boton.setAttribute('aria-pressed', String(opcion.classList.contains('activo')));
      if (opcion.hasAttribute('aria-current')) boton.setAttribute('aria-current', 'true');
      if (original) {
        const img = document.createElement('img');
        img.alt = '';
        preparar(img, original.dataset.vaOriginal, i, original.dataset.vaSrc);
        boton.append(img);
      } else {
        boton.append(opcion.querySelector('i')?.cloneNode() || opcion.textContent);
      }
      boton.onclick = () => {
        if (opcion.getClientRects().length) {
          const diferencia = opcion.getBoundingClientRect().left - carril.getBoundingClientRect().left;
          carril.scrollLeft += diferencia;
        }
        estado.izquierda = carril.scrollLeft;
        estado.indice = pagina * cupo + i;
        dialogo.close();
      opcion.click();
      };
      grilla.append(boton);
    });
    pie.hidden = total <= 1;
    anterior.disabled = pagina === 0;
    siguiente.disabled = pagina >= total - 1;
    pie.querySelector('span').textContent = `${pagina + 1} / ${total}`;
  }
  anterior.onclick = () => { estado.indice = indice = (pagina - 1) * cupo; mostrar(); };
  siguiente.onclick = () => { estado.indice = indice = (pagina + 1) * cupo; mostrar(); };
  const viewport = window.visualViewport || window;
  viewport.addEventListener('resize', mostrar);
  dialogo.addEventListener('close', () => {
    viewport.removeEventListener('resize', mostrar);
    grilla.__vaFondosObserver?.disconnect();
  }, {once: true});
  dialogo.showModal();
  mostrar();
}

const fondosEnCarga = new WeakMap();
const avisosPreview = new WeakMap();

export function cargarImagenDecodificada(src, {
  cors = false, mensaje = 'No pude cargar la imagen. Volvé a intentarlo.',
  aceptarAlCargar = false, espera = 12000
} = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.fetchPriority = 'high';
    if (cors) img.crossOrigin = 'anonymous';
    let terminado = false;
    const terminar = error => {
      if (terminado) return;
      terminado = true;
      clearTimeout(timer);
      img.onload = img.onerror = null;
      if (error) {
        img.removeAttribute('src');
        reject(error);
      } else resolve(img);
    };
    const fallar = () => terminar(new Error(mensaje));
    const timer = setTimeout(fallar, espera);
    img.onerror = fallar;
    if (aceptarAlCargar || !img.decode) img.onload = () => terminar();
    img.src = src;
    if (!aceptarAlCargar && img.decode) img.decode().then(() => terminar(), fallar);
  });
}

export function indicarCargaPreview(stage, recurso, mensaje = '') {
  if (!stage) return;
  let aviso = avisosPreview.get(stage);
  if (!aviso) {
    if (!mensaje) return;
    const elemento = document.createElement('span');
    elemento.setAttribute('role', 'status');
    elemento.setAttribute('data-html2canvas-ignore', 'true');
    Object.assign(elemento.style, {
      position: 'absolute', top: '8px', left: '8px', zIndex: '50',
      padding: '5px 9px', borderRadius: '9px', background: '#19334aeb', color: '#fff',
      font: '13px Arial, sans-serif', pointerEvents: 'none'
    });
    stage.appendChild(elemento);
    aviso = {elemento, mensajes: new Map()};
    avisosPreview.set(stage, aviso);
  }
  if (mensaje) aviso.mensajes.set(recurso, mensaje);
  else aviso.mensajes.delete(recurso);
  aviso.elemento.hidden = !aviso.mensajes.size;
  const texto = [...aviso.mensajes.values()].join(' ');
  if (aviso.elemento.textContent !== texto) aviso.elemento.textContent = texto;
}

export function cancelarFondoEnCarga(stage) {
  fondosEnCarga.delete(stage);
  indicarCargaPreview(stage, 'fondo');
}

export async function esperarFondoEnCarga(stage) {
  let cambio;
  while ((cambio = fondosEnCarga.get(stage))) await cambio.tarea;
}

export function elegirFondoEnPreview(stage, original, aplicar, repintar) {
  const anterior = fondosEnCarga.get(stage);
  if (anterior?.original === original) return anterior.tarea;
  const cambio = {original};
  fondosEnCarga.set(stage, cambio);
  indicarCargaPreview(stage, 'fondo', 'Cargando fondo…');
  cambio.tarea = (async () => {
    try {
      const blob = await cargarFondoBlob(original);
      if (fondosEnCarga.get(stage) !== cambio) {
        URL.revokeObjectURL(blob);
        return;
      }
      aplicar(blob);
      repintar();
    } catch (error) {
      if (fondosEnCarga.get(stage) === cambio) throw error;
    } finally {
      if (fondosEnCarga.get(stage) === cambio) {
        fondosEnCarga.delete(stage);
        indicarCargaPreview(stage, 'fondo');
      }
    }
  })();
  return cambio.tarea;
}

export function aplicarColorEditor(host, color) {
  const input = host?.dataset.target && document.querySelector(host.dataset.target);
  if (!input) return;
  input.value = color;
  host.style.setProperty('--pickr-color', color);
  host.style.background = color;
  input.dispatchEvent(new Event('input', {bubbles: true}));
}

export function colorEnCanvas(canvas, ctx, {clientX, clientY}) {
  const rect = canvas.getBoundingClientRect();
  const css = getComputedStyle(canvas);
  const izquierda = parseFloat(css.borderLeftWidth) || 0;
  const superior = parseFloat(css.borderTopWidth) || 0;
  const ancho = rect.width - izquierda - (parseFloat(css.borderRightWidth) || 0);
  const alto = rect.height - superior - (parseFloat(css.borderBottomWidth) || 0);
  const x = clamp(Math.floor((clientX - rect.left - izquierda) * canvas.width / ancho), 0, canvas.width - 1);
  const y = clamp(Math.floor((clientY - rect.top - superior) * canvas.height / alto), 0, canvas.height - 1);
  const rgb = ctx.getImageData(x, y, 1, 1).data.subarray(0, 3);
  return '#' + Array.from(rgb, canal => canal.toString(16).padStart(2, '0')).join('');
}

function abrirPaletaEditor(host) {
  const input = host?.dataset.target && document.querySelector(host.dataset.target);
  if (!input) return;
  if (!host._pickr) window.initPickrEnHosts?.('#' + host.id);
  if (host._pickr) {
    host._pickr.setColor(input.value || '#000000', true);
    host._pickr.show();
    return;
  }

  let paleta = document.getElementById('va-paleta-editor');
  if (!paleta) {
    paleta = document.createElement('input');
    paleta.type = 'color';
    paleta.id = 'va-paleta-editor';
    paleta.tabIndex = -1;
    paleta.dataset.vaEditorColor = '';
    paleta.setAttribute('aria-label', 'Paleta de colores');
    Object.assign(paleta.style, {position: 'fixed', top: '50%', left: '50%', opacity: '0', pointerEvents: 'none'});
    document.body.appendChild(paleta);
  }
  paleta.value = /^#[0-9a-f]{6}$/i.test(input.value) ? input.value : '#000000';
  paleta.onchange = () => aplicarColorEditor(host, paleta.value);
  if (paleta.showPicker) paleta.showPicker();
  else paleta.click();
}

export function abrirOpcionesColorEditor(host, {titulo, fondo, tomarColor}) {
  let dialogo = document.getElementById('va-opciones-color');
  if (!dialogo) {
    dialogo = document.createElement('dialog');
    dialogo.id = 'va-opciones-color';
    dialogo.dataset.vaEditorColor = '';
    dialogo.setAttribute('aria-labelledby', 'va-opciones-color-titulo');
    dialogo.innerHTML = `
      <div class="va-opciones-color-contenido">
        <button type="button" class="va-opciones-color-cerrar" aria-label="Cerrar opciones de color">×</button>
        <h3 id="va-opciones-color-titulo"></h3>
        <button type="button" data-va-color-fondo><i class="fa-solid fa-eye-dropper" aria-hidden="true"></i> Tomar color del fondo</button>
        <button type="button" data-va-color-paleta><i class="fa-solid fa-palette" aria-hidden="true"></i> Abrir paleta</button>
        <p>Elegí una imagen de fondo para usar el cuentagotas.</p>
      </div>`;
    dialogo.querySelector('.va-opciones-color-cerrar').onclick = () => dialogo.close();
    dialogo.addEventListener('click', event => { if (event.target === dialogo) dialogo.close(); });
    document.body.appendChild(dialogo);
  }
  const botonFondo = dialogo.querySelector('[data-va-color-fondo]');
  dialogo.querySelector('h3').textContent = titulo;
  dialogo.querySelector('p').hidden = !!fondo;
  botonFondo.disabled = !fondo;
  botonFondo.onclick = () => { dialogo.close(); tomarColor(fondo); };
  dialogo.querySelector('[data-va-color-paleta]').onclick = () => { dialogo.close(); abrirPaletaEditor(host); };
  if (!dialogo.open) dialogo.showModal();
}

export function montarOpcionesColorEditor(host, opciones) {
  if (!host || host.dataset.vaColorChoiceReady) return;
  host.dataset.vaColorChoiceReady = '1';
  host.setAttribute('aria-haspopup', 'dialog');
  host.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    abrirOpcionesColorEditor(host, opciones());
  }, true);
}

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
let activo = null;
function instalarEstilos() {
  if (document.getElementById('va-editor-style')) return;
  const style = document.createElement('style');
  style.id = 'va-editor-style';
  style.textContent = `
    .va-editor-content{overflow-wrap:anywhere!important;min-width:0;outline:none;pointer-events:auto;}
    .va-editor-content div,.va-editor-content p{max-width:100%;line-height:inherit;}
    .va-editor-content span{line-height:inherit;}
    .va-editor-content span[style*="font-"]{line-height:1.25;}
    .va-editor-content:not(.va-editor-back) span{-webkit-text-fill-color:currentColor;}
    .va-editor-back{pointer-events:none;}
    .va-editor-content,.va-editor-content span{text-decoration-thickness:.0556em;text-underline-offset:.1em;text-decoration-skip-ink:none;}
    .va-editor-content[contenteditable=true]{touch-action:auto;user-select:text!important;-webkit-user-select:text!important;cursor:text!important;}
    .va-editor-content .preview-biblia-cita{white-space:normal!important;display:inline!important;}
    .va-editor-outline{position:absolute;z-index:40;border:1px solid #2374dc;pointer-events:none;box-sizing:border-box;}
    .va-editor-handle{position:absolute!important;padding:0!important;border:2px solid #2374dc!important;border-radius:5px!important;background:#fff!important;width:18px!important;height:18px!important;min-width:0!important;min-height:0!important;pointer-events:auto;touch-action:none;}
    .va-editor-handle[hidden]{display:none!important;}
    .va-editor-guide{position:absolute;background:#8796a680;pointer-events:none;z-index:39;}
    .va-editor-guide.centrada{background:#e22332;}
    .va-editor-guide.vertical{top:0;bottom:0;width:1px;left:50%;}.va-editor-guide.horizontal{left:0;right:0;height:1px;top:50%;}
    .va-editor-overlay[hidden]{display:none!important;}
    .va-rich-highlight{background:var(--va-rich-highlight-color,transparent);box-shadow:var(--va-rich-highlight-spread,0px) 0 0 var(--va-rich-highlight-color,transparent),calc(-1 * var(--va-rich-highlight-spread,0px)) 0 0 var(--va-rich-highlight-color,transparent);border-radius:999px;box-decoration-break:clone;-webkit-box-decoration-break:clone;}
  `;
  document.head.appendChild(style);
}
function copiarHTMLSeguro(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html || '');
  const permitidos = new Set(['SPAN','DIV','P','BR','B','STRONG','I','EM','U']);
  function limpiar(root) {
    for (const el of [...root.children]) {
      if (['SCRIPT','STYLE','IFRAME','OBJECT','IMG','SVG'].includes(el.tagName)) { el.remove(); continue; }
      limpiar(el);
      if (!permitidos.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }
      const css = el.style;
      const guardado = {};
      const contorno = css.getPropertyValue('--va-word-outline');
      for (const p of ['fontSize','fontFamily','fontWeight','fontStyle','textDecoration','textTransform','color','marginTop','width']) {
        const value = css[p];
        if (value && !/url\(|expression|javascript|var\(/i.test(value)) guardado[p] = value;
      }
      const clases = [...el.classList].filter(c => /^(preview-biblia-|preview-text-ref$|va-rich-highlight$|va-word-outline$)/.test(c));
      if (el.classList.contains('dev-f1-resaltado-lineas')) clases.push('va-rich-highlight');
      for (const a of [...el.attributes]) el.removeAttribute(a.name);
      el.className = clases.join(' ');
      Object.assign(el.style, guardado);
      if (/^#[\da-f]{3,8}$|^rgba?\([\d\s,.%]+\)$/i.test(contorno.trim())) el.style.setProperty('--va-word-outline', contorno.trim());
    }
  }
  limpiar(template.content);
  return template.innerHTML;
}
function contornoPalabra(el, target, fallback) {
  for (let node=el; node && target.contains(node); node=node.parentElement) {
    const color=node.style.getPropertyValue('--va-word-outline').trim();
    if (color) return color;
  }
  return fallback;
}
function aplicarContornos({target, backTarget, outlineShadow}) {
  for (const root of [target, backTarget].filter(Boolean)) {
    for (const el of root.querySelectorAll('.va-word-outline')) {
      const color=el.style.getPropertyValue('--va-word-outline');
      el.style.webkitTextStrokeColor=color;
      if (outlineShadow && (backTarget ? root===backTarget : true)) el.style.textShadow=outlineShadow(color);
    }
  }
}
export function aplicarCajaTexto(opts) {
  const {stage, target, backTarget, state, fontPx, defaultUnderline}=opts;
  if (!stage || !target) return;
  instalarEstilos();
  target.classList.add('va-editor-content');
  if (defaultUnderline != null) target.style.textDecoration = defaultUnderline ? 'underline' : 'none';
  if (state.separateUnderline) {
    for (const node of [target, backTarget].filter(Boolean)) {
      for (let el=node; el && el!==stage; el=el.parentElement) el.style.textDecoration='none';
    }
  }
  if (backTarget) {
    backTarget.classList.add('va-editor-content', 'va-editor-back');
    if (fontPx) backTarget.style.fontSize = `${fontPx}px`;
  }
  if (state.html != null && target.__vaRichHTML !== state.html) {
    target.innerHTML = copiarHTMLSeguro(state.html);
    target.__vaRichHTML = state.html;
  }
  if (fontPx) target.style.fontSize = `${fontPx}px`;
  if (backTarget && state.html != null) {
    backTarget.innerHTML = target.innerHTML;
    for (const el of backTarget.querySelectorAll('*')) { el.style.removeProperty('color'); }
  }
  aplicarContornos(opts);
  if (!state.geometry) return;
  const sr = stage.getBoundingClientRect();
  const sw = stage.offsetWidth || sr.width;
  const sh = stage.offsetHeight || sr.height;
  if (!sw || !sh || !sr.width) return;
  for (const node of [target, backTarget].filter(Boolean)) {
    let ancestor = node.parentElement;
    while (ancestor && ancestor !== stage) { ancestor.style.overflow = 'visible'; ancestor = ancestor.parentElement; }
    Object.assign(node.style, {position:'absolute', width:`${state.width * sw}px`, maxWidth:'none', margin:'0', padding:'0', right:'auto', bottom:'auto'});
    const pr = (node.offsetParent || stage).getBoundingClientRect();
    const ratio = sw / sr.width;
    node.style.left = `${state.x * sw - (pr.left - sr.left) * ratio}px`;
    node.style.top = `${state.y * sh - (pr.top - sr.top) * ratio}px`;
    node.style.transformOrigin = 'center';
    node.style.transform = `translate(-50%, -50%) scale(${state.zoom})`;
  }
}
function inicializarGeometria(c) {
  const s = c.opts.state;
  const sr = c.opts.stage.getBoundingClientRect(), tr = c.opts.target.getBoundingClientRect();
  if (!sr.width || !sr.height) return;
  if (!s.geometry) {
    s.x = (tr.left + tr.width / 2 - sr.left) / sr.width;
    s.y = (tr.top + tr.height / 2 - sr.top) / sr.height;
    s.width = tr.width / sr.width; s.zoom = 1;
  }
}
function recordarHTML(c) {
  c.opts.state.html = copiarHTMLSeguro(c.opts.target.innerHTML);
  // Conservar los nodos y la selección mientras se escribe o se aplica formato.
  c.opts.target.__vaRichHTML = c.opts.state.html;
  c.opts.state.changed = true;
  if (c.opts.backTarget) {
    c.opts.backTarget.innerHTML = c.opts.state.html;
    for (const el of c.opts.backTarget.querySelectorAll('*')) el.style.removeProperty('color');
  }
  inicializarGeometria(c);
  c.opts.state.geometry = true;
  aplicarCajaTexto(c.opts); limitarCaja(c);
  c.opts.onChange?.(); posicionarControles(c);
}
function posicionarControles(c) {
  const sr = c.opts.stage.getBoundingClientRect(), tr = c.opts.target.getBoundingClientRect();
  if (!sr.width) return;
  const factor = c.opts.stage.offsetWidth / sr.width;
  Object.assign(c.outline.style, {left:`${(tr.left-sr.left)*factor}px`,top:`${(tr.top-sr.top)*factor}px`,width:`${tr.width*factor}px`,height:`${tr.height*factor}px`});
  c.outline.hidden = activo !== c;
  c.guideX.hidden = c.guideY.hidden = activo !== c || c.editing;
  c.guideX.classList.toggle('centrada', Math.abs((tr.left + tr.width/2 - sr.left)/sr.width - .5) < .008);
  c.guideY.classList.toggle('centrada', Math.abs((tr.top + tr.height/2 - sr.top)/sr.height - .5) < .008);
}
function activar(c) {
  if (activo && activo !== c) { activo.outline.hidden = true; activo.guideX.hidden = true; activo.guideY.hidden = true; }
  activo = c; inicializarGeometria(c); posicionarControles(c);
}
function editar(c, on) {
  c.editing = on;
  c.opts.target.contentEditable = String(on);
  c.opts.target.style.touchAction = on ? 'auto' : 'none';
  c.opts.target.style.cursor = on ? 'text' : 'move';
  if (!on) { c.range = null; c.protectedRange=false; c.opts.onSelectionChange?.(null); }
  posicionarControles(c);
}
function guardarRango(c) {
  if (c.protectedRange) return;
  const sel = window.getSelection();
  if (sel?.rangeCount && !sel.isCollapsed) {
    const range = sel.getRangeAt(0);
    if (c.editing && c.opts.target.contains(range.commonAncestorContainer)) {
      c.range = range.cloneRange(); actualizarSeleccion(c);
    }
  } else if (sel?.rangeCount && c.opts.target.contains(sel.anchorNode)) {
    c.range = null; c.opts.onSelectionChange?.(null);
  }
}
function actualizarSeleccion(c) {
  if (!c.range) return;
  const node = c.range.startContainer;
  const el = node.nodeType === 3 ? node.parentElement : node;
  const css = getComputedStyle(el), root = getComputedStyle(c.opts.target);
  const hex = color => {
    const rgb=String(color || '').match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return rgb ? '#' + rgb.slice(1).map(n=>Number(n).toString(16).padStart(2,'0')).join('') : color;
  };
  c.opts.onSelectionChange?.({
    size: parseFloat(css.fontSize) / parseFloat(root.fontSize) * c.opts.baseFontSize,
    bold: Number(css.fontWeight) >= 600, italic: css.fontStyle === 'italic',
    underline: tieneSubrayado(el, c.opts.stage),
    upper: css.textTransform === 'uppercase', color: hex(css.color), font: css.fontFamily,
    outlineColor: hex(contornoPalabra(el,c.opts.target,c.opts.baseOutline))
  });
}
function formatear(c, property, value) {
  if (property === 'textDecoration') normalizarSubrayado(c);
  const range = c.range.cloneRange();
  const span = document.createElement('span');
  if (property === 'outlineColor') {
    span.className='va-word-outline';span.style.setProperty('--va-word-outline',value);
  } else span.style[property] = value;
  span.appendChild(range.extractContents()); range.insertNode(span);
  if (property === 'fontSize' && /em$/.test(value)) {
    const rootPx = parseFloat(getComputedStyle(c.opts.target).fontSize);
    const parentPx = parseFloat(getComputedStyle(span.parentElement).fontSize) || rootPx;
    span.style.fontSize = `${parseFloat(value) * rootPx / parentPx}em`;
  }
  range.selectNodeContents(span);
  const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range); c.range = range.cloneRange();
  // Un estilo seleccionado vence al formato heredado de palabras ya editadas.
  for (const el of span.querySelectorAll('*')) {
    if (property === 'outlineColor') {
      el.classList.remove('va-word-outline');
      for(const p of ['--va-word-outline','-webkit-text-stroke-color','text-shadow'])el.style.removeProperty(p);
    } else el.style.removeProperty(property.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()));
  }
  recordarHTML(c);
  actualizarSeleccion(c);
}
export function aplicarFormatoSeleccion(stage, property, value) {
  const c = stage?.__vaEditor;
  if (!c?.editing || !c.range || c.range.collapsed || !c.opts.target.contains(c.range.commonAncestorContainer)) return false;
  if (property === 'fontSize') value = `${Number(value) / c.opts.baseFontSize}em`;
  formatear(c, property, value); return true;
}
export function restaurarControlesTexto(stage) {
  const c = stage?.__vaEditor;
  if (c?.range) { c.range=null;c.protectedRange=false; c.opts.onSelectionChange?.(null); }
}
export function desactivarEditorTexto(stage) {
  const c=stage?.__vaEditor;if(!c)return;
  cancelarPulsacion(c);c.editing=false;c.range=null;c.disabled=true;c.points.clear();c.gesture=null;
  if(activo===c)activo=null;
  c.outline.hidden=c.guideX.hidden=c.guideY.hidden=true;
  c.opts.target.contentEditable='false';
  c.resize.disconnect();
}
export function aplicarSubrayadoTexto(stage, on) {
  const c=stage?.__vaEditor;
  if(!c || c.disabled)return;
  c.range=document.createRange();c.range.selectNodeContents(c.opts.target);
  formatear(c,'textDecoration',on?'underline':'none');
  c.range=null;c.protectedRange=false;c.opts.onSelectionChange?.(null);
  window.getSelection()?.removeAllRanges();
}
function normalizarSubrayado(c) {
  const target=c.opts.target, before=c.range.cloneRange();
  before.selectNodeContents(target);before.setEnd(c.range.startContainer,c.range.startOffset);
  const start=before.toString().length, end=start+c.range.toString().length;
  const walker=document.createTreeWalker(target,NodeFilter.SHOW_TEXT), nodes=[];
  while(walker.nextNode())nodes.push({node:walker.currentNode,under:tieneSubrayado(walker.currentNode.parentElement,c.opts.stage)});
  for(const el of [target,...target.querySelectorAll('*')])el.style.textDecoration='none';
  for(const {node,under} of nodes){
    const span=document.createElement('span');span.style.textDecoration=under?'underline':'none';
    node.parentNode.insertBefore(span,node);span.appendChild(node);
  }
  const range=document.createRange();let offset=0,first=false;
  for(const {node} of nodes){
    const length=node.textContent.length;
    if(!first && start<=offset+length){range.setStart(node,Math.max(0,start-offset));first=true;}
    if(first && end<=offset+length){range.setEnd(node,Math.max(0,end-offset));break;}
    offset+=length;
  }
  c.range=range;c.opts.state.separateUnderline=true;
  aplicarCajaTexto(c.opts);
}
function rangoPalabraEnPunto(target, x, y) {
  // Range mide en coordenadas de pantalla, incluso con preview escalada o movida.
  const walker=document.createTreeWalker(target,NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), partes=[];
  let texto='', bloque=null;
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(node.nodeType!==3){if(node.tagName==='BR')texto+='\n';continue;}
    const actual=node.parentElement.closest('div,p');
    if(partes.length && actual!==bloque)texto+='\n';
    partes.push({node,start:texto.length,end:texto.length+node.length});
    texto+=node.textContent;bloque=actual;
  }
  let elegido=null, distancia=Infinity;
  for(const match of texto.matchAll(/[\p{L}\p{N}\p{M}]+(?:['’_-][\p{L}\p{N}\p{M}]+)*/gu)){
    const inicio=match.index, fin=inicio+match[0].length;
    const a=partes.find(p=>inicio>=p.start && inicio<p.end),b=partes.find(p=>fin>p.start && fin<=p.end);
    if(!a || !b)continue;
    const range=document.createRange();range.setStart(a.node,inicio-a.start);range.setEnd(b.node,fin-b.start);
    for(const r of range.getClientRects()){
      if(!r.width || !r.height || y<r.top-3 || y>r.bottom+3)continue;
      const d=Math.max(r.left-x,0,x-r.right);
      if(d<=6 && d<distancia){elegido=range;distancia=d;}
    }
    if(distancia===0)break;
  }
  return elegido;
}
export function seleccionarPalabraEnPunto(target, x, y) {
  const range=rangoPalabraEnPunto(target,x,y);
  if(!range)return false;
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);return true;
}
function seleccionarParaEditar(c,x,y) {
  const range=rangoPalabraEnPunto(c.opts.target,x,y);
  if(!range)return false;
  cancelarPulsacion(c);c.points.clear();c.gesture=null;c.protectedRange=false;
  editar(c,true);c.opts.target.focus({preventScroll:true});
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
  c.range=range.cloneRange();actualizarSeleccion(c);c.ignoreClick=true;
  return true;
}
function posicionarCursor(c,x,y) {
  const word=rangoPalabraEnPunto(c.opts.target,x,y);if(!word)return;
  const walker=document.createTreeWalker(c.opts.target,NodeFilter.SHOW_TEXT);
  let best=null,distance=Infinity;
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(!word.intersectsNode(node))continue;
    const start=word.startContainer===node?word.startOffset:0,end=word.endContainer===node?word.endOffset:node.length;
    for(let i=start;i<end;i++){
      const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);
      for(const r of range.getClientRects()){
        if(!r.width || y<r.top-3 || y>r.bottom+3)continue;
        const d=Math.abs(x-(r.left+r.right)/2);
        if(d<distance){distance=d;best={node,offset:i+(x>(r.left+r.right)/2?1:0)};}
      }
    }
  }
  if(!best)return;
  const range=document.createRange();range.setStart(best.node,best.offset);range.collapse(true);
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);guardarRango(c);
}
function tieneSubrayado(el, stage) {
  for (let node=el; node && stage.contains(node); node=node.parentElement) {
    const css=getComputedStyle(node);
    if (css.textDecorationLine?.includes('underline') || css.textDecoration?.includes('underline')) return true;
  }
  return false;
}
export function alternarFormatoSeleccion(stage, property, on, off) {
  const c = stage?.__vaEditor;
  if (!c?.editing || !c.range || c.range.collapsed || !c.opts.target.contains(c.range.commonAncestorContainer)) return false;
  const node = c.range.startContainer, el = node.nodeType === 3 ? node.parentElement : node;
  const current = getComputedStyle(el)[property] || '';
  const enabled = property === 'fontWeight' ? Number(current) >= 600 : property === 'textDecoration' ? tieneSubrayado(el,c.opts.stage) : current.includes(on);
  return aplicarFormatoSeleccion(stage, property, enabled ? off : on);
}
function crearControles(c) {
  for(const [key,cls] of [['outline','va-editor-outline'],['guideX','va-editor-guide vertical'],['guideY','va-editor-guide horizontal']]){
    const div=document.createElement('div');div.className=`${cls} va-editor-overlay`;div.dataset.html2canvasIgnore='true';div.hidden=true;c[key]=div;c.opts.stage.appendChild(div);
  }
  for(const [name,x,y] of [['nw',0,0],['ne',100,0],['sw',0,100],['se',100,100],['w',0,50],['e',100,50]]){
    const h=document.createElement('button');h.type='button';h.className='va-editor-handle';h.setAttribute('aria-label',name==='w'||name==='e'?'Cambiar ancho de texto':'Escalar texto');
    h.style.left=`${x}%`;h.style.top=`${y}%`;h.style.transform='translate(-50%,-50%)';
    h.addEventListener('pointerdown',e=>iniciarGesto(c,e,name));c.outline.appendChild(h);
  }
  c.resize=new ResizeObserver(()=>{
    aplicarCajaTexto(c.opts);posicionarControles(c);
  });c.resize.observe(c.opts.stage);
}
function iniciarGesto(c,e,handle='move') {
  if (e.button && e.pointerType==='mouse') return;
  cancelarPulsacion(c);
  if(c.editing)editar(c,false);
  e.preventDefault();e.stopPropagation();activar(c);
  e.currentTarget.setPointerCapture?.(e.pointerId);
  c.points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  c.gesture={handle,point:{x:e.clientX,y:e.clientY},start:{...c.opts.state}};
  if(c.points.size===2){
    const [a,b]=[...c.points.values()];c.gesture.distance=Math.hypot(b.x-a.x,b.y-a.y);
    c.gesture.mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};c.gesture.handle='pinch';
  }
}
function cancelarPulsacion(c) {
  clearTimeout(c.holdTimer);c.holdTimer=null;c.press=null;
}
function pulsarTexto(c,e) {
  if(c.disabled || e.button>0)return;
  c.protectedRange=false;c.ignoreClick=false;activar(c);
  if(c.press && c.press.id!==e.pointerId){
    const p=c.press;
    iniciarGesto(c,{pointerId:p.id,clientX:p.x,clientY:p.y,currentTarget:p.element,preventDefault(){},stopPropagation(){}});
    iniciarGesto(c,e);return;
  }
  if(c.points.size){iniciarGesto(c,e);return;}
  cancelarPulsacion(c);
  const press={id:e.pointerId,x:e.clientX,y:e.clientY,element:e.currentTarget,wordMode:c.editing};
  c.press=press;
  // No se arrastra el cuadro hasta que el dedo o mouse se mueva realmente.
  if(!c.editing){e.preventDefault();e.currentTarget.setPointerCapture?.(e.pointerId);}
  c.holdTimer=setTimeout(()=>{
    if(c.press!==press)return;
    try{press.element.releasePointerCapture?.(press.id);}catch{}
    seleccionarParaEditar(c,press.x,press.y);
  },450);
}
function moverPulsacion(c,e) {
  const p=c.press;
  if(p && p.id===e.pointerId && Math.hypot(e.clientX-p.x,e.clientY-p.y)>5){
    if(p.wordMode){cancelarPulsacion(c);return;}
    iniciarGesto(c,{pointerId:p.id,clientX:p.x,clientY:p.y,currentTarget:p.element,preventDefault(){},stopPropagation(){}});
  }
  moverGesto(c,e);
}
function soltarPulsacion(c,e) {
  if(c.press?.id===e.pointerId)cancelarPulsacion(c);
  terminarGesto(c,e);
}
function ocultarMarco(c, conservarSeleccion=false) {
  cancelarPulsacion(c);
  c.outline.hidden=c.guideX.hidden=c.guideY.hidden=true;
  if(activo===c)activo=null;
  if(!conservarSeleccion){
    const sel=window.getSelection();
    if(sel?.anchorNode && c.opts.target.contains(sel.anchorNode))sel.removeAllRanges();
    editar(c,false);
  }
}
function esControlFormato(c,el) {
  if(el.closest?.('.pcr-app,.va-editor-handle,[data-va-editor-color]'))return true;
  return !!(c.opts.controlsRoot?.contains(el) && el.closest?.(c.opts.formatControls || '.style-row,.pickr-host'));
}
function limitarCaja(c) {
  const s=c.opts.state, sr=c.opts.stage.getBoundingClientRect();
  const bounds=c.opts.bounds || {left:0,right:1,top:0,bottom:1};
  let tr=c.opts.target.getBoundingClientRect();
  const fit=Math.min(1,(sr.width*(bounds.right-bounds.left)-4)/tr.width,(sr.height*(bounds.bottom-bounds.top)-4)/tr.height);
  if(fit<1 && fit>0){s.zoom*=fit;aplicarCajaTexto(c.opts);tr=c.opts.target.getBoundingClientRect();}
  s.x=clamp(s.x,bounds.left+tr.width/(2*sr.width),bounds.right-tr.width/(2*sr.width));
  s.y=clamp(s.y,bounds.top+tr.height/(2*sr.height),bounds.bottom-tr.height/(2*sr.height));
  if(Math.abs(s.x-.5)<.008)s.x=.5;if(Math.abs(s.y-.5)<.008)s.y=.5;
  aplicarCajaTexto(c.opts);
}
function moverGesto(c,e) {
  if(!c.points.has(e.pointerId)||!c.gesture)return;
  e.preventDefault();c.points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const g=c.gesture,s=c.opts.state,sr=c.opts.stage.getBoundingClientRect();
  s.geometry=true;s.changed=true;
  if(c.points.size===2 && g.distance){
    const[a,b]=[...c.points.values()];s.zoom=clamp(g.start.zoom*Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1,g.distance),.1,8);
    s.x=g.start.x+((a.x+b.x)/2-g.mid.x)/sr.width;s.y=g.start.y+((a.y+b.y)/2-g.mid.y)/sr.height;
  }else if(g.handle==='move'){
    s.x=g.start.x+(e.clientX-g.point.x)/sr.width;s.y=g.start.y+(e.clientY-g.point.y)/sr.height;
  }else if(g.handle==='w'||g.handle==='e'){
    const sign=g.handle==='e'?1:-1;
    s.width=clamp(g.start.width+sign*2*(e.clientX-g.point.x)/(sr.width*g.start.zoom),.08,1/g.start.zoom);
  }else if(g.handle!=='pinch'){
    const center={x:sr.left+g.start.x*sr.width,y:sr.top+g.start.y*sr.height};
    const before=Math.hypot(g.point.x-center.x,g.point.y-center.y);
    s.zoom=clamp(g.start.zoom*Math.hypot(e.clientX-center.x,e.clientY-center.y)/Math.max(1,before),.1,8);
  }
  aplicarCajaTexto(c.opts);limitarCaja(c);posicionarControles(c,true);c.opts.onChange?.();
}
function terminarGesto(c,e){
  if(!c.points.has(e.pointerId))return;c.points.delete(e.pointerId);
  if(c.points.size){const[id,p]=[...c.points][0];c.gesture={handle:'move',point:{...p},start:{...c.opts.state}};}
  else{c.gesture=null;posicionarControles(c,false);c.opts.onChange?.();}
}
export function montarEditorTexto(opts) {
  if(!opts.stage||!opts.target)return;
  instalarEstilos();
  let c=opts.stage.__vaEditor;
  if(!c){
    c={opts,points:new Map(),range:null,editing:false};opts.stage.__vaEditor=c;crearControles(c);
    document.addEventListener('selectionchange',()=>{if(c.editing && !c.disabled)guardarRango(c);});
    document.addEventListener('pointerdown',e=>{
      if(c.disabled || c.opts.target.contains(e.target) || c.outline.contains(e.target))return;
      if(esControlFormato(c,e.target)){
        guardarRango(c);c.protectedRange=!!c.range;ocultarMarco(c,true);return;
      }
      if(activo===c || c.editing)ocultarMarco(c);
    });
    opts.stage.addEventListener('pointermove',e=>moverPulsacion(c,e));
    opts.stage.addEventListener('pointerup',e=>soltarPulsacion(c,e));
    opts.stage.addEventListener('pointercancel',e=>soltarPulsacion(c,e));
    document.addEventListener('pointerup',e=>{if(c.press?.id===e.pointerId)cancelarPulsacion(c);});
    document.addEventListener('pointercancel',e=>{if(c.press?.id===e.pointerId)cancelarPulsacion(c);});
  }
  c.disabled=false;c.resize.observe(opts.stage);
  if (c.opts.target !== opts.target) {cancelarPulsacion(c);c.range=null;c.editing=false;c.protectedRange=false;}
  c.opts=opts;aplicarCajaTexto(opts);
  if(!opts.target.__vaEditorReady){
    opts.target.__vaEditorReady=true;
    opts.target.setAttribute('aria-label','Cuadro de texto de la imagen');opts.target.spellcheck=false;
    opts.target.addEventListener('pointerdown',e=>pulsarTexto(c,e));
    opts.target.addEventListener('click',e=>{
      if(c.disabled)return;
      activar(c);e.stopPropagation();
      if(c.ignoreClick){c.ignoreClick=false;e.preventDefault();return;}
      if(c.editing && window.getSelection()?.isCollapsed)posicionarCursor(c,e.clientX,e.clientY);
    });
    opts.target.addEventListener('dblclick',e=>{if(!c.disabled){e.preventDefault();seleccionarParaEditar(c,e.clientX,e.clientY);}});
    opts.target.addEventListener('contextmenu',e=>{if(!c.disabled)e.preventDefault();});
    opts.target.addEventListener('input',()=>{inicializarGeometria(c);recordarHTML(c);});
    opts.target.addEventListener('paste',e=>{
      if(!c.editing)return;e.preventDefault();
      const value=e.clipboardData?.getData('text/plain')||'';
      const sel=window.getSelection();if(!sel?.rangeCount)return;
      const range=sel.getRangeAt(0);range.deleteContents();
      const fragment=document.createDocumentFragment();
      value.replace(/\r/g,'').split('\n').forEach((line,i)=>{if(i)fragment.appendChild(document.createElement('br'));fragment.appendChild(document.createTextNode(line));});
      const last=fragment.lastChild;range.insertNode(fragment);if(last){range.setStartAfter(last);range.collapse(true);sel.removeAllRanges();sel.addRange(range);}recordarHTML(c);
    });
  }
  editar(c,c.editing);posicionarControles(c);
}

// Compatibilidad con archivos anteriores. El render nunca escala el párrafo entero.
export function encajarCajaTexto(opts) { aplicarCajaTexto(opts); }

// Recuperar las cajas que la corrección anterior había reducido automáticamente.
export function recuperarCajaTexto(state) {
  if (!state?.geometry || state.changed) return;
  for (const key of ['geometry','x','y','width','zoom']) delete state[key];
}

// Congelar la preview visible conserva sus medidas, estilos y saltos al exportar.
export function crearInstantaneaPreview(source) {
  const rect=source?.getBoundingClientRect();
  if(!rect?.width || !rect.height)return null;
  const sourceStyle=getComputedStyle(source);
  const width=parseFloat(sourceStyle.width)||rect.width,height=parseFloat(sourceStyle.height)||rect.height;
  const stage=source.cloneNode(true),nodes=new Map();
  function copiar(original,clone){
    nodes.set(original,clone);
    if(original.nodeType!==1)return;
    const css=getComputedStyle(original);
    for(let i=0;i<css.length;i++){
      const property=css[i];
      if(property==='visibility' && css.getPropertyValue(property)==='visible'){clone.style.removeProperty(property);continue;}
      clone.style.setProperty(property,css.getPropertyValue(property),'important');
    }
    if (original instanceof HTMLCanvasElement) {
      clone.width=original.width; clone.height=original.height;
      if (original.width && original.height) clone.getContext('2d').drawImage(original,0,0);
    }
    clone.removeAttribute('id');clone.removeAttribute('contenteditable');
    for(let i=0;i<original.childNodes.length;i++)copiar(original.childNodes[i],clone.childNodes[i]);
  }
  copiar(source,stage);
  for(const el of stage.querySelectorAll('[data-html2canvas-ignore],.va-editor-overlay'))el.remove();
  for(const [property,value]of Object.entries({position:'relative',left:'0',top:'0',right:'auto',bottom:'auto',margin:'0',transform:'none',width:`${width}px`,height:`${height}px`,visibility:'visible'}))stage.style.setProperty(property,value,'important');
  const holder=document.createElement('div');
  Object.assign(holder.style,{position:'fixed',left:'-20000px',top:'0',width:`${width}px`,height:`${height}px`,pointerEvents:'none',zIndex:'-1'});
  holder.appendChild(stage);document.body.appendChild(holder);
  return {stage,width,height,get:original=>nodes.get(original),remove:()=>holder.remove()};
}

export async function esperarFuentesPreview(root) {
  if(!root || !document.fonts?.load)return;
  const fuentes=new Map(),walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const text=walker.currentNode.textContent.trim();if(!text)continue;
    const cs=getComputedStyle(walker.currentNode.parentElement);
    const font=`${cs.fontStyle || 'normal'} ${cs.fontWeight || '400'} 16px ${cs.fontFamily}`;
    fuentes.set(font,(fuentes.get(font)||'')+text);
  }
  await Promise.allSettled([...fuentes].map(([font,text])=>document.fonts.check?.(font,text)?Promise.resolve():document.fonts.load(font,text)));
}

function metricaDOM(css,letter,cache) {
  const key=[css.fontFamily,css.fontSize,css.fontWeight,css.fontStyle,letter].join('|');
  if(cache.has(key))return cache.get(key);
  const probe=document.createElement('span'),marker=document.createElement('span');
  Object.assign(probe.style,{position:'fixed',left:'-24000px',top:'0',padding:'0',margin:'0',border:'0',whiteSpace:'pre',lineHeight:'normal'});
  for(const property of ['fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontVariant','fontVariationSettings','textTransform'])probe.style[property]=css[property];
  probe.appendChild(document.createTextNode(letter));
  Object.assign(marker.style,{display:'inline-block',width:'0',height:'0',padding:'0',margin:'0',border:'0',verticalAlign:'baseline'});
  probe.appendChild(marker);document.body.appendChild(probe);
  const range=document.createRange();range.selectNodeContents(probe.firstChild);
  const r=range.getBoundingClientRect(),baseline=marker.getBoundingClientRect().top-r.top;
  const result=r.height>0 && baseline>0 && baseline<=r.height ? {height:r.height,baseline} : null;
  probe.remove();cache.set(key,result);return result;
}
function decoracionTexto(el,stage){
  for(let node=el;node && stage.contains(node);node=node.parentElement){
    const css=getComputedStyle(node);
    if(css.textDecorationLine?.includes('underline') || css.textDecoration?.includes('underline'))return css;
  }
  return null;
}
function longitudTexto(value,px,fallback){
  if(!value || value==='auto' || value==='from-font')return fallback;
  const n=parseFloat(value);if(!Number.isFinite(n))return fallback;
  return /em$/.test(value)?n*px:n;
}
function escalaElemento(el,stage){
  let scale=1;
  for(let node=el;node && node!==stage;node=node.parentElement){
    const transform=getComputedStyle(node).transform || '';
    const matrix=transform.match(/^matrix\(([^)]+)\)/);
    if(matrix){const values=matrix[1].split(',').map(Number);scale*=Math.hypot(values[0],values[1]);}
    else {const simple=transform.match(/scale\(([\d.]+)\)/);if(simple)scale*=Number(simple[1]);}
  }
  return scale;
}
function sombrasTexto(value,zoom,transform){
  return String(value||'').split(/,(?![^(]*\))/).map(part=>{
    const color=part.match(/rgba?\([^)]*\)|#[\da-f]{3,8}\b/i)?.[0];
    // En las sombras originales, los desplazamientos 0 no llevan unidad.
    const lengths=part.replace(color||'','').match(/-?(?:\d*\.\d+|\d+)(?:px)?/g)?.map(parseFloat) || [];
    if(lengths.length<2)return null;
    const x=lengths[0]*zoom,y=lengths[1]*zoom;
    return {x:x*transform.a+y*transform.c,y:x*transform.b+y*transform.d,
      blur:(lengths[2]||0)*zoom*Math.max(Math.hypot(transform.a,transform.b),Math.hypot(transform.c,transform.d)),color};
  }).filter(Boolean).reverse();
}

// Web y APK usan la geometría y la línea de base de la misma preview.
export function dibujarCajaTexto(ctx, opts) {
  const {stage, target, state, fontPx, color, outline, stroke=1, highlight='', spread=0}=opts;
  if(!target)return;
  if(opts.aplicar!==false)aplicarCajaTexto(opts);
  const sr=stage.getBoundingClientRect();
  const metricas=new Map();
  const primerosPlanos=[];
  ctx.save();
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetX=ctx.shadowOffsetY=0;
  const outputScale=opts.escalaSalida || 1;
  const transform=ctx.getTransform?.() || {a:outputScale,b:0,c:0,d:outputScale};
  try {
  if(highlight || opts.resaltadoDOM){
    const rangos=[];
    const root=opts.highlightRoot || target;
    for(const span of root.querySelectorAll('.va-rich-highlight,.dev-f1-resaltado-lineas,.preview-biblia-linea,.preview-biblia-cita')){
      const css=getComputedStyle(span),fill=highlight || css.backgroundColor;
      if(!fill || fill==='transparent' || fill==='rgba(0, 0, 0, 0)')continue;
      const shadowOffsets=[...String(css.boxShadow).matchAll(/(-?[\d.]+)px/g)].map(m=>Math.abs(Number(m[1])));
      const expansion=(opts.resaltadoDOM?Math.max(0,...shadowOffsets):spread)*escalaElemento(span,stage);
      // Los fragmentos del span son los que pinta CSS. El Range incluye también
      // cajas de palabras anidadas y dibujaba el resaltado varias veces.
      let rects=[...span.getClientRects()];
      if(!rects.length){const range=document.createRange();range.selectNodeContents(span);rects=[...range.getClientRects()];}
      for(const r of rects) if(r.width && r.height)rangos.push({left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,fill,expansion});
    }
    for(const [i,r] of rangos.entries()){
      if(rangos.some((other,j)=>j!==i && other.left<=r.left && other.right>=r.right && other.top<=r.top && other.bottom>=r.bottom && (j<i || other.width>r.width || other.height>r.height)))continue;
      ctx.fillStyle=r.fill;
      ctx.beginPath();
      const args=[r.left-sr.left-r.expansion,r.top-sr.top,r.width+2*r.expansion,r.height];
      if(ctx.roundRect)ctx.roundRect(...args,r.height/2);else ctx.rect(...args);
      ctx.fill();
    }
  }
  const walker=document.createTreeWalker(target,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
    const cs=getComputedStyle(node.parentElement),basePx=parseFloat(cs.fontSize);
    if(!basePx || !node.textContent.trim())continue;
    const range=document.createRange(),runs=[];
    const preserve=/pre|break-spaces/.test(cs.whiteSpace);
    let run=null,first=null;
    for(let i=0;i<node.length;){
      const letter=String.fromCodePoint(node.textContent.codePointAt(i));
      range.setStart(node,i);i+=letter.length;range.setEnd(node,i);const r=range.getBoundingClientRect();
      if(!r.width || !r.height)continue;
      if(!first && !/\s/u.test(letter))first={letter,r};
      if(!run || Math.abs(r.top-run.top)>basePx*.2){run={text:'',left:r.left,top:r.top,right:r.right,bottom:r.bottom,height:r.height};runs.push(run);}
      run.text+=!preserve && /[\r\n\t\f ]/.test(letter)?' ':letter;
      run.right=Math.max(run.right,r.right);run.bottom=Math.max(run.bottom,r.bottom);run.height=run.bottom-run.top;
    }
    if(!first)continue;
    const metrica=opts.aplicar===false?metricaDOM(cs,first.letter,metricas):null;
    const zoom=metrica?first.r.height/metrica.height:(state?.geometry?state.zoom:1);
    const px=basePx*zoom;
    ctx.font=`${cs.fontStyle} ${cs.fontWeight} ${px}px ${cs.fontFamily}`;
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.lineJoin='round';
    const valoresCanvas={fontKerning:['auto','normal','none'],fontStretch:['ultra-condensed','extra-condensed','condensed','semi-condensed','normal','semi-expanded','expanded','extra-expanded','ultra-expanded'],fontVariantCaps:['normal','small-caps','all-small-caps','petite-caps','all-petite-caps','unicase','titling-caps'],textRendering:['auto','optimizeSpeed','optimizeLegibility','geometricPrecision'],direction:['ltr','rtl','inherit']};
    for(const[property,validos]of Object.entries(valoresCanvas))if(property in ctx && validos.includes(cs[property]))ctx[property]=cs[property];
    for(const property of ['letterSpacing','wordSpacing'])if(property in ctx)ctx[property]=`${longitudTexto(cs[property],basePx,0)*zoom}px`;
    let alpha=1;for(let el=node.parentElement;el && stage.contains(el);el=el.parentElement)alpha*=Number(getComputedStyle(el).opacity || 1);
    ctx.globalAlpha=alpha;
    const respaldo=opts.backTarget?getComputedStyle(opts.backTarget):null;
    const borde=contornoPalabra(node.parentElement,target,outline || cs.webkitTextStrokeColor || cs.color);
    const width=opts.aplicar===false?parseFloat((respaldo || cs).webkitTextStrokeWidth)||0:stroke;
    ctx.fillStyle=cs.color||color;ctx.strokeStyle=borde;ctx.lineWidth=width*zoom;
    const shadowText=opts.outlineShadow?opts.outlineShadow(borde):(respaldo?.textShadow || cs.textShadow);
    const shadows=sombrasTexto(shadowText,zoom,transform);
    const estiloFrente=opts.sombrasSeparadas?Object.fromEntries(['font','fontKerning','fontStretch','fontVariantCaps','textRendering','direction','letterSpacing','wordSpacing','fillStyle','strokeStyle','lineWidth','globalAlpha','lineJoin','textAlign','textBaseline'].filter(key=>key in ctx).map(key=>[key,ctx[key]])):null;
    const metrics=ctx.measureText('Mg');
    const ascent=metrics.fontBoundingBoxAscent||px*.9,descent=metrics.fontBoundingBoxDescent||px*.2;
    const decoration=decoracionTexto(node.parentElement,stage);
    for(const r of runs){
      let text=r.text;if(cs.textTransform==='uppercase')text=text.toLocaleUpperCase('es');
      if(!text.trim())continue;
      const x=r.left-sr.left,y=r.top-sr.top+(metrica?metrica.baseline*zoom:(r.height-ascent-descent)/2+ascent);
      // En Devocionales, proyectar las sombras desde fuera del canvas evita
      // repintar las letras y saturar sus bordes en cada pasada del contorno.
      const shadowShift=opts.sombrasSeparadas && shadows.length ? sr.width+Math.max(0,r.right-sr.left) : 0;
      for(const shadow of shadows){
        ctx.shadowColor=shadow.color || borde;ctx.shadowOffsetX=shadow.x+shadowShift*transform.a;ctx.shadowOffsetY=shadow.y+shadowShift*transform.b;ctx.shadowBlur=shadow.blur;
        if(width)ctx.strokeText(text,x-shadowShift,y);
        if(!respaldo || !width)ctx.fillText(text,x-shadowShift,y);
      }
      ctx.shadowColor='transparent';ctx.shadowOffsetX=ctx.shadowOffsetY=0;ctx.shadowBlur=0;
      if(!opts.sombrasSeparadas){if(width)ctx.strokeText(text,x,y);ctx.fillText(text,x,y);}
      if(decoration){
        ctx.beginPath();ctx.strokeStyle=decoration.textDecorationColor || ctx.fillStyle;
        const decorPx=parseFloat(decoration.fontSize)||basePx;
        ctx.lineWidth=Math.max(.1,longitudTexto(decoration.textDecorationThickness,decorPx,decorPx/18)*zoom);
        const offset=longitudTexto(decoration.textUnderlineOffset,decorPx,decorPx*.1)*zoom;
        ctx.moveTo(x-shadowShift,y+offset);ctx.lineTo(r.right-sr.left-shadowShift,y+offset);
        for(const shadow of shadows){ctx.shadowColor=shadow.color || borde;ctx.shadowOffsetX=shadow.x+shadowShift*transform.a;ctx.shadowOffsetY=shadow.y+shadowShift*transform.b;ctx.shadowBlur=shadow.blur;ctx.stroke();}
        ctx.shadowColor='transparent';ctx.shadowOffsetX=ctx.shadowOffsetY=0;ctx.shadowBlur=0;
        if(!opts.sombrasSeparadas)ctx.stroke();
        ctx.strokeStyle=borde;ctx.lineWidth=width*zoom;
      }
      if(opts.sombrasSeparadas)primerosPlanos.push(()=>{
        Object.assign(ctx,estiloFrente);
        ctx.shadowColor='transparent';ctx.shadowOffsetX=ctx.shadowOffsetY=0;ctx.shadowBlur=0;
        if(width)ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
        if(decoration){
          const decorPx=parseFloat(decoration.fontSize)||basePx;
          ctx.strokeStyle=decoration.textDecorationColor || ctx.fillStyle;
          ctx.lineWidth=Math.max(.1,longitudTexto(decoration.textDecorationThickness,decorPx,decorPx/18)*zoom);
          const offset=longitudTexto(decoration.textUnderlineOffset,decorPx,decorPx*.1)*zoom;
          ctx.beginPath();ctx.moveTo(x,y+offset);ctx.lineTo(r.right-sr.left,y+offset);ctx.stroke();
        }
      });
    }
  }
  // Las sombras de líneas posteriores tampoco pueden tapar letras anteriores.
  for(const pintar of primerosPlanos)pintar();
  } finally { ctx.restore(); }
}
