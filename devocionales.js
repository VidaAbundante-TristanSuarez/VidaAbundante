import {get as obtenerPublicacionesRed} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import { efectosPaleta, cuartoColorPaleta, colorPaleta, fondoPaletaCSS, dibujarFondoPaleta } from "./fondos-paleta.js?v=20261207-1";
import { sombraIluminacionTexto, suavizarUnionFondos, actualizarBotonLuzWrapper } from "./efectos-devocional.js?v=20261216-5";
import { extraerPaletaFondo, armonizarPaletaFondo, encuadrarFondo, dibujarFotoFondo, girarFondo,
  crearFotoDifuminada, crearManchasSuaves } from "./fondos-armonizados.js?v=20261221-1";
import { subirArchivoR2, normalizarUrlImagen, urlMiniaturaImagen, vistaArchivadaImagen } from "./carga-imagenes.js?v=20261109-medios-1";
import {segmentosDevocional, segmentosConVozDeComillas, VOZ_VERSICULO_DEVOCIONAL, VOZ_COMENTARIO_NARRACION} from "./narracion-texto.js?v=20261217-1";
import { actualizarAdorno, activarAdorno, esperarAdorno } from "./adornos-editor.js?v=20261102-notas-compartir-7";
import { elegirResolucionImagen, dimensionesExportacion, conProgresoExportacion } from "./exportacion-imagen.js?v=20261102-notas-compartir-7";
import { actualizarCapaTexturas, esperarCapaTexturas, montarControlesTextura, margenesTexturas, cargarTextura, dibujarTexturas,
  ajustarSeleccionTexturas, alternarTextura, prepararTexturasDiseno, ajustarOpacidadTextura,
  opacidadTexturaActiva } from "./texturas-editor.js?v=20261110-carga-2";
import { elegirFondoEnPreview, cancelarFondoEnCarga, esperarFondoEnCarga, montarOpcionesColorEditor, abrirOpcionesColorEditor, aplicarColorEditor, colorEnCanvas, prepararGaleriaRecursos, marcarRecursosGaleria, fuentesEditorImagen, montarEditorTexto, aplicarCajaTexto, aplicarFormatoSeleccion, alternarFormatoSeleccion, restaurarControlesTexto, aplicarSubrayadoTexto, crearInstantaneaPreview, esperarFuentesPreview, recuperarCajaTexto } from "./imagen-editor.js?v=20261229-26";
import { dibujarCajaTexto } from "./imagen-editor.js?v=20261229-26";

// devocionales.js (NUEVO LIMPIO)
// ✅ OCR + Recorte + Modal 3 fases (9:9 + 9:7 => 9:16)
// ✅ NO toca biblia.js
// ✅ Reusa modalAudio existente (si está cargado biblia.audio.js)

// ✅ SIN FUNCTIONS para OCR/R2.
const R2_WORKER_URL = "https://subir-imagen-r2.vidaabundante-tristansuarez.workers.dev";

// ✅ OCR bueno y R2 pasan por Worker.
const OCR_URL = R2_WORKER_URL;

// ✅ Audio también pasa por Worker para evitar CORS,
// pero adentro sigue usando tus Functions originales.
const GH_UPLOAD_URL = R2_WORKER_URL;
const TTS_URL = R2_WORKER_URL;

console.log("✅ devocionales.js cargó (module)", "APK-CANVAS-DIRECT-20260905-1");
window.__DEV_DEVOCIONALES_LOADED__ = true;

function $(id){ return document.getElementById(id); }
const DEV_EXPORT_PREVIEWS = new Map();
let devRevisionPNGFinal = 0;

function devInvalidarPNGFinal(){
  devRevisionPNGFinal++;
  window.__devFinalCanvas = null;
  window.__devFinalFile = null;
}

function devLiberarInstantaneasPreview(){
  for (const snapshot of DEV_EXPORT_PREVIEWS.values()) snapshot.remove();
  DEV_EXPORT_PREVIEWS.clear();
  devInvalidarPNGFinal();
}

async function devCapturarPreviewFase(fase){
  if (fase === 2) {
    await dev2FondoPendiente?.promesa;
    dev2AplicarFondoBase($("dev2Preview"), DEV.f2);
  }
  const source = $(`dev${fase}Preview`);
  await Promise.all([
    esperarFuentesPreview(source), devEsperarImagenesNodo(source, 1800),
    fase === 2 ? Promise.all([esperarCapaTexturas(source?.querySelector(".dev2-texture-layer")), esperarAdorno(source)]) : esperarFondoEnCarga(source)
  ]);
  if(fase===2){dev2AjustarFlujoTexto(source);devAplicarEditorTexto(2,source,true);}
  const snapshot = crearInstantaneaPreview(source);
  if (!snapshot) throw new Error("No pude leer la preview de la fase " + fase);
  snapshot.texto = snapshot.get($(`dev${fase}Texto`));
  if (fase === 1) snapshot.efectoTexto = DEV.f1.efectoTexto;
  if(fase===2)snapshot.texturas=devOpcionesTexturas();
  DEV_EXPORT_PREVIEWS.get(fase)?.remove();
  DEV_EXPORT_PREVIEWS.set(fase, snapshot);
  devInvalidarPNGFinal();
  return snapshot;
}

function devDibujarPreviewTexto(ctx, fase, anchoSalida=1080){
  const snapshot = DEV_EXPORT_PREVIEWS.get(fase);
  if (!snapshot) throw new Error("Falta la preview de la fase " + fase);
  const scale = anchoSalida / snapshot.width;
  ctx.save(); ctx.scale(scale, scale);
  try {
    dibujarCajaTexto(ctx, {stage:snapshot.stage, target:snapshot.texto, aplicar:false, escalaSalida:scale, sombrasSeparadas:true, resaltadoDOM:fase === 1 && snapshot.efectoTexto !== "luz"});
  } finally { ctx.restore(); }
}

/* =========================================================
   0) ESTADO GLOBAL DEV
   ========================================================= */
const DEV = {
  img: null,
  canvas: null,
  ctx: null,
  recortando: false,
  drawing: false,
  start: null,
  crop: null,

  cropDragMode: "",
  cropHandle: "",
  cropEdgePad: 18,
  cropMinSize: 40,
  cropStartRect: null,

  // texto y bloques
  rawText: "",
  // ====== CAMPOS EDITABLES (FASE 0) ======
  fields: {
    fecha: "",
    versiculo: "",
    cita: "",
    reflexion: "",
    oracion: ""
  },
   
  bloque1: "",
  bloque2: "",
  audioText: "",
  p1: null,
  p2: null,

  // fase1 (9:9) settings
  f1: {
efectoTexto: "wrapper",
fondoUrl: null,
fondoBlob: null,
fondoSrc: "",
fuente: "Roboto",
color: "#000000",
outlineColor: "",
opColor: "#000000",
op: 0.35,
  size: 30,
  userChanged: false,
  style: { upper:false, bold:true, italic:false, underline:false }
},

  // fase2 (9:7) settings
  f2: {
    iluminacion: {activa:true, color:"#ffffff", opacidad:.8},
    paletaManual: false,
    difuminacion: 40,
    recorteFondo: null,
  fondoColor: "#ffffff",
gradienteColor2: "#d1eeff",
gradienteColor3: "#a6d0ff",
gradienteColor4: cuartoColorPaleta,

usarColor2: true,
usarColor3: true,
usarColor4: true,

gradienteForma: "suavizado",
    tabActiva: "fondo",         // "fondo" | "textura" | "adorno"
    // Varias texturas pueden quedar activas al mismo tiempo.
    texturasUrls: [],
    texturaUrl: null, // compatibilidad interna con el sistema anterior
    texturaActiva: null,
    texturasOpacidades: [],
    texturaAjuste: "auto",
    texturaEscala: 100,
    fuente: "Roboto",
color: "#000000",
outlineColor: "",
textoSigueF1: true,
op: 0.15,
    size: 26,
    sizePreferido: 26,
    _sizeAplicado: 26,
    userChanged: false,
adornoUrl: null,
adornoWidth: 70,
adornoTransform: {},
adornoOpacidad: 1,
style: { upper:false, bold:false, italic:false, underline:false }
  },

  // audio gate
  audioOk: false,
  requiereAudio: true,
  subirAudioGithub: true,

    // final image
  finalDataUrl: "",
  finalizadaMode: false,
  finalOriginalBlob: null,
  finalOriginalName: "",
  finalOriginalUrl: "",

  // audio manual / finalizado
  audioManualBlob: null,
  audioManualBase64: "",
  audioManualName: "",

  // ✅ ESTAS DOS TENÍAN QUE ESTAR ADENTRO
  subirPanel: false,
  audioGithubUrl: "",

  // modal 0 preview
  cropPreviewUrl: null,

   publicando: false,
   publishTs: 0,

  panelGuardados: new Set(),
  panelGuardadosLoaded: false,

  oracionDevActual: null,
  oracionDevOwner: "",
  oracionDevTs: 0,

};

function devResetAjustesDevocionalNuevo(){
  DEV.f1.efectoTexto = "wrapper";
  DEV.f2.iluminacion = {activa:true, color:"#ffffff", opacidad:.8};
  dev2FondoOriginal = dev2FondoPendiente = dev2MuestraFoto = null;
  dev2ErrorFoto = false;
  DEV.f2.paletaManual = false;
  DEV.f2.difuminacion = 40;
  DEV.f2.recorteFondo = null;
  devLiberarInstantaneasPreview();
  cancelarFondoEnCarga($("dev1Preview"));
  DEV.f1.editor = {}; DEV.f2.editor = {};
  // ✅ limpiar fondo anterior de fase 1
  if (DEV.f1?.fondoBlob) {
    try { URL.revokeObjectURL(DEV.f1.fondoBlob); } catch {}
  }

  DEV.f1.fondoUrl = null;
  DEV.f1.fondoBlob = null;
  DEV.f1.fondoSrc = "";
  DEV.f1.fuente = "Roboto";
DEV.f1.color = "#000000";
DEV.f1.outlineColor = "";
DEV.f1.opColor = "#000000";
  DEV.f1.op = 0.35;
  DEV.f1.size = 30;
  DEV.f1.userChanged = false;
  DEV.f1.style = { upper:false, bold:true, italic:false, underline:false };

  // ✅ limpiar fase 2 también
  DEV.f2.fondoColor = "#ffffff";
DEV.f2.gradienteColor2 = "#d1eeff";
DEV.f2.gradienteColor3 = "#a6d0ff";
DEV.f2.usarColor2 = true;
DEV.f2.usarColor3 = true;
DEV.f2.usarColor4 = true;
DEV.f2.gradienteColor4 = cuartoColorPaleta;
DEV.f2.gradienteForma = "suavizado";
  DEV.f2.tabActiva = "fondo";
  DEV.f2.texturasUrls = [];
  DEV.f2.texturaUrl = null;
  DEV.f2.texturaActiva = null;
  DEV.f2.texturasOpacidades = [];
  DEV.f2.texturaAjuste = "auto";
  DEV.f2.texturaEscala = 100;
  DEV.f2.fuente = "Roboto";
DEV.f2.color = "#000000";
DEV.f2.outlineColor = "";
DEV.f2.textoSigueF1 = true;
DEV.f2.op = 0.15;
  DEV.f2.size = 26;
  DEV.f2.sizePreferido = 26;
  DEV.f2._sizeAplicado = 26;
  delete DEV.f2._editorAplicado;
  DEV.f2.userChanged = false;
DEV.f2.adornoUrl = null;
DEV.f2.adornoWidth = 70;
DEV.f2.adornoTransform = {};
DEV.f2.adornoOpacidad = 1;
DEV.f2.style = { upper:false, bold:false, italic:false, underline:false };
  DEV.audioOk = false;
  DEV.audioGithubUrl = "";

  // ✅ sincronizar inputs si existen
  const setVal = (id, val) => {
    const el = $(id);
    if (el) el.value = val;
  };

  setVal("dev1Color", "#000000");
   setVal("dev1OutlineColor", "");
  setVal("dev1OpColor", "#000000");
  setVal("dev1Opacidad", "0.35");
  setVal("dev1Tamano", "30");

  setVal("dev2Fondo", "#ffffff");
  setVal("dev2GradColor2", "#d1eeff");
  setVal("dev2GradColor3", "#a6d0ff");
  setVal("dev2GradColor4", cuartoColorPaleta);
  setVal("dev2Color", "#000000");
   setVal("dev2OutlineColor", "");
setVal("dev2TexturaOp", "0.22");
setVal("dev2AdornoTamano", "70");
setVal("dev2AdornoOpacidad", "1");
setVal("dev2Tamano", "26");

  // El devocional nuevo vuelve al fondo difuminado.
  if (typeof dev2ActualizarPanelUI === "function") {
    dev2ActualizarPanelUI();
  }

  // ✅ limpiar activos visuales
  document.querySelectorAll("#dev1Fondos img.activo").forEach(x => x.classList.remove("activo"));
  document.querySelectorAll("#dev2Adornos button.activo").forEach(x => x.classList.remove("activo"));
  document.querySelectorAll("#dev2Texturas button.activo").forEach(x => x.classList.remove("activo"));
}

/* =========================================================
   1) OCR UI helpers
   ========================================================= */
function ocrSetStatus(msg){
  const el = $("estadoOCRDev");
  if (el) el.textContent = msg || "";
}

function show(id, on){
  const el = $(id);
  if (!el) return;
  el.classList.toggle("hidden", !on);
}

function devMostrarHome(){
  const home = $("devHome");
  const crear = $("devCrear");
  if (home) home.style.display = "block";
  if (crear) crear.style.display = "none";

  // ✅ reset recorte para que no “quede activo”
  DEV.recortando = false;
  DEV.drawing = false;
  DEV.start = null;
  DEV.crop = null;

  show("devCanvasBox", false);
     if (DEV.ctx && DEV.canvas) {
    DEV.ctx.clearRect(0, 0, DEV.canvas.width, DEV.canvas.height);
  }
  show("devTextoBox", false);

  const btnFinal = $("btnDevCargarFinal");
  const btnListo = $("btnDevListo");
  const btnOCR = $("btnDevOCR");
  const btnRecortar = $("btnDevRecortar");
  const estado = $("estadoOCRDev");
  const ta = $("devTexto");

  if (btnFinal) btnFinal.style.display = "inline-flex";
  if (btnListo) btnListo.style.display = "none";
  if (btnOCR) btnOCR.style.display = "none";

  if (btnRecortar) {
    btnRecortar.disabled = true;
    btnRecortar.style.opacity = "0.6";
  }

  if (ta) ta.value = "";
  if (estado) estado.textContent = "";

  // opcional: limpiar input file
  const inp = $("devImg");
  if (inp) inp.value = "";
}

function devMostrarCrear(){
  if (!devPuedeCrear()) return false;
  const home = $("devHome");
  const crear = $("devCrear");
  if (home) home.style.display = "none";
  if (crear) crear.style.display = "block";
     devResetAjustesDevocionalNuevo();

  const btnFinal = $("btnDevCargarFinal");
  const btnListo = $("btnDevListo");
  const btnOCR = $("btnDevOCR");
  const btnRecortar = $("btnDevRecortar");
  const estado = $("estadoOCRDev");
  const ta = $("devTexto");

  if (btnFinal) btnFinal.style.display = "inline-flex";

  if (btnRecortar) {
    btnRecortar.style.display = "none";
    btnRecortar.disabled = true;
    btnRecortar.style.opacity = "0.6";
  }

  if (btnListo) btnListo.style.display = "none";
  if (btnOCR) btnOCR.style.display = "none";

  if (ta) ta.value = "";
  if (estado) {
    estado.textContent = "✅ Cargá una imagen, recortá si querés y tocá Crear devocional.";
  }
}

/* =========================================================
   2) RECORTE (canvas)
   ========================================================= */
function fitCanvasToImage(image, maxW = 300) {
  const c = DEV.canvas;
  const scale = Math.min(1, maxW / image.width);
  c.width = Math.round(image.width * scale);
  c.height = Math.round(image.height * scale);
}

function draw() {
  const { img, canvas, ctx, crop } = DEV;
  if (!img || !canvas || !ctx) return;

  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img, 0,0, canvas.width, canvas.height);

  if (crop) {
    ctx.save();
    ctx.strokeStyle = "#4f6fa8";
    ctx.lineWidth = 2;
    ctx.strokeRect(crop.x, crop.y, crop.w, crop.h);

    const hs = 10;
    const pts = [
      [crop.x, crop.y],
      [crop.x + crop.w / 2, crop.y],
      [crop.x + crop.w, crop.y],
      [crop.x, crop.y + crop.h / 2],
      [crop.x + crop.w, crop.y + crop.h / 2],
      [crop.x, crop.y + crop.h],
      [crop.x + crop.w / 2, crop.y + crop.h],
      [crop.x + crop.w, crop.y + crop.h]
    ];

    ctx.fillStyle = "#4f6fa8";
    pts.forEach(([px, py]) => {
      ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs);
    });

    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.rect(0,0,canvas.width,canvas.height);
    ctx.rect(crop.x,crop.y,crop.w,crop.h);
    ctx.fill("evenodd");
    ctx.restore();
  }
}

function normalizeRect(a,b){
  const x = Math.min(a.x,b.x);
  const y = Math.min(a.y,b.y);
  const w = Math.abs(a.x-b.x);
  const h = Math.abs(a.y-b.y);
  return {x,y,w,h};
}

function canvasPointFromClient(clientX, clientY){
  const r = DEV.canvas.getBoundingClientRect();
  const x = (clientX - r.left) * (DEV.canvas.width / r.width);
  const y = (clientY - r.top) * (DEV.canvas.height / r.height);
  return {x,y};
}

function clamp(n, min, max){
  return Math.max(min, Math.min(max, n));
}

function devCrearCropCuadradoInicial(){
  const c = DEV.canvas;
  if (!c) return null;

  const side = Math.round(Math.min(c.width, c.height) * 0.72);
  const x = Math.round((c.width - side) / 2);
  const y = Math.round((c.height - side) / 2);

  return { x, y, w: side, h: side };
}

function pointNear(a, b, pad){
  return Math.abs(a - b) <= pad;
}

function detectCropHandle(p, r){
  if (!r) return "";

  const pad = DEV.cropEdgePad || 18;
  const left   = r.x;
  const right  = r.x + r.w;
  const top    = r.y;
  const bottom = r.y + r.h;

  const inside =
    p.x >= left && p.x <= right &&
    p.y >= top  && p.y <= bottom;

  if (pointNear(p.x, left, pad) && pointNear(p.y, top, pad)) return "nw";
  if (pointNear(p.x, right, pad) && pointNear(p.y, top, pad)) return "ne";
  if (pointNear(p.x, left, pad) && pointNear(p.y, bottom, pad)) return "sw";
  if (pointNear(p.x, right, pad) && pointNear(p.y, bottom, pad)) return "se";

  if (pointNear(p.x, left, pad) && p.y >= top && p.y <= bottom) return "w";
  if (pointNear(p.x, right, pad) && p.y >= top && p.y <= bottom) return "e";
  if (pointNear(p.y, top, pad) && p.x >= left && p.x <= right) return "n";
  if (pointNear(p.y, bottom, pad) && p.x >= left && p.x <= right) return "s";

  if (inside) return "move";
  return "";
}

function devUpdateCropFromHandle(handle, p){
  const c = DEV.canvas;
  const r0 = DEV.cropStartRect;
  if (!c || !r0) return;

  const min = DEV.cropMinSize || 40;

  let x = r0.x;
  let y = r0.y;
  let w = r0.w;
  let h = r0.h;

  const left0   = r0.x;
  const right0  = r0.x + r0.w;
  const top0    = r0.y;
  const bottom0 = r0.y + r0.h;

  if (handle === "move") {
    const dx = p.x - DEV.start.x;
    const dy = p.y - DEV.start.y;

    x = clamp(r0.x + dx, 0, c.width - r0.w);
    y = clamp(r0.y + dy, 0, c.height - r0.h);
    DEV.crop = { x, y, w: r0.w, h: r0.h };
    return;
  }

  let left = left0;
  let right = right0;
  let top = top0;
  let bottom = bottom0;

  if (handle.includes("w")) left = clamp(p.x, 0, right0 - min);
  if (handle.includes("e")) right = clamp(p.x, left0 + min, c.width);
  if (handle.includes("n")) top = clamp(p.y, 0, bottom0 - min);
  if (handle.includes("s")) bottom = clamp(p.y, top0 + min, c.height);

  x = left;
  y = top;
  w = right - left;
  h = bottom - top;

  DEV.crop = { x, y, w, h };
}

function bindPointerCropEvents(){
  const canvas = DEV.canvas;
  if (!canvas) return;
  canvas.style.touchAction = "none";

  canvas.addEventListener("pointerdown", (e)=>{
    if (!DEV.recortando || !DEV.img) return;

    const p = canvasPointFromClient(e.clientX, e.clientY);

    if (!DEV.crop || DEV.crop.w < 10 || DEV.crop.h < 10) {
      DEV.crop = devCrearCropCuadradoInicial();
      draw();
      e.preventDefault();
      return;
    }

    const handle = detectCropHandle(p, DEV.crop);
    if (!handle) return;

    canvas.setPointerCapture?.(e.pointerId);
    DEV.drawing = true;
    DEV.start = p;
    DEV.cropHandle = handle;
    DEV.cropDragMode = handle === "move" ? "move" : "resize";
    DEV.cropStartRect = { ...DEV.crop };

    e.preventDefault();
  }, {passive:false});

  canvas.addEventListener("pointermove", (e)=>{
    if (!DEV.recortando || !DEV.img || !DEV.drawing || !DEV.start) return;

    const p = canvasPointFromClient(e.clientX, e.clientY);
    devUpdateCropFromHandle(DEV.cropHandle, p);
    draw();
    e.preventDefault();
  }, {passive:false});

  const end = (e)=>{
    if (!DEV.recortando || !DEV.drawing) return;

    DEV.drawing = false;
    DEV.start = null;
    DEV.cropHandle = "";
    DEV.cropDragMode = "";
    DEV.cropStartRect = null;

    if (DEV.crop && (DEV.crop.w < 10 || DEV.crop.h < 10)) {
      DEV.crop = null;
      draw();
    }

    e.preventDefault?.();
  };

  canvas.addEventListener("pointerup", end, {passive:false});
  canvas.addEventListener("pointercancel", end, {passive:false});
  canvas.addEventListener("pointerleave", end, {passive:false});
}

async function getCroppedBlob(){
  if (!DEV.img || !DEV.canvas) return null;

  const r = (DEV.crop && DEV.crop.w > 10 && DEV.crop.h > 10)
    ? DEV.crop
    : { x:0, y:0, w:DEV.canvas.width, h:DEV.canvas.height };

  const out = document.createElement("canvas");
  out.width = Math.round(r.w);
  out.height = Math.round(r.h);

  const octx = out.getContext("2d");
  octx.drawImage(
    DEV.canvas,
    r.x, r.y, r.w, r.h,
    0,0, out.width, out.height
  );

  return await new Promise(res => out.toBlob(res, "image/jpeg", 0.92));
}

async function audioElementToBase64(){
  const audioEl =
    document.querySelector("#modalAudio audio") ||
    document.querySelector("audio#audioPreview") ||
    document.querySelector("audio");

  const src = audioEl?.currentSrc || audioEl?.src || "";
  if (!src) return null;

  const r = await fetch(src);
  if (!r.ok) throw new Error("No pude leer el audio para subirlo");

  const blob = await r.blob();
  const b64 = await blobToBase64(blob); // reutiliza tu helper
  return { base64: b64, blob };
}

async function subirAudioAGithubDesdeWeb(audioBase64){
  const d = new Date();

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(yyyy).slice(-2);

  // ✅ nombre del mp3 en formato que la página entiende
  const fileName = `devocional_${yyyy}-${mm}-${dd}.mp3`;

  // ✅ texto visible en JSON
  const title = `${dd}/${mm}/${yy}`;

  const r = await fetch(GH_UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      audioBase64,
      fileName,
      title
    })
  });

  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data?.ok) {
    throw new Error(data?.error || data?.detail || "No se pudo subir a GitHub");
  }
  return data;
}

async function blobToBase64(blob){
  return await new Promise((resolve,reject)=>{
    const rd = new FileReader();
    rd.onerror = reject;
    rd.onload = ()=>{
      const s = String(rd.result || "");
      resolve(s.split(",")[1] || "");
    };
    rd.readAsDataURL(blob);
  });
}

/* =========================================================
   APK ANDROID: COMPARTIR / DESCARGAR CON PUENTE NATIVO
   ========================================================= */
function devEsAPKAndroid(){
  try {
    return !!(
      window.AndroidVida &&
      (
        typeof window.AndroidVida.compartirArchivoBase64 === "function" ||
        typeof window.AndroidVida.descargarArchivoBase64 === "function"
      )
    );
  } catch(e) {
    return false;
  }
}

async function devCanvasABlobPNG(canvas){
  if (!canvas) return null;

  return await new Promise(resolve => {
    canvas.toBlob(resolve, "image/png");
  });
}

async function devAndroidDescargarBlob(blob, nombre = "devocional.png", mime = ""){
  if (!blob) throw new Error("No hay archivo para descargar.");

  const tipo = mime || blob.type || "image/png";
  const base64 = await blobToBase64(blob);

  window.AndroidVida.descargarArchivoBase64(
    nombre || "devocional.png",
    tipo,
    base64
  );
}

async function devAndroidCompartirBlob(blob, nombre = "devocional.png", mime = ""){
  if (!blob) throw new Error("No hay archivo para compartir.");

  const tipo = mime || blob.type || "image/png";
  const base64 = await blobToBase64(blob);

  window.AndroidVida.compartirArchivoBase64(
    nombre || "devocional.png",
    tipo,
    base64
  );
}

/* =========================================================
   3) LIMPIEZA Y SALTOS DE TEXTO OCR (tus reglas)
   ========================================================= */
function oneLine(s){
  // Convierte saltos OCR en espacios y limpia dobles espacios
  return String(s || "")
    .replace(/\r/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function keepManualBreaks(s){
  return String(s || "")
    .replace(/\r/g, "")
    .replace(/\n{2,}/g, "\n")   // ✅ doble enter o más = un solo salto real
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function ensurePeriod(s){
  s = oneLine(s);
  if (!s) return "";
  return /[.!?…]$/.test(s) ? s : (s + ".");
}

function buildAudioFromParts(p1, p2){
  return segmentosDevocional(p1, p2).map(seg => seg.texto).join("\n\n");
}

/* =========================================================
   3) PARSEO DE TEXTO OCR (tus reglas)
   ========================================================= */
function normText(t){
  return String(t || "")
    .replace(/\r/g,"")
    .replace(/[ \t]+\n/g,"\n")
    .replace(/\n{3,}/g,"\n\n")
    .trim();
}

function detectCita(line){
  // intenta detectar referencias típicas: "Mateo 19:13-14", "MATEO 19:13–14", "Jn 3:16", etc.
  const s = (line || "").trim();
  return /([1-3]\s*)?[A-Za-zÁÉÍÓÚÑáéíóúñ\.]+\s+\d+\s*:\s*\d+/i.test(s);
}

function onlyLetters(s){
  return (s || "").replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
}

function isMostlyUpper(line){
  const s = (line || "").trim();
  if (!s) return false;

  // si parece cita (Mateo 3:16) NO lo tomamos como versículo
  if (detectCita(s)) return false;

  // letras (incluye acentos)
  const letters = (s.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g) || []);
  if (letters.length < 6) return false;

  // ✅ REGLA FUERTE:
  // si aparece alguna minúscula, NO es versículo
  const hasLower = letters.some(ch => ch === ch.toLowerCase() && ch !== ch.toUpperCase());
  if (hasLower) return false;

  // si llegamos acá, es todo MAYÚSCULA (o sin letras)
  return true;
}

function stripTailLogoJunk(lines){
  const out = lines.slice();
  while (out.length && isLogoJunk(out[out.length - 1])) out.pop();
  return out;
}

function isLogoJunk(line){
  const s = (line || "").trim();
  if (!s) return true;

  const up = s.toUpperCase();

  // ✅ 1) basura conocida explícita
  const basuraExacta = [
    "ANA",
    "ABUNDANTS",
    "DE LA VID",
    "DE LA VIDA",
    "DE",
    "DE LA",
    "VIDA",
    "VIDA ABUNDANTE",
    "DE LA VIDA ABUNDANTE",
    "IGLESIA CRISTIANA DE LA VIDA ABUNDANTE"
  ];

  if (basuraExacta.includes(up)) return true;

  // ✅ 2) líneas MUY cortas (pero solo si no tienen signos ni números)
  const lettersOnly = s.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
  const hasSignos = /[¿?¡!]/.test(s);
  const hasNumeros = /\d/.test(s);

  if (!hasSignos && !hasNumeros && lettersOnly.length > 0 && lettersOnly.length <= 5) {
    return true;
  }

  return false;
}

function findOracionLineIndex(lines){
  return lines.findIndex(l =>
    /^[^\w]*oraci[oó]n\b/i.test((l || "").trim())
  );
}

function cleanOracionHeader(line){
  return (line || "")
    .replace(/^[^\w]*oraci[oó]n\s*:?\s*/i, "")
    .trim();
}

function extractVerseBlock(body){
  // busca el ÚLTIMO bloque consecutivo en MAYÚSCULAS (versículo)
  let end = -1;
  for (let i = body.length - 1; i >= 0; i--) {
    if (isMostlyUpper(body[i])) { end = i; break; }
  }
  if (end === -1) return { verseStart: -1, verseLines: [] };

  let start = end;
  while (start - 1 >= 0 && isMostlyUpper(body[start - 1])) start--;

  let verseLines = body.slice(start, end + 1).map(x => x.trim()).filter(Boolean);

  // quitar basura del logo al comienzo del versículo
  while (verseLines.length && isLogoJunk(verseLines[0])) verseLines.shift();

  return { verseStart: start, verseLines };
}

function buildBloquesFromOCR(raw){
  const t = normText(raw);
  const lines = t.split("\n").map(x => x.trim()).filter(Boolean);

  const fecha = lines[0] || "";

  // cita = última línea que parezca cita; si no, última línea igual
  let cita = lines[lines.length - 1] || "";
  for (let i = lines.length - 1; i >= 0; i--) {
    if (detectCita(lines[i])) { cita = lines[i]; break; }
  }

  // body = todo lo que queda entre fecha y cita
  // (si cita está al final, esto funciona perfecto)
  const body = lines.slice(1, lines.length - 1);

  // detectar versículo como último bloque en mayúsculas dentro del body
  const { verseStart, verseLines } = extractVerseBlock(body);

  // si no encontró versículo, fallback: cuerpo entero
 const versiculo = verseLines.length ? verseLines.join(" ") : "(REVISAR: versículo no detectado en MAYÚSCULAS)";

  // fase 2: reflexión y oración
  let reflexion = "";
  let oracion = "";

  // El bloque de reflexión/oración termina justo antes de verseStart
 const bodyAntesDelVerso = stripTailLogoJunk(
  (verseStart >= 0) ? body.slice(0, verseStart) : body.slice()
  );

  const idxOr = findOracionLineIndex(bodyAntesDelVerso);

  if (idxOr >= 0) {
    reflexion = bodyAntesDelVerso.slice(0, idxOr).join(" ").trim();

    const orLines = bodyAntesDelVerso.slice(idxOr);
    if (orLines.length) {
      // primera línea: quitar "◾ Oración"
      orLines[0] = cleanOracionHeader(orLines[0]);
  }
    oracion = orLines.join(" ").trim();
  } else {
    // si no encontró "Oración", todo es reflexión
    reflexion = bodyAntesDelVerso.join(" ").trim();
    oracion = "";
  }

  // Limpieza extra: a veces queda basura del logo mezclada arriba de reflexión
    reflexion = oneLine(
    reflexion
    .split("\n")
    .filter(l => !isLogoJunk(l))
    .join(" ")
 );

  // Partes estructuradas (NO un string gigante)
  const p1 = {
    fecha,
    versiculo,
    cita,
    iglesia: "Iglesia Cristiana de la Vida Abundante",
    direccion: "Roca 123, Tristan Suarez."
  };

  const p2 = {
    reflexion,
    oracion
  };

  // texto para audio (simple, legible)
  const audioText = buildAudioFromParts(p1, p2);
  return { p1, p2, audioText };
}

function cleanReflexionHeader(line){
  return (line || "")
    .replace(/^[^\w]*reflexi[oó]n\s*:?\s*/i, "")
    .trim();
}

function buildBloquesFromOCRFinalizado(raw){
  const t = normText(raw);
  let lines = t.split("\n").map(x => x.trim()).filter(Boolean);

  // sacar "DEVOCIONAL" si viene arriba
  if (lines.length && /^devocional$/i.test(lines[0])) {
    lines.shift();
  }

  // sacar posibles líneas de iglesia/dirección del medio
  const iglesiaIdx = lines.findIndex(l =>
    /iglesia\s+cristiana\s+de\s+la\s+vida\s+abundante/i.test(l)
  );

  const direccionIdx = lines.findIndex(l =>
    /roca\s*123/i.test(l) || /tristan\s*suarez/i.test(l)
  );

  const fecha = lines[0] || "";

  // buscar cita bíblica
  let citaIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (detectCita(lines[i])) {
      citaIdx = i;
      break;
    }
  }

  if (citaIdx === -1) {
    // fallback suave: una línea corta tipo referencia
    citaIdx = lines.findIndex((l, i) =>
      i > 0 &&
      i < Math.max(1, iglesiaIdx >= 0 ? iglesiaIdx : lines.length) &&
      /[0-9]/.test(l) &&
      l.length <= 40
    );
  }

  let versiculo = "";
  if (citaIdx > 1) {
    versiculo = lines.slice(1, citaIdx).join(" ").trim();
  } else if (lines.length > 1) {
    versiculo = lines[1] || "";
  }

  const cita = citaIdx >= 0 ? (lines[citaIdx] || "") : "";

  // desde dónde empieza reflexión/oración
  let bodyStart = citaIdx >= 0 ? (citaIdx + 1) : 2;

  if (iglesiaIdx >= 0) bodyStart = Math.max(bodyStart, iglesiaIdx + 1);
  if (direccionIdx >= 0) bodyStart = Math.max(bodyStart, direccionIdx + 1);

  let bodyLines = lines.slice(bodyStart).filter(Boolean);

  // quitar iglesia/dirección si quedaron mezcladas
  bodyLines = bodyLines.filter(l =>
    !/iglesia\s+cristiana\s+de\s+la\s+vida\s+abundante/i.test(l) &&
    !/roca\s*123/i.test(l) &&
    !/tristan\s*suarez/i.test(l)
  );

  const idxRef = bodyLines.findIndex(l => /^[^\w]*reflexi[oó]n\b/i.test(l));
  const idxOra = bodyLines.findIndex(l => /^[^\w]*oraci[oó]n\b/i.test(l));

  let reflexion = "";
  let oracion = "";

  if (idxRef >= 0 && idxOra >= 0 && idxOra > idxRef) {
    const refLines = bodyLines.slice(idxRef, idxOra);
    if (refLines.length) refLines[0] = cleanReflexionHeader(refLines[0]);
    reflexion = refLines.join(" ").trim();

    const oraLines = bodyLines.slice(idxOra);
    if (oraLines.length) oraLines[0] = cleanOracionHeader(oraLines[0]);
    oracion = oraLines.join(" ").trim();
  } else if (idxOra >= 0) {
    reflexion = bodyLines.slice(0, idxOra).join(" ").trim();
    const oraLines = bodyLines.slice(idxOra);
    if (oraLines.length) oraLines[0] = cleanOracionHeader(oraLines[0]);
    oracion = oraLines.join(" ").trim();
  } else {
    reflexion = bodyLines.join(" ").trim();
    oracion = "";
  }

  reflexion = oneLine(reflexion);
  oracion = oneLine(oracion);

  const p1 = {
    fecha: oneLine(fecha),
    versiculo: oneLine(versiculo),
    cita: oneLine(cita),
    iglesia: "Iglesia Cristiana de la Vida Abundante",
    direccion: "Roca 123, Tristan Suarez."
  };

  const p2 = {
    reflexion,
    oracion
  };

  const audioText = buildAudioFromParts(p1, p2);
  return { p1, p2, audioText };
}

window.devPickFinalizado = function(){
  const inp = $("devInputFinalizado");
  if (inp) inp.click();
};

function devResetAudioManual(){
  DEV.audioManualBlob = null;
  DEV.audioManualBase64 = "";
  DEV.audioManualName = "";
}

function devUpdateAudioManualUI(){
  const info = $("devAudioManualInfo");

  if (info) {
    if (DEV.audioManualBlob && DEV.audioManualName) {
      info.textContent = `✅ Audio cargado: ${DEV.audioManualName}`;
    } else if (DEV.audioOk && DEV.requiereAudio) {
      info.textContent = "✅ Audio confirmado";
    } else if (!DEV.requiereAudio) {
      info.textContent = "Audio no requerido";
    } else {
      info.textContent = "Sin audio cargado";
    }
  }

  const btnAudio = $("devBtnAudio");
  const btnUp    = $("devBtnCargarAudioManual");
  const btnDel   = $("devBtnQuitarAudioManual");

  // ✅ Audio siempre visible en fase 3
  if (btnAudio) {
    btnAudio.style.display = "inline-flex";
  }

  // ✅ solo visible si vino de "Cargar finalizado"
  if (btnUp) {
    btnUp.style.display = DEV.finalizadaMode ? "inline-flex" : "none";
  }

  // ✅ visible si hay audio cargado/confirmado
  if (btnDel) {
    btnDel.style.display = (DEV.audioManualBlob || DEV.audioOk) ? "inline-flex" : "none";
  }
}

window.devAudioPickManual = function(){
  const inp = $("devAudioManualInput");
  if (inp) inp.click();
};

window.devAudioQuitarManual = function(){
  devResetAudioManual();
  DEV.audioOk = false;
  devUpdateAudioManualUI();
  devSetFinalButtons(DEV.requiereAudio ? false : true);
};

window.devAudioCargarManual = async function(file){
  try{
    if (!file) return;

    DEV.audioManualBlob = file;
    DEV.audioManualName = file.name || "audio_finalizado.mp3";
    DEV.audioManualBase64 = await blobToBase64(file);

    DEV.audioOk = true;
    devUpdateAudioManualUI();
    devSetFinalButtons(true);

    const audioEl =
      document.querySelector("#modalAudio audio") ||
      document.querySelector("audio#audioPreview") ||
      document.querySelector("audio");

    if (audioEl) {
      audioEl.src = URL.createObjectURL(file);
      audioEl.load();
    }

    devToast("🎵 Audio finalizado cargado");
  } catch(e){
    console.error(e);
    alert("❌ No pude cargar el audio.\n\nDetalle: " + (e?.message || e));
  }
};

window.devCargarFinalizado = async function(file){
  if (!file) return;

  devBusyShow("⏳ Leyendo devocional finalizado…");

  try{
    DEV.finalizadaMode = true;
    DEV.finalOriginalBlob = file;
    DEV.finalOriginalName = file.name || "devocional_final.png";

    if (DEV.finalOriginalUrl) {
      try { URL.revokeObjectURL(DEV.finalOriginalUrl); } catch {}
    }
    DEV.finalOriginalUrl = URL.createObjectURL(file);

    // reset audio del flujo
    DEV.audioOk = false;
    DEV.audioGithubUrl = "";
    devResetAudioManual();

const imageBase64 = await blobToBase64(file);

const r = await fetch(OCR_URL, {
  method:"POST",
  headers:{ "Content-Type":"application/json" },
  body: JSON.stringify({ imageBase64 })
});

const data = await r.json().catch(()=> ({}));
if (!r.ok) {
  throw new Error(data?.error || data?.detail || ("OCR " + r.status));
}

const text = (data?.text || "").trim();
if (!text) throw new Error("No se detectó texto en la imagen finalizada.");

    DEV.rawText = text;

    const { p1, p2, audioText } = buildBloquesFromOCRFinalizado(text);

    DEV.p1 = p1;
    DEV.p2 = p2;
    DEV.audioText = audioText;

    DEV.fields.fecha     = keepManualBreaks(p1?.fecha || "");
    DEV.fields.versiculo = keepManualBreaks(p1?.versiculo || "");
    DEV.fields.cita      = keepManualBreaks(p1?.cita || "");
    DEV.fields.reflexion = keepManualBreaks(p2?.reflexion || "");
    DEV.fields.oracion   = keepManualBreaks(p2?.oracion || "");

    const ta = $("devTexto");
    if (ta) ta.value = text;

    const boxText = $("devTextoBox");
    if (boxText) boxText.classList.remove("hidden");

    const img = $("devFinalImg");
    if (img && DEV.finalOriginalUrl) {
      img.src = DEV.finalOriginalUrl;
    }

    // ir a fase 0 para corregir campos
    await devAbrirFase0();

    devToast("✅ Finalizado cargado");
  } catch(e){
    console.error(e);
    alert("❌ No pude procesar el devocional finalizado.\n\nDetalle: " + (e?.message || e));
  } finally {
    devBusyHide();
  }
};

function devInitFinalizadoHook(){
  const inp = $("devInputFinalizado");
  if (!inp || inp.__hookFinalizado) return;

  inp.__hookFinalizado = true;
  inp.addEventListener("change", async (e)=>{
    const file = e.target.files?.[0];
    if (!file) return;
    await window.devCargarFinalizado(file);
    e.target.value = "";
  });
}

/* =========================================================
   FASE 0 — CAMPOS EDITABLES (sync texto <-> campos)
   ========================================================= */

// Lee inputs de Fase 0 hacia DEV.fields
function devReadFieldsFromUI(){
  DEV.fields.fecha     = keepManualBreaks($("dev0Fecha")?.value || "");
  DEV.fields.versiculo = keepManualBreaks($("dev0Versiculo")?.value || "");
  DEV.fields.cita      = keepManualBreaks($("dev0Cita")?.value || "");
  DEV.fields.reflexion = keepManualBreaks($("dev0Reflexion")?.value || "");
  DEV.fields.oracion   = keepManualBreaks($("dev0Oracion")?.value || "");
}

// Escribe DEV.fields hacia inputs de Fase 0
function devWriteFieldsToUI(){
  const f = DEV.fields || {};
  const set = (id,val)=>{ const el=$(id); if(el) el.value = val || ""; };

  set("dev0Fecha", f.fecha);
  set("dev0Versiculo", f.versiculo);
  set("dev0Cita", f.cita);
  set("dev0Reflexion", f.reflexion);
  set("dev0Oracion", f.oracion);
}

// Toma el texto completo (dev0Texto) y re-detecta campos usando tu parser
window.devReparseFase0 = () => {
  const t0 = ($("dev0Texto")?.value || "").trim();
  if (!t0) { alert("No hay texto en el OCR completo."); return; }

  DEV.rawText = t0;
  const { p1, p2, audioText } = buildBloquesFromOCR(t0);

  // actualizar fields desde parser
  DEV.fields.fecha     = p1?.fecha || "";
  DEV.fields.versiculo = p1?.versiculo || "";
  DEV.fields.cita      = p1?.cita || "";
  DEV.fields.reflexion = p2?.reflexion || "";
  DEV.fields.oracion   = p2?.oracion || "";

  devWriteFieldsToUI();

  // también guarda DEV.p1/p2 tentativo (se confirma al pasar a fase1)
  DEV.p1 = p1;
  DEV.p2 = p2;
  DEV.audioText = audioText;

  alert("✅ Listo. Campos re-detectados. (Podés corregirlos manualmente)");
};

// Aplica fields (manuales) a DEV.p1/p2 y arma audioText SIEMPRE desde fields
function devApplyFieldsToParts(){
  devReadFieldsFromUI();

  const f = DEV.fields;

  DEV.p1 = {
    fecha: f.fecha || "",
    versiculo: f.versiculo || "",
    cita: f.cita || "",
    iglesia: "Iglesia Cristiana de la Vida Abundante",
    direccion: "Roca 123, Tristan Suarez."
  };

  DEV.p2 = {
    reflexion: f.reflexion || "",
    oracion: f.oracion || ""
  };

  DEV.audioText = buildAudioFromParts(DEV.p1, DEV.p2);
}

/* =========================================================
   4) MODALES (abrir/cerrar)  ✅ SOLO con .abierto (como Biblia)
   ========================================================= */
function abrirModal(id){
  const m = $(id);
  if (!m) return;

  // ✅ abrir SOLO con clase
  m.classList.add("abierto");
  m.setAttribute("aria-hidden","false");
  if (id === "modalDevFase1") { devFondosReordenarGaleria(); void devActualizarUsosPublicados(); }

  // ✅ bloquear scroll del body
  document.body.classList.add("modal-open");
}

function cerrarModal(id){
  const m = $(id);
  if (!m) return;

  // ✅ si el foco quedó adentro del modal, lo sacamos antes de ocultarlo
  // evita el warning de aria-hidden y que quede “trabado” visualmente
  try {
    if (m.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  } catch {}

  // ✅ cerrar SOLO con clase
  m.classList.remove("abierto");
  m.setAttribute("aria-hidden","true");
  if (id === "modalDevFase2" && $("dev2SelectorFondo")) $("dev2SelectorFondo").open = false;

  // ✅ liberar body si ya no hay ningún modal abierto
  const alguno = document.querySelector(".modal-overlay.abierto");
  if (!alguno) document.body.classList.remove("modal-open");
}

window.devCerrarTodo = () => {
  $("dev2RecorteDialogo")?.close();
  dev2FondoPendiente = null;
  cancelarFondoEnCarga($("dev1Preview"));
  const preview = $("dev2Preview");
  actualizarAdorno(preview);
  actualizarCapaTexturas(preview?.querySelector(".dev2-texture-layer"), {avisar:true});
  ["modalDevFase0","modalDevFase1","modalDevFase2","modalDevFase3"].forEach(cerrarModal);

  DEV.audioOk = false;
  DEV.requiereAudio = true;
  DEV.subirAudioGithub = true;
  devSetFinalButtons(false);

  DEV.finalizadaMode = false;
  DEV.finalOriginalBlob = null;
  DEV.finalOriginalName = "";

  if (DEV.finalOriginalUrl) {
    try { URL.revokeObjectURL(DEV.finalOriginalUrl); } catch {}
  }
  DEV.finalOriginalUrl = "";

  devResetAudioManual();

  devInvalidarPNGFinal();
  if (typeof devLiberarPreviewFinalUrl === "function") devLiberarPreviewFinalUrl();

  // ✅ reset visual de la pantalla crear
  DEV.img = null;
  DEV.crop = null;

const btnFinal = $("btnDevCargarFinal");
const btnRecortar = $("btnDevRecortar");
const btnListo = $("btnDevListo");
const btnOCR = $("btnDevOCR");
const ta = $("devTexto");
const estado = $("estadoOCRDev");

if (btnFinal) btnFinal.style.display = "inline-flex";

if (btnRecortar) {
  btnRecortar.style.display = "none";
  btnRecortar.disabled = true;
  btnRecortar.style.opacity = "0.6";
}

if (btnListo) btnListo.style.display = "none";

if (btnOCR) {
  btnOCR.style.display = "none";
  btnOCR.disabled = false;
  btnOCR.style.opacity = "1";
}

if (ta) ta.value = "";

if (estado) {
  estado.textContent = "✅ Cargá una imagen, recortá si querés y tocá Crear devocional.";
}
   
  // ✅ volver al Home
  devMostrarHome();
};

/* =========================================================
   5) FUENTES (igual que Biblia pero separado)
   ========================================================= */
function crearListaFuentes(fase){
  const btn = $(`dev${fase}BtnFuentes`);
  const lista = $(`dev${fase}ListaFuentes`);
  const modalBox = document.querySelector(`#modalDevFase${fase} .modal-contenido`);
  if (!btn || !lista || !modalBox) return;

  lista.innerHTML = "";
  const st = (fase===1) ? DEV.f1 : DEV.f2;

  fuentesEditorImagen.forEach(f=>{
    const b = document.createElement("button");
    b.textContent = f.nombre;
    b.style.fontFamily = f.css;

    if (st.fuente === f.css) b.classList.add("activo");

    b.onclick = (e)=>{
      e.preventDefault();
      e.stopPropagation();

      if (aplicarFormatoSeleccion($(`dev${fase}Preview`), 'fontFamily', f.css)) return;
      st.fuente = f.css;

      lista.querySelectorAll("button").forEach(x=>x.classList.remove("activo"));
      b.classList.add("activo");

      devRenderFase(fase);

      // ✅ ya NO cerramos al elegir
    };

    lista.appendChild(b);
  });

  const posicionar = ()=>{
    const rModal = modalBox.getBoundingClientRect();
    const rBtn = btn.getBoundingClientRect();
    const pad = 12;

    lista.style.left = (rModal.left + pad) + "px";
    lista.style.width = (rModal.width - pad * 2) + "px";
    lista.style.top = (rBtn.bottom + 8) + "px";
  };

  btn.onclick = (e)=>{
    e.preventDefault();
    e.stopPropagation();

    const open = lista.classList.toggle("abierto");
    btn.classList.toggle("activo", open);

    if (open) posicionar();
  };

  window.addEventListener("resize", ()=>{
    if (lista.classList.contains("abierto")) posicionar();
  });

  window.addEventListener("scroll", ()=>{
    if (lista.classList.contains("abierto")) posicionar();
  }, true);

  document.addEventListener("click", (e)=>{
    if (!lista.contains(e.target) && e.target !== btn) {
      lista.classList.remove("abierto");
      btn.classList.remove("activo");
    }
  });
}

/* =========================================================
   6) FONDOS (fase 1)
   ========================================================= */
const fondosCategorias = {
  paisajes: [
     "./img/fondos/Paisajes/1a.jpg",
      "./img/fondos/Paisajes/2a.jpg",
      "./img/fondos/Paisajes/3a.jpg",
      "./img/fondos/Paisajes/4a.jfif",
      "./img/fondos/Paisajes/5a.jfif",
      "./img/fondos/Paisajes/6a.jfif",
      "./img/fondos/Paisajes/7a.jfif",
      "./img/fondos/Paisajes/8a.jfif",
      "./img/fondos/Paisajes/9a.jfif",
      "./img/fondos/Paisajes/10a.jfif",
      "./img/fondos/Paisajes/11a.jfif",
      "./img/fondos/Paisajes/12a.jfif",
      "./img/fondos/Paisajes/13a.jfif",     
     "./img/fondos/Paisajes/1.jpeg",
      "./img/fondos/Paisajes/2.jpeg",
      "./img/fondos/Paisajes/3.jpeg",
      "./img/fondos/Paisajes/4.jpeg",
      "./img/fondos/Paisajes/5.jpeg",
      "./img/fondos/Paisajes/6.jpeg",
      "./img/fondos/Paisajes/7.jpeg",
      "./img/fondos/Paisajes/8.jpeg",
      "./img/fondos/Paisajes/9.jpeg",
      "./img/fondos/Paisajes/10.jpeg",
      "./img/fondos/Paisajes/11.jpeg",
      "./img/fondos/Paisajes/12.jpeg",
      "./img/fondos/Paisajes/13.jpeg",
    "./img/fondos/Paisajes/Untitled_Project_10_scjlfu.jpg",
    "./img/fondos/Paisajes/Untitled_Project_11_z3nudj.jpg",
    "./img/fondos/Paisajes/Untitled_Project_12_crdynt.jpg",
    "./img/fondos/Paisajes/Untitled_Project_13_dzxm4k.jpg",
    "./img/fondos/Paisajes/Untitled_Project_14_iww2jx.jpg",
    "./img/fondos/Paisajes/Untitled_Project_15_iu1uxj.jpg",
    "./img/fondos/Paisajes/Untitled_Project_1_cg9dfu.jpg",
    "./img/fondos/Paisajes/Untitled_Project_1_jwctxg.jpg",
    "./img/fondos/Paisajes/Untitled_Project_1_q3uzog.jpg",
    "./img/fondos/Paisajes/Untitled_Project_1_qttkkt.jpg",
    "./img/fondos/Paisajes/Untitled_Project_1_z6ol0o.jpg",
    "./img/fondos/Paisajes/Untitled_Project_2_a1wlsh.jpg",
    "./img/fondos/Paisajes/Untitled_Project_2_ehfqna.jpg",
    "./img/fondos/Paisajes/Untitled_Project_2_hi9hhz.jpg",
    "./img/fondos/Paisajes/Untitled_Project_2_twzefr.jpg",
    "./img/fondos/Paisajes/Untitled_Project_2_wzlhio.jpg",
    "./img/fondos/Paisajes/Untitled_Project_3_jhrx0j.jpg",
    "./img/fondos/Paisajes/Untitled_Project_3_qfbqel.jpg",
    "./img/fondos/Paisajes/Untitled_Project_3_thrkka_b1ibx2.jpg",
    "./img/fondos/Paisajes/Untitled_Project_3_tjsq2f.jpg",
    "./img/fondos/Paisajes/Untitled_Project_3_zw4kl2.jpg",
    "./img/fondos/Paisajes/Untitled_Project_5_brmypi.jpg",
    "./img/fondos/Paisajes/Untitled_Project_5_ftamyb.jpg",
    "./img/fondos/Paisajes/Untitled_Project_5_htsxrq.jpg",
    "./img/fondos/Paisajes/Untitled_Project_6_ghg8ux.jpg",
    "./img/fondos/Paisajes/Untitled_Project_6_kpgvmm.jpg",
    "./img/fondos/Paisajes/Untitled_Project_7_qpfbuy.jpg",
    "./img/fondos/Paisajes/Untitled_Project_8_ivok7j.jpg",
    "./img/fondos/Paisajes/Untitled_Project_c2feyb_juy9d6.jpg",
    "./img/fondos/Paisajes/Untitled_Project_ycpnpv.jpg",
    "./img/fondos/Paisajes/amanecer1600x1600_igddhh.jpg",
    "./img/fondos/Paisajes/amanecerpiedras_zb18j1.jpg",
    "./img/fondos/Paisajes/arbustos_pwdcsk.jpg",
    "./img/fondos/Paisajes/arcadafloresrosas_fc4aj4.jpg",
    "./img/fondos/Paisajes/arcoflores_lnrfa9.jpg",
    "./img/fondos/Paisajes/bebedero_ystc1u.jpg",
    "./img/fondos/Paisajes/boda_nmzaub.jpg",
    "./img/fondos/Paisajes/camino_madnav.jpg",
    "./img/fondos/Paisajes/casitalejosarboles_by72rz_upjpn4.jpg",
    "./img/fondos/Paisajes/cielocelesterosaarboles_y4t720.jpg",
    "./img/fondos/Paisajes/cielovioleta_us3ilw.jpg",
    "./img/fondos/Paisajes/faro2_s5ynwu.jpg",
    "./img/fondos/Paisajes/faro_aginuk.jpg",
    "./img/fondos/Paisajes/floresamarillas_mhosyy.jpg",
    "./img/fondos/Paisajes/floresblancasyrosas_ehpvfy.jpg",
    "./img/fondos/Paisajes/floresmontañas_h8qhkd.jpg",
    "./img/fondos/Paisajes/jardinflores_eqxwe5.jpg",
    "./img/fondos/Paisajes/jardinflorescielorosas_qctpa1.jpg",
    "./img/fondos/Paisajes/lagunapastofloresrosas_gibn7c.jpg",
    "./img/fondos/Paisajes/margaritasporton_wnpdps.jpg",
    "./img/fondos/Paisajes/mariposas_mmo86f.jpg",
    "./img/fondos/Paisajes/montaña_c455zz.jpg",
    "./img/fondos/Paisajes/montañagrande_vwag5k.jpg",
    "./img/fondos/Paisajes/olascielo_igbddx.jpg",
    "./img/fondos/Paisajes/otoño2_mwn77p.jpg",
    "./img/fondos/Paisajes/otoño_kdx8u5.jpg",
    "./img/fondos/Paisajes/pastofloresrosas_i0woqq.jpg",
    "./img/fondos/Paisajes/piedrasaguamontañas_lseoki.jpg",
    "./img/fondos/Paisajes/playaarenamarolas_oxkh2z.jpg",
    "./img/fondos/Paisajes/plazaamanecer_nvjtqa.jpg",
    "./img/fondos/Paisajes/puente_gox2gz.jpg",
    "./img/fondos/Paisajes/puenteotoñoagua_r9tskw.jpg",
    "./img/fondos/Paisajes/puertaangostaflores_fvdw8o.jpg",
    "./img/fondos/Paisajes/puertafloresblancas_ouomif.jpg",
    "./img/fondos/Paisajes/puertaflroesvioletas_q4f1bq.jpg"
  ],

  acuarelas: [
"./img/fondos/Acuarelas/1a.png",
"./img/fondos/Acuarelas/2a.png",
     "./img/fondos/Acuarelas/3a.png",
     "./img/fondos/Acuarelas/4a.png",
     "./img/fondos/Acuarelas/5a.png",
     "./img/fondos/Acuarelas/6a.png",
     "./img/fondos/Acuarelas/7a.png",
     "./img/fondos/Acuarelas/8a.png",
     "./img/fondos/Acuarelas/9a.png",
     "./img/fondos/Acuarelas/10a.png",
     "./img/fondos/Acuarelas/11a.png",
     "./img/fondos/Acuarelas/12a.png",
     "./img/fondos/Acuarelas/13a.png",
    "./img/fondos/Acuarelas/Untitled_Project_10_dzbofe_hudn3p.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_10_hgtbrz.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_1_gffwqd.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_2_vdks5w.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_3_crxvum.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_4_rplu10_avqvn9.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_4_xubjvd_wyhnzq.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_4_yp8i7h_vtja0u.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_6_ghlggy_ogar08.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_6_r3cqwb.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_6_wychbo.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_7_cf7yzv_ujyx6n.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_7_hnxuau_yhk6w7.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_8_h5y32e.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_9_b3tkxx_jgo6gs.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_9_zhryll.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_l02emm_gtylbq.jpg",
    "./img/fondos/Acuarelas/Untitled_Project_wefjkh.jpg",
    "./img/fondos/Acuarelas/casita_sxlvcf_s5lvth.jpg",
    "./img/fondos/Acuarelas/floresfucsias_f17kul.jpg",
    "./img/fondos/Acuarelas/lilamontañasflores_vayxei_ubvtpm.jpg",
    "./img/fondos/Acuarelas/nubepasto_w0pg1i.jpg",
    "./img/fondos/Acuarelas/rosabotes_bwnvws.jpg"
  ],

  tarjetas: [
 "./img/fondos/Tarjetas/1a.png",
     "./img/fondos/Tarjetas/2a.png",
     "./img/fondos/Tarjetas/3a.png",
     "./img/fondos/Tarjetas/4a.png",
     "./img/fondos/Tarjetas/5a.png",
     "./img/fondos/Tarjetas/6a.png",
     "./img/fondos/Tarjetas/7a.png",
     "./img/fondos/Tarjetas/8a.png",
     "./img/fondos/Tarjetas/9a.png",
     "./img/fondos/Tarjetas/10a.png",
     "./img/fondos/Tarjetas/11a.png",
     "./img/fondos/Tarjetas/12a.png",
     "./img/fondos/Tarjetas/13a.png",
      "./img/fondos/Tarjetas/14a.png",
    "./img/fondos/Tarjetas/Untitled_Project_12_oal95a.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_1_arstzx_inkdoy.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_2_wza5pr_rgvyrz.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_3_xyutfs_wwvy6h.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_4_fwlgtt.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_4_kwzbbn_iuh5nl.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_5_uxzbsn_f1a2vp.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_5_zey825.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_7_gunjzi_t9iy0d.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_7_qv09sl.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_8_xzqnli_opyzjn.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_9_uoqpfk_k7v565.jpg",
    "./img/fondos/Tarjetas/Untitled_Project_tgzcpn_u75stk.jpg",
    "./img/fondos/Tarjetas/amarillopajarosnubes_ar0qqg_x9rx4p.jpg",
    "./img/fondos/Tarjetas/cielopastofloresrosas_cyfof2_dbqnq7.jpg",
    "./img/fondos/Tarjetas/cielorosa_pc0puk_b1qrvx.jpg",
    "./img/fondos/Tarjetas/flores_riug8f_whpgds.jpg"
  ]
};

const fondosEtiquetas = {
  paisajes: "Paisajes",
  acuarelas: "Acuarelas",
  tarjetas: "Tarjetas"
};

let devF1CategoriaActual = "paisajes";

function devFondosListaCategoria(cat){
  return window.vaFondosObtenerLista?.(cat) ?? (fondosCategorias[cat] || []);
}

const DEV_DIAS_FONDOS=30*24*60*60*1000;
const devClaveUsoPublicado=uid=>'va_dev_fondos_publicados_v1_'+uid;
let devUsoConsulta=null;
function devUsosPublicados(uid){
  if(!uid)return {};
  try{return JSON.parse(localStorage.getItem(devClaveUsoPublicado(uid))||'{}')||{};}catch{return {};}
}
function devMapaPublicados(items,ahora=Date.now()){
  const usos={};
  for(const item of items){
    const url=normalizarUrlImagen(item?.fondoFase1||''),fecha=Number(item?.fecha||item?.tsKey||0);
    if(url&&fecha>=ahora-DEV_DIAS_FONDOS&&fecha<=ahora)usos[url]=Math.max(usos[url]||0,fecha);
  }
  return usos;
}
function devGuardarUsosPublicados(uid,usos){
  if(uid!==window.__UID)return;
  try{localStorage.setItem(devClaveUsoPublicado(uid),JSON.stringify(usos));}catch{}
  devFondosReordenarGaleria();
}
function devOrdenarFondosPublicados(lista){
  const uid=window.__UID,ahora=Date.now(),usos={...devUsosPublicados(uid)};
  // Solo registros de publicaciones, nunca el historial de generación.
  for(const [url,fecha] of Object.entries(devMapaPublicados((window.__DEV_ITEMS_PUBLICADOS||[]).filter(it=>it.uidOwner===uid),ahora)))usos[url]=Math.max(usos[url]||0,fecha);
  const fecha=url=>{const t=Number(usos[normalizarUrlImagen(url)])||0;return t>=ahora-DEV_DIAS_FONDOS&&t<=ahora?t:0;};
  return lista.map((url,i)=>({url,i,fecha:fecha(url)})).sort((a,b)=>a.fecha-b.fecha||a.i-b.i).map(x=>x.url);
}
function devActualizarUsosPublicados(){
  const uid=window.__UID,fb=window.__FB,api=window.__FB_API;
  if(!uid||!fb?.db||!api||navigator.onLine===false)return;
  if(devUsoConsulta?.uid===uid)return devUsoConsulta.tarea;
  const tarea=obtenerPublicacionesRed(api.ref(fb.db,'devocionalesIglesia/'+uid)).then(snap=>{
    if(window.__UID!==uid)return;
    const items=Object.entries(snap.val()||{}).map(([ts,it])=>({...it,tsKey:Number(ts)}));
    devGuardarUsosPublicados(uid,devMapaPublicados(items));
  }).catch(err=>console.warn('No pude consultar el uso de fondos publicados:',err)).finally(()=>{if(devUsoConsulta?.tarea===tarea)devUsoConsulta=null;});
  devUsoConsulta={uid,tarea};return tarea;
}

function devFondosReordenarGaleria(){
  const cont = $("dev1Fondos");
  if (!cont?.clientWidth) return;
  const imagenes = Array.from(cont.querySelectorAll("img[data-dev-fondo]"));
  const posiciones = new Map(devOrdenarFondosPublicados(devFondosListaCategoria(devF1CategoriaActual))
    .map((url, i) => [url, i]));
  const ordenadas = [...imagenes].sort((a, b) =>
    (posiciones.get(a.dataset.devFondo) ?? Infinity) - (posiciones.get(b.dataset.devFondo) ?? Infinity));
  for (const img of imagenes) img.classList.toggle("activo", img.dataset.devFondo === DEV.f1.fondoSrc);
  if (ordenadas.every((img, i) => img === imagenes[i])) return;
  const scroll = cont.scrollLeft;
  cont.append(...ordenadas);
  cont.scrollLeft = scroll;
}

/* =========================================================
   FONDOS COMPARTIDOS CON EDICIONES
   Ediciones.js administra altas, reemplazos y quitados.
========================================================= */
window.__VA_FONDOS_BASE_PENDIENTE =
  window.__VA_FONDOS_BASE_PENDIENTE || {};

Object.entries(fondosCategorias).forEach(([categoria, urls]) => {
  const actuales = Array.isArray(window.__VA_FONDOS_BASE_PENDIENTE[categoria])
    ? window.__VA_FONDOS_BASE_PENDIENTE[categoria]
    : [];

  window.__VA_FONDOS_BASE_PENDIENTE[categoria] = Array.from(
    new Set([
      ...actuales,
      ...(Array.isArray(urls) ? urls : [])
    ])
  );
});

if (!window.__DEV_FONDOS_EVENTO_ACTIVO) {
  window.__DEV_FONDOS_EVENTO_ACTIVO = true;

  window.addEventListener("va-permisos-actualizados", ()=>{devFondosReordenarGaleria();void devActualizarUsosPublicados();});
  window.addEventListener("online", devActualizarUsosPublicados);
  window.addEventListener("va-fondos-actualizados", () => {
    if (document.getElementById("dev1Fondos")) {
      cargarFondosDev();
    }
  });
}

window.vaFondosRegistrarBase?.(fondosCategorias);


// ================= 🛡️ RECURSOS VISUALES SIN CORS =======================
function devUrlRecursoSeguro(url, nombre = "recurso.png") {
  const original = String(url || "").trim();
  if (!original) return "";

  if (/^(blob:|data:)/i.test(original)) {
    return original;
  }

  try {
    const absoluta = new URL(original, window.location.href);
    const worker = new URL(R2_WORKER_URL);

    if (absoluta.origin === window.location.origin) {
      return original;
    }

    if (absoluta.origin === worker.origin) {
      return original;
    }

    worker.searchParams.set("url", absoluta.href);
    worker.searchParams.set("nombre", String(nombre || "recurso.png"));
    worker.searchParams.set("descargar", "0");

    return worker.toString();
  } catch (_) {
    return original;
  }
}

function cargarFondosDev(){
  const cont = $("dev1Fondos");
  if (!cont) return;
  const {prepararMiniatura, restaurar} = prepararGaleriaRecursos(cont, "Fondos", {
    selector: "img[data-dev-fondo]"
  });

  const menuWrap = document.createElement("div");
  menuWrap.className = "dev-f1-menu-wrap";

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "dev-f1-menu-btn";
  menuBtn.innerHTML = `<i class="fa-solid fa-ellipsis-vertical"></i>`;
  menuBtn.title = "Elegir galería";

  const menu = document.createElement("div");
  menu.className = "dev-f1-menu";

  Object.keys(fondosCategorias).forEach(cat => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = fondosEtiquetas[cat] || cat;
    b.classList.toggle("activo", cat === devF1CategoriaActual);

    b.onclick = (e)=>{
      e.preventDefault();
      e.stopPropagation();
      devF1CategoriaActual = cat;
      cargarFondosDev();
    };

    menu.appendChild(b);
  });

  menuBtn.onclick = (e)=>{
    e.preventDefault();
    e.stopPropagation();
    menu.classList.toggle("abierto");
  };

  if (!window.__devFondosOutsideClick) {
    window.__devFondosOutsideClick = true;
    document.addEventListener("click", e => {
      document.querySelectorAll("#dev1Fondos .dev-f1-menu.abierto").forEach(m => {
        if (!m.closest(".dev-f1-menu-wrap")?.contains(e.target)) m.classList.remove("abierto");
      });
    });
  }

  menuWrap.appendChild(menuBtn);
  menuWrap.appendChild(menu);
  cont.appendChild(menuWrap);

  const catalogo = window.vaFondosObtenerItems?.(devF1CategoriaActual) ||
    devFondosListaCategoria(devF1CategoriaActual).map(url => ({url}));
  const miniaturas = new Map(catalogo.map(item => [item.url, item.miniaturaUrl || ""]));
  const fondos = devOrdenarFondosPublicados([...miniaturas.keys()]);

  fondos.forEach((base, indice)=>{
  const finalUrl = base;

    const im = document.createElement("img");
    im.dataset.devFondo = finalUrl;
    im.alt = `Fondo ${indice + 1}`;
    im.classList.toggle("activo", finalUrl === DEV.f1.fondoSrc);
    im.referrerPolicy = "no-referrer";
    prepararMiniatura(im, finalUrl, indice, miniaturas.get(finalUrl));

    im.onclick = () => {
      elegirFondoEnPreview($("dev1Preview"), finalUrl, nuevoBlob => {
        if (DEV.f1.fondoBlob) URL.revokeObjectURL(DEV.f1.fondoBlob);
        DEV.f1.fondoUrl = null;
        DEV.f1.fondoSrc = finalUrl;
        DEV.f1.fondoBlob = nuevoBlob;

        cont.querySelectorAll("img").forEach(x => x.classList.remove("activo"));
        im.classList.add("activo");
      }, () => devRenderFase(1)).catch(error => {
        console.error("Error cargando el fondo:", error);
        alert("Ese fondo no se puede usar. Probá con otro.");
      });
    };

    cont.appendChild(im);
  });
  restaurar();
}

// =========================
// ADORNOS FASE 2
// =========================
const adornosF2 = [
  { nombre: "🔲", url: null },
   { nombre: "Adorno 14", url: "./img/ornamentos/a11.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a22.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a33.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a44.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a55.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a66.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a77.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a88.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a99.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/a100.png" },
   { nombre: "Adorno 14", url: "./img/ornamentos/O1.png" },
  { nombre: "Adorno 15", url: "./img/ornamentos/O2.png" },
  { nombre: "Adorno 16", url: "./img/ornamentos/O3.png" },
  { nombre: "Adorno 17", url: "./img/ornamentos/O4.png" },
  { nombre: "Adorno 18", url: "./img/ornamentos/O5.png" },
    { nombre: "Adorno 20", url: "./img/ornamentos/O7.png" },
  { nombre: "Adorno 21", url: "./img/ornamentos/O8.png" },
   { nombre: "Adorno 23", url: "./img/ornamentos/O10.png" },
    { nombre: "Adorno 25", url: "./img/ornamentos/O12.png" },
  { nombre: "Adorno 26", url: "./img/ornamentos/O13.png" },
  { nombre: "Adorno 27", url: "./img/ornamentos/O14.png" },
  { nombre: "Adorno 28", url: "./img/ornamentos/O15.png" },
  { nombre: "Adorno 29", url: "./img/ornamentos/O16.png" },
  { nombre: "Adorno 30", url: "./img/ornamentos/O17.png" },
  { nombre: "Adorno 31", url: "./img/ornamentos/O18.png" },
  { nombre: "Adorno 1", url: "./img/ornamentos/adorno1.png" },
  { nombre: "Adorno 2", url: "./img/ornamentos/adorno2.png" },
  { nombre: "Adorno 3", url: "./img/ornamentos/adorno3.png" },
  { nombre: "Adorno 4", url: "./img/ornamentos/adorno4.png" },
  { nombre: "Adorno 5", url: "./img/ornamentos/adorno5.png" },
  { nombre: "Adorno 6", url: "./img/ornamentos/adorno6.png" },
  { nombre: "Adorno 7", url: "./img/ornamentos/adorno7.png" },
  { nombre: "Adorno 8", url: "./img/ornamentos/adorno8.png" },
  { nombre: "Adorno 9", url: "./img/ornamentos/adorno9.png" },
  { nombre: "Adorno 10", url: "./img/ornamentos/adorno10.png" },
  { nombre: "Adorno 11", url: "./img/ornamentos/adorno11.png" },
  { nombre: "Adorno 12", url: "./img/ornamentos/adorno12.png" },
  { nombre: "Adorno 13", url: "./img/ornamentos/adorno13.png" }
];

function devF2TexturasSeleccionadas() {
  const actuales = Array.isArray(DEV.f2?.texturasUrls)
    ? DEV.f2.texturasUrls
    : [];

  const heredada = String(DEV.f2?.texturaUrl || "").trim();

  return Array.from(
    new Set([
      ...actuales.map(url => String(url || "").trim()).filter(Boolean),
      ...(heredada ? [heredada] : [])
    ])
  );
}

function devF2GuardarTexturas(urls = []) {
  const limpias = Array.from(
    new Set(
      (Array.isArray(urls) ? urls : [])
        .map(url => String(url || "").trim())
        .filter(Boolean)
    )
  );

  ajustarSeleccionTexturas(DEV.f2, limpias);
}

function devOpcionesTexturas(){
  return prepararTexturasDiseno(DEV.f2, url => devUrlRecursoSeguro(url, "textura_devocional.png"));
}

function devRecursosF2Administrados(categoria, base, nombreVacio) {
  const baseLimpia = (Array.isArray(base) ? base : [])
    .filter(item => item && item.url)
    .map(item => ({
      nombre: String(item.nombre || "Recurso"),
      url: String(item.url || "").trim()
    }))
    .filter(item => item.url);

  const administrados =
    typeof window.vaFondosObtenerItems === "function"
      ? window.vaFondosObtenerItems(categoria, false)
          .map(item => ({
            nombre: String(item?.nombre || "Recurso"),
            url: String(item?.url || "").trim(),
            miniaturaUrl: item?.miniaturaUrl || ""
          }))
          .filter(item => item.url)
      : baseLimpia;

  return [
    { nombre: nombreVacio, url: null },
    ...administrados
  ];
}

function cargarAdornosF2(){
  const cont = $("dev2Adornos");
  if (!cont) return;

  const {prepararMiniatura, restaurar} = prepararGaleriaRecursos(cont, "Adornos");

  const items = devRecursosF2Administrados(
    "adornos",
    adornosF2,
    "Sin adorno"
  );

  const adornosPermitidos = new Set(
    items.map(item => String(item?.url || "").trim()).filter(Boolean)
  );

  if (
    DEV.f2.adornoUrl &&
    !adornosPermitidos.has(DEV.f2.adornoUrl)
  ) {
    DEV.f2.adornoUrl = null;
  }

  items.forEach((item, indice)=>{
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.recurso = item.url || "";
    b.className = "dev-adorno-btn";

    if (item.url) {
      b.textContent = "";
      const img = document.createElement("img");
      img.alt = item.nombre;
      img.className = "dev-adorno-thumb";
      prepararMiniatura(img, item.url, indice - 1, item.miniaturaUrl);
      b.appendChild(img);
    } else {
      b.classList.add("dev-adorno-btn-none");
      b.innerHTML = `<i class="fa-solid fa-genderless"></i>`;
    }

    const activo = (DEV.f2.adornoUrl === item.url);
    b.classList.toggle("activo", activo);
    b.title = item.nombre;

    b.onclick = ()=>{
      DEV.f2.adornoUrl = item.url;
      marcarRecursosGaleria(cont, [DEV.f2.adornoUrl]);

      devRenderFase(2);
    };

    cont.appendChild(b);
  });
  marcarRecursosGaleria(cont, [DEV.f2.adornoUrl]);
  restaurar();
}

const texturasF2 = [
  { nombre: "🔲", url: null },
    { nombre: "Textura 21", url: "./img/texturas/c1.png" },
   { nombre: "Textura 21", url: "./img/texturas/c2.png" },
   { nombre: "Textura 21", url: "./img/texturas/c3.png" },
   { nombre: "Textura 21", url: "./img/texturas/c4.png" },
   { nombre: "Textura 21", url: "./img/texturas/c5.png" },
   { nombre: "Textura 21", url: "./img/texturas/c6.png" },
   { nombre: "Textura 21", url: "./img/texturas/c7.png" },
   { nombre: "Textura 21", url: "./img/texturas/c8.png" },
   { nombre: "Textura 21", url: "./img/texturas/c9.png" },
   { nombre: "Textura 21", url: "./img/texturas/c10.png" },
   { nombre: "Textura 21", url: "./img/texturas/c11.png" },
   { nombre: "Textura 21", url: "./img/texturas/c12.png" },
   { nombre: "Textura 21", url: "./img/texturas/c14.png" },
   { nombre: "Textura 21", url: "./img/texturas/c15.png" },
   { nombre: "Textura 21", url: "./img/texturas/c16.png" },
   { nombre: "Textura 21", url: "./img/texturas/c17.png" },
   { nombre: "Textura 21", url: "./img/texturas/c18.png" },
   { nombre: "Textura 21", url: "./img/texturas/c19.png" },
   { nombre: "Textura 21", url: "./img/texturas/c20.png" },
   { nombre: "Textura 21", url: "./img/texturas/c21.png" },
   { nombre: "Textura 21", url: "./img/texturas/c22.png" },
   { nombre: "Textura 21", url: "./img/texturas/c23.png" },
   { nombre: "Textura 21", url: "./img/texturas/c24.png" },
   { nombre: "Textura 21", url: "./img/texturas/c25.png" },
   { nombre: "Textura 21", url: "./img/texturas/1.png" },
   { nombre: "Textura 22", url: "./img/texturas/2.png" },
   { nombre: "Textura 23", url: "./img/texturas/3.png" },
   { nombre: "Textura 24", url: "./img/texturas/4.png" },
   { nombre: "Textura 25", url: "./img/texturas/5.png" },
   { nombre: "Textura 26", url: "./img/texturas/6.png" },
   { nombre: "Textura 27", url: "./img/texturas/7.png" },
  { nombre: "Textura 1", url: "./img/texturas/TEXTURA1.png" },
  { nombre: "Textura 2", url: "./img/texturas/TEXTURA2.png" },
  { nombre: "Textura 3", url: "./img/texturas/TEXTURA3.png" },
  { nombre: "Textura 4", url: "./img/texturas/TEXTURA4.png" },
  { nombre: "Textura 5", url: "./img/texturas/TEXTURA5.png" },
  { nombre: "Textura 6", url: "./img/texturas/TEXTURA6.png" },
  { nombre: "Textura 7", url: "./img/texturas/TEXTURA7.png" },
  { nombre: "Textura 8", url: "./img/texturas/TEXTURA8.png" },
  { nombre: "Textura 9", url: "./img/texturas/TEXTURA9.png" },
  { nombre: "Textura 10", url: "./img/texturas/TEXTURA10.png" },
  { nombre: "Textura 11", url: "./img/texturas/TEXTURA11.png" },
  { nombre: "Textura 12", url: "./img/texturas/TEXTURA12.png" },
  { nombre: "Textura 13", url: "./img/texturas/TEXTURA13.png" },
  { nombre: "Textura 14", url: "./img/texturas/TEXTURA14.png" },
  { nombre: "Textura 15", url: "./img/texturas/TEXTURA15.png" },
  { nombre: "Textura 16", url: "./img/texturas/TEXTURA16.png" },
  { nombre: "Textura 17", url: "./img/texturas/TEXTURA17.png" },
  { nombre: "Textura 18", url: "./img/texturas/TEXTURA18.png" },
  { nombre: "Textura 19", url: "./img/texturas/TEXTURA19.png" },
  { nombre: "Textura 20", url: "./img/texturas/TEXTURA20.png" }
];


function devRegistrarRecursosDecorativosEdiciones() {
  const recursos = {
    texturas: texturasF2
      .map(item => String(item?.url || "").trim())
      .filter(Boolean),

    adornos: adornosF2
      .map(item => String(item?.url || "").trim())
      .filter(Boolean)
  };

  window.__VA_FONDOS_BASE_PENDIENTE =
    window.__VA_FONDOS_BASE_PENDIENTE || {};

  Object.entries(recursos).forEach(([categoria, urls]) => {
    const actuales = Array.isArray(window.__VA_FONDOS_BASE_PENDIENTE[categoria])
      ? window.__VA_FONDOS_BASE_PENDIENTE[categoria]
      : [];

    window.__VA_FONDOS_BASE_PENDIENTE[categoria] = Array.from(
      new Set([
        ...actuales,
        ...(Array.isArray(urls) ? urls : [])
      ])
    );
  });

  window.vaFondosRegistrarBase?.(recursos);
}

if (!window.__DEV_RECURSOS_DECORATIVOS_EVENTO_ACTIVO) {
  window.__DEV_RECURSOS_DECORATIVOS_EVENTO_ACTIVO = true;

  window.addEventListener("va-fondos-actualizados", () => {
    if (document.getElementById("dev2Texturas")) {
      cargarTexturasF2();
    }

    if (document.getElementById("dev2Adornos")) {
      cargarAdornosF2();
    }
  });
}

devRegistrarRecursosDecorativosEdiciones();

function cargarTexturasF2(){
  const cont = $("dev2Texturas");
  if (!cont) return;

  const {prepararMiniatura, restaurar} = prepararGaleriaRecursos(cont, "Texturas");

  const items = devRecursosF2Administrados(
    "texturas",
    texturasF2,
    "Sin textura"
  );

  const permitidas = new Set(
    items.map(item => String(item?.url || "").trim()).filter(Boolean)
  );

  const seleccionadas = devF2TexturasSeleccionadas()
    .filter(url => permitidas.has(url));

  devF2GuardarTexturas(seleccionadas);
  const sincronizar = () => {
    marcarRecursosGaleria(cont, DEV.f2.texturasUrls, DEV.f2.texturaActiva);
    dev2AsegurarControlesTextura();
  };

  items.forEach((item, indice)=>{
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.recurso = item.url || "";
    b.className = "dev-textura-btn va-textura-opcion";
    b.title = item.nombre;

    if (item.url) {
      const img = document.createElement("img");
      img.alt = item.nombre;
      img.className = "dev-textura-thumb";
      prepararMiniatura(img, item.url, indice - 1, item.miniaturaUrl);
      b.appendChild(img);
    } else {
      b.classList.add("dev-textura-btn-none");
      b.innerHTML = `<i class="fa-solid fa-genderless"></i>`;
    }

    b.onclick = () => {
      alternarTextura(DEV.f2, item.url);
      sincronizar();
      devCambiarTexturas();
    };

    cont.appendChild(b);
  });
  sincronizar();
  restaurar();
}

/* =========================================================
   7) RENDER PREVIEW (HTML) + COMPOSICION FINAL (canvas)
   ========================================================= */
function outlineColor(hex){
  const h = (hex||"#000000").replace("#","");
  const r = parseInt(h.slice(0,2),16);
  const g = parseInt(h.slice(2,4),16);
  const b = parseInt(h.slice(4,6),16);
  const lum = 0.299*r + 0.587*g + 0.114*b;
  return lum > 160 ? "#000000" : "#ffffff";
}

function textShadowLegible(textHex, outlineHex = null){
  const oc = devHexSeguro(outlineHex) || outlineColor(textHex || "#000000");

  return `
    -1.6px 0 ${oc},
     1.6px 0 ${oc},
     0 -1.6px ${oc},
     0  1.6px ${oc},
    -1.1px -1.1px ${oc},
     1.1px -1.1px ${oc},
    -1.1px  1.1px ${oc},
     1.1px  1.1px ${oc},
     0 0 3px ${oc}
  `;
}

function devHexSeguro(color = "") {
  const c = String(color || "").trim();
  return /^#[0-9a-f]{6}$/i.test(c) ? c : "";
}

function devSetHostColorVisual(hostId, color) {
  const host = $(hostId);
  const c = devHexSeguro(color) || "#ffffff";

  if (!host) return;

  host.style.setProperty("--pickr-color", c);
  host.style.background = c;
  host.style.backgroundColor = c;
}

function devAsegurarControlContorno(fase) {
  const colorHost = $(`dev${fase}ColorHost`);
  if (!colorHost) return null;

  let input = $(`dev${fase}OutlineColor`);

  if (!input) {
    input = document.createElement("input");
    input.type = "hidden";
    input.id = `dev${fase}OutlineColor`;
    input.value = "";
    input.dataset.manual = "0";

    colorHost.insertAdjacentElement("afterend", input);
  }

  let host = $(`dev${fase}OutlineColorHost`);

  if (!host) {
    host = document.createElement("button");
    host.type = "button";
    host.id = `dev${fase}OutlineColorHost`;
    host.className = "pickr-host dev-outline-color-host";
    host.dataset.target = `#dev${fase}OutlineColor`;
    host.title = "Color del contorno";
    host.setAttribute("aria-label", "Color del contorno");

    input.insertAdjacentElement("afterend", host);
  }

  if (!input.dataset.ready) {
    input.dataset.ready = "1";

    input.addEventListener("input", () => {
      const st = fase === 1 ? DEV.f1 : DEV.f2;
      if (aplicarFormatoSeleccion($(`dev${fase}Preview`), "outlineColor", input.value)) {
        devSetHostColorVisual(`dev${fase}OutlineColorHost`, input.value);
        return;
      }

      input.dataset.manual = "1";
      st.outlineColor = devHexSeguro(input.value) || "";

      if (fase === 1) {
        // ✅ si cambio borde en Fase 1, se copia a Fase 2
        devF2HeredarTextoDesdeF1SiCorresponde();
      }

      if (fase === 2) {
        // ✅ si el usuario toca manualmente el borde en Fase 2,
        // deja de seguir automáticamente a Fase 1
        DEV.f2.textoSigueF1 = false;
      }

      devSetHostColorVisual(`dev${fase}OutlineColorHost`, st.outlineColor || outlineColor(st.color));
      devRenderFase(fase);
    });
  }

  if (!host.dataset.pickrReady && typeof initPickrEnHosts === "function") {
    setTimeout(() => {
      initPickrEnHosts(`#dev${fase}OutlineColorHost`);
    }, 0);
  }

  for (const selector of [colorHost, host]) {
    montarOpcionesColorEditor(selector, () => ({
      titulo: selector.title,
      fondo: devFondoParaCuentagotas(),
      tomarColor: () => window.devAbrirCuentagotasF2(1, "fondoF2", {host: selector})
    }));
  }

  return input;
}

function devGetOutlineColor(fase, colorTexto) {
  const st = fase === 1 ? DEV.f1 : DEV.f2;
  const input = devAsegurarControlContorno(fase);

  const sugerido = outlineColor(colorTexto || "#000000");
  let final = sugerido;

  if (input) {
    const manual = input.dataset.manual === "1";
    const elegido = devHexSeguro(input.value || st.outlineColor);

    if (manual && elegido) {
      final = elegido;
    } else {
      input.value = sugerido;
      input.dataset.manual = "0";
      final = sugerido;
    }
  }

  st.outlineColor = final;
  devSetHostColorVisual(`dev${fase}ColorHost`, colorTexto || "#000000");
  devSetHostColorVisual(`dev${fase}OutlineColorHost`, final);

  return final;
}

function textShadowLegibleFinal(textHex, scale = 1, outlineHex = null){
  const oc = devHexSeguro(outlineHex) || outlineColor(textHex || "#000000");
  const s = Math.max(0.12, Number(scale) || 1);
  const px = (n) => `${(n * s).toFixed(2)}px`;

  return `
    -${px(3)} 0 ${oc},
     ${px(3)} 0 ${oc},
     0 -${px(3)} ${oc},
     0  ${px(3)} ${oc},
    -${px(2)} -${px(2)} ${oc},
     ${px(2)} -${px(2)} ${oc},
    -${px(2)}  ${px(2)} ${oc},
     ${px(2)}  ${px(2)} ${oc},
     0 0 ${px(4)} ${oc}
  `;
}

function devSombrasTexto(fase, color, escala, contorno){
  const sombras = [textShadowLegibleFinal(color, escala, contorno)];
  if (fase === 2) sombras.push(sombraIluminacionTexto(DEV.f2.iluminacion, escala));
  if (fase === 1 && DEV.f1.efectoTexto === "luz") sombras.push(sombraIluminacionTexto({
    activa:true, color:DEV.f1.opColor, opacidad:DEV.f1.op}, escala));
  return sombras.filter(Boolean).join(',');
}

function devSincronizarEfectoFase1(){
  const luz = DEV.f1.efectoTexto === "luz";
  actualizarBotonLuzWrapper($("dev1EfectoTexto"), luz);
  const titulo = luz ? "Color de la iluminación" : "Color del wrapper";
  const host = $("dev1OpColorHost");
  if (host) {host.title = titulo; host.setAttribute("aria-label", titulo);}
  $("dev1Opacidad")?.setAttribute("aria-label", luz ? "Opacidad de la iluminación" : "Opacidad del wrapper");
}
window.devAlternarEfectoFase1 = () => {
  DEV.f1.efectoTexto = DEV.f1.efectoTexto === "luz" ? "wrapper" : "luz";
  devInvalidarPNGFinal();
  devRenderFase(1);
};

function dev2SincronizarIluminacion(){
  const st = DEV.f2.iluminacion, boton = $("dev2LuzToggle"), color = $("dev2LuzColor"), opacidad = $("dev2LuzOpacidad");
  if (!boton || !color || !opacidad) return;
  boton.setAttribute("aria-pressed", String(st.activa));
  boton.classList.toggle("activo", st.activa);
  color.value = st.color;
  opacidad.value = String(Math.round(st.opacidad * 100));
  devSetHostColorVisual("dev2LuzColorHost", st.color);
  for (const id of ["dev2LuzColorHost", "dev2LuzMenos", "dev2LuzMas", "dev2LuzOpacidad"]) $(id).disabled = !st.activa;
  if (boton.dataset.ready) return;
  boton.dataset.ready = "1";
  const actualizar = () => {
    dev2SincronizarIluminacion();
    devAplicarEditorTexto(2, $("dev2Preview"), true);
    devInvalidarPNGFinal();
  };
  boton.addEventListener("click", () => {DEV.f2.iluminacion.activa = !DEV.f2.iluminacion.activa; actualizar();});
  color.addEventListener("input", () => {DEV.f2.iluminacion.color = devHexSeguro(color.value) || "#ffffff"; actualizar();});
  const cambiarOpacidad = valor => {
    if (!Number.isFinite(valor)) return;
    DEV.f2.iluminacion.opacidad = Math.max(0, Math.min(100, valor)) / 100;
    actualizar();
  };
  opacidad.addEventListener("input", () => cambiarOpacidad(opacidad.valueAsNumber));
  opacidad.addEventListener("change", () => {if (!Number.isFinite(opacidad.valueAsNumber)) dev2SincronizarIluminacion();});
  $("dev2LuzMenos").addEventListener("click", () => cambiarOpacidad(Math.round(DEV.f2.iluminacion.opacidad * 100) - 5));
  $("dev2LuzMas").addEventListener("click", () => cambiarOpacidad(Math.round(DEV.f2.iluminacion.opacidad * 100) + 5));
  const host = $("dev2LuzColorHost");
  montarOpcionesColorEditor(host, () => ({titulo:"Color de la iluminación", fondo:devFondoParaCuentagotas(),
    tomarColor: () => window.devAbrirCuentagotasF2(1, "fondoF2", {host})}));
}

function applyTextStylesToOne(el, st){
  el.style.textTransform  = st.style.upper ? "uppercase" : "none";
  el.style.fontWeight     = st.style.bold ? "900" : "500";
  el.style.fontStyle      = st.style.italic ? "italic" : "normal";

  el.style.textDecoration = "none";
}

function hexToRgb(hex){
  const h = String(hex || "#000000").replace("#", "").trim();
  const full = h.length === 3
    ? h.split("").map(x => x + x).join("")
    : h.padEnd(6, "0").slice(0, 6);

  return {
    r: parseInt(full.slice(0,2), 16) || 0,
    g: parseInt(full.slice(2,4), 16) || 0,
    b: parseInt(full.slice(4,6), 16) || 0
  };
}

const DEV_CUENTAGOTAS_F2 = {
  color: "#000000",
  ctx: null,
  arrastrando: false,
  destino: "fondoF2",
  destinoFondo: 1,
  solicitud: 0
};

function devEnsureBotonCuentagotasF2(){
  if ($("devBtnCuentagotasF2")) return;

  const previewBox =
    $("dev2Preview")?.closest(".dev-preview-box") ||
    $("dev2Preview")?.parentElement;

  if (!previewBox) return;

  const row = document.createElement("div");
  row.className = "dev2-eyedropper-row";
  row.innerHTML = `
    <button type="button" id="devBtnCuentagotasF2">
      <i class="fa-solid fa-eye-dropper"></i>
      Tomar color del fondo de fase 1
    </button>
  `;

  previewBox.insertAdjacentElement("afterend", row);

  const btn = $("devBtnCuentagotasF2");
  if (btn) {
    btn.addEventListener("click", () => {
      window.devAbrirCuentagotasF2();
    });
  }
}

function devEnsureBotonCuentagotasWrapperF1(){
  if ($("devBtnCuentagotasWrapperF1")) return;

  const host =
    $("dev1OpColorHost") ||
    $("dev1OpColor");

  if (!host?.parentElement) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "devBtnCuentagotasWrapperF1";
  btn.title = "Tomar color del fondo para el resaltado";
  btn.setAttribute("aria-label", btn.title);
  btn.innerHTML = `<i class="fa-solid fa-eye-dropper"></i>`;

  btn.style.width = "36px";
  btn.style.height = "36px";
  btn.style.minWidth = "36px";
  btn.style.padding = "0";
  btn.style.border = "none";
  btn.style.borderRadius = "999px";
  btn.style.background = "var(--ui-azul-claro, #d1eeff)";
  btn.style.color = "#000";
  btn.style.display = "inline-flex";
  btn.style.alignItems = "center";
  btn.style.justifyContent = "center";
  btn.style.cursor = "pointer";
  btn.style.marginLeft = "6px";
  btn.style.verticalAlign = "middle";

  btn.onclick = () => {
    window.devAbrirCuentagotasF2(1, "wrapperF1");
  };

  host.insertAdjacentElement("afterend", btn);
}

window.devCerrarCuentagotasF2 = function(){
  DEV_CUENTAGOTAS_F2.solicitud++;
  try {
    DEV_CUENTAGOTAS_F2.arrastrando = false;

    const cursor = $("devCuentagotasCursor");
    if (cursor) cursor.style.display = "none";
  } catch (e) {}

  cerrarModal("modalDevCuentagotasF2");
};

function devEnsureModalCuentagotasF2(){
  if ($("modalDevCuentagotasF2")) return;

  const div = document.createElement("div");
  div.id = "modalDevCuentagotasF2";
  div.dataset.vaEditorColor = "";
  div.className = "modal-overlay";
  div.setAttribute("aria-hidden", "true");

  div.innerHTML = `
    <div class="modal-contenido">
      <button type="button" class="cerrar-modal" onclick="devCerrarCuentagotasF2()">✕</button>

      <h3 style="margin:8px 36px 4px; color:#0e286f;">
        Tomar color del fondo
      </h3>

      <p style="margin:0; font-size:14px; opacity:.75;">
        Tocá una parte de la imagen para copiar ese color.
      </p>

           <canvas id="devCuentagotasCanvas"></canvas>

      <div id="devCuentagotasCursor">
        <span id="devCuentagotasCursorColor"></span>
        <span id="devCuentagotasCursorHex">#000000</span>
      </div>

      <div class="dev-cuentagotas-colorbox">
        <span id="devCuentagotasMuestra"></span>
        <span id="devCuentagotasHex">#000000</span>
      </div>

      <div class="dev-cuentagotas-actions">
   <button type="button" id="devCuentagotasAplicar" disabled>
  Usar este color
</button>

        <button type="button" onclick="devCerrarCuentagotasF2()">
          Cancelar
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(div);

  // Cerrar también tocando fuera de la caja blanca.
  div.addEventListener("click", (e) => {
    if (e.target === div) {
      window.devCerrarCuentagotasF2();
    }
  });
}

function devSetColorCuentagotasF2(hex){
  DEV_CUENTAGOTAS_F2.color = hex || "#000000";

  const muestra = $("devCuentagotasMuestra");
  const label = $("devCuentagotasHex");

  if (muestra) muestra.style.background = DEV_CUENTAGOTAS_F2.color;
  if (label) label.textContent = DEV_CUENTAGOTAS_F2.color;
}

function devCargarImagenCuentagotasF2(src){
  return new Promise((resolve, reject)=>{
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => resolve(img);
    img.onerror = () => reject(
      new Error("No pude cargar la imagen para tomar color.")
    );

    img.src = devUrlRecursoSeguro(
      src,
      "fondo_cuentagotas.png"
    );
  });
}

function devFondoParaCuentagotas(){
  return DEV.f1.fondoBlob || DEV.f1.fondoUrl || DEV.f1.fondoSrc || "";
}

window.devAbrirCuentagotasF2 = async function(indiceFondo = 1, destino = "fondoF2", {host} = {}){
  try { await esperarFondoEnCarga($("dev1Preview")); }
  catch { return; }
  if (!$("modalDevFase1")?.classList.contains("abierto") && !$("modalDevFase2")?.classList.contains("abierto")) return;
  const src = devFondoParaCuentagotas();
  DEV_CUENTAGOTAS_F2.destinoFondo = Number(indiceFondo || 1);
  DEV_CUENTAGOTAS_F2.destino =
    destino === "wrapperF1" ? "wrapperF1" : "fondoF2";

  if (!src) {
    alert("Primero elegí un fondo en la fase 1.");
    return;
  }

  devEnsureModalCuentagotasF2();
  abrirModal("modalDevCuentagotasF2");

  const canvas = $("devCuentagotasCanvas");
  const aplicar = $("devCuentagotasAplicar");
  const solicitud = ++DEV_CUENTAGOTAS_F2.solicitud;
  aplicar.disabled = true;
  aplicar.onclick = () => {
    if (!host) {
      window.devAplicarCuentagotasF2("fondoActual");
      return;
    }
    window.devCerrarCuentagotasF2();
    aplicarColorEditor(host, DEV_CUENTAGOTAS_F2.color);
  };

  try {
    const img = await devCargarImagenCuentagotasF2(src);
    if (solicitud !== DEV_CUENTAGOTAS_F2.solicitud) return;

    const maxW = 900;
    const maxH = 900;
    const sc = Math.min(maxW / img.width, maxH / img.height, 1);

    canvas.width = Math.max(1, Math.round(img.width * sc));
    canvas.height = Math.max(1, Math.round(img.height * sc));

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    DEV_CUENTAGOTAS_F2.ctx = ctx;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const actual = host?.dataset.target && document.querySelector(host.dataset.target)?.value;
    devSetColorCuentagotasF2(actual || "#000000");
    aplicar.disabled = false;
    canvas.style.touchAction = "none";

    const cursor = $("devCuentagotasCursor");
    const cursorColor = $("devCuentagotasCursorColor");
    const cursorHex = $("devCuentagotasCursorHex");

    const moverCursor = (e, hex) => {
      if (!cursor) return;

      const margen = 86;
      let left = e.clientX;
      let top = e.clientY;

      // ✅ para que no se salga de pantalla
      left = Math.max(70, Math.min(window.innerWidth - 70, left));
      top = Math.max(margen, Math.min(window.innerHeight - 20, top));

      cursor.style.left = left + "px";
      cursor.style.top = top + "px";
      cursor.style.display = "flex";

      if (cursorColor) cursorColor.style.background = hex;
      if (cursorHex) cursorHex.textContent = hex;
    };

    const ocultarCursor = () => {
      if (cursor) cursor.style.display = "none";
    };

    const tomarColorDesdePunto = e => {
      const hex = colorEnCanvas(canvas, ctx, e);
      devSetColorCuentagotasF2(hex);
      moverCursor(e, hex);

      return hex;
    };

    canvas.onpointerdown = (e) => {
      e.preventDefault();

      DEV_CUENTAGOTAS_F2.arrastrando = true;
      canvas.setPointerCapture?.(e.pointerId);

      tomarColorDesdePunto(e);
    };

    canvas.onpointermove = (e) => {
      if (!DEV_CUENTAGOTAS_F2.arrastrando) return;

      e.preventDefault();
      tomarColorDesdePunto(e);
    };

    const terminarArrastre = (e) => {
      if (!DEV_CUENTAGOTAS_F2.arrastrando) return;

      e.preventDefault();

      // ✅ al soltar, dejamos elegido el último color tocado
      tomarColorDesdePunto(e);

      DEV_CUENTAGOTAS_F2.arrastrando = false;
      canvas.releasePointerCapture?.(e.pointerId);

      setTimeout(ocultarCursor, 250);
    };

    canvas.onpointerup = terminarArrastre;
    canvas.onpointercancel = () => {
      DEV_CUENTAGOTAS_F2.arrastrando = false;
      ocultarCursor();
    };

    canvas.onpointerleave = () => {
      if (!DEV_CUENTAGOTAS_F2.arrastrando) {
        ocultarCursor();
      }
    };

  } catch(e) {
    if (solicitud !== DEV_CUENTAGOTAS_F2.solicitud) return;
    window.devCerrarCuentagotasF2();
    console.error(e);
    alert("No pude abrir el cuentagotas.\n\nDetalle: " + (e?.message || e));
  }
};

window.devAplicarCuentagotasF2 = function(tipo){
  const hex = DEV_CUENTAGOTAS_F2.color || "#000000";

  if (
    DEV_CUENTAGOTAS_F2.destino === "wrapperF1" ||
    tipo === "wrapperF1"
  ) {
    DEV.f1.opColor = hex;

    const inp = $("dev1OpColor");

    if (inp) {
      inp.value = hex;
      inp.dispatchEvent(new Event("input", { bubbles:true }));
      inp.dispatchEvent(new Event("change", { bubbles:true }));
    }

    devSetHostColorVisual("dev1OpColorHost", hex);
    devRenderFase(1);
    cerrarModal("modalDevCuentagotasF2");
    return;
  }

  if (tipo === "fondoActual") {
    const indice = Number(DEV_CUENTAGOTAS_F2.destinoFondo || 1);
    dev2SetColorFondo(indice, hex);
    cerrarModal("modalDevCuentagotasF2");
    return;
  }

  // Compatibilidad por si quedó algún botón viejo en caché
  if (tipo === "texto") {
    DEV.f2.color = hex;
    DEV.f2.userChanged = true;

    const inp = $("dev2Color");
    if (inp) {
      inp.value = hex;
      inp.dispatchEvent(new Event("input", { bubbles:true }));
    } else {
      devRenderFase(2);
    }
  }

  if (tipo === "fondo") {
    dev2SetColorFondo(1, hex);
  }

  cerrarModal("modalDevCuentagotasF2");
};

const DEV_WRAPPER_CACHE = new Map();

function devRoundRectPath(ctx, x, y, w, h, r){
  r = Math.min(r, w / 2, h / 2);

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapperVisualDataUrl(op, color){
  const raw = Math.max(0, Math.min(1, Number(op) || 0));
  const col = color || "#000000";

  const key = `${raw.toFixed(3)}_${col}`;
  if (DEV_WRAPPER_CACHE.has(key)) return DEV_WRAPPER_CACHE.get(key);

  const { r, g, b } = hexToRgb(col);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  const size = 1000;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;

  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);

  const radius = 150;
  devRoundRectPath(ctx, 0, 0, size, size, radius);
  ctx.clip();

  // ✅ Fondo base: centro más fuerte, bordes/esquinas más transparentes.
  const center = lum > 0.78 ? Math.max(raw, 0.32) : raw;
  const mid    = Math.max(0.03, center * 0.48);
  const edge   = Math.max(0.00, center * 0.035);

  const base = ctx.createRadialGradient(
    size * 0.50, size * 0.50, size * 0.05,
    size * 0.50, size * 0.50, size * 0.78
  );

  base.addColorStop(0.00, `rgba(${r}, ${g}, ${b}, ${center})`);
  base.addColorStop(0.54, `rgba(${r}, ${g}, ${b}, ${center})`);
  base.addColorStop(0.78, `rgba(${r}, ${g}, ${b}, ${mid})`);
  base.addColorStop(1.00, `rgba(${r}, ${g}, ${b}, ${edge})`);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // ✅ Efecto tipo 3D en esquinas.
  // Si el fondo es oscuro: brillo blanco.
  // Si el fondo es claro/blanco: sombra gris.
  const corner = lum > 0.78 ? [0, 0, 0] : [255, 255, 255];
  const a1 = lum > 0.78
    ? Math.min(0.30, Math.max(0.10, raw * 0.34))
    : Math.min(0.34, Math.max(0.12, raw * 0.48));

  const a2 = lum > 0.78
    ? Math.min(0.12, Math.max(0.04, raw * 0.15))
    : Math.min(0.16, Math.max(0.05, raw * 0.22));

  const drawCorner = (x, y) => {
    const gCorner = ctx.createRadialGradient(x, y, 0, x, y, size * 0.34);
    gCorner.addColorStop(0.00, `rgba(${corner[0]}, ${corner[1]}, ${corner[2]}, ${a1})`);
    gCorner.addColorStop(0.36, `rgba(${corner[0]}, ${corner[1]}, ${corner[2]}, ${a2})`);
    gCorner.addColorStop(1.00, `rgba(${corner[0]}, ${corner[1]}, ${corner[2]}, 0)`);

    ctx.fillStyle = gCorner;
    ctx.fillRect(0, 0, size, size);
  };

  drawCorner(0, 0);
  drawCorner(size, 0);
  drawCorner(0, size);
  drawCorner(size, size);

  // ✅ Sombra interior suave para profundidad, sin borde duro.
  const inner = ctx.createRadialGradient(
    size * 0.50, size * 0.50, size * 0.52,
    size * 0.50, size * 0.50, size * 0.86
  );

  inner.addColorStop(0.00, "rgba(0,0,0,0)");
  inner.addColorStop(1.00, lum > 0.78 ? "rgba(0,0,0,.10)" : "rgba(255,255,255,.10)");

  ctx.fillStyle = inner;
  ctx.fillRect(0, 0, size, size);

  const url = c.toDataURL("image/png");
  DEV_WRAPPER_CACHE.set(key, url);
  return url;
}

function applyFase1WrapperLook(el, st, scale = 1){
  if (!el || !st) return;

  /*
    FASE 1:
    ya NO dibujamos un wrapper enorme detrás de todo.
    El resaltado vive directamente detrás de cada texto/renglón,
    igual que en "Crear imagen" de Biblia.
  */
  el.style.backgroundImage = "none";
  el.style.backgroundColor = "transparent";
  el.style.boxShadow = "none";
  el.style.borderRadius = "0";
  el.style.overflow = "visible";
}

function esc(s){
  return String(s || "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/\n/g, "<br>");
}

function wrapMeasureLines(ctx, text, maxWidth){
  const words = String(text||"").trim().split(/\s+/);
  const lines = [];
  let line = "";

  for (const w of words) {
    const test = line ? (line + " " + w) : w;
    if (ctx.measureText(test).width <= maxWidth) line = test;
    else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundToHalf(x){
  return Math.round(Number(x) * 2) / 2;
}
function fmtSize(x){
  const n = Number(x);
  return (n % 1 === 0) ? String(n.toFixed(0)) : String(n.toFixed(1));
}

function sugerirTamanoVersiculoAuto(versiculo){
  const W = 1080;
  const H = 1080;

  // Caja más parecida a la final real
  const boxH = H * 0.715;
  const boxW = (W * 0.96) - (36 * 2);

  const cita = oneLine(DEV?.p1?.cita || "");
  const vtxt = oneLine(versiculo || "").toUpperCase();

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const MAX_PX = 60;
  const MIN_PX = 12;

  for (let px = MAX_PX; px >= MIN_PX; px -= 0.5) {
    ctx.font = `800 ${px}px ${DEV.f1.fuente}, Arial`;
    const vLines = wrapMeasureLines(ctx, vtxt, boxW);
    const vH = vLines.length * (px * 1.02);

    const citaPx = Math.max(12, Math.round(px * 0.75));
    ctx.font = `700 ${citaPx}px ${DEV.f1.fuente}, Arial`;
    const cLines = wrapMeasureLines(ctx, cita, boxW);
    const cH = cLines.length * (citaPx * 1.02);

    const gap = px * 0.14;
    const safety = px * 0.55;

       if ((vH + gap + cH + safety) <= boxH) {
      return Math.max(10, Math.min(90, roundToHalf(px - 4)));
    }
  }

  return Math.max(10, Math.min(90, MIN_PX));
}

function sugerirTamanoFase2Auto(texto){
  if(!DEV.p2)return 26;
  const stage=document.createElement("div");
  Object.assign(stage.style,{position:"fixed",left:"-20000px",top:"0",width:"1048px",height:"821px",fontFamily:DEV.f2.fuente,fontStyle:DEV.f2.style.italic?"italic":"normal",textTransform:DEV.f2.style.upper?"uppercase":"none",visibility:"hidden"});
  stage.innerHTML=buildFase2HTML(40,1);document.body.appendChild(stage);
  const target=stage.querySelector('[data-va-editor-block="dev2"]');
  const region=stage.querySelector('[data-dev2-text-region]');
  try {
    for(let px=40;px>=10;px-=.5){
      target.style.fontSize=px+"px";
      if(target.getBoundingClientRect().height<=region.clientHeight-4)return px;
    }
    return 10;
  } finally {stage.remove();}
}

function devSyncStyleButtons(fase){
  const st = (fase===1) ? DEV.f1 : DEV.f2;

  const map = {
    upper: `dev${fase}Upper`,
    bold:  `dev${fase}Bold`,
    italic:`dev${fase}Italic`,
    underline:`dev${fase}Under`
  };

  Object.keys(map).forEach(k=>{
    const b = $(map[k]);
    if (b) b.classList.toggle("activo", !!st.style[k]);
  });
}

function buildFase1HTML(versiculoCanvasPx, scale){
  const p1 = DEV.p1;
  if (!p1) return "";

  scale = scale || 1;

  const versiculoPx = Math.max(8, versiculoCanvasPx * scale);

  /*
    Resaltado puntual, mismo criterio visual que Biblia:
    - no modifica el layout;
    - no modifica el tamaño sugerido;
    - se extiende igual a izquierda y derecha;
    - box-decoration-break lo clona por cada renglón real.
  */
  const rgbF1 = hexToRgb(DEV.f1.opColor || "#000000");
  const alphaF1 = DEV.f1.efectoTexto === "luz" ? 0 : Math.max(0, Math.min(1, Number(DEV.f1.op ?? 0.35)));
  const resaltadoF1 = `rgba(${rgbF1.r}, ${rgbF1.g}, ${rgbF1.b}, ${alphaF1})`;
  // 11 px totales por lado:
  // conserva los 8 px actuales y extiende 3 px más
  // al inicio y al final de cada renglón.
  const spreadF1 = Math.max(1, 11 * scale);

  const resaltarF1 = (contenido) => `
    <span
      class="dev-f1-resaltado-lineas"
      data-dev-f1-spread="${spreadF1}"
      data-dev-f1-color="${resaltadoF1}"
      style="
        display:inline;
        margin:0;
        padding:0;
        background:${resaltadoF1};
        box-shadow:
          ${spreadF1}px 0 0 ${resaltadoF1},
          -${spreadF1}px 0 0 ${resaltadoF1};
        border-radius:999px;
        box-decoration-break:clone;
        -webkit-box-decoration-break:clone;
      "
    >${contenido}</span>
  `;

  // ✅ tamaños reales en canvas 1080 (se escalan en preview)
  const devocionalPx = Math.round(44 * scale);
  const fechaPx      = Math.round(32 * scale);
  const iglesiaPx    = Math.round(34 * scale);
  const direPx       = Math.round(34 * scale);

  // cita proporcional al versículo
  const citaPx = Math.max(Math.round(14 * scale), Math.round(versiculoPx * 0.75));

  // helper: centrado real + interlineado apretado
  const base = (px, weight)=>`
  position:absolute;
  left:0;
  right:0;
  margin:0 auto;
  width:98%;
  text-align:center;
  padding:0;
  font-size:${px}px;
  font-weight:${weight};
  line-height:1.05;
`;

  // ===== Coordenadas fijas tipo Cloudinary (porcentaje del wrapper) =====
  // Arriba
  const Y_DEV   = -0.68;  // desplazamiento visible: ~10 px arriba en la preview actual
  const Y_FECHA = 5.05;   // deja ~3 px reales de aire debajo de DEVOCIONAL
   
  // Abajo (pie)
  const Y_IGL   = 92.48;  // ~10 px visibles más abajo
  const Y_DIR   = 95.98;  // ~10 px visibles más abajo, sin salir del área
  const pieOffset = 24 * scale; // Un poco menos de aire hasta la reflexión.

  // Caja central (versículo + cita) MÁS GRANDE
  const Y_VBOX  = 14.2;
  const H_VBOX  = 71.5;

  return `
    <div style="position:relative; width:100%; height:100%;">

      <div style="${base(devocionalPx,700)} top:${Y_DEV}%;">
        ${resaltarF1("DEVOCIONAL")}
      </div>

      <div style="${base(fechaPx,550)} top:${Y_FECHA}%; opacity:.95;">
        ${resaltarF1(esc(p1.fecha))}
      </div>

      <!-- ✅ Caja fija grande: Versículo + Cita juntos -->
      <div style="
        position:absolute;
        left:0;
        right:0;
        margin:0 auto;
        top:${Y_VBOX}%;
        height:${H_VBOX}%;
        width:98%;
        padding: 0 ${Math.round(18 * scale)}px;
        box-sizing: border-box;
        display:flex;
        align-items:center;
        justify-content:center;
        text-align:center;
        overflow:hidden;
      ">
        <div data-va-editor-block="dev1" style="
          width:100%;
          font-size:${versiculoPx}px;
          text-align:center;
          line-height:1.05;
        ">
                    <div style="
            font-size:1em;
            font-weight:${DEV.f1.style.bold ? 800 : 400};
            width:100%;
            white-space:normal;
            word-break:break-word;
            line-height:1.05;
          ">
            ${resaltarF1(esc(p1.versiculo))}
          </div>

                    <div style="
            font-size:${citaPx / versiculoPx}em;
            margin-top:${4 / versiculoPx}em;
            font-weight:${DEV.f1.style.bold ? 700 : 400};
            width:100%;
            white-space:normal;
            word-break:break-word;
            line-height:1.05;
          ">
            ${resaltarF1(esc(p1.cita))}
          </div>
        </div>
      </div>

      <div style="${base(iglesiaPx,700)} top:calc(${Y_IGL}% + ${pieOffset}px);">
        ${resaltarF1(esc(p1.iglesia))}
      </div>

      <div style="${base(direPx,700)} top:calc(${Y_DIR}% + ${pieOffset}px); transform:translateY(${(3 * scale).toFixed(2)}px);">
        ${resaltarF1(esc(p1.direccion))}
      </div>

    </div>
  `;
}

function devEvitarUltimaPalabraSola(s){
  let txt = oneLine(s || "")
    .replace(/\s+([,.;:!?])/g, "$1");

  const words = txt.split(/\s+/).filter(Boolean);

  // Si hay varias palabras, unimos las últimas 2 con espacio duro.
  // Esto evita finales feos tipo:
  // "Hola buenas tardes como"
  // "estas?"
  if (words.length >= 4) {
    const ult = words.pop();
    const ant = words.pop();
    return [...words, `${ant}\u00A0${ult}`].join(" ");
  }

  return txt;
}

function buildFase2HTML(basePx, scale = 1){
  const p2=DEV.p2;if(!p2)return "";
  const ref=devEvitarUltimaPalabraSola(p2.reflexion || "");
  const ora=devEvitarUltimaPalabraSola(p2.oracion || "");
  const gap=6*scale, padX=18*scale, padTop=4*scale;
  return `<div data-dev2-layout style="width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;">
    <div data-dev2-text-region style="position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:${padTop}px ${padX}px 0;box-sizing:border-box;text-align:center;overflow:hidden;">
      <div data-va-editor-block="dev2" style="width:100%;max-width:100%;font-size:${basePx}px;font-weight:${DEV.f2.style.bold?700:400};line-height:1.18;word-break:normal;overflow-wrap:normal;hyphens:none;text-wrap:pretty;display:flex;flex-direction:column;align-items:center;justify-content:center;">
        <div style="width:100%;">Reflexión: ${esc(ref)}</div>
        ${ora ? `<div style="width:100%;margin-top:${gap}px;">Oración: ${esc(ora)}</div>` : ''}
      </div>
    </div>
  </div>`;
}

// Sólo se reserva la altura visible del adorno. El tamaño elegido se conserva
// aparte del tamaño temporal que entra en la composición actual.
function dev2AjustarFlujoTexto(stage){
  if(!stage)return;
  const st=DEV.f2,source=`${DEV.p2?.reflexion || ''}\n${DEV.p2?.oracion || ''}`;
  if(st.editorSource!==source){st.editor={};st.editorSource=source;}
  st.editor ||= {};recuperarCajaTexto(st.editor);
  const target=stage.querySelector('[data-va-editor-block="dev2"]');
  const region=stage.querySelector('[data-dev2-text-region]');
  const wrapper=$("dev2TextoWrapper");
  if(!target || !region || !wrapper || !stage.clientWidth)return;
  const scale=stage.offsetWidth/1080;
  const sr=stage.getBoundingClientRect();
  const img=stage.querySelector('img[data-va-adorno-image]');
  const tieneAdorno=!!(st.adornoUrl && img?.complete && img.naturalWidth && !img.parentElement.hidden && Number(st.adornoOpacidad??1)>0);
  const bottom=tieneAdorno ? sr.bottom-img.getBoundingClientRect().top+3*scale : 3*scale;
  wrapper.style.bottom=bottom+'px';
  region.style.alignItems=tieneAdorno?'flex-end':'center';
  const actual=Number(st.size)||26;
  if(!Number.isFinite(st.sizePreferido) || actual!==st._sizeAplicado)st.sizePreferido=actual;
  const preferido=Math.max(1,Number(st.sizePreferido)||actual);
  const state={...st.editor};
  // Aplicar el ancho que el usuario haya elegido antes de medir las líneas.
  aplicarCajaTexto({stage,target,state,fontPx:preferido*scale});
  const bounds=devLimitesTextoF2(stage);
  const alto=Math.max(0,(bounds.bottom-bounds.top)*sr.height);
  let aplicado=preferido;
  if(target.getBoundingClientRect().height>alto){
    let lo=.5,hi=preferido,best=.5;
    for(let i=0;i<16 && hi-lo>=.125;i++){
      const px=Math.floor((lo+hi)*4)/8;
      target.style.fontSize=(px*scale)+'px';
      if(target.getBoundingClientRect().height<=alto){best=px;lo=px+.125;}else hi=px-.125;
    }
    aplicado=Math.max(.5,Math.floor(best*2)/2);
  }
  st.size=aplicado;st._sizeAplicado=aplicado;
  target.style.fontSize=(aplicado*scale)+'px';
  if(state.geometry){
    const mitad=target.getBoundingClientRect().height/(2*sr.height);
    state.y=tieneAdorno
      ? (bounds.bottom-mitad)*sr.height*(stage.offsetWidth/sr.width)/stage.offsetHeight
      : Math.max(bounds.top+mitad,Math.min(bounds.bottom-mitad,state.y));
  }
  st._editorAplicado=state;
  const input=$("dev2Tamano");if(input)input.value=fmtSize(st.size);
}

function dev2ActualizarAdorno(){
  const stage=$("dev2Preview");if(!stage)return;
  const st=DEV.f2;st.adornoTransform ||= {};
  actualizarAdorno(stage, {
    url:st.adornoUrl ? devUrlRecursoSeguro(st.adornoUrl,"adorno_devocional.png") : "",
    resourceKey:st.adornoUrl || "",state:st.adornoTransform,
    defaultWidth:(Number(st.adornoWidth)||70)/100,initialMaxHeight:.12,
    bottomMargin:3,designWidth:1080,trimTransparent:true,
    opacity:st.adornoOpacidad ?? 1,interactive:st.tabActiva==="adorno",
    onChange:(next,usuario)=>{
      Object.assign(st.adornoTransform,next);
      if(usuario)st.userChanged=true;
      dev2AjustarFlujoTexto(stage);
      devAplicarEditorTexto(2,stage,true);
      devInvalidarPNGFinal();
    }
  });
  dev2AjustarFlujoTexto(stage);
  devAplicarEditorTexto(2,stage,true);
}

function devLimitesTextoF2(stage){
  const sr=stage.getBoundingClientRect();
  const region=stage.querySelector("[data-dev2-text-region]");
  if (!region || !sr.width || !sr.height) return {left:.03,right:.97,top:.02,bottom:.98};
  const r=region.getBoundingClientRect(), css=getComputedStyle(region);
  return {
    left:(r.left-sr.left+parseFloat(css.paddingLeft||0))/sr.width,
    right:(r.right-sr.left-parseFloat(css.paddingRight||0))/sr.width,
    top:(r.top-sr.top+parseFloat(css.paddingTop||0))/sr.height,
    bottom:(r.bottom-sr.top-parseFloat(css.paddingBottom||0))/sr.height
  };
}

function dev2ObservarPreview(stage){
  if (stage.__devResize || typeof ResizeObserver!=="function") return;
  let anterior="";
  stage.__devResize=new ResizeObserver(()=>{
    if (!stage.clientWidth || !stage.clientHeight) return;
    const medidas=stage.clientWidth+"x"+stage.clientHeight;
    if (medidas===anterior) return;
    anterior=medidas;
    requestAnimationFrame(()=>{ if (stage.clientWidth && stage.clientHeight) devRenderFase(2); });
  });
  stage.__devResize.observe(stage);
}

function scalePreviewF1(){
  const p = $("dev1Preview");
  if (!p) return 1;
  const h = p.getBoundingClientRect().height || 1;
  return h / 1080; // fase 1 = 9:9 = 1080 de alto en canvas
}

function scalePreviewF2(){
  const p = $("dev2Preview");
  if (!p) return 1;
  return (p.offsetWidth || 1080) / 1080;
}

function ensureDev2TextureLayer(container){
  if (!container) return null;

  let layer = container.querySelector(".dev2-texture-layer");
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "dev2-texture-layer";
    layer.style.position = "absolute";
    layer.style.inset = "0";
    layer.style.pointerEvents = "none";
    layer.style.zIndex = "0";
    layer.style.backgroundRepeat = "no-repeat";
    layer.style.backgroundPosition = "center";
    layer.style.backgroundSize = "cover";
    layer.style.mixBlendMode = "normal";

    container.insertBefore(layer, container.firstChild);
  }

  return layer;
}

function dev2ActualizarTexturas(preview = $("dev2Preview")){
  return actualizarCapaTexturas(ensureDev2TextureLayer(preview), {
    ...devOpcionesTexturas(), width: 1080, height: 840, avisar: true
  });
}

function devCambiarTexturas(){
  DEV.f2.userChanged = true;
  devInvalidarPNGFinal();
  dev2ActualizarTexturas();
}

function devSvgRomboDifuminadoDataUrl(c1, c2, c3, usar3 = false, c4 = null){
  c1 = devHexSeguro(c1) || "#ffffff";
  c2 = devHexSeguro(c2) || "#d1eeff";
  c3 = usar3 ? (devHexSeguro(c3) || "#a6d0ff") : c2;

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 840" preserveAspectRatio="none">
    <defs>
      <filter id="blurGrande" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="58"/>
      </filter>

      <filter id="blurMedio" x="-25%" y="-25%" width="150%" height="150%">
        <feGaussianBlur stdDeviation="34"/>
      </filter>

      <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="52%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c4 || c3}" stop-opacity="0.28"/>
      </linearGradient>

      <linearGradient id="romboGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c2}" stop-opacity="0.10"/>
        <stop offset="42%" stop-color="${c2}" stop-opacity="0.72"/>
        <stop offset="64%" stop-color="${c3}" stop-opacity="${usar3 ? "0.62" : "0.32"}"/>
        <stop offset="100%" stop-color="${c2}" stop-opacity="0.08"/>
      </linearGradient>
    </defs>

    <rect width="1080" height="840" fill="url(#base)"/>

    <!-- halo grande con forma de rombo -->
    <polygon
      points="540,-80 1180,420 540,920 -100,420"
      fill="${c2}"
      opacity="0.16"
      filter="url(#blurGrande)"
    />

    <!-- rombo principal -->
    <polygon
      points="540,45 1015,420 540,795 65,420"
      fill="url(#romboGrad)"
      opacity="0.82"
      filter="url(#blurMedio)"
    />

    <!-- rombo interno más suave -->
    <polygon
      points="540,155 875,420 540,685 205,420"
      fill="${c3}"
      opacity="${usar3 ? "0.30" : "0.14"}"
      filter="url(#blurMedio)"
    />

    <!-- luz central -->
    <ellipse
      cx="540"
      cy="420"
      rx="215"
      ry="145"
      fill="${c1}"
      opacity="0.18"
      filter="url(#blurGrande)"
    />
  </svg>`;

  return `url("data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}")`;
}

// ================= FASE 2: FONDO DISEÑADO COMPACTO =================
// Fase 2 ya era el bloque diseñado del devocional: no agregamos toggle.
// Conservamos fondo plano/textura/adorno y sumamos degradado sin mezclar Fase 1.
function dev2ColoresFondo(st=DEV.f2) {
  const colores=[colorPaleta(st.fondoColor, "#ffffff"),colorPaleta(st.gradienteColor2, "#d1eeff")];
  if(st.usarColor3)colores.push(colorPaleta(st.gradienteColor3, "#a6d0ff"));
  if(st.usarColor3&&st.usarColor4)colores.push(colorPaleta(st.gradienteColor4, cuartoColorPaleta));
  return colores;
}

function dev2GradienteCSS(el,st) {
  const colores=dev2ColoresFondo(st);
  const [c1,c2,c3=c2,c4]=colores;
  switch(st.gradienteForma) {
    case "manchas-suaves":
      return dev2CapaManchasSuaves(colores).url;
    case "rombo":
      return devSvgRomboDifuminadoDataUrl(c1,c2,c3,colores.length>=3,c4);
    case "manchas":
      return [
        `radial-gradient(ellipse 82% 62% at 22% 24%, ${devRgba(c2, .32)} 0%, ${devRgba(c2, .22)} 30%, ${devRgba(c2, .10)} 54%, transparent 78%)`,
        `radial-gradient(ellipse 82% 62% at 78% 24%, ${devRgba(c3, .30)} 0%, ${devRgba(c3, .20)} 31%, ${devRgba(c3, .09)} 55%, transparent 79%)`,
        `radial-gradient(ellipse 86% 64% at 24% 76%, ${devRgba(c3, .28)} 0%, ${devRgba(c3, .18)} 32%, ${devRgba(c3, .08)} 56%, transparent 80%)`,
        `radial-gradient(ellipse 86% 64% at 76% 76%, ${devRgba(c4 || c2, .28)} 0%, ${devRgba(c4 || c2, .18)} 32%, ${devRgba(c4 || c2, .08)} 56%, transparent 80%)`,
        `radial-gradient(ellipse 90% 70% at 50% 50%, ${devRgba(c2, .14)} 0%, ${devRgba(c3, .10)} 38%, transparent 74%)`,
        `linear-gradient(180deg, ${c1} 0%, ${devRgba(c1, .96)} 48%, ${c1} 100%)`
      ].join(",");

    default:
      return fondoPaletaCSS(colores,st.gradienteForma,el.clientWidth||320,el.clientHeight||249);
  }
}

let dev2ManchasSuaves = null;
function dev2CapaManchasSuaves(colores){
  const clave = colores.join(",");
  if (dev2ManchasSuaves?.clave !== clave) {
    const canvas = crearManchasSuaves(colores);
    dev2ManchasSuaves = {clave, canvas, url: `url("${canvas.toDataURL()}")`};
  }
  return dev2ManchasSuaves;
}

const DEV2_OPACIDAD_FOTO_CON_EFECTO = .56;
let dev2FondoOriginal = null, dev2FondoPendiente = null, dev2MuestraFoto = null;
let dev2ErrorFoto = false;

function dev2RecorteActual(){
  const recorte = DEV.f2.recorteFondo;
  return recorte && recorte.origen === devFondoParaCuentagotas() ? recorte.rectangulo : null;
}

function dev2GiroActual(){
  const recorte = DEV.f2.recorteFondo;
  return recorte?.origen === devFondoParaCuentagotas() ? Number(recorte.giro || 0) : 0;
}

function dev2VolteosActuales(){
  const r=DEV.f2.recorteFondo;
  return r?.origen===devFondoParaCuentagotas()?{horizontal:!!r.horizontal,vertical:!!r.vertical}:{horizontal:false,vertical:false};
}
const dev2Transformadas=new WeakMap();
function dev2TransformarFoto(imagen,giro,horizontal=false,vertical=false){
  if(!horizontal&&!vertical)return girarFondo(imagen,giro);
  let cache=dev2Transformadas.get(imagen);if(!cache){cache=new Map();dev2Transformadas.set(imagen,cache);}
  const clave=[giro,horizontal,vertical].join('|');if(cache.has(clave))return cache.get(clave);
  const original=girarFondo(imagen,giro),canvas=document.createElement('canvas');
  canvas.width=original.naturalWidth||original.width;canvas.height=original.naturalHeight||original.height;
  const ctx=canvas.getContext('2d');ctx.translate(horizontal?canvas.width:0,vertical?canvas.height:0);ctx.scale(horizontal?-1:1,vertical?-1:1);ctx.drawImage(original,0,0);
  // Conservar solo la última transformación pesada para no aumentar el consumo en Android.
  cache.clear();cache.set(clave,canvas);return canvas;
}
function dev2FotoElegida(){
  if (!dev2FondoOriginal || dev2FondoOriginal.origen !== devFondoParaCuentagotas()) return null;
  const recorte = dev2RecorteActual();
  const giro = dev2GiroActual();
  const {horizontal,vertical}=dev2VolteosActuales();
  if (DEV.f2.gradienteForma !== "suavizado" && !recorte && !giro && !horizontal && !vertical) return null;
  return {imagen: dev2TransformarFoto(dev2FondoOriginal.imagen,giro,horizontal,vertical), recorte, giro,horizontal,vertical};
}

function dev2ActualizarPaletaFoto(){
  const st = DEV.f2, fuente = dev2FondoOriginal;
  if (st.paletaManual || !fuente || fuente.origen !== devFondoParaCuentagotas()) return;
  const recorte = dev2RecorteActual();
  const giro = dev2GiroActual();
  const {horizontal,vertical}=dev2VolteosActuales(),transformacion=[giro,horizontal,vertical].join("|");
  if (!fuente.paleta || fuente.recortePaleta !== recorte || fuente.giroPaleta !== transformacion) {
    fuente.paleta = extraerPaletaFondo(dev2TransformarFoto(fuente.imagen,giro,horizontal,vertical), recorte).colores;
    fuente.recortePaleta = recorte;
    fuente.giroPaleta = transformacion;
    fuente.colorTexto = null;
  }
  if (fuente.colorTexto === st.color) return;
  fuente.colorTexto = st.color;
  const colores = armonizarPaletaFondo(fuente.paleta, st.color);
  [st.fondoColor, st.gradienteColor2, st.gradienteColor3, st.gradienteColor4] = colores;
  colores.forEach((color, i) => {
    const input = dev2InputColorFondo(i + 1), host = dev2HostColorFondo(i + 1);
    if (input) input.value = color;
    if (host) dev2SyncPickrHost(host.id, color);
  });
}

function dev2PrepararFotoFondo(){
  const origen = devFondoParaCuentagotas();
  if (!origen || dev2FondoOriginal?.origen === origen) return;
  if (dev2FondoPendiente?.origen === origen) return dev2FondoPendiente.promesa;

  const pendiente = {origen};
  dev2FondoPendiente = pendiente;
  dev2ErrorFoto = false;
  dev2SincronizarSelectorFondo();
  pendiente.promesa = (async () => {
    try {
      const imagen = await devCanvasCargarImagen(origen, "fondo_fase_1.png", 10000);
      if (dev2FondoPendiente !== pendiente || origen !== devFondoParaCuentagotas()) return;
      if (DEV.f2.recorteFondo?.origen !== origen) DEV.f2.recorteFondo = null;
      dev2FondoOriginal = {origen, imagen};
      dev2MuestraFoto = null;
      dev2ActualizarPaletaFoto();
    } catch (e) {
      if (dev2FondoPendiente !== pendiente) return;
      dev2FondoOriginal = null;
      dev2ErrorFoto = true;
      console.warn("Fondo de fase 2:", e);
    } finally {
      if (dev2FondoPendiente === pendiente) {
        dev2FondoPendiente = null;
        if ($("modalDevFase2")?.classList.contains("abierto")) {
          dev2SincronizarSelectorFondo();
          devInvalidarPNGFinal();
          dev2AplicarFondoBase($("dev2Preview"), DEV.f2);
        }
      }
    }
  })();
  return pendiente.promesa;
}

function dev2MarcarFondoManual(){
  DEV.f2.paletaManual = true;
  devInvalidarPNGFinal();
}

function dev2DibujarFoto(ctx, foto, w, h){
  const {imagen, recorte} = foto;
  const st = DEV.f2, nivel = st.gradienteForma === "suavizado" ? st.difuminacion : 0;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (!nivel) {
    dibujarFotoFondo(ctx, imagen, w, h, recorte);
  } else {
    if (dev2MuestraFoto?.imagen !== imagen || dev2MuestraFoto.recorte !== recorte ||
        dev2MuestraFoto.nivel !== nivel) {
      dev2MuestraFoto = {imagen, recorte, nivel, canvas: crearFotoDifuminada(imagen, recorte, nivel)};
    }
    if (nivel < 8) {
      dibujarFotoFondo(ctx, imagen, w, h, recorte);
      ctx.globalAlpha *= nivel / 8;
    }
    ctx.drawImage(dev2MuestraFoto.canvas, 0, 0, w, h);
    ctx.globalAlpha = Math.min(.74, nivel * .014);
    ctx.fillStyle = st.fondoColor;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function dev2AplicarFondoBase(el, st){
  if (!el) return;
  dev2ActualizarPaletaFoto();
  const foto = dev2FotoElegida(), soloFoto = foto && st.gradienteForma === "suavizado";
  const tieneMezcla = st.usarColor2 && !soloFoto;
  const canvas = $("dev2FotoFondo");

  if (canvas) {
    canvas.hidden = !foto;
    if (foto) {
      canvas.style.opacity = soloFoto ? "1" : String(DEV2_OPACIDAD_FOTO_CON_EFECTO);
      const clave = [dev2FondoOriginal?.origen, foto.giro, foto.horizontal, foto.vertical, foto.recorte, st.gradienteForma, st.difuminacion, st.fondoColor];
      const sello = JSON.stringify(clave);
      if (canvas.dataset.fondo !== sello) {
        canvas.width = 540;
        canvas.height = 420;
        dev2DibujarFoto(canvas.getContext("2d"), foto, canvas.width, canvas.height);
        canvas.dataset.fondo = sello;
      }
    }
  }

  el.style.backgroundColor = soloFoto ? "#ffffff" : st.fondoColor;
  el.style.backgroundImage = tieneMezcla ? dev2GradienteCSS(el, st) : "none";
  el.style.backgroundSize = tieneMezcla && st.gradienteForma === "manchas"
    ? "125% 125%, 125% 125%, 130% 130%, 130% 130%, 135% 135%, cover"
    : "100% 100%";
  el.style.backgroundPosition = "center";
  el.style.backgroundRepeat = "no-repeat";
}

function dev2SyncPickrHost(hostId, hex){
  const host = $(hostId);
  const color = devHexSeguro(hex) || "#ffffff";

  if (!host) return;

  // ✅ Solo pintamos visualmente el botón.
  // NO usamos host._pickr.setColor() porque dispara eventos internos
  // y puede generar loop infinito con devRenderFase/dev2ActualizarPanelUI.
  host.style.setProperty("--pickr-color", color);
  host.style.background = color;
  host.style.backgroundColor = color;
}

function dev2InputColorFondo(indice){
  if (indice === 2) return $("dev2GradColor2");
  if (indice === 3) return $("dev2GradColor3");
  if (indice === 4) return $("dev2GradColor4");
  return $("dev2Fondo");
}

function dev2HostColorFondo(indice){
  if (indice === 2) return $("dev2GradColor2Host");
  if (indice === 3) return $("dev2GradColor3Host");
  if (indice === 4) return $("dev2GradColor4Host");
  return $("dev2FondoHost");
}

function dev2SetColorFondo(indice, hex){
  dev2MarcarFondoManual();
  const color = devHexSeguro(hex) || "#ffffff";

  if (indice === 2) {
    DEV.f2.usarColor2 = true;
    DEV.f2.gradienteColor2 = color;
  } else if (indice === 3) {
    DEV.f2.usarColor2 = true;
    DEV.f2.usarColor3 = true;
    DEV.f2.gradienteColor3 = color;
  } else if (indice === 4) {
    DEV.f2.usarColor2 = DEV.f2.usarColor3 = DEV.f2.usarColor4 = true;
    DEV.f2.gradienteColor4 = color;
  } else {
    DEV.f2.fondoColor = color;
  }

  DEV.f2.userChanged = true;

  const inp = dev2InputColorFondo(indice);
  if (inp) inp.value = color;

  const host=dev2HostColorFondo(indice);
  if(host)dev2SyncPickrHost(host.id,color);

  dev2ActualizarPanelUI();
  devRenderFase(2);
}

function dev2AsegurarBotonColor2(){
  if ($("dev2BtnColor2")) return;

  const host1 = $("dev2FondoHost");
  if (!host1) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "dev2BtnColor2";
  btn.className = "dev2-mas-color";
  btn.title = "Agregar segundo color";
  btn.innerHTML = `<i class="fa-solid fa-plus"></i>`;

  btn.onclick = () => {
    dev2MarcarFondoManual();
    DEV.f2.usarColor2 = true;
    DEV.f2.userChanged = true;
    dev2ActualizarPanelUI();
    devRenderFase(2);
  };

  host1.insertAdjacentElement("afterend", btn);
}

const DEV2_EFECTOS_FONDO = [
  ["suavizado", "Mismo fondo difuminado"],
  ["manchas-suaves", "Manchas suaves"],
  ...efectosPaleta,
  ["rombo", "Rombo suave"],
  ["manchas", "Manchas"]
];
const DEV2_ICONOS_FONDO = {
  suavizado:"fa-image", "manchas-suaves":"fa-cloud", manchas:"fa-braille", vertical:"fa-arrows-up-down",
  horizontal:"fa-arrows-left-right", diagonal:"fa-arrow-down", reverse:"fa-arrow-down",
  radial:"fa-circle-dot", corner:"fa-location-dot", conic:"fa-fan", mesh:"fa-grip",
  bands:"fa-bars", checker:"fa-table-cells-large", rombo:"fa-diamond"
};

function dev2SincronizarSelectorFondo(){
  const st = DEV.f2, efecto = st.gradienteForma;
  const selector = $("dev2SelectorFondo");
  if (!selector) return;
  const summary = selector.querySelector("summary");
  summary.dataset.efecto = efecto;
  $("dev2EfectoIcono").className = "fa-solid " + DEV2_ICONOS_FONDO[efecto];
  $("dev2EfectoNombre").textContent = DEV2_EFECTOS_FONDO.find(([id]) => id === efecto)?.[1] || "Vertical";
  for (const opcion of $("dev2EfectosLista").children) {
    opcion.setAttribute("aria-pressed", String(opcion.dataset.efecto === efecto));
  }

  $("dev2DifuminacionFila").hidden = efecto !== "suavizado";
  const difuminacion = $("dev2Difuminacion");
  difuminacion.value = st.difuminacion;
  $("dev2DifuminacionValor").value = st.difuminacion + "%";
  const origen = devFondoParaCuentagotas(), recorte = dev2RecorteActual();
  const boton = $("dev2BtnRecorteFondo");
  boton.disabled = !origen || dev2FondoOriginal?.origen !== origen;
  difuminacion.disabled = boton.disabled;
  boton.classList.toggle("activo", !!recorte || !!dev2GiroActual() || Object.values(dev2VolteosActuales()).some(Boolean));
  boton.title = "Recortar, girar o voltear fondo de fase 2";
  boton.setAttribute("aria-label", boton.title);

  const estado = $("dev2EstadoFotoFondo");
  estado.hidden = efecto !== "suavizado" || !dev2ErrorFoto;
  estado.textContent = estado.hidden ? "" : "No se pudo cargar la foto. Elegí otro fondo en la fase 1.";
}

function dev2AsegurarOpcionesPaleta(){
  const selector = $("dev2SelectorFondo"), lista = $("dev2EfectosLista");
  if (!selector || lista.children.length) return;
  const summary = selector.querySelector("summary");
  for (const [id, nombre] of DEV2_EFECTOS_FONDO) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.dataset.efecto = id;
    boton.innerHTML = `<i class="fa-solid ${DEV2_ICONOS_FONDO[id]}" aria-hidden="true"></i>`;
    boton.append(nombre);
    lista.append(boton);
  }
  lista.addEventListener("click", event => {
    const opcion = event.target.closest("button[data-efecto]");
    if (!opcion) return;
    const st = DEV.f2;
    st.gradienteForma = opcion.dataset.efecto;
    if (st.gradienteForma !== "suavizado") st.usarColor2 = true;
    selector.open = false;
    summary.focus({preventScroll:true});
    devInvalidarPNGFinal();
    dev2ActualizarPanelUI();
    dev2AplicarFondoBase($("dev2Preview"), st);
    if (st.gradienteForma === "suavizado") void dev2PrepararFotoFondo();
  });
  selector.addEventListener("keydown", event => {
    if (event.key === "Escape" && selector.open) {
      event.preventDefault();
      event.stopPropagation();
      selector.open = false;
      summary.focus();
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const opciones = Array.from(lista.children);
    const anterior = opciones.indexOf(document.activeElement);
    const paso = event.key === "ArrowDown" ? 1 : -1;
    const siguiente = anterior < 0 ? lista.querySelector('[aria-pressed="true"]')
      : opciones[(anterior + paso + opciones.length) % opciones.length];
    selector.open = true;
    siguiente?.focus();
  });
  document.addEventListener("pointerdown", event => {
    if (selector.open && !selector.contains(event.target)) selector.open = false;
  });

  let redibujar = 0;
  $("dev2Difuminacion").addEventListener("input", event => {
    DEV.f2.difuminacion = Number(event.target.value);
    $("dev2DifuminacionValor").value = DEV.f2.difuminacion + "%";
    devInvalidarPNGFinal();
    if (redibujar) return;
    redibujar = requestAnimationFrame(() => {
      redibujar = 0;
      dev2AplicarFondoBase($("dev2Preview"), DEV.f2);
    });
  });
  dev2EnlazarRecorteFondo();
}

function dev2EnlazarRecorteFondo(){
  const dialogo = $("dev2RecorteDialogo"), foto = $("dev2RecorteFoto");
  const imagen = $("dev2RecorteImagen"), marco = $("dev2RecorteMarco");
  const tamano = $("dev2RecorteTamano");
  let edicion = null, arrastre = null;
  const limitar = (valor, lado) => Math.max(0, Math.min(1 - lado, valor));

  function dibujarFoto(){
    const original = dev2TransformarFoto(dev2FondoOriginal.imagen,edicion.giro,edicion.horizontal,edicion.vertical);
    const w = original.naturalWidth || original.width, h = original.naturalHeight || original.height;
    const factor = Math.min(1, 960 / Math.max(w, h));
    foto.width = Math.max(1, Math.round(w * factor)); foto.height = Math.max(1, Math.round(h * factor));
    foto.getContext('2d').drawImage(original, 0, 0, foto.width, foto.height);
    $("dev2RecorteGiro").textContent = (edicion.giro * 90) + '°';
    $("dev2VoltearH").setAttribute("aria-pressed",String(edicion.horizontal));$("dev2VoltearV").setAttribute("aria-pressed",String(edicion.vertical));
    return original;
  }

  function girar(sentido){
    if (!edicion) return;
    const r = edicion.rectangulo, factor = Number(tamano.value) / 100;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    edicion.giro = (edicion.giro + sentido + 4) % 4;
    [edicion.horizontal,edicion.vertical]=[edicion.vertical,edicion.horizontal];
    edicion.limite = encuadrarFondo(dibujarFoto(), 9 / 7);
    r.w = edicion.limite.w * factor; r.h = edicion.limite.h * factor;
    mover((sentido > 0 ? 1 - cy : cy) - r.w / 2, (sentido > 0 ? cx : 1 - cx) - r.h / 2);
  }
  $("dev2GirarIzquierda").addEventListener('click', () => girar(-1));
  $("dev2GirarDerecha").addEventListener('click', () => girar(1));

  function voltear(eje){if(!edicion)return;const r=edicion.rectangulo;edicion[eje]=!edicion[eje];dibujarFoto();mover(eje==="horizontal"?1-r.x-r.w:r.x,eje==="vertical"?1-r.y-r.h:r.y);}
  $("dev2VoltearH").onclick=()=>voltear("horizontal");$("dev2VoltearV").onclick=()=>voltear("vertical");

  function mover(x, y){
    const r = edicion.rectangulo;
    r.x = limitar(x, r.w);
    r.y = limitar(y, r.h);
    marco.style.left = r.x * 100 + "%";
    marco.style.top = r.y * 100 + "%";
    marco.style.width = r.w * 100 + "%";
    marco.style.height = r.h * 100 + "%";
  }

  $("dev2BtnRecorteFondo").addEventListener("click", () => {
    const fuente = dev2FondoOriginal;
    if (!fuente || fuente.origen !== devFondoParaCuentagotas() || dialogo.open) return;
    const giro = dev2GiroActual();
    const {horizontal,vertical}=dev2VolteosActuales();
    const limite = encuadrarFondo(dev2TransformarFoto(fuente.imagen,giro,horizontal,vertical), 9 / 7);
    const previo = dev2RecorteActual();
    edicion = {origen: fuente.origen, giro,horizontal,vertical, limite, rectangulo: {...(previo || limite)}};
    const r = edicion.rectangulo;
    tamano.value = Math.round(r.w / limite.w * 100);
    dibujarFoto();
    mover(r.x, r.y);
    dialogo.showModal();
  });
  dialogo.addEventListener("close", () => {
    edicion = arrastre = null;
    foto.width = foto.height = 0;
  });

  tamano.addEventListener("input", () => {
    if (!edicion) return;
    const r = edicion.rectangulo, factor = Number(tamano.value) / 100;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    r.w = edicion.limite.w * factor;
    r.h = edicion.limite.h * factor;
    mover(cx - r.w / 2, cy - r.h / 2);
  });

  function punto(event){
    const caja = imagen.getBoundingClientRect();
    return {x: (event.clientX - caja.left) / caja.width, y: (event.clientY - caja.top) / caja.height};
  }
  imagen.addEventListener("pointerdown", event => {
    if (!edicion || arrastre || event.button !== 0) return;
    const p = punto(event), r = edicion.rectangulo;
    if (event.target !== marco) mover(p.x - r.w / 2, p.y - r.h / 2);
    arrastre = {id:event.pointerId, dx:p.x - r.x, dy:p.y - r.y};
    imagen.setPointerCapture(event.pointerId);
  });
  imagen.addEventListener("pointermove", event => {
    if (!arrastre || arrastre.id !== event.pointerId) return;
    const p = punto(event);
    mover(p.x - arrastre.dx, p.y - arrastre.dy);
  });
  imagen.addEventListener("lostpointercapture", () => {arrastre = null;});
  marco.addEventListener("keydown", event => {
    const paso = event.shiftKey ? .05 : .01;
    const teclas = {ArrowLeft:[-paso, 0], ArrowRight:[paso, 0], ArrowUp:[0, -paso], ArrowDown:[0, paso]};
    const delta = teclas[event.key];
    if (!edicion || !delta) return;
    event.preventDefault();
    const r = edicion.rectangulo;
    mover(r.x + delta[0], r.y + delta[1]);
  });

  function aplicar(conRecorte){
    if (!edicion || edicion.origen !== devFondoParaCuentagotas()) return;
    DEV.f2.recorteFondo = {origen: edicion.origen, giro: edicion.giro,horizontal:edicion.horizontal,vertical:edicion.vertical,
      rectangulo: conRecorte ? {...edicion.rectangulo} : null};
    dialogo.close();
    dev2SincronizarSelectorFondo();
    devInvalidarPNGFinal();
    dev2AplicarFondoBase($("dev2Preview"), DEV.f2);
  }
  $("dev2AplicarRecorte").addEventListener("click", () => aplicar(true));
  $("dev2RecorteCompleto").addEventListener("click", () => aplicar(false));
}

function dev2OpcionesColorFondo(indice){
  return {
    titulo: "Color de fondo",
    fondo: devFondoParaCuentagotas(),
    tomarColor: () => window.devAbrirCuentagotasF2(indice)
  };
}

window.dev2AbrirOpcionesColorFondo = function(indice = 1){
  abrirOpcionesColorEditor(dev2HostColorFondo(indice), dev2OpcionesColorFondo(indice));
};

function dev2InterceptarHostsColorFondo(){
  for (const indice of [1, 2, 3, 4]) {
    montarOpcionesColorEditor(dev2HostColorFondo(indice), () => dev2OpcionesColorFondo(indice));
  }
}

function devMostrarSubrayadoDev(){
  if (!$("devUnderlineStyle")) {
    const style = document.createElement("style");
    style.id = "devUnderlineStyle";
    style.textContent = `
      #modalDevFase1 #dev1Under,#modalDevFase2 #dev2Under{
        flex:0 0 38px!important;width:38px!important;min-width:38px!important;max-width:38px!important;
        height:38px!important;min-height:38px!important;max-height:38px!important;
        margin:0!important;padding:0!important;border:none!important;border-radius:10px!important;outline:none!important;
        display:inline-flex!important;align-items:center!important;justify-content:center!important;
        background:var(--ui-azul-claro)!important;color:#000!important;font-family:inherit!important;
        font-size:14px!important;font-weight:700!important;line-height:1!important;box-shadow:none!important;cursor:pointer!important;
      }
      #modalDevFase1 #dev1Under.activo,#modalDevFase2 #dev2Under.activo{
        background:var(--ui-azul-hover)!important;color:#fff!important;border:none!important;box-shadow:none!important;
      }`;
    document.head.appendChild(style);
  }
  [1, 2].forEach(fase => {
    const btn = $(`dev${fase}Under`);
    if (btn) {
      btn.style.setProperty('display', 'inline-flex', 'important');
      btn.removeAttribute('aria-hidden');
    }
  });
}

function devCompactarFilaTextoFase1(){
  const modal = $("modalDevFase1");
  if (!modal) return;

  const btnFuentes = $("dev1BtnFuentes");
  const btnAa = $("dev1Upper");
  const btnB = $("dev1Bold");
  const btnI = $("dev1Italic");
  const colorHost = $("dev1ColorHost");
  const outlineHost = $("dev1OutlineColorHost");

  if (!btnFuentes || !btnAa || !btnB || !btnI || !colorHost || !outlineHost) return;

  let fila = $("dev1FilaTextoCompacta");

  if (!fila) {
    fila = document.createElement("div");
    fila.id = "dev1FilaTextoCompacta";
    fila.className = "dev-fila-texto-compacta";

    const ref =
      btnFuentes.closest(".dev-row") ||
      btnFuentes.parentElement;

    ref?.insertAdjacentElement("beforebegin", fila);
  }

  fila.appendChild(btnFuentes);
  fila.appendChild(btnAa);
  fila.appendChild(btnB);
  fila.appendChild(btnI);
  if ($("dev1Under")) fila.appendChild($("dev1Under"));
  fila.appendChild(colorHost);
  fila.appendChild(outlineHost);

  devMostrarSubrayadoDev();
}

function dev2CompactarFilaTexto(){
  const modal = $("modalDevFase2");
  if (!modal) return;

  const btnFuentes = $("dev2BtnFuentes");
  const inputTam = $("dev2Tamano");

  if (!btnFuentes || !inputTam) return;

  const botones = Array.from(modal.querySelectorAll("button"));

  const btnMenos = botones.find(b =>
    /devCambiarTamano\s*\(\s*2\s*,\s*-1\s*\)/.test(b.getAttribute("onclick") || "")
  );

  const btnMas = botones.find(b =>
    /devCambiarTamano\s*\(\s*2\s*,\s*1\s*\)/.test(b.getAttribute("onclick") || "")
  );

  if (!btnMenos || !btnMas) return;

  let fila = $("dev2FilaFuenteTamano");

  if (!fila) {
    fila = document.createElement("div");
    fila.id = "dev2FilaFuenteTamano";
    fila.className = "dev2-fila-fuente-tamano";

    const ref = btnFuentes.closest(".dev-row") || btnFuentes.parentElement;
    ref?.insertAdjacentElement("beforebegin", fila);
  }

  fila.appendChild(btnFuentes);
  fila.appendChild(btnMenos);
  fila.appendChild(inputTam);
  fila.appendChild(btnMas);
   devMostrarSubrayadoDev();
}

function dev2AsegurarSlidersAdorno(){
  const tam=$("dev2AdornoTamano");
  if(tam)tam.closest('.dev2-slider-row,.dev-row,label')?.style.setProperty('display','none');
  let op=$("dev2AdornoOpacidad");
  if(!op){
    const row=document.createElement("label");row.className="dev2-slider-row";row.title="Opacidad del adorno";
    row.innerHTML='<i class="fa-solid fa-circle-half-stroke"></i>';
    op=document.createElement("input");op.id="dev2AdornoOpacidad";op.type="range";op.min="0";op.max="1";op.step=".01";op.value=String(DEV.f2.adornoOpacidad??1);op.className="dev2-slider-mini";op.setAttribute('aria-label','Opacidad del adorno');row.appendChild(op);$("dev2PaneAdorno")?.appendChild(row);
  }
  if(!op.dataset.devAdornoReady){op.dataset.devAdornoReady="1";op.addEventListener("input",()=>{DEV.f2.adornoOpacidad=Number(op.value);dev2ActualizarAdorno();devInvalidarPNGFinal();});}
}

function dev2AsegurarControlesTextura(){
  montarControlesTextura($("dev2TexturaOp"), {
    ajuste: DEV.f2.texturaAjuste,
    escala: DEV.f2.texturaEscala,
    activa: !!DEV.f2.texturaActiva,
    opacidad: opacidadTexturaActiva(DEV.f2),
    onOpacidad: valor => {
      ajustarOpacidadTextura(DEV.f2, valor);
      devCambiarTexturas();
    },
    onChange: ({ajuste, escala}) => {
      DEV.f2.texturaAjuste=ajuste; DEV.f2.texturaEscala=escala;
      devCambiarTexturas();
    }
  });
}

function dev2ActualizarPanelUI(){
  const st = DEV.f2;
  dev2SincronizarIluminacion();
  const tab = ["fondo", "textura", "adorno"].includes(st.tabActiva)
    ? st.tabActiva
    : "fondo";

dev2AsegurarBotonColor2();
dev2AsegurarOpcionesPaleta();
dev2InterceptarHostsColorFondo();
dev2CompactarFilaTexto();
dev2AsegurarSlidersAdorno();
dev2AsegurarControlesTextura();
activarAdorno($("dev2Preview"),tab==="adorno");

  ["fondo", "textura", "adorno"].forEach(nombre => {
    const btn = $(`dev2Tab${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`);
    const pane = $(`dev2Pane${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`);

    if (btn) btn.classList.toggle("activo", tab === nombre);
    if (pane) pane.classList.toggle("activo", tab === nombre);
  });

  const host2 = $("dev2GradColor2Host");
  if (host2) {
    host2.style.display = st.usarColor2 ? "inline-flex" : "none";
  }

  const inp2 = $("dev2GradColor2");
  if (inp2) {
    inp2.style.display = "none";
  }

  const btnColor2 = $("dev2BtnColor2");
  if (btnColor2) {
    btnColor2.style.display = st.usarColor2 ? "none" : "inline-flex";
    btnColor2.title = "Agregar segundo color";
  }

  const color3Wrap = $("dev2Color3Wrap");
  if (color3Wrap) {
    color3Wrap.style.display = st.usarColor2 && st.usarColor3
      ? "inline-flex"
      : "none";
  }

  const color4Wrap = $("dev2Color4Wrap");
  const btnAgregar = $("dev2BtnAgregarColor");
  const btnQuitar = $("dev2BtnQuitarColor");
  if(color4Wrap)color4Wrap.style.display=st.usarColor3&&st.usarColor4?"inline-flex":"none";
  if(btnAgregar){
    btnAgregar.style.display=st.usarColor2&&!st.usarColor4?"inline-flex":"none";
    btnAgregar.title=st.usarColor3?"Agregar cuarto color":"Agregar tercer color";
    btnAgregar.setAttribute("aria-label",btnAgregar.title);
  }
  if(btnQuitar)btnQuitar.style.display=st.usarColor2?"inline-flex":"none";

  dev2SincronizarSelectorFondo();

  dev2SyncPickrHost("dev2FondoHost", st.fondoColor || "#ffffff");
  dev2SyncPickrHost("dev2GradColor2Host", st.gradienteColor2 || "#d1eeff");
  dev2SyncPickrHost("dev2GradColor3Host", st.gradienteColor3 || "#a6d0ff");
  dev2SyncPickrHost("dev2GradColor4Host", st.gradienteColor4 || cuartoColorPaleta);
}

window.dev2MostrarTab = function(tab){
  DEV.f2.tabActiva = ["fondo", "textura", "adorno"].includes(tab) ? tab : "fondo";
  dev2ActualizarPanelUI();
};

window.dev2AgregarColorFondo = function(){
  dev2MarcarFondoManual();
  if(!DEV.f2.usarColor3)DEV.f2.usarColor3=true;
  else DEV.f2.usarColor4=true;
  DEV.f2.userChanged=true;
  dev2ActualizarPanelUI();
  devRenderFase(2);
};

window.dev2QuitarColorFondo = function(){
  dev2MarcarFondoManual();
  if(DEV.f2.usarColor4)DEV.f2.usarColor4=false;
  else if(DEV.f2.usarColor3)DEV.f2.usarColor3=false;
  else DEV.f2.usarColor2=false;
  DEV.f2.userChanged=true;
  dev2ActualizarPanelUI();
  devRenderFase(2);
};

function devRenderFase(fase){
  restaurarControlesTexto($(`dev${fase}Preview`));
  if (fase === 1) {
    devEnsureBotonCuentagotasWrapperF1();

    const p = $("dev1Preview");
    const w = $("dev1TextoWrapper");
    const t = $("dev1Texto");
    const b = $("dev1TextoBack");
    if (!p || !w || !t || !b) return;

    const st = DEV.f1;
    devSincronizarEfectoFase1();

    const sc = scalePreviewF1();
    t.innerHTML = buildFase1HTML(st.size, sc);

    if (b) b.style.display = "none";

    const fondoUsable = st.fondoBlob || st.fondoUrl;
    p.style.backgroundImage = fondoUsable ? `url("${fondoUsable}")` : "none";
    p.style.backgroundSize = "cover";
    p.style.backgroundPosition = "center";
    p.style.backgroundColor = fondoUsable ? "transparent" : "#ffffff";

t.style.fontFamily = st.fuente;
t.style.color = st.color;

const outline1 = devGetOutlineColor(1, st.color);

const outlineScale1 = Math.max(0.55, sc * 1.25);

t.style.textShadow = devSombrasTexto(1, st.color, outlineScale1, outline1);
t.style.webkitTextStroke = `${Math.max(0.35, 0.78 * sc).toFixed(2)}px ${outline1}`;
t.style.paintOrder = "stroke fill";
applyFase1WrapperLook(w, st, sc);

applyTextStylesToOne(t, st);
devSyncStyleButtons(1);
devCompactarFilaTextoFase1();
devAplicarEditorTexto(1, p, true);
return;
  }

if (fase === 2) {
  devEnsureBotonCuentagotasF2();

  const p = $("dev2Preview");
  const w = $("dev2TextoWrapper");
  const t = $("dev2Texto");
  const b = $("dev2TextoBack");
  if (!p || !w || !t || !b) return;

  const st = DEV.f2;

  p.style.border='0';
  dev2ObservarPreview(p);
  const sc2 = scalePreviewF2();
  const pxPreview = Math.max(1, st.size * sc2);

  dev2ActualizarTexturas(p);
  const baseInset=16*sc2;
  w.style.inset=baseInset+"px";

  t.innerHTML = buildFase2HTML(pxPreview, sc2);

  if (b) b.style.display = "none";

  // =========================
  // base del preview
  // =========================
  p.style.position = "relative";
dev2AplicarFondoBase(p, st);
p.style.backgroundBlendMode = "normal";
// ✅ No llamar dev2ActualizarPanelUI() desde el render.
// El panel se actualiza cuando cambia una opción o al entrar a fase 2.

  // =========================
  // textura en capa separada
  // =========================
  // =========================
  // texto arriba de todo
  // =========================
  w.style.position = "absolute";
  w.style.zIndex = "3";
  w.style.backgroundColor = "transparent";

t.style.fontFamily = st.fuente;
t.style.color = st.color;

const outline2 = devGetOutlineColor(2, st.color);

const outlineScale2 = Math.max(0.55, sc2 * 1.25);

t.style.textShadow = devSombrasTexto(2, st.color, outlineScale2, outline2);
t.style.webkitTextStroke = `${Math.max(0.38, 0.72 * sc2).toFixed(2)}px ${outline2}`;
t.style.paintOrder = "stroke fill";

  applyTextStylesToOne(t, st);
  devSyncStyleButtons(2);
  dev2ActualizarAdorno();
  return;
}
}

function devSetLoadingFase3(on, msg){
  const box = $("devF3Loading");
  const previewBox = $("devF3PreviewBox");

  if (box) {
    box.style.display = on ? "block" : "none";
    if (msg) box.textContent = msg;
  }

  if (previewBox) {
    previewBox.style.display = on ? "none" : "block";
  }
}

let DEV_F3_T0 = 0;

function devF3IniciarCronometro(){
  DEV_F3_T0 = performance?.now ? performance.now() : Date.now();
}

function devF3Estado(texto){
  const ahora = performance?.now ? performance.now() : Date.now();
  const seg = DEV_F3_T0 ? Math.max(0, (ahora - DEV_F3_T0) / 1000) : 0;
  devSetLoadingFase3(true, `⏳ ${texto}${DEV_F3_T0 ? ` · ${seg.toFixed(1)} s` : ""}`);
}

function roundedRectPath(ctx, x, y, w, h, r){
  const rr = Math.max(0, Math.min(r, w/2, h/2));
  ctx.beginPath();
  ctx.moveTo(x+rr, y);
  ctx.arcTo(x+w, y,   x+w, y+h, rr);
  ctx.arcTo(x+w, y+h, x,   y+h, rr);
  ctx.arcTo(x,   y+h, x,   y,   rr);
  ctx.arcTo(x,   y,   x+w, y,   rr);
  ctx.closePath();
}

function makeRoundedCanvas(srcCanvas, radius){
  const out = document.createElement("canvas");
  out.width = srcCanvas.width;
  out.height = srcCanvas.height;

  const octx = out.getContext("2d");
  octx.clearRect(0,0,out.width,out.height);

  octx.save();
  roundedRectPath(octx, 0, 0, out.width, out.height, radius);
  octx.clip();
  octx.drawImage(srcCanvas, 0, 0);
  octx.restore();

  return out;
}

/* =========================================================
   8) FINAL 9:16 — CAPTURA REAL (COMO BIBLIA)
   ========================================================= */
function setFinalCanvasDisabled(disabled){
  ["devBtnDescargar","devBtnCompartir","devBtnPanelToggle","devBtnIglesia"].forEach(id=>{
    const b = $(id);
    if (b) b.disabled = disabled;
  });

  const fin = $("devBtnFinalizar");
  if (fin) fin.disabled = (!!DEV.requiereAudio && disabled);
}

function devSetFinalButtons(enabled){
  setFinalCanvasDisabled(!enabled);
}

function devRgba(hex, alpha = 1){
  const { r, g, b } = hexToRgb(hex || "#ffffff");
  const a = Math.max(0, Math.min(1, Number(alpha)));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

async function devEsperarImagenesNodo(root, timeoutMs = 5000){
  if (!root) return;

  const imgs = Array.from(root.querySelectorAll("img"));
  if (!imgs.length) return;

  await Promise.all(imgs.map(img => {
    if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      return Promise.resolve();
    }

    return new Promise(resolve => {
      let terminado = false;

      const fin = () => {
        if (terminado) return;
        terminado = true;
        resolve();
      };

      img.addEventListener("load", fin, { once:true });
      img.addEventListener("error", fin, { once:true });
      setTimeout(fin, timeoutMs);
    });
  }));
}

function devDibujarUnionSuaveFinal(ctx, W, y, fondoFase2){
  suavizarUnionFondos(ctx, fondoFase2, {ancho:W, corte:y, alto:22*W/1080});
}


// ============================================================
// ✅ FASE 1 FINAL: RESALTADO POR RENGLÓN IGUAL AL PREVIEW
// ============================================================
function devPrepararResaltadoF1ParaCaptura(nodeF1) {
  if (!nodeF1 || DEV.f1.efectoTexto === "luz") return () => {};

  const spans = Array.from(
    nodeF1.querySelectorAll(
      ".dev-f1-resaltado-lineas, .va-rich-highlight"
    )
  ).filter(span => span.closest('[data-va-editor-block]')?.style.visibility !== 'hidden');

  if (!spans.length) return () => {};

  const nodeRect =
    nodeF1.getBoundingClientRect();

  const overlay =
    document.createElement("div");

  overlay.className =
    "dev-f1-resaltado-captura";

  Object.assign(
    overlay.style,
    {
      position: "absolute",
      inset: "0",
      zIndex: "0",
      pointerEvents: "none",
      overflow: "visible"
    }
  );

  const restaurar = [];

  spans.forEach(span => {
    const color =
      String(
        span.dataset.devF1Color || getComputedStyle(span).getPropertyValue("--va-rich-highlight-color") || ""
      ).trim();

    const spread =
      Math.max(
        0,
        Number(
          span.dataset.devF1Spread || parseFloat(getComputedStyle(span).getPropertyValue("--va-rich-highlight-spread")) || 4
        ) || 4
      );

    restaurar.push({
      span,
      background:
        span.style.background,
      backgroundColor:
        span.style.backgroundColor,
      boxShadow:
        span.style.boxShadow
    });

    let rects = [];

    try {
      const range =
        document.createRange();

      range.selectNodeContents(span);

      rects =
        Array.from(
          range.getClientRects()
        ).filter(
          r =>
            r.width > 0 &&
            r.height > 0
        );

      range.detach?.();
    } catch (e) {}

    if (!rects.length) {
      const r =
        span.getBoundingClientRect();

      if (
        r.width > 0 &&
        r.height > 0
      ) {
        rects = [r];
      }
    }

    rects.forEach(r => {
      const pill =
        document.createElement("div");

      Object.assign(
        pill.style,
        {
          position: "absolute",
          left:
            `${
              r.left -
              nodeRect.left -
              spread
            }px`,
          top:
            `${
              r.top -
              nodeRect.top
            }px`,
          width:
            `${
              r.width +
              (spread * 2)
            }px`,
          height:
            `${r.height}px`,
          borderRadius:
            "999px",
          background:
            color,
          boxShadow:
            "none",
          margin: "0",
          padding: "0"
        }
      );

      overlay.appendChild(pill);
    });

    /*
      Durante html2canvas apagamos únicamente
      el fondo CSS del span.
      El texto, tamaño, contorno y posición NO cambian.
    */
    span.style.background =
      "transparent";
    span.style.backgroundColor =
      "transparent";
    span.style.boxShadow =
      "none";
  });

  /*
    El texto ya está dentro de un wrapper.
    Lo ponemos por encima de las cápsulas
    sin modificar su geometría.
  */
  const hijos =
    Array.from(nodeF1.children);

  hijos.forEach(hijo => {
    if (
      hijo !== overlay &&
      !hijo.style.zIndex
    ) {
      hijo.style.zIndex = "1";
    }
  });

  nodeF1.prepend(overlay);

  return () => {
    restaurar.forEach(item => {
      item.span.style.background =
        item.background;

      item.span.style.backgroundColor =
        item.backgroundColor;

      item.span.style.boxShadow =
        item.boxShadow;
    });

    overlay.remove();
  };
}

function devLiberarRecursosOCRParaFase3(){
  // La imagen original del celular puede ocupar decenas de MB decodificada.
  // En Fase 3 ya no se necesita: el texto y la preview recortada ya están listos.
  try {
    if (DEV.ctx && DEV.canvas) {
      DEV.ctx.clearRect(0, 0, DEV.canvas.width, DEV.canvas.height);
    }
  } catch {}

  DEV.img = null;
  DEV.crop = null;
  DEV.start = null;
  DEV.drawing = false;
  DEV.recortando = false;

  const inputImg = $("devImg");
  if (inputImg) {
    try { inputImg.value = ""; } catch {}
  }
}

async function devEsperarFuentesFase3(timeoutMs = 1500){
  if (!document.fonts?.ready) return;

  await Promise.race([
    document.fonts.ready.catch?.(() => {}) || document.fonts.ready,
    new Promise(resolve => setTimeout(resolve, timeoutMs))
  ]);
}

/* =========================================================
   APK: FASE 3 DIRECTA EN CANVAS (SIN html2canvas)
   =========================================================
   Objetivo:
   - salida normal 1080x1920 y descarga opcional 2160x3840;
   - replicar el diseño de Fase 1 + Fase 2;
   - evitar la rasterización DOM de html2canvas dentro de Android WebView;
   - mantener la ruta web/PWA anterior intacta.
*/
const DEV_CANVAS_IMG_CACHE = new Map();

function devCanvasFuente(st, px, weight){
  const italic = st?.style?.italic ? "italic " : "";
  const family = String(st?.fuente || "Roboto, sans-serif").trim();
  return `${italic}${weight} ${Math.max(1, Number(px) || 16)}px ${family}`;
}

function devCanvasTransformarTexto(texto, st){
  const s = String(texto || "");
  return st?.style?.upper ? s.toLocaleUpperCase("es") : s;
}

function devCanvasResolverUrlImagen(url, nombre = "recurso.png"){
  const src = String(url || "").trim();
  if (!src) return "";
  if (/^(blob:|data:)/i.test(src)) return src;
  return devUrlRecursoSeguro(src, nombre);
}

async function devCanvasCargarImagen(url, nombre = "recurso.png", timeoutMs = 6000){
  const src = devCanvasResolverUrlImagen(url, nombre);
  if (!src) return null;

  const existente = DEV_CANVAS_IMG_CACHE.get(src);
  if (existente?.complete && existente.naturalWidth > 0) return existente;

  const prom = existente instanceof Promise ? existente : new Promise((resolve, reject)=>{
    const img = new Image();
    if (!/^(blob:|data:)/i.test(src)) {
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
    }
    try { img.decoding = "async"; } catch {}

    let terminado = false;
    const timer = setTimeout(()=>{
      if (terminado) return;
      terminado = true;
      DEV_CANVAS_IMG_CACHE.delete(src);
      reject(new Error(`Tiempo agotado cargando ${nombre}`));
    }, Math.max(800, Number(timeoutMs) || 6000));

    img.onload = ()=>{
      if (terminado) return;
      terminado = true;
      clearTimeout(timer);
      DEV_CANVAS_IMG_CACHE.set(src, img);
      resolve(img);
    };

    img.onerror = ()=>{
      if (terminado) return;
      terminado = true;
      clearTimeout(timer);
      DEV_CANVAS_IMG_CACHE.delete(src);
      reject(new Error(`No pude cargar ${nombre}`));
    };

    img.src = src;
  });

  if (!(existente instanceof Promise)) DEV_CANVAS_IMG_CACHE.set(src, prom);
  return await prom;
}

function devCanvasDibujarCover(ctx, img, x, y, w, h){
  if (!ctx || !img || !img.naturalWidth || !img.naturalHeight) return;

  const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * sc;
  const dh = img.naturalHeight * sc;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function devCanvasDibujarContainBottom(ctx, img, x, y, w, h, alpha = 1){
  if (!ctx || !img || !img.naturalWidth || !img.naturalHeight) return;

  const sc = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * sc;
  const dh = img.naturalHeight * sc;
  const dx = x + (w - dw) / 2;
  const dy = y + h - dh;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, Number(alpha) || 0));
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function devCanvasPartirPalabra(ctx, palabra, maxW){
  const partes = [];
  let actual = "";

  for (const ch of String(palabra || "")) {
    const test = actual + ch;
    if (!actual || ctx.measureText(test).width <= maxW) {
      actual = test;
    } else {
      partes.push(actual);
      actual = ch;
    }
  }

  if (actual) partes.push(actual);
  return partes;
}

function devCanvasWrapTexto(ctx, texto, maxW){
  const bruto = String(texto || "").replace(/\r/g, "");
  const paras = bruto.split("\n");
  const lineas = [];

  paras.forEach((parrafo, pIndex)=>{
    const limpio = parrafo.trim();
    if (!limpio) {
      if (pIndex < paras.length - 1) lineas.push("");
      return;
    }

    // Split sólo por espacios comunes: los NBSP que usa Fase 2
    // mantienen unidas las últimas dos palabras, igual que en el DOM.
    const palabras = limpio.split(/ +/).filter(Boolean);
    let linea = "";

    palabras.forEach(palabra=>{
      const prueba = linea ? `${linea} ${palabra}` : palabra;
      if (ctx.measureText(prueba).width <= maxW) {
        linea = prueba;
        return;
      }

      if (linea) {
        lineas.push(linea);
        linea = "";
      }

      if (ctx.measureText(palabra).width <= maxW) {
        linea = palabra;
        return;
      }

      const trozos = devCanvasPartirPalabra(ctx, palabra, maxW);
      if (trozos.length) {
        trozos.slice(0, -1).forEach(x => lineas.push(x));
        linea = trozos[trozos.length - 1];
      }
    });

    if (linea) lineas.push(linea);
  });

  return lineas.length ? lineas : [""];
}

function devCanvasCapsula(ctx, cx, cy, anchoTexto, altoLinea, spread, color){
  if (!color || !anchoTexto) return;

  const h = Math.max(8, altoLinea * 0.92);
  const w = Math.max(h, anchoTexto + (Math.max(0, spread) * 2));
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.save();
  ctx.fillStyle = color;
  roundedRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.restore();
}

function devCanvasTextoConContorno(ctx, texto, x, y, cfg = {}){
  const {
    font,
    color = "#000000",
    outline = "#ffffff",
    shadowScale = 1,
    strokePx = 0.75,
    alpha = 1,
    highlightColor = "",
    highlightSpread = 0,
    lineHeight = 20
  } = cfg;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.globalAlpha = Math.max(0, Math.min(1, Number(alpha) || 0));

  const ancho = ctx.measureText(texto).width;
  if (highlightColor) {
    devCanvasCapsula(ctx, x, y, ancho, lineHeight, highlightSpread, highlightColor);
  }

  const s = Math.max(0.12, Number(shadowScale) || 1);
  const offsets = [
    [-3*s, 0], [3*s, 0], [0, -3*s], [0, 3*s],
    [-2*s, -2*s], [2*s, -2*s], [-2*s, 2*s], [2*s, 2*s]
  ];

  ctx.fillStyle = outline;
  ctx.shadowColor = outline;
  ctx.shadowBlur = 4 * s;
  offsets.forEach(([dx,dy]) => ctx.fillText(texto, x + dx, y + dy));

  ctx.shadowBlur = 0;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(0.1, Number(strokePx) || 0.1) * 2;
  ctx.strokeText(texto, x, y);

  ctx.fillStyle = color;
  ctx.fillText(texto, x, y);
  ctx.restore();
}

function devCanvasDibujarBloqueLineas(ctx, lineas, cfg){
  const {
    x,
    yTop,
    lineHeight,
    font,
    color,
    outline,
    shadowScale,
    strokePx,
    alpha = 1,
    highlightColor = "",
    highlightSpread = 0
  } = cfg;

  lineas.forEach((linea, i)=>{
    const cy = yTop + lineHeight * (i + 0.5);
    devCanvasTextoConContorno(ctx, linea, x, cy, {
      font, color, outline, shadowScale, strokePx, alpha,
      highlightColor, highlightSpread, lineHeight
    });
  });
}

function devCanvasDibujarFase1Texto(ctx){
  const p1 = DEV.p1;
  if (!p1) return;

  const st = DEV.f1;
  const wrapX = 1080 * 0.06;
  const wrapY = 1080 * 0.06;
  const wrapW = 1080 * 0.88;
  const wrapH = 1080 * 0.88;
  const cx = wrapX + wrapW / 2;

  const outline = devHexSeguro(st.outlineColor) || outlineColor(st.color || "#000000");
  const rgb = hexToRgb(st.opColor || "#000000");
  const op = Math.max(0, Math.min(1, Number(st.op ?? 0.35)));
  const highlight = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${op})`;
  const spread = 11;

  const texto = (s) => devCanvasTransformarTexto(s, st);
  const dibujarBase = (contenido, topPct, px, weight, alpha = 1, extraY = 0)=>{
    const font = devCanvasFuente(st, px, weight);
    ctx.font = font;
    const maxW = wrapW * 0.98;
    const lineH = px * 1.05;
    const lines = devCanvasWrapTexto(ctx, texto(contenido), maxW);
    devCanvasDibujarBloqueLineas(ctx, lines, {
      x: cx,
      yTop: wrapY + (wrapH * topPct / 100) + extraY,
      lineHeight: lineH,
      font,
      color: st.color || "#000000",
      outline,
      shadowScale: 2.15,
      strokePx: 0.72 * 2.15,
      alpha,
      highlightColor: highlight,
      highlightSpread: spread
    });
  };

  dibujarBase("DEVOCIONAL", -0.68, 44, 700);
  dibujarBase(p1.fecha || "", 5.05, 32, 550, 0.95);

  devDibujarEditorCanvas(ctx, 1);

  dibujarBase(p1.iglesia || "", 92.48, 34, 700, 1, 24);
  dibujarBase(p1.direccion || "", 95.98, 34, 700, 1, 27);
}


function devCanvasManchaEliptica(ctx, cx, cy, rx, ry, stops){
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(Math.max(1, rx), Math.max(1, ry));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  stops.forEach(([pos, color]) => g.addColorStop(pos, color));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function devCanvasUrlDesdeCssUrl(cssUrl){
  const s = String(cssUrl || "").trim();
  const m = s.match(/^url\(["']?(.*?)["']?\)$/s);
  return m ? m[1] : s;
}

function devCanvasDibujarFondoF2(ctx, w, h, romboImg){
  const foto = dev2FotoElegida();
  if (foto && DEV.f2.gradienteForma === "suavizado") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    dev2DibujarFoto(ctx, foto, w, h);
    return;
  }

  devCanvasDibujarColoresF2(ctx, w, h, romboImg);
  if (foto) {
    ctx.save();
    ctx.globalAlpha = DEV2_OPACIDAD_FOTO_CON_EFECTO;
    dev2DibujarFoto(ctx, foto, w, h);
    ctx.restore();
  }
}

function devCanvasDibujarColoresF2(ctx, w, h, romboImg){
  const st = DEV.f2;
  const colores=dev2ColoresFondo(st);
  const [c1,c2,c3=c2,c4]=colores;

  ctx.save();
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, w, h);

  if (!st.usarColor2) {
    ctx.restore();
    return;
  }

  if (st.gradienteForma === "rombo" && romboImg) {
    ctx.drawImage(romboImg, 0, 0, w, h);
    ctx.restore();
    return;
  }

  if (st.gradienteForma === "manchas-suaves") {
    ctx.drawImage(dev2CapaManchasSuaves(colores).canvas, 0, 0, w, h);
    ctx.restore();
    return;
  }

  if (st.gradienteForma === "manchas") {
    // Equivalente Canvas de las seis capas CSS usadas en la preview.
    devCanvasManchaEliptica(ctx, w*0.50, h*0.50, w*1.20, h*0.86, [
      [0, devRgba(c2,.14)], [.38, devRgba(c3,.10)], [.74, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0)"]
    ]);
    devCanvasManchaEliptica(ctx, w*0.76, h*0.76, w*1.08, h*0.80, [
      [0, devRgba(c4||c2,.28)], [.32, devRgba(c4||c2,.18)], [.56, devRgba(c4||c2,.08)], [.80, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0)"]
    ]);
    devCanvasManchaEliptica(ctx, w*0.24, h*0.76, w*1.08, h*0.80, [
      [0, devRgba(c3,.28)], [.32, devRgba(c3,.18)], [.56, devRgba(c3,.08)], [.80, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0)"]
    ]);
    devCanvasManchaEliptica(ctx, w*0.78, h*0.24, w*1.03, h*0.78, [
      [0, devRgba(c3,.30)], [.31, devRgba(c3,.20)], [.55, devRgba(c3,.09)], [.79, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0)"]
    ]);
    devCanvasManchaEliptica(ctx, w*0.22, h*0.24, w*1.03, h*0.78, [
      [0, devRgba(c2,.32)], [.30, devRgba(c2,.22)], [.54, devRgba(c2,.10)], [.78, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0)"]
    ]);
    ctx.restore();
    return;
  }

  dibujarFondoPaleta(ctx,w,h,colores,st.gradienteForma);
  ctx.restore();
}

function devCanvasDibujarF2Texto(ctx, adornoImg){
  const p2 = DEV.p2;
  if (!p2) return;

  const st = DEV.f2;
  const wrapX = 16, wrapY = 16, wrapW = 1080 - 32, wrapH = 840 - 32;
  const padTop = 4;
  const adornoW = Math.max(30, Math.min(95, Number(st.adornoWidth || 70)));
  const adornoBoxH = Math.max(12, Math.round(86 * (adornoW / 70)));
  const tieneAdorno = !!st.adornoUrl;

  devDibujarEditorCanvas(ctx, 2);

  if (tieneAdorno && adornoImg) {
    const boxW = wrapW * (adornoW / 100);
    const boxX = wrapX + (wrapW - boxW) / 2;
    const boxY = wrapY + wrapH - padTop - adornoBoxH;
    devCanvasDibujarContainBottom(
      ctx,
      adornoImg,
      boxX,
      boxY,
      boxW,
      adornoBoxH,
      Math.max(0, Math.min(1, Number(st.adornoOpacidad ?? 1)))
    );
  }
}

async function devCanvasEsperarFuentesDirectas(){
  if (!document.fonts?.load) {
    await devEsperarFuentesFase3(500);
    return;
  }

  const cargas = [];
  try {
    cargas.push(document.fonts.load(devCanvasFuente(DEV.f1, Math.max(30, Number(DEV.f1.size)||30), DEV.f1.style?.bold ? 800 : 400)));
    cargas.push(document.fonts.load(devCanvasFuente(DEV.f2, Math.max(26, Number(DEV.f2.size)||26), DEV.f2.style?.bold ? 700 : 400)));
  } catch {}

  if (!cargas.length) return;
  await Promise.race([
    Promise.allSettled(cargas),
    new Promise(resolve => setTimeout(resolve, 900))
  ]);
}

async function devRenderFinalCanvasDirectoAPK(cFinal, ctx, W = 1080, H = 1920, opciones={}){
  const factor=W/1080,H1=1080*factor,H2=840*factor;
  const informar=opciones.silencioso?()=>{}:devF3Estado;

  // Evitar que imágenes de devocionales anteriores queden retenidas por esta capa.
  // El navegador/WebView conserva su propia caché de red; acá sólo soltamos referencias JS.
  DEV_CANVAS_IMG_CACHE.clear();

  informar("Preparando imagen final");
  await Promise.all([...DEV_EXPORT_PREVIEWS.values()].map(snapshot => esperarFuentesPreview(snapshot.stage)));

  const fondoF1Url = DEV.f1.fondoBlob || DEV.f1.fondoUrl || "";
  const adornoVisible=DEV_EXPORT_PREVIEWS.get(2)?.stage.querySelector('img[data-va-adorno-image]');

  let romboUrl = "";
  if (DEV.f2.usarColor2 && DEV.f2.gradienteForma === "rombo") {
    const colores=dev2ColoresFondo();
    const [c1,c2,c3=c2,c4]=colores;
    romboUrl=devCanvasUrlDesdeCssUrl(devSvgRomboDifuminadoDataUrl(c1,c2,c3,colores.length>=3,c4));
  }

  informar("Cargando recursos elegidos");
  // Si un recurso elegido no carga, abortamos con un error visible en vez de
  // generar una imagen incompleta o distinta de la preview.
  const fondoPromise = fondoF1Url
    ? devCanvasCargarImagen(fondoF1Url, "fondo_devocional.png", 4500)
    : Promise.resolve(null);
  const cargarAdorno = adornoVisible?.getAttribute('src') && !adornoVisible.naturalWidth;
  const adornoPromise = cargarAdorno
    ? devCanvasCargarImagen(adornoVisible.src, "adorno_devocional.png", 4500)
    : Promise.resolve(adornoVisible);
  const romboPromise = romboUrl
    ? devCanvasCargarImagen(romboUrl, "gradiente_rombo.svg", 2500)
    : Promise.resolve(null);

  const [fondoF1, adornoImg, romboImg] = await Promise.all([
    fondoPromise,
    adornoPromise,
    romboPromise
  ]);

  informar("Dibujando Fase 1");
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H1);
  if (fondoF1) devCanvasDibujarCover(ctx, fondoF1, 0, 0, W, H1);
  ctx.restore();

  informar("Dibujando Fase 2");
  const f2Canvas = document.createElement("canvas");
  f2Canvas.width = W;
  f2Canvas.height = H2;
  const f2ctx = f2Canvas.getContext("2d");

  devCanvasDibujarFondoF2(f2ctx, W, H2, romboImg);

  const snapshotF2=DEV_EXPORT_PREVIEWS.get(2);
  const texturaCanvas=snapshotF2?.stage.querySelector('canvas[data-va-texturas]');
  if(W>1080 && snapshotF2?.texturas?.urls.length){
    const opcionesTextura=snapshotF2.texturas;
    const imagenes=await Promise.all(opcionesTextura.urls.map((url,i) =>
      (opcionesTextura.opacidades?.[i] ?? opcionesTextura.intensidad) > 0
        ? cargarTextura(url,{maxSize:4096,cache:false}) : null));
    dibujarTexturas(f2ctx,imagenes,W,H2,opcionesTextura);
  }else if (texturaCanvas) f2ctx.drawImage(texturaCanvas,0,0,W,H2);

  ctx.drawImage(f2Canvas, 0, H1);
  informar("Terminando composición");
  devDibujarUnionSuaveFinal(ctx, W, H1, f2Canvas);
  try { f2Canvas.width = 0; f2Canvas.height = 0; } catch {}

  // El adorno se pinta después de la mezcla para respetar su opacidad y
  // posición, incluso si fue movido hasta el borde superior de la fase 2.
  if(adornoImg && snapshotF2){
    const img=snapshotF2.stage.querySelector('img[data-va-adorno-image]');
    if(img){
      const r=img.getBoundingClientRect(),sr=snapshotF2.stage.getBoundingClientRect(),scale=W/snapshotF2.width;
      ctx.save();ctx.translate(0,H1);ctx.beginPath();ctx.rect(0,0,W,H2);ctx.clip();
      ctx.globalAlpha=Math.max(0,Math.min(1,Number(DEV.f2.adornoOpacidad??1)));
      ctx.drawImage(adornoImg,(r.left-sr.left)*scale,(r.top-sr.top)*scale,r.width*scale,r.height*scale);ctx.restore();
    }
  }
  // La unión se pinta bajo las letras para conservar su color y legibilidad.
  devDibujarPreviewTexto(ctx, 1, W);
  ctx.save(); ctx.translate(0, H1);
  devDibujarPreviewTexto(ctx, 2, W);
  ctx.restore();

  const listo = makeRoundedCanvas(cFinal, 52*factor);
  const ahora = performance?.now ? performance.now() : Date.now();
  if (DEV_F3_T0) {
    console.log(`⚡ Fase 3 Canvas directo: ${((ahora - DEV_F3_T0) / 1000).toFixed(2)} s`);
  }
  return listo;
}


async function renderFinalCanvasCaptureReal(opciones={}){
  const cFinal = opciones.temporal ? document.createElement('canvas') : $("devCanvasFinal");
  if (!cFinal) return null;

  const {width:W,height:H}=dimensionesExportacion('vertical',opciones.ancho);
  cFinal.width = W;
  cFinal.height = H;
  const ctx = cFinal.getContext("2d");
  ctx.clearRect(0,0,W,H);

  // =====================================================
  // MODO FINALIZADO: usar la imagen subida tal cual
  // =====================================================
  if (DEV.finalizadaMode && DEV.finalOriginalBlob) {
    const url = DEV.finalOriginalUrl || URL.createObjectURL(DEV.finalOriginalBlob);

    const img = await new Promise((resolve, reject)=>{
      const im = new Image();
      im.onload = ()=> resolve(im);
      im.onerror = ()=> reject(new Error("No pude leer la imagen finalizada"));
      im.src = url;
    });

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const scale = Math.min(W / img.width, H / img.height);
    const drawW = Math.round(img.width * scale);
    const drawH = Math.round(img.height * scale);
    const dx = Math.round((W - drawW) / 2);
    const dy = Math.round((H - drawH) / 2);

    ctx.drawImage(img, dx, dy, drawW, drawH);

    const rounded = makeRoundedCanvas(cFinal, 52*W/1080);
    if(opciones.temporal)cFinal.width=cFinal.height=0;

    // La preview se crea una sola vez desde el Blob en
    // devPrepararShareFinalDesdeCanvas(), evitando un Base64 gigante extra.
    return rounded;
  }

  // =====================================================
  // MODO NORMAL: composición fases 1 + 2
  // =====================================================
  // PC y APK comparten la composición directa que conserva los recursos
  // elegidos. La captura HTML podía omitir fondos o repintar estilos en PC.
  try{return await devRenderFinalCanvasDirectoAPK(cFinal, ctx, W, H,{silencioso:!!opciones.temporal});}
  finally{if(opciones.temporal)cFinal.width=cFinal.height=0;}
}

window.devToggleSubirPanel = () => {
  DEV.subirPanel = !DEV.subirPanel;
  const tick = $("devPanelTick");
  if (tick) tick.style.display = DEV.subirPanel ? "inline" : "none";
  console.log("DEV.subirPanel =", DEV.subirPanel);
};

// ✅ descarga PNG
async function devDescargarPNG(){
  const ancho=await elegirResolucionImagen('vertical');
  if(!ancho)return false;
  return conProgresoExportacion(async()=>{
    await devAsegurarShareFinalListo();
    const revision=devRevisionPNGFinal,fecha=DEV?.p1?.fecha || 'sin_fecha';
    let temporal=null;
    try{
      const canvas=ancho===2160 ? (temporal=await renderFinalCanvasCaptureReal({ancho,temporal:true})) : window.__devFinalCanvas;
      if(!canvas)throw new Error('No pude preparar la imagen. Volvé a intentarlo.');
      if(revision!==devRevisionPNGFinal)throw new Error('El diseño cambió. Volvé a descargar la imagen.');
      return await devDescargarImagenSolo(canvas,'Devocional_'+safeFilePart(fecha)+(ancho===2160?'_alta':'')+'.png');
    }finally{if(temporal)temporal.width=temporal.height=0;}
  });
}

// ✅ descarga pack: primero PNG, luego audio
window.devDescargarPack = async () => {
  if(DEV.descargando)return;
  DEV.descargando=true;
  try{
    if(!await devDescargarPNG())return;
    await window.devDescargarFinal();
  }catch(e){console.warn('No pude descargar el devocional:',e);alert(e?.message || 'No pude descargar el devocional. Volvé a intentarlo.');}
  finally{DEV.descargando=false;}
};

/* =========================================================
   9) NAV fases
========================================================= */
async function devAbrirFase0(){
  // muestra imagen recortada
  const blob = await getCroppedBlob();
  if (blob) {
    if (DEV.cropPreviewUrl) URL.revokeObjectURL(DEV.cropPreviewUrl);
    DEV.cropPreviewUrl = URL.createObjectURL(blob);
    const img = $("dev0Img");
    if (img) img.src = DEV.cropPreviewUrl;
  }

  // texto editable completo
  const t0 = $("dev0Texto");
  if (t0) t0.value = DEV.rawText || "";

  // Si ya tengo campos cargados, los muestro.
  // Si no, intento detectarlos a partir del texto.
  const tieneAlgo =
    (DEV.fields?.fecha || DEV.fields?.versiculo || DEV.fields?.cita || DEV.fields?.reflexion || DEV.fields?.oracion);

  if (!tieneAlgo && (DEV.rawText || "").trim()) {
    const { p1, p2, audioText } = buildBloquesFromOCR(DEV.rawText);
    DEV.fields.fecha     = oneLine(p1?.fecha || "");
    DEV.fields.versiculo = oneLine(p1?.versiculo || "");
    DEV.fields.cita      = oneLine(p1?.cita || "");
    DEV.fields.reflexion = oneLine(p2?.reflexion || "");
    DEV.fields.oracion   = oneLine(p2?.oracion || "");
    DEV.audioText = audioText;
    DEV.p1 = p1;
    DEV.p2 = p2;
  }

  devWriteFieldsToUI();

  abrirModal("modalDevFase0");
}

// Fase 0 -> Fase 1  ✅ usa CAMPOS MANUALES si los tocaste
window.devIrFase1Desde0 = async () => {
  const t0 = ($("dev0Texto")?.value || "").trim();
  if (!t0) {
    alert("Pegá o generá el texto primero.");
    return;
  }

  DEV.rawText = t0;

  // 1) los campos manuales mandan
  devReadFieldsFromUI();
  const hayCampos =
    (DEV.fields.fecha || DEV.fields.versiculo || DEV.fields.cita || DEV.fields.reflexion || DEV.fields.oracion);

  if (hayCampos) {
    devApplyFieldsToParts();
  } else {
    const parsed = DEV.finalizadaMode
      ? buildBloquesFromOCRFinalizado(t0)
      : buildBloquesFromOCR(t0);

    DEV.p1 = parsed.p1;
    DEV.p2 = parsed.p2;
    DEV.audioText = parsed.audioText;

    DEV.fields.fecha     = oneLine(parsed.p1?.fecha || "");
    DEV.fields.versiculo = oneLine(parsed.p1?.versiculo || "");
    DEV.fields.cita      = oneLine(parsed.p1?.cita || "");
    DEV.fields.reflexion = oneLine(parsed.p2?.reflexion || "");
    DEV.fields.oracion   = oneLine(parsed.p2?.oracion || "");
  }

  // reset final
  DEV.finalDataUrl = "";
  if (typeof devLiberarPreviewFinalUrl === "function") devLiberarPreviewFinalUrl();
  devInvalidarPNGFinal();
  const imgF = $("devFinalImg");
  if (imgF && DEV.finalOriginalUrl && DEV.finalizadaMode) {
    imgF.src = DEV.finalOriginalUrl;
  } else if (imgF) {
    imgF.src = "";
  }

  // ✅ No resetear audio al volver desde Fase 0.
  // Si el usuario ya dio "Correcto", el audio debe seguir confirmado.
  devSetFinalButtons(DEV.requiereAudio ? !!DEV.audioOk : true);

  cerrarModal("modalDevFase0");

  // ✅ si es finalizado, salta directo a fase 3
   if (DEV.finalizadaMode) {
    abrirModal("modalDevFase3");

    DEV.audioOk = !!DEV.audioManualBlob;
    devEnsureFase3Opciones();
    devUpdateAudioManualUI();
    devSetFinalButtons(DEV.requiereAudio ? !!DEV.audioOk : true);

    devSetLoadingFase3(true, "⏳ Preparando imagen finalizada…");
    try {
      await devAsegurarShareFinalListo();
    } catch (e) {
      console.error("❌ Error preparando imagen finalizada:", e);
      alert("❌ No pude preparar la imagen final.\n\nDetalle: " + (e?.message || e));
    } finally {
      devSetLoadingFase3(false);
    }
    return;
  }

  // flujo normal
  abrirModal("modalDevFase1");

  if (typeof window.initPickrEnHosts === "function") {
    window.initPickrEnHosts("#dev1OpColorHost, #dev1ColorHost");
  }

  devRenderFase(1);

  (async ()=>{
    await new Promise(r => requestAnimationFrame(()=>requestAnimationFrame(r)));
    if (document.fonts?.ready) await document.fonts.ready;

    if (!DEV.f1.userChanged) {
      const sugerido = sugerirTamanoVersiculoAuto(DEV?.p1?.versiculo || "");
      DEV.f1.size = sugerido;
    }

    const s1 = $("dev1Tamano");
    if (s1) s1.value = fmtSize(DEV.f1.size);

    devRenderFase(1);
  })();
};

// Fase 1 -> volver a Fase 0
window.devVolverFase0 = () => {
  cerrarModal("modalDevFase1");
  abrirModal("modalDevFase0");
};

function devF2HeredarTextoDesdeF1SiCorresponde(){
  // ✅ Fase 2 sigue el color/borde de Fase 1,
  // incluso si ya cambiaste fondo, textura, tamaño o adorno.
  // Solo deja de seguir si tocás manualmente el color/borde de texto en Fase 2.
  if (DEV.f2.textoSigueF1 === false) return;

  const colorF1 = devHexSeguro(DEV.f1.color) || "#000000";

  const inputF1 = devAsegurarControlContorno(1);
  const contornoF1 = devGetOutlineColor(1, colorF1);

  const contornoManualF1 =
    inputF1?.dataset?.manual === "1"
      ? devHexSeguro(inputF1.value || DEV.f1.outlineColor)
      : "";

  const finalOutline =
    contornoManualF1 ||
    devHexSeguro(DEV.f1.outlineColor) ||
    contornoF1 ||
    outlineColor(colorF1);

  DEV.f2.color = colorF1;
  DEV.f2.outlineColor = finalOutline;
  DEV.f2.textoSigueF1 = true;

  const color2 = $("dev2Color");
  if (color2) color2.value = colorF1;

  const outline2 = devAsegurarControlContorno(2);
  if (outline2) {
    outline2.value = finalOutline;
    outline2.dataset.manual = contornoManualF1 ? "1" : "0";
  }

  devSetHostColorVisual("dev2ColorHost", colorF1);
  devSetHostColorVisual("dev2OutlineColorHost", finalOutline);
}

window.devIrFase2 = async () => {
  try { await devCapturarPreviewFase(1); }
  catch (e) { alert("No pude preparar la imagen.\n\nDetalle: " + (e?.message || e)); return; }

  cerrarModal("modalDevFase1");
  abrirModal("modalDevFase2");

  // ✅ Fase 2 arranca sugerida con el mismo color/borde de Fase 1
  devF2HeredarTextoDesdeF1SiCorresponde();

  // ✅ Ya no mostramos botón grande debajo de la preview.
// El cuentagotas se abre desde cada selector de color.
$("devBtnCuentagotasF2")?.closest(".dev2-eyedropper-row")?.remove();

if (typeof window.initPickrEnHosts === "function") {
  window.initPickrEnHosts(
    "#dev2FondoHost, #dev2GradColor2Host, #dev2GradColor3Host, #dev2GradColor4Host, #dev2ColorHost, #dev2OutlineColorHost, #dev2LuzColorHost"
  );
}

  dev2ActualizarPanelUI();

  void dev2PrepararFotoFondo();

  requestAnimationFrame(()=>{

    // ✅ SOLO sugerimos una vez (si el usuario no tocó nada aún)
    if (!DEV.f2.userChanged) {
      const texto = `Reflexión: ${DEV.p2?.reflexion || ""}\nOración: ${DEV.p2?.oracion || ""}`;
      const sugerido = sugerirTamanoFase2Auto(texto);

      DEV.f2.size = sugerido;
      DEV.f2.sizePreferido = sugerido;

      const s2 = $("dev2Tamano");
      if (s2) s2.value = fmtSize(sugerido);
    }

    devRenderFase(2);
  });
};

window.devVolverFase1 = () => {
  cerrarModal("modalDevFase2");
  abrirModal("modalDevFase1");
  devRenderFase(1);
};

window.devIrFase3 = async () => {
  try { await devCapturarPreviewFase(2); }
  catch (e) { alert("No pude preparar la imagen.\n\nDetalle: " + (e?.message || e)); return; }

  // La foto original usada para OCR ya no participa de Fase 3.
  // Liberarla antes de html2canvas reduce mucho el pico de RAM en Android/WebView.
  devLiberarRecursosOCRParaFase3();

  cerrarModal("modalDevFase2");
  abrirModal("modalDevFase3");

  // ✅ NO resetear el audio acá.
  // Si ya tocaste "Correcto", debe seguir confirmado aunque vuelvas a editar fases.
  devEnsureFase3Opciones();

     const btnFinal = $("devBtnFinalizar");
  if (btnFinal) {
    btnFinal.innerHTML = `<i class="fa-solid fa-share-nodes"></i> Publicar y compartir`;
    btnFinal.title = "Publicar y compartir";
  }
   
  devSetFinalButtons(DEV.requiereAudio ? !!DEV.audioOk : true);

  devF3IniciarCronometro();
  devF3Estado("Iniciando Fase 3");

  try {
    await devAsegurarShareFinalListo();
  } catch (e) {
    console.error("❌ Error generando Fase 3:", e);
    alert(
      "❌ No pude generar la imagen final.\n\n" +
      "Detalle: " + (e?.message || e)
    );
  } finally {
    devSetLoadingFase3(false);
  }
};

window.devVolverFase2 = () => {
  cerrarModal("modalDevFase3");
  abrirModal("modalDevFase2");
  devInvalidarPNGFinal();
  devRenderFase(2);
};

window.devAudioDesdeFase3 = () => {
  // abre audio pero NO te saca de fase 3
  devAbrirAudio();
};

function devEnsureFase3Opciones(){
  const box = $("devF3PreviewBox");
  if (!box) return;

  let panel = $("devF3Opciones");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "devF3Opciones";
    panel.style.display = "flex";
    panel.style.flexDirection = "column";
    panel.style.gap = "10px";
    panel.style.padding = "10px 12px 4px";
    panel.style.alignItems = "stretch";

    panel.innerHTML = `
      <label style="display:flex; align-items:center; gap:8px; font-weight:700; cursor:pointer;">
        <input type="checkbox" id="devChkRequiereAudio">
        Requiere audio
      </label>

      <label style="display:flex; align-items:center; gap:8px; font-weight:700; cursor:pointer;">
        <input type="checkbox" id="devChkSubirGithubFase3">
        Subir audio a GitHub
      </label>

      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        
        <button type="button" class="btn-primary" id="devBtnCargarAudioManual">
          🎵 Cargar audio finalizado
        </button>

        <button type="button" class="btn-ghost" id="devBtnQuitarAudioManual">
          🗑 Quitar audio
        </button>
      </div>

      <input id="devAudioManualInput" type="file" accept="audio/*" hidden>

      <div id="devAudioManualInfo" style="font-size:13px; opacity:.8;">
        Sin audio cargado
      </div>
    `;

    box.parentNode.insertBefore(panel, box);

    const chkReq   = $("devChkRequiereAudio");
    const chkGh    = $("devChkSubirGithubFase3");
    const btnAudio = $("devBtnAudio");
    const btnUp    = $("devBtnCargarAudioManual");
    const btnDel   = $("devBtnQuitarAudioManual");
    const inpAud   = $("devAudioManualInput");

    if (chkReq) {
      chkReq.addEventListener("change", ()=>{
        DEV.requiereAudio = !!chkReq.checked;

        if (!DEV.requiereAudio) {
          devSetFinalButtons(true);
        } else {
          devSetFinalButtons(!!DEV.audioOk);
        }

        devUpdateAudioManualUI();
      });
    }

    if (chkGh) {
      chkGh.addEventListener("change", ()=>{
        DEV.subirAudioGithub = !!chkGh.checked;
      });
    }

    if (btnAudio) {
      btnAudio.addEventListener("click", ()=>{
        window.devAbrirAudio();
      });
    }

    if (btnUp) {
      btnUp.addEventListener("click", ()=>{
        window.devAudioPickManual();
      });
    }

    if (btnDel) {
      btnDel.addEventListener("click", ()=>{
        window.devAudioQuitarManual();
      });
    }

    if (inpAud) {
      inpAud.addEventListener("change", async (e)=>{
        const file = e.target.files?.[0];
        if (!file) return;
        await window.devAudioCargarManual(file);
        e.target.value = "";
      });
    }
  }

  const chkReq = $("devChkRequiereAudio");
  const chkGh  = $("devChkSubirGithubFase3");

  if (chkReq) chkReq.checked = !!DEV.requiereAudio;
  if (chkGh) chkGh.checked = !!DEV.subirAudioGithub;

  devUpdateAudioManualUI();
  devSetFinalButtons(DEV.requiereAudio ? !!DEV.audioOk : true);
}

/* =========================================================
   10) CONTROLES UI (sliders, size, color, fondo)
   ========================================================= */
window.devCambiarTamano = (fase, delta) => {
  const inp = $(`dev${fase}Tamano`);
  if (!inp) return;

  const step = 0.5; // ✅ medio punto
  const cur = Number(inp.value || 24);
  const next = Math.max(8, Math.min(90, +(cur + delta * step).toFixed(1)));

  inp.value = String(next);
  if (aplicarFormatoSeleccion($(`dev${fase}Preview`), 'fontSize', next)) return;

  if (fase === 1) {
    DEV.f1.size = next;
    DEV.f1.userChanged = true;
  } else {
    DEV.f2.size = next;
    DEV.f2.sizePreferido = next;
    DEV.f2.userChanged = true;
  }

  devRenderFase(fase);
};

window.devToggleStyle = (fase, key) => {
  const styles = {upper:['textTransform','uppercase','none'],bold:['fontWeight','800','400'],italic:['fontStyle','italic','normal'],underline:['textDecoration','underline','none']};
  if (styles[key] && alternarFormatoSeleccion($(`dev${fase}Preview`), ...styles[key])) return;
  const st = (fase===1) ? DEV.f1 : DEV.f2;
  st.style[key] = !st.style[key];
  if (key === "underline") aplicarSubrayadoTexto($(`dev${fase}Preview`), st.style.underline);

  const btnId =
    key==="upper" ? `dev${fase}Upper` :
    key==="bold" ? `dev${fase}Bold` :
    key==="italic" ? `dev${fase}Italic` :
    `dev${fase}Under`;

  const b = $(btnId);
  if (b) b.classList.toggle("activo", st.style[key]);

  devRenderFase(fase);
};

function bindInputs(){

  // =========================
  // FASE 1 (imagen) - opacidad / tamaño / color
  // =========================
["Opacidad","Tamano","Color","OpColor"].forEach(k=>{
  const el = $(`dev1${k}`);
  if (!el) return;

  el.addEventListener("input", ()=>{
    const prop = k === 'Tamano' ? 'fontSize' : k === 'Color' ? 'color' : null;
    if (prop && aplicarFormatoSeleccion($('dev1Preview'), prop, el.value)) return;
    if (k === 'Opacidad') DEV.f1.op = Number(el.value || 0.35);
    if (k === 'Color') DEV.f1.color = el.value || '#000000';
    if (k === 'OpColor') DEV.f1.opColor = el.value || '#000000';
    if (k === 'Tamano') DEV.f1.size = Number(el.value || 30);

    if (k === "Tamano") {
      DEV.f1.userChanged = true;
    }

    // ✅ si cambia el color de texto en Fase 1,
    // Fase 2 se actualiza también aunque ya exista imagen final.
    if (k === "Color") {
      devF2HeredarTextoDesdeF1SiCorresponde();
    }

    devRenderFase(1);
  });
});

// =========================
// FASE 2: texto, textura y adorno
// =========================
["Tamano","Color","AdornoTamano","AdornoOpacidad"].forEach(k=>{
  const el = $(`dev2${k}`);
  if (!el) return;

  el.addEventListener("input", ()=>{
    const prop = k === 'Tamano' ? 'fontSize' : k === 'Color' ? 'color' : null;
    if (prop && aplicarFormatoSeleccion($('dev2Preview'), prop, el.value)) return;
    DEV.f2.userChanged = true;
    if (k === 'Tamano') {DEV.f2.size = Number(el.value || 26);DEV.f2.sizePreferido=DEV.f2.size;}
    if (k === 'Color') DEV.f2.color = el.value || '#000000';
    if (k === 'AdornoTamano') DEV.f2.adornoWidth = Number(el.value || 70);
    if (k === 'AdornoOpacidad') { DEV.f2.adornoOpacidad = Math.max(0, Math.min(1, Number(el.value ?? 1))); dev2ActualizarAdorno(); return; }

    // ✅ solo si tocás color de texto en Fase 2,
    // Fase 2 deja de copiar el color/borde de Fase 1.
    if (k === "Color") {
      DEV.f2.textoSigueF1 = false;
    }

    requestAnimationFrame(()=> devRenderFase(2));
  });
});

  // Fondo principal fase 2: sirve para plano y como primer color del degradado
  const fondo2 = $("dev2Fondo");
  if (fondo2) {
    fondo2.addEventListener("input", ()=>{
      dev2MarcarFondoManual();
      DEV.f2.fondoColor = fondo2.value || "#ffffff";
      DEV.f2.userChanged = true;
      devRenderFase(2);
    });
  }

const gradColor2 = $("dev2GradColor2");
if (gradColor2) {
  gradColor2.addEventListener("input", ()=>{
    dev2MarcarFondoManual();
    DEV.f2.usarColor2 = true;
    DEV.f2.gradienteColor2 = gradColor2.value || "#d1eeff";
    DEV.f2.userChanged = true;
    dev2ActualizarPanelUI();
    devRenderFase(2);
  });
}

const gradColor3 = $("dev2GradColor3");
if (gradColor3) {
  gradColor3.addEventListener("input", ()=>{
    dev2MarcarFondoManual();
    DEV.f2.usarColor2 = true;
    DEV.f2.usarColor3 = true;
    DEV.f2.gradienteColor3 = gradColor3.value || "#a6d0ff";
    DEV.f2.userChanged = true;
    dev2ActualizarPanelUI();
    devRenderFase(2);
  });
}

  const gradColor4=$("dev2GradColor4");
  gradColor4?.addEventListener("input",()=>dev2SetColorFondo(4,gradColor4.value));


}

/* =========================================================
   11) AUDIO (bloquea botones hasta "Correcto")
   ========================================================= */
window.devAbrirAudio = () => {
  window.__AUDIO_VOICE_NAME = VOZ_VERSICULO_DEVOCIONAL;
  window.__AUDIO_ORIGEN = "devocional";

  DEV.audioText = buildAudioFromParts(DEV.p1, DEV.p2);
  window.__AUDIO_DEVOCIONAL_SEGMENTOS = segmentosDevocional(DEV.p1, DEV.p2);
  window.__AUDIO_DEVOCIONAL_TEXTO = DEV.audioText;

  const ta = $("textoAudio");
  if (ta) ta.value = DEV.audioText;

  if (typeof window.abrirModalAudio === "function") {
    window.abrirModalAudio();

    setTimeout(() => {
      let box = $("devAudioGithubBox");
      const host =
        document.querySelector("#modalAudio .modal-contenido") ||
        document.querySelector("#modalAudio .modal-box") ||
        document.querySelector("#modalAudio .modal-body") ||
        $("modalAudio");

      if (!host) return;

      if (!box) {
        box = document.createElement("div");
        box.id = "devAudioGithubBox";
        box.style.display = "flex";
        box.style.alignItems = "center";
        box.style.gap = "8px";
        box.style.padding = "10px 12px 4px";

        box.innerHTML = `
          <label style="display:flex; align-items:center; gap:8px; font-weight:700; cursor:pointer;">
            <input type="checkbox" id="devChkSubirGithubAudio">
            Subir audio a GitHub
          </label>
        `;

        const audioEl =
          document.querySelector("#modalAudio audio") ||
          $("audioPreview");

        if (audioEl && audioEl.parentNode) {
          audioEl.parentNode.insertBefore(box, audioEl);
        } else {
          host.appendChild(box);
        }

        const chk = $("devChkSubirGithubAudio");
        if (chk) {
          chk.addEventListener("change", ()=>{
            DEV.subirAudioGithub = !!chk.checked;
          });
        }
      }

      const chk = $("devChkSubirGithubAudio");
      if (chk) chk.checked = !!DEV.subirAudioGithub;
    }, 50);

    return;
  }

  // fallback (si no existe abrirModalAudio)
  const m = $("modalAudio");
  if (m) {
    m.classList.add("abierto");
    m.setAttribute("aria-hidden","false");
    document.body.classList.add("modal-open");
  }
};

// Hook: cuando se confirme audio (Correcto), habilitamos finales
function hookAudioCorrecto(){
  if (typeof window.finalizarYSubirAudio !== "function") return;

  // ✅ evita enganchar el hook dos veces
  if (window.finalizarYSubirAudio.__devHooked) return;

  const original = window.finalizarYSubirAudio;

  const wrapped = async function(...args){
    const r = await original.apply(this, args);

    // ✅ si estoy en fase 3, guardo el audio confirmado
    const m3 = $("modalDevFase3");
    const visible = m3 && m3.classList.contains("abierto");

    if (visible) {
      try {
        const pack = await audioElementToBase64();

        if (pack?.blob && pack?.base64) {
          DEV.audioManualBlob = pack.blob;
          DEV.audioManualBase64 = pack.base64;

          // ✅ nombre vacío para que arriba diga "Audio confirmado"
          // y no "Audio cargado: audio finalizado"
          DEV.audioManualName = "";
        }
      } catch(e) {
        console.warn("No pude guardar copia del audio confirmado, pero lo marco como OK:", e);
      }

      DEV.audioOk = true;
      devSetFinalButtons(true);
      devUpdateAudioManualUI();
    }

    return r;
  };

  wrapped.__devHooked = true;
  window.finalizarYSubirAudio = wrapped;
}

async function devDescargarAudioSiExiste(){
  const audioEl =
    document.querySelector("#modalAudio audio") ||
    document.querySelector("audio#audioPreview") ||
    document.querySelector("audio");

  const src = audioEl?.currentSrc || audioEl?.src || "";
  if (!src) return false;

  try{
    const r = await fetch(src);
    const blob = await r.blob();

    const fecha = DEV?.p1?.fecha || "sin_fecha";
    const baseName = "Audio_" + safeFilePart(fecha);

    const ext =
      blob.type.includes("mpeg") ? "mp3" :
      blob.type.includes("wav")  ? "wav" :
      blob.type.includes("ogg")  ? "ogg" : "mp3";

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${baseName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=> URL.revokeObjectURL(a.href), 2000);

    return true;
  }catch(e){
    console.warn("No se pudo descargar audio:", e);
    return false;
  }
}

/* =========================================================
   12) BOTONES FINALES (descargar / compartir / iglesia / finalizar)
   ========================================================= */
window.__devFinalCanvas = null;
window.__devFinalFile = null;

window.__devFinalPreviewUrl = window.__devFinalPreviewUrl || null;

function devLiberarPreviewFinalUrl(){
  if (window.__devFinalPreviewUrl) {
    try { URL.revokeObjectURL(window.__devFinalPreviewUrl); } catch {}
    window.__devFinalPreviewUrl = null;
  }
}

async function devPrepararShareFinalDesdeCanvas(canvas){
  if (!canvas) return null;

  if (window.__devFinalCanvas === canvas && window.__devFinalFile) return window.__devFinalFile;
  const revision = devRevisionPNGFinal;
  window.__devFinalCanvas = canvas;

  devF3Estado("Codificando PNG final");

  // ÚNICA codificación PNG de Fase 3.
  const blob = await new Promise(res => canvas.toBlob(res, "image/png"));
  if (revision !== devRevisionPNGFinal) return null;
  if (!blob) {
    window.__devFinalFile = null;
    return null;
  }

  window.__devFinalFile = new File([blob], "devocional.png", { type: "image/png" });

  // Preview mediante Blob URL: evita mantener además una cadena Base64 enorme.
  devLiberarPreviewFinalUrl();
  window.__devFinalPreviewUrl = URL.createObjectURL(blob);
  DEV.finalDataUrl = window.__devFinalPreviewUrl;

  const img = $("devFinalImg");
  if (img) img.src = window.__devFinalPreviewUrl;

  devF3Estado("Listo");
  return window.__devFinalFile;
}

async function devDescargarImagenSolo(canvas, fileName = "devocional.png"){
  // Si Fase 3 ya preparó el PNG, reutilizarlo.
  // Evita volver a codificar el canvas completo al descargar.
  const blob =
    (canvas === window.__devFinalCanvas && window.__devFinalFile instanceof Blob)
      ? window.__devFinalFile
      : await devCanvasABlobPNG(canvas);

  if (!blob) {
    alert("❌ No se pudo preparar la imagen.");
    return false;
  }

  if (devEsAPKAndroid() && window.AndroidVida?.descargarArchivoBase64) {
    await devAndroidDescargarBlob(blob, fileName, "image/png");
    return true;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

window.devCompartirFinal = async () => {
  try {
    const file = window.__devFinalFile;
    const canvas = window.__devFinalCanvas;

    if (!file || !canvas) {
      alert("Todavía se está preparando la imagen. Tocá compartir otra vez en un instante.");
      return false;
    }

    if (devEsAPKAndroid() && window.AndroidVida?.compartirArchivoBase64) {
      const blob = file instanceof Blob ? file : await devCanvasABlobPNG(canvas);
      await devAndroidCompartirBlob(blob, "devocional.png", "image/png");
      return true;
    }

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: "Devocional"
      });
      return true;
    }

    const descargar = confirm(
      "Este navegador no permite compartir la imagen directamente.\n\n¿Querés descargar el PNG para compartirlo manualmente?"
    );

    if (descargar) {
      await devDescargarImagenSolo(canvas);
    }

    return false;

  } catch (e) {
    console.warn("Share cancelado o falló:", e);
    return false;
  }
};

function devCrearModalCompartirPublicado(){
  if ($("modalDevCompartirPublicado")) return;

  const div = document.createElement("div");
  div.id = "modalDevCompartirPublicado";
  div.className = "modal-overlay";
  div.setAttribute("aria-hidden", "true");
  div.style.zIndex = "100000";

  div.innerHTML = `
    <div class="modal-contenido modal-dev" style="
      width:min(92vw, 420px);
      max-width:420px;
      height:auto;
      min-height:0;
      text-align:center;
      padding:22px 18px 18px;
      gap:14px;
      background:#ffffff;
      color:#13213a;
      border-radius:24px;
      box-shadow:0 18px 60px rgba(0,0,0,.35);
      border:1px solid rgba(0,0,0,.08);
      position:relative;
      box-sizing:border-box;
      display:flex;
      flex-direction:column;
      align-items:center;
      justify-content:center;
    ">
      <button
        type="button"
        class="cerrar-modal"
        onclick="devCerrarModalCompartirPublicado(true)"
        style="
          position:absolute;
          top:10px;
          right:10px;
          width:34px;
          height:34px;
          border-radius:999px;
          border:0;
          background:#f2f4f8;
          color:#111;
          font-weight:900;
          cursor:pointer;
        "
      >✕</button>

      <h3 style="
        margin:8px 34px 0;
        color:#0e286f;
        font-size:20px;
        line-height:1.2;
      ">
        ✅ Devocional publicado
      </h3>

      <p style="
        margin:0;
        font-size:15px;
        line-height:1.35;
        color:#24324a;
      ">
        Ahora tocá compartir para abrir el menú de redes.
      </p>

      <div style="
        display:flex;
        gap:10px;
        justify-content:center;
        flex-wrap:wrap;
        margin-top:6px;
      ">
        <button type="button" class="btn-primary" onclick="devCompartirPublicadoAhora()">
          <i class="fa-solid fa-share-nodes"></i>
          Compartir ahora
        </button>

        <button type="button" class="btn-ghost" onclick="devDescargarPublicadoAhora()">
          <i class="fa-solid fa-download"></i>
          Descargar PNG
        </button>

        <button type="button" class="btn-ghost" onclick="devCerrarModalCompartirPublicado(true)">
          Listo
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(div);
}

window.devAbrirModalCompartirPublicado = function(){
  devCrearModalCompartirPublicado();
  abrirModal("modalDevCompartirPublicado");
};

window.devCerrarModalCompartirPublicado = function(cerrarTodo = true){
  cerrarModal("modalDevCompartirPublicado");

  if (cerrarTodo) {
    devCerrarTodo();
  }
};

window.devCompartirPublicadoAhora = async function(){
  const ok = await window.devCompartirFinal();

  // ✅ Solo cerramos y reseteamos si realmente compartió.
  // Si todavía no estaba listo, el modal queda abierto y no se pierde el archivo.
  if (ok) {
    window.devCerrarModalCompartirPublicado(true);
  }
};

window.devDescargarPublicadoAhora = async function(){
  if (!window.__devFinalCanvas) {
    alert("No hay imagen preparada para descargar.");
    return;
  }

  await devDescargarImagenSolo(window.__devFinalCanvas);
  window.devCerrarModalCompartirPublicado(true);
};

function safeFilePart(s){
  return String(s || "")
    .trim()
    .replace(/[\/\\:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s/g, "_")
    .slice(0, 60);
}

window.devDescargarFinal = async (opts = {}) => {
 const silent = !!opts.silent;
const descargarLocal = opts.descargarLocal !== false;
const subirGithub = opts.subirGithub !== false;

  if (!silent) {
    devBusyShow("⏳ Preparando audio…");
  }

  try {
    let pack = null;

    // 1) si cargaste audio finalizado manual, ese manda
    if (DEV.audioManualBlob && DEV.audioManualBase64) {
      pack = {
        base64: DEV.audioManualBase64,
        blob: DEV.audioManualBlob
      };
    }

    // 2) si no, intentar tomarlo del modal/audio existente
    if (!pack) {
      pack = await audioElementToBase64();
    }

    // 3) si no existe, generarlo automáticamente
    if (!pack?.base64 || !pack?.blob) {
      window.__AUDIO_VOICE_NAME = VOZ_VERSICULO_DEVOCIONAL;

      const texto = (DEV.audioText || "").trim();
      if (!texto) {
        throw new Error("No hay texto para audio.");
      }

      const segmentos = segmentosConVozDeComillas(segmentosDevocional(DEV.p1, DEV.p2));
      const r = await fetch(TTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ttsPredica",
          texto: segmentos.map(seg => seg.texto).join("\n\n"),
          segmentos,
          voiceNameScripture: VOZ_VERSICULO_DEVOCIONAL,
          voiceNameComment: VOZ_COMENTARIO_NARRACION
        })
      });

      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data?.audioBase64) {
        throw new Error(data?.error || data?.detail || "No pude generar el audio automáticamente.");
      }

      const bytes = Uint8Array.from(atob(data.audioBase64), c => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: "audio/mpeg" });

      pack = { base64: data.audioBase64, blob };
    }

// 4) subir a GitHub opcional
let gh = null;

if (DEV.subirAudioGithub && subirGithub && !DEV.audioGithubUrl) {
  try {
    gh = await subirAudioAGithubDesdeWeb(pack.base64);
    DEV.audioGithubUrl = gh.url || "";
  } catch (e) {
    console.warn("GitHub upload falló:", e);

    // ✅ En finalizar/compartir no seguimos si GitHub era requerido
    if (silent) {
      throw e;
    }

    alert("⚠️ No pude subir a GitHub, pero igual te lo descargo.\n\nDetalle: " + (e?.message || e));
  }
} else if (!DEV.subirAudioGithub) {
  DEV.audioGithubUrl = "";
}

    // 5) descargar local solo cuando corresponde
    if (descargarLocal) {
      const fecha = DEV?.p1?.fecha || "sin_fecha";
      const baseName = "Audio_" + safeFilePart(fecha);

      const ext =
        pack.blob.type.includes("wav")  ? "wav" :
        pack.blob.type.includes("ogg")  ? "ogg" :
        pack.blob.type.includes("mpeg") ? "mp3" :
        "mp3";

      const audioName = `${baseName}.${ext}`;

      if (devEsAPKAndroid() && window.AndroidVida?.descargarArchivoBase64) {
        await devAndroidDescargarBlob(
          pack.blob,
          audioName,
          pack.blob.type || "audio/mpeg"
        );
      } else {
        const objUrl = URL.createObjectURL(pack.blob);

        const a = document.createElement("a");
        a.href = objUrl;
        a.download = audioName;
        document.body.appendChild(a);
        a.click();
        a.remove();

        setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      }
    }

    DEV.audioOk = true;
    devSetFinalButtons(true);
    devUpdateAudioManualUI();

    if (!silent) {
      if (gh?.url) {
        alert("✅ Audio subido a GitHub y descargado.\n\nURL:\n" + gh.url);
      } else if (descargarLocal) {
        alert("✅ Audio descargado.");
      } else {
        alert("✅ Audio preparado.");
      }
    }

    return {
      ok: true,
      githubUrl: DEV.audioGithubUrl || ""
    };

  } catch (e) {
    console.error(e);

    if (!silent) {
      alert("❌ No se pudo descargar/subir el audio.\n\nDetalle: " + (e?.message || e));
    }

    throw e;

  } finally {
    if (!silent) {
      devBusyHide();
    }
  }
};

// ✅ SUBE LA IMAGEN SOLO UNA VEZ A R2
async function devSubirImagenBaseUnaVez(tsParam){
  if (!window.__UID) {
    alert("Debes iniciar sesión.");
    throw new Error("Usuario no logueado");
  }

  await devAsegurarShareFinalListo();

  const ts = Number(tsParam) || Date.now();
  const fileName = `devocional_${ts}.png`;

  const blob = window.__devFinalFile;
  if (!blob) throw new Error("No se pudo convertir a PNG");
  const fondoFase1 = DEV.f1.fondoSrc || "";

  const subida = await subirArchivoR2(blob, "devocionales", fileName);

return {
  ok: true,
  ts,
  url: subida.url,
  fondoFase1,
  dbPath: ""
};
}

// ✅ SOLO GUARDA REFERENCIA EN IGLESIA
async function devGuardarEnIglesia(asset){
  if (!devPuedeCrear()) throw new Error("Solo administradores o colaboradores pueden publicar devocionales.");
  const fb = window.__FB;
  const api = window.__FB_API;

  if (!fb || !api || !window.__UID) {
    throw new Error("Firebase no listo");
  }

  const uid = window.__UID;
  const { db } = fb;
  const { ref, set } = api;

  const dbPath = `devocionalesIglesia/${uid}/${asset.ts}`;

await set(ref(db, dbPath), {
  url: asset.url,
  fecha: asset.ts,
  fondoFase1: asset.fondoFase1 || "",
  texto: DEV.audioText || "",
  cita: DEV.p1?.cita || "",
  versiculo: DEV.p1?.versiculo || "",
  audioOk: !!DEV.audioOk,
  audioGithubUrl: DEV.audioGithubUrl || "",
  origen: "devocional"
});

  devGuardarUsosPublicados(uid,{...devUsosPublicados(uid),...devMapaPublicados([{fondoFase1:asset.fondoFase1,fecha:asset.ts}])});
  return { ok:true, dbPath };
}

// ✅ SOLO GUARDA REFERENCIA EN MI PANEL
async function devGuardarEnMiPanel(asset){
  const fb = window.__FB;
  const api = window.__FB_API;

  if (!fb || !api || !window.__UID) {
    throw new Error("Firebase no listo");
  }

  const uid = window.__UID;
  const { db } = fb;
  const { ref, set } = api;

  const dbPath = `panelImagenesPersonal/${uid}/${asset.ts}`;

  await set(ref(db, dbPath), {
    url: asset.url,
    fecha: asset.ts,
    origen: "devocional",
    tipoTexto: "devocional",

    // ✅ para mostrar bonito en Mi Panel
    cita: DEV.p1?.cita || "",
    versiculo: DEV.p1?.versiculo || "",

    // ✅ texto y audio
    textoLibre: DEV.audioText || "",
    audioOk: !!DEV.audioOk,
    audioGithubUrl: DEV.audioGithubUrl || "",

    // ✅ útil para relacionarlo si después querés
    devocionalKey: `${uid}_${asset.ts}`
  });

  return { ok:true, dbPath };
}

// ✅ candado anti doble submit
DEV.publicando = DEV.publicando || false;

let devPreparandoPNGFinal = null;
async function devAsegurarShareFinalListo(){
  if (window.__devFinalCanvas && window.__devFinalFile) return;
  if (!devPreparandoPNGFinal) {
    devPreparandoPNGFinal = (async () => {
      for (let intento = 0; intento < 2; intento++) {
        const revision = devRevisionPNGFinal;
        const c = await renderFinalCanvasCaptureReal();
        if (!c) throw new Error("No se pudo preparar la imagen para compartir.");
        if (revision !== devRevisionPNGFinal) continue;
        const file = await devPrepararShareFinalDesdeCanvas(c);
        if (file && revision === devRevisionPNGFinal) {
          return;
        }
      }
      throw new Error("El diseño cambió mientras se preparaba la imagen. Volvé a intentarlo.");
    })();
  }
  const promise = devPreparandoPNGFinal;
  try { await promise; }
  finally { if (devPreparandoPNGFinal === promise) devPreparandoPNGFinal = null; }
}

window.devFinalizar = async () => {
  if (DEV.publicando) return;
  if (!devPuedeCrear()) {
    alert("Solo administradores o colaboradores pueden publicar devocionales.");
    return;
  }

  DEV.publicando = true;

  const btns = [
    "devBtnFinalizar",
    "devBtnDescargar",
    "devBtnCompartir",
    "devBtnPanelToggle",
    "devBtnIglesia",
    "devBtnAudio"
  ]
    .map(id => document.getElementById(id))
    .filter(Boolean);

  btns.forEach(b => b.disabled = true);

  const ok = confirm(
    "¿Publicar devocional y compartir?\n\n" +
    "1) Sube el audio a GitHub si está tildado y lo descarga.\n" +
    "2) Sube el devocional a Iglesia.\n" +
    "3) Lo guarda en Mi Panel solo si está tildado.\n" +
    "4) Abre compartir en redes."
  );

  if (!ok) {
    DEV.publicando = false;
    btns.forEach(b => b.disabled = false);
    return;
  }

  /*
    Esta variable no modifica el proceso.
    Solo permite saber en qué paso ocurrió un error.
  */
  let pasoPublicarDev = "inicio";

  try {
    const ts = Date.now(); // ✅ 1 solo TS para todo

    // ✅ si requiere audio, primero tiene que estar confirmado/cargado
    if (DEV.requiereAudio && !DEV.audioOk) {
      throw new Error(
        "Primero confirmá el audio, cargá un audio finalizado, " +
        "o desactivá 'Requiere audio'."
      );
    }

    // ✅ preparar audio: subir a GitHub si corresponde Y descargar local
    if (DEV.requiereAudio) {
      pasoPublicarDev = "audio_github_descarga";

      devBusyShow(
        DEV.subirAudioGithub
          ? "⏳ Subiendo y descargando audio…"
          : "⏳ Descargando audio…"
      );

      await window.devDescargarFinal({
        silent: true,
        descargarLocal: true,
        subirGithub: !!DEV.subirAudioGithub
      });

      if (DEV.subirAudioGithub && !DEV.audioGithubUrl) {
        throw new Error(
          "El audio no quedó subido a GitHub. " +
          "Revisá el audio o la Function de GitHub."
        );
      }
    }

    // ✅ subir imagen/devocional
    pasoPublicarDev = "imagen_r2";
    devBusyShow("⏳ Subiendo devocional…");

    const asset = await devSubirImagenBaseUnaVez(ts);

    // ✅ guardar en Iglesia
    pasoPublicarDev = "firebase_iglesia";
    await devGuardarEnIglesia(asset);

    // ✅ guardar en Mi Panel solo si está tildado
    if (DEV.subirPanel) {
      pasoPublicarDev = "firebase_mi_panel";
      await devGuardarEnMiPanel(asset);
    }

    // ✅ asegurar archivo listo para compartir
    pasoPublicarDev = "preparar_compartir";
    devBusyShow("⏳ Preparando compartir…");

    await devAsegurarShareFinalListo();

    devBusyHide();

    /*
      Cerramos solo Fase 3, NO devCerrarTodo(),
      porque devCerrarTodo borra:
      - window.__devFinalCanvas
      - window.__devFinalFile
    */
    pasoPublicarDev = "cerrar_fase_3";
    cerrarModal("modalDevFase3");

    devToast("✅ Publicado. Elegí cómo compartir…");

    // ✅ abrir modal final de compartir
    pasoPublicarDev = "abrir_modal_compartir";
    window.devAbrirModalCompartirPublicado();

    pasoPublicarDev = "completado";

  } catch (e) {
    console.error(
      "Error publicando devocional.",
      "Paso:",
      pasoPublicarDev,
      e
    );

    alert(
      "❌ Error al publicar/compartir.\n\n" +
      "Paso: " + pasoPublicarDev + "\n\n" +
      "Detalle: " + (e?.message || e)
    );

  } finally {
    DEV.publicando = false;
    btns.forEach(b => b.disabled = false);
    devBusyHide();
  }
};

/* =========================================================
   13) ENTRADA: Botón Crear Devocional + OCR flow
   ========================================================= */
function syncBtnCrear(){
  const ta = $("devTexto");
  const btn = $("btnAbrirDevModal");
  if (!ta || !btn) return;
  const hay = (ta.value||"").trim().length > 0;
  btn.disabled = !hay;
  btn.style.opacity = hay ? "1" : "0.6";
}

function initDevocionales(){
  DEV.canvas = $("devCanvas");
  if (!DEV.canvas) return;
  DEV.ctx = DEV.canvas.getContext("2d");

const input = $("devImg");
const btnImg = $("btnDevImg");
const btnFinal = $("btnDevCargarFinal");
const btnRecortar = $("btnDevRecortar");
const btnListo = $("btnDevListo");
const btnOCR = $("btnDevOCR");
const ta = $("devTexto");
const boxCanvas = $("devCanvasBox");
const btnCrear = $("btnAbrirDevModal");

  if (btnImg && input) btnImg.addEventListener("click", ()=> input.click());

 if (!input || !btnRecortar || !btnListo || !btnOCR || !ta) return;

  bindPointerCropEvents();
  bindInputs();
  hookAudioCorrecto();

  // fuentes/listas y fondos y adornos
  crearListaFuentes(1);
  crearListaFuentes(2);
  cargarFondosDev();
  cargarAdornosF2();
  cargarTexturasF2();

  if (typeof window.initPickrEnHosts === "function") {
    window.initPickrEnHosts("#dev1OpColorHost, #dev1ColorHost, #dev2FondoHost, #dev2ColorHost");
  }

  // estado inicial
// estado inicial
btnRecortar.style.display = "none";
btnListo.style.display = "none";
btnOCR.style.display = "none";

btnRecortar.disabled = true;
btnRecortar.style.opacity = "0.6";

syncBtnCrear();
ta.addEventListener("input", syncBtnCrear);
ocrSetStatus("✅ Cargá una imagen, recortá si querés y tocá Crear devocional.");
   
  // cargar imagen
  input.addEventListener("change", ()=>{
    const file = input.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = ()=>{
DEV.img = image;

if (btnFinal) btnFinal.style.display = "none";
btnOCR.style.display = "none";
btnRecortar.style.display = "inline-flex";
btnListo.style.display = "inline-flex";

// reset crop
DEV.crop = null;
DEV.start = null;
DEV.drawing = false;

DEV.recortando = true;
btnRecortar.disabled = false;
btnRecortar.style.opacity = "1";

fitCanvasToImage(DEV.img, 300);
DEV.crop = devCrearCropCuadradoInicial();
draw();

      if (boxCanvas) boxCanvas.classList.remove("hidden");

// ✅ OCR local: mantenemos el flujo limpio, sin Functions
const boxText = $("devTextoBox");
if (boxText) boxText.classList.add("hidden");

ta.value = "";
syncBtnCrear();

URL.revokeObjectURL(url);
ocrSetStatus("✅ Imagen cargada. Ajustá el recorte y tocá OCR.");
    };

    image.src = url;
  });

// entrar en modo recorte
btnRecortar.addEventListener("click", ()=>{
  if (!DEV.img) { alert("Primero cargá una imagen"); return; }

  DEV.recortando = true;
  DEV.start = null;
  DEV.drawing = false;

  btnRecortar.style.display = "inline-flex";
  btnListo.style.display = "inline-flex";
  btnOCR.style.display = "none";

  draw();
});

// confirmar recorte
btnListo.addEventListener("click", ()=>{
  if (!DEV.img) { alert("Primero cargá una imagen"); return; }

  DEV.recortando = false;
  DEV.start = null;
  DEV.drawing = false;

  btnRecortar.style.display = "none";
  btnListo.style.display = "none";
  btnOCR.style.display = "inline-flex";

  draw();
});

   // OCR
  btnOCR.addEventListener("click", async ()=>{
    if (!DEV.img) { alert("Primero cargá una imagen"); return; }

    btnOCR.disabled = true;
    btnOCR.style.opacity = "0.6";
    ocrSetStatus("⏳ Enviando imagen al OCR…");

    try{
      const blob = await getCroppedBlob();
      if (!blob) return;

      const imageBase64 = await blobToBase64(blob);

      const r = await fetch(OCR_URL, {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ imageBase64 })
      });

      const data = await r.json().catch(()=> ({}));
      if (!r.ok) {
        ocrSetStatus("❌ Error OCR: " + (data?.error || data?.detail || r.status));
        return;
      }

      const text = (data?.text || "").trim();
      if (!text) {
        ocrSetStatus("⚠️ No se detectó texto.");
        return;
      }

      DEV.rawText = text;
      ta.value = text;

      const boxText = $("devTextoBox");
      if (boxText) boxText.classList.remove("hidden");

      syncBtnCrear();
      ocrSetStatus("✅ OCR listo.");
      await devAbrirFase0();

      btnOCR.style.display = "none";

    }catch(e){
      console.error(e);
      ocrSetStatus("❌ Error OCR: " + (e?.message || e));
    }finally{
      btnOCR.disabled = false;
      btnOCR.style.opacity = "1";
    }
  });
   
 // CREAR DEVOCIONAL => construir bloques y abrir fase 1
if (btnCrear) {
  btnCrear.addEventListener("click", ()=>{
    const texto = (ta.value || "").trim();
    if (!texto) { alert("Primero necesitás texto (OCR o pegado)."); return; }

    const { p1, p2, audioText } = buildBloquesFromOCR(texto);

    DEV.p1 = p1;
    DEV.p2 = p2;
    DEV.audioText = audioText;
DEV.f2.userChanged = false; // ✅ nuevo devocional => permitir sugerencia inicial
DEV.f2.textoSigueF1 = true; // ✅ Fase 2 vuelve a seguir color/borde de Fase 1
DEV.f1.userChanged = false; // ✅ nuevo devocional => permitir sugerencia inicial fase 1
     
    // reset gate audio
    DEV.audioOk = false;
    devSetFinalButtons(false);

    // ===== FASE 1: setear opacidad + color desde inputs
    DEV.f1.op = Number($("dev1Opacidad")?.value || 0.35);
    DEV.f1.color = $("dev1Color")?.value || "#000000";
    DEV.f1.opColor = $("dev1OpColor")?.value || "#000000";

// abrir fase 1 primero (para poder medir tamaño real)
abrirModal("modalDevFase1");

// render inicial rápido
devRenderFase(1);

// ✅ esperar 1 frame para que el layout tenga tamaño real
(async ()=>{
  // ✅ esperar layout real
  await new Promise(r => requestAnimationFrame(()=>requestAnimationFrame(r)));

  // ✅ esperar que la fuente esté lista (clave para medir bien)
  if (document.fonts?.ready) await document.fonts.ready;

  // ✅ ahora sí medir
  const sugerido = sugerirTamanoVersiculoAuto(p1.versiculo);

  DEV.f1.size = sugerido;

  const s1 = $("dev1Tamano");
  if (s1) s1.value = fmtSize(sugerido);

  devRenderFase(1);
})();
     
  });
}

} // ✅ CIERRA initDevocionales()   
/* =========================================================
   INIT
   ========================================================= */
async function esperarFirebaseListo(timeoutMs = 8000){
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (window.__FB && window.__FB_API && window.__UID) return true;
    await new Promise(r => setTimeout(r, 80));
  }
  return false;
}

async function resolverAdminYArrancar(){
  const ok = await esperarFirebaseListo();
  if (!ok) {
    // igual arranca UI, pero va a mostrar “No encuentro Firebase listo…”
    cargarDevocionales();
    return;
  }

  try{
    const { db } = window.__FB;
    const { ref, get } = window.__FB_API;

    const uid = window.__UID;
    const [admin, colaborador] = await Promise.all([
      get(ref(db, "admins/" + uid)),
      get(ref(db, "colaboradores/" + uid))
    ]);
    if (window.__UID !== uid) return;
    window.__ES_ADMIN = !!admin.val();
    window.__ES_COLABORADOR = !!colaborador.val();
  }catch(e){
    console.warn("No pude chequear permisos de creación:", e);
  }

  // mostrar/ocultar botón +
  const btnNuevo = document.getElementById("btnDevNuevo");
  if (btnNuevo) btnNuevo.style.display = devPuedeCrear() ? "inline-flex" : "none";

  cargarDevocionales();
}

document.addEventListener("DOMContentLoaded", ()=>{
  initDevocionales();
  devInitFinalizadoHook();
  devMostrarHome();
  resolverAdminYArrancar();
});

function isAdmin(){
  // si biblia.js te setea este flag, lo usamos
  return !!window.__ES_ADMIN;
}

function devPuedeCrear(){
  return !!window.__UID && !!(window.__ES_ADMIN || window.__ES_COLABORADOR);
}

window.devPrivacidadLabel = function(){
  const chk = document.getElementById("devOracionPublica");
  const txt = document.getElementById("devOracionPrivacidadTxt");
  if (!txt) return;
  txt.textContent = chk?.checked ? "Público" : "Solo yo";
};

function devAsegurarModalOracion(){
  if (document.getElementById("modalDevOracion")) return;

  const div = document.createElement("div");
  div.id = "modalDevOracion";
  div.className = "modal-overlay";
  div.setAttribute("aria-hidden", "true");

  div.innerHTML = `
    <div class="modal-contenido" style="
      max-width: 540px;
      background: #fff;
      border-radius: 20px;
      box-shadow: 0 14px 34px rgba(0,0,0,.24);
      padding: 16px 14px 14px;
      box-sizing: border-box;
    ">
      <button type="button" class="cerrar-modal" onclick="devCerrarModalOracion()">✕</button>

      <h3 style="margin:0 0 12px; text-align:center;">🙏</h3>

<div style="
  display:flex;
  align-items:center;
  gap:10px;
  margin-bottom:10px;
">
  <label style="font-size:13px; font-weight:700;">Color</label>
  <input id="devOracionColor" type="hidden" value="#fff4b8">
  <button
    type="button"
    id="devOracionColorHost"
    class="pickr-host"
    data-target="#devOracionColor"
    aria-label="Color oración"></button>
</div>

      <textarea
        id="devOracionTexto"
        placeholder="Escribí tu oración o comentario..."
        style="
          width:100%;
          min-height:150px;
          border:1px solid #d3d3d3;
          border-radius:16px;
          padding:14px 12px;
          font:inherit;
          font-size:14px;
          line-height:1.45;
          resize:vertical;
          box-sizing:border-box;
        "
      ></textarea>

      <div style="
        margin-top:12px;
        padding:10px 12px;
        border:1px solid #e5e5e5;
        border-radius:14px;
        background:#fafafa;
      ">
        <label style="
          display:flex;
          align-items:center;
          gap:8px;
          font-size:14px;
          cursor:pointer;
        ">
          <input type="checkbox" id="devOracionPublica" onchange="devPrivacidadLabel()">
          <span id="devOracionPrivacidadTxt">Público</span>
        </label>
      </div>

      <div style="
        display:flex;
        justify-content:center;
        gap:10px;
        margin-top:16px;
      ">
        <button type="button" class="btn-primary" onclick="devGuardarOracionDevocional()">
          Guardar
        </button>

        <button type="button" class="btn-primary" onclick="devCerrarModalOracion()">
          Cancelar
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(div);

  div.addEventListener("click", (e)=>{
    if (e.target === div) devCerrarModalOracion();
  });
}

window.devAbrirModalOracion = function(uidOwner, tsKey){
  devAsegurarModalOracion();

  DEV.oracionDevOwner = String(uidOwner || "");
  DEV.oracionDevTs = Number(tsKey || 0);
  DEV.oracionDevActual = `${DEV.oracionDevOwner}_${DEV.oracionDevTs}`;

  if (!DEV.oracionDevOwner || !DEV.oracionDevTs) {
    alert("No encontré el devocional para adjuntar la oración.");
    return;
  }

  const ta = document.getElementById("devOracionTexto");
  const chk = document.getElementById("devOracionPublica");

  if (ta) ta.value = "";
  if (chk) chk.checked = true;

  // ✅ resetea valor real + color visual del selector
  devSetColorOracionVisual(DEV_ORACION_COLOR_DEFAULT);

  devPrivacidadLabel();
  abrirModal("modalDevOracion");

  setTimeout(()=>{
    if (typeof window.initPickrEnHosts === "function") {
      window.initPickrEnHosts("#devOracionColorHost");
    }

    // ✅ lo repetimos después de inicializar Pickr,
    // porque Pickr a veces recuerda visualmente el color anterior
    devSetColorOracionVisual(DEV_ORACION_COLOR_DEFAULT);

    document.getElementById("devOracionTexto")?.focus();
  }, 80);
};

window.devCerrarModalOracion = function(){
  cerrarModal("modalDevOracion");
};

window.devGuardarOracionDevocional = async function(){
  const fb = window.__FB;
  const api = window.__FB_API;
  const uid = window.__UID;

  if (!fb || !api || !uid) {
    alert("Tenés que estar logueado.");
    return;
  }

  const texto = (document.getElementById("devOracionTexto")?.value || "").trim();
  const publica = !!document.getElementById("devOracionPublica")?.checked;
  const color = devLeerColorOracionSeguro();

  if (!texto) {
    alert("Escribí algo primero.");
    return;
  }

  if (!DEV.oracionDevOwner || !DEV.oracionDevTs) {
    alert("No encontré el devocional.");
    return;
  }

  const { db } = fb;
  const { ref, push, set } = api;

  try {
    const pathsBase = devOracionPaths(DEV.oracionDevOwner, DEV.oracionDevTs);
    const newRef = push(ref(db, pathsBase.basePrivada));
    const comentId = newRef.key;

    const paths = devOracionPaths(DEV.oracionDevOwner, DEV.oracionDevTs, comentId);

    const oracionData = {
      autorUid: uid,
      texto,
      publica,
      destacado: false,
      color,
      fecha: Date.now()
    };

    // ✅ 1) principal
    await set(ref(db, paths.privadaItem), oracionData);

    // ✅ 2) copia propia para que el autor pueda editar/borrar desde Compartidos
    if (paths.miaItem) {
      await set(ref(db, paths.miaItem), {
        ...oracionData,
        uidOwner: DEV.oracionDevOwner,
        tsKey: DEV.oracionDevTs
      });
    }

    // ✅ 3) copia pública para que Compartidos pueda leer sin permission_denied
    if (publica === true) {
      await set(ref(db, paths.publicaItem), {
        ...oracionData,
        uidOwner: DEV.oracionDevOwner,
        tsKey: DEV.oracionDevTs
      });
    }

    if (typeof devToast === "function") {
      devToast("🙏 Guardado");
    }

    devCerrarModalOracion();

  } catch (e) {
    console.error(e);
    alert("❌ No se pudo guardar.\n\nDetalle: " + (e?.message || e));
  }
};

function devToast(msg){
  let t = document.getElementById("devToast");

  if (!t){
    t = document.createElement("div");
    t.id = "devToast";
    t.style.position = "fixed";
    t.style.bottom = "80px";
    t.style.left = "50%";
    t.style.transform = "translateX(-50%)";
    t.style.background = "#111";
    t.style.color = "#fff";
    t.style.padding = "10px 16px";
    t.style.borderRadius = "12px";
    t.style.fontSize = "14px";
    t.style.zIndex = "99999";
    t.style.opacity = "0";
    t.style.transition = "opacity .25s ease";
    document.body.appendChild(t);
  }

  t.textContent = msg;
  t.style.opacity = "1";

  clearTimeout(t._hide);
  t._hide = setTimeout(()=>{
    t.style.opacity = "0";
  }, 1600);
}

async function cargarGuardadosEnMiPanel(){
  const fb = window.__FB;
  const api = window.__FB_API;
  const uid = window.__UID;

  DEV.panelGuardados = new Set();
  DEV.panelGuardadosLoaded = false;

  if (!fb || !api || !uid) return;

  const { db } = fb;
  const { ref, get } = api;

  try{
    const snap = await get(ref(db, `panelImagenesPersonal/${uid}`));
    const val = snap.val() || {};

    Object.values(val).forEach(it => {
      if (!it || typeof it !== "object") return;

      const key = String(it.devocionalKey || "");

      if (key) DEV.panelGuardados.add(key);
    });

    DEV.panelGuardadosLoaded = true;
  } catch(e){
    console.warn("No pude cargar guardados de Mi Panel:", e);
  }
}

function devKeyPublicado(it){
  return String(it?.id || "");
}

function devYaGuardadoEnPanel(it){
  const key = devKeyPublicado(it);
  return DEV.panelGuardados.has(key);
}

window.devGuardarPublicadoEnMiPanel = async function(itId){
  const fb = window.__FB;
  const api = window.__FB_API;
  const uid = window.__UID;

 if (!fb || !api || !uid) {
  if (typeof window.abrirLoginParaGuardarMiPanel === "function") {
    window.abrirLoginParaGuardarMiPanel();
  } else {
    window.location.href = "login.html";
  }
  return;
}

  const item = (window.__DEV_ITEMS_PUBLICADOS || []).find(x => x.id === itId);
  if (!item) {
    alert("No encontré ese devocional.");
    return;
  }

  const key = devKeyPublicado(item);
  if (devYaGuardadoEnPanel(item)) {
  devToast("💙 Ya lo tenías guardado");
  return;
}

  const { db } = fb;
  const { ref, set } = api;

  const ts = Date.now();
  const dbPath = `panelImagenesPersonal/${uid}/${ts}`;

  try{
    await set(ref(db, dbPath), {
  url: item.url || "",
  fecha: ts,
  origen: "devocional_publicado",
  tipoTexto: "devocional",
  textoLibre: item.texto || "",
  audioOk: !!item.audioOk,
  audioGithubUrl: item.audioGithubUrl || "",
  cita: item.cita || "",
  versiculo: item.versiculo || "",
  devocionalKey: key,
  sourceUid: item.uidOwner || "",
  sourceTs: item.tsKey || 0
});

    DEV.panelGuardados.add(key);
   
    const btn = document.querySelector(`[data-dev-save="${itId}"]`);
    if (btn) {
      btn.innerHTML = `<i class="fa-solid fa-heart-circle-check"></i>`;
      btn.disabled = true;
      btn.classList.add("guardado");
       devToast("💙 Guardado en Mi Panel");
      btn.setAttribute("aria-label", "Guardado en Mi Panel");
      btn.title = "Ya guardado en Mi Panel";
    }

  } catch(e){
    console.error(e);
    alert("❌ No se pudo guardar en Mi Panel.\n\nDetalle: " + (e?.message || e));
  }
};

function devMoverAddDebajoGaleria(){
  const row = $("devIndexRow");
  const top = $("devTopRow");

  if (!row || !top) return;

  top.classList.add("devTopRowDebajo");

  // ✅ mueve la fila del + debajo de la galería horizontal
  if (top.previousElementSibling !== row) {
    row.insertAdjacentElement("afterend", top);
  }
}

async function cargarDevocionales(){
  const fb  = window.__FB;
  const api = window.__FB_API;

  const row  = $("devIndexRow");
  const feed = $("devFeed");
  if (row)  row.innerHTML  = "";
 if (feed) feed.innerHTML = `<div class="dev-loading-msg">Cargando devocionales...</div>`;

const btnNuevo = $("btnDevNuevo");
if (btnNuevo) {
  btnNuevo.style.display = devPuedeCrear() ? "inline-flex" : "none";
  btnNuevo.onclick = ()=> {
    if (!devPuedeCrear()) return;
    devMostrarCrear();
    // ✅ abrir selector de imagen directo
    const inp = document.getElementById("devImg");
    if (inp) inp.click();
  };
}

// ✅ baja el + debajo de la galería
devMoverAddDebajoGaleria();

  const btnVolver = $("btnDevVolverHome");
  if (btnVolver) btnVolver.onclick = ()=> devMostrarHome();

  if (!fb || !api) {
    if (feed) feed.innerHTML = `<div style="opacity:.8; padding:10px;">
      No encuentro Firebase listo (window.__FB / window.__FB_API).<br>
      Asegurate que biblia.js inicializa Firebase y setea esas variables.
    </div>`;
    return;
  }

  await cargarGuardadosEnMiPanel();
  const { db } = fb;
  const { ref, onValue } = api;

  const r = ref(db, "devocionalesIglesia");

  onValue(r, (snap)=>{
    const val = snap.val() || {};

    const items = [];
    for (const [uid, byTs] of Object.entries(val)) {
      if (!byTs || typeof byTs !== "object") continue;

      for (const [ts, it] of Object.entries(byTs)) {
        if (!it || typeof it !== "object") continue;

        items.push({
          id: `${uid}_${ts}`,
          uidOwner: uid,
          tsKey: Number(ts) || 0,
          ...it
        });
      }
    }

    items.sort((a,b)=>(b.fecha||b.tsKey||0)-(a.fecha||a.tsKey||0));
    window.__DEV_ITEMS_PUBLICADOS = items;
    if(window.__UID)devGuardarUsosPublicados(window.__UID,devMapaPublicados(items.filter(it=>it.uidOwner===window.__UID)));
    devFondosReordenarGaleria();
    if (!items.length) {
      if (feed) feed.innerHTML = `<div style="opacity:.8; padding:10px;">
        No hay devocionales todavía.<br>
        ${devPuedeCrear() ? "Tocá el botón + para crear el primero." : "Todavía no se publicó ninguno."}
      </div>`;
      if (row) row.innerHTML = "";
      return;
    }

    renderDevIndex(items);
    renderDevFeed(items);
  });
}

function fmtFecha(ts){
  try{
    const d = new Date(ts);
    return d.toLocaleDateString("es-AR", { day:"2-digit", month:"2-digit", year:"2-digit" });
  }catch{ return ""; }
}

function capitalizarCitaBonita(s){
  s = String(s || "").trim();
  if (!s) return "";

  return s
    .toLocaleLowerCase("es")
    .split(/\s+/)
    .map(palabra => {
      if (!palabra) return palabra;

      // si empieza con número, por ejemplo "1"
      if (/^\d+$/.test(palabra)) return palabra;

      return palabra.charAt(0).toLocaleUpperCase("es") + palabra.slice(1);
    })
    .join(" ");
}

function getCitaDeTexto(texto){
  let t = String(texto || "").trim();
  if (!t) return "";

  // ✅ acepta Mateo 6.6 y lo convierte a Mateo 6:6
  t = t.replace(/(\d+)\.(\d+)(?!\d)/g, "$1:$2");

  // ✅ busca referencias tipo:
  // Juan 3:16
  // 1 Juan 4:8
  // Cantares 2:1-3
  const re = /((?:[1-3]\s+)?[A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]+)*)\s+(\d+)\s*:\s*(\d+(?:-\d+)?)/g;

  let match;
  let ultima = "";

  while ((match = re.exec(t)) !== null) {
    ultima = `${match[1]} ${match[2]}:${match[3]}`;
  }

  // ✅ si no encuentra cita, devolvemos vacío en vez de "Devocional"
  return ultima ? capitalizarCitaBonita(ultima) : "";
}

function renderDevIndex(items){
  const row = $("devIndexRow");
  if (!row) return;
  row.innerHTML = "";

  items.forEach((it)=>{
    const cita  = capitalizarCitaBonita(it.cita || getCitaDeTexto(it.texto) || "") || "Devocional";
    const fecha = fmtFecha(it.fecha || it.tsKey || 0);

    const card = document.createElement("div");
    card.className = "devIndexCard";

    card.innerHTML = `
      <div class="devIndexBar devIndexBarTop">${cita}</div>

      <div class="devIndexImgWrap">
        <img src="${it.url || ""}" alt="dev">
      </div>

      <div class="devIndexBar devIndexBarBottom">${fecha}</div>
    `;

    card.onclick = ()=>{
      const el = document.getElementById("devBig_" + it.id);
      el?.scrollIntoView({ behavior:"smooth", block:"start" });
    };

    row.appendChild(card);
  });
}

/* =========================================================
   RENDER REUTILIZABLE: DEVOCIONAL PUBLICADO
   - Lo usa Iglesia ahora.
   - Lo va a poder usar Compartidos después sin rehacer la card.
   ========================================================= */

function devHtml(v = "") {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function devAttr(v = "") {
  return devHtml(v)
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function devJs(v = "") {
  return String(v ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, " ");
}

/* =========================================================
   ORACIONES DEVOCIONAL — helpers seguros
   ========================================================= */
const DEV_ORACION_COLOR_DEFAULT = "#fff4b8";

function devColorHexValido(hex){
  return /^#[0-9a-fA-F]{6}$/.test(String(hex || "").trim());
}

function devSetColorOracionVisual(color = DEV_ORACION_COLOR_DEFAULT){
  const c = devColorHexValido(color) ? color : DEV_ORACION_COLOR_DEFAULT;

  const input = document.getElementById("devOracionColor");
  if (input) input.value = c;

  const host = document.getElementById("devOracionColorHost");
  if (!host) return;

  host.dataset.color = c;
  host.dataset.value = c;
  host.style.background = c;
  host.style.backgroundColor = c;
  host.style.setProperty("--pickr-color", c);

  const interno = host.querySelector(".pcr-button, button");
  if (interno) {
    interno.style.background = c;
    interno.style.backgroundColor = c;
    interno.style.color = c;
  }

  ["_pickr", "__pickr", "pickr"].forEach(k => {
    try {
      if (host[k] && typeof host[k].setColor === "function") {
        host[k].setColor(c, true);
      }
    } catch {}
  });
}

function devLeerColorOracionSeguro(){
  const v = document.getElementById("devOracionColor")?.value || DEV_ORACION_COLOR_DEFAULT;
  return devColorHexValido(v) ? v : DEV_ORACION_COLOR_DEFAULT;
}

function devEsErrorPermiso(e){
  return /permission_denied|permission denied/i.test(
    String(e?.message || e?.code || e || "")
  );
}

function devOracionPaths(uidOwner, tsKey, comentId = ""){
  const owner = String(uidOwner || "");
  const ts = String(tsKey || "");
  const id = String(comentId || "");
  const uid = window.__UID || "";

  const basePrivada = `devocionalesOraciones/${owner}/${ts}`;
  const basePublica = `devocionalesOracionesPublicas/${owner}/${ts}`;
  const baseMia = uid ? `devocionalesOracionesMias/${uid}/${owner}_${ts}` : "";

  return {
    basePrivada,
    basePublica,
    baseMia,

    privadaItem: id ? `${basePrivada}/${id}` : "",
    publicaItem: id ? `${basePublica}/${id}` : "",
    miaItem: id && baseMia ? `${baseMia}/${id}` : ""
  };
}

async function devSafeGetPath(db, refFn, path){
  if (!path) {
    return { ok:false, val:{}, error:new Error("Path vacío") };
  }

  try {
    const getFn = window.__FB_API?.get;

    if (typeof getFn !== "function") {
      throw new Error("Firebase get no está listo");
    }

    const snap = await getFn(refFn(db, path));

    return {
      ok: true,
      val: snap.val() || {},
      error: null
    };

  } catch(e) {
    return {
      ok: false,
      val: {},
      error: e
    };
  }
}

function devCombinarOraciones(...raws){
  const out = {};

  raws.forEach(raw => {
    Object.entries(raw || {}).forEach(([id, it]) => {
      if (!it || typeof it !== "object") return;
      out[id] = { ...(out[id] || {}), ...it };
    });
  });

  return out;
}

async function devBuscarOracionData(uidOwner, tsKey, comentId){
  const fb = window.__FB;
  const api = window.__FB_API;
  if (!fb || !api) return null;

  const { db } = fb;
  const { ref, get } = api;
  const p = devOracionPaths(uidOwner, tsKey, comentId);

  const lecturas = await Promise.all([
    devSafeGetPath(db, ref, p.miaItem),
    devSafeGetPath(db, ref, p.publicaItem),
    devSafeGetPath(db, ref, p.privadaItem)
  ]);

  for (const r of lecturas) {
    if (r.ok && r.val && typeof r.val === "object" && Object.keys(r.val).length) {
      return r.val;
    }
  }

  return null;
}

function devEsAdminActual(){
  return typeof isAdmin === "function" && isAdmin();
}

function devAccionUrl(it = {}) {
  return String(it.url || it.shareUrl || it.storagePath || "").trim();
}

function devRenderDevocionalCardHTML(it = {}, opciones = {}) {
  const idPrefix = opciones.idPrefix ?? "devBig_";
  const domId = opciones.domId ?? `${idPrefix}${it.id || ""}`;

  const mostrarBorrar = opciones.mostrarBorrar ?? !!isAdmin();
  const mostrarOracion = opciones.mostrarOracion ?? true;
  const mostrarListaOraciones = opciones.mostrarListaOraciones ?? true;
  const mostrarGuardar = opciones.mostrarGuardar ?? true;
  const mostrarCompartir = opciones.mostrarCompartir ?? true;
  const mostrarDescargar = opciones.mostrarDescargar ?? true;

  const extraDespuesAudio = opciones.extraDespuesAudio || "";
  const extraFinal = opciones.extraFinal || "";
  const extraAcciones = opciones.extraAcciones || "";

  // ✅ para Compartidos después: podremos pasar un delete distinto,
  // que borre solo de Compartidos y NO el devocional original.
  const borrarHtmlPersonalizado = opciones.borrarHtml || "";

 const uidOwner = devJs(it.uidOwner || it.sourceUid || it.ownerUid || it.devocionalUid || "");
const tsKey = Number(it.tsKey || it.sourceTs || it.devocionalTs || 0);
  const storagePath = devJs(it.storagePath || "");
  const itemId = devJs(it.id || "");

  const urlAccion = devAccionUrl(it);
  const urlJs = devJs(urlAccion);
  const urlAttr = devAttr(it.url || urlAccion || "");

  const yaGuardado = devYaGuardadoEnPanel(it);

  const saveBtnHtml = mostrarGuardar ? `
    <button class="btn-primary ${yaGuardado ? "guardado" : ""}" type="button"
      data-dev-save="${devAttr(it.id || "")}"
      onclick="devGuardarPublicadoEnMiPanel('${itemId}')"
      aria-label="${yaGuardado ? "Guardado en Mi Panel" : "Guardar en Mi Panel"}"
      title="${yaGuardado ? "Ya guardado en Mi Panel" : "Guardar en Mi Panel"}"
      ${yaGuardado ? "disabled" : ""}>
      <i class="fa-solid ${yaGuardado ? "fa-heart-circle-check" : "fa-heart-circle-plus"}"></i>
    </button>
  ` : ``;

  const audioHtml = it.audioGithubUrl ? `
    <div class="devAudioBox">
      <audio controls preload="none" src="${devAttr(it.audioGithubUrl)}"></audio>
    </div>
  ` : ``;

  const deleteTopBtnHtml = borrarHtmlPersonalizado || (mostrarBorrar ? `
    <button class="btn-primary devDanger devDeleteTopBtn" type="button"
      onclick="devBorrarDevocional('${uidOwner}','${tsKey}','${storagePath}')"
      aria-label="Borrar"
      title="Borrar">
      <i class="fa-solid fa-trash"></i>
    </button>
  ` : ``);

  return `
    <div class="devBigCard" id="${devAttr(domId)}" style="position:relative;" data-dev-card-id="${devAttr(it.id || "")}">
      ${deleteTopBtnHtml}

      <img src="${urlAttr}" alt="dev grande" loading="lazy">

      ${audioHtml}

      ${extraDespuesAudio}

      <div class="devBigActions">
        ${mostrarOracion ? `
          <button class="btn-primary" type="button"
            onclick="devAbrirModalOracion('${uidOwner}', '${tsKey}')"
            aria-label="Adjuntar oración"
            title="Adjuntar oración">
            🙏
          </button>
        ` : ``}

        ${mostrarListaOraciones ? `
          <button class="btn-primary" type="button"
            onclick="devAbrirListaOraciones('${uidOwner}', '${tsKey}')"
            aria-label="Ver oraciones"
            title="Ver oraciones">
            <i class="fa-solid fa-receipt"></i>
          </button>
        ` : ``}

        ${saveBtnHtml}

        ${mostrarCompartir ? `
          <button class="btn-primary" type="button"
            onpointerdown="devWarmShareImage('${urlJs}', 'devocional.png')"
            ontouchstart="devWarmShareImage('${urlJs}', 'devocional.png')"
            onclick="devCompartirImagenItem('${urlJs}', 'devocional.png')"
            aria-label="Compartir"
            title="Compartir">
            <i class="fa-solid fa-share-nodes"></i>
          </button>
        ` : ``}

        ${mostrarDescargar ? `
          <button class="btn-primary" type="button"
            onclick="devDescargarImagenItem('${urlJs}', 'devocional.png')"
            aria-label="Descargar PNG"
            title="Descargar PNG">
            <i class="fa-solid fa-download"></i>
          </button>
        ` : ``}

        ${extraAcciones}
      </div>

      ${extraFinal}
    </div>
  `;
}

// ✅ función pública para que Compartidos pueda reutilizarla después
window.devRenderDevocionalCardHTML = devRenderDevocionalCardHTML;

function renderDevFeed(items){
  const feed = $("devFeed");
  if (!feed) return;
  feed.innerHTML = "";

  devPrecacheFeedImages(items);

  items.forEach((it)=>{
    feed.insertAdjacentHTML("beforeend", devRenderDevocionalCardHTML(it, {
      idPrefix: "devBig_",
      mostrarBorrar: isAdmin(),
      mostrarOracion: true,
      mostrarListaOraciones: true,
      mostrarGuardar: true,
      mostrarCompartir: true,
      mostrarDescargar: true
    }));
  });
}

function devAsegurarModalListaOraciones(){
  if (document.getElementById("modalDevListaOraciones")) return;

  const div = document.createElement("div");
  div.id = "modalDevListaOraciones";
  div.className = "modal-overlay";

  div.innerHTML = `
    <div class="modal-contenido" style="max-width:520px;">
      <button type="button" class="cerrar-modal" onclick="devCerrarListaOraciones()">✕</button>

      <h3 style="margin-top:0; text-align:center;">🙏 Oraciones</h3>

      <div id="devListaOracionesContenido" style="
        max-height:320px;
        overflow:auto;
        display:flex;
        flex-direction:column;
        gap:10px;
      ">
        <div style="text-align:center; font-size:13px; opacity:.6;">
          Cargando...
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(div);

  div.addEventListener("click", (e)=>{
    if (e.target === div) devCerrarListaOraciones();
  });
}

window.devAbrirListaOraciones = async function(uidOwner, tsKey){
  devAsegurarModalListaOraciones();

  abrirModal("modalDevListaOraciones");

  const box = document.getElementById("devListaOracionesContenido");
  if (box) {
    box.innerHTML = `
      <div style="text-align:center; font-size:13px; opacity:.6;">
        Cargando...
      </div>
    `;
  }

  const fb = window.__FB;
  const api = window.__FB_API;
  const uid = window.__UID;

  if (!fb || !api) {
    if (box) box.innerHTML = `<div style="text-align:center; opacity:.6;">Firebase no listo</div>`;
    return;
  }

  uidOwner = String(uidOwner || "");
  tsKey = String(tsKey || "");

  if (!uidOwner || !tsKey || tsKey === "0") {
    if (box) {
      box.innerHTML = `<div style="text-align:center; opacity:.6;">No encontré el devocional.</div>`;
    }
    return;
  }

  const { db } = fb;
  const { ref, get } = api;

  try{
    const paths = devOracionPaths(uidOwner, tsKey);

    // ✅ Primero público y copia propia.
    // ✅ El privado puede dar permission_denied y NO debe romper el modal.
    const [pubRes, miaRes, privRes] = await Promise.all([
      devSafeGetPath(db, ref, paths.basePublica),
      devSafeGetPath(db, ref, paths.baseMia),
      devSafeGetPath(db, ref, paths.basePrivada)
    ]);

    [pubRes, miaRes, privRes].forEach(r => {
      if (!r.ok && !devEsErrorPermiso(r.error)) {
        console.warn("Lectura oración falló:", r.error);
      }
    });

    const raw = devCombinarOraciones(
      pubRes.val,
      miaRes.val,
      privRes.val
    );

    const entries = Object.entries(raw);

    if (!entries.length) {
      box.innerHTML = `<div style="text-align:center; opacity:.6;">Sin oraciones visibles todavía</div>`;
      return;
    }

    const visibles = entries
      .map(([id, it]) => ({ id, ...(it || {}) }))
      .filter(it => it.publica === true || (uid && it.autorUid === uid) || devEsAdminActual())
      .sort((a,b)=>(b.fecha||0)-(a.fecha||0));

    if (!visibles.length){
      box.innerHTML = `<div style="text-align:center; opacity:.6;">No hay oraciones visibles para vos</div>`;
      return;
    }

    const uidJs = devJs(uidOwner);
    const tsJs = devJs(tsKey);

    box.innerHTML = visibles.map(it=>{
      const soyYo = uid && it.autorUid === uid;
      const puedeEditar = soyYo || devEsAdminActual();

      const autorTxt = soyYo ? "Tú" : (it.publica ? "Hermano/a" : "Privada");
      const fondo = devColorHexValido(it.color) ? it.color : "#f5f5f5";
      const fechaTxt = it.fecha ? fmtFecha(it.fecha) : "";
      const idJs = devJs(it.id);

      return `
        <div style="
          background:${fondo};
          padding:12px;
          border-radius:14px;
          font-size:14px;
          box-sizing:border-box;
          display:flex;
          flex-direction:column;
          gap:8px;
        ">
          <div style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:10px;
            font-size:12px;
            opacity:.75;
          ">
            <span>${devHtml(autorTxt)}</span>
            <span>${devHtml(fechaTxt)}</span>
          </div>

          <div style="
            white-space:pre-wrap;
            line-height:1.45;
            word-break:break-word;
          ">${devHtml(it.texto || "")}</div>

${puedeEditar ? `
  <div style="
    display:flex;
    justify-content:flex-end;
    align-items:center;
    gap:6px;
  ">
    <button
      class="btn-primary"
      type="button"
      onclick="devEditarOracionPropia('${uidJs}','${tsJs}','${idJs}')"
      title="Editar oración"
      aria-label="Editar oración"
      style="
        width:29px;
        height:29px;
        min-width:29px;
        min-height:29px;
        padding:0;
        border-radius:999px;
        display:inline-flex;
        align-items:center;
        justify-content:center;
      "
    >
      <i class="fa-solid fa-pen" style="font-size:11px; line-height:1;"></i>
    </button>

    <button
      class="btn-primary devDanger"
      type="button"
      onclick="devBorrarOracionPropia('${uidJs}','${tsJs}','${idJs}')"
      title="Borrar oración"
      aria-label="Borrar oración"
      style="
        width:29px;
        height:29px;
        min-width:29px;
        min-height:29px;
        padding:0;
        border-radius:999px;
        display:inline-flex;
        align-items:center;
        justify-content:center;
      "
    >
      <i class="fa-solid fa-trash" style="font-size:11px; line-height:1;"></i>
    </button>
  </div>
` : ``}
        </div>
      `;
    }).join("");

  } catch(e){
    console.error(e);
    if (box) {
      box.innerHTML = `<div style="text-align:center; opacity:.6;">Error al cargar</div>`;
    }
  }
};

window.devCerrarListaOraciones = function(){
  cerrarModal("modalDevListaOraciones");
};

function devCerrarPantallasOracion(){
  try {
    const activo = document.activeElement;
    if (activo && typeof activo.blur === "function") activo.blur();
  } catch {}

  cerrarModal("modalDevListaOraciones");
  cerrarModal("modalDevOracion");

  const alguno = document.querySelector(".modal-overlay.abierto");
  if (!alguno) document.body.classList.remove("modal-open");
}

function devRefrescarPantallaTrasOracion(){
  try {
    if (typeof window.renderCompartidos === "function") {
      window.renderCompartidos();
    }
  } catch {}

  try {
    if (typeof cargarDevocionales === "function") {
      cargarDevocionales();
    }
  } catch {}
}

window.devBorrarOracionPropia = async function(uidOwner, tsKey, comentId){
  const fb = window.__FB;
  const api = window.__FB_API;
  const uid = window.__UID;

  if (!fb || !api || !uid) {
    alert("Tenés que estar logueado.");
    return;
  }

  const ok = confirm("¿Borrar esta oración?");
  if (!ok) return;

  const { db } = fb;
  const { ref, remove } = api;

  if (typeof remove !== "function") {
    alert("❌ Firebase remove no está listo.");
    return;
  }

  try{
    const paths = devOracionPaths(uidOwner, tsKey, comentId);

    const tareas = [
      paths.privadaItem,
      paths.publicaItem,
      paths.miaItem
    ]
      .filter(Boolean)
      .map(path => remove(ref(db, path)));

    const res = await Promise.allSettled(tareas);
    const algunoOk = res.some(r => r.status === "fulfilled");

    if (!algunoOk) {
      throw res.find(r => r.status === "rejected")?.reason || new Error("No se pudo borrar.");
    }

    if (typeof devToast === "function") {
      devToast("🗑 Oración borrada");
    }

    // ✅ NO volvemos a abrir el modal de lista.
    // Cerramos y volvemos a la pantalla normal donde estabas.
    devCerrarPantallasOracion();
    devRefrescarPantallaTrasOracion();

  } catch(e){
    console.error(e);
    alert("❌ No se pudo borrar.\n\nDetalle: " + (e?.message || e));
  }
};

window.devEditarOracionPropia = async function(uidOwner, tsKey, comentId){
  const fb = window.__FB;
  const api = window.__FB_API;
  const uid = window.__UID;

  if (!fb || !api || !uid) {
    alert("Tenés que estar logueado.");
    return;
  }

  const { db } = fb;
  const { ref, set } = api;

  // ✅ No usamos update porque en tu app window.__FB_API.update no está cargado.
  // Usamos set conservando todos los datos anteriores.
  if (typeof set !== "function") {
    alert("❌ Firebase set no está listo.");
    return;
  }

  try{
    const data = await devBuscarOracionData(uidOwner, tsKey, comentId);

    if (!data) {
      alert("No encontré la oración.");
      return;
    }

    if (data.autorUid && data.autorUid !== uid && !devEsAdminActual()) {
      alert("Solo podés editar tus propias oraciones.");
      return;
    }

    const nuevoTexto = prompt("Editar oración:", data.texto || "");
    if (nuevoTexto == null) return;

    const limpio = String(nuevoTexto || "").trim();
    if (!limpio) {
      alert("La oración no puede quedar vacía.");
      return;
    }

    const paths = devOracionPaths(uidOwner, tsKey, comentId);

    const dataActualizadaBase = {
      ...data,
      autorUid: data.autorUid || uid,
      texto: limpio,
      editado: Date.now()
    };

    const targets = [
      {
        path: paths.privadaItem,
        data: dataActualizadaBase
      },
      {
        path: paths.miaItem,
        data: {
          ...dataActualizadaBase,
          uidOwner: String(uidOwner || ""),
          tsKey: Number(tsKey || 0)
        }
      },
      dataActualizadaBase.publica === true ? {
        path: paths.publicaItem,
        data: {
          ...dataActualizadaBase,
          uidOwner: String(uidOwner || ""),
          tsKey: Number(tsKey || 0)
        }
      } : null
    ].filter(x => x && x.path);

    const res = await Promise.allSettled(
      targets.map(t => set(ref(db, t.path), t.data))
    );

    const algunoOk = res.some(r => r.status === "fulfilled");

    if (!algunoOk) {
      throw res.find(r => r.status === "rejected")?.reason || new Error("No se pudo editar.");
    }

    if (typeof devToast === "function") {
      devToast("✏️ Oración actualizada");
    }

    // ✅ No abrimos modal después de editar.
    // Volvemos a la pantalla normal.
    devCerrarPantallasOracion();
    devRefrescarPantallaTrasOracion();

  } catch(e){
    console.error(e);
    alert("❌ No se pudo editar.\n\nDetalle: " + (e?.message || e));
  }
};

window.devBorrarDevocional = async (uidOwner, tsKey) => {
  if (!isAdmin()) { 
    alert("Solo admin."); 
    return; 
  }

  const ok = confirm("¿Borrar este devocional?\n\nEsto elimina el registro de la Iglesia.\n\nLa imagen en R2 no se borra desde este paso.");
  if (!ok) return;

  const fb  = window.__FB;
  const api = window.__FB_API;
  if (!fb || !api) { 
    alert("Firebase no listo."); 
    return; 
  }

  const { db } = fb;
  const { ref, remove } = api;

  try {
    const dbPath = `devocionalesIglesia/${uidOwner}/${tsKey}`;
    await remove(ref(db, dbPath));

    alert("✅ Devocional borrado.");
  } catch (e) {
    console.error(e);
    alert("❌ No se pudo borrar.\n\nDetalle: " + (e?.message || e));
  }
};

window.devReproducirAudioItem = (url)=>{
  if (!url) { alert("Este devocional no tiene audio."); return; }

  // abrir modal de audio
  if (typeof window.abrirModalAudio === "function") window.abrirModalAudio();
  else $("modalAudio")?.classList.add("abierto");

  const audio = $("audioPreview");
  if (audio) {
    audio.src = url;
    audio.load();
    audio.play().catch(()=>{});
  }

  const est = $("audioEstado");
  if (est) est.textContent = "Reproduciendo audio del devocional…";
};

function base64ToBlob(b64, contentType="application/octet-stream"){
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return new Blob([bytes], { type: contentType });
}

// =========================
// LOADING SIMPLE
// =========================
function devBusyEnsure(){
  let box = document.getElementById("devBusyGlobal");
  if (box) return box;

  box = document.createElement("div");
  box.id = "devBusyGlobal";
  box.style.position = "fixed";
  box.style.inset = "0";
  box.style.background = "rgba(0,0,0,.38)";
  box.style.display = "none";
  box.style.alignItems = "center";
  box.style.justifyContent = "center";
  box.style.zIndex = "99999";

  box.innerHTML = `
    <div style="
      min-width:220px;
      max-width:88vw;
      background:#fff;
      color:#222;
      border-radius:16px;
      padding:18px 16px;
      text-align:center;
      box-shadow:0 10px 30px rgba(0,0,0,.18);
      font-family:inherit;
    ">
      <div id="devBusyText" style="font-size:16px; font-weight:700;">Procesando…</div>
      <div style="margin-top:10px; font-size:13px; opacity:.75;">Por favor esperá un momento</div>
    </div>
  `;

  document.body.appendChild(box);
  return box;
}

function devBusyShow(msg){
  const box = devBusyEnsure();
  const t = document.getElementById("devBusyText");
  if (t) t.textContent = msg || "Procesando…";
  box.style.display = "flex";
}

function devBusyHide(){
  const box = document.getElementById("devBusyGlobal");
  if (box) box.style.display = "none";
}

// =========================
// CACHE DEL PNG PARA SHARE
// =========================
window.__devShareCache = window.__devShareCache || new Map();

function devShareKey(url, fileName){
  return `${url}__${fileName}`;
}

window.devWarmShareImage = async function(url, fileName="devocional.png"){
  try{
    if (!url) return null;

    const key = devShareKey(url, fileName);
    const cached = window.__devShareCache.get(key);

    if (cached?.file) return cached.file;
    if (cached?.promise) return await cached.promise;

    const promise = (async ()=>{
      const blob = await fetchDevocionalBlob(url);
      const file = new File([blob], fileName, { type:"image/png" });
      window.__devShareCache.set(key, { file });
      return file;
    })();

    window.__devShareCache.set(key, { promise });
    return await promise;
  } catch(e){
    console.warn("No pude precalentar share:", e);
    return null;
  }
};

// =========================
// ✅ CON FUNCTIONS COMPARTIR Y DESCARGAR
// Usa descargarImagenR2: baja ARCHIVO REAL desde R2
// =========================

const DEV_R2_DOWNLOAD_URL = R2_WORKER_URL;

function devNombreArchivoSeguro(fileName = "devocional.png"){
  return String(fileName || "devocional.png")
    .trim()
    .replace(/[\/\\:*?"<>|]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 120) || "devocional.png";
}

function devProxyImagenUrl(url, fileName = "devocional.png", descargar = false){
  return DEV_R2_DOWNLOAD_URL +
    "?url=" + encodeURIComponent(url) +
    "&nombre=" + encodeURIComponent(devNombreArchivoSeguro(fileName)) +
    "&descargar=" + (descargar ? "1" : "0");
}

async function fetchDevocionalBlob(url, fileName = "devocional.png"){
  if (!url) throw new Error("No hay URL de imagen");

  const proxyUrl = devProxyImagenUrl(url, fileName, false);

  const r = await fetch(proxyUrl, { cache: "no-store" });

  if (!r.ok) {
    const txt = await r.text().catch(() => "");
    throw new Error("No pude bajar PNG (" + r.status + ") " + txt);
  }

  const blob = await r.blob();

  if (!blob || !blob.size) {
    throw new Error("La imagen bajó vacía");
  }

  return blob;
}

function devPrecacheFeedImages(items){
  // ✅ desactivado: evitamos ensuciar consola con CORS
}

window.devDescargarImagenItem = async function(url, fileName = "devocional.png"){
  try{
    if (!url) throw new Error("No hay URL");

    fileName = devNombreArchivoSeguro(fileName);

    devBusyShow("⏳ Preparando descarga…");

    const blob = await fetchDevocionalBlob(url, fileName);

    if (devEsAPKAndroid() && window.AndroidVida?.descargarArchivoBase64) {
      await devAndroidDescargarBlob(blob, fileName, blob.type || "image/png");
      return;
    }

    const objUrl = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = objUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(objUrl), 2000);

  }catch(e){
    console.error(e);
    alert("❌ No se pudo descargar.\n\nDetalle: " + (e?.message || e));
  }finally{
    devBusyHide();
  }
};

window.devDescargarAudioItem = async function(audioUrl, baseName = "Audio_devocional"){
  try{
    if (!audioUrl) return false;

    const r = await fetch(audioUrl);
    if (!r.ok) throw new Error("No pude bajar el audio (" + r.status + ")");

    const blob = await r.blob();

    const ext =
      blob.type.includes("mpeg") ? "mp3" :
      blob.type.includes("wav")  ? "wav" :
      blob.type.includes("ogg")  ? "ogg" :
      "mp3";

    const fileName = `${baseName}.${ext}`;

    if (devEsAPKAndroid() && window.AndroidVida?.descargarArchivoBase64) {
      await devAndroidDescargarBlob(
        blob,
        fileName,
        blob.type || "audio/mpeg"
      );
      return true;
    }

    const objUrl = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = objUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    return true;

  }catch(e){
    console.warn("No se pudo descargar audio:", e);
    return false;
  }
};

window.devDescargarDevocionalItem = async function(url, fileName = "devocional.png", audioUrl = "", audioBaseName = "Audio_devocional"){
  try{
    await window.devDescargarImagenItem(url, fileName);

    if (audioUrl) {
      setTimeout(() => {
        window.devDescargarAudioItem(audioUrl, audioBaseName);
      }, 400);
    }
  }catch(e){
    console.error(e);
    alert("❌ No se pudo descargar el devocional.\n\nDetalle: " + (e?.message || e));
  }
};

window.devCompartirImagenItem = async function(url, fileName = "devocional.png"){
  try{
    if (!url) throw new Error("No hay URL");

    fileName = devNombreArchivoSeguro(fileName);

    devBusyShow("⏳ Preparando para compartir…");

    let file = null;

    try {
      file = await window.devWarmShareImage?.(url, fileName);
    } catch(e) {
      file = null;
    }

    if (!file) {
      const blob = await fetchDevocionalBlob(url, fileName);
      file = new File([blob], fileName, { type: blob.type || "image/png" });
    }

    if (devEsAPKAndroid() && window.AndroidVida?.compartirArchivoBase64) {
      await devAndroidCompartirBlob(file, fileName, file.type || "image/png");
      return;
    }

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: "Devocional",
        files: [file]
      });
      return;
    }

    const objUrl = URL.createObjectURL(file);

    const a = document.createElement("a");
    a.href = objUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(objUrl), 2000);

    alert("Tu navegador no permite compartir archivo directo. Se descargó la imagen para compartirla manualmente.");

  } catch (e) {
    if (window.vaShareCancelado?.(e)) {
      return;
    }

    console.error(e);
    alert("No pude compartir el devocional.");
  } finally {
    devBusyHide();
  }
};
// El editor sólo abarca el versículo/cita en Fase 1 y el texto en Fase 2.
function devAplicarEditorTexto(fase, stage, interactivo = false) {
  const st = fase === 1 ? DEV.f1 : DEV.f2;
  const source = fase === 1
    ? `${DEV.p1?.versiculo || ''}\n${DEV.p1?.cita || ''}`
    : `${DEV.p2?.reflexion || ''}\n${DEV.p2?.oracion || ''}`;
  if (st.editorSource !== source) { st.editor = {}; st.editorSource = source; }
  st.editor ||= {};
  const target = stage.querySelector(`[data-va-editor-block="dev${fase}"]`);
  if (!target) return;
  const scale = stage.offsetWidth / 1080;
  const bodyOutline = devHexSeguro(st.outlineColor) || outlineColor(st.color);
  target.style.textShadow = devSombrasTexto(fase, st.color, scale * 1.25, bodyOutline);
  target.style.webkitTextStroke = `${((fase === 1 ? .78 : .72) * scale).toFixed(2)}px ${bodyOutline}`;
  target.style.paintOrder = "stroke fill";
  if (fase === 1) {
    target.style.setProperty('--va-rich-highlight-color', devRgba(st.opColor || '#000000', st.efectoTexto === 'luz' ? 0 : st.op ?? .35));
    target.style.setProperty('--va-rich-highlight-spread', `${11 * scale}px`);
  }
  const opts = {stage, target, state:fase===2 && st._editorAplicado ? st._editorAplicado : st.editor, fontPx:st.size * scale, baseFontSize:st.size, defaultUnderline:st.style.underline,
    baseOutline: bodyOutline,
    outlineShadow: elegido => devSombrasTexto(fase, st.color, scale * 1.25, elegido),
    formatControls: `.dev-stepper,.pickr-host,#dev${fase}Upper,#dev${fase}Bold,#dev${fase}Italic,#dev${fase}Under,#dev${fase}BtnFuentes,#dev${fase}ListaFuentes`,
    controlsRoot: $(`modalDevFase${fase}`),
    onSelectionChange: selection => {
      const input = $(`dev${fase}Tamano`);
      if (input) input.value = String(selection ? Math.round(selection.size * 10) / 10 : st.size);
      const color = $(`dev${fase}Color`);
      if (color) {
        color.value = selection ? selection.color : st.color;
        devSetHostColorVisual(`dev${fase}ColorHost`, color.value);
      }
      const outline = $(`dev${fase}OutlineColor`);
      if (outline) {
        outline.value = selection ? selection.outlineColor : opts.baseOutline;
        devSetHostColorVisual(`dev${fase}OutlineColorHost`, outline.value);
      }
      for (const [key,suffix] of [['upper','Upper'],['bold','Bold'],['italic','Italic'],['underline','Under']]) {
        $(`dev${fase}${suffix}`)?.classList.toggle('activo', selection ? selection[key] : st.style[key]);
      }
    },
    bounds: fase === 1 ? {left:.07,right:.93,top:.14,bottom:.86} : devLimitesTextoF2(stage),
    onChange: () => {
      if(fase===2)Object.assign(st.editor,opts.state);
      st.userChanged = true;
      devInvalidarPNGFinal();
    }
  };
  recuperarCajaTexto(st.editor);
  if (interactivo) montarEditorTexto(opts);
  else aplicarCajaTexto(opts);
}

function devDibujarEditorCanvas(ctx, fase, stageExistente = null) {
  const st = fase === 1 ? DEV.f1 : DEV.f2;
  st.editor ||= {};
  const stage = stageExistente || document.createElement('div');
  if (!stageExistente) {
    Object.assign(stage.style, {position:'fixed',left:'-12000px',top:'0',width:'1080px',height: fase === 1 ? '1080px' : '840px',pointerEvents:'none',overflow:'hidden'});
    const wrap = document.createElement('div');
    Object.assign(wrap.style, {position:'absolute',inset:fase === 1?'6%':'16px'});
    const text = document.createElement('div');
    Object.assign(text.style, {position:'absolute',inset:'0',fontFamily:st.fuente,color:st.color,fontStyle:st.style.italic?'italic':'normal',textTransform:st.style.upper?'uppercase':'none',textAlign:'center'});
    text.innerHTML = fase === 1 ? buildFase1HTML(st.size,1) : buildFase2HTML(st.size,1);
    wrap.appendChild(text); stage.appendChild(wrap);document.body.appendChild(stage);
  }
  try {
    const target = stage.querySelector(`[data-va-editor-block="dev${fase}"]`);
    const outline = devHexSeguro(st.outlineColor) || outlineColor(st.color);
    // La misma escala y color en preview, captura web y Canvas de Android.
    target.style.textShadow = devSombrasTexto(fase, st.color, 1.25, outline);
    dibujarCajaTexto(ctx, {stage,target,state:st.editor,fontPx:st.size,color:st.color,baseOutline:outline,
      defaultUnderline:st.style.underline,outline,
      outlineShadow: elegido => devSombrasTexto(fase, st.color, 1.25, elegido),
      stroke:fase === 1 ? .78 : .72,
      highlight:fase === 1 && st.efectoTexto !== 'luz' ? devRgba(st.opColor || '#000000',st.op ?? .35) : '',spread:11});
  } finally { if (!stageExistente) stage.remove(); }
}
