import {leerLocal} from './sin-conexion-almacen.js?v=20261222-11';
import { efectosPaleta, cuartoColorPaleta, colorPaleta, fondoPaletaCSS } from "./fondos-paleta.js?v=20261207-1";
import { sombraIluminacionTexto, actualizarBotonLuzWrapper } from "./efectos-devocional.js?v=20261216-5";
import { paginarNotaConSentido } from './paginacion-notas.js?v=20261216-1';
import { actualizarAdorno, activarAdorno, esperarAdorno } from "./adornos-editor.js?v=20261102-notas-compartir-7";
import { interpretarMarkdownNota, enlaceNotaSeguro } from "./notas-markdown.js?v=20261119-notas-1";
import { elegirResolucionImagen, dimensionesExportacion, conProgresoExportacion } from "./exportacion-imagen.js?v=20261102-agenda-imagenes-8";
import { referenciasDePublicacion, referenciasHTML, disenosDeImagen, agregarDisenoImagen, combinarDisenosImagen, carruselImagenHTML, disenoActivoDeCard } from "./publicaciones-imagen.js?v=20261109-medios-1";
import { normalizarUrlImagen, obtenerBlobImagen, subirArchivoR2 } from './carga-imagenes.js?v=20261109-medios-1';
import { actualizarCapaTexturas, esperarCapaTexturas, montarControlesTextura, margenesTexturas,
  ajustarSeleccionTexturas, alternarTextura, prepararTexturasDiseno, ajustarOpacidadTextura,
  opacidadTexturaActiva } from "./texturas-editor.js?v=20261110-carga-2";
import { elegirFondoEnPreview, cancelarFondoEnCarga, esperarFondoEnCarga, montarOpcionesColorEditor, aplicarColorEditor, colorEnCanvas, ordenarFondos, registrarUsoFondoGenerado, configurarUsoFondos, combinarUsoFondos, cargarFondoBlob, prepararMiniaturas, prepararGaleriaRecursos, marcarRecursosGaleria, fuentesEditorImagen, montarEditorTexto, aplicarFormatoSeleccion, alternarFormatoSeleccion, restaurarControlesTexto, aplicarSubrayadoTexto, desactivarEditorTexto, crearInstantaneaPreview, esperarFuentesPreview, dibujarCajaTexto, recuperarCajaTexto } from "./imagen-editor.js?v=20261229-26";

// ================= IMPORTS FIREBASE =================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithCredential
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  runTransaction,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import {onValue, get, set, remove} from "./firebase-lecturas.js?v=20261222-11";

// ================= FIREBASE CONFIG =================
import {firebaseConfig} from './firebase-config.js?v=20261222-9';

// ================= ☁️ R2 =================
// ✅ SIN FIREBASE FUNCTIONS: Biblia usa Cloudflare Worker + R2
const R2_WORKER_URL = "https://subir-imagen-r2.vidaabundante-tristansuarez.workers.dev";

const R2_DOWNLOAD_URL = R2_WORKER_URL;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

console.log("✅ biblia.js imagen/notas/resaltados", "20260826-1");

const VA_ANDROID_ID_TOKEN_KEY = "__VA_ANDROID_ID_TOKEN__";
let vaLoginAndroidEnCurso = false;

function vaEsAndroidAPK() {
  const ua = navigator.userAgent || "";

  let esPorUrl = false;

  try {
    const params = new URLSearchParams(window.location.search || "");
    esPorUrl = params.get("apk") === "1" || params.get("android") === "1";
  } catch (e) {}

  return (
    esPorUrl ||
    !!window.__VIDA_ANDROID_APK__ ||
    /VidaAbundanteAndroidApp/i.test(ua) ||
    localStorage.getItem("vida_abundante_android_apk") === "1"
  );
}

window.vaEsAndroidAPK = vaEsAndroidAPK;

window.vaIniciarSesionGoogle = function() {
  try {
    if (
      vaEsAndroidAPK() &&
      window.AndroidVida &&
      typeof window.AndroidVida.loginGoogle === "function"
    ) {
      window.AndroidVida.loginGoogle();
      return;
    }
  } catch (e) {}

  window.location.href = "login.html";
};

window.vaLoginAndroidError = function(mensaje = "") {
  alert("No pude iniciar sesión con Google: " + (mensaje || "intentá nuevamente."));
};

async function vaConsumirLoginAndroidPendiente() {
  const idToken = localStorage.getItem(VA_ANDROID_ID_TOKEN_KEY) || "";

  if (!idToken || navigator.onLine === false) return false;

  vaLoginAndroidEnCurso = true;

  try {
    const credential = GoogleAuthProvider.credential(idToken);

    await signInWithCredential(auth, credential);

    localStorage.removeItem(VA_ANDROID_ID_TOKEN_KEY);
    localStorage.removeItem("VA_VISITANTE_OK");
    localStorage.setItem("vida_abundante_android_apk", "1");

    vaLoginAndroidEnCurso = false;

    const params = new URLSearchParams(location.search);

    if (params.get("loginOk") !== "1") {
 window.location.replace(
  vaEsAndroidAPK()
    ? "/VidaAbundante/?apk=1&loginOk=1"
    : "/VidaAbundante/?loginOk=1"
);
    }

    return true;
  } catch (error) {
    console.error("Error login Android APK:", error);

    vaLoginAndroidEnCurso = false;
    localStorage.removeItem(VA_ANDROID_ID_TOKEN_KEY);

    alert("No pude iniciar sesión desde la app. Probá nuevamente.");

    return false;
  }
}

window.vaLoginAndroidConGoogle = async function(idToken = "") {
  if (!idToken) return;

  localStorage.setItem(VA_ANDROID_ID_TOKEN_KEY, idToken);
  await vaConsumirLoginAndroidPendiente();
};

vaConsumirLoginAndroidPendiente();

// ================= PWA: INSTALAR / COMPARTIR APP =================
let vaInstallPromptPendiente = null;

function vaAppEstaInstalada() {
  return (
    vaEsAndroidAPK() ||
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

function vaUrlApp() {
  return "https://vidaabundante-tristansuarez.github.io/VidaAbundante/";
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  vaInstallPromptPendiente = e;

  if (typeof window.vaActualizarBotonInstalarApp === "function") {
    window.vaActualizarBotonInstalarApp();
  }
});

window.addEventListener("appinstalled", () => {
  vaInstallPromptPendiente = null;

  if (typeof window.vaActualizarBotonInstalarApp === "function") {
    window.vaActualizarBotonInstalarApp();
  }
});

window.vaActualizarBotonInstalarApp = function() {
  const btn = document.getElementById("btnOpcionInstalarApp");
  if (!btn) return;

  if (vaAppEstaInstalada()) {
    btn.style.display = "none";
    return;
  }

  btn.style.display = "inline-flex";
};

window.vaCompartirApp = async function() {
  const url = vaUrlApp();
  const texto = "Vida Abundante App";

  try {
    if (navigator.share) {
      await navigator.share({
        title: "Vida Abundante",
        text: texto,
        url
      });
      return;
    }

    await navigator.clipboard.writeText(url);
    alert("Link de la app copiado.");
  } catch (e) {
    if (window.vaShareCancelado?.(e)) return;

    try {
      await navigator.clipboard.writeText(url);
      alert("Link de la app copiado.");
    } catch (_) {
      prompt("Copiá este link para compartir la app:", url);
    }
  }
};

window.vaInstalarAppDesdeMenu = async function() {
  try {
    if (vaAppEstaInstalada()) {
      alert("La app ya está instalada en este dispositivo.");
      vaActualizarBotonInstalarApp();
      return;
    }

    if (vaInstallPromptPendiente) {
      vaInstallPromptPendiente.prompt();

      try {
        await vaInstallPromptPendiente.userChoice;
      } catch (e) {}

      vaInstallPromptPendiente = null;
      vaActualizarBotonInstalarApp();
      return;
    }

    const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");

    if (esIOS) {
      alert("Para instalar en iPhone: tocá Compartir y luego “Agregar a pantalla de inicio”.");
      return;
    }

    alert("Si no aparece el cartel de instalación, abrí el menú de Chrome y tocá “Instalar app” o “Agregar a pantalla principal”.");
  } catch (e) {
    console.warn("No pude iniciar instalación:", e);
    alert("No pude abrir la instalación automática. Probá desde el menú del navegador: “Instalar app”.");
  }
};

// ================= 🙏 BOTÓN PEDIDO DE ORACIÓN EN MENÚ =================
function vaAsegurarExtrasMenuSesion() {
  const modal = document.getElementById("loginModal");
  if (!modal) return;

if (!document.getElementById("vaMenuSesionExtraStyle")) {
  const st = document.createElement("style");
  st.id = "vaMenuSesionExtraStyle";
  st.textContent = `
    #btnOpcionPedidoOracion{
      grid-column:1 / -1 !important;
      min-height:38px !important;
      width:100% !important;
      background:linear-gradient(135deg, #fff3b0, var(--ui-azul-claro, #bcdcff)) !important;
      color:#000 !important;
      font-weight:900 !important;
      box-shadow:0 6px 18px rgba(0,0,0,.10);
    }

    #btnOpcionPedidoOracion i{
      color:#000 !important;
    }

    #loginModal .opciones-sesion-actions{
      display:grid !important;
      grid-template-columns:1fr 1fr !important;
      gap:10px !important;
      width:100% !important;
    }

    #loginModal .opciones-sesion-actions > button{
      width:100% !important;
      min-width:0 !important;
      max-width:none !important;
      min-height:38px !important;
      height:38px !important;
      padding:0 12px !important;
      border-radius:999px !important;

      display:inline-flex !important;
      align-items:center !important;
      justify-content:center !important;
      gap:8px !important;

      white-space:nowrap !important;
      font-weight:900 !important;
      box-sizing:border-box !important;
    }

    #btnOpcionDevocionales,
    #btnOpcionAgenda,
    #btnOpcionABC,
    #btnOpcionRecursos{
      grid-column:auto !important;
    }

    #loginModal .va-opciones-footer{
      justify-content:center !important;
    }

    #loginModal.va-app-instalada #btnOpcionInstalarApp{
      display:none !important;
    }

    #loginModal.va-app-instalada .va-opciones-footer{
      display:flex !important;
      justify-content:center !important;
      align-items:center !important;
      gap:10px !important;
    }

    #loginModal.va-app-instalada .va-opciones-footer > button{
      flex:0 0 132px !important;
      max-width:150px !important;
    }

      /* =========================================
       MODAL ABIERTO SOLO PARA PEDIR INICIO
       DE SESIÓN
    ========================================= */

    #loginModal.va-solo-login .opciones-sesion-actions{
      display:none !important;
    }

    #loginModal.va-solo-login .va-opciones-footer,
    #loginModal.va-solo-login .opciones-sesion-footer{
      display:flex !important;
      justify-content:center !important;
      align-items:center !important;
      grid-template-columns:1fr !important;

      margin-top:14px !important;
      padding-top:0 !important;
      border-top:none !important;
    }

    #loginModal.va-solo-login .va-opciones-footer > button,
    #loginModal.va-solo-login .opciones-sesion-footer > button{
      display:none !important;
    }

    #loginModal.va-solo-login #btnOpcionLogin{
      display:inline-flex !important;
      flex-direction:row !important;
      align-items:center !important;
      justify-content:center !important;

      flex:1 1 100% !important;
      width:min(100%, 320px) !important;
      max-width:320px !important;
      min-height:52px !important;

      padding:0 18px !important;
      gap:10px !important;
      border-radius:999px !important;

      background:var(--ui-azul-claro, #bcdcff) !important;
      color:#000 !important;
      font-size:14px !important;
      font-weight:900 !important;
    }

    #loginModal.va-solo-login #btnOpcionLogin i{
      font-size:18px !important;
      color:#000 !important;
    }
    
    @media(max-width:420px){
      #loginModal .opciones-sesion-actions{
        gap:8px !important;
      }

      #loginModal .opciones-sesion-actions > button{
        font-size:13px !important;
        padding:0 9px !important;
      }
    }
  `;
  document.head.appendChild(st);
}

  const btnDevocionales = document.getElementById("btnOpcionDevocionales");

  if (btnDevocionales && !document.getElementById("btnOpcionPedidoOracion")) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btnOpcionPedidoOracion";
    btn.className = btnDevocionales.className || "";
    btn.innerHTML = `
      <i class="fa-solid fa-hands-praying"></i>
      <span>Pedido de oración</span>
    `;

btn.onclick = () => {
      try { cerrarLogin(); } catch(e) {}

      if (typeof window.vaAbrirAccesoPedidoOracion === "function") {
        window.vaAbrirAccesoPedidoOracion();
      } else if (typeof window.abrirPedidoOracionUsuario === "function") {
        window.abrirPedidoOracionUsuario();
      } else {
        alert("Todavía no cargó el formulario de pedido de oración. Cerrá y abrí la app nuevamente.");
      }
    };

    btnDevocionales.parentElement.insertBefore(btn, btnDevocionales);
  }

  vaAjustarMenuSesionInstalada();
}

window.vaCerrarAccesoPedidoOracion = function() {
  document.getElementById("modalAccesoPedidoOracion")?.remove();
  document.getElementById("modalAccesoPedidoOracionStyle")?.remove();
};

window.vaAbrirAccesoPedidoOracion = function() {
  window.vaCerrarAccesoPedidoOracion?.();

  const modal = document.createElement("div");
  modal.id = "modalAccesoPedidoOracion";

  modal.innerHTML = `
    <div class="va-pedido-acceso-box">
      <button type="button" class="va-pedido-acceso-x" onclick="vaCerrarAccesoPedidoOracion()">×</button>

      <div class="va-pedido-acceso-icon">
        <i class="fa-solid fa-person-praying"></i>
      </div>

      <h2>Pedidos de oración</h2>

      <p>Elegí qué querés hacer.</p>

      <button type="button" onclick="vaCerrarAccesoPedidoOracion(); abrirPedidoOracionUsuario();">
        <i class="fa-solid fa-plus"></i>
        <span>Hacer un pedido</span>
      </button>

      <button type="button" onclick="vaCerrarAccesoPedidoOracion(); abrirMisPedidosOracionUsuario();">
        <i class="fa-solid fa-rectangle-list"></i>
        <span>Ver mis pedidos</span>
      </button>
    </div>
  `;

  const style = document.createElement("style");
  style.id = "modalAccesoPedidoOracionStyle";
  style.textContent = `
    #modalAccesoPedidoOracion{
      position:fixed;
      inset:0;
      z-index:999999;
      background:rgba(0,0,0,.45);
      display:flex;
      align-items:center;
      justify-content:center;
      padding:16px;
    }

    .va-pedido-acceso-box{
      position:relative;
      width:min(380px, 94vw);
      background:#fff;
      color:#000;
      border-radius:24px;
      padding:20px;
      box-shadow:0 22px 70px rgba(0,0,0,.30);
      display:grid;
      gap:12px;
      text-align:center;
    }

    .va-pedido-acceso-x{
      position:absolute;
      top:10px;
      right:12px;
      width:34px;
      height:34px;
      border:none;
      border-radius:999px;
      background:rgba(0,0,0,.06);
      cursor:pointer;
      font-size:24px;
      line-height:1;
    }

    .va-pedido-acceso-icon{
      width:56px;
      height:56px;
      border-radius:999px;
      background:var(--ui-azul-claro, #bcdcff);
      color:#000;
      display:flex;
      align-items:center;
      justify-content:center;
      margin:0 auto;
      font-size:26px;
    }

    .va-pedido-acceso-box h2{
      margin:0;
      font-size:22px;
      font-weight:900;
    }

    .va-pedido-acceso-box p{
      margin:0;
      opacity:.75;
    }

    .va-pedido-acceso-box button:not(.va-pedido-acceso-x){
      border:none;
      border-radius:999px;
      padding:12px 14px;
      background:var(--ui-azul-claro, #bcdcff);
      color:#000;
      font-weight:900;
      cursor:pointer;
      display:flex;
      align-items:center;
      justify-content:center;
      gap:8px;
    }

    .va-pedido-acceso-box button:not(.va-pedido-acceso-x):hover{
      background:var(--ui-azul-hover, #a6d0ff);
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(modal);
};

function vaAjustarMenuSesionInstalada() {
  const modal = document.getElementById("loginModal");
  if (!modal) return;

  modal.classList.toggle("va-app-instalada", vaAppEstaInstalada());

  const btnInstalar = document.getElementById("btnOpcionInstalarApp");
  const btnSalir = document.getElementById("btnOpcionLogout");
  const btnCompartir = modal.querySelector(`button[onclick*="vaCompartirApp"]`);

  const footer =
    btnInstalar?.parentElement ||
    btnCompartir?.parentElement ||
    btnSalir?.parentElement;

  if (footer) {
    footer.classList.add("va-opciones-footer");
  }
}

const vaActualizarBotonInstalarAppOriginal = window.vaActualizarBotonInstalarApp;

window.vaActualizarBotonInstalarApp = function() {
  if (typeof vaActualizarBotonInstalarAppOriginal === "function") {
    vaActualizarBotonInstalarAppOriginal();
  }

  vaAjustarMenuSesionInstalada();
};

// ================= MENÚ SESIÓN (...) =================
// ================= OPCIONES SESIÓN DESDE BOTÓN (...) =================

window.toggleMenuSesion = function() {
  vaAsegurarExtrasMenuSesion();

  const modal = document.getElementById("loginModal");
  const btnLogin = document.getElementById("btnOpcionLogin");
  const btnLogout = document.getElementById("btnOpcionLogout");
  const btnDevocionales = document.getElementById("btnOpcionDevocionales");
  const btnAgenda = document.getElementById("btnOpcionAgenda");
  const btnABC = document.getElementById("btnOpcionABC");
  const btnRecursos = document.getElementById("btnOpcionRecursos");
  const btnPedidoOracion = document.getElementById("btnOpcionPedidoOracion");
  const titulo = document.getElementById("opcionesSesionTitulo");
  const texto = document.getElementById("opcionesSesionTexto");

  if (!modal || !btnLogin || !btnLogout || !titulo || !texto) return;

  /* Al abrir desde los tres puntos recuperamos el menú completo */
  modal.classList.remove("va-solo-login");

  btnLogin.innerHTML = `
    <i class="fa-brands fa-google"></i>
    <span>Ingresar</span>
  `;

  btnLogin.onclick = () => {
    window.vaIniciarSesionGoogle();
  };

  const user = auth.currentUser;
  const puedeVerRecursos =
    !!window.__ES_ADMIN ||
    !!window.__ES_COLABORADOR;

  if (btnPedidoOracion) {
    btnPedidoOracion.style.display = "inline-flex";
  }

  if (btnDevocionales) {
    btnDevocionales.style.display = "inline-flex";
  }

  if (btnAgenda) {
    btnAgenda.style.display = "inline-flex";
  }

  if (btnABC) {
    btnABC.style.display = "inline-flex";
  }

  if (btnRecursos) {
    btnRecursos.style.display =
      puedeVerRecursos ? "inline-flex" : "none";
  }

  if (typeof window.vaActualizarBotonInstalarApp === "function") {
    window.vaActualizarBotonInstalarApp();
  }

  if (user) {
    titulo.textContent = "Vida Abundante";

    texto.textContent =
      "Accesos rápidos y opciones de sesión.";

    btnLogin.style.display = "none";
    btnLogout.style.display = "inline-flex";
  } else {
    titulo.textContent = "Vida Abundante App";

    texto.textContent =
      "Podés navegar como visitante o ingresar con Google para guardar tus preferencias.";

    btnLogin.style.display = "inline-flex";
    btnLogout.style.display = "none";
  }

  modal.style.display = "flex";
  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");

  vaAjustarMenuSesionInstalada();
};

window.abrirLoginParaGuardarMiPanel = function() {
  /*
    Carga el diseño nuevo aunque el usuario todavía
    nunca haya abierto el menú de los tres puntos.
  */
  vaAsegurarExtrasMenuSesion();

  const modal = document.getElementById("loginModal");

  if (!modal) {
    window.vaIniciarSesionGoogle();
    return;
  }

  const titulo = document.getElementById("opcionesSesionTitulo");
  const texto = document.getElementById("opcionesSesionTexto");
  const btnLogin = document.getElementById("btnOpcionLogin");
  const btnLogout = document.getElementById("btnOpcionLogout");

  /*
    Esta clase oculta todos los accesos del menú
    y deja solamente el botón para ingresar.
  */
  modal.classList.add("va-solo-login");

  if (titulo) {
    titulo.textContent = "Iniciá sesión";
  }

  if (texto) {
    texto.innerHTML = `
      Para usar esta función y guardar tu contenido en
      <b>Mi Panel</b>, necesitás iniciar sesión con Google.
      <br><br>
      Así vas a poder recuperar tus preferencias y guardados
      cuando vuelvas a entrar.
    `;
  }

  if (btnLogin) {
    btnLogin.innerHTML = `
      <i class="fa-brands fa-google"></i>
      <span>Iniciar sesión con Google</span>
    `;

    btnLogin.onclick = () => {
      window.vaIniciarSesionGoogle();
    };

    btnLogin.style.display = "inline-flex";
  }

  if (btnLogout) {
    btnLogout.style.display = "none";
  }

  modal.style.display = "flex";
  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");

  vaAjustarMenuSesionInstalada();
};

window.cerrarLogin = function(){
  const modal = document.getElementById("loginModal");
  if (!modal) return;

  modal.classList.remove("abierto");
  modal.setAttribute("aria-hidden", "true");

  // ✅ cerramos limpio, pero toggleMenuSesion lo vuelve a flex cuando haga falta
  modal.style.display = "none";
};

window.vaAbrirIglesiaDesdeMenu = function(sub = "devocionales") {
  try {
    cerrarLogin();
  } catch (e) {}

    if (sub === "recursos") {
    const puedeVerRecursos = !!window.__ES_ADMIN || !!window.__ES_COLABORADOR;

    if (!puedeVerRecursos) {
      try {
        window.__IGLESIA_SUB_ACTIVA = "";
        window.__RECURSOS_SUB_ACTIVA = "";

        if (typeof guardarEstadoBiblia === "function") {
          guardarEstadoBiblia({
            seccion: "compartidos",
            subIglesia: "",
            subRecursos: ""
          });
        }

        if (typeof window.irA === "function") {
          window.irA("compartidos");
        } else if (typeof window.forzarSeccionActiva === "function") {
          window.forzarSeccionActiva("compartidos");
        }

        setTimeout(() => {
          try { window.mostrarCompartidosSub?.("todo"); } catch(e) {}
          try { window.mostrarCompartidos?.("todo"); } catch(e) {}
          try { window.scrollTo({ top: 0, behavior: "auto" }); } catch(e) {}
        }, 0);

      } catch (e) {
        console.warn("No pude abrir Compartidos:", e);
      }

      return;
    }
  }

  const elegido = ["devocionales", "subidos", "abc", "recursos"].includes(sub)
    ? sub
    : "devocionales";

  try {
    irA("iglesia");
  } catch (e) {
    try { forzarSeccionActiva("iglesia"); } catch (_) {}
  }

  setTimeout(() => {
    try {
      forzarSeccionActiva("iglesia");
      mostrarIglesiaSub(elegido);
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (e) {
      console.warn("No pude abrir Iglesia:", e);
    }
  }, 120);
};

window.vaToggleVidaAbundante = function() { irA("compartidos"); };

function actualizarNavVida(seccion){
  for(const [id,activo] of [
    ['btnNavVida',seccion==='compartidos'||seccion==='iglesia'],
    ['btnNavMis',seccion==='panel'],['btnNavBiblia',seccion==='biblia']
  ]){
    const btn=document.getElementById(id);if(!btn)continue;
    btn.classList.toggle('activo',activo);
    btn.classList.remove('modo-personal','modo-iglesia');
    if(activo)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');
  }
}

window.actualizarNavVida = actualizarNavVida;

window.cerrarSesionDesdeMenu = async function(){
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    console.error("Error cerrando sesión:", error);
    alert("No se pudo cerrar sesión. Intentá nuevamente.");
  }
};

// cerrar tocando afuera
document.addEventListener("click", function(e){
  const modal = document.getElementById("loginModal");
  const card = document.querySelector("#loginModal .opciones-sesion-card");

  if (!modal || !card) return;
  if (!modal.classList.contains("abierto")) return;

  if (modal.contains(e.target) && !card.contains(e.target)) {
    cerrarLogin();
  }
});

// FIN MODAL LOGIN 
const db = getDatabase(app);

window.__FB = { db, auth };
window.__AUTH = auth;
window.__FB_API = { ref, set, remove, onValue, get, push, runTransaction, onDisconnect };
// Presencia real de Firebase; esta ruta nunca se lee desde la copia local.
let vaConexionTemporizador;onValue(ref(db,'.info/connected'),s=>{window.__VA_DB_CONECTADA__=!!s.val();clearTimeout(vaConexionTemporizador);if(s.val())window.__VA_DB_SIN_RED__=false;else vaConexionTemporizador=setTimeout(()=>{window.__VA_DB_SIN_RED__=true;window.dispatchEvent(new Event('va-conexion-firebase'));},3000);window.dispatchEvent(new Event('va-conexion-firebase'));});

// ================= ✅ COMPARTIR: CANCELACIÓN NORMAL =================
// Android / Chrome puede devolver "Share canceled" al cerrar el compartir.
// Eso NO es error: no mostramos alert, no descargamos, no molestamos.
window.vaShareCancelado = function vaShareCancelado(e) {
  const texto = [
    e?.name || "",
    e?.message || "",
    String(e || "")
  ].join(" ").toLowerCase();

  return (
    texto.includes("aborterror") ||
    texto.includes("share canceled") ||
    texto.includes("share cancelled") ||
    texto.includes("user aborted") ||
    texto.includes("cancelado") ||
    texto.includes("cancelada")
  );
};

/* ================= ANDROID APK: COMPARTIR / DESCARGAR ARCHIVOS NATIVO ================= */

function vaArchivoABase64(file) {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();

      reader.onload = () => {
        const data = String(reader.result || "");
        resolve(data.includes(",") ? data.split(",").pop() : data);
      };

      reader.onerror = () => reject(reader.error || new Error("No pude leer el archivo."));
      reader.readAsDataURL(file);

    } catch (e) {
      reject(e);
    }
  });
}

window.vaAndroidPuedeArchivos = function() {
  return (
    typeof window.vaEsAndroidAPK === "function" &&
    window.vaEsAndroidAPK() &&
    window.AndroidVida &&
    typeof window.AndroidVida.compartirArchivoBase64 === "function" &&
    typeof window.AndroidVida.descargarArchivoBase64 === "function"
  );
};

window.vaAndroidCompartirFile = async function(file, titulo = "Vida Abundante") {
  try {
    if (!file || !window.vaAndroidPuedeArchivos()) return false;

    const base64 = await vaArchivoABase64(file);

    window.AndroidVida.compartirArchivoBase64(
      file.name || "vida_abundante.png",
      file.type || "application/octet-stream",
      base64
    );

    return true;

  } catch (e) {
    console.warn("No pude compartir por Android nativo:", e);
    return false;
  }
};

window.vaAndroidDescargarFile = async function(file, nombre = "") {
  try {
    if (!file || !window.vaAndroidPuedeArchivos()) return false;

    const base64 = await vaArchivoABase64(file);

    window.AndroidVida.descargarArchivoBase64(
      nombre || file.name || "vida_abundante.png",
      file.type || "application/octet-stream",
      base64
    );

    return true;

  } catch (e) {
    console.warn("No pude descargar por Android nativo:", e);
    return false;
  }
};

// ================= 🧯 CORTAFUEGOS REAL DE SECCIONES =================
// Evita que Biblia, Iglesia, Mi Panel y Compartidos queden visibles juntos.
function forzarSeccionActiva(seccion) {
  if(seccion!=='biblia' && vaPedirCierreItem(()=>forzarSeccionActiva(seccion)))return;
  if(seccion!=='biblia')document.getElementById('vaCrearItemPalabra')?.remove();
  const todas = ["biblia", "iglesia", "panel", "compartidos"];

  if (!todas.includes(seccion)) seccion = "compartidos";

  // ✅ Si venimos de ABC y vamos a Biblia/Panel/Compartidos,
  // primero apagamos ABC para que no deje handlers ni estilos pegados.
  if (document.body.classList.contains("en-abc") && seccion !== "iglesia") {
    try {
      window.__abcOnExit?.();
    } catch (e) {
      console.warn("No pude apagar ABC al cambiar de sección:", e);
    }
  }

  window.__SECCION_ACTIVA = seccion;

  document.body.classList.remove(
    "en-biblia",
    "en-iglesia",
    "en-panel",
    "en-compartidos"
  );

  document.body.classList.add("en-" + seccion);

  todas.forEach(s => {
    const el = document.getElementById("seccion-" + s);
    if (!el) return;

    el.style.setProperty(
      "display",
      s === seccion ? "block" : "none",
      "important"
    );
  });

  try {
    actualizarNavVida(seccion);
  } catch (e) {}

  if (seccion === "biblia") {
    try { window.setMarcadorCtx?.("biblia"); } catch(e) {}

    requestAnimationFrame(() => {
      try {
        if (typeof aplicarUIAccionesPorModo === "function") aplicarUIAccionesPorModo();
      } catch(e) {}

      try {
        if (typeof refrescarBotonGuardarMarcador === "function") refrescarBotonGuardarMarcador();
      } catch(e) {}
    });
  }

  if (seccion === "panel" && !uid) {
    setTimeout(mostrarPanelVisitante, 0);
  }
}

window.forzarSeccionActiva = forzarSeccionActiva;

// ================= ESTADO GLOBAL =================
let uid = null;
let bibliaData = [];
let bibliaDataRV = [];
let bibliaDataNTV = [];
let versionActual = "RV1960"; // "RV1960" | "NTV"
let lecturaDobleBiblia = false;
try { lecturaDobleBiblia = localStorage.getItem("va_lectura_doble_v1") === "true"; } catch {}
let vaCapituloLectura = "";

let marcados = {};
let size = 18;
let fuenteActual = "Roboto, sans-serif";
let colorActual = "#fff3b0"; // 💛 amarillo por default
let resaltadorBloqueado = true; // 🔒 nuevo estado
window.colorActual = colorActual;
window.resaltadorBloqueado = resaltadorBloqueado;

// ================= 🎨 CONFIG RESALTADORES PERSONALIZABLES =================
const DEFAULT_RESALTADORES = [
  { color: "#ffd6e8", forma: "circle" },
  { color: "#fff3b0", forma: "circle" },
  { color: "#caffd1", forma: "circle" },
  { color: "#ffc9c9", forma: "circle" },
  { color: "#ccecff", forma: "circle" },
  { color: "#e6c9ff", forma: "circle" },
  { color: "#ffe2c9", forma: "circle" },
  { color: "#efefef", forma: "circle" }
];

let resaltadoresConfig = cargarResaltadoresConfig();

async function cargarResaltadoresConfigFirebase() {
  try {
    if (!uid) return null;

    const snap = await get(ref(db, `usuariosConfig/${uid}/resaltadores`));
    const data = snap.val();

    if (Array.isArray(data) && data.length === 8) {
      return data.map(x => ({
        color: x?.color || "#fff3b0",
        forma: x?.forma === "heart" ? "heart" : "circle"
      }));
    }

    return null;
  } catch (e) {
    console.warn("No pude leer resaltadores desde Firebase:", e);
    return null;
  }
}

async function guardarResaltadoresConfigFirebase() {
  try {
    if (!uid) return;
    await set(ref(db, `usuariosConfig/${uid}/resaltadores`), resaltadoresConfig);
  } catch (e) {
    console.warn("No pude guardar resaltadores en Firebase:", e);
  }
}

async function sincronizarResaltadoresUsuario() {
  try {
    // 1) Firebase primero
    const remotos = await cargarResaltadoresConfigFirebase();

    if (Array.isArray(remotos) && remotos.length === 8) {
      resaltadoresConfig = remotos;
      guardarResaltadoresConfigLocal(); // backup local
      return;
    }

    // 2) si no había en Firebase, subimos lo local/default actual
    guardarResaltadoresConfigLocal();
    await guardarResaltadoresConfigFirebase();

  } catch (e) {
    console.warn("No pude sincronizar resaltadores del usuario:", e);
  }
}

function cargarResaltadoresConfig() {
  try {
    const raw = localStorage.getItem("resaltadoresConfig");
    const parsed = raw ? JSON.parse(raw) : null;

    if (Array.isArray(parsed) && parsed.length === 8) {
      return parsed.map(x => ({
        color: x?.color || "#fff3b0",
        forma: x?.forma === "heart" ? "heart" : "circle"
      }));
    }
  } catch (e) {
    console.warn("No pude leer resaltadoresConfig:", e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_RESALTADORES));
}

function guardarResaltadoresConfigLocal() {
  try {
    localStorage.setItem("resaltadoresConfig", JSON.stringify(resaltadoresConfig));
  } catch (e) {
    console.warn("No pude guardar resaltadoresConfig:", e);
  }
}

function obtenerConfigResaltadorActual() {
  return (
    resaltadoresConfig.find(x => x.color === colorActual) ||
    resaltadoresConfig[0] ||
    { color: "#fff3b0", forma: "circle" }
  );
}

function crearNodoFormaResaltador(color, forma = "circle") {
  const span = document.createElement("span");
  span.className = `marker-shape ${forma === "heart" ? "heart" : "circle"}`;
  span.style.setProperty("--marker-color", color || "#fff3b0");
  return span;
}

async function cargarResaltadoresUsuario() {
  if (!uid) return;

  try {
    const snap = await get(ref(db, `usuariosConfig/${uid}/resaltadores`));

    const data = snap.val();

    if (Array.isArray(data) && data.length === 8) {
      resaltadoresConfig = data.map(x => ({
        color: x?.color || "#fff3b0",
        forma: x?.forma === "heart" ? "heart" : "circle"
      }));

      guardarResaltadoresConfigLocal();
      initResaltadorCompacto();
    }

  } catch(e) {
    console.warn("No pude cargar resaltadores del usuario:", e);
  }
}

async function guardarResaltadoresUsuario() {
  if (!uid) return;

  try {
    await set(ref(db, `usuariosConfig/${uid}/resaltadores`), resaltadoresConfig);
  } catch (e) {
    console.warn("No pude guardar resaltadores del usuario:", e);
  }
}

// ================= MARCADORES (NUEVO LIMPIO) =================
let modoMarcador = false;
let seleccionMarcador = {};         // {idVersiculo:true}
let seleccionMarcadorOrden = [];    // ✅ respeta el orden real en que marcás
let marcadores = {};                // cache firebase

let panelRecursosGuardados = {};
let panelEdicionesGuardadas = {};
let panelImagenesGuardadas = {};
let panelImagenesPublicadas = {};
let panelImagenesCompartidosCache = {};
let notasCompartidasPanel = {};

// ================= ✅ INDICE DE NOTAS (para mostrar pluma) =================
window.notasBibliaIndex = window.notasBibliaIndex || {};
window.notasABCIndex    = window.notasABCIndex || {};

// (si tu código usa las variables locales, podés dejar alias)
let notasBibliaIndex = window.notasBibliaIndex;
let notasABCIndex    = window.notasABCIndex;

let ultimoMarcadorAplicado = null;  // resaltado al volver (opcional)
// ✅ cuando edito desde "Mi Panel", guardo acá la info original del marcador
window.__editMarcadorBase = null;  // {libro, capitulo, versiculos, ref}

// ================= CONTEXTO MODAL MARCADORES =================
window.__marcadorCtx = {
  origen: "biblia",   // "biblia" | "abc"
  abcEditId: null
};

window.setMarcadorCtx = function(origen, extra = {}) {
  window.__marcadorCtx = {
    origen: origen || "biblia",
    abcEditId: null,
    ...extra
  };
};

window.getMarcadorCtx = function() {
  return window.__marcadorCtx || { origen: "biblia", abcEditId: null };
};

// ========= Modo Imagen
let modoImagen = false;
let seleccionImagen = {};
let seleccionImagenOrden = [];
let fondoFinal = null;
let editorTextoBiblia = {};
let editorTextoBibliaClave = "";
let efectoTextoBiblia = "wrapper";
let fondoFinalBlobUrl = null; // ✅ fondo seguro para html2canvas
let creandoNotaLibre = false; // ✅ estado: nota sin versículo

// ✅ NUEVO: modal de imagen desde Biblia o desde Mi Panel
let origenModalImagen = "biblia";   // "biblia" | "panel"
let modoImagenLibre = false;        // true cuando el texto viene de un textarea libre
let textoLibreImagen = "";          // texto escrito manualmente en Mi Panel
let formatoImagenActual = "post"; // "post" | "story"

let imagenMetaActual = null;
window.__VA_IMG_META_ACTUAL = null;
window.__VA_PANEL_IMG_ITEMS = window.__VA_PANEL_IMG_ITEMS || {};

// ✅ EDICIÓN DE IMÁGENES DEL PANEL
// null = imagen nueva
// { id, item } = estoy editando una imagen existente
window.__VA_IMG_EDITANDO = null;
window.__VA_ULTIMA_IMG_PANEL_ID = "";

function vaImgMetaHex(color = "") {
  const c = String(color || "").trim();
  return /^#[0-9a-f]{6}$/i.test(c) ? c : "";
}

function vaImgMetaContraste(hex = "#ffffff") {
  let h = vaImgMetaHex(hex) || "#ffffff";
  h = h.replace("#", "");

  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;

  return lum > 160 ? "#000000" : "#ffffff";
}

function vaImgMetaTituloSugerido() {
  if (modoImagenLibre || origenModalImagen === "panel") {
    return "Imagen libre";
  }

  const items = getItemsImagenEnOrden();
  const ref = items.length ? referenciaImagenEnOrden(items) : "";

  return ref || "Imagen bíblica";
}

function vaImgMetaSyncColor(hex = "#fff3b0") {
  const color = vaImgMetaHex(hex) || "#fff3b0";
  const input = document.getElementById("imagenMetaColor");
  const host = document.getElementById("imagenMetaColorHost");

  if (input) input.value = color;

  if (host) {
    host.style.setProperty("--pickr-color", color);
    host.style.background = color;

    try {
      if (host._pickr) host._pickr.setColor(color);
    } catch (e) {}
  }
}

function vaImgMetaCrearModal() {
  // ✅ recreamos limpio para que no queden listeners viejos
  const viejo = document.getElementById("modalImagenMeta");
  if (viejo) viejo.remove();

  document.body.insertAdjacentHTML("beforeend", `
    <div id="modalImagenMeta" class="va-img-meta-modal" aria-hidden="true">
      <div class="va-img-meta-card">
        <button type="button" class="va-img-meta-close" id="btnImagenMetaCancelarTop">
          <i class="fa-solid fa-xmark"></i>
        </button>

        <h3>Datos de la imagen</h3>
        <p class="va-img-meta-sub">
          Podés agregar título y descripción, o tocar Omitir para guardar solo la imagen.
        </p>

        <label class="va-img-meta-label">
          Título
          <input id="imagenMetaTitulo" type="text" placeholder="Título opcional">
        </label>

        <label class="va-img-meta-label">
          Descripción
          <textarea id="imagenMetaDescripcion" placeholder="Descripción opcional"></textarea>
        </label>

        <div class="va-img-meta-color-row">
          <span>Color del contenedor</span>
          <input type="hidden" id="imagenMetaColor" value="#fff3b0">
          <button
            type="button"
            id="imagenMetaColorHost"
            class="pickr-host"
            data-target="#imagenMetaColor"
            aria-label="Color del contenedor"
          ></button>
        </div>

        <div class="va-img-meta-actions">
          <button type="button" class="btn-ghost" id="btnImagenMetaCancelar">Omitir</button>
          <button type="button" class="btn-primary" id="btnImagenMetaGuardar">
            <i class="fa-solid fa-circle-check"></i>
            Guardar
          </button>
        </div>
      </div>
    </div>
  `);

  const modal = document.getElementById("modalImagenMeta");
  const card = modal?.querySelector(".va-img-meta-card");

  const omitir = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();

    const color = vaImgMetaHex(document.getElementById("imagenMetaColor")?.value || "#fff3b0") || "#fff3b0";

    vaImgMetaCerrar({
      titulo: "",
      descripcion: "",
      color,
      omitido: true
    });
  };

  document.getElementById("btnImagenMetaCancelar")?.addEventListener("click", omitir);
  document.getElementById("btnImagenMetaCancelarTop")?.addEventListener("click", omitir);

  // ✅ FIX: tocar afuera NO guarda ni omite.
  // Antes esto podía cerrar el modal cuando intentabas seleccionar texto con el mouse.
  modal?.addEventListener("click", (e) => {
    if (e.target?.id === "modalImagenMeta") {
      e.preventDefault();
      e.stopPropagation();
    }
  });

  card?.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  document.getElementById("btnImagenMetaGuardar")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    const btn = e.currentTarget;
    if (btn) btn.disabled = true;

    const titulo = String(document.getElementById("imagenMetaTitulo")?.value || "").trim();
    const descripcion = String(document.getElementById("imagenMetaDescripcion")?.value || "").trim();
    const color = vaImgMetaHex(document.getElementById("imagenMetaColor")?.value || "#fff3b0") || "#fff3b0";

    vaImgMetaCerrar({ titulo, descripcion, color });
  });

  setTimeout(() => {
    if (typeof initPickrEnHosts === "function") {
      initPickrEnHosts("#imagenMetaColorHost");
    }
  }, 0);
}

function vaImgMetaCerrar(valor) {
  const modal = document.getElementById("modalImagenMeta");

  if (modal) {
    modal.classList.remove("abierto");
    modal.setAttribute("aria-hidden", "true");
    modal.style.display = "none";
  }

  const resolver = window.__VA_IMG_META_RESOLVE;
  window.__VA_IMG_META_RESOLVE = null;

  if (resolver) resolver(valor);
}

function pedirDatosImagenMeta(base = {}) {
  vaImgMetaCrearModal();

  const modal = document.getElementById("modalImagenMeta");
  const inputTitulo = document.getElementById("imagenMetaTitulo");
  const inputDesc = document.getElementById("imagenMetaDescripcion");

  const tituloBase = String(base?.titulo || "").trim();
  const descBase = String(base?.descripcion || "").trim();
  const colorBase = vaImgMetaHex(base?.color || base?.colorFondo || "#fff3b0") || "#fff3b0";

  if (!modal || !inputTitulo || !inputDesc) {
    return Promise.resolve({
      titulo: tituloBase,
      descripcion: descBase,
      color: colorBase
    });
  }

  // ✅ No sugerimos título.
  // Nueva imagen: queda vacío.
  // Edición: trae lo que ya tenía.
  inputTitulo.value = tituloBase;
  inputDesc.value = descBase;
  vaImgMetaSyncColor(colorBase);

  modal.style.display = "flex";
  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");

  setTimeout(() => inputTitulo.focus(), 80);

  return new Promise(resolve => {
    window.__VA_IMG_META_RESOLVE = resolve;
  });
}

function limpiarSeleccionImagenCompleta() {
  seleccionImagen = {};
  seleccionImagenOrden = [];
}

function marcarImagenEnOrden(id) {
  id = String(id || "").trim();
  if (!id) return;

  if (seleccionImagen[id]) {
    delete seleccionImagen[id];
    seleccionImagenOrden = seleccionImagenOrden.filter(x => x !== id);
    return;
  }

  seleccionImagen[id] = true;

  if (!seleccionImagenOrden.includes(id)) {
    seleccionImagenOrden.push(id);
  }
}

function getIdsImagenEnOrden() {
  const vivos = new Set(Object.keys(seleccionImagen || {}));

  seleccionImagenOrden = (seleccionImagenOrden || []).filter(id => vivos.has(id));

  Object.keys(seleccionImagen || {}).forEach(id => {
    if (!seleccionImagenOrden.includes(id)) {
      seleccionImagenOrden.push(id);
    }
  });

  return [...seleccionImagenOrden];
}

function getItemsImagenEnOrden() {
  return getIdsImagenEnOrden()
    .map(id => {
      const [Libro, Capitulo, Versiculo] = String(id || "").split("_");

      return {
        id,
        Libro,
        Capitulo: Number(Capitulo),
        Versiculo: Number(Versiculo)
      };
    })
    .filter(x => x.Libro && !isNaN(x.Capitulo) && !isNaN(x.Versiculo));
}

function rangosVersiculosImagen(nums) {
  const a = Array.from(new Set(nums.map(Number).filter(n => !isNaN(n))))
    .sort((x, y) => x - y);

  if (!a.length) return "";

  const partes = [];
  let ini = a[0];
  let ant = a[0];

  for (let i = 1; i < a.length; i++) {
    if (a[i] === ant + 1) {
      ant = a[i];
    } else {
      partes.push(ini === ant ? `${ini}` : `${ini}-${ant}`);
      ini = ant = a[i];
    }
  }

  partes.push(ini === ant ? `${ini}` : `${ini}-${ant}`);

  return partes.join(",");
}

function referenciaImagenEnOrden(items = []) {
  const grupos = [];
  const mapa = {};

  items.forEach(it => {
    const key = `${it.Libro}__${it.Capitulo}`;

    if (!mapa[key]) {
      mapa[key] = {
        Libro: it.Libro,
        Capitulo: it.Capitulo,
        versiculos: []
      };

      grupos.push(mapa[key]);
    }

    mapa[key].versiculos.push(it.Versiculo);
  });

  if (!grupos.length) return "";

  const porLibro = [];
  const mapaLibro = {};

  grupos.forEach(g => {
    if (!mapaLibro[g.Libro]) {
      mapaLibro[g.Libro] = {
        Libro: g.Libro,
        capitulos: []
      };

      porLibro.push(mapaLibro[g.Libro]);
    }

    mapaLibro[g.Libro].capitulos.push(g);
  });

  return porLibro.map(libroGrupo => {
    const partes = libroGrupo.capitulos.map(c =>
      `${c.Capitulo}:${rangosVersiculosImagen(c.versiculos)}`
    );

    return `${libroGrupo.Libro} ${partes.join(" y ")}`;
  }).join("; ");
}

// ================= ✅ HELPERS EDICIÓN IMÁGENES PANEL =================

function vaImgNormalizarUrlGuardada(url) {
  let s = String(url || "").trim();
  if (!s) return "";

  if (/^https?:\/\//i.test(s)) return s;

  if (/^(?:\.\/|\/)?pub-[a-z0-9-]+\.r2\.dev\//i.test(s)) {
    return "https://" + s.replace(/^(?:\.\/|\/)+/, "");
  }

  s = s.replace(/^https:\//i, "https://");
  s = s.replace(/^http:\//i, "http://");

  return s;
}

function vaImgItemsDesdePanelItem(item = {}) {
  return referenciasDePublicacion(item).map(r=>({id:r.id,Libro:r.libro,Capitulo:r.capitulo,Versiculo:r.versiculo}));
}

function vaImgCargarSeleccionBibliaDesdePanelItem(item = {}) {
  limpiarSeleccionImagenCompleta();

  const items = vaImgItemsDesdePanelItem(item);

  items.forEach(it => {
    seleccionImagen[it.id] = true;
    if (!seleccionImagenOrden.includes(it.id)) {
      seleccionImagenOrden.push(it.id);
    }
  });

  return items;
}

function vaImgAbrirPanelImagenesDespuesGuardar() {
  try {
    if (typeof renderPanelImagenes === "function") {
      renderPanelImagenes(panelImagenesGuardadas || {});
    }
  } catch (e) {}

  try {
    if (typeof window.irA === "function") {
      window.irA("panel");
    } else if (typeof forzarSeccionActiva === "function") {
      forzarSeccionActiva("panel");
    }
  } catch (e) {}

  setTimeout(() => {
    try {
      if (typeof window.mostrarSeccion === "function") {
        window.mostrarSeccion("imagenes");
      }
    } catch (e) {}

    try {
      if (typeof renderPanelImagenes === "function") {
        renderPanelImagenes(panelImagenesGuardadas || {});
      }
    } catch (e) {}
  }, 100);
}

// ================= ORDEN REAL PARA MARCADORES / NOTAS =================
// Copia la lógica de Crear Imagen Biblia:
// no ordena alfabéticamente, respeta el orden en que tocás los versículos.

function marcadorEscapeHTML(v = "") {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function limpiarSeleccionMarcadorCompleta() {
  seleccionMarcador = {};
  seleccionMarcadorOrden = [];
}

function marcarMarcadorEnOrden(id) {
  id = String(id || "").trim();
  if (!id) return;

  if (seleccionMarcador[id]) {
    delete seleccionMarcador[id];
    seleccionMarcadorOrden = seleccionMarcadorOrden.filter(x => x !== id);
    return;
  }

  seleccionMarcador[id] = true;

  if (!seleccionMarcadorOrden.includes(id)) {
    seleccionMarcadorOrden.push(id);
  }
}

function getIdsMarcadorEnOrden() {
  const vivos = new Set(Object.keys(seleccionMarcador || {}));

  seleccionMarcadorOrden = (seleccionMarcadorOrden || [])
    .filter(id => vivos.has(id));

  // respaldo por si alguna selección vieja quedó sin orden
  Object.keys(seleccionMarcador || {}).forEach(id => {
    if (!seleccionMarcadorOrden.includes(id)) {
      seleccionMarcadorOrden.push(id);
    }
  });

  return [...seleccionMarcadorOrden];
}

function marcadorItemDesdeId(id) {
  const partes = String(id || "").split("_");
  const Versiculo = Number(partes.pop());
  const Capitulo = Number(partes.pop());
  const Libro = partes.join("_");

  if (!Libro || !Number.isFinite(Capitulo) || !Number.isFinite(Versiculo)) {
    return null;
  }

  return {
    id,
    Libro,
    Capitulo,
    Versiculo
  };
}

function getItemsMarcadorEnOrden() {
  return getIdsMarcadorEnOrden()
    .map(marcadorItemDesdeId)
    .filter(Boolean);
}

function itemsMarcadorDesdeData(m = {}) {
  return referenciasDePublicacion(m).map(r=>({id:r.id,Libro:r.libro,Capitulo:r.capitulo,Versiculo:r.versiculo}));
}

function getItemsMarcadorParaForm(base = null) {
  if (base) return itemsMarcadorDesdeData(base);
  return getItemsMarcadorEnOrden();
}

function referenciaMarcadorEnOrden(items = []) {
  return referenciaImagenEnOrden(items);
}

function textoVersiculosMarcadorPlano(items = []) {
  const textos = [];

  items.forEach(it => {
    const vv = bibliaData.find(x =>
      x.Libro === it.Libro &&
      Number(x.Capitulo) === Number(it.Capitulo) &&
      Number(x.Versiculo) === Number(it.Versiculo)
    );

    const txt = vv ? getTextoVersiculo(vv) : "";
    if (txt) textos.push(txt);
  });

  return textos.join(" ").trim();
}

function baseEdicionMarcadorCompleta(m = {}, idMarcador = "") {
  const items = itemsMarcadorDesdeData(m);
  const esNotaLibre = items.length === 0;

  const primero = items[0] || null;
  const libroBase = primero?.Libro || "";
  const capBase = Number(primero?.Capitulo || 0);

  const idsOrden = items.map(it =>
    it.id || `${it.Libro}_${it.Capitulo}_${it.Versiculo}`
  );

  return {
    ...m,
    id: idMarcador || m.id || "",

    libro: esNotaLibre ? "" : libroBase,
    capitulo: esNotaLibre ? 0 : capBase,

    // compatibilidad vieja: solo primer libro/capítulo
    versiculos: esNotaLibre ? [] : items
      .filter(it =>
        it.Libro === libroBase &&
        Number(it.Capitulo) === Number(capBase)
      )
      .map(it => Number(it.Versiculo))
      .filter(n => !isNaN(n)),

    // ✅ sistema nuevo completo
    versiculosDetalle: esNotaLibre ? [] : items.map(it => ({
      id: it.id || `${it.Libro}_${it.Capitulo}_${it.Versiculo}`,
      libro: it.Libro,
      capitulo: Number(it.Capitulo),
      versiculo: Number(it.Versiculo)
    })),

    seleccionOrden: esNotaLibre ? [] : idsOrden,

    ref: esNotaLibre
      ? ""
      : (String(m.ref || "").trim() || referenciaMarcadorEnOrden(items)),

    textoVersiculo: esNotaLibre
      ? ""
      : (
          (String(m.textoVersiculo || m.textoBiblico || "").trim()
            ? String(m.textoVersiculo || m.textoBiblico)
            : textoVersiculosMarcadorPlano(items))
        )
  };
}

function marcadorContieneVersiculo(m, libro, capitulo, versiculo) {
  return itemsMarcadorDesdeData(m).some(it =>
    it.Libro === libro &&
    Number(it.Capitulo) === Number(capitulo) &&
    Number(it.Versiculo) === Number(versiculo)
  );
}

// ================= FONDO / TEXTURA / ADORNO: CREAR IMAGEN BIBLIA =================
// ✅ Unificado: ya no hay switch. Fondos, textura y adorno conviven siempre.
let modoFondoBiblia = "diseno"; // queda fijo para permitir textura + adorno sobre imagen/color

function bibliaNuevoEstadoFondoDiseno() {
  return {
    // "imagen" = galería Paisajes/Acuarelas/Tarjetas
    // "plano" = 1 color
    // "gradiente" = 2 a 4 colores
    baseTipo: "imagen",

    color1: "#ffffff",
    color2: "#d1eeff",
    color3: "#a6d0ff",
    usarColor2: false,
    usarColor3: false,
    usarColor4: false,
    color4: cuartoColorPaleta,

   gradienteForma: "vertical", // "vertical" | "horizontal" | "diagonal" | "radial" | "rombo" | "manchas"

    // Varias texturas pueden quedar activas al mismo tiempo.
    texturasUrls: [],
    texturaUrl: null, // compatibilidad con diseños guardados anteriormente
    texturaOpacidad: 0.22,
    texturaAjuste: "auto",
    texturaEscala: 100,

    adornoUrl: null,
   adornoTamano: 70,
   adornoTransform: {},
adornoOpacidad: 1
  };
}

let fondoDisenoBiblia = bibliaNuevoEstadoFondoDiseno();

// ✅ Copiado con criterio de Devocionales: lista explícita, así no pide archivos borrados.
const BIBLIA_TEXTURAS_DISENO = [
  { nombre: "Sin textura", url: null },

  ...Array.from({ length: 12 }, (_, i) => ({
    nombre: `Textura C${i + 1}`,
    url: `./img/texturas/c${i + 1}.png`
  })),

  ...Array.from({ length: 12 }, (_, i) => ({
    nombre: `Textura C${i + 14}`,
    url: `./img/texturas/c${i + 14}.png`
  })),

  ...Array.from({ length: 7 }, (_, i) => ({
    nombre: `Textura ${i + 1}`,
    url: `./img/texturas/${i + 1}.png`
  })),

  ...Array.from({ length: 20 }, (_, i) => ({
    nombre: `Textura ${i + 1}`,
    url: `./img/texturas/TEXTURA${i + 1}.png`
  }))
];

const BIBLIA_ADORNOS_DISENO = [
  { nombre: "Sin adorno", url: null },

  { nombre: "Adorno A1", url: "./img/ornamentos/a11.png" },
  { nombre: "Adorno A2", url: "./img/ornamentos/a22.png" },
  { nombre: "Adorno A3", url: "./img/ornamentos/a33.png" },
  { nombre: "Adorno A4", url: "./img/ornamentos/a44.png" },
  { nombre: "Adorno A5", url: "./img/ornamentos/a55.png" },
  { nombre: "Adorno A6", url: "./img/ornamentos/a66.png" },
  { nombre: "Adorno A7", url: "./img/ornamentos/a77.png" },
  { nombre: "Adorno A8", url: "./img/ornamentos/a88.png" },
  { nombre: "Adorno A9", url: "./img/ornamentos/a99.png" },
  { nombre: "Adorno A10", url: "./img/ornamentos/a100.png" },

  // ✅ No pongo O6, O9 ni O11 porque son los típicos que te dan 404 si los borraste.
  ...[1,2,3,4,5,7,8,10,12,13,14,15,16,17,18].map(n => ({
    nombre: `Ornamento ${n}`,
    url: `./img/ornamentos/O${n}.png`
  })),

  ...Array.from({ length: 13 }, (_, i) => ({
    nombre: `Adorno ${i + 1}`,
    url: `./img/ornamentos/adorno${i + 1}.png`
  }))
];

// ================= AUTO TAMAÑO PREVIEW =================
let userSetFontSize = false; // si el usuario tocó tamaño (slider o + -), queda manual hasta que cambie el texto

let textStyle = {
  upper: false,
  bold: false,
  italic: false,
  underline: false
};

function bibliaHexSeguro(color = "") {
  const c = String(color || "").trim();
  return /^#[0-9a-f]{6}$/i.test(c) ? c : "";
}

function bibliaSetHostColorVisual(hostId, color) {
  const host = document.getElementById(hostId);
  const c = bibliaHexSeguro(color) || "#ffffff";

  if (!host) return;

  host.style.setProperty("--pickr-color", c);
  host.style.background = c;
  host.style.backgroundColor = c;
}

function asegurarColorContornoBiblia() {
  const colorHost = document.getElementById("personalizarColorHost");
  if (!colorHost) return null;

  colorHost.classList.add("biblia-text-color-host");
  colorHost.title = "Color del texto";
  colorHost.setAttribute("aria-label", "Color del texto");

  const colorTexto = document.getElementById("personalizarColor")?.value || "#000000";
  const sugerido = colorOutlineDesdeBase(colorTexto);

  let input = document.getElementById("personalizarOutlineColor");

  if (!input) {
    input = document.createElement("input");
    input.type = "hidden";
    input.id = "personalizarOutlineColor";
    input.value = sugerido;
    input.dataset.manual = "0";

    colorHost.insertAdjacentElement("afterend", input);
  }

  let host = document.getElementById("personalizarOutlineHost");

  if (!host) {
    host = document.createElement("button");
    host.type = "button";
    host.id = "personalizarOutlineHost";
    host.className = "pickr-host biblia-outline-color-host";
    host.dataset.target = "#personalizarOutlineColor";
    host.title = "Color del contorno";
    host.setAttribute("aria-label", "Color del contorno");

    input.insertAdjacentElement("afterend", host);
  }

  if (!input.dataset.ready) {
    input.dataset.ready = "1";

    const handler = () => {
      if (aplicarFormatoSeleccion(document.getElementById("previewImagen"), "outlineColor", input.value)) {
        bibliaSetHostColorVisual("personalizarOutlineHost", input.value);
        invalidarRenderFinal();
        return;
      }
      input.dataset.manual = "1";
      bibliaSetHostColorVisual("personalizarOutlineHost", input.value);
      actualizarPreview();
      invalidarRenderFinal();
    };

    input.addEventListener("input", handler);
    input.addEventListener("change", handler);
  }

  if (!host.dataset.pickrReady && typeof initPickrEnHosts === "function") {
    setTimeout(() => {
      initPickrEnHosts("#personalizarOutlineHost");
    }, 0);
  }

  for (const selector of [colorHost, host]) {
    montarOpcionesColorEditor(selector, () => ({
      titulo: selector.title,
      fondo: fondoDisenoBiblia.baseTipo === "imagen" ? fondoFinalBlobUrl || fondoFinal : "",
      tomarColor: () => window.bibliaAbrirCuentagotasWrapper(selector)
    }));
  }

  bibliaSetHostColorVisual("personalizarOutlineHost", input.value || sugerido);

  return input;
}

// ================= 🧠 MEMORIA SCROLL CAPÍTULOS =================
let scrollCapituloAnterior = 0;

// ================= 💾 ESTADO DE NAVEGACIÓN BIBLIA =================
const LS_BIBLIA_ESTADO = "va_biblia_estado_v1";

const VA_UI_SNAPSHOT_KEY = "va_ui_snapshot_v1";
const VA_UI_SNAPSHOT_MAX_AGE = 1000 * 60 * 60 * 24 * 3; // 3 días
const VA_UI_SNAPSHOT_MAX_HTML = 900000; // evita romper localStorage con HTML enorme


function vaParam(nombre) {
  try {
    return new URL(location.href).searchParams.get(nombre) || "";
  } catch {
    return "";
  }
}

function vaLimpiarParamsEntrada() {
  try {
    const u = new URL(location.href);
    ["visitante", "loginOk"].forEach(k => u.searchParams.delete(k));
    history.replaceState({}, "", u.pathname + u.search + u.hash);
  } catch {}
}

function vaEsStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

function vaEsIOS() {
  const ua = navigator.userAgent || "";

  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function vaEsMovil() {
  const ua = navigator.userAgent || "";

  return (
    vaEsIOS() ||
    /android|mobile/i.test(ua) ||
    window.innerWidth <= 760
  );
}

function vaEntradaDesdeLogin() {
  return vaParam("loginOk") === "1" || vaParam("visitante") === "1";
}

function vaSeccionValidaApp(seccion) {
  return ["biblia", "iglesia", "panel", "compartidos"].includes(seccion);
}

function vaEsLinkCompartidosDirecto() {
  try {
    const params = new URLSearchParams(location.search);

    // ✅ Compartidos común, sin abrir publicación directa.
    return (
      params.get("ver") === "compartidos" &&
      !params.get("edicionRef") &&
      !window.vaReferenciaPredicaEnlace?.()
    );
  } catch {
    return false;
  }
}

function vaHayLinkDirectoInterno() {
  try {
    const params = new URLSearchParams(location.search);
    const path = String(location.pathname || "").toLowerCase();

    // ✅ Links directos que NO deben mostrar paseo previo.
    if (params.get("edicionRef")) return true;
    if (window.vaReferenciaPredicaEnlace?.()) return true;

    if (params.get("ver") === "edicion") return true;
    if (path.includes("/ediciones/") && params.get("ref")) return true;
    if (path.includes("/predica/") && params.get("ref")) return true;

    return false;
  } catch {
    return false;
  }
}

function vaSeccionInicialLogueado() {
  const estado = leerEstadoBiblia();
  const seccionGuardada = estado?.seccion || "";

  // ✅ Link directo a una publicación de Compartidos:
  // abrimos Compartidos sí o sí, pero sin restaurar caché vieja.
  if (vaEsLinkCompartidosDirecto()) {
    return "compartidos";
  }

  // Si viene de otro link especial, no forzamos pantalla.
  if (vaHayLinkDirectoInterno()) {
    return "";
  }

  // Si recién viene del login, entramos a Compartidos.
  if (vaEntradaDesdeLogin()) {
    return "compartidos";
  }

  // Si ya usó la app antes, abrimos donde quedó.
  if (vaSeccionValidaApp(seccionGuardada)) {
    return seccionGuardada;
  }

  // Primera vez: Compartidos.
  return "compartidos";
}

function vaSeccionInicialVisitante() {
  const estado = leerEstadoBiblia();
  const seccionGuardada = estado?.seccion || "";

  // ✅ Link directo a una publicación de Compartidos:
  // abrimos Compartidos también en modo visitante.
  if (vaEsLinkCompartidosDirecto()) {
    return "compartidos";
  }

  if (vaHayLinkDirectoInterno()) {
    return "";
  }

  if (vaSeccionValidaApp(seccionGuardada)) {
    return seccionGuardada;
  }

  return "compartidos";
}

let vaPantallaInicialAplicada = false;

function vaAbrirPantallaInicialUnaVez(seccion, motivo = "") {
  if(location.hash.startsWith('#versiculo/'))seccion='biblia';
  if (vaPantallaInicialAplicada) return;
  if (!seccion) return;
  if (!vaSeccionValidaApp(seccion)) seccion = "compartidos";

  vaPantallaInicialAplicada = true;

  setTimeout(() => {
    try {
if (typeof window.irA === "function") {
  window.irA(seccion);
  if(location.hash.startsWith('#versiculo/'))vaProcesarEnlaceVersiculo();
}

    } catch (e) {
      console.warn("No pude abrir pantalla inicial:", motivo, e);
    }
  }, 0);
}

// Contar solamente el tiempo con la pestaña visible.
const VA_ESPERA_INVITACION = 3 * 60 * 1000;
let vaTiempoVisible = 0;
let vaInicioVisible = document.hidden ? null : performance.now();
let vaTimerInvitacion;
let vaInvitacionMostrada = false;
try {
  vaInvitacionMostrada = sessionStorage.getItem("vaInvitacionMostrada") === "1";
} catch {}

function vaProgramarInvitacion() {
  clearTimeout(vaTimerInvitacion);
  if (vaInicioVisible === null || vaInvitacionMostrada) return;
  const restante = VA_ESPERA_INVITACION - vaTiempoVisible - (performance.now() - vaInicioVisible);
  if (restante > 0) {
    vaTimerInvitacion = setTimeout(vaProgramarInvitacion, restante);
    return;
  }

  const promos = document.getElementById("compPromos");
  if (!promos || !document.body.classList.contains("en-compartidos") ||
      document.body.classList.contains("comp-link-directo") || vaHayLinkDirectoInterno()) return;
  const puedeIngresar = !window.__UID;
  const puedeInstalar = !vaAppEstaInstalada();
  if (!puedeIngresar && !puedeInstalar) return;

  const franja = document.createElement("aside");
  franja.className = "va-invitacion";
  franja.setAttribute("aria-label", "Opciones de Vida Abundante");
  franja.innerHTML = `
    <details>
      <summary>${puedeIngresar ? "Personalizá Vida Abundante" : "Instalá Vida Abundante"}</summary>
      <div class="va-invitacion-opciones"></div>
    </details>
    <button type="button" class="va-invitacion-cerrar" aria-label="Cerrar invitación">×</button>`;
  const opciones = franja.querySelector(".va-invitacion-opciones");
  const agregarOpcion = (texto, accion) => {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = texto;
    boton.addEventListener("click", accion);
    opciones.appendChild(boton);
  };
  if (puedeIngresar) agregarOpcion("Iniciar sesión", () => window.vaIniciarSesionGoogle());
  if (puedeInstalar) agregarOpcion("Instalar app", () => window.vaInstalarAppDesdeMenu());

  franja.querySelector(".va-invitacion-cerrar").onclick = () => franja.remove();
  promos.before(franja);
  vaInvitacionMostrada = true;
  try { sessionStorage.setItem("vaInvitacionMostrada", "1"); } catch {}
  setTimeout(() => {
    if (!franja.querySelector("details").open && !franja.matches(":focus-within")) franja.remove();
  }, 25000);
}

window.vaActualizarInvitacionCompartidos = vaProgramarInvitacion;
document.addEventListener("visibilitychange", () => {
  const ahora = performance.now();
  if (vaInicioVisible !== null) vaTiempoVisible += ahora - vaInicioVisible;
  vaInicioVisible = document.hidden ? null : ahora;
  vaProgramarInvitacion();
});
vaProgramarInvitacion();

function obtenerSeccionActual() {
  if (document.body.classList.contains("en-iglesia")) return "iglesia";
  if (document.body.classList.contains("en-panel")) return "panel";
  if (document.body.classList.contains("en-compartidos")) return "compartidos";
  return "biblia";
}

function guardarEstadoBiblia(extra = {}) {
  try {
    const anterior = leerEstadoBiblia() || {};

    const estado = {
      ...anterior,

      seccion: obtenerSeccionActual(),

      // ✅ ahora también recordamos pantallas internas
      subIglesia: window.__IGLESIA_SUB_ACTIVA || anterior.subIglesia || "",
      subRecursos: window.__RECURSOS_SUB_ACTIVA || anterior.subRecursos || "",
      subPanel: window.__PANEL_SUB_ACTIVA || anterior.subPanel || "",

      version: (bibliaData.length ? versionActual : anterior.version) || versionActual || "RV1960",
      libro: libroSel?.value || anterior.libro || "",
      capitulo: Number(capSel?.value || anterior.capitulo || 1),
      scrollBiblia: window.scrollY || document.documentElement.scrollTop || 0,
      modoImagen: !!modoImagen,
      ts: Date.now(),

      ...extra
    };

    localStorage.setItem(LS_BIBLIA_ESTADO, JSON.stringify(estado));
  } catch (e) {
    console.warn("No pude guardar estado Biblia:", e);
  }
}

window.guardarEstadoBiblia = guardarEstadoBiblia;

function leerEstadoBiblia() {
  try {
    const raw = localStorage.getItem(LS_BIBLIA_ESTADO);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn("No pude leer estado Biblia:", e);
    return null;
  }
}

function vaSelectorVisible(selectores = []) {
  for (const sel of selectores) {
    const el = document.querySelector(sel);
    if (!el) continue;

    const st = getComputedStyle(el);
    if (st.display !== "none") return sel;
  }

  return "";
}

function vaSelectorCacheActual(seccion) {
  if (seccion === "biblia") {
    return "#texto";
  }

if (seccion === "iglesia") {
  const sel = vaSelectorVisible([
    "#iglesia-devocionales",
    "#iglesia-abc",
    "#iglesia-subidos",
    "#iglesia-recursos"
  ]) || "#seccion-iglesia";

  // ✅ ABC se arma con JS propio.
  // No guardamos/restauramos su HTML porque pisa estilos nuevos
  // y causa el problema de "se ve bien y vuelve atrás".
  if (sel === "#iglesia-abc") return "";

  return sel;
}

  if (seccion === "panel") {
    return vaSelectorVisible([
      "#panel-imagenes",
      "#panel-marcadores",
      "#panel-resaltados",
      "#panel-compartidos",
      "#panel-abc",
      "#panel-recursos"
    ]) || "#seccion-panel";
  }

  if (seccion === "compartidos") {
    return vaSelectorVisible([
      "#compFeed",
      "#compartidosFeed",
      "#feedCompartidos",
      "#listaCompartidos",
      "#seccion-compartidos"
    ]) || "#seccion-compartidos";
  }

  return "";
}

function vaGuardarSnapshotVisual() {

// ✅ Teléfonos: no guardar HTML visual pesado.
// Evita restauraciones lentas, memoria alta y cargas eternas.
if (vaEsMovil()) {
  try {
    localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
  } catch (_) {}
  return;
}
  
  try {
    guardarEstadoBiblia();

    const seccion = obtenerSeccionActual();
    if (!vaSeccionValidaApp(seccion)) return;

    // No guardamos encima si hay un modal grande abierto.
    if (document.querySelector("#edViewer.ed-open")) return;
    if (document.querySelector("#edModal[style*='flex']")) return;
    if (document.querySelector("#modalPersonalizar.abierto")) return;

    const selector = vaSelectorCacheActual(seccion);
    if (seccion === "compartidos" || (seccion === "iglesia" && selector === "#iglesia-subidos")) {
      localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
      return;
    }
    const el = selector ? document.querySelector(selector) : null;

    // ✅ Nunca guardar HTML visual de ABC.
// ABC debe cargarse fresco desde abc.js, no desde localStorage.
if (seccion === "iglesia" && selector === "#iglesia-abc") {
  localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
  return;
}

        // ✅ Por seguridad, nunca guardar HTML visual de Recursos.
    // Así no puede reaparecer al iniciar antes de validar permisos.
    if (seccion === "iglesia" && selector === "#iglesia-recursos") {
      localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
      return;
    }

    let html = el ? String(el.innerHTML || "") : "";

    // Evita guardar cosas gigantes que rompan localStorage.
    if (html.length > VA_UI_SNAPSHOT_MAX_HTML) {
      html = "";
    }

    const snap = {
      seccion,
      selector,
      html,
      tituloBibliaHtml: document.getElementById("titulo")?.innerHTML || "",
      scrollY: window.scrollY || document.documentElement.scrollTop || 0,
      scrollTopInterno: el && el !== document.body ? Number(el.scrollTop || 0) : 0,
      bodyOscuro: document.body.classList.contains("oscuro"),
      ts: Date.now()
    };

    localStorage.setItem(VA_UI_SNAPSHOT_KEY, JSON.stringify(snap));
  } catch (e) {
    console.warn("No pude guardar caché visual rápido:", e);
  }
}

function vaLeerSnapshotVisual() {
  try {
    const raw = localStorage.getItem(VA_UI_SNAPSHOT_KEY);
    if (!raw) return null;

    const snap = JSON.parse(raw);
    if (!snap || !snap.ts) return null;

    const vencido = Date.now() - Number(snap.ts || 0) > VA_UI_SNAPSHOT_MAX_AGE;
    if (vencido) return null;

    if (!vaSeccionValidaApp(snap.seccion)) return null;

    return snap;
  } catch (e) {
    console.warn("No pude leer caché visual rápido:", e);
    return null;
  }
}

function vaMostrarCargandoSuave(texto = "Actualizando...") {
  let pill = document.getElementById("vaCacheActualizando");
  if (!pill) {
    pill = document.createElement("div");
    pill.id = "vaCacheActualizando";
    pill.style.cssText = `
      position:fixed;
      left:50%;
      bottom:78px;
      transform:translateX(-50%);
      z-index:999999;
      padding:8px 12px;
      border-radius:999px;
      background:rgba(0,0,0,.68);
      color:#fff;
      font-size:12px;
      font-weight:800;
      box-shadow:0 6px 18px rgba(0,0,0,.22);
      pointer-events:none;
      opacity:.92;
    `;
    document.body.appendChild(pill);
  }

  pill.textContent = texto;

  clearTimeout(pill._tm);
  pill._tm = setTimeout(() => {
    pill.remove();
  }, 3500);
}

function vaRestaurarSnapshotVisualRapido() {
  if(location.hash.startsWith('#versiculo/'))return false;
  
// ✅ Teléfonos: no restaurar HTML cacheado pesado.
if (vaEsMovil()) {
  try {
    localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
  } catch (_) {}
  return false;
}
  
  const snap = vaLeerSnapshotVisual();
  if (!snap) return false;
  if (snap.seccion === "compartidos" || (snap.seccion === "iglesia" && snap.selector === "#iglesia-subidos")) {
    try { localStorage.removeItem(VA_UI_SNAPSHOT_KEY); } catch {}
    return false;
  }
  if (vaHayLinkDirectoInterno()) return false;

  // ✅ Nunca restaurar HTML viejo de ABC.
// Si quedó guardado de antes, lo borramos y dejamos que abc.js lo dibuje limpio.
if (snap.seccion === "iglesia" && snap.selector === "#iglesia-abc") {
  localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
  return false;
}

    // ✅ Si quedó una caché vieja de Recursos, no mostrarla nunca.
  if (snap.seccion === "iglesia" && snap.selector === "#iglesia-recursos") {
    localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
    return false;
  }

  try {
    if (snap.bodyOscuro) {
      document.body.classList.add("oscuro");
    }

    forzarSeccionActiva(snap.seccion);

    // Menú activo rápido.
    document.querySelectorAll("#menu .nav-btn").forEach(b => b.classList.remove("activo"));
    const btnActivo = document.querySelector(`#menu .nav-btn[onclick="irA('${snap.seccion}')"]`);
    if (btnActivo) btnActivo.classList.add("activo");

    // Restaurar HTML del contenedor visible.
    if (snap.selector && snap.html) {
      const el = document.querySelector(snap.selector);
      if (el) {
        el.innerHTML = snap.html;

        if (snap.selector.startsWith("#iglesia-")) {
          ["devocionales", "abc", "subidos", "recursos"].forEach(k => {
            const sub = document.getElementById("iglesia-" + k);
            if (sub) {
              sub.style.setProperty(
                "display",
                snap.selector === "#iglesia-" + k ? "block" : "none",
                "important"
              );
            }
          });
        }

        if (snap.selector.startsWith("#panel-")) {
          ["imagenes", "marcadores", "compartidos", "abc", "recursos"].forEach(k => {
            const sub = document.getElementById("panel-" + k);
            if (sub) {
              sub.style.setProperty(
                "display",
                snap.selector === "#panel-" + k ? "block" : "none",
                "important"
              );
            }
          });
        }

        if (Number(snap.scrollTopInterno || 0) > 0) {
          setTimeout(() => {
            try {
              el.scrollTop = Number(snap.scrollTopInterno || 0);
            } catch (_) {}
          }, 60);
        }
      }
    }

    // Biblia: restaurar título visual rápido si estaba disponible.
    if (snap.seccion === "biblia" && snap.tituloBibliaHtml) {
      const t = document.getElementById("titulo");
      if (t) t.innerHTML = snap.tituloBibliaHtml;
    }

    setTimeout(() => {
      window.scrollTo({
        top: Number(snap.scrollY || 0),
        behavior: "auto"
      });
    }, 80);

    vaMostrarCargandoSuave("Restaurando donde estabas...");

    return true;
  } catch (e) {
    console.warn("No pude restaurar caché visual rápido:", e);
    return false;
  }
}

function irArribaBiblia() {
  const primerVersiculo = document.querySelector("#texto .versiculo");
  const barra = document.getElementById("barraTituloBiblia");

  if (primerVersiculo) {
    const rect = primerVersiculo.getBoundingClientRect();
    const barraH = barra ? barra.offsetHeight : 0;

    window.scrollTo({
      top: Math.max(0, window.scrollY + rect.top - barraH - 6),
      behavior: "auto"
    });
    return;
  }

  window.scrollTo({
    top: 0,
    behavior: "auto"
  });
}

function restaurarEstadoBibliaInicial() {
  const estado = leerEstadoBiblia();
  if (!estado) return;

  // versión
  if (estado.version === "NTV") {
    versionActual = "NTV";
    bibliaData = bibliaDataNTV;
  } else {
    versionActual = "RV1960";
    bibliaData = bibliaDataRV;
  }

  // libro
  const libros = [...new Set(bibliaData.map(v => v.Libro))];
  libroSel.innerHTML = "";
  libros.forEach(l => (libroSel.innerHTML += `<option>${l}</option>`));

  if (estado.libro && libros.includes(estado.libro)) {
    libroSel.value = estado.libro;
  }

  // capítulos
  cargarCapitulos({ capituloPreferido: estado.capitulo, irArriba: false, guardar: false });

   // ✅ Biblia solo restaura Biblia.
  // La pantalla inicial la decide vaAbrirPantallaInicialUnaVez().
  if (estado.seccion === "biblia" && !location.hash.startsWith('#versiculo/')) {
    setTimeout(() => {
      if (obtenerSeccionActual() === "biblia") {
        window.scrollTo({
          top: Number(estado.scrollBiblia || 0),
          behavior: "auto"
        });
      }
    }, 120);
  }
}

// ================= REGISTRAR USUARIO ===================================
async function registrarUsuarioActual(user) {
  try {
    if (!user?.uid) return;

    const nombre =
      user.displayName ||
      user.email?.split("@")[0] ||
      "Sin nombre";

    const data = {
      uid: user.uid,
      nombre: nombre,
      email: user.email || "",
      ultimoAcceso: Date.now()
    };

    await runTransaction(ref(db, `usuarios/${user.uid}`), actual => ({
      ...actual,
      ...data,
      nombre: actual?.nombre || data.nombre,
      email: actual?.email || data.email
    }), {applyLocally: false});
  } catch (e) {
    console.warn("No pude registrar usuario actual:", e);
  }
}

function mostrarPanelVisitante() {
  const panel = document.getElementById("seccion-panel");
  if (!panel) return;

  const tabs = panel.querySelector(".panel-tabs");
  if (tabs) tabs.style.display = "none";

  ["imagenes", "marcadores", "resaltados", "compartidos", "abc", "recursos"].forEach(s => {
    const el = document.getElementById("panel-" + s);
    if (el) el.style.setProperty("display", "none", "important");
  });

  const topRow = document.getElementById("panelImgTopRow");
  const indexRow = document.getElementById("panelImgIndexRow");
  const feed = document.getElementById("panelImgFeed");
  const grid = document.getElementById("grid-imagenes");
  const vacio = document.getElementById("imagenes-vacio");

  if (topRow) topRow.innerHTML = "";
  if (indexRow) indexRow.innerHTML = "";
  if (grid) grid.innerHTML = "";
  if (vacio) vacio.style.display = "none";
  if (feed) feed.innerHTML = "";

  let msg = document.getElementById("panelVisitanteMsg");

  if (!msg) {
    msg = document.createElement("div");
    msg.id = "panelVisitanteMsg";
    msg.className = "panel-vacio-login";
    panel.appendChild(msg);
  }

  msg.innerHTML = `
    <div class="panel-vacio-login-icon">
      <i class="fa-solid fa-user-lock"></i>
    </div>

    <b>Mi Panel</b>

    <p>
      Puedes loguearte para guardar aquí tus devocionales preferidos,
      las publicaciones que te gusten, las notas que generes y más.
    </p>

    <button type="button" class="btn-primary" onclick="window.location.href='login.html'">
      <i class="fa-brands fa-google"></i>
      Iniciar sesión
    </button>
  `;

  msg.style.display = "block";
}

function ocultarPanelVisitante() {
  const panel = document.getElementById("seccion-panel");
  if (!panel) return;

  const tabs = panel.querySelector(".panel-tabs");
  if (tabs) tabs.style.display = "";

  const msg = document.getElementById("panelVisitanteMsg");
  if (msg) msg.style.display = "none";
}

window.actualizarPermisosUI = function () {
  const esAdmin = !!window.__ES_ADMIN;
  const esColaborador = !!window.__ES_COLABORADOR;
  const puedeVerRecursos = esAdmin || esColaborador;

  if (!uid) {
    const btnPanelImgNuevo = document.getElementById("btnPanelImgNuevo");
    if (btnPanelImgNuevo) btnPanelImgNuevo.style.display = "none";

    const panelImgTopRow = document.getElementById("panelImgTopRow");
    if (panelImgTopRow) panelImgTopRow.innerHTML = "";

    if (document.body.classList.contains("en-panel")) {
      mostrarPanelVisitante();
    }
  } else {
    ocultarPanelVisitante();
  }

  // ✅ Recursos: solo admin o colaborador
  const btnTabRecursos = document.getElementById("btnTabRecursos");
  if (btnTabRecursos) {
    btnTabRecursos.style.display = puedeVerRecursos ? "inline-flex" : "none";
  }

    const btnOpcionRecursos = document.getElementById("btnOpcionRecursos");
  if (btnOpcionRecursos) {
    btnOpcionRecursos.style.display = puedeVerRecursos ? "inline-flex" : "none";
  }

  // ✅ Permisos dentro de Recursos: solo admin
  const btnTabPermisos = document.getElementById("btnTabPermisos");
  if (btnTabPermisos) {
    btnTabPermisos.style.display = esAdmin ? "inline-flex" : "none";
  }

  const wrapRecursos = document.getElementById("iglesia-recursos");
  const recursosPermisos = document.getElementById("recursos-permisos");

// ✅ Si usuario común quedó en Recursos por estado guardado, lo sacamos.
// Ya NO lo mandamos a Devocionales: va a Compartidos.
if (wrapRecursos && !puedeVerRecursos) {
  wrapRecursos.style.display = "none";

  if (document.body.classList.contains("en-iglesia")) {
    setTimeout(() => {
      try {
        if (typeof window.irA === "function") {
          window.irA("compartidos");
        } else if (typeof window.forzarSeccionActiva === "function") {
          window.forzarSeccionActiva("compartidos");
        }
      } catch (e) {
        console.warn(e);
      }
    }, 0);
  }
}

  // ✅ Si colaborador estaba en Permisos, lo mandamos a Ediciones
  if (
    puedeVerRecursos &&
    !esAdmin &&
    recursosPermisos &&
    getComputedStyle(recursosPermisos).display !== "none"
  ) {
    setTimeout(() => {
      try {
        window.mostrarRecursosSub?.("ediciones");
      } catch (e) {
        console.warn(e);
      }
    }, 0);
  }

  // botones ya existentes que dependían de admin
  const btnDevNuevo = document.getElementById("btnDevNuevo");
  if (btnDevNuevo) btnDevNuevo.style.display = puedeVerRecursos ? "inline-flex" : "none";

  const btnSubidoNuevo = document.getElementById("btnSubidoNuevo");
  if (btnSubidoNuevo) btnSubidoNuevo.style.display = puedeVerRecursos ? "inline-flex" : "none";

if (typeof panelImgRenderAddBoton === "function") {
  panelImgRenderAddBoton();
}

try {
  aplicarUIAccionesPorModo?.();
} catch(e) {}
window.dispatchEvent(new Event('va-permisos-actualizados'));
};

// ================= AUTH =====================================
onAuthStateChanged(auth, async user => {
  uid = user ? user.uid : null;

  window.__UID = uid;

if (!uid) {
  if (navigator.onLine !== false && (vaLoginAndroidEnCurso || localStorage.getItem(VA_ANDROID_ID_TOKEN_KEY))) {
    return;
  }

  window.__UID = null;
  window.__ES_ADMIN = false;
  window.__ES_COLABORADOR = false;

  try {
    actualizarPermisosUI();
  } catch (e) {
    console.warn("No pude actualizar permisos visitante:", e);
  }

  vaLimpiarParamsEntrada();

 vaAbrirPantallaInicialUnaVez(
    vaSeccionInicialVisitante(),
    "visitante"
  );

  setTimeout(() => {
    document.getElementById("vaCacheActualizando")?.remove();
    vaGuardarSnapshotVisual();
  }, 1200);

  return;
}
vaLimpiarParamsEntrada();
  
  // ✅ Pintar de inmediato la apariencia guardada en este dispositivo.
  // Así la app abre visualmente sin esperar Firebase.
  try {
    aplicarFondosGuardados();
  } catch (e) {
    console.warn("No pude aplicar apariencia local:", e);
  }

  // ✅ Actualizar fondos desde Firebase en segundo plano.
  // Ya no frena la entrada a la app.
  cargarFondosFirebaseUsuario().catch((e) => {
    console.warn("No pude actualizar apariencia en segundo plano:", e);
  });

  // Solo recuperar permisos leídos con esta misma sesión, nunca inventar un login.
  const uidPermisos=uid;let permisosLocales=[];try{permisosLocales=await Promise.all(['admins/','colaboradores/'].map(r=>leerLocal('lectura|'+uidPermisos+'|'+ref(db,r+uidPermisos).toString())));}catch{}
  if(auth.currentUser?.uid!==uidPermisos)return;
  window.__ES_ADMIN = permisosLocales[0]?.datos === true;
  window.__ES_COLABORADOR = permisosLocales[1]?.datos === true;

  // ✅ cargar paleta de resaltadores del usuario
  sincronizarResaltadoresUsuario().then(() => {
    try { initResaltadorCompacto?.(); } catch(e){}
    try { actualizarUICandadoResaltador?.(); } catch(e){}
  });

  // ✅ admin
onValue(ref(db, "admins/" + uid), (s) => {
window.__ES_ADMIN = !!s.val();
window.__PUEDE_CREAR_IMAGEN_BIBLIA = !!(window.__ES_ADMIN || window.__ES_COLABORADOR);

actualizarPermisosUI();
vaRepintarCrearImagenBibliaConReintentos();

  // ✅ iPhone/Safari: si Mi Panel Imágenes se pintó antes de saber que era admin,
  // reconstruimos el botón + apenas llega el permiso.
  if (typeof panelImgRenderAddBoton === "function") {
    panelImgRenderAddBoton();
  }

  if (typeof renderPanelImagenes === "function") {
    renderPanelImagenes(panelImagenesGuardadas || {});
  }

  // ✅ si Compartidos ya se pintó antes de cargar permisos,
  // lo volvemos a pintar para que aparezcan los deletes de admin
  if (typeof window.renderCompartidos === "function") {
    window.renderCompartidos();
  }
});

  // ✅ colaborador
onValue(ref(db, "colaboradores/" + uid), (s) => {
  window.__ES_COLABORADOR = !!s.val();
  window.__PUEDE_CREAR_IMAGEN_BIBLIA = !!(window.__ES_ADMIN || window.__ES_COLABORADOR);

  actualizarPermisosUI();
  window.renderCompartidos?.();

  // ✅ El rol colaborador llega después de pintar la barra.
  // Repintamos varias veces para ganarle a cualquier render posterior.
  vaRepintarCrearImagenBibliaConReintentos();

  try {
    if (obtenerSeccionActual() === "biblia") {
      mostrarTexto({ guardar: false });
    }
  } catch(e) {}
});

onValue(ref(db, "marcados/" + uid), s => {
  marcados = s.val() || {};

  if (obtenerSeccionActual() === "biblia") {
    mostrarTexto({ guardar: false });
  }

  if (
    document.body.classList.contains("en-panel") &&
    document.getElementById("panel-resaltados")?.offsetParent !== null
  ) {
    renderPanelResaltados();
  }
});

  // ✅ Cargar imágenes del panel (personal)
onValue(ref(db, "panelImagenesPersonal/" + uid), s => {
  const data = s.val() || {};
  panelImagenesGuardadas = data;
  window.vaActualizarGaleriaCreada?.();
  if (bibliaModalImagenVisible()) cargarFondos();

  // ✅ En celulares no renderizamos Mi Panel si no está visible.
  // Esto evita cargar muchas imágenes al iniciar Biblia/Compartidos.
  if (
    document.body.classList.contains("en-panel") &&
    document.getElementById("panel-imagenes")?.offsetParent !== null
  ) {
    renderPanelImagenes(data);
  }
});

onValue(ref(db, "compartidos/imagenes"), s => {
  const data = s.val() || {};

  panelImagenesCompartidosCache = data;
  panelImagenesPublicadas = {};

  Object.entries(data).forEach(([compId, item]) => {
    if (!item || typeof item !== "object") return;

    const info = {
      compId,
      path: `compartidos/imagenes/${compId}`,
      item
    };

    const panelId = String(item?.panelItemId || "");
    if (panelId) {
      panelImagenesPublicadas[panelId] = info;
    }

    const sourcePanelId = String(item?.sourcePanelItemId || "");
    if (sourcePanelId) {
      panelImagenesPublicadas[sourcePanelId] = info;
    }
  });

  // ✅ Antes solo repintaba si Mi Panel estaba visible.
  // Ahora repinta también si está oculto, para no dejar check viejo.
  if (typeof panelImagenRefrescarPanelSiVisible === "function") {
    panelImagenRefrescarPanelSiVisible();
  } else if (
    typeof renderPanelImagenes === "function" &&
    document.getElementById("panelImgFeed")
  ) {
    renderPanelImagenes(panelImagenesGuardadas || {});
  }
});

onValue(ref(db, "compartidos/notas"), s => {
  const data = s.val() || {};
  notasCompartidasPanel = {};

  Object.entries(data).forEach(([compId, item]) => {
    const marcadorId = String(item?.marcadorId || "");
    const owner = String(item?.publicadoPor || item?.uid || "");

    // ✅ Solo relacionamos con Mi Panel las publicaciones creadas por este usuario.
    if (marcadorId && owner === String(uid || "")) {
      notasCompartidasPanel[marcadorId] = {
        compId,
        item
      };
    }
  });

  const panelMarcadores = document.getElementById("panel-marcadores");
  if (panelMarcadores && panelMarcadores.offsetParent !== null) {
    renderPanelMarcadores();
  }
});
  
  // ✅ Cargar recursos guardados en Mi Panel: ABC + RH / Recursos
onValue(ref(db, "panelRecursos/" + uid), s => {
  panelRecursosGuardados = s.val() || {};

  renderPanelABCGuardados();
  renderPanelRecursosGuardados();
});

// ✅ Cargar compartidos/ediciones guardadas en Mi Panel
onValue(ref(db, "panelEdiciones/" + uid), s => {
  panelEdicionesGuardadas = s.val() || {};

  renderPanelCompartidosGuardados();
});
  
  // ✅ Cargar marcadores
  onValue(ref(db, "marcadores/" + uid), s => {
    marcadores = s.val() || {};
    vaRenderItemsEnPanel();
    if (vistaMarcadoresActual === "items" || vistaMarcadoresActual === "resaltados") renderListaMarcadores();
    if(document.getElementById('panel-resaltados')?.offsetParent!==null && document.body.classList.contains('en-panel'))renderPanelResaltados();

    window.notasBibliaIndex = {};
    window.notasBibliaPluma = {};
    window.notasABCIndex = {};

    notasBibliaIndex = window.notasBibliaIndex;
    notasBibliaPluma = window.notasBibliaPluma;
    notasABCIndex = window.notasABCIndex;

Object.entries(marcadores || {}).forEach(([idMarcador, m]) => {
      if (["itemPalabra", "formatoPalabra"].includes(m?.tipo)) return;
      if (!vaEsNotaGuardada(m)) return;

      if (m?.origen === "abc") {
        const bid = m?.abcBidLast || m?.abcBid || null;
        if (bid) notasABCIndex[bid] = true;
        return;
      }

      const itemsMarcador = itemsMarcadorDesdeData(m);
      if (!itemsMarcador.length) return;

      itemsMarcador.forEach(it => {
        notasBibliaIndex[`${it.Libro}_${it.Capitulo}_${it.Versiculo}`] = true;
      });

      // ✅ la pluma va en el último marcado según TU orden real
      const last = itemsMarcador[itemsMarcador.length - 1];

      if (last) {
        const idVersiculo = `${last.Libro}_${last.Capitulo}_${last.Versiculo}`;
        notasBibliaPluma[idVersiculo] = idMarcador;
      }
    });

    const panelMarcadores = document.getElementById("panel-marcadores");
    if (panelMarcadores && panelMarcadores.offsetParent !== null) {
      renderPanelMarcadores();
    }

    if (obtenerSeccionActual() === "biblia") {
  mostrarTexto({ guardar: false });
}

    if (typeof abcMarcarSeleccionUI === "function") {
      abcMarcarSeleccionUI();
    }
  });

   vaAbrirPantallaInicialUnaVez(
    vaSeccionInicialLogueado(),
    "usuario-logueado"
  );

  // El último acceso se registra en segundo plano.
  void registrarUsuarioActual(user);

  setTimeout(() => {
  document.getElementById("vaCacheActualizando")?.remove();
  vaGuardarSnapshotVisual();
}, 1200);

});

// ================= 💾 GUARDADO RÁPIDO AL SALIR / BLOQUEAR =================
// Android puede matar la PWA al bloquear pantalla o dejarla en segundo plano.
// Guardamos el estado apenas la app pierde visibilidad para que al volver abra mejor.
function vaGuardarEstadoAntesDeSuspender() {
  try {
    if (typeof guardarEstadoBiblia === "function") {
      guardarEstadoBiblia({
        seccion: window.__SECCION_ACTIVA || obtenerSeccionActual?.() || "compartidos",
        subIglesia: window.__IGLESIA_SUB_ACTIVA || "",
        subRecursos: window.__RECURSOS_SUB_ACTIVA || "",
        scrollY: window.scrollY || document.documentElement.scrollTop || 0,
        ts: Date.now()
      });
    }
  } catch (e) {
    console.warn("No pude guardar estado antes de suspender:", e);
  }

  try {
    if (typeof vaGuardarSnapshotVisual === "function") {
      vaGuardarSnapshotVisual();
    }
  } catch (e) {}
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    vaGuardarEstadoAntesDeSuspender();
  }
});

window.addEventListener("pagehide", vaGuardarEstadoAntesDeSuspender);
window.addEventListener("beforeunload", vaGuardarEstadoAntesDeSuspender);

// ================= DOM (script al final del body)  =================
const libroSel = document.getElementById("libro");
const capSel = document.getElementById("capitulo");
const texto = document.getElementById("texto");
const titulo = document.getElementById("titulo");
const loginModal = document.getElementById("loginModal");

// ✅ Muestra rápido la última pantalla guardada,
// mientras Firebase/Biblia/R2 terminan de cargar de verdad.
// Si en teléfono no usamos caché visual, igual fijamos UNA pantalla inicial
// para que no se vean varias secciones ni parezca que cambia solo.
const vaSnapshotRapidoOk = vaRestaurarSnapshotVisualRapido();

if (!vaSnapshotRapidoOk) {
  let seccionTemprana = "";

  if (vaEsLinkCompartidosDirecto()) {
    seccionTemprana = "compartidos";
  } else if (!vaHayLinkDirectoInterno()) {
    seccionTemprana = vaSeccionInicialVisitante();
  }

  if (vaSeccionValidaApp(seccionTemprana)) {
    forzarSeccionActiva(seccionTemprana);
  }
}

// ================= 🔎 HELPERS FILTROS BIBLIA =================
let filtroBibliaBackup = null;

// ================= 🔁 RETORNO RÁPIDO DESDE FILTROS BIBLIA =================
const LS_FILTRO_BIBLIA_RETORNO = "va_biblia_filtro_retorno_v1";

/* ✅ El punto con PIN queda guardado hasta tocar "Volver".
   No se pierde aunque navegues por otros libros/capítulos o cierres y abras la app. */
let filtroBibliaRetorno = leerRetornoFiltrosBiblia();

function leerRetornoFiltrosBiblia() {
  try {
    const raw = localStorage.getItem(LS_FILTRO_BIBLIA_RETORNO);
    const data = raw ? JSON.parse(raw) : null;

    if (!data || !data.libro || !data.capitulo) return null;

    return {
      version: data.version === "NTV" ? "NTV" : "RV1960",
      libro: String(data.libro || ""),
      capitulo: Number(data.capitulo || 1),
      scroll: Number(data.scroll || 0),
      ts: Number(data.ts || Date.now())
    };
  } catch (e) {
    return null;
  }
}

function guardarRetornoFiltrosBibliaLocal(data) {
  filtroBibliaRetorno = data;

  try {
    localStorage.setItem(
      LS_FILTRO_BIBLIA_RETORNO,
      JSON.stringify(data || {})
    );
  } catch (e) {}
}

function borrarRetornoFiltrosBiblia() {
  filtroBibliaRetorno = null;

  try {
    localStorage.removeItem(LS_FILTRO_BIBLIA_RETORNO);
  } catch (e) {}
}

function obtenerEstadoLecturaParaRetornoFiltros() {
  const bk = filtroBibliaBackup || {};

  return {
    version: bk.version || versionActual || "RV1960",
    libro: bk.libro || libroSel?.value || "",
    capitulo: Number(bk.capitulo || capSel?.value || 1),
    scroll: Number.isFinite(Number(bk.scroll))
      ? Number(bk.scroll)
      : (window.scrollY || document.documentElement.scrollTop || 0),
    ts: Date.now()
  };
}

function filtrosBibliaMismoLugar(a, b) {
  if (!a || !b) return false;

  const mismoCapitulo =
    String(a.version || "RV1960") === String(b.version || "RV1960") &&
    String(a.libro || "") === String(b.libro || "") &&
    Number(a.capitulo || 0) === Number(b.capitulo || 0);

  if (!mismoCapitulo) return false;

  // ✅ Si es el mismo capítulo pero otro scroll, igual permite volver.
  return Math.abs(Number(a.scroll || 0) - Number(b.scroll || 0)) < 40;
}

function asegurarBotonRetornoFiltrosBiblia() {
  const filtros = document.getElementById("filtrosBiblia");
  if (!filtros) return null;

  let btn = document.getElementById("btnRetornoFiltrosBiblia");

  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btnRetornoFiltrosBiblia";
    btn.className = "btn-retorno-filtros";
    btn.setAttribute("aria-label", "Guardar o volver al punto de lectura");

    const btnAplicar = document.getElementById("btnAplicarFiltrosBiblia");

    if (btnAplicar && btnAplicar.parentElement === filtros) {
      filtros.insertBefore(btn, btnAplicar);
    } else {
      filtros.appendChild(btn);
    }
  }

  if (!btn.dataset.ready) {
    btn.dataset.ready = "1";

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (btn.dataset.modo === "volver") {
        volverPuntoRetornoFiltrosBiblia();
      } else {
        guardarPuntoRetornoFiltrosBiblia();
      }
    });
  }

  actualizarBotonRetornoFiltrosBiblia();

  return btn;
}

function actualizarBotonRetornoFiltrosBiblia() {
  const btn = document.getElementById("btnRetornoFiltrosBiblia");
  if (!btn) return;

  const actual = obtenerEstadoLecturaParaRetornoFiltros();

  const hayMarcaGuardada = !!filtroBibliaRetorno;

  const puedeVolver =
    hayMarcaGuardada &&
    !filtrosBibliaMismoLugar(filtroBibliaRetorno, actual);

  // ✅ si estoy en otro lugar: vuelve
  // ✅ si estoy en el mismo lugar: sigue siendo paperclip para actualizar la marca
  btn.dataset.modo = puedeVolver ? "volver" : "guardar";

  // ✅ activo cuando existe una marca guardada, aunque todavía sea paperclip
  btn.classList.toggle("activo", hayMarcaGuardada);

  btn.classList.toggle("modo-guardado", hayMarcaGuardada && !puedeVolver);
  btn.classList.toggle("modo-volver", puedeVolver);

  btn.innerHTML = puedeVolver
    ? `<i class="fa-solid fa-reply"></i>`
    : `<i class="fa-solid fa-paperclip"></i>`;

  btn.title = puedeVolver
    ? "Volver al punto guardado"
    : hayMarcaGuardada
      ? "Punto guardado. Tocar para actualizarlo"
      : "Guardar este punto de lectura";
}

function guardarPuntoRetornoFiltrosBiblia() {
  const estado = obtenerEstadoLecturaParaRetornoFiltros();

  if (!estado.libro) return;

  guardarRetornoFiltrosBibliaLocal(estado);
  actualizarBotonRetornoFiltrosBiblia();

  if (typeof mostrarToast === "function") {
    mostrarToast("📎 Punto de lectura guardado");
  }
}

function volverPuntoRetornoFiltrosBiblia() {
const destino = filtroBibliaRetorno;

  if (!destino || !destino.libro) {
    if (typeof mostrarToast === "function") {
      mostrarToast("No hay punto guardado");
    }
    return;
  }

  // ✅ restaurar versión
  if (destino.version === "NTV" && bibliaDataNTV.length) {
    versionActual = "NTV";
    bibliaData = bibliaDataNTV;
  } else {
    versionActual = "RV1960";
    bibliaData = bibliaDataRV;
  }

  const libros = [...new Set(bibliaData.map(v => v.Libro))];

  if (!libros.includes(destino.libro)) {
    if (typeof mostrarToast === "function") {
      mostrarToast("No encontré ese libro en esta versión");
    }
    return;
  }

  libroSel.value = destino.libro;
  reconstruirCapitulosParaLibro(destino.libro, destino.capitulo);
  capSel.value = String(destino.capitulo);

  mostrarTexto({
    irArriba: false,
    guardar: true
  });

  cerrarFiltrosBiblia(false);

  const y = Math.max(0, Number(destino.scroll || 0));

  requestAnimationFrame(() => {
    window.scrollTo({
      top: y,
      behavior: "auto"
    });

    setTimeout(() => {
      window.scrollTo({
        top: y,
        behavior: "auto"
      });

      guardarEstadoBiblia();
    }, 80);
  });

  borrarRetornoFiltrosBiblia();

  if (typeof mostrarToast === "function") {
    mostrarToast("↩️ Volviste al punto guardado");
  }
}

function normalizarTextoFiltro(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function reconstruirCapitulosParaLibro(libro, capituloPreferido = 1) {
  if (!capSel) return;

  const caps = [...new Set(
    bibliaData
      .filter(v => v.Libro === libro)
      .map(v => Number(v.Capitulo))
  )].sort((a, b) => a - b);

  capSel.innerHTML = "";

  caps.forEach(c => {
    capSel.innerHTML += `<option value="${c}">${c}</option>`;
  });

  const destino = caps.includes(Number(capituloPreferido))
    ? Number(capituloPreferido)
    : (caps[0] || 1);

  capSel.value = String(destino);
  vaRefrescarFiltroVersiculo();
}

function abrirFiltrosBiblia() {
  const wrap = document.getElementById("wrapFiltrosBiblia");
  const btn  = document.getElementById("btnToggleFiltros");
  if (!wrap) return;

  filtroBibliaBackup = {
    version: versionActual || "RV1960",
    libro: libroSel?.value || "",
    capitulo: Number(capSel?.value || 1),
    scroll: window.scrollY || document.documentElement.scrollTop || 0,
    versiculo: Number(document.getElementById("versiculoBiblia")?.value || 0)
  };

  asegurarBotonRetornoFiltrosBiblia();
  actualizarBotonRetornoFiltrosBiblia();

  vaPrepararSelectoresBiblia();
  wrap.classList.add("abierto");
  vaPosicionarFiltrosBiblia();
if (btn) btn.classList.add("activo");

  vaSelectoresBiblia.get("libro")?.boton.focus();
}

function cerrarFiltrosBiblia(cancelar = false) {
  const wrap = document.getElementById("wrapFiltrosBiblia");
  const btn  = document.getElementById("btnToggleFiltros");

  if (!wrap) return;

  if (cancelar && filtroBibliaBackup) {
    if (libroSel && filtroBibliaBackup.libro) {
      libroSel.value = filtroBibliaBackup.libro;
      reconstruirCapitulosParaLibro(filtroBibliaBackup.libro, filtroBibliaBackup.capitulo);
      vaRefrescarFiltroVersiculo(filtroBibliaBackup.versiculo);
    }
  }

vaCerrarSelectoresBiblia();
wrap.classList.remove("abierto");
if (btn) {
    btn.classList.remove("activo");
    btn.blur();
  }

  if (document.activeElement?.blur) {
    document.activeElement.blur();
  }
}

function aplicarFiltrosBiblia({
  libro = libroSel?.value || "",
  capitulo = Number(capSel?.value || 1),
  versiculo = Number(document.getElementById("versiculoBiblia")?.value || 0)
} = {}) {
  if (!libro) {
    cerrarFiltrosBiblia(true);
    return;
  }

  libroSel.value = libro;
  reconstruirCapitulosParaLibro(libro, capitulo);
  vaRefrescarFiltroVersiculo(versiculo);
  mostrarTexto({ irArriba: !versiculo, guardar: true });
  cerrarFiltrosBiblia(false);
  // La cita queda posicionada antes de permitir otro cambio de lectura.
  if (versiculo) vaIrVersiculo(versiculo, versionActual, true);
}

// ================= CONTEXTO: AISLAR MODOS BIBLIA vs ABC =================
// Guarda el estado de Biblia y lo apaga visualmente al entrar en ABC.
// Luego lo restaura al volver a Biblia.

window.__bibliaUIBackup = window.__bibliaUIBackup || null;

function bibliaBackupUI() {
  // guardo flags + selecciones (lo importante)
  window.__bibliaUIBackup = {
    modoImagen: !!modoImagen,
    modoMarcador: !!modoMarcador,
    seleccionImagen: { ...(seleccionImagen || {}) },
    seleccionImagenOrden: [...(seleccionImagenOrden || [])],
seleccionMarcador: { ...(seleccionMarcador || {}) },
seleccionMarcadorOrden: [...(seleccionMarcadorOrden || [])],
    userSetFontSize: !!userSetFontSize
  };
}

function bibliaApagarModosParaCambiarSeccion() {
  // cerrar modal de imagen si estaba abierto (pero no “romper” nada)
  try { cerrarModalPersonalizar?.(); } catch(e){}

  // apagar flags (para que NO afecten UI de otras secciones)
  modoImagen = false;
  modoMarcador = false;

  // limpiar clases visuales
  document.body.classList.remove("modo-imagen", "modo-marcador");

  // ocultar banners si existen
  const bImg = document.getElementById("bannerModoImagen");
  if (bImg) bImg.style.display = "none";

  const bMar = document.getElementById("bannerModoMarcador");
  if (bMar) bMar.style.display = "none";

  // sacar “activo” del botón 📌 por si quedó pegado
  const btnPin = document.getElementById("btnModoMarcadorBarra");
  if (btnPin) btnPin.classList.remove("activo");

  // dejar UI consistente
  try { aplicarUIAccionesPorModo?.(); } catch(e){}
  try { refrescarBotonGuardarMarcador?.(); } catch(e){}
}

function bibliaRestaurarUIAlVolver() {
  const bk = window.__bibliaUIBackup;
  if (!bk) return;

  modoImagen = !!bk.modoImagen;
  modoMarcador = !!bk.modoMarcador;
  seleccionImagen = { ...(bk.seleccionImagen || {}) };
  seleccionImagenOrden = [...(bk.seleccionImagenOrden || [])];
  seleccionMarcador = { ...(bk.seleccionMarcador || {}) };
  seleccionMarcadorOrden = [...(bk.seleccionMarcadorOrden || [])];
  userSetFontSize = !!bk.userSetFontSize;

  // restaurar clases visuales
  document.body.classList.toggle("modo-imagen", modoImagen);
  document.body.classList.toggle("modo-marcador", modoMarcador);

  // banners
  const bImg = document.getElementById("bannerModoImagen");
  if (bImg) bImg.style.display = modoImagen ? "block" : "none";

  const bMar = document.getElementById("bannerModoMarcador");
  if (bMar) {
    ubicarBannerModoMarcadorDebajoTitulo();
    bMar.style.display = modoMarcador ? "block" : "none";
  }

  // botón 📌 activo o no
  const btnPin = document.getElementById("btnModoMarcadorBarra");
  if (btnPin) btnPin.classList.toggle("activo", modoMarcador);

  // UI normal
  try { aplicarUIAccionesPorModo?.(); } catch(e){}
  try { refrescarBotonGuardarMarcador?.(); } catch(e){}
  try { mostrarTexto?.(); } catch(e){}
}

// ================= ⭐ CARGA BIBLIA ==============================
const BIBLIA_VERSION_CACHE = "2026-05-01-correcciones2";

let bibliaCarga;
function cargarDatosBiblia() {
  if (bibliaData.length) return Promise.resolve(true);
  if (obtenerSeccionActual() === "biblia" && !texto.querySelector(".versiculo")) {
    texto.innerHTML = '<p role="status">Cargando Biblia…</p>';
  }
  if (!bibliaCarga) {
    const leer = async ruta => {
      const respuesta = await fetch(ruta);
      if (!respuesta.ok) throw new Error(`No se pudo leer la Biblia (${respuesta.status})`);
      const datos = await respuesta.json();
      if (!Array.isArray(datos) || !datos.length) throw new Error("La Biblia se recibió vacía.");
      return datos;
    };
    bibliaCarga = Promise.all([
      leer(`VidaAbundante - RV1960.json?v=${BIBLIA_VERSION_CACHE}`),
      leer("biblia_ntv.json?v=20261109-proverbios-31")
    ]).then(([rv, ntv]) => {
      bibliaDataRV = rv;
      bibliaDataNTV = ntv;
      versionActual = leerEstadoBiblia()?.version === "NTV" ? "NTV" : "RV1960";
      bibliaData = versionActual === "NTV" ? ntv : rv;
      iniciar();
      return true;
    }).catch(error => {
      console.error("Error cargando Biblias:", error);
      if (obtenerSeccionActual() === "biblia" && !texto.querySelector(".versiculo")) {
        texto.innerHTML = '<p role="status">No se pudo cargar la Biblia. <button type="button" class="btn-ghost" onclick="vaCargarDatosBiblia()">Reintentar</button></p>';
      }
      return false;
    }).finally(() => { bibliaCarga = null; });
  }
  return bibliaCarga;
}
window.vaCargarDatosBiblia = cargarDatosBiblia;

// Adaptador de lectura: el proyector reutiliza las Biblias ya cargadas y
// no modifica los selectores, la selección ni la versión de lectura.
window.vaDatosBibliaProyeccion = async (opciones = {}) => {
  if (!await cargarDatosBiblia()) throw new Error("No se pudieron cargar los textos bíblicos.");
  const capitulos = new Map();
  for (const v of bibliaDataRV) capitulos.set(v.Libro, Math.max(capitulos.get(v.Libro) || 0, Number(v.Capitulo)));
  const libros = [...capitulos].map(([nombre, cantidad]) => ({nombre, capitulos:cantidad}));
  const solicitado = opciones.libro || libroSel.value;
  const libro = libros.find(l => normalizarLibroDeCita(l.nombre) === normalizarLibroDeCita(solicitado))?.nombre;
  const capitulo = Number(opciones.capitulo || capSel.value || 1);
  if (!libro || !Number.isInteger(capitulo) || capitulo < 1 || capitulo > capitulos.get(libro)) throw new Error("Revisá el libro y el capítulo.");
  const versiones = [bibliaDataRV, bibliaDataNTV].map((datos, i) => new Map(datos.filter(v => v.Libro === libro && Number(v.Capitulo) === capitulo).map(v => [Number(v.Versiculo), String(v[i === 0 ? 'RV1960' : 'NTV'] || "")])));
  const numeros = [...new Set([...versiones[0].keys(), ...versiones[1].keys()])].sort((a,b) => a-b);
  const filas = numeros.map(numero => ({numero, RV1960:versiones[0].get(numero) || "", NTV:versiones[1].get(numero) || ""}));
  const elegidos = (modoImagen ? getItemsImagenEnOrden() : [])
    .filter(v => v.Libro === libro && v.Capitulo === capitulo).map(v => v.Versiculo);
  const actual = String(window.vaBibliaVersiculoElegido || '').split('_');
  const inicio = elegidos[0] || (actual[0] === libro && Number(actual[1]) === capitulo ? Number(actual[2]) : numeros[0]);
  const comienzos = new Map();
  for (const [i, datos] of [bibliaDataRV, bibliaDataNTV].entries()) for (const v of datos) {
    if (v.Libro !== libro) continue;
    const cap = Number(v.Capitulo), num = Number(v.Versiculo),version = i ? 'NTV' : 'RV1960';
    let resumen = comienzos.get(cap);if (!resumen) {resumen = {numero:cap, RV1960:'', NTV:'', primeroRV:Infinity, primeroNTV:Infinity};comienzos.set(cap,resumen);}
    const campo = i ? 'primeroNTV' : 'primeroRV';if(num < resumen[campo]) {resumen[campo]=num;resumen[version]=String(v[version]||'');}
  }
  const resumenCapitulos = [...comienzos.values()].sort((a,b)=>a.numero-b.numero).map(({numero,RV1960,NTV})=>({numero,RV1960,NTV}));
  return {libros, libro, capitulo, filas, seleccion:elegidos, inicio, resumenCapitulos,
    version:lecturaDobleBiblia ? "ambas" : versionActual};
};

// =======

document.fonts.ready.then(() => {
  console.log("✅ Fuentes cargadas");

  // ✅ solo refrescar si el modal existe y está visible
  const modal = document.getElementById("modalPersonalizar");
  if (modal && getComputedStyle(modal).display !== "none") {
    actualizarPreview();
  }
});

// ================= ⭐ INICIAR BIBLIA ==============================
function iniciar() {
  const libros = [...new Set(bibliaData.map(v => v.Libro))];
  libroSel.innerHTML = "";
  libros.forEach(l => (libroSel.innerHTML += `<option>${l}</option>`));

  libroSel.onchange = () => {
    // ✅ en filtros, solo preparar capítulos y dejar 1 por default
    reconstruirCapitulosParaLibro(libroSel.value, 1);
  };

  capSel.onchange = () => {
    vaRefrescarFiltroVersiculo();
  };

  if (leerEstadoBiblia()) restaurarEstadoBibliaInicial();
  else cargarCapitulos({guardar: false});
}

async function vaAbrirVersiculoReferencia(r){
  if (!bibliaData.length) {
    window.irA?.("biblia");
    if (!await cargarDatosBiblia() || obtenerSeccionActual() !== "biblia") return;
  }
  const normalizar=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const encontrado=bibliaData.find(v=>normalizar(v.Libro)===normalizar(r?.libro)&&Number(v.Capitulo)===Number(r?.capitulo)&&Number(v.Versiculo)===Number(r?.versiculo));
  if(!encontrado){mostrarToast('No encontré ese versículo en la Biblia.');return;}
  cerrarMarcadores();
  window.vaCerrarGaleriaCreada?.();
  if(modoImagen)salirModoImagen();
  if(modoMarcador)salirModoMarcadorLimpio();
  window.irA?.('biblia');
  libroSel.value=encontrado.Libro;
  cargarCapitulos({capituloPreferido:Number(encontrado.Capitulo),irArriba:false,guardar:true});
  capSel.value=String(encontrado.Capitulo);mostrarTexto({irArriba:false,guardar:true});
  const hash='#versiculo/'+encodeURIComponent(encontrado.Libro)+'/'+encontrado.Capitulo+'/'+encontrado.Versiculo;
  history.replaceState(null,'',hash);
  requestAnimationFrame(()=>{
    const numeros=Array.isArray(r.versiculos)?r.versiculos:[encontrado.Versiculo];
    for(const n of numeros){
      const incluido=bibliaData.find(v=>v.Libro===encontrado.Libro&&Number(v.Capitulo)===Number(encontrado.Capitulo)&&Number(v.Versiculo)===Number(n));
      if(!incluido)continue;
      const idIncluido=`${incluido.Libro}_${incluido.Capitulo}_${incluido.Versiculo}`;
      const nodo=document.querySelector(`.versiculo[data-id="${CSS.escape(idIncluido)}"]`);
      if(nodo){nodo.classList.add('va-versiculo-destino');setTimeout(()=>nodo.classList.remove('va-versiculo-destino'),2500);}
    }
    const id=`${encontrado.Libro}_${encontrado.Capitulo}_${encontrado.Versiculo}`;
    const el=document.querySelector(`.versiculo[data-id="${CSS.escape(id)}"]`);
    if(el)el.scrollIntoView({behavior:'smooth',block:'center'});
  });
}
window.vaAbrirVersiculoReferencia=vaAbrirVersiculoReferencia;
function vaProcesarEnlaceVersiculo(){
  const m=location.hash.match(/^#versiculo\/([^/]+)\/(\d+)\/(\d+)$/);if(!m)return;
  try{vaAbrirVersiculoReferencia({libro:decodeURIComponent(m[1]),capitulo:Number(m[2]),versiculo:Number(m[3])});}catch{}
}
window.addEventListener('hashchange',vaProcesarEnlaceVersiculo);

// ================= ⭐ CARGA CAPITULOS ==============================
function cargarCapitulos(opts = {}) {
  const {
    capituloPreferido = null,
    irArriba = false,
    guardar = true
  } = opts;

  const valorAnterior = Number(capSel?.value || 1);

  capSel.innerHTML = "";

  const caps = [...new Set(
    bibliaData
      .filter(v => v.Libro === libroSel.value)
      .map(v => Number(v.Capitulo))
  )].sort((a, b) => a - b);

  caps.forEach(c => {
    capSel.innerHTML += `<option value="${c}">${c}</option>`;
  });

  let destino = Number(capituloPreferido);

  if (!Number.isFinite(destino) || !caps.includes(destino)) {
    destino = caps.includes(valorAnterior) ? valorAnterior : caps[0];
  }

  if (Number.isFinite(destino)) {
    capSel.value = String(destino);
  }

  vaRefrescarFiltroVersiculo();
  mostrarTexto({ irArriba, guardar });
}

// ================= ⭐ MOSTRAR TOAST ==============================
function mostrarToast(msg, ms = 2200) {
  let t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.display = "block";
  requestAnimationFrame(() => (t.style.opacity = "1"));

  clearTimeout(t._tm);
  t._tm = setTimeout(() => {
    t.style.opacity = "0";
    setTimeout(() => (t.style.display = "none"), 250);
  }, ms);
}

// ================= ⭐ helpers para cambiar versión ==============================
function getCampoTextoVersion() {
  return versionActual === "NTV" ? "NTV" : "RV1960";
}

function getTextoVersiculo(v) {
  if (!v) return "";
  return v[getCampoTextoVersion()] || "";
}

function actualizarTituloBiblia() {
  if (!titulo) return;

  const htmlNuevo = `
    <span class="titulo-libro-cap">${libroSel.value} ${capSel.value}</span>
    <span class="versiones-inline">
      ${["RV1960", "NTV"].map(version => {
        const elegida = lecturaDobleBiblia || versionActual === version;
        return `<button type="button" class="btn-version-inline ${elegida ? 'activo' : ''}"
          aria-pressed="${elegida}" data-version="${version}"
          onclick="event.stopPropagation(); vaToggleVersionLectura('${version}')">${version}</button>`;
      }).join('')}
    </span>
  `;
  if (texto) texto.dataset.versionActiva = versionActual;

  if (titulo.innerHTML !== htmlNuevo) {
    titulo.innerHTML = htmlNuevo;
    requestAnimationFrame(vaAjustarNombreLibro);
  }
}

// ================= ⭐ ANCLA EXACTA AL CAMBIAR VERSION =================
function obtenerAnclaScrollBiblia(preferirElegido = false) {
  const barra = document.getElementById("barraTituloBiblia");
  const barraH = barra ? barra.offsetHeight : 0;

  // punto de referencia: apenas debajo de la barra sticky
  const yReferencia = barraH + 8;

  const selector = lecturaDobleBiblia ? `#texto .versiculo[data-version="${versionActual}"]` : "#texto .versiculo";
  const versos = Array.from(document.querySelectorAll(selector));

  let elegido = preferirElegido
    ? versos.find(el => {
      if (el.dataset.id !== window.vaBibliaVersiculoElegido) return false;
      const rect = el.getBoundingClientRect();
      return rect.bottom > yReferencia && rect.top < window.innerHeight;
    }) || null
    : null;

  for (const el of versos) {
    if (elegido) break;
    const rect = el.getBoundingClientRect();

    // primer versículo que toca o pasa el punto visible
    if (rect.bottom >= yReferencia) {
      elegido = el;
      break;
    }
  }

  if (!elegido) {
    elegido = versos[0] || null;
  }

  if (!elegido) {
    return {
      id: null,
      offset: 0,
      scroll: window.scrollY || document.documentElement.scrollTop || 0
    };
  }

  const rect = elegido.getBoundingClientRect();

  return {
    id: elegido.dataset.id || null,
    offset: rect.top - yReferencia,
    scroll: window.scrollY || document.documentElement.scrollTop || 0
  };
}

function restaurarAnclaScrollBiblia(ancla) {
  if (!ancla) return;

  const barra = document.getElementById("barraTituloBiblia");
  const barraH = barra ? barra.offsetHeight : 0;
  const yReferencia = barraH + 8;

  if (!ancla.id) {
    window.scrollTo({
      top: ancla.scroll || 0,
      behavior: "auto"
    });
    return;
  }

  const el = document.querySelector(`#texto .versiculo[data-id="${CSS.escape(ancla.id)}"]`);

  if (!el) {
    window.scrollTo({
      top: ancla.scroll || 0,
      behavior: "auto"
    });
    return;
  }

  const rect = el.getBoundingClientRect();

  const destino =
    (window.scrollY || document.documentElement.scrollTop || 0) +
    rect.top -
    yReferencia -
    (ancla.offset || 0);

  window.scrollTo({
    top: Math.max(0, destino),
    behavior: "auto"
  });
}

window.cambiarVersionBiblia = function(version) {
  if (version !== "RV1960" && version !== "NTV") return;
  if (lecturaDobleBiblia) {
    vaPosicionarVersion(version, window.vaBibliaVersiculoElegido);
    if (modoImagen) actualizarPreview();
    return;
  }
  if (versionActual === version) return;

  // ✅ guardamos exactamente el versículo que se está viendo
  const ancla = obtenerAnclaScrollBiblia();

  const libroActual = libroSel?.value || "";
  const capituloActual = Number(capSel?.value || 1);

  // ✅ evitamos que el navegador acomode el scroll solo
  const html = document.documentElement;
  const body = document.body;

  const oldHtmlOverflowAnchor = html.style.overflowAnchor;
  const oldBodyOverflowAnchor = body.style.overflowAnchor;
  const oldHtmlScrollBehavior = html.style.scrollBehavior;
  const oldBodyScrollBehavior = body.style.scrollBehavior;

  html.style.overflowAnchor = "none";
  body.style.overflowAnchor = "none";
  html.style.scrollBehavior = "auto";
  body.style.scrollBehavior = "auto";

  // ✅ cambiamos versión
  versionActual = version;
  bibliaData = (version === "NTV") ? bibliaDataNTV : bibliaDataRV;

  // ✅ actualizamos el título/botones RV1960 - NTV
  actualizarTituloBiblia();

  // ✅ NO usamos cargarCapitulos()
  // ✅ NO usamos mostrarTexto()
  // Solo cambiamos el texto de los versículos ya pintados.
  const versosNuevoCapitulo = bibliaData.filter(v =>
    v.Libro === libroActual &&
    Number(v.Capitulo) === capituloActual
  );

  const porNumero = new Map(
    versosNuevoCapitulo.map(v => [Number(v.Versiculo), v])
  );

  document.querySelectorAll("#texto .versiculo").forEach(div => {
    const numEl = div.querySelector(".num");
    const txtEl = div.querySelector(".txt");

    if (!numEl || !txtEl) return;

    const numero = Number(numEl.textContent.trim());
    const versoNuevo = porNumero.get(numero);

    if (!versoNuevo) return;

    div.dataset.version = version;
    vaPintarItemsPalabra(txtEl, versoNuevo, version);
  });

  // ✅ restauramos el mismo versículo en la misma posición
  restaurarAnclaScrollBiblia(ancla);

  requestAnimationFrame(() => {
    restaurarAnclaScrollBiblia(ancla);

    setTimeout(() => {
      restaurarAnclaScrollBiblia(ancla);
      guardarEstadoBiblia();

      html.style.overflowAnchor = oldHtmlOverflowAnchor;
      body.style.overflowAnchor = oldBodyOverflowAnchor;
      html.style.scrollBehavior = oldHtmlScrollBehavior;
      body.style.scrollBehavior = oldBodyScrollBehavior;
    }, 0);
  });

  // ✅ si está en modo imagen, mantener preview y selección
  if (modoImagen) {
    userSetFontSize = false;

    requestAnimationFrame(() => {
      actualizarPreview();
    });
  }

  // ✅ si está en modo marcador, mantener selección y botón guardar
  if (modoMarcador) {
    requestAnimationFrame(() => {
      refrescarBotonGuardarMarcador?.();
      renderPreviewVersiculosMarcador?.();
    });
  }
};

// ================= ⭐ SUGERIR TAMAÑO QUE ENTRE (solo sugerencia) =================
function sugerirFontSizeQueEntre(wrapper, elFront, elBack, maxPx = 64, minPx = 10, step = 0.5) {
  if (!wrapper || !elFront || !elBack) return 32;

  // medir "zona útil" (restando padding del wrapper)
  const cs = getComputedStyle(wrapper);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);

  const maxW = Math.max(10, wrapper.clientWidth - padX);
  const maxH = Math.max(10, wrapper.clientHeight - padY);

  // helper: aplica tamaño y revisa si entra
  const entra = (px) => {
    elFront.style.fontSize = px + "px";
    elBack.style.fontSize  = px + "px";

    // OJO: usamos scrollHeight/Width para detectar desborde real
    const okH = elFront.scrollHeight <= maxH && elBack.scrollHeight <= maxH;
    const okW = elFront.scrollWidth  <= maxW && elBack.scrollWidth  <= maxW;
    return okH && okW;
  };

  // si ni el mínimo entra, devolvemos min (igual será sugerencia)
  if (!entra(minPx)) return minPx;

  // Búsqueda binaria en pasos de 0.5px (máximo tamaño que entra)
  let lo = minPx;
  let hi = maxPx;

  while ((hi - lo) > step) {
    const mid = Math.floor(((lo + hi) / 2) / step) * step; // redondeo a step
    if (entra(mid)) lo = mid;
    else hi = mid - step;
  }

  return Number(lo.toFixed(1));
}

// ========================= 🎨 RESALTADOR COMPACTO  =======================================
function initResaltadorCompacto() {
  const btnActivo = document.getElementById("btnResaltadorActivo");
  const paleta = document.getElementById("paletaResaltadores");
  const cont = document.getElementById("resaltadorCompacto");
  const btnBloquear = document.getElementById("btnBloquearResaltador");
  const btnEditar = document.getElementById("btnEditarPaleta");
  const wrapColores = document.getElementById("paletaColoresWrap");

  if (!btnActivo || !paleta || !cont || !btnBloquear || !btnEditar || !wrapColores) {
    console.warn("❌ Resaltador no inicializado");
    return;
  }

  paleta.style.display = "none";

function pedirLoginResaltador() {
  if (
    typeof window.abrirLoginParaGuardarMiPanel === "function"
  ) {
    window.abrirLoginParaGuardarMiPanel();
    return;
  }

  window.vaIniciarSesionGoogle();
}

  function renderBotonActivo() {
    const conf = obtenerConfigResaltadorActual();

    btnActivo.innerHTML = "";
    btnActivo.style.background = "";
    btnActivo.appendChild(crearNodoFormaResaltador(conf.color, conf.forma));
  }

  function renderPaletaColores() {
    wrapColores.innerHTML = "";

    resaltadoresConfig.forEach((item, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-color-marker";
      btn.dataset.color = item.color;
      btn.dataset.index = i;

      if (item.color === colorActual) {
        btn.classList.add("activo");
      }

      btn.appendChild(crearNodoFormaResaltador(item.color, item.forma));

      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (!uid) {
          pedirLoginResaltador();
          return;
        }

        colorActual = item.color;
        window.colorActual = colorActual;

        resaltadorBloqueado = false;
        window.resaltadorBloqueado = resaltadorBloqueado;

        renderBotonActivo();
        renderPaletaColores();
        actualizarUICandadoResaltador();

        paleta.style.display = "none";
      };

      wrapColores.appendChild(btn);
    });
  }

  btnActivo.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!uid) {
      pedirLoginResaltador();
      return;
    }

    const visible = paleta.style.display === "grid";
    paleta.style.display = visible ? "none" : "grid";

    cont.classList.remove("mover-derecha");

    if (!visible) {
      const rect = paleta.getBoundingClientRect();
      if (rect.top < 10) cont.classList.add("mover-derecha");
    }
  };

  btnBloquear.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!uid) {
      pedirLoginResaltador();
      return;
    }

    resaltadorBloqueado = !resaltadorBloqueado;
    window.resaltadorBloqueado = resaltadorBloqueado;

    actualizarUICandadoResaltador();
  };

  btnEditar.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!uid) {
      pedirLoginResaltador();
      return;
    }

    abrirModalEditarPaletaResaltador();
  };

  document.addEventListener("click", (e) => {
    if (!cont.contains(e.target)) {
      paleta.style.display = "none";
    }
  });

  renderBotonActivo();
  renderPaletaColores();
  actualizarUICandadoResaltador();
}

// ================= ⭐ BLOQUEO DE RESALTADOR =======================
function actualizarUICandadoResaltador() {
  const wrapColores = document.getElementById("paletaColoresWrap");
  const btnBloquear = document.getElementById("btnBloquearResaltador");
  if (!wrapColores || !btnBloquear) return;

  const locked = !!window.resaltadorBloqueado;
  const curColor = (window.colorActual || "#fff3b0") + "";

  btnBloquear.textContent = locked ? "🔒" : "🔓";

  wrapColores.querySelectorAll(".icono-candado").forEach(c => c.remove());

  if (locked) {
    const botonColor = Array.from(wrapColores.querySelectorAll(".btn-color-marker"))
      .find(b => ((b.dataset.color || "") + "") === curColor);

    const target = botonColor || wrapColores.querySelector(".btn-color-marker");
    if (target) {
      const span = document.createElement("span");
      span.textContent = "🔒";
      span.className = "icono-candado";
      target.appendChild(span);
    }
  }
}

// ================= 🧩 MODAL EDITAR PALETA RESALTADOR =================
function abrirModalEditarPaletaResaltador() {
  const modal = document.getElementById("modalEditarPaletaResaltador");
  const lista = document.getElementById("listaEditarPaletaResaltador");
  if (!modal || !lista) return;

  lista.innerHTML = "";

  resaltadoresConfig.forEach((item, i) => {
    const row = document.createElement("div");
    row.className = "row-editar-paleta";

row.innerHTML = `
  <div><b>${i + 1}</b></div>
  <input id="resaltadorColor_${i}" type="hidden" value="${item.color}" data-index="${i}" class="input-color-paleta">
  <button type="button" class="pickr-host pickr-host--full" data-target="#resaltadorColor_${i}" aria-label="Color resaltador ${i + 1}"></button>
  <select data-index="${i}" class="select-forma-paleta">
    <option value="circle" ${item.forma === "circle" ? "selected" : ""}>Círculo</option>
    <option value="heart" ${item.forma === "heart" ? "selected" : ""}>Corazón</option>
  </select>
`;

    lista.appendChild(row);
  });

  modal.style.display = "flex";

setTimeout(() => {
  initPickrEnHosts("#listaEditarPaletaResaltador .pickr-host");
}, 0);
}

function cerrarModalEditarPaletaResaltador() {
  const modal = document.getElementById("modalEditarPaletaResaltador");
  if (!modal) return;
  modal.style.display = "none";
}


function destruirPickrsActivos() {
  try {
    pickrInstances.forEach(p => {
      try { p.destroyAndRemove(); } catch(e){}
    });
  } catch(e){}
  pickrInstances = [];
}

let pickrInstances = [];

function initPickrEnHosts(selector = ".pickr-host") {
  if (typeof Pickr === "undefined") {
    console.warn("Pickr no está cargado");
    return;
  }

  const hosts = document.querySelectorAll(selector);

  hosts.forEach(host => {
    if (host.dataset.pickrReady === "1") return;

    const targetSel = host.dataset.target;
    if (!targetSel) return;

    const input = document.querySelector(targetSel);
    if (!input) return;

    const setColorVisual = (hex) => {
      const color = hex || "#ffffff";
      host.style.setProperty("--pickr-color", color);
      host.style.background = color;
    };

    const pickr = Pickr.create({
      el: host,
      theme: "classic",
      default: input.value || "#ffffff",
      comparison: true,
      useAsButton: true,
      position: "top-middle",

      components: {
        preview: true,
        opacity: false,
        hue: true,
        interaction: {
          save: true,
          cancel: true,
          clear: false
        }
      },

      i18n: {
        "ui:dialog": "Selector de color",
        "btn:toggle": "Abrir selector",
        "btn:swatch": "Muestras",
        "btn:last-color": "Color anterior",
        "btn:save": "Guardar",
        "btn:cancel": "Cancelar",
        "btn:clear": "Limpiar",
        "aria:btn:save": "Guardar color",
        "aria:btn:cancel": "Cancelar",
        "aria:input": "Campo de color",
        "aria:palette": "Paleta de color",
        "aria:hue": "Tono",
        "aria:opacity": "Opacidad"
      }
    });
host._pickr = pickr;
    
    // color inicial visible en el botón
    setColorVisual(input.value || "#ffffff");

    pickr.on("show", () => {
      setColorVisual(input.value || "#ffffff");
    });

    pickr.on("save", (color) => {
      const hex = color ? color.toHEXA().toString() : "#ffffff";
      input.value = hex;
      setColorVisual(hex);

      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));

      pickr.hide();
    });

    pickr.on("cancel", () => {
      // vuelve al último valor guardado y cierra
      setColorVisual(input.value || "#ffffff");
      pickr.hide();
    });

    host.dataset.pickrReady = "1";
    pickrInstances.push(pickr);
  });
}

window.initPickrEnHosts = initPickrEnHosts;
window.destruirPickrsActivos = destruirPickrsActivos;

async function guardarModalEditarPaletaResaltador() {
  const colors = document.querySelectorAll(".input-color-paleta");
  const formas = document.querySelectorAll(".select-forma-paleta");

  resaltadoresConfig = resaltadoresConfig.map((item, i) => ({
    color: colors[i]?.value || item.color,
    forma: formas[i]?.value === "heart" ? "heart" : "circle"
  }));

  guardarResaltadoresConfigLocal();
  await guardarResaltadoresConfigFirebase();

  if (!resaltadoresConfig.some(x => x.color === colorActual)) {
    colorActual = resaltadoresConfig[0]?.color || "#fff3b0";
    window.colorActual = colorActual;
  }

  initResaltadorCompacto();
  cerrarModalEditarPaletaResaltador();
}

async function resetearPaletaResaltador() {
  resaltadoresConfig = JSON.parse(JSON.stringify(DEFAULT_RESALTADORES));
  guardarResaltadoresConfigLocal();
  await guardarResaltadoresConfigFirebase();

  colorActual = resaltadoresConfig[1]?.color || "#fff3b0";
  window.colorActual = colorActual;

  initResaltadorCompacto();
  abrirModalEditarPaletaResaltador();
}

// ================= ⭐ FUERZA CANDADO PEQUEÑO =======================
window.forceSyncResaltadorUI = function forceSyncResaltadorUI(intentos = 20) {
  const tick = () => {
    try { actualizarUICandadoResaltador?.(); } catch (e) {}

    const wrapColores = document.getElementById("paletaColoresWrap");
    const ok = wrapColores && wrapColores.querySelector("span.icono-candado");

    if (ok) return;
    if (intentos <= 0) return;

    requestAnimationFrame(() => {
      window.forceSyncResaltadorUI(intentos - 1);
    });
  };

  requestAnimationFrame(tick);
};

// ================= ⭐ MOSTRAR TEXTO =======================
function mostrarTexto(opts = {}) {
  if (!bibliaData.length) return;
  const lugarLectura = `${libroSel?.value}_${capSel?.value}`;
  if (vaCapituloLectura !== lugarLectura) {
    window.vaBibliaVersiculoElegido = "";
    vaCapituloLectura = lugarLectura;
  }
  const {
    irArriba = false,
    guardar = true
  } = opts;

  texto.innerHTML = "";
  actualizarTituloBiblia();

 const libroActual = libroSel.value;
const capituloActual = Number(capSel.value);

const versos = bibliaData.filter(v =>
  v.Libro === libroActual &&
  Number(v.Capitulo) === capituloActual
);

  texto.classList.toggle("va-lectura-doble", lecturaDobleBiblia);
  if (lecturaDobleBiblia) vaPintarLecturaDoble(libroActual, capituloActual);
  else versos.forEach(v => pintarVersiculo(v));

  if (irArriba) {
    requestAnimationFrame(() => {
      irArribaBiblia();
    });
  }

  if (guardar) {
    guardarEstadoBiblia();
  }
}

// ================= ⭐ TOGGLE VERSICULO =======================
function toggleVersiculo(id, num) {

  // 📌 MODO MARCADOR (seleccionar versículos para guardar)
  if (modoMarcador) {
    if (!uid) {
      window.abrirLoginParaGuardarMiPanel();
      return;
    }

marcarMarcadorEnOrden(id);

    mostrarTexto();
    refrescarBotonGuardarMarcador();
    renderPreviewVersiculosMarcador();
    return;
  }

  // 🖼️ MODO IMAGEN
  if (modoImagen) {
    if (!uid) {
      window.abrirLoginParaGuardarMiPanel();
      return;
    }

marcarImagenEnOrden(id);

        mostrarTexto({ guardar: false });
    userSetFontSize = false; // ✅ cambió el texto => volver a AUTO

    requestAnimationFrame(() => {
      actualizarPreview();
    });

    return;
  }

  // 🔐 requiere login
  if (!uid) return;

  // 🔒 resaltador bloqueado
  if (resaltadorBloqueado) return;

  // 🎨 marcar / desmarcar versículo
  const r = ref(db, "marcados/" + uid + "/" + id);

  if (marcados[id]) {
    remove(r);
  } else {
    set(r, { color: colorActual });
  }
}

// ======================= ⭐ Obtener Marcador Keep Para Versiculo  ====
function obtenerMarcadorKeepParaVersiculo(libro, capitulo, versiculo) {
  const items = Object.values(marcadores || {});

  for (const m of items) {
    if (m?.origen === "abc") continue;
    if (!m?.keep) continue;

    if (marcadorContieneVersiculo(m, libro, capitulo, versiculo)) {
      return m;
    }
  }

  return null;
}

// ======================= ⭐ PINTAR VERSICULO  ====
function pintarVersiculo(v, version = versionActual, destino = texto) {
  const id = `${v.Libro}_${v.Capitulo}_${v.Versiculo}`;
  const marcado = marcados[id];
  const imagen = modoImagen && seleccionImagen[id];
  const selMarcador = modoMarcador && seleccionMarcador[id];

  const marcadorKeepDelVersiculo = obtenerMarcadorKeepParaVersiculo(v.Libro, v.Capitulo, v.Versiculo);

const coincideUltimoMarcador = (
  !!ultimoMarcadorAplicado &&
  marcadorContieneVersiculo(
    ultimoMarcadorAplicado,
    v.Libro,
    v.Capitulo,
    v.Versiculo
  )
);

const aplicado = coincideUltimoMarcador || !!marcadorKeepDelVersiculo;

const colorAplicadoKeep = coincideUltimoMarcador
  ? (ultimoMarcadorAplicado?.color || null)
  : (marcadorKeepDelVersiculo?.color || null);

  const div = document.createElement("div");
  div.className = "versiculo";
  div.dataset.id = id;
  div.dataset.version = version;
  if (imagen) div.classList.add("imagen");

  const enOscuro = document.body.classList.contains("oscuro");

  // ================= Tamaño Letra =================
  div.style.fontSize = size + "px";

  // ================= Fondo =================
  if (modoImagen) {
    div.style.background = imagen ? "rgba(255, 214, 232, 0.6)" : "transparent";

  } else if (modoMarcador) {
    if (selMarcador) {
      div.style.background = enOscuro
        ? "rgba(209, 238, 255, 0.92)"
        : "rgba(209, 238, 255, 0.92)";
    } else if (aplicado && colorAplicadoKeep) {
      div.style.background = colorAplicadoKeep;
    } else {
      div.style.background = "transparent";
    }

  } else {
    if (aplicado && colorAplicadoKeep) {
      div.style.background = colorAplicadoKeep;
    } else {
      div.style.background = marcado?.color || "transparent";
    }
  }

  if (selMarcador) div.style.border = "2px solid #4f6fa8";
  else div.style.border = "none";

  // ================= Color de Texto =================
  if (modoImagen) {
    div.style.color = imagen ? "#000000" : (enOscuro ? "#ffffff" : "#000000");
  } else {
    if (modoMarcador && selMarcador) {
      div.style.color = "#000000";
    } else {
      let fondo = null;

      if (modoMarcador) {
        if (aplicado && colorAplicadoKeep) fondo = colorAplicadoKeep;
      } else {
        if (aplicado && colorAplicadoKeep) fondo = colorAplicadoKeep;
        else if (marcado?.color) fondo = marcado.color;
      }

      if (fondo) div.style.color = colorContraste(fondo);
      else div.style.color = enOscuro ? "#ffffff" : "#000000";
    }
  }

  // ================= Opacidad =================
  if (modoImagen && !imagen) {
    div.style.opacity = "0.6";
  } else {
    div.style.opacity = "1";
  }

  // ================= Contenido =================
  const idMarcadorPluma = (window.notasBibliaPluma || {})[id] || null;

  div.innerHTML = `
    <span class="num">${v.Versiculo}</span>
    <span class="txt">${marcadorEscapeHTML(v[version] || "")}</span>
    ${idMarcadorPluma ? `<i class="fa-solid fa-comment-dots icono-nota" aria-hidden="true" data-mid="${idMarcadorPluma}"></i>` : ``}
  `;

// ✅ dejar color bíblico temático SOLO cuando NO hay resaltado
const hayFondoResaltado =
  !!imagen ||
  !!selMarcador ||
  !!(aplicado && colorAplicadoKeep) ||
  !!(marcado?.color);

div.classList.toggle("versiculo-con-fondo-resaltado", hayFondoResaltado);

  // ================= Click =================
  vaPintarItemsPalabra(div.querySelector(".txt"), v, version);
  div.addEventListener("pointerdown", () => vaPosicionarVersion(version, id));
  div.onclick = () => {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && div.contains(sel.anchorNode)) return;
    toggleVersiculo(id, v.Versiculo);
  };

  const pluma = div.querySelector(".icono-nota[data-mid]");
  if (pluma) {
    pluma.style.cursor = "pointer";
    pluma.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();

      const mid = pluma.getAttribute("data-mid");
      if (!mid) return;

      if (typeof window.abrirMarcadores === "function") {
        window.abrirMarcadores();
      }

      setTimeout(() => {
        if (typeof window.editarMarcadorDesdeLista === "function") {
          window.editarMarcadorDesdeLista(mid);
          return;
        }
        if (typeof window.editarMarcadorEnPanel === "function") {
          window.editarMarcadorEnPanel(mid);
          return;
        }
      }, 0);
    };
  }

  destino.appendChild(div);
}

// ================= ⭐ OBTIENE VERSICULO SELECCIONADO (FIX MULTI CAP) =======================
function obtenerVersiculoSeleccionado() {
  const items = getItemsImagenEnOrden();

  if (!items.length) return "";

  const textos = [];

  for (const it of items) {
    const vers = bibliaData.find(x =>
      x.Libro === it.Libro &&
      Number(x.Capitulo) === it.Capitulo &&
      Number(x.Versiculo) === it.Versiculo
    );

    const txt = getTextoVersiculo(vers);
    if (txt) textos.push(txt);
  }

  const referencia = referenciaImagenEnOrden(items);

  return (textos.join(" ") + "\n\n▪ " + referencia).trim();
}

// ================= ⭐ texto libre  =======================
function obtenerTextoParaPreview() {
  if (modoImagenLibre) {
    return (textoLibreImagen || "").trim();
  }
  return obtenerVersiculoSeleccionado();
}

function asegurarCajaTextoLibrePanel() {
  // ✅ Ya no usamos el bloque feo de arriba.
  // Si quedó de una versión anterior, lo sacamos.
  const box = document.getElementById("boxTextoLibrePanel");
  if (box) box.remove();
}

function textoLibreHtmlSeguro(texto) {
  return String(texto || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br>");
}

function activarEdicionDirectaTextoLibre() {
  const previewTexto = document.getElementById("previewTexto");
  const previewTextoBack = document.getElementById("previewTextoBack");
  const wrapper = document.getElementById("previewTextoWrapper");
  const colorEl = document.getElementById("personalizarColor");

  if (!previewTexto || !previewTextoBack || !wrapper) return;

  // ✅ Si no estamos en modo imagen libre, limpiar edición directa
  if (!modoImagenLibre) {
    previewTexto.removeAttribute("contenteditable");
    previewTexto.removeAttribute("spellcheck");
    previewTexto.removeAttribute("role");
    previewTexto.style.cursor = "";
    previewTexto.style.outline = "";
    previewTexto.style.caretColor = "";
    wrapper.style.cursor = "";
    return;
  }

  previewTexto.setAttribute("contenteditable", "true");
  previewTexto.setAttribute("spellcheck", "false");
  previewTexto.setAttribute("role", "textbox");
  previewTexto.setAttribute("aria-label", "Escribí tu texto sobre la imagen");

  previewTexto.style.cursor = "text";
  previewTexto.style.outline = "none";
  previewTexto.style.caretColor = colorEl ? colorEl.value : "#000000";
  previewTexto.style.whiteSpace = "pre-wrap";

  previewTextoBack.style.pointerEvents = "none";
  wrapper.style.cursor = "text";

  if (!previewTexto.dataset.libreReady) {
    previewTexto.addEventListener("input", () => {
      textoLibreImagen = (previewTexto.innerText || "").replace(/\r/g, "");

      previewTextoBack.innerHTML = `
        <div class="preview-text-inner">${textoLibreHtmlSeguro(textoLibreImagen)}</div>
      `;

      const innerBack = previewTextoBack.querySelector(".preview-text-inner");
      if (innerBack) {
        innerBack.style.width = "100%";
        innerBack.style.margin = "0";
      }

      invalidarRenderFinal();
    });

    previewTexto.dataset.libreReady = "1";
  }

  if (!wrapper.dataset.libreClickReady) {
    wrapper.addEventListener("click", () => {
      if (modoImagenLibre) previewTexto.focus();
    });
    wrapper.dataset.libreClickReady = "1";
  }
}

// ================= ⭐ FORMATEA: JUAN 1:5-10  =======================
function formatearVersiculosComoRango(numeros) {
  if (numeros.length === 0) return "";

  numeros.sort((a, b) => a - b);

  const partes = [];
  let inicio = numeros[0];
  let anterior = numeros[0];

  for (let i = 1; i < numeros.length; i++) {
    if (numeros[i] === anterior + 1) {
      anterior = numeros[i];
    } else {
      partes.push(
        inicio === anterior ? `${inicio}` : `${inicio}-${anterior}`
      );
      inicio = numeros[i];
      anterior = numeros[i];
    }
  }

  partes.push(
    inicio === anterior ? `${inicio}` : `${inicio}-${anterior}`
  );

  return partes.join(",");
}
// ================= ⭐ COLOR CONTRASTE  =======================

function colorContraste(hex) {
  hex = hex.replace("#", "");
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum > 160 ? "#000000" : "#ffffff";
}

// ================= ⭐ COLOR OUTLINE (PURO BLANCO/NEGRO) =======================
function colorOutlineDesdeBase(color) {
  if (!color) return "#000000";

  // rgb() → hex
  if (color.startsWith("rgb")) {
    const nums = color.match(/\d+/g).map(Number);
    color = "#" + nums.map(x => x.toString(16).padStart(2, "0")).join("");
  }

  // por si viene #abc (raro, pero por las dudas)
  if (color.length === 4) {
    color =
      "#" +
      color[1] + color[1] +
      color[2] + color[2] +
      color[3] + color[3];
  }

  // luminancia simple
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;

  // ✅ si el texto base es claro -> outline NEGRO
  // ✅ si el texto base es oscuro -> outline BLANCO
  return lum > 160 ? "#000000" : "#ffffff";
}

function textShadowLegibleBiblia(textHex, scale = 1, outlineHex = null){
  const oc =
    bibliaHexSeguro(outlineHex) ||
    colorOutlineDesdeBase(textHex || "#000000");

  const s = Math.max(0.12, Number(scale) || 1);
  const px = (n) => `${(n * s).toFixed(2)}px`;

  return `
    -${px(2.2)} 0 ${oc},
     ${px(2.2)} 0 ${oc},
     0 -${px(2.2)} ${oc},
     0  ${px(2.2)} ${oc},
    -${px(1.6)} -${px(1.6)} ${oc},
     ${px(1.6)} -${px(1.6)} ${oc},
    -${px(1.6)}  ${px(1.6)} ${oc},
     ${px(1.6)}  ${px(1.6)} ${oc},
     0 0 ${px(3.2)} ${oc}
  `;
}

// ================= 🎀 FUENTES  =======================
// 🔗 Listeners de personalización (✅ se enganchan cuando el DOM ya existe)
function initPersonalizarListeners() {
  ["personalizarOpacidad", "personalizarTamaño", "personalizarColor", "colorOpacidadBiblia"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) {
      console.warn("⚠️ No existe:", id);
      return;
    }

    const handler = () => {
      const prop = id === "personalizarTamaño" ? 'fontSize' : id === "personalizarColor" ? 'color' : null;
      if (prop && aplicarFormatoSeleccion(document.getElementById('previewImagen'), prop, el.value)) return;
      if (id === "personalizarTamaño") userSetFontSize = true; // manual si tocan tamaño
      actualizarPreview();
    };

    el.addEventListener("input", handler);
    el.addEventListener("change", handler);
  });
}

function bibliaLuzActiva(){
  return !modoImagenLibre && origenModalImagen === "biblia" && efectoTextoBiblia === "luz";
}
function bibliaSincronizarEfectoTexto(){
  const boton = document.getElementById("bibliaEfectoTexto"), luz = bibliaLuzActiva();
  if (boton) {
    boton.hidden = modoImagenLibre || origenModalImagen !== "biblia";
    boton.style.setProperty("display", boton.hidden ? "none" : "inline-flex", "important");
  }
  actualizarBotonLuzWrapper(boton, luz);
  const host = document.getElementById("colorOpacidadBibliaHost");
  const titulo = luz ? "Color de la iluminación" : "Color del wrapper";
  if (host) {host.title = titulo; host.setAttribute("aria-label", titulo);}
  document.getElementById("personalizarOpacidad")?.setAttribute("aria-label", luz ? "Opacidad de la iluminación" : "Opacidad del wrapper");
}
function bibliaSombrasTexto(color, escala, contorno){
  const sombras = [textShadowLegibleBiblia(color, escala, contorno)];
  if (bibliaLuzActiva()) sombras.push(sombraIluminacionTexto({activa:true,
    color:document.getElementById("colorOpacidadBiblia")?.value || "#000000",
    opacidad:Number(document.getElementById("personalizarOpacidad")?.value ?? .35)}, escala));
  return sombras.filter(Boolean).join(',');
}
window.bibliaAlternarEfectoTexto = () => {
  efectoTextoBiblia = efectoTextoBiblia === "luz" ? "wrapper" : "luz";
  actualizarPreview();
};

document.addEventListener("DOMContentLoaded", initPersonalizarListeners);
window.addEventListener("beforeunload", () => {
  vaGuardarSnapshotVisual();
});

window.addEventListener("pagehide", () => {
  vaGuardarSnapshotVisual();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    vaGuardarSnapshotVisual();
  }
});

// Algunos Android/Chrome disparan freeze antes de matar la app.
document.addEventListener("freeze", () => {
  vaGuardarSnapshotVisual();
});

// ================= 🎀 LISTA VISUAL DE FUENTES =================
// ================= ⭐ CREAR LISTA VISUAL DE FUENTES  =======================
function crearListaVisualFuentes() {
  const cont = document.getElementById("listaFuentes");
  if (!cont) return;

  cont.innerHTML = "";

  fuentesEditorImagen.forEach(f => {
    const btn = document.createElement("button");
    btn.textContent = f.nombre;
    btn.style.fontFamily = f.css;

    // marcar la fuente actual como activa
    if (fuenteActual === f.css) btn.classList.add("activo");

    btn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();

      if (aplicarFormatoSeleccion(document.getElementById('previewImagen'), 'fontFamily', f.css)) return;
      fuenteActual = f.css;

      // actualizar activo visual
      cont.querySelectorAll("button").forEach(b => b.classList.remove("activo"));
      btn.classList.add("activo");

      actualizarPreview();

      // ✅ ya NO cerramos al elegir
    };

    cont.appendChild(btn);
  });
}

// ================= 🎀 CERRAR/ABRIR FUENTES + POSICIONAR AL ANCHO DEL MODAL =================
const btnFuentes = document.getElementById("btnFuentes");
const listaFuentes = document.getElementById("listaFuentes");

// ✅ PC: rueda vertical => scroll horizontal en lista de fuentes
if (listaFuentes) {
  listaFuentes.addEventListener("wheel", (e) => {
    // solo cuando la lista está abierta
    if (!listaFuentes.classList.contains("abierto")) return;

    // si el usuario ya tiene shift, dejamos el comportamiento normal
    if (e.shiftKey) return;

    e.preventDefault();
    listaFuentes.scrollLeft += e.deltaY;
  }, { passive: false });
}

// ================= ⭐ Posicionar Lista Fuentes =================
function posicionarListaFuentes() {
const modalBox = document.querySelector("#modalPersonalizar .modal-contenido");
  if (!modalBox || !btnFuentes || !listaFuentes) return;

  const rModal = modalBox.getBoundingClientRect();
  const rBtn = btnFuentes.getBoundingClientRect();

  // ancho exacto del modal (con padding interno)
  const padding = 12;
  const left = rModal.left + padding;
  const width = rModal.width - padding * 2;

  listaFuentes.style.left = left + "px";
  listaFuentes.style.width = width + "px";

  // debajo del botón
  listaFuentes.style.top = (rBtn.bottom + 8) + "px";
}

if (btnFuentes && listaFuentes) {
  btnFuentes.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();

    const abierto = listaFuentes.classList.toggle("abierto");
    btnFuentes.classList.toggle("activo", abierto);

    if (abierto) {
      posicionarListaFuentes();
    }
  });

  window.addEventListener("resize", () => {
    if (listaFuentes.classList.contains("abierto")) posicionarListaFuentes();
  });

  window.addEventListener("scroll", () => {
    if (listaFuentes.classList.contains("abierto")) posicionarListaFuentes();
  }, true);

  document.addEventListener("click", e => {
    if (!listaFuentes.contains(e.target) && e.target !== btnFuentes) {
      listaFuentes.classList.remove("abierto");
      btnFuentes.classList.remove("activo");
    }
  });
}

// ================= 🌄 FONDOS ⛺================================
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

let fondoCategoriaActual = "paisajes";


/* =========================================================
   RECURSOS COMPARTIDOS CON EDICIONES
   Ediciones.js administra fondos, texturas y adornos.
========================================================= */
window.__VA_FONDOS_BASE_PENDIENTE =
  window.__VA_FONDOS_BASE_PENDIENTE || {};

const bibliaRecursosBaseEdiciones = {
  ...fondosCategorias,

  texturas: BIBLIA_TEXTURAS_DISENO
    .map(item => String(item?.url || "").trim())
    .filter(Boolean),

  adornos: BIBLIA_ADORNOS_DISENO
    .map(item => String(item?.url || "").trim())
    .filter(Boolean)
};

Object.entries(bibliaRecursosBaseEdiciones).forEach(([categoria, urls]) => {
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

if (!window.__BIBLIA_FONDOS_EVENTO_ACTIVO) {
  window.__BIBLIA_FONDOS_EVENTO_ACTIVO = true;

  window.addEventListener("va-fondos-actualizados", () => {
    // No recargamos todas las miniaturas ocultas mientras
    // el editor de imagen está cerrado.
    if (!bibliaModalImagenVisible()) return;

    if (document.getElementById("personalizarFondos")) {
      cargarFondos();
    }

    if (document.getElementById("bibliaTexturasCarril")) {
      bibliaRenderTexturasDiseno();
    }

    if (document.getElementById("bibliaAdornosCarril")) {
      bibliaRenderAdornosDiseno();
    }
  });
}

window.vaFondosRegistrarBase?.(bibliaRecursosBaseEdiciones);


// ================= 🛡️ RECURSOS VISUALES SIN CORS =======================
// Los recursos nuevos subidos desde Ediciones quedan alojados en R2.
// Para leerlos desde canvas/html2canvas usamos el Worker como proxy.
function bibliaUrlRecursoSeguro(url, nombre = "recurso.png") {
  const original = String(url || "").trim();
  if (!original) return "";

  if (/^(blob:|data:)/i.test(original)) {
    return original;
  }

  try {
    const absoluta = new URL(original, window.location.href);
    const worker = new URL(R2_DOWNLOAD_URL);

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

function bibliaModalImagenVisible() {
  const modal = document.getElementById("modalPersonalizar");
  if (!modal) return false;

  const estilo = getComputedStyle(modal);

  return (
    estilo.display !== "none" &&
    estilo.visibility !== "hidden"
  );
}

// ================= ⭐ CARGAR FONDOS (CORS + URL FINAL) =======================
function bibliaFondosDeImagenesGuardadas() {
  const usos = new Map();
  if (!uid) return usos;
  for (const item of Object.values(panelImagenesGuardadas)) {
    if (item?.origen !== "biblia" || (item.uid && item.uid !== uid) || panelImagenVieneDeCompartidos(item)) continue;
    for (const diseno of disenosDeImagen(item)) {
      const estado = diseno.disenoImagen;
      if (estado?.fondoDisenoBiblia?.baseTipo !== "imagen") continue;
      const url = normalizarUrlImagen(estado.fondoFinal);
      const fecha = Number(diseno.fecha || item.fecha);
      if (url && fecha > (usos.get(url) || 0)) usos.set(url, fecha);
    }
  }
  return usos;
}

function cargarFondos() {
  const cont = document.getElementById("personalizarFondos");
  if (!cont) return;

  bibliaAsegurarTabsFondoDiseno();
  const catalogo = window.vaFondosObtenerItems?.(fondoCategoriaActual) ||
    (fondosCategorias[fondoCategoriaActual] || []).map(url => ({url}));
  const miniaturas = new Map(catalogo.map(item => [item.url, item.miniaturaUrl || ""]));
  const usosGuardados = bibliaFondosDeImagenesGuardadas();
  const fondos = ordenarFondos([...miniaturas.keys()], "biblia", {
    usoPrevio: url => usosGuardados.get(normalizarUrlImagen(url)) || 0, dias: 30
  });
  const clave = JSON.stringify([fondoCategoriaActual, [...miniaturas], fondos]);
  if (cont.__vaFondosClave === clave && cont.querySelector('#btnBibliaPaletaFondo')) {
    cont.querySelectorAll('img.biblia-fondo-img').forEach(img => img.classList.toggle('activo', img.dataset.fondoUrl === fondoFinal));
    bibliaSincronizarControlesFondoDiseno(); return;
  }
  const anteriores = new Map(Array.from(cont.querySelectorAll('img.biblia-fondo-img')).map(img => [img.dataset.fondoUrl, img]));
  if (!cont.querySelector('#btnBibliaPaletaFondo')) {

  // ✅ Paleta antes del menú de tres puntitos
  const paletaBtn = document.createElement("button");
  paletaBtn.type = "button";
  paletaBtn.id = "btnBibliaPaletaFondo";
  paletaBtn.className = "biblia-fondo-palette-btn";
  paletaBtn.innerHTML = `<i class="fa-solid fa-palette"></i>`;
  paletaBtn.title = "Usar fondo plano o degradado";
  paletaBtn.setAttribute("aria-label", "Usar fondo plano o degradado");
  paletaBtn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.bibliaTogglePaletaFondo();
  };
  cont.appendChild(paletaBtn);

  // ✅ Panel color/degradado. Se muestra al tocar paleta y oculta la galería.
  const colorPanel = document.createElement("div");
  colorPanel.id = "bibliaFondoColorPanel";
  colorPanel.innerHTML = `
    <input type="hidden" id="bibliaFondoColor1" value="${fondoDisenoBiblia.color1}" oninput="actualizarFondoDisenoBibliaDesdeUI()">
    <button
      type="button"
      id="bibliaFondoColor1Host"
      class="pickr-host biblia-color-host"
      data-target="#bibliaFondoColor1"
      title="Color de fondo"
      aria-label="Color de fondo"
    ></button>

    <button
      type="button"
      id="btnBibliaColorAdd"
      class="biblia-color-add"
      onclick="bibliaAgregarColorFondo()"
      title="Agregar color"
      aria-label="Agregar color"
    >
      <i class="fa-solid fa-plus"></i>
    </button>

    <span id="bibliaColor2Wrap" class="biblia-color-extra">
      <input type="hidden" id="bibliaFondoColor2" value="${fondoDisenoBiblia.color2}" oninput="actualizarFondoDisenoBibliaDesdeUI()">
      <button
        type="button"
        id="bibliaFondoColor2Host"
        class="pickr-host biblia-color-host"
        data-target="#bibliaFondoColor2"
        title="Segundo color"
        aria-label="Segundo color"
      ></button>
    </span>

    <span id="bibliaColor3Wrap" class="biblia-color-extra">
      <input type="hidden" id="bibliaFondoColor3" value="${fondoDisenoBiblia.color3}" oninput="actualizarFondoDisenoBibliaDesdeUI()">
      <button
        type="button"
        id="bibliaFondoColor3Host"
        class="pickr-host biblia-color-host"
        data-target="#bibliaFondoColor3"
        title="Tercer color"
        aria-label="Tercer color"
      ></button>
    </span>

    <span id="bibliaColor4Wrap" class="biblia-color-extra">
      <input type="hidden" id="bibliaFondoColor4" value="${colorPaleta(fondoDisenoBiblia.color4, cuartoColorPaleta)}" oninput="actualizarFondoDisenoBibliaDesdeUI()">
      <button type="button" id="bibliaFondoColor4Host" class="pickr-host biblia-color-host"
        data-target="#bibliaFondoColor4" title="Cuarto color" aria-label="Cuarto color"></button>
    </span>
    <button type="button" id="btnBibliaColorQuitar" class="biblia-color-add"
      onclick="bibliaQuitarColorFondo()" title="Quitar último color" aria-label="Quitar último color">
      <i class="fa-solid fa-minus" aria-hidden="true"></i>
    </button>

<select id="bibliaGradienteForma" onchange="actualizarFondoDisenoBibliaDesdeUI()" title="Forma del degradado">
  ${efectosPaleta.map(([id,nombre])=>`<option value="${id}">${nombre}</option>`).join("")}
  <option value="rombo">Rombo suave</option>
  <option value="manchas">Manchas</option>
</select>
  `;
  cont.appendChild(colorPanel);

  const menuWrap = document.createElement("div");
  menuWrap.className = "dev-f1-menu-wrap biblia-galeria-control";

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
    b.dataset.categoriaFondo = cat;
    b.classList.toggle("activo", cat === fondoCategoriaActual);

    b.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      fondoCategoriaActual = cat;
      cargarFondos();
    };

    menu.appendChild(b);
  });

menuBtn.onclick = (e) => {
  e.preventDefault();
  e.stopPropagation();

  document.querySelectorAll(".dev-f1-menu.abierto").forEach(m => {
    if (m !== menu) m.classList.remove("abierto");
  });

  menu.style.left = "";
  menu.style.top = "";
  menu.classList.toggle("abierto");
};

  if (!window.__fondosMenuOutsideClickBound) {
    window.__fondosMenuOutsideClickBound = true;

    document.addEventListener("click", (e) => {
      document.querySelectorAll(".dev-f1-menu").forEach(menu => {
        const wrap = menu.closest(".dev-f1-menu-wrap");
        if (menu && wrap && !wrap.contains(e.target)) {
          menu.classList.remove("abierto");
        }
      });
    });
  }

  menuWrap.appendChild(menuBtn);
  menuWrap.appendChild(menu);
  cont.appendChild(menuWrap);

  }
  const {prepararMiniatura, restaurar} = prepararGaleriaRecursos(cont, "Fondos", {
    selector: "img[data-fondo-url]", conservar: true
  });
  const lote = document.createDocumentFragment();
  cont.querySelectorAll('[data-categoria-fondo]').forEach(b => b.classList.toggle('activo', b.dataset.categoriaFondo === fondoCategoriaActual));

  fondos.forEach((baseUrl, indice) => {
    const finalUrl = baseUrl;

    const miniatura = miniaturas.get(finalUrl);
    const anterior = anteriores.get(finalUrl);
    const img = anterior?.dataset.miniatura === miniatura ? anterior : document.createElement("img");
    if (anterior && anterior !== img) anterior.remove();
    img.dataset.fondoUrl = finalUrl;
    img.dataset.miniatura = miniatura;
    img.alt = `Fondo ${indice + 1}`;
    img.className = "biblia-fondo-img";
    img.referrerPolicy = "no-referrer";
    if (!img.getAttribute("src")) prepararMiniatura(img, finalUrl, indice, miniatura);
    img.classList.toggle("activo", finalUrl === fondoFinal);

    img.onclick = () => {
      const preview = document.getElementById("previewImagen");
      invalidarRenderFinal();
      elegirFondoEnPreview(preview, finalUrl, nuevoBlob => {
        if (fondoFinalBlobUrl) URL.revokeObjectURL(fondoFinalBlobUrl);
        fondoDisenoBiblia.baseTipo = "imagen";
        fondoFinal = finalUrl;
        fondoFinalBlobUrl = nuevoBlob;

        cont.querySelectorAll("img.biblia-fondo-img").forEach(x => x.classList.remove("activo"));
        img.classList.add("activo");

        bibliaSincronizarControlesFondoDiseno();
      }, actualizarPreview).catch(error => {
        console.error(error);
        alert("Ese fondo no se puede usar. Probá con otro.");
      });
    };

    lote.appendChild(img);
  });
  cont.querySelectorAll("img.biblia-fondo-img").forEach(img => { if (!fondos.includes(img.dataset.fondoUrl)) img.remove(); });
  cont.appendChild(lote);
  restaurar();
  cont.__vaFondosClave = clave;

  setTimeout(() => {
    if (typeof initPickrEnHosts === "function") {
      initPickrEnHosts("#bibliaFondoColor1Host, #bibliaFondoColor2Host, #bibliaFondoColor3Host, #bibliaFondoColor4Host");
    }

    bibliaSincronizarControlesFondoDiseno();
  }, 0);
}

// ================= ⭐ URLTOBLOBURL =======================
async function urlToBlobURL(url) {
  return cargarFondoBlob(url);
}

function bibliaRgba(hex, alpha = 1){
  const h = (bibliaHexSeguro(hex) || "#ffffff").replace("#", "");

  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 0;
  const b = parseInt(h.slice(4, 6), 16) || 0;
  const a = Math.max(0, Math.min(1, Number(alpha)));

  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function bibliaSvgRomboDifuminadoDataUrl(c1, c2, c3, usar3 = false, c4 = null){
  c1 = bibliaHexSeguro(c1) || "#ffffff";
  c2 = bibliaHexSeguro(c2) || "#d1eeff";
  c3 = usar3 ? (bibliaHexSeguro(c3) || "#a6d0ff") : c2;

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" preserveAspectRatio="none">
    <defs>
      <filter id="blurGrande" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="70"/>
      </filter>

      <filter id="blurMedio" x="-25%" y="-25%" width="150%" height="150%">
        <feGaussianBlur stdDeviation="42"/>
      </filter>

      <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="52%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c4 || c3}" stop-opacity="0.26"/>
      </linearGradient>

      <linearGradient id="romboGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c2}" stop-opacity="0.10"/>
        <stop offset="42%" stop-color="${c2}" stop-opacity="0.72"/>
        <stop offset="64%" stop-color="${c3}" stop-opacity="${usar3 ? "0.62" : "0.32"}"/>
        <stop offset="100%" stop-color="${c2}" stop-opacity="0.08"/>
      </linearGradient>
    </defs>

    <rect width="1080" height="1080" fill="url(#base)"/>

    <polygon
      points="540,-80 1210,540 540,1160 -130,540"
      fill="${c2}"
      opacity="0.16"
      filter="url(#blurGrande)"
    />

    <polygon
      points="540,70 1010,540 540,1010 70,540"
      fill="url(#romboGrad)"
      opacity="0.82"
      filter="url(#blurMedio)"
    />

    <polygon
      points="540,210 870,540 540,870 210,540"
      fill="${c3}"
      opacity="${usar3 ? "0.30" : "0.14"}"
      filter="url(#blurMedio)"
    />

    <ellipse
      cx="540"
      cy="540"
      rx="250"
      ry="170"
      fill="${c1}"
      opacity="0.18"
      filter="url(#blurGrande)"
    />
  </svg>`;

  return `url("data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}")`;
}

// ================= FONDO DISEÑADO BIBLIA =======================
function coloresFondoBiblia() {
  const estado=fondoDisenoBiblia;
  const colores=[colorPaleta(estado.color1, "#ffffff"), colorPaleta(estado.color2, "#d1eeff")];
  if(estado.usarColor3)colores.push(colorPaleta(estado.color3, "#a6d0ff"));
  if(estado.usarColor3&&estado.usarColor4)colores.push(colorPaleta(estado.color4, cuartoColorPaleta));
  return colores;
}

function bibliaCssGradienteDiseno(preview) {
  const colores=coloresFondoBiblia();
  const [c1,c2,c3=c2,c4]=colores;
  const efecto=fondoDisenoBiblia.gradienteForma;
  switch(efecto) {
    case "rombo":
      return bibliaSvgRomboDifuminadoDataUrl(c1,c2,c3,colores.length>=3,c4);
    case "manchas":
      return [
        `radial-gradient(ellipse 82% 62% at 22% 24%, ${bibliaRgba(c2, .32)} 0%, ${bibliaRgba(c2, .22)} 30%, ${bibliaRgba(c2, .10)} 54%, transparent 78%)`,
        `radial-gradient(ellipse 82% 62% at 78% 24%, ${bibliaRgba(c3, .30)} 0%, ${bibliaRgba(c3, .20)} 31%, ${bibliaRgba(c3, .09)} 55%, transparent 79%)`,
        `radial-gradient(ellipse 86% 64% at 24% 76%, ${bibliaRgba(c3, .28)} 0%, ${bibliaRgba(c3, .18)} 32%, ${bibliaRgba(c3, .08)} 56%, transparent 80%)`,
        `radial-gradient(ellipse 86% 64% at 76% 76%, ${bibliaRgba(c4 || c2, .28)} 0%, ${bibliaRgba(c4 || c2, .18)} 32%, ${bibliaRgba(c4 || c2, .08)} 56%, transparent 80%)`,
        `radial-gradient(ellipse 90% 70% at 50% 50%, ${bibliaRgba(c2, .14)} 0%, ${bibliaRgba(c3, .10)} 38%, transparent 74%)`,
        `linear-gradient(180deg, ${c1} 0%, ${bibliaRgba(c1, .96)} 48%, ${c1} 100%)`
      ].join(",");

    default:
      return fondoPaletaCSS(colores,efecto,preview.clientWidth||260,preview.clientHeight||260);
  }
}

function bibliaLimpiarCapasFondoDiseno() {
  const textura = document.getElementById("bibliaFondoTexturaLayer");
  const adorno = document.getElementById("bibliaFondoAdornoLayer");
  const imgAdorno = document.getElementById("bibliaFondoAdornoImg");

  if (textura) {
    actualizarCapaTexturas(textura, {urls:[], avisar:true});
    textura.style.display = "none";
    textura.style.backgroundImage = "none";
    textura.style.backgroundSize = "";
    textura.style.backgroundPosition = "";
    textura.style.backgroundRepeat = "";
    textura.style.opacity = "0";
  }

  if (adorno) adorno.style.display = "none";

  if (imgAdorno) {
    imgAdorno.removeAttribute("src");
    imgAdorno.style.width = "";
    imgAdorno.style.opacity = "";
  }
  actualizarAdorno(document.getElementById("previewImagen"));
}

function bibliaAplicarFondoAlPreview(previewImagen) {
  if (!previewImagen) return;

  const fondoUsable = fondoFinalBlobUrl || fondoFinal;
  const fondoVisual = fondoUsable ? bibliaUrlRecursoSeguro(fondoUsable, "fondo_biblia.png") : "";

  // ✅ Unificado:
  // imagen = galería normal
  // plano/gradiente = fondo de color
  if (fondoDisenoBiblia.baseTipo === "imagen") {
    if (fondoVisual) {
      previewImagen.style.backgroundImage = `url("${fondoVisual}")`;
      previewImagen.style.backgroundColor = "transparent";
    } else {
      previewImagen.style.backgroundImage = "none";
      previewImagen.style.backgroundColor = "#ffffff";
    }
  } else {
    previewImagen.style.backgroundColor = fondoDisenoBiblia.color1 || "#ffffff";

    if (fondoDisenoBiblia.baseTipo === "gradiente") {
      previewImagen.style.backgroundImage = bibliaCssGradienteDiseno(previewImagen);

      if (fondoDisenoBiblia.gradienteForma === "manchas") {
        previewImagen.style.backgroundSize = "125% 125%, 125% 125%, 130% 130%, 130% 130%, 135% 135%, cover";
      } else {
        previewImagen.style.backgroundSize = "100% 100%";
      }

      previewImagen.style.backgroundPosition = "center";
      previewImagen.style.backgroundRepeat = "no-repeat";
    } else {
      previewImagen.style.backgroundImage = "none";
      previewImagen.style.backgroundSize = "cover";
      previewImagen.style.backgroundPosition = "center";
      previewImagen.style.backgroundRepeat = "no-repeat";
    }
  }

  bibliaActualizarTexturas();
  bibliaActualizarAdorno(previewImagen);
}

function bibliaActualizarTexturas() {
  return actualizarCapaTexturas(document.getElementById("bibliaFondoTexturaLayer"), {
    ...bibliaOpcionesTexturas(),
    ...dimensionesExportacion(bibliaFormatoExportacion(),1080),
    avisar: true
  });
}

function bibliaActualizarAdorno(stage){
  if(!stage)return;
  const st=fondoDisenoBiblia;st.adornoTransform ||= {};
  // La capa anterior queda oculta: el adorno ahora tiene geometría propia.
  const legacy=document.getElementById('bibliaFondoAdornoLayer');if(legacy)legacy.style.display='none';
  actualizarAdorno(stage,{
    url:st.adornoUrl ? bibliaUrlRecursoSeguro(st.adornoUrl,'adorno_biblia.png') : '',
    resourceKey:st.adornoUrl||'',state:st.adornoTransform,
    defaultWidth:(Number(st.adornoTamano)||70)/100,initialMaxHeight:.18,
    opacity:st.adornoOpacidad ?? 1,
    interactive:!!document.getElementById('bibliaPanelAdorno')?.classList.contains('activo'),
    onChange:next=>{Object.assign(st.adornoTransform,next);invalidarRenderFinal();}
  });
}

function bibliaSincronizarHostPickrFondo(idHost, color) {
  const host = document.getElementById(idHost);
  if (!host) return;

  const valor = color || "#ffffff";
  host.style.setProperty("--pickr-color", valor);
  host.style.background = valor;

  try {
    if (host._pickr && typeof host._pickr.setColor === "function") {
      host._pickr.setColor(valor, true);
    }
  } catch (e) {}
}

function bibliaActualizarGaleriaFondoVisible() {
  const cont = document.getElementById("personalizarFondos");
  if (!cont) return;

  const usandoColor = fondoDisenoBiblia.baseTipo !== "imagen";
  cont.classList.toggle("biblia-fondo-color-activo", usandoColor);

  const btnPaleta = document.getElementById("btnBibliaPaletaFondo");
  if (btnPaleta) {
    btnPaleta.classList.toggle("activo", usandoColor);
    btnPaleta.title = usandoColor ? "Volver a galería de fondos" : "Usar fondo plano o degradado";
    btnPaleta.setAttribute("aria-label", btnPaleta.title);
  }
}

function bibliaSincronizarControlesFondoDiseno() {
  const color1 = document.getElementById("bibliaFondoColor1");
  const color2 = document.getElementById("bibliaFondoColor2");
  const color3 = document.getElementById("bibliaFondoColor3");
  const color4 = document.getElementById("bibliaFondoColor4");
  const forma = document.getElementById("bibliaGradienteForma");
  const adornoTam = document.getElementById("bibliaAdornoTamano");
  const adornoOp = document.getElementById("bibliaAdornoOpacidad");

  const color2Wrap = document.getElementById("bibliaColor2Wrap");
  const color3Wrap = document.getElementById("bibliaColor3Wrap");
  const btnAdd = document.getElementById("btnBibliaColorAdd");

  if (color1) color1.value = fondoDisenoBiblia.color1;
  if (color2) color2.value = fondoDisenoBiblia.color2;
  if (color3) color3.value = fondoDisenoBiblia.color3;
  if (color4) color4.value = fondoDisenoBiblia.color4;

  bibliaSincronizarHostPickrFondo("bibliaFondoColor1Host", fondoDisenoBiblia.color1);
  bibliaSincronizarHostPickrFondo("bibliaFondoColor2Host", fondoDisenoBiblia.color2);
  bibliaSincronizarHostPickrFondo("bibliaFondoColor3Host", fondoDisenoBiblia.color3);
  bibliaSincronizarHostPickrFondo("bibliaFondoColor4Host", fondoDisenoBiblia.color4);

  if (forma) {
    forma.value = fondoDisenoBiblia.gradienteForma;
    forma.style.display = fondoDisenoBiblia.usarColor2 ? "inline-flex" : "none";
  }

  bibliaSincronizarControlesTextura();
  if (adornoTam) {
    adornoTam.value=String(fondoDisenoBiblia.adornoTamano);
    adornoTam.closest('label,.biblia-slider-row')?.style.setProperty('display','none');
  }
  if (adornoOp) adornoOp.value = String(fondoDisenoBiblia.adornoOpacidad ?? 1);

  if (color2Wrap) {
    color2Wrap.style.display = fondoDisenoBiblia.usarColor2 ? "inline-flex" : "none";
  }

  if (color3Wrap) {
    color3Wrap.style.display = fondoDisenoBiblia.usarColor3 ? "inline-flex" : "none";
  }

  const color4Wrap = document.getElementById("bibliaColor4Wrap");
  const btnQuitar = document.getElementById("btnBibliaColorQuitar");
  if (color4Wrap) color4Wrap.style.display = fondoDisenoBiblia.usarColor4 ? "inline-flex" : "none";
  if (btnAdd) {
    btnAdd.style.display = fondoDisenoBiblia.usarColor4 ? "none" : "";
    btnAdd.title = !fondoDisenoBiblia.usarColor2 ? "Agregar segundo color"
      : !fondoDisenoBiblia.usarColor3 ? "Agregar tercer color" : "Agregar cuarto color";
    btnAdd.setAttribute("aria-label",btnAdd.title);
  }
  if (btnQuitar) btnQuitar.style.display = fondoDisenoBiblia.usarColor2 ? "" : "none";

  bibliaActualizarGaleriaFondoVisible();
}

function bibliaSincronizarControlesTextura() {
  montarControlesTextura(document.getElementById("bibliaTexturaOpacidad"), {
    ajuste: fondoDisenoBiblia.texturaAjuste,
    escala: fondoDisenoBiblia.texturaEscala,
    activa: !!fondoDisenoBiblia.texturaActiva,
    opacidad: opacidadTexturaActiva(fondoDisenoBiblia, fondoDisenoBiblia.texturaOpacidad),
    onOpacidad: valor => {
      ajustarOpacidadTextura(fondoDisenoBiblia, valor);
      invalidarRenderFinal();
      bibliaActualizarTexturas();
    },
    onChange: ({ajuste, escala}) => {
      fondoDisenoBiblia.texturaAjuste = ajuste;
      fondoDisenoBiblia.texturaEscala = escala;
      invalidarRenderFinal();
      bibliaActualizarTexturas();
    }
  });
}

function bibliaTexturasSeleccionadas() {
  const actuales = Array.isArray(fondoDisenoBiblia?.texturasUrls)
    ? fondoDisenoBiblia.texturasUrls
    : [];

  const heredada = String(fondoDisenoBiblia?.texturaUrl || "").trim();

  return Array.from(
    new Set([
      ...actuales.map(url => String(url || "").trim()).filter(Boolean),
      ...(heredada ? [heredada] : [])
    ])
  );
}

function bibliaGuardarTexturasSeleccionadas(urls = []) {
  const limpias = Array.from(
    new Set(
      (Array.isArray(urls) ? urls : [])
        .map(url => String(url || "").trim())
        .filter(Boolean)
    )
  );

  ajustarSeleccionTexturas(fondoDisenoBiblia, limpias);
}

function bibliaOpcionesTexturas() {
  return prepararTexturasDiseno(fondoDisenoBiblia,
    url => bibliaUrlRecursoSeguro(url, "textura_biblia.png"), fondoDisenoBiblia.texturaOpacidad);
}

function bibliaRecursosAdministrados(categoria, base, nombreVacio) {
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

function bibliaRenderTexturasDiseno() {
  const cont = document.getElementById("bibliaTexturasCarril");
  if (!cont) return;

  const {prepararMiniatura, restaurar} = prepararGaleriaRecursos(cont, "Texturas");

  const items = bibliaRecursosAdministrados(
    "texturas",
    BIBLIA_TEXTURAS_DISENO,
    "Sin textura"
  );

  const permitidas = new Set(
    items.map(item => String(item?.url || "").trim()).filter(Boolean)
  );

  const seleccionadas = bibliaTexturasSeleccionadas()
    .filter(url => permitidas.has(url));

  bibliaGuardarTexturasSeleccionadas(seleccionadas);
  const sincronizar = () => {
    marcarRecursosGaleria(cont, fondoDisenoBiblia.texturasUrls, fondoDisenoBiblia.texturaActiva);
    bibliaSincronizarControlesTextura();
  };

  items.forEach((item, indice) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.recurso = item.url || "";
    btn.className = "biblia-recurso-mini va-textura-opcion";
    btn.title = item.nombre;

    if (item.url) {
      const miniatura = document.createElement("img");
      miniatura.alt = item.nombre;
      prepararMiniatura(miniatura, item.url, indice - 1, item.miniaturaUrl);
      btn.appendChild(miniatura);
    } else {
      btn.innerHTML = `<i class="fa-solid fa-ban"></i>`;
    }

    btn.onclick = () => {
      alternarTextura(fondoDisenoBiblia, item.url);
      sincronizar();
      invalidarRenderFinal();
      bibliaActualizarTexturas();
    };

    cont.appendChild(btn);
  });
  sincronizar();
  restaurar();
}

function bibliaRenderAdornosDiseno() {
  const cont = document.getElementById("bibliaAdornosCarril");
  if (!cont) return;

  const {prepararMiniatura, restaurar} = prepararGaleriaRecursos(cont, "Adornos");

  const items = bibliaRecursosAdministrados(
    "adornos",
    BIBLIA_ADORNOS_DISENO,
    "Sin adorno"
  );

  const adornosPermitidos = new Set(
    items.map(item => String(item?.url || "").trim()).filter(Boolean)
  );

  if (
    fondoDisenoBiblia.adornoUrl &&
    !adornosPermitidos.has(fondoDisenoBiblia.adornoUrl)
  ) {
    fondoDisenoBiblia.adornoUrl = null;
  }

  items.forEach((item, indice) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.recurso = item.url || "";
    btn.className = "biblia-recurso-mini";
    btn.classList.toggle("activo", fondoDisenoBiblia.adornoUrl === item.url);
    btn.title = item.nombre;

    if (item.url) {
      const miniatura = document.createElement("img");
      miniatura.alt = item.nombre;
      prepararMiniatura(miniatura, item.url, indice - 1, item.miniaturaUrl);
      btn.appendChild(miniatura);
    } else {
      btn.innerHTML = `<i class="fa-solid fa-ban"></i>`;
    }

    btn.onclick = () => {
      fondoDisenoBiblia.adornoUrl = item.url;
      marcarRecursosGaleria(cont, [fondoDisenoBiblia.adornoUrl]);
      actualizarPreview();
    };

    cont.appendChild(btn);
  });
  marcarRecursosGaleria(cont, [fondoDisenoBiblia.adornoUrl]);
  restaurar();
}

function bibliaAsegurarTabsFondoDiseno() {
  const fondosBox = document.getElementById("personalizarFondos");
  if (!fondosBox) return null;

let box = document.getElementById("bibliaDisenoFondos");

if (!box) {
  box = document.createElement("div");
  box.id = "bibliaDisenoFondos";
}

/* ✅ Tabs siempre arriba / galería de fondos siempre abajo */
const filaFondos = fondosBox.closest(".va-galeria-fila") || fondosBox;
if (filaFondos.parentNode && filaFondos.previousElementSibling !== box) {
  filaFondos.parentNode.insertBefore(box, filaFondos);
}

  if (!box.dataset.unificado) {
    box.dataset.unificado = "1";

    box.innerHTML = `
      <div class="biblia-diseno-tabs">
        <button type="button" data-biblia-tab="fondo" onclick="mostrarTabFondoDisenoBiblia('fondo')">
          Fondos
        </button>
        <button type="button" data-biblia-tab="textura" onclick="mostrarTabFondoDisenoBiblia('textura')">
          Textura
        </button>
        <button type="button" data-biblia-tab="adorno" onclick="mostrarTabFondoDisenoBiblia('adorno')">
          Adorno
        </button>
      </div>

      <div id="bibliaPanelFondo" class="biblia-diseno-panel" data-biblia-panel="fondo"></div>

      <div id="bibliaPanelTextura" class="biblia-diseno-panel" data-biblia-panel="textura">
        <div id="bibliaTexturasCarril" class="biblia-recursos-carril"></div>
        <div class="biblia-slider-row">
          <input
            id="bibliaTexturaOpacidad"
            type="hidden"
            value="0.22"
          >
        </div>
      </div>

<div id="bibliaPanelAdorno" class="biblia-diseno-panel" data-biblia-panel="adorno">
  <div id="bibliaAdornosCarril" class="biblia-recursos-carril"></div>

  <div class="biblia-adorno-sliders">
    <label class="biblia-slider-pack" title="Tamaño del adorno">
      <i class="fa-solid fa-up-right-and-down-left-from-center"></i>
      <input
        id="bibliaAdornoTamano"
        class="biblia-slider-mini"
        type="range"
        min="20"
        max="100"
        step="1"
        value="70"
        oninput="actualizarFondoDisenoBibliaDesdeUI()"
      >
    </label>

    <label class="biblia-slider-pack" title="Opacidad del adorno">
      <i class="fa-solid fa-circle-half-stroke"></i>
      <input
        id="bibliaAdornoOpacidad"
        class="biblia-slider-mini"
        type="range"
        min="0"
        max="1"
        step="0.01"
        value="1"
        oninput="actualizarFondoDisenoBibliaDesdeUI()"
      >
    </label>
  </div>
</div>
    `;
  }

  return box;
}

window.mostrarTabFondoDisenoBiblia = function(tab = "fondo") {
  const permitidas = ["fondo", "textura", "adorno"];
  const elegida = permitidas.includes(tab) ? tab : "fondo";

  bibliaAsegurarTabsFondoDiseno();

  const boxDiseno = document.getElementById("bibliaDisenoFondos");
if (boxDiseno) {
  boxDiseno.classList.remove("tab-fondo", "tab-textura", "tab-adorno");
  boxDiseno.classList.add("tab-" + elegida);
}

  document.querySelectorAll("#bibliaDisenoFondos [data-biblia-tab]").forEach(btn => {
    btn.classList.toggle("activo", btn.dataset.bibliaTab === elegida);
  });

  document.querySelectorAll("#bibliaDisenoFondos [data-biblia-panel]").forEach(panel => {
    panel.classList.toggle("activo", panel.dataset.bibliaPanel === elegida);
  });

  const galeria = document.getElementById("personalizarFondos");
  if (galeria) {
    galeria.style.display = elegida === "fondo" ? "flex" : "none";
    const filaFondos = galeria.closest(".va-galeria-fila");
    if (filaFondos) filaFondos.hidden = elegida !== "fondo";
  }

  if (elegida === "textura") bibliaRenderTexturasDiseno();
  if (elegida === "adorno") bibliaRenderAdornosDiseno();
  activarAdorno(document.getElementById("previewImagen"),elegida==="adorno");

  bibliaSincronizarControlesFondoDiseno();
};

window.bibliaTogglePaletaFondo = function() {
  cancelarFondoEnCarga(document.getElementById("previewImagen"));
  if (fondoDisenoBiblia.baseTipo === "imagen") {
    fondoDisenoBiblia.baseTipo = fondoDisenoBiblia.usarColor2 ? "gradiente" : "plano";
  } else {
    fondoDisenoBiblia.baseTipo = "imagen";
  }

  bibliaSincronizarControlesFondoDiseno();
  actualizarPreview();
};

window.bibliaAgregarColorFondo = function() {
  cancelarFondoEnCarga(document.getElementById("previewImagen"));
  if (!fondoDisenoBiblia.usarColor2) fondoDisenoBiblia.usarColor2 = true;
  else if (!fondoDisenoBiblia.usarColor3) fondoDisenoBiblia.usarColor3 = true;
  else fondoDisenoBiblia.usarColor4 = true;
  fondoDisenoBiblia.baseTipo = "gradiente";
  bibliaSincronizarControlesFondoDiseno();
  actualizarPreview();
};

window.bibliaQuitarColorFondo = function() {
  if (fondoDisenoBiblia.usarColor4) fondoDisenoBiblia.usarColor4 = false;
  else if (fondoDisenoBiblia.usarColor3) fondoDisenoBiblia.usarColor3 = false;
  else fondoDisenoBiblia.usarColor2 = false;
  fondoDisenoBiblia.baseTipo = fondoDisenoBiblia.usarColor2 ? "gradiente" : "plano";
  bibliaSincronizarControlesFondoDiseno();
  actualizarPreview();
};

// compatibilidad por si quedó algún botón viejo llamando estas funciones
window.setTipoBaseFondoBiblia = function(tipo) {
  if (tipo !== "imagen") cancelarFondoEnCarga(document.getElementById("previewImagen"));
  if (tipo === "gradiente") {
    fondoDisenoBiblia.baseTipo = "gradiente";
    fondoDisenoBiblia.usarColor2 = true;
  } else if (tipo === "plano") {
    fondoDisenoBiblia.baseTipo = "plano";
  } else {
    fondoDisenoBiblia.baseTipo = "imagen";
  }

  bibliaSincronizarControlesFondoDiseno();
  actualizarPreview();
};

window.toggleTercerColorBiblia = function() {
  fondoDisenoBiblia.usarColor2 = true;
  fondoDisenoBiblia.usarColor3 = !fondoDisenoBiblia.usarColor3;
  if (!fondoDisenoBiblia.usarColor3) fondoDisenoBiblia.usarColor4 = false;
  fondoDisenoBiblia.baseTipo = "gradiente";

  bibliaSincronizarControlesFondoDiseno();
  actualizarPreview();
};

window.actualizarFondoDisenoBibliaDesdeUI = function() {
  const color1 = document.getElementById("bibliaFondoColor1");
  const color2 = document.getElementById("bibliaFondoColor2");
  const color3 = document.getElementById("bibliaFondoColor3");
  const color4 = document.getElementById("bibliaFondoColor4");
  const forma = document.getElementById("bibliaGradienteForma");
  const adornoTam = document.getElementById("bibliaAdornoTamano");
  const adornoOp = document.getElementById("bibliaAdornoOpacidad");

  if (color1) fondoDisenoBiblia.color1 = color1.value || "#ffffff";
  if (color2) fondoDisenoBiblia.color2 = color2.value || "#d1eeff";
  if (color3) fondoDisenoBiblia.color3 = color3.value || "#a6d0ff";
  if (color4) fondoDisenoBiblia.color4 = colorPaleta(color4.value, cuartoColorPaleta);
  if (forma) fondoDisenoBiblia.gradienteForma = forma.value || "vertical";

  if (adornoTam) fondoDisenoBiblia.adornoTamano = Number(adornoTam.value || 70);
  if (adornoOp) fondoDisenoBiblia.adornoOpacidad = Number(adornoOp.value ?? 1);

  if (fondoDisenoBiblia.baseTipo !== "imagen") {
    fondoDisenoBiblia.baseTipo = fondoDisenoBiblia.usarColor2 ? "gradiente" : "plano";
  }

  bibliaSincronizarControlesFondoDiseno();
  actualizarPreview();
};

function bibliaActualizarUIModoFondo() {
  modoFondoBiblia = "diseno";

  const modal = document.getElementById("modalPersonalizar");
  const btn = document.getElementById("btnModoFondoBiblia");
  const diseno = bibliaAsegurarTabsFondoDiseno();

  if (modal) modal.classList.add("fondo-diseno-activo");

  // ✅ switch eliminado visualmente
  if (btn) {
    btn.style.display = "none";
    btn.setAttribute("aria-hidden", "true");
  }

  if (diseno) {
    diseno.style.display = "flex";
    diseno.setAttribute("aria-hidden", "false");
  }

  bibliaSincronizarControlesFondoDiseno();
}

// compatibilidad si alguna parte vieja llama el switch
window.toggleModoFondoBiblia = function() {
  modoFondoBiblia = "diseno";
  bibliaActualizarUIModoFondo();
  window.mostrarTabFondoDisenoBiblia("fondo");
  actualizarPreview();
};

function bibliaResetFondoDiseno() {
  cancelarFondoEnCarga(document.getElementById("previewImagen"));
  modoFondoBiblia = "diseno";
  fondoDisenoBiblia = bibliaNuevoEstadoFondoDiseno();

  bibliaAsegurarTabsFondoDiseno();
  bibliaSincronizarControlesFondoDiseno();
  bibliaRenderTexturasDiseno();
  bibliaRenderAdornosDiseno();
  window.mostrarTabFondoDisenoBiblia("fondo");
  bibliaActualizarUIModoFondo();
  bibliaLimpiarCapasFondoDiseno();
}

// ================= ✅ FIX IMÁGENES: ESTADO / GUARDANDO / PREVIEW ESTABLE =================

function vaImgPausa(ms = 0) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function vaImgEsperarFuentesCorto() {
  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        vaImgPausa(700)
      ]);
    }
  } catch (e) {}
}

async function vaImgRecalcularPreviewDespuesAbrir() {
  try { bibliaCompactarControlesMobile?.(); } catch (e) {}

  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await vaImgEsperarFuentesCorto();

  try { actualizarPreview(); } catch (e) {}

  try {
    if (typeof bibliaEsperarRecursosDiseno === "function") {
      await bibliaEsperarRecursosDiseno();
    }
  } catch (e) {}

  await vaImgPausa(80);

  try { actualizarPreview(); } catch (e) {}
  await new Promise(resolve => requestAnimationFrame(resolve));

  try { invalidarRenderFinal?.(); } catch (e) {}
}

function vaImgMostrarGuardando(texto = "Guardando imagen...") {
  let overlay = document.getElementById("vaImgGuardandoOverlay");

  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "vaImgGuardandoOverlay";
    overlay.className = "va-img-guardando-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = `
      <div class="va-img-guardando-card">
        <div class="va-img-spinner"></div>
        <div class="va-img-guardando-text">Guardando imagen...</div>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  const txt = overlay.querySelector(".va-img-guardando-text");
  if (txt) txt.textContent = texto;

  overlay.style.display = "flex";
  overlay.setAttribute("aria-hidden", "false");
}

function vaImgOcultarGuardando() {
  const overlay = document.getElementById("vaImgGuardandoOverlay");
  if (!overlay) return;

  overlay.style.display = "none";
  overlay.setAttribute("aria-hidden", "true");
}

function vaImgSetInputValue(id, valor) {
  const el = document.getElementById(id);
  if (!el) return;
  if (valor === undefined || valor === null || valor === "") return;
  el.value = String(valor);
}

function vaImgCapturarEstadoDisenoActual() {
  const sizeInput = document.getElementById("personalizarTamaño");
  const colorInput = document.getElementById("personalizarColor");
  const opInput = document.getElementById("personalizarOpacidad");
  const opColorInput = document.getElementById("colorOpacidadBiblia");
  const outlineInput = document.getElementById("personalizarOutlineColor");
  const editor = document.getElementById("previewImagen")?.__vaEditor;
  const seleccion = editor?.range;

  return {
    version: 2,
    editorTexto: JSON.parse(JSON.stringify(editorTextoBiblia)),

    formato: formatoImagenActual || "post",
    fondoCategoriaActual: fondoCategoriaActual || "paisajes",

    modoFondoBiblia: "diseno",
    fondoFinal: String(fondoFinal || ""),

    fondoDisenoBiblia: {
      ...fondoDisenoBiblia
    },

    fuenteActual: fuenteActual || "Roboto, sans-serif",

    textStyle: {
      upper: !!textStyle?.upper,
      bold: !!textStyle?.bold,
      italic: !!textStyle?.italic,
      underline: !!textStyle?.underline
    },

    userSetFontSize: !!userSetFontSize,

    controles: {
      efectoTexto: efectoTextoBiblia,
      tamano: String(seleccion ? editor.opts.baseFontSize : sizeInput?.value || ""),
      colorTexto: String(seleccion ? editor.opts.baseColor : colorInput?.value || "#000000"),
      opacidad: opInput ? String(opInput.value || "0.35") : "0.35",
      colorOpacidad: opColorInput ? String(opColorInput.value || "#000000") : "#000000",
      outlineColor: String(seleccion ? editor.opts.baseOutline : outlineInput?.value || ""),
      outlineManual: outlineInput ? outlineInput.dataset.manual === "1" : false
    }
  };
}

function vaImgSyncBotonesEstilo() {
  const mapa = [
    ["btnUpper", !!textStyle?.upper],
    ["btnBold", !!textStyle?.bold],
    ["btnItalic", !!textStyle?.italic],
    ["btnUnderline", !!textStyle?.underline]
  ];

  mapa.forEach(([id, activo]) => {
    const b = document.getElementById(id);
    if (b) b.classList.toggle("activo", activo);
  });
}

async function vaImgAplicarEstadoDisenoGuardado(item = {}) {
  const estado =
    item.disenoImagen ||
    item.estadoDisenoImagen ||
    item.diseno ||
    null;

  if (!estado || typeof estado !== "object") {
    setFormatoImagen("post");
    return false;
  }

  editorTextoBiblia = estado.editorTexto && typeof estado.editorTexto === "object" ? JSON.parse(JSON.stringify(estado.editorTexto)) : {};
  editorTextoBibliaClave = obtenerTextoParaPreview();

  const fdGuardado = estado.fondoDisenoBiblia && typeof estado.fondoDisenoBiblia === "object"
    ? estado.fondoDisenoBiblia
    : {};

  fondoCategoriaActual = String(estado.fondoCategoriaActual || fondoCategoriaActual || "paisajes");

  modoFondoBiblia = "diseno";
  fondoDisenoBiblia = {
    ...bibliaNuevoEstadoFondoDiseno(),
    ...fdGuardado
  };

  bibliaGuardarTexturasSeleccionadas(
    Array.isArray(fdGuardado.texturasUrls)
      ? fdGuardado.texturasUrls
      : (fdGuardado.texturaUrl ? [fdGuardado.texturaUrl] : [])
  );

  if (!["imagen", "plano", "gradiente"].includes(fondoDisenoBiblia.baseTipo)) {
    fondoDisenoBiblia.baseTipo = "imagen";
  }

  if (fondoFinalBlobUrl) {
    URL.revokeObjectURL(fondoFinalBlobUrl);
    fondoFinalBlobUrl = null;
  }

  fondoFinal = String(estado.fondoFinal || "").trim();

  if (fondoFinal) {
    try {
      fondoFinalBlobUrl = await urlToBlobURL(fondoFinal);
    } catch (e) {
      console.warn("No pude restaurar fondo como blob, uso la URL directa:", e);
      fondoFinalBlobUrl = null;
    }
  }

  fuenteActual = String(estado.fuenteActual || "Roboto, sans-serif");

  textStyle = {
    upper: !!estado.textStyle?.upper,
    bold: !!estado.textStyle?.bold,
    italic: !!estado.textStyle?.italic,
    underline: !!estado.textStyle?.underline
  };

  const controles = estado.controles || {};
  efectoTextoBiblia = controles.efectoTexto === "luz" ? "luz" : "wrapper";

  vaImgSetInputValue("personalizarTamaño", controles.tamano);
  vaImgSetInputValue("personalizarColor", controles.colorTexto || "#000000");
  vaImgSetInputValue("personalizarOpacidad", controles.opacidad || "0.35");
  vaImgSetInputValue("colorOpacidadBiblia", controles.colorOpacidad || "#000000");

  userSetFontSize = !!(estado.userSetFontSize || controles.tamano);

  try {
    const outline = asegurarColorContornoBiblia?.();
    if (outline && controles.outlineColor) {
      outline.value = controles.outlineColor;
      outline.dataset.manual = controles.outlineManual ? "1" : "0";
      bibliaSetHostColorVisual?.("personalizarOutlineHost", controles.outlineColor);
    }
  } catch (e) {}

  vaImgSyncBotonesEstilo();

  try { cargarFondos(); } catch (e) {}
  try { bibliaActualizarUIModoFondo(); } catch (e) {}
  try { bibliaSincronizarControlesFondoDiseno(); } catch (e) {}
  try { bibliaRenderTexturasDiseno(); } catch (e) {}
  try { bibliaRenderAdornosDiseno(); } catch (e) {}

  setFormatoImagen(estado.formato === "story" ? "story" : "post");

  await vaImgRecalcularPreviewDespuesAbrir();

  return true;
}

async function bibliaEsperarRecursosDiseno() {
  const preview = document.getElementById("previewImagen");
  await esperarFondoEnCarga(preview);
  if (modoFondoBiblia !== "diseno") return;

  await Promise.all([
    esperarCapaTexturas(document.getElementById("bibliaFondoTexturaLayer")),
    esperarAdorno(preview)
  ]);
}

// ================= CUENTAGOTAS PARA EL WRAPPER =================
const BIBLIA_CUENTAGOTAS_WRAPPER = {
  color: "#000000",
  ctx: null,
  arrastrando: false
};

function bibliaAsegurarBotonCuentagotasWrapper() {
  if (document.getElementById("btnBibliaCuentagotasWrapper")) return;

  const host =
    document.getElementById("colorOpacidadBibliaHost") ||
    document.getElementById("colorOpacidadBiblia");

  if (!host?.parentElement) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "btnBibliaCuentagotasWrapper";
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

  btn.onclick = () => window.bibliaAbrirCuentagotasWrapper();

  host.insertAdjacentElement("afterend", btn);
}

window.bibliaCerrarCuentagotasWrapper = function() {
  document.getElementById("modalBibliaCuentagotasWrapper")?.remove();
};

function bibliaAsegurarModalCuentagotasWrapper() {
  let modal = document.getElementById("modalBibliaCuentagotasWrapper");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "modalBibliaCuentagotasWrapper";
  modal.dataset.vaEditorColor = "";
  modal.style.position = "fixed";
  modal.style.inset = "0";
  modal.style.zIndex = "9999999";
  modal.style.background = "rgba(0,0,0,.58)";
  modal.style.display = "flex";
  modal.style.alignItems = "center";
  modal.style.justifyContent = "center";
  modal.style.padding = "12px";

  modal.innerHTML = `
    <div
      style="
        position:relative;
        width:min(760px, 96vw);
        max-height:94vh;
        overflow:auto;
        background:#fff;
        color:#000;
        border-radius:22px;
        padding:16px;
        box-shadow:0 24px 70px rgba(0,0,0,.35);
        box-sizing:border-box;
        text-align:center;
      "
      onclick="event.stopPropagation()"
    >
      <button
        type="button"
        onclick="bibliaCerrarCuentagotasWrapper()"
        style="
          position:absolute;
          top:8px;
          right:10px;
          width:34px;
          height:34px;
          border:none;
          border-radius:999px;
          background:rgba(0,0,0,.08);
          font-size:22px;
          cursor:pointer;
        "
      >×</button>

      <h3 style="margin:4px 38px 6px;">Color del resaltado</h3>

      <p style="margin:0 0 12px; opacity:.72;">
        Tocá o arrastrá sobre la imagen para elegir un color.
      </p>

      <canvas
        id="bibliaCuentagotasWrapperCanvas"
        style="
          display:block;
          width:auto;
          height:auto;
          max-width:100%;
          max-height:68vh;
          margin:0 auto;
          border-radius:16px;
          background:#eee;
          touch-action:none;
        "
      ></canvas>

      <div
        style="
          display:flex;
          align-items:center;
          justify-content:center;
          gap:10px;
          margin-top:12px;
          font-weight:900;
        "
      >
        <span
          id="bibliaCuentagotasWrapperMuestra"
          style="
            width:34px;
            height:34px;
            border-radius:999px;
            border:1px solid rgba(0,0,0,.18);
            background:#000;
          "
        ></span>

        <span id="bibliaCuentagotasWrapperHex">#000000</span>
      </div>

      <div
        style="
          display:flex;
          justify-content:center;
          gap:10px;
          margin-top:14px;
          flex-wrap:wrap;
        "
      >
        <button
          type="button"
          id="bibliaCuentagotasAplicar" disabled
          style="
            border:none;
            border-radius:999px;
            padding:10px 16px;
            background:var(--ui-azul-claro, #d1eeff);
            color:#000;
            font-weight:900;
            cursor:pointer;
          "
        >
          Usar este color
        </button>

        <button
          type="button"
          onclick="bibliaCerrarCuentagotasWrapper()"
          style="
            border:none;
            border-radius:999px;
            padding:10px 16px;
            background:#e9ecef;
            color:#000;
            font-weight:900;
            cursor:pointer;
          "
        >
          Cancelar
        </button>
      </div>
    </div>
  `;

  modal.onclick = () => window.bibliaCerrarCuentagotasWrapper();
  document.body.appendChild(modal);

  return modal;
}

function bibliaSetColorCuentagotasWrapper(hex) {
  const color = bibliaHexSeguro(hex) || "#000000";
  BIBLIA_CUENTAGOTAS_WRAPPER.color = color;

  const muestra = document.getElementById("bibliaCuentagotasWrapperMuestra");
  const texto = document.getElementById("bibliaCuentagotasWrapperHex");

  if (muestra) muestra.style.background = color;
  if (texto) texto.textContent = color;
}

function bibliaCargarImagenCuentagotasWrapper(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => resolve(img);
    img.onerror = () => reject(
      new Error("No pude cargar el fondo para tomar el color.")
    );

    img.src = bibliaUrlRecursoSeguro(
      src,
      "fondo_cuentagotas.png"
    );
  });
}

window.bibliaAbrirCuentagotasWrapper = async function(host, src = fondoFinalBlobUrl || fondoFinal) {

  if (!src) {
    alert("Primero elegí una imagen de fondo.");
    return;
  }

  const destino = host || document.getElementById("colorOpacidadBibliaHost");
  const modal = bibliaAsegurarModalCuentagotasWrapper();
  modal.querySelector("h3").textContent = host?.title || "Color del resaltado";
  const canvas = modal.querySelector("canvas");
  const aplicar = modal.querySelector("#bibliaCuentagotasAplicar");
  aplicar.disabled = true;
  aplicar.onclick = () => {
    window.bibliaCerrarCuentagotasWrapper();
    aplicarColorEditor(destino, BIBLIA_CUENTAGOTAS_WRAPPER.color);
  };
  BIBLIA_CUENTAGOTAS_WRAPPER.arrastrando = false;

  try {
    const img = await bibliaCargarImagenCuentagotasWrapper(src);
    if (!modal.isConnected) return;

    const maxW = 1000;
    const maxH = 1000;
    const escala = Math.min(maxW / img.width, maxH / img.height, 1);

    canvas.width = Math.max(1, Math.round(img.width * escala));
    canvas.height = Math.max(1, Math.round(img.height * escala));

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    BIBLIA_CUENTAGOTAS_WRAPPER.ctx = ctx;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const actual = destino?.dataset.target && document.querySelector(destino.dataset.target)?.value;
    bibliaSetColorCuentagotasWrapper(actual || "#000000");
    aplicar.disabled = false;

    const tomar = e => bibliaSetColorCuentagotasWrapper(colorEnCanvas(canvas, ctx, e));

    canvas.onpointerdown = e => {
      e.preventDefault();
      BIBLIA_CUENTAGOTAS_WRAPPER.arrastrando = true;
      canvas.setPointerCapture?.(e.pointerId);
      tomar(e);
    };

    canvas.onpointermove = e => {
      if (!BIBLIA_CUENTAGOTAS_WRAPPER.arrastrando) return;
      e.preventDefault();
      tomar(e);
    };

    const terminar = e => {
      if (!BIBLIA_CUENTAGOTAS_WRAPPER.arrastrando) return;
      e.preventDefault();
      tomar(e);
      BIBLIA_CUENTAGOTAS_WRAPPER.arrastrando = false;
      canvas.releasePointerCapture?.(e.pointerId);
    };

    canvas.onpointerup = terminar;
    canvas.onpointercancel = () => {
      BIBLIA_CUENTAGOTAS_WRAPPER.arrastrando = false;
    };

  } catch (error) {
    if (!modal.isConnected) return;
    console.error("Error en cuentagotas:", error);
    window.bibliaCerrarCuentagotasWrapper();

    alert(
      "No pude tomar el color de este fondo.\n\n" +
      (error?.message || error)
    );
  }
};

// ================= WRAPPER SUAVE PARA CREAR IMAGEN BIBLIA =================
const BIBLIA_WRAPPER_CACHE = new Map();

function bibliaHexToRgb(hex){
  const h = String(hex || "#000000").replace("#", "").trim();

  const full = h.length === 3
    ? h.split("").map(x => x + x).join("")
    : h.padEnd(6, "0").slice(0, 6);

  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0
  };
}

function bibliaRoundRectPath(ctx, x, y, w, h, r){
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

function bibliaWrapperVisualDataUrl(op, color){
  const raw = Math.max(0, Math.min(1, Number(op) || 0));
  const col = color || "#000000";

  if (raw <= 0) return "";

  const key = `${raw.toFixed(3)}_${col}`;
  if (BIBLIA_WRAPPER_CACHE.has(key)) return BIBLIA_WRAPPER_CACHE.get(key);

  const { r, g, b } = bibliaHexToRgb(col);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  const size = 1000;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;

  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);

  bibliaRoundRectPath(ctx, 0, 0, size, size, 210);
  ctx.clip();

  // Centro visible, bordes más suaves.
  const center = lum > 0.78 ? Math.max(raw, 0.30) : raw;
  const mid    = Math.max(0.03, center * 0.48);
  const edge   = Math.max(0.00, center * 0.035);

  const base = ctx.createRadialGradient(
    size * 0.50, size * 0.50, size * 0.04,
    size * 0.50, size * 0.50, size * 0.78
  );

  base.addColorStop(0.00, `rgba(${r}, ${g}, ${b}, ${center})`);
  base.addColorStop(0.54, `rgba(${r}, ${g}, ${b}, ${center})`);
  base.addColorStop(0.78, `rgba(${r}, ${g}, ${b}, ${mid})`);
  base.addColorStop(1.00, `rgba(${r}, ${g}, ${b}, ${edge})`);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Esquinas tipo 3D:
  // fondo oscuro = brillo blanco
  // fondo claro = sombra gris/negra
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

  const url = c.toDataURL("image/png");
  BIBLIA_WRAPPER_CACHE.set(key, url);
  return url;
}

function aplicarWrapperBibliaImagen(wrapper, op, color, partes = {}){
  if (!wrapper) return;

  const raw = bibliaLuzActiva() ? 0 : Math.max(0, Math.min(1, Number(op) || 0));
  const esCrearBiblia = !modoImagenLibre && origenModalImagen === "biblia";

  wrapper.style.padding = "0px";
  wrapper.style.boxSizing = "border-box";
  wrapper.style.boxShadow = "none";

  if (esCrearBiblia) {
    const resaltado = raw > 0
      ? bibliaRgba(color || "#000000", raw)
      : "transparent";

    wrapper.style.backgroundColor = "transparent";
    wrapper.style.backgroundImage = "none";
    wrapper.style.backgroundRepeat = "no-repeat";
    wrapper.style.backgroundPosition = "center";
    wrapper.style.backgroundSize = "100% 100%";
    wrapper.style.borderRadius = "0";
    wrapper.style.overflow = "visible";

    /*
      El resaltado no modifica el layout:
      la expansión visual es igual a izquierda y derecha.
    */
    wrapper.style.setProperty("--va-biblia-resaltado", resaltado);
    wrapper.style.setProperty(
      "--va-biblia-resaltado-spread",
      raw > 0 ? "4px" : "0px"
    );

    [
      partes.innerFront,
      partes.innerBack,
      partes.refFront,
      partes.refBack
    ].forEach(el => {
      if (!el) return;
      el.style.boxSizing = "border-box";
      el.style.boxDecorationBreak = "clone";
      el.style.webkitBoxDecorationBreak = "clone";
    });

    return;
  }

  /* Imagen libre / Mi Panel: conserva el wrapper visual anterior. */
  wrapper.style.borderRadius = "34px";
  wrapper.style.overflow = "hidden";
  wrapper.style.backgroundColor = "transparent";
  wrapper.style.backgroundRepeat = "no-repeat";
  wrapper.style.backgroundPosition = "center";
  wrapper.style.backgroundSize = "100% 100%";
  wrapper.style.removeProperty("--va-biblia-resaltado");
  wrapper.style.removeProperty("--va-biblia-resaltado-spread");

  if (raw <= 0) {
    wrapper.style.backgroundImage = "none";
    return;
  }

  const url = bibliaWrapperVisualDataUrl(raw, color || "#000000");
  wrapper.style.backgroundImage = url ? `url("${url}")` : "none";
}


// ================= ⭐ ACTUALIZAR VISTA PREVIA (FIX) 🌅 =======================
function actualizarPreview() {
  const previewImagen = document.getElementById("previewImagen");
  const previewTexto = document.getElementById("previewTexto");
  const previewTextoBack = document.getElementById("previewTextoBack");
  const wrapper = document.getElementById("previewTextoWrapper");

  if (!previewImagen || !previewTexto || !previewTextoBack || !wrapper) return;
  bibliaSincronizarEfectoTexto();
  if (!modoImagenLibre && origenModalImagen === "biblia") restaurarControlesTexto(previewImagen);
  else desactivarEditorTexto(previewImagen);

  bibliaAsegurarBotonCuentagotasWrapper();

  // ================= Texto para preview (Biblia o libre) =================
  asegurarCajaTextoLibrePanel();

  const textoFinal = obtenerTextoParaPreview();
  if (editorTextoBibliaClave !== textoFinal) {
    editorTextoBiblia = {};
    editorTextoBibliaClave = textoFinal;
  }
  const esCrearBiblia = !modoImagenLibre && origenModalImagen === "biblia";

  /*
    BIBLIA:
    un solo flujo de texto, igual que el layout original.
    Texto bíblico + <br><br> + cita.
    De esta forma:
    - el cuerpo y la cita comparten EL MISMO centro;
    - existe exactamente un renglón vacío;
    - no agregamos divs/flex intermedios que cambien la altura o el wrapping.
  */
  let cuerpoPlano = "";
  let refPlano = "";

  if (esCrearBiblia) {
    const textoPlano = String(textoFinal || "")
      .replace(/\r/g, "")
      .trim();

    const partes = textoPlano.split("\n");
    const idxRef = partes.findIndex(x =>
      String(x || "").trim().startsWith("▪")
    );

    cuerpoPlano = (idxRef >= 0 ? partes.slice(0, idxRef) : partes)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    refPlano = (idxRef >= 0 ? partes.slice(idxRef).join(" ") : "")
      .replace(/^\s*▪\s*/, "")
      .replace(/\s+/g, " ")
      .trim();

    const cuerpoSeguro = textoLibreHtmlSeguro(cuerpoPlano);
    const refSeguro = textoLibreHtmlSeguro(refPlano);

    const construirBiblia = (esBack = false) =>
      `<div class="preview-text-inner preview-biblia-flow"${esBack ? ' aria-hidden="true"' : ""}>` +
        `<span class="preview-biblia-linea">${cuerpoSeguro}</span>` +
        (refSeguro
          ? `<br class="preview-biblia-salto"><br class="preview-biblia-salto">` +
            `<span class="preview-text-ref preview-biblia-cita">${refSeguro}</span>`
          : "") +
      `</div>`;

    previewTexto.innerHTML = construirBiblia(false);
    previewTextoBack.innerHTML = construirBiblia(true);
  } else {
    const textoSeguro = textoLibreHtmlSeguro(textoFinal);
    previewTexto.innerHTML = `<div class="preview-text-inner">${textoSeguro}</div>`;
    previewTextoBack.innerHTML = `<div class="preview-text-inner">${textoSeguro}</div>`;
  }

  previewTexto.style.display = "grid";
  previewTextoBack.style.display = "grid";
  previewTexto.style.placeItems = "center";
  previewTextoBack.style.placeItems = "center";
  previewTexto.style.textAlign = "center";
  previewTextoBack.style.textAlign = "center";

  /*
    Mantener el aprovechamiento del wrapper que pediste:
    sólo 3 px entre el área de texto y el borde.
  */
  wrapper.style.padding = "0px";
  wrapper.style.boxSizing = "border-box";
  wrapper.style.borderRadius = esCrearBiblia ? "0" : "34px";
  wrapper.style.overflow = esCrearBiblia ? "visible" : "hidden";

  /*
    Crear Imagen Biblia:
    solamente 10 px reales desde el borde de la imagen
    hasta el área donde puede crecer el texto.
    Los otros modos conservan su geometría anterior.
  */
  wrapper.style.inset = esCrearBiblia ? "10px" : "";

  [previewTexto, previewTextoBack].forEach(el => {
    el.style.inset = esCrearBiblia ? "0" : "3px";
    el.style.width = "auto";
    el.style.height = "auto";
    el.style.padding = "0";
    el.style.margin = "0";
    el.style.boxSizing = "border-box";
  });

  // ================= Fondo =================
  bibliaAplicarFondoAlPreview(previewImagen);

  // ================= Fuente =================
  const fuente = fuenteActual || "Roboto, sans-serif";
  previewTexto.style.fontFamily = fuente;
  previewTextoBack.style.fontFamily = fuente;

  // ================= Estilos Texto =================
  const transform = textStyle?.upper ? "uppercase" : "none";
  const pesoTexto = textStyle?.bold ? "800" : "500";
  const estiloTexto = textStyle?.italic ? "italic" : "normal";
  const decoracionTexto = textStyle?.underline ? "underline" : "none";

  previewTexto.style.textTransform = transform;
  previewTextoBack.style.textTransform = transform;

  previewTexto.style.fontWeight = pesoTexto;
  previewTextoBack.style.fontWeight = pesoTexto;

  previewTexto.style.fontStyle = estiloTexto;
  previewTextoBack.style.fontStyle = estiloTexto;

  previewTexto.style.textDecoration = decoracionTexto;
  previewTextoBack.style.textDecoration = decoracionTexto;

  // ================= Tamaño sugerido =================
  const sizeSlider = document.getElementById("personalizarTamaño");

  /*
    NO cambiamos sugerirFontSizeQueEntre().
    Para la sugerencia restauramos TEMPORALMENTE la geometría del archivo
    original: inset 0 + padding 20px.
    Terminada la medición volvemos al diseño actual de 3px.
  */
  if (!userSetFontSize && sizeSlider) {
    const estadoFront = {
      inset: previewTexto.style.inset,
      padding: previewTexto.style.padding
    };
    const estadoBack = {
      inset: previewTextoBack.style.inset,
      padding: previewTextoBack.style.padding
    };

    [previewTexto, previewTextoBack].forEach(el => {
      el.style.inset = "0";
      /*
        En Biblia el wrapper ya aporta los 10 px reales.
        No agregamos otros 20 px durante la medición automática.
      */
      el.style.padding = esCrearBiblia ? "0" : "20px";
    });

    sizeSlider.value = "64";
    previewTexto.style.fontSize = "64px";
    previewTextoBack.style.fontSize = "64px";

    const sugerido = sugerirFontSizeQueEntre(
      wrapper,
      previewTexto,
      previewTextoBack,
      64,
      10,
      0.5
    );

    sizeSlider.value = String(sugerido);

    previewTexto.style.inset =
      estadoFront.inset || (esCrearBiblia ? "0" : "3px");
    previewTexto.style.padding =
      estadoFront.padding || "0px";

    previewTextoBack.style.inset =
      estadoBack.inset || (esCrearBiblia ? "0" : "3px");
    previewTextoBack.style.padding =
      estadoBack.padding || "0px";
  }

  const finalSize = sizeSlider ? Number(sizeSlider.value || 32) : 32;
  previewTexto.style.fontSize = finalSize + "px";
  previewTextoBack.style.fontSize = finalSize + "px";

  const innerFront = previewTexto.querySelector(".preview-text-inner");
  const innerBack  = previewTextoBack.querySelector(".preview-text-inner");
  const refFront = previewTexto.querySelector(".preview-text-ref");
  const refBack  = previewTextoBack.querySelector(".preview-text-ref");

  /*
    Un único bloque de ancho completo:
    cuerpo y cita salen del mismo text-align:center.
  */
  [innerFront, innerBack].forEach(inner => {
    if (!inner) return;
    inner.style.display = "block";
    inner.style.width = "100%";
    inner.style.maxWidth = "100%";
    inner.style.margin = "0";
    inner.style.padding = "0";
    inner.style.boxSizing = "border-box";
    inner.style.lineHeight = "1.25";
    inner.style.textAlign = "center";

    if (esCrearBiblia) {
      inner.style.whiteSpace = "normal";
      inner.style.wordBreak = "normal";
      inner.style.overflowWrap = "normal";
    }
  });

  [refFront, refBack].forEach(refEl => {
    if (!refEl) return;
    refEl.style.display = "inline-block";
    refEl.style.width = "auto";
    refEl.style.maxWidth = "100%";
    refEl.style.margin = "0";
    refEl.style.padding = "0";
    refEl.style.boxSizing = "border-box";
    refEl.style.lineHeight = "1.25";
    refEl.style.fontSize = "1em";
    refEl.style.textAlign = "center";
    refEl.style.whiteSpace = "nowrap";
    refEl.style.transform = "none";
  });

  // ================= Color / Outline =================
  const colorEl = document.getElementById("personalizarColor");
  const opEl = document.getElementById("personalizarOpacidad");
  const outlineEl = asegurarColorContornoBiblia();

  const color = colorEl ? colorEl.value : "#000000";
  const opacidad = opEl ? opEl.value : "0.3";

  let outlineColor = colorOutlineDesdeBase(color);

  if (outlineEl) {
    const manual = outlineEl.dataset.manual === "1";
    const valorManual = bibliaHexSeguro(outlineEl.value);

    if (manual && valorManual) {
      outlineColor = valorManual;
    } else {
      outlineEl.value = outlineColor;
      outlineEl.dataset.manual = "0";
    }
  }

  bibliaSetHostColorVisual("personalizarColorHost", color);
  bibliaSetHostColorVisual("personalizarOutlineHost", outlineColor);

  /*
    Contorno original: una sola capa.
    No lo aplicamos otra vez a cada span.
  */
  const outlineScale = 1.35;
  const strokePx = (0.75 * outlineScale).toFixed(2);

  previewTexto.style.zIndex = "2";
  previewTextoBack.style.zIndex = "1";

  previewTexto.style.textShadow = "none";
  previewTexto.style.WebkitTextStroke = "0px";
  previewTexto.style.webkitTextFillColor = color;
  previewTexto.style.paintOrder = "stroke fill";

  previewTextoBack.style.transform = "none";
  previewTextoBack.style.filter = "none";
  previewTextoBack.style.textShadow = "none";
  previewTextoBack.style.paintOrder = "stroke fill";

  previewTexto.style.color = color;
  previewTexto.style.caretColor = color;

  previewTextoBack.style.color = outlineColor;
  previewTextoBack.style.WebkitTextStroke = `${strokePx}px ${outlineColor}`;
  previewTextoBack.style.webkitTextFillColor = "transparent";
  previewTextoBack.style.textShadow = bibliaSombrasTexto(
    color,
    outlineScale,
    outlineColor
  );
  previewTextoBack.style.filter = "none";

  // ================= Resaltado =================
  const op = parseFloat(opacidad);
  const opColorEl = document.getElementById("colorOpacidadBiblia");
  const opColor = opColorEl ? opColorEl.value : "#000000";

  aplicarWrapperBibliaImagen(wrapper, op, opColor, {
    innerFront,
    innerBack,
    refFront,
    refBack
  });

  if (esCrearBiblia) {
    // El cuadro completo, incluida la cita, comparte edición y geometría.
    previewTexto.removeAttribute("contenteditable");
    recuperarCajaTexto(editorTextoBiblia);
    montarEditorTexto({
      stage: previewImagen, target: innerFront, backTarget: innerBack,
      state: editorTextoBiblia, fontPx: finalSize, baseColor:color, baseFontSize: Number(sizeSlider?.value || finalSize),
      baseOutline: outlineColor,
      outlineShadow: elegido => bibliaSombrasTexto(color, outlineScale, elegido),
      formatControls: '#textStyles,#btnFuentes,#listaFuentes,#boxControlesTexto,.pickr-host',
      controlsRoot: document.getElementById('modalPersonalizar'),
      onSelectionChange: vaSyncSeleccionImagen,
      bounds: {left:.025,right:.975,top:.025,bottom:.975},
      onChange: () => { userSetFontSize = true; invalidarRenderFinal(); }
    });
  } else {
    activarEdicionDirectaTextoLibre();
  }
  invalidarRenderFinal();
} // ✅ CIERRA actualizarPreview()


// ================= ✅ RESALTADO BIBLIA: PNG IGUAL AL PREVIEW =================
function bibliaPrepararResaltadoExplicitoParaCaptura() {
  const esCrearBiblia =
    !modoImagenLibre &&
    origenModalImagen === "biblia";

  if (!esCrearBiblia) {
    return () => {};
  }

  const wrapper =
    document.getElementById(
      "previewTextoWrapper"
    );

  const back =
    document.getElementById(
      "previewTextoBack"
    );

  if (!wrapper || !back) {
    return () => {};
  }

  const csWrapper =
    getComputedStyle(wrapper);

  const colorResaltado =
    String(
      csWrapper.getPropertyValue(
        "--va-biblia-resaltado"
      ) || ""
    ).trim();

  if (
    !colorResaltado ||
    colorResaltado === "transparent" ||
    colorResaltado === "rgba(0, 0, 0, 0)"
  ) {
    return () => {};
  }

  const spread =
    Math.max(
      0,
      parseFloat(
        csWrapper.getPropertyValue(
          "--va-biblia-resaltado-spread"
        )
      ) || 4
    );

  const overlay =
    document.createElement("div");

  overlay.className =
    "va-biblia-resaltado-captura";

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

  const wrapperRect =
    wrapper.getBoundingClientRect();

  const spans =
    Array.from(
      back.querySelectorAll(
        ".preview-biblia-linea, .preview-biblia-cita"
      )
    );

  const restaurar = [];

  spans.forEach(span => {
    const estilo = span.style;

    restaurar.push({
      span,
      background:
        estilo.background,
      backgroundColor:
        estilo.backgroundColor,
      boxShadow:
        estilo.boxShadow
    });

    let rects = [];

    try {
      const range =
        document.createRange();

      range.selectNodeContents(span);

      rects =
        Array.from(
          range.getClientRects()
        );

      range.detach?.();
    } catch (e) {}

    if (!rects.length) {
      const r =
        span.getBoundingClientRect();

      if (r.width > 0 && r.height > 0) {
        rects = [r];
      }
    }

    rects.forEach(r => {
      if (
        r.width <= 0 ||
        r.height <= 0
      ) {
        return;
      }

      const pill =
        document.createElement("div");

      Object.assign(
        pill.style,
        {
          position: "absolute",
          left:
            `${r.left - wrapperRect.left - spread}px`,
          top:
            `${r.top - wrapperRect.top}px`,
          width:
            `${r.width + (spread * 2)}px`,
          height:
            `${r.height}px`,
          borderRadius:
            "999px",
          background:
            colorResaltado,
          boxShadow:
            "none"
        }
      );

      overlay.appendChild(pill);
    });

    // Apagamos SOLO el fondo original durante la captura.
    // Texto y contorno permanecen intactos.
    span.style.background =
      "transparent";
    span.style.backgroundColor =
      "transparent";
    span.style.boxShadow =
      "none";
  });

  wrapper.prepend(overlay);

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

// ================= ⭐ CANVAS GENERA IMAGEN FINAL (FIX REAL) ============================
const fondoDelCanvasBiblia = new WeakMap();

function bibliaConfirmarFondoDelPNG(canvas) {
  const url = fondoDelCanvasBiblia.get(canvas);
  fondoDelCanvasBiblia.delete(canvas);
  if (registrarUsoFondoGenerado(url, "biblia", fondosCategorias) && bibliaModalImagenVisible()) {
    cargarFondos();
  }
}

function bibliaFormatoExportacion(){
  if(formatoImagenActual!=='story')return 'cuadrado';
  const rect=document.getElementById('previewImagen')?.getBoundingClientRect();
  return {aspectRatio:rect?.width>0&&rect?.height>0?rect.width/rect.height:9/16};
}

async function generarImagenFinal(opts = {}) {
  const { subir = true, ancho = 1080, canvasDestino = null } = opts;
  const preview = document.getElementById("previewImagen");
  const canvasFinal = canvasDestino || document.getElementById("canvasFinal");
  const modal = document.getElementById("modalPersonalizar");
  if (!preview || !canvasFinal || (modal && getComputedStyle(modal).display === "none")) return false;

  let instantanea = null, canvasTemp = null;
  try {
    // No reconstruir la preview ni esperar fuentes ajenas a esta imagen.
    await Promise.all([esperarFuentesPreview(preview), bibliaEsperarRecursosDiseno()]);
    const rect = preview.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;
    instantanea = crearInstantaneaPreview(preview);
    if (!instantanea) return false;
    const esBiblia = !modoImagenLibre && origenModalImagen === "biblia";
    const fondoCapturado = esBiblia && fondoDisenoBiblia.baseTipo === "imagen" && fondoFinalBlobUrl
      ? fondoFinal : null;
    const medida=dimensionesExportacion(bibliaFormatoExportacion(),ancho);
    if (esBiblia && fondoDisenoBiblia.baseTipo === "gradiente" &&
        efectosPaleta.some(([id])=>id===fondoDisenoBiblia.gradienteForma)) {
      const fondo=fondoPaletaCSS(coloresFondoBiblia(),fondoDisenoBiblia.gradienteForma,medida.width,medida.height,true);
      instantanea.stage.style.setProperty("background-image",fondo,"important");
    }
    const textura=instantanea.stage.querySelector('#bibliaFondoTexturaLayer') || instantanea.get(document.getElementById('bibliaFondoTexturaLayer'));
    if(textura){
      await actualizarCapaTexturas(textura,{
        ...bibliaOpcionesTexturas(),
        width:medida.width,height:medida.height,
        maxResourceSize:medida.width>1080?4096:2048,cacheRecursos:medida.width===1080
      });
    }
    const front = instantanea.get(document.getElementById("previewTexto"));
    const back = instantanea.get(document.getElementById("previewTextoBack"));
    if (esBiblia) {
      front.style.setProperty("visibility", "hidden", "important");
      back.style.setProperty("visibility", "hidden", "important");
    }
    const scale=medida.width/instantanea.width;
    canvasTemp=document.createElement('canvas');canvasTemp.width=medida.width;canvasTemp.height=medida.height;
    canvasTemp = await html2canvas(instantanea.stage, {
      canvas:canvasTemp,scale, useCORS: true, allowTaint: false, logging: false, imageTimeout: 2200,
      width:instantanea.width,height:medida.height/scale,
      backgroundColor: (modoFondoBiblia === "diseno" || fondoFinalBlobUrl || fondoFinal) ? null : "#ffffff"
    });
    canvasFinal.width = canvasTemp.width;
    canvasFinal.height = canvasTemp.height;
    const ctx = canvasFinal.getContext("2d");
    ctx.drawImage(canvasTemp, 0, 0);
    if (esBiblia) {
      const editor = preview.__vaEditor?.opts;
      ctx.save();
      ctx.scale(scale, scale);
      try {
        dibujarCajaTexto(ctx, {stage:instantanea.stage, target:front, backTarget:back,
          aplicar:false, escalaSalida:scale, resaltadoDOM:!bibliaLuzActiva(), highlightRoot:back,
          sombrasSeparadas:bibliaLuzActiva(),
          outline:editor?.baseOutline || getComputedStyle(back).color,
          outlineShadow:editor?.outlineShadow});
      } finally { ctx.restore(); }
    }
    fondoDelCanvasBiblia.set(canvasFinal, fondoCapturado);
  } catch (err) {
    console.error("No pude generar la imagen:", err);
    alert("No se pudo generar PNG.\n\nDetalle: " + (err?.message || err));
    return false;
  } finally {
    instantanea?.remove();
    if (canvasTemp) { canvasTemp.width = 0; canvasTemp.height = 0; }
  }
  if (subir) return await subirImagenBibliaUnaVezYGuardarDestinos();
  return true;
}

async function obtenerPNGFinalBiblia() {
  const canvas = document.getElementById("canvasFinal");
  const cache = window.__canvasFinalCache;
  for (let intento = 0; intento < 2; intento++) {
    if (!await asegurarCanvasFinal({subir:false})) return null;
    const key = cache.key, revision = cache.revision;
    if (cache.blob && cache.blobKey === key) return cache.blob;
    if (!cache.blobPromise || cache.blobKey !== key) {
      cache.blob = null;
      cache.blobKey = key;
      cache.blobPromise = new Promise(resolve => canvas.toBlob(resolve, "image/png")).then(blob => {
        if (revision !== cache.revision || key !== cache.key || key !== getRenderKey()) return null;
        if (blob) bibliaConfirmarFondoDelPNG(canvas);
        cache.blob = blob;
        return blob;
      });
    }
    const promise = cache.blobPromise;
    try {
      const blob = await promise;
      if (blob && revision === cache.revision && key === cache.key && key === getRenderKey()) return blob;
    } finally { if (cache.blobPromise === promise) cache.blobPromise = null; }
  }
  return null;
}

// ================= ✅ CLICK SEGURO PARA DESCARGA =================
function clickLink(link) {
  document.body.appendChild(link);
  link.click();
  link.remove();
}

(function(){
  const chk = document.getElementById("checkIglesia");
  const icon = document.getElementById("iconCompartidos");
  const wrap = document.getElementById("btnCompartidosWrap");

  if (!chk || !icon || !wrap) return;

  function update(){
    if (chk.checked){
      icon.className = "fa-solid fa-check";
      wrap.classList.add("guardado");
    } else {
      icon.className = "fa-solid fa-share-nodes";
      wrap.classList.remove("guardado");
    }
  }

  chk.addEventListener("change", update);
  update();
})();

// ================= 🔥 SUBIR IMAGEN BIBLIA UNA SOLA VEZ =================
async function subirImagenBibliaBaseUnaVez() {
  if (!uid) return null;

  const canvas = document.getElementById("canvasFinal");
  if (!canvas || canvas.width < 10 || canvas.height < 10) return null;

  const blob = await obtenerPNGFinalBiblia();
  if (!blob) return null;

  const ts = Date.now();
  const fileName = `versiculo_${ts}.png`;

  try {
    const subida = await subirArchivoR2(blob, "biblia", fileName);

    return {
      ts,
      url: subida.url,
      storagePath: "", // ya no usamos storage
      dbPath: ""
    };

  } catch (e) {
    console.error("❌ Error subiendo a R2:", e);
    alert("No se pudo subir la imagen. Probá de nuevo.");
    return null;
  }
}

// ================= 📌 GUARDAR REFERENCIA EN MI PANEL =================
async function guardarReferenciaImagenEnPanel(asset) {
  if (!uid || !asset) return "";

  const editando = window.__VA_IMG_EDITANDO || null;
  const idEditando = String(editando?.id || "").trim();
  const itemAnterior = idEditando
    ? (editando?.item || panelImagenesGuardadas?.[idEditando] || {})
    : {};

  const panelId = idEditando || String(asset.ts || Date.now());
  const dbPath = `panelImagenesPersonal/${uid}/${panelId}`;

  const itemsSel = modoImagenLibre ? [] : getItemsImagenEnOrden();

  const versiculosSel = itemsSel.map(it => ({
    libro: it.Libro,
    capitulo: it.Capitulo,
    versiculo: it.Versiculo
  }));

  const refCompleta = (!modoImagenLibre && itemsSel.length)
    ? referenciaImagenEnOrden(itemsSel)
    : "";

  const metaImagen = asset.meta || window.__VA_IMG_META_ACTUAL || {};
  const metaColor = vaImgMetaHex(metaImagen.color || "#fff3b0") || "#fff3b0";

  const ahora = Number(asset.ts || Date.now());
  const fechaOriginal = Number(
    itemAnterior.fechaOriginal ||
    itemAnterior.creadoEn ||
    itemAnterior.fecha ||
    ahora
  );

  const audioFinal =
    asset.audioGithubUrl ||
    asset.audioUrl ||
    asset.audio ||
    itemAnterior.audioGithubUrl ||
    itemAnterior.audioUrl ||
    itemAnterior.audio ||
    "";

  const nuevoItem = {
    ...itemAnterior,

    url: vaImgNormalizarUrlGuardada(asset.url),
    imagenUrl: vaImgNormalizarUrlGuardada(asset.url),

    // ✅ En edición NO cambia la clave, pero sí cambia la fecha.
    // Así vuelve arriba en Mi Panel.
    fecha: ahora,
    ts: ahora,
    uid,

    fechaOriginal,
    creadoEn: fechaOriginal,
    editadoEn: idEditando ? ahora : (itemAnterior.editadoEn || 0),

    tipo: "imagen",

    titulo: String(metaImagen.titulo || "").trim(),
    descripcion: String(metaImagen.descripcion || "").trim(),
    color: metaColor,
    colorFondo: metaColor,

    libro: modoImagenLibre ? "" : (itemsSel[0]?.Libro || itemAnterior.libro || libroSel?.value || ""),
    capitulo: modoImagenLibre ? 0 : Number(itemsSel[0]?.Capitulo || itemAnterior.capitulo || capSel?.value || 0),
    versiculos: versiculosSel,
    ref: refCompleta,

    origen: idEditando ? (itemAnterior.origen || origenModalImagen) : origenModalImagen,
    tipoTexto: modoImagenLibre ? "libre" : "biblia",
    textoLibre: modoImagenLibre ? (textoLibreImagen || "") : "",

    // ✅ Guarda fondo, textura, adorno, tamaño, fuente y colores.
    disenoImagen: vaImgCapturarEstadoDisenoActual(),

    audioOk: !!audioFinal,
    audioGithubUrl: audioFinal,
    audioUrl: audioFinal,
    audioTexto: asset.audioTexto || itemAnterior.audioTexto || "",

    storagePath: asset.storagePath || itemAnterior.storagePath || "",

    sourceCompPath: itemAnterior.sourceCompPath || "",
    sourceCompId: itemAnterior.sourceCompId || "",
    sourceCompKey: itemAnterior.sourceCompKey || "",
    sourceOracionesKey: itemAnterior.sourceOracionesKey || ""
  };

  const disenoId=editando?.disenoId || disenosDeImagen(itemAnterior)[0]?.id || (crypto.randomUUID?.() || String(ahora));
  const diseno={id:disenoId,url:nuevoItem.url,imagenUrl:nuevoItem.url,disenoImagen:nuevoItem.disenoImagen,fecha:ahora};
  const resultado=await runTransaction(ref(db, dbPath),actual=>({
    ...(actual||{}),...nuevoItem,
    ...agregarDisenoImagen({...itemAnterior,...(actual||{})},diseno)
  }));
  if(!resultado.committed)throw new Error('No pude guardar el diseño. Volvé a intentarlo.');
  const guardado=resultado.snapshot.val();

  panelImagenesGuardadas = {
    ...(panelImagenesGuardadas || {}),
    [panelId]: guardado
  };
  if(editando){editando.item=guardado;editando.disenoId=disenoId;editando.nuevoDiseno=false;}
  window.vaActualizarGaleriaCreada?.();

  window.__VA_ULTIMA_IMG_PANEL_ID = panelId;
  asset.panelItemId = panelId;

  return panelId;
}

// ================= 🌍 GUARDAR REFERENCIA EN COMPARTIDOS =================
async function guardarReferenciaImagenEnCompartidos(asset) {
  if (!uid || !asset) return "";

  const panelId = String(asset.panelItemId || window.__VA_IMG_EDITANDO?.id || asset.ts || Date.now());
  const itemPanel = panelImagenesGuardadas?.[panelId] || window.__VA_IMG_EDITANDO?.item || {};

  const existente = panelBuscarPublicacionImagenPanel(panelId, itemPanel);
  const compId = String(existente?.compId || asset.ts || Date.now());
  const dbPath = existente?.path || `compartidos/imagenes/${compId}`;

  const anterior = existente?.item || {};
  const ahora = Number(asset.ts || Date.now());

  const itemsSel = modoImagenLibre ? [] : getItemsImagenEnOrden();

  const versiculosSel = itemsSel.map(it => ({
    libro: it.Libro,
    capitulo: it.Capitulo,
    versiculo: it.Versiculo
  }));

  const refCompleta = (!modoImagenLibre && itemsSel.length)
    ? referenciaImagenEnOrden(itemsSel)
    : "";

  const metaImagen = asset.meta || window.__VA_IMG_META_ACTUAL || {};
  const metaColor = vaImgMetaHex(metaImagen.color || itemPanel.color || itemPanel.colorFondo || "#fff3b0") || "#fff3b0";

  const urlFinal = vaImgNormalizarUrlGuardada(itemPanel.url || asset.url);

  const fechaOriginal = Number(
    anterior.fechaOriginal ||
    anterior.creadoEn ||
    anterior.fecha ||
    itemPanel.fechaOriginal ||
    itemPanel.creadoEn ||
    itemPanel.fecha ||
    ahora
  );

  const audioFinal =
    asset.audioGithubUrl ||
    asset.audioUrl ||
    asset.audio ||
    itemPanel.audioGithubUrl ||
    itemPanel.audioUrl ||
    itemPanel.audio ||
    anterior.audioGithubUrl ||
    anterior.audioUrl ||
    anterior.audio ||
    "";

  const nuevoCompartido = {
    ...anterior,
    ...itemPanel,

    url: urlFinal,
    imagenUrl: urlFinal,

    uid,
    publicadoPor: uid,
    tipo: "imagen",

    titulo: String(metaImagen.titulo || "").trim(),
    descripcion: String(metaImagen.descripcion || "").trim(),
    color: metaColor,
    colorFondo: metaColor,

    fechaOriginal,
    creadoEn: fechaOriginal,

    // ✅ si edito y publico, la publicación también sube arriba
    fecha: ahora,
    publicadoEn: ahora,
    ts: ahora,
    editadoEn: window.__VA_IMG_EDITANDO ? ahora : (anterior.editadoEn || 0),
    actualizadoPor: uid,

    panelItemId: panelId,
    sourcePanelItemId: panelId,

    libro: modoImagenLibre ? "" : (itemsSel[0]?.Libro || itemPanel.libro || ""),
    capitulo: modoImagenLibre ? 0 : Number(itemsSel[0]?.Capitulo || itemPanel.capitulo || 0),
    versiculos: versiculosSel,
    ref: refCompleta,

    origen: itemPanel.origen || origenModalImagen,
    tipoTexto: modoImagenLibre ? "libre" : "biblia",
    textoLibre: modoImagenLibre ? (textoLibreImagen || "") : "",

    // ✅ Si se publica, también conserva los datos de edición.
    disenoImagen: itemPanel.disenoImagen || vaImgCapturarEstadoDisenoActual(),

    audioOk: !!audioFinal,
    audioGithubUrl: audioFinal,
    audioUrl: audioFinal,
    audioTexto: asset.audioTexto || itemPanel.audioTexto || anterior.audioTexto || "",

    sourceCompPath: anterior.sourceCompPath || itemPanel.sourceCompPath || "",
    sourceCompId: anterior.sourceCompId || itemPanel.sourceCompId || "",
    sourceCompKey: anterior.sourceCompKey || itemPanel.sourceCompKey || "",
    sourceOracionesKey:
      anterior.sourceOracionesKey ||
      itemPanel.sourceOracionesKey ||
      itemPanel.sourceCompKey ||
      ""
  };

  const resultado=await runTransaction(ref(db, dbPath),actual=>({...actual,...nuevoCompartido,...combinarDisenosImagen(actual||{},nuevoCompartido)}));
  if(!resultado.committed)throw new Error('No pude actualizar la publicación. Volvé a intentarlo.');

  panelImagenesPublicadas[panelId] = {
    compId,
    path: dbPath,
    item: resultado.snapshot.val()
  };

  return compId;
}

// ================= ✅ SUBIR UNA VEZ Y REPARTIR REFERENCIAS =================
async function subirImagenBibliaUnaVezYGuardarDestinos() {
  const asset = await subirImagenBibliaBaseUnaVez();
  if (!asset) return false;

  asset.meta = {
    ...(window.__VA_IMG_META_ACTUAL || imagenMetaActual || {})
  };

  const audioUrlFinal = String(window.__lastAudioUrl || "").trim();

  if (audioUrlFinal) {
    asset.audioOk = true;
    asset.audioGithubUrl = audioUrlFinal;
    asset.audioUrl = audioUrlFinal;
    asset.audioTexto = window.__lastAudioTexto || "";
  }

  const panelId = await guardarReferenciaImagenEnPanel(asset);

  const chk = document.getElementById("checkIglesia");

  if (chk && chk.checked) {
    try {
      await guardarReferenciaImagenEnCompartidos(asset);
    } catch (e) {
      console.warn("No pude publicar en Compartidos:", e);
      alert("✅ Se guardó en Mi Panel, pero no se pudo publicar en Compartidos.");
    }
  }

  window.__lastAudioUrl = "";
  window.__lastAudioTs = 0;
  window.__lastAudioTexto = "";

  console.log("✅ Imagen guardada sin duplicar. Panel ID:", panelId);
  return true;
}

// ================= ⭐ SUBIR IMAGEN (personal / iglesia) ☁️ =================
async function subirImagen(destino = "personal") {
  // ⚠️ Compatibilidad:
  // esta función ya no sube distinto por destino.
  // ahora sube UNA sola vez y guarda referencias.
  return await subirImagenBibliaUnaVezYGuardarDestinos();
}

// ======================== ⭐ OPCION DESCARGAR (FIX) ====================================
async function descargarImagenFinal() {
  return withRenderLock(async () => {
    const canvas = document.getElementById("canvasFinal");
    if (!canvas) return;
    const ancho=await elegirResolucionImagen(bibliaFormatoExportacion());
    if(!ancho)return;
    return conProgresoExportacion(async()=>{

    let nombreArchivo = "versiculo.png";

    // ===== TEXTO LIBRE (Mi Panel) =====
    if (modoImagenLibre || origenModalImagen === "panel") {
      const ahora = new Date();
      const yyyy = ahora.getFullYear();
      const mm = String(ahora.getMonth() + 1).padStart(2, "0");
      const dd = String(ahora.getDate()).padStart(2, "0");
      const hh = String(ahora.getHours()).padStart(2, "0");
      const min = String(ahora.getMinutes()).padStart(2, "0");

      nombreArchivo = `img_${yyyy}-${mm}-${dd}_${hh}-${min}.png`;
    }

    // ===== VERSÍCULOS BIBLIA =====
    else {
      const ref = obtenerVersiculoSeleccionado();

      if (ref) {
        const lineaRef = ref.split("\n").pop().replace("▪", "").trim();

        const limpio = lineaRef
          .toLowerCase()
          .replace(/\s+/g, "_")
          .replace(/:/g, "_")
          .replace(/,/g, "")
          .replace(/[^\w\-]/g, "");

        nombreArchivo = `${limpio}.png`;
      }
    }

    let temporal=null;
    try {
      let blob;
      if(ancho===2160){
        await esperarFondoEnCarga(document.getElementById("previewImagen"));
        const key=getRenderKey();temporal=document.createElement('canvas');
        if(!await generarImagenFinal({subir:false,ancho,canvasDestino:temporal}))return;
        blob=await new Promise(resolve=>temporal.toBlob(resolve,'image/png'));
        if(key!==getRenderKey())throw new Error('El diseño cambió. Volvé a descargar la imagen.');
        if (blob) bibliaConfirmarFondoDelPNG(temporal);
        nombreArchivo=nombreArchivo.replace(/\.png$/i,'_alta.png');
      }else{
        blob=await obtenerPNGFinalBiblia();
      }
      if(!blob)throw new Error('No pude preparar la imagen. Volvé a intentarlo.');
      const file = new File([blob], nombreArchivo, {
        type: "image/png"
      });

      await descargarArchivoBibliaPreparado(file);
    } catch (e) {
      console.warn('No pude descargar la imagen:',e);
      alert(e?.message || 'No pude descargar la imagen. Volvé a intentarlo.');
    } finally {if(temporal)temporal.width=temporal.height=0;}
    });
  });
}

// ========================⭐ OPCION COMPARTIR ====================================
async function compartirImagenFinal() {
  return withRenderLock(async () => {
    const canvas = document.getElementById("canvasFinal");
    if (!canvas) return;

    const ok = await asegurarCanvasFinal({ subir: false }); // ✅ NO SUBE
    if (!ok) return;

    const blob = await obtenerPNGFinalBiblia();

    if (!blob) return;

    const file = new File([blob], "versiculo.png", {
      type: "image/png"
    });

    try {
      // ✅ APK Android: compartir nativo real
      if (await window.vaAndroidCompartirFile?.(file, "Versículo")) {
        return;
      }

      // ✅ PWA / navegador
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Versículo"
        });
        return;
      }

      // ✅ fallback
      await descargarArchivoBibliaPreparado(file);
      alert("Tu dispositivo/navegador no permite compartir directo. La imagen se descargó para compartirla manualmente.");

    } catch (e) {
      if (window.vaShareCancelado?.(e)) {
        return;
      }

      console.warn("Share falló:", e);

      await descargarArchivoBibliaPreparado(file);
    }
  });
}

async function descargarArchivoBibliaPreparado(file) {
  if (await window.vaAndroidDescargarFile?.(file, file.name)) return;
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url; link.download = file.name; clickLink(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ================= ⭐ RESET DEL MODAL  =======================
function resetModalPersonalizar() {
  efectoTextoBiblia = "wrapper";
  editorTextoBiblia = {};
  editorTextoBibliaClave = "";
  cancelarFondoEnCarga(document.getElementById("previewImagen"));
  userSetFontSize = false;
  fondoFinal = null;
  modoImagenLibre = false;
  textoLibreImagen = "";
  origenModalImagen = "biblia";
  
  if (fondoFinalBlobUrl) {
    URL.revokeObjectURL(fondoFinalBlobUrl);
    fondoFinalBlobUrl = null;
  }

  textStyle = { upper:false, bold:false, italic:false, underline:false };

  document.getElementById("personalizarOpacidad").value = 0.35;
  fuenteActual = "Roboto, sans-serif";

  const colorInput = document.getElementById("personalizarColor");
  if (colorInput) {
    colorInput.value = "#000000";
  }

  const preview = document.getElementById("previewImagen");
  if (preview) {
    preview.style.backgroundImage = "none";
    preview.style.backgroundColor = "#ffffff";
    preview.style.pointerEvents = "auto";
    preview.classList.remove("render-final");
  }

  const t1 = document.getElementById("previewTexto");
  const t2 = document.getElementById("previewTextoBack");
  if (t1) t1.style.display = "block";
  if (t2) t2.style.display = "block";

  const wrapper = document.getElementById("previewTextoWrapper");
if (wrapper) {
  wrapper.style.pointerEvents = "auto";
  wrapper.style.background = "";
  wrapper.style.backgroundImage = "none";
  wrapper.style.backgroundSize = "";
  wrapper.style.backgroundPosition = "";
  wrapper.style.backgroundRepeat = "";
  wrapper.style.boxShadow = "";
}

  const fondosBox = document.getElementById("personalizarFondos");
  if (fondosBox) fondosBox.style.display = "flex";

  const btnGen = document.getElementById("btnGenerarPersonalizada");
  if (btnGen) btnGen.style.display = "inline-block";

  const acciones = document.getElementById("accionesFinales");
  if (acciones) acciones.remove();

const boxTextoLibre = document.getElementById("boxTextoLibrePanel");
if (boxTextoLibre) boxTextoLibre.remove();

const previewTextoLibre = document.getElementById("previewTexto");
if (previewTextoLibre) {
  previewTextoLibre.removeAttribute("contenteditable");
  previewTextoLibre.removeAttribute("spellcheck");
  previewTextoLibre.removeAttribute("role");
  previewTextoLibre.style.cursor = "";
  previewTextoLibre.style.outline = "";
  previewTextoLibre.style.caretColor = "";
}

  // ✅ Cada apertura comienza en el modo actual de imágenes, sin perderlo durante el uso.
  bibliaResetFondoDiseno();

  forceDefaultCheckIglesia();
  actualizarPreview();
}

// ================= ⭐ SALIR DEL MODO IMAGEN  ======================= 
function salirModoImagen() {
modoImagen = false;
limpiarSeleccionImagenCompleta();
fondoFinal = null;
  if (fondoFinalBlobUrl) {
  URL.revokeObjectURL(fondoFinalBlobUrl);
  fondoFinalBlobUrl = null;
}

  document.body.classList.remove("modo-imagen");

  // 🖼️ ocultar banner
  const banner = document.getElementById("bannerModoImagen");
  if (banner) {
    banner.style.display = "none";
  }

  cerrarModalPersonalizar();

  const modal = document.getElementById("modalPersonalizar");
  if (modal) modal.classList.remove("solo-imagen", "modo-devocional");

  mostrarTexto();
  aplicarUIAccionesPorModo();
  refrescarBotonGuardarMarcador();

}

// ================= 🔒 LOCK GLOBAL (evita doble click / doble render) =================
window.__renderLock = window.__renderLock || {
  busy: false,
  promise: null,
  lastAt: 0
};

async function withRenderLock(fn) {
  // Si ya hay un render corriendo, devolvemos la MISMA promesa
  if (window.__renderLock.busy && window.__renderLock.promise) {
    return window.__renderLock.promise;
  }

  window.__renderLock.busy = true;
  window.__renderLock.lastAt = Date.now();

  const p = (async () => {
    try {
      return await fn();
    } finally {
      window.__renderLock.busy = false;
      window.__renderLock.promise = null;
    }
  })();

  window.__renderLock.promise = p;
  return p;
}

// ================= ⭐ CACHE de render del canvasFinal =================
window.__canvasFinalCache = {
  key: "",       // firma del estado renderizado
  busy: false,   // evita renders dobles
  lastOk: false,
  revision: 0,
  blob: null,
  blobKey: "",
  blobPromise: null,
  renderPromise: null
};

function getRenderKey() {
  const preview = document.getElementById("previewImagen");
  if (!preview) return "no-preview";

  const rect = preview.getBoundingClientRect();
  const fondoUsable = (fondoFinalBlobUrl || fondoFinal || "") + "";
  const firmaFondo = modoFondoBiblia === "diseno"
    ? JSON.stringify(fondoDisenoBiblia, (clave, valor) => clave === "texturaActiva" ? undefined : valor)
    : "";
  const texto = (document.getElementById("previewTexto")?.textContent || "").trim();
  const font = getComputedStyle(document.getElementById("previewTexto") || preview).fontFamily || "";
  const color = getComputedStyle(document.getElementById("previewTexto") || preview).color || "";
  const opBack = getComputedStyle(document.getElementById("previewTextoBack") || preview).opacity || "";

  // ✅ incluimos tamaño porque si cambia el layout, hay que rerender
  return [
    Math.round(rect.width),
    Math.round(rect.height),
    modoFondoBiblia,
    fondoUsable,
    firmaFondo,
    texto,
    font,
    color,
    opBack,
    JSON.stringify(editorTextoBiblia),
    efectoTextoBiblia,
    JSON.stringify(textStyle), fuenteActual,
    preview.__vaEditor?.opts?.fontPx || document.getElementById("personalizarTamaño")?.value,
    getComputedStyle(document.getElementById("previewTextoBack") || preview).textShadow,
    document.getElementById("previewTextoWrapper")?.style.cssText || ""
  ].join("|");
}

// Marca el cache como “sucio” cuando cambias algo (fondo, texto, etc.)
function invalidarRenderFinal() {
  window.__canvasFinalCache.key = "";
  window.__canvasFinalCache.lastOk = false;
  window.__canvasFinalCache.revision++;
  window.__canvasFinalCache.blob = null;
  window.__canvasFinalCache.blobKey = "";
  window.__canvasFinalCache.blobPromise = null;
}

// Render SOLO si hace falta (si cambió algo)
async function asegurarCanvasFinal({ subir = false } = {}) {
  const modal = document.getElementById("modalPersonalizar");
  const canvas = document.getElementById("canvasFinal");
  if (!canvas || (modal && getComputedStyle(modal).display === "none")) return false;
  try { await esperarFondoEnCarga(document.getElementById("previewImagen")); }
  catch { return false; }
  const cache = window.__canvasFinalCache;
  let ok = cache.lastOk && cache.key === getRenderKey() && canvas.width > 10 && canvas.height > 10;
  if (!ok) {
    if (!cache.renderPromise) {
      cache.busy = true;
      cache.renderPromise = (async () => {
        // Si el usuario cambia el diseño durante la captura, no entregar una versión anterior.
        for (let intento = 0; intento < 2; intento++) {
          const revision = cache.revision, key = getRenderKey();
          if (!await generarImagenFinal({subir:false})) return false;
          if (revision === cache.revision && key === getRenderKey()) {
            cache.key = getRenderKey(); cache.lastOk = true;
            return true;
          }
        }
        return false;
      })();
    }
    const promise = cache.renderPromise;
    try { ok = await promise; }
    finally { if (cache.renderPromise === promise) { cache.renderPromise = null; cache.busy = false; } }
  }
  if (ok && subir) return await subirImagenBibliaUnaVezYGuardarDestinos();
  return ok;
}

// ================= 🔺 WINDOW / UI ⭕ ===============================
window.irA = (seccion) => {
  if(seccion!=='biblia' && vaPedirCierreItem(()=>window.irA(seccion)))return;
  if(seccion!=='biblia')document.getElementById('vaCrearItemPalabra')?.remove();
  const todas = ["biblia", "iglesia", "panel", "compartidos"];

  // ✅ Si algo manda una sección rara, abrimos Compartidos.
  if (!todas.includes(seccion)) seccion = "compartidos";

  // ✅ guardamos la sección apenas se toca el menú o se cambia pantalla.
  // Esto ayuda a volver donde estabas si Android mata la app.
  try {
    guardarEstadoBiblia({ seccion });
    setTimeout(vaGuardarSnapshotVisual, 120);
  } catch (e) {
    console.warn("No pude guardar sección actual:", e);
  }

  // ✅ primero cierro todo de forma fuerte
  forzarSeccionActiva(seccion);

  // ✅ botón activo del menú principal
  document.querySelectorAll("#menu .nav-btn").forEach(b => b.classList.remove("activo"));

  const btnActivo = document.querySelector(`#menu .nav-btn[onclick="irA('${seccion}')"]`);
  if (btnActivo) btnActivo.classList.add("activo");

  try {
    actualizarNavVida(seccion);
  } catch (e) {}

  // ✅ iniciales internos SOLO de la sección abierta
  if (seccion === "iglesia") {
    const estado = leerEstadoBiblia() || {};

    let subIglesiaGuardada =
      window.__IGLESIA_SUB_ACTIVA ||
      estado.subIglesia ||
      "devocionales";

    // ✅ CORRECCIÓN IMPORTANTE:
    // Antes acá se cambiaba "recursos" por "devocionales".
    // Ahora, si la app quedó guardada en Recursos y todavía no sabemos permisos
    // o el usuario no tiene permiso, vamos a Compartidos/Todo.
    if (subIglesiaGuardada === "recursos") {
      const puedeVerRecursos = !!window.__ES_ADMIN || !!window.__ES_COLABORADOR;

      if (!puedeVerRecursos) {
        window.__IGLESIA_SUB_ACTIVA = "";
        window.__RECURSOS_SUB_ACTIVA = "";

        try {
          guardarEstadoBiblia({
            seccion: "compartidos",
            subIglesia: "",
            subRecursos: ""
          });
        } catch (e) {}

        try {
          localStorage.removeItem(VA_UI_SNAPSHOT_KEY);
        } catch (e) {}

        try {
          forzarSeccionActiva("compartidos");
        } catch (e) {}

        try {
          window.cargarCompartidos?.();
        } catch (e) {}

        try {
          window.renderCompartidos?.();
        } catch (e) {}

        try {
          window.iniciarCompartidos?.();
        } catch (e) {}

        try {
          window.mostrarCompartidosSub?.("todo");
        } catch (e) {}

        try {
          window.mostrarCompartidos?.("todo");
        } catch (e) {}

        requestAnimationFrame(() => {
          try { forzarSeccionActiva("compartidos"); } catch(e) {}
          try { window.scrollTo({ top: 0, behavior: "auto" }); } catch(e) {}
        });

        setTimeout(() => {
          try { forzarSeccionActiva("compartidos"); } catch(e) {}
          try { window.mostrarCompartidosSub?.("todo"); } catch(e) {}
          try { window.mostrarCompartidos?.("todo"); } catch(e) {}
        }, 120);

        return;
      }
    }

    try {
      window.mostrarIglesiaSub?.(subIglesiaGuardada);
    } catch(e) {}

    requestAnimationFrame(() => forzarSeccionActiva("iglesia"));
    setTimeout(() => forzarSeccionActiva("iglesia"), 120);
    return;
  }

  if (seccion === "panel") {
    try { window.mostrarSeccion?.("imagenes"); } catch(e) {}

    requestAnimationFrame(() => forzarSeccionActiva("panel"));
    setTimeout(() => forzarSeccionActiva("panel"), 80);
    return;
  }

  if (seccion === "compartidos") {
    try { window.cargarCompartidos?.(); } catch(e) {}
    try { window.renderCompartidos?.(); } catch(e) {}
    try { window.iniciarCompartidos?.(); } catch(e) {}
    try { window.mostrarCompartidosSub?.("todo"); } catch(e) {}
    try { window.mostrarCompartidos?.("todo"); } catch(e) {}

    requestAnimationFrame(() => forzarSeccionActiva("compartidos"));
    setTimeout(() => forzarSeccionActiva("compartidos"), 80);
    return;
  }

  if (seccion === "biblia") {
    if (!bibliaData.length) void cargarDatosBiblia();
    try { bibliaRestaurarUIAlVolver?.(); } catch(e) {}
    try { aplicarEstadoBarra?.("biblia"); } catch(e) {}
    try { mostrarTexto?.(); } catch(e) {}
    try { aplicarUIAccionesPorModo?.(); } catch(e) {}

    requestAnimationFrame(() => forzarSeccionActiva("biblia"));
    setTimeout(() => forzarSeccionActiva("biblia"), 80);
  }
};

// ================= 🔺 MODO IMAGEN ===============================
window.toggleModoImagen = () => {
  if (!uid) {
    window.abrirLoginParaGuardarMiPanel();
    return;
  }

  if (!usuarioPuedeCrearImagen()) {
    modoImagen = false;
    limpiarSeleccionImagenCompleta();
    document.body.classList.remove("modo-imagen");

    const banner = document.getElementById("bannerModoImagen");
    if (banner) banner.style.display = "none";

    aplicarUIAccionesPorModo();
    alert("Solo administradores o colaboradores pueden crear imágenes.");
    return;
  }

  modoImagen = !modoImagen;
  limpiarSeleccionImagenCompleta();

  document.body.classList.toggle("modo-imagen", modoImagen);

  const banner = document.getElementById("bannerModoImagen");
  if (banner) {
    banner.style.display = modoImagen ? "block" : "none";
  }

  aplicarUIAccionesPorModo();
  refrescarBotonGuardarMarcador();

  mostrarTexto();
};

function abrirModalPersonalizar() {
  const m = document.getElementById("modalPersonalizar");
  if (!m) return;
  m.style.display = "flex";
  m.classList.add("abierto");
}

function cerrarModalPersonalizar() {
  cancelarFondoEnCarga(document.getElementById("previewImagen"));
  const m = document.getElementById("modalPersonalizar");
  if (!m) return;
  m.style.display = "none";
  m.classList.remove("abierto");
}

// ================= 🔺 GENERAR IMAGEN ===============================
window.generarImagen = async () => {
  if (!usuarioPuedeCrearImagen()) {
    alert("Solo administradores o colaboradores pueden crear imágenes.");
    return;
  }

  if (Object.keys(seleccionImagen).length === 0) {
    alert("Seleccioná al menos un versículo");
    return;
  }

  const modal = document.getElementById("modalPersonalizar");
  if (!modal) return;

  resetModalPersonalizar();

  origenModalImagen = "biblia";
  modoImagenLibre = false;
  textoLibreImagen = "";

  modal.classList.add("solo-imagen");
  modal.classList.remove("modo-devocional");

  abrirModalPersonalizar();
  asegurarCajaTextoLibrePanel();
  setFormatoImagen("post");
  cargarFondos();
  crearListaVisualFuentes();
  bibliaCompactarControlesMobile();

  await vaImgRecalcularPreviewDespuesAbrir();
};

// ================= 🔺 FUNCIÓN NUEVA PARA ABRIR EL MODAL DESDE MI PANEL ============
window.abrirCrearImagenLibrePanel = async () => {
  if (!uid) {
    window.abrirLoginParaGuardarMiPanel();
    return;
  }

  const modal = document.getElementById("modalPersonalizar");
  if (!modal) return;

  window.__VA_IMG_EDITANDO = null;

  resetModalPersonalizar();

  origenModalImagen = "panel";
  modoImagenLibre = true;
  textoLibreImagen = "";

  modal.classList.add("solo-imagen");
  modal.classList.remove("modo-devocional");

  abrirModalPersonalizar();
  asegurarCajaTextoLibrePanel();
  setFormatoImagen("post");
  cargarFondos();
  crearListaVisualFuentes();

  textoLibreImagen = "ESCRIBÍ\nAQUÍ TU\nTEXTO";

  await vaImgRecalcularPreviewDespuesAbrir();

  requestAnimationFrame(() => {
    const previewTexto = document.getElementById("previewTexto");
    if (!previewTexto) return;

    previewTexto.focus();

    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(previewTexto);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) {}
  });
};

// ================= 🔺 CANCELAR CREAR / EDITAR IMAGEN ===============================
window.cancelarCrearImagen = () => {
  window.__VA_IMG_EDITANDO = null;

  // 1️⃣ resetear mientras el modal está visible
  resetModalPersonalizar();

  // 2️⃣ salir del modo imagen
  salirModoImagen();

  // ✅ limpiar modo visual del modal
  const modal = document.getElementById("modalPersonalizar");
  if (modal) modal.classList.remove("solo-imagen", "modo-devocional");
};

// ================= ✅ FINALIZAR EDICIÓN / CREACIÓN =================
window.finalizarEdicion = async (ev) => {
  if (window.__FINALIZANDO__) return;
  window.__FINALIZANDO__ = true;

  const btn = ev?.currentTarget;
  const editandoAhora = !!window.__VA_IMG_EDITANDO;
  let guardadoOK = false;

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-circle-check"></i>`;
    btn.style.opacity = "0.65";
    btn.style.cursor = "wait";
  }

  try {
    // ✅ Nueva imagen: modal vacío.
    // ✅ Edición: trae título/desc/color anteriores.
    const meta = await pedirDatosImagenMeta(window.__VA_IMG_EDITANDO?.item || {});
    if(!meta)return;

    imagenMetaActual = meta || {
      titulo: "",
      descripcion: "",
      color: "#fff3b0"
    };

    window.__VA_IMG_META_ACTUAL = imagenMetaActual;

    // ✅ Crear consume límite.
    // ✅ Editar NO consume límite diario porque no es una imagen nueva del panel.
    if (!editandoAhora || window.__VA_IMG_EDITANDO?.nuevoDiseno) {
      try {
        await window.vaConsumirUsoColaborador?.(
          "crearImagenBiblia",
          VA_LIMITE_COLAB_IMAGENES_DIA
        );
      } catch (limiteErr) {
        alert(limiteErr?.message || "No podés crear más imágenes por hoy.");
        return;
      }
    }

    vaImgMostrarGuardando(editandoAhora ? "Guardando edición..." : "Guardando imagen...");

    if (typeof devToast === "function") {
      devToast(editandoAhora ? "⏳ Guardando edición." : "⏳ Guardando imagen.");
    }

    await vaImgRecalcularPreviewDespuesAbrir();

    // ✅ si hay audio confirmado, subirlo antes de guardar la imagen
    if (window.__pendingAudio?.audioBase64) {
      if (typeof devToast === "function") {
        devToast("⏳ Subiendo audio...");
      }

      try {
        await window.subirPendingAudioAFirebase({ subirIglesia: false });
        console.log("✅ Audio subido y listo para unir a la imagen:", window.__lastAudioUrl);
      } catch (e) {
        console.error("❌ Error subiendo audio:", e);
        alert("No se pudo subir el audio. Probá generar la previa otra vez.");
        return;
      }
    }

    const ok = await withRenderLock(async () => {
      return await asegurarCanvasFinal({ subir: true });
    });

    if (!ok) throw new Error("No se pudo generar o guardar la imagen");

    guardadoOK = true;

    if (typeof devToast === "function") {
      devToast(editandoAhora ? "✅ Imagen editada" : "✅ Imagen guardada");
    }

    // ✅ cerrar modal de datos + cerrar modal editor + volver a Mi Panel Imágenes
    resetModalPersonalizar();
    salirModoImagen();
    vaImgAbrirPanelImagenesDespuesGuardar();

  } catch (e) {
    console.error(e);
    alert("❌ Error al guardar\n\n" + (e?.message || e));

  } finally {
    vaImgOcultarGuardando();

    window.__FINALIZANDO__ = false;

    if (guardadoOK) {
      window.__VA_IMG_EDITANDO = null;
    }

    imagenMetaActual = null;
    window.__VA_IMG_META_ACTUAL = null;

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-circle-check"></i>`;
      btn.style.opacity = "";
      btn.style.cursor = "";
    }
  }
};

// ================= 🔺 CAMBIAR LETRA ===============================
// ✅ Router: + y - cambian según la sección visible (Biblia o ABC)
window.cambiarLetra = (delta) => {
  // =========================
  // ✅ Si estoy en ABC -> SOLO ABC
  // =========================
  const secIglesia = document.getElementById("seccion-iglesia");
  const subABC = document.getElementById("iglesia-abc");
  const estoyEnABC =
    !!(secIglesia && secIglesia.style.display !== "none" &&
       subABC && subABC.style.display !== "none");

  if (estoyEnABC) {
    window.abcFontSize = Math.max(12, Math.min(28, (window.abcFontSize || 18) + delta));
    const doc = document.getElementById("abcDoc");
    if (doc) doc.style.setProperty("--abc-font", window.abcFontSize + "px");
    return;
  }

  // =========================
  // ✅ Si NO estoy en ABC -> Biblia (tu lógica actual)
  // =========================
  size = Math.max(14, size + delta * 2);
  mostrarTexto();
};

// ================= 🔺 TOGGLE TEMA ===============================
// ================= 🌙 TOGGLE TEMA (ANIMADO + ICONO + REPINTAR) =================
window.toggleTema = () => {
  const btn = document.querySelector('#header button[onclick="toggleTema()"]');

  // animación
  if (btn) {
    btn.classList.add("animar");
    setTimeout(() => btn.classList.remove("animar"), 350);
  }

  // toggle modo
  const oscuro = document.body.classList.toggle("oscuro");
  localStorage.setItem("modoOscuro", oscuro ? "1" : "0");

  // cambiar ícono
  if (btn) btn.innerHTML = oscuro ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';

  // ✅ FIX: repintar colores de versículos YA MISMO
  mostrarTexto();

  // ✅ FIX: si el modal está abierto, refrescar preview YA MISMO
  const modal = document.getElementById("modalPersonalizar");
  if (modal && modal.style.display === "flex") {
    actualizarPreview();
  }
};

// ================= ✨ RESTAURAR MODO OSCURO + ICONO =================
(() => {
  const oscuro = localStorage.getItem("modoOscuro") === "1";
  if (oscuro) document.body.classList.add("oscuro");

  const btn = document.querySelector('#header button[onclick="toggleTema()"]');
  if (btn) btn.innerHTML = oscuro ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
})();


// ================= 🔺 LOGOUT ===============================
window.logout = () => {
  signOut(auth).then(() => (window.location.href = "login.html"));
};

// ================= 🔺 MARCADOR ===================
// ================= 📌 BOTÓN 1: MODO MARCADOR 📌 =================
function ubicarBannerModoMarcadorDebajoTitulo() {
  const banner = document.getElementById("bannerModoMarcador");
  const barra = document.getElementById("barraTituloBiblia");

  if (!banner || !barra || !barra.parentNode) return;

  // Lo mueve debajo de la barra Génesis 1 / RV1960 / NTV
  if (banner.previousElementSibling !== barra) {
    barra.insertAdjacentElement("afterend", banner);
  }
}

window.toggleModoMarcador = () => {
  if (!uid) {
    window.abrirLoginParaGuardarMiPanel();
    return;
  }

  // si estaba modo imagen, lo apagamos
  if (modoImagen) salirModoImagen();

  modoMarcador = !modoMarcador;

if (!modoMarcador) {
    limpiarSeleccionMarcadorCompleta();
  }

  document.body.classList.toggle("modo-marcador", modoMarcador);

  // ✅ botón correcto (ahora está en la barra)
  const btn = document.getElementById("btnModoMarcadorBarra");
  if (btn) btn.classList.toggle("activo", modoMarcador);

  // banner fijo marcador
  // banner marcador debajo de la barra libro/capítulo
  const banner = document.getElementById("bannerModoMarcador");
  if (banner) {
    ubicarBannerModoMarcadorDebajoTitulo();

    banner.innerHTML = `
      <i class="fa-solid fa-circle-check"></i>
      Seleccioná versículos para abrir una nota
    `;

    banner.style.display = modoMarcador ? "block" : "none";
  }

  // ✅ ocultar/mostrar acciones según modo
  aplicarUIAccionesPorModo();

  mostrarTexto();
  refrescarBotonGuardarMarcador();
  renderPreviewVersiculosMarcador(); // por si está abierto el form
};

// ================= 🔖 LISTA Y BUSCADOR DE MARCADORES =================

let busquedaMarcadoresLibro = "";

// Vista del modal: por defecto NOTAS. El usuario puede alternar a RESALTADOS.
let vistaMarcadoresActual = "notas";

function marcadoresNormalizarBusqueda(valor = "") {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}


function asegurarEstiloToggleMarcadores() {
  if (document.getElementById("marcadoresVistaToggleStyle")) return;

  const st = document.createElement("style");
  st.id = "marcadoresVistaToggleStyle";
  st.textContent = `
    #marcadoresCabeceraIzquierda .marcadores-vista-toggle{
      display:flex;
      align-items:center;
      gap:5px;
      min-width:0;
      white-space:nowrap;
    }

    #marcadoresCabeceraIzquierda .marcadores-vista-btn{
      appearance:none;
      border:0;
      background:transparent;
      color:inherit;
      padding:4px 7px;
      border-radius:999px;
      font:inherit;
      font-size:13px;
      font-weight:900;
      line-height:1;
      cursor:pointer;
      opacity:.58;
    }

    #marcadoresCabeceraIzquierda .marcadores-vista-btn.activo{
      background:var(--ui-azul-claro, #bcdcff);
      color:#000;
      opacity:1;
      box-shadow:0 2px 8px rgba(0,0,0,.08);
    }

    #marcadoresCabeceraIzquierda .marcadores-vista-separador{
      opacity:.42;
      font-weight:900;
    }
    #modalMarcadores #marcadoresCabeceraIzquierda{
      display:flex!important;flex-direction:column!important;align-items:stretch!important;
      flex:1 1 auto!important;min-width:0!important;gap:5px!important;
    }
    #modalMarcadores #marcadoresCabeceraIzquierda .marcadores-busqueda-wrap{
      width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important;
      flex:0 0 auto!important;margin:0!important;gap:5px!important;
    }
    #modalMarcadores #marcadoresCabeceraIzquierda .marcadores-vista-toggle{
      justify-content:flex-start!important;gap:3px!important;
    }
    #modalMarcadores #marcadoresCabeceraIzquierda .marcadores-vista-btn{padding:4px 6px!important;}
  `;

  document.head.appendChild(st);
}

function actualizarToggleMarcadores() {
  asegurarEstiloToggleMarcadores();

  const btnNotas =
    document.getElementById("btnVistaMarcadoresNotas");

  const btnResaltados =
    document.getElementById("btnVistaMarcadoresResaltados");

  const esNotas =
    vistaMarcadoresActual === "notas";

  if (btnNotas) {
    btnNotas.classList.toggle("activo", esNotas);
    btnNotas.setAttribute("aria-selected", esNotas ? "true" : "false");
  }

  if (btnResaltados) {
    btnResaltados.classList.toggle("activo", vistaMarcadoresActual === "resaltados");
    btnResaltados.setAttribute("aria-selected", vistaMarcadoresActual === "resaltados" ? "true" : "false");
  }
  const btnItems = document.getElementById("btnVistaMarcadoresItems");
  btnItems?.classList.toggle("activo", vistaMarcadoresActual === "items");
  btnItems?.setAttribute("aria-selected", String(vistaMarcadoresActual === "items"));
}

window.cambiarVistaMarcadores = function(tipo = "notas") {
  vistaMarcadoresActual = ["notas", "resaltados", "items"].includes(tipo) ? tipo : "notas";

  actualizarToggleMarcadores();
  renderListaMarcadores();
};

function prepararCabeceraBuscadorMarcadores() {
  const modal = document.getElementById("modalMarcadores");
  if (!modal) return;

  const card = modal.querySelector(
    ".modal-card, .modal-contenido, .modal-content, .modal-box"
  );

  if (!card) return;

  /*
    Buscamos la cabecera que contiene el título Marcadores.
    De esta manera no hace falta modificar el HTML.
  */
  const bloqueExistente = document.getElementById(
    "marcadoresCabeceraIzquierda"
  );

  const cabecera =
    bloqueExistente?.parentElement ||
    Array.from(card.children).find(el => {
      if (!(el instanceof HTMLElement)) return false;

      if (
        el.id === "listaMarcadores" ||
        el.id === "formNuevoMarcador"
      ) {
        return false;
      }

      return marcadoresNormalizarBusqueda(
        el.textContent
      ).includes("marcadores");
    });

  if (!cabecera) return;

  let bloque = document.getElementById(
    "marcadoresCabeceraIzquierda"
  );

  if (!bloque) {
    /*
      Buscamos el título anterior que contiene
      el emoji de carpeta y la palabra Marcadores.
    */
    const tituloViejo = Array.from(
      cabecera.querySelectorAll(
        "b, strong, h1, h2, h3, span, div"
      )
    ).find(el => {
      if (el.querySelector("button")) return false;

      return marcadoresNormalizarBusqueda(
        el.textContent
      ).includes("marcadores");
    });

    bloque = document.createElement("div");
    bloque.id = "marcadoresCabeceraIzquierda";

    bloque.innerHTML = `
      <div
        class="marcadores-cabecera-titulo marcadores-vista-toggle"
        role="tablist"
        aria-label="Notas o resaltados"
      >
        <button
          type="button"
          id="btnVistaMarcadoresNotas"
          class="marcadores-vista-btn"
          onclick="cambiarVistaMarcadores('notas')"
          role="tab"
        >NOTAS</button>

        <span class="marcadores-vista-separador">/</span>

        <button
          type="button"
          id="btnVistaMarcadoresResaltados"
          class="marcadores-vista-btn"
          onclick="cambiarVistaMarcadores('resaltados')"
          role="tab"
        >RESALTADOS</button>
        <span class="marcadores-vista-separador">/</span>
        <button type="button" id="btnVistaMarcadoresItems" class="marcadores-vista-btn" onclick="cambiarVistaMarcadores('items')" role="tab">ÍTEMS</button>
      </div>

      <label
        class="marcadores-busqueda-wrap"
        title="Buscar por libro"
      >
        <i class="fa-classic fa-solid fa-magnifying-glass"></i>

        <input
          id="buscarMarcadoresLibro"
          type="search"
          placeholder="Libro..."
          autocomplete="off"
          aria-label="Buscar notas por libro"
          oninput="filtrarMarcadoresPorLibro(this.value)"
        >
      </label>
    `;

    if (tituloViejo) {
      tituloViejo.replaceWith(bloque);

    } else {
      /*
        Respaldo por si el título está escrito
        directamente dentro de la cabecera.
      */
      Array.from(cabecera.childNodes).forEach(node => {
        if (
          node.nodeType === Node.TEXT_NODE &&
          marcadoresNormalizarBusqueda(
            node.textContent
          ).includes("marcadores")
        ) {
          node.remove();
        }
      });

      const botonCerrar =
        cabecera.querySelector("button");

      cabecera.insertBefore(
        bloque,
        botonCerrar || null
      );
    }
  }

  const input = document.getElementById(
    "buscarMarcadoresLibro"
  );

  if (
    input &&
    input.value !== busquedaMarcadoresLibro
  ) {
    input.value = busquedaMarcadoresLibro;
  }

  actualizarToggleMarcadores();
}

window.filtrarMarcadoresPorLibro = function(valor = "") {
  busquedaMarcadoresLibro = String(valor || "");
  renderListaMarcadores();
};

// ================= 🔖 ABRIR MODAL MARCADORES =================

window.abrirMarcadores = () => {
  if (!uid) {
    window.abrirLoginParaGuardarMiPanel();
    return;
  }

  const modal = document.getElementById(
    "modalMarcadores"
  );

  const lista = document.getElementById(
    "listaMarcadores"
  );

  const form = document.getElementById(
    "formNuevoMarcador"
  );

  if (!modal || !lista || !form) return;

  const abierto =
    getComputedStyle(modal).display !== "none";

  if (abierto) {
    cerrarMarcadores();
    return;
  }

  /*
    Cada vez que se abre nuevamente el modal,
    comenzamos sin filtro.
  */
  busquedaMarcadoresLibro = "";
  vistaMarcadoresActual = "notas";

  prepararCabeceraBuscadorMarcadores();

  const inputBuscar = document.getElementById(
    "buscarMarcadoresLibro"
  );

  if (inputBuscar) {
    inputBuscar.value = "";
  }

  modal.style.display = "flex";

  form.style.display = "none";
  lista.style.display = "block";

  renderListaMarcadores();

  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");
};

// ================= ✨ edita marcador desde lista 📌=================
window.editarMarcadorDesdeLista = (idMarcador) => {
  const m = (marcadores || {})[idMarcador];
  if (!m) return;

  if (typeof notaPanelVieneDeCompartidos === "function" && notaPanelVieneDeCompartidos(m)) {
    mostrarToast("Esta nota fue guardada desde Compartidos y no se puede editar.");
    return;
  }

  const versiculosM = Array.isArray(m.versiculos)
    ? m.versiculos.map(Number).filter(n => !isNaN(n))
    : [];

  const esNotaLibre = referenciasDePublicacion(m).length === 0;

  // ✅ marcamos “modo edición”
  window.__editMarcadorId = idMarcador;
  window.__editMarcadorBase = {
    ...m,
    libro: esNotaLibre ? "" : (m.libro || ""),
    capitulo: esNotaLibre ? 0 : Number(m.capitulo || 0),
    versiculos: esNotaLibre ? [] : versiculosM,
    ref: esNotaLibre ? "" : (m.ref || "")
  };

  creandoNotaLibre = esNotaLibre;

  // ✅ abrimos el formulario
  abrirFormNuevoMarcador();

  // ✅ ahora sí buscamos los elementos del formulario
  const inputTitulo = document.getElementById("marcadorTitulo");
  const inputNota = document.getElementById("marcadorNota");
  const inputColor = document.getElementById("marcadorColor");
  const chkKeep = document.getElementById("marcadorKeep");
  const txtKeep = document.getElementById("txtMarcadorKeep");

  // ✅ precargar campos
  if (inputTitulo) inputTitulo.value = m.titulo || "";
  if (inputNota) inputNota.value = m.nota || "";
  vaCargarEditorNota(m);
  if (inputColor) inputColor.value = m.color || "#fff3b0";

  if (chkKeep) chkKeep.checked = !!(m.destacada || m.keep);

  if (txtKeep) {
    txtKeep.textContent = esNotaLibre ? "⭐ Destacar nota" : "📌 Mantener resaltado";
  }

  // ✅ color visible + real
  syncMarcadorColorUI(m.color || "#fff3b0");

  // ✅ refrescar preview para edición
  renderPreviewVersiculosMarcador();
};

// ================= ✨ Cerrar Marcadores 📌=================
window.cerrarMarcadores = () => {

  try {
  if (document.activeElement && typeof document.activeElement.blur === "function") {
    document.activeElement.blur();
  }
} catch(e){}
  
  const modal = document.getElementById("modalMarcadores");
  const lista = document.getElementById("listaMarcadores");
  const form = document.getElementById("formNuevoMarcador");

  const ctx = (typeof window.getMarcadorCtx === "function")
    ? window.getMarcadorCtx()
    : { origen: "biblia" };

  const estabaEditandoABC =
    ctx?.origen === "abc" &&
    form &&
    getComputedStyle(form).display !== "none";

  if (modal) {
    modal.classList.remove("abierto");
    modal.setAttribute("aria-hidden", "true");
    modal.style.display = "none";
  }

  if (form) form.style.display = "none";
  if (lista) lista.style.display = "block";

  try {
    const secIglesia = document.getElementById("seccion-iglesia");
    const subABC = document.getElementById("iglesia-abc");
    const estoyEnABC =
      !!(secIglesia && secIglesia.style.display !== "none" &&
         subABC && subABC.style.display !== "none");

    if (estoyEnABC) {
      // ✅ si cerré el form de una nota ABC, vuelvo a ABC normal
      if (estabaEditandoABC) {
        window.__abcEditMarcadorId = null;
        window.setMarcadorCtx("biblia");
        if (typeof abcResetModoMarcador === "function") abcResetModoMarcador();
      }

      if (typeof abcAplicarUIAccionesPorModo === "function") abcAplicarUIAccionesPorModo();
      if (typeof abcHabilitarCheckUI === "function") abcHabilitarCheckUI();
      if (typeof abcMarcarSeleccionUI === "function") abcMarcarSeleccionUI();
      return;
    }
  } catch(e){}

  refrescarBotonGuardarMarcador();
};

function notaResumenVersiculoLista(m = {}, max = 92) {
  let txt = "";

  try {
    if (typeof notaShareTextoVersiculoMarcador === "function") {
      txt = notaShareTextoVersiculoMarcador(m);
    }
  } catch (e) {}

  txt = String(txt || "")
    .replace(/\s+/g, " ")
    .trim();

  if (!txt) return "";

  return txt.length > max
    ? txt.slice(0, max).trim() + " (...)"
    : txt;
}

window.notaResumenVersiculoLista = notaResumenVersiculoLista;


function parsearIdResaltadoBiblia(id = "") {
  const m = String(id || "").match(/^(.*)_(\d+)_(\d+)$/);

  if (!m) return null;

  return {
    libro: String(m[1] || ""),
    capitulo: Number(m[2] || 0),
    versiculo: Number(m[3] || 0)
  };
}

function obtenerVersiculoResaltadoPorId(id = "") {
  const p = parsearIdResaltadoBiblia(id);
  if (!p) return null;

  return (bibliaData || []).find(v =>
    String(v?.Libro || "") === p.libro &&
    Number(v?.Capitulo || 0) === p.capitulo &&
    Number(v?.Versiculo || 0) === p.versiculo
  ) || null;
}

function renderListaResaltadosMarcadores() {
  vaEstiloFuenteUsuario();
  const lista = document.getElementById("listaMarcadores");
  if (!lista) return;

  const busqueda =
    marcadoresNormalizarBusqueda(busquedaMarcadoresLibro);

  const ordenBiblia = new Map(
    (bibliaData || []).map((v, i) => [
      `${v.Libro}_${v.Capitulo}_${v.Versiculo}`,
      i
    ])
  );

  const todos = Object.entries(marcados || {})
    .map(([id, data]) => {
      const pos = parsearIdResaltadoBiblia(id);
      const v = obtenerVersiculoResaltadoPorId(id);

      if (!pos) return null;

      return {
        id,
        color: data?.color || "#fff3b0",
        libro: pos.libro,
        capitulo: pos.capitulo,
        versiculo: pos.versiculo,
        texto: v ? String(getTextoVersiculo(v) || "").trim() : "",
        orden: ordenBiblia.has(id)
          ? Number(ordenBiblia.get(id))
          : Number.MAX_SAFE_INTEGER
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.orden !== b.orden) return a.orden - b.orden;

      const porLibro = a.libro.localeCompare(b.libro, "es", {
        numeric: true,
        sensitivity: "base"
      });

      if (porLibro) return porLibro;
      if (a.capitulo !== b.capitulo) return a.capitulo - b.capitulo;
      return a.versiculo - b.versiculo;
    });

  const items = busqueda
    ? todos.filter(item =>
        marcadoresNormalizarBusqueda(
          `${item.libro} ${item.capitulo}:${item.versiculo}`
        ).includes(busqueda)
      )
    : todos;

  const palabras=vaSubrayadosPalabra().filter(m=>!busqueda||marcadoresNormalizarBusqueda(`${m.libro} ${m.capitulo}:${m.versiculo} ${m.palabra}`).includes(busqueda));
  if (!todos.length && !palabras.length) {
    lista.innerHTML = `
      <p class="muted">
        Todavía no guardaste resaltados.
      </p>
    `;

    lista.scrollTop = 0;
    lista.scrollLeft = 0;
    return;
  }

  if (!items.length && !palabras.length) {
    lista.innerHTML = `
      <p class="muted">
        No encontré resaltados de ese libro.
      </p>
    `;

    lista.scrollTop = 0;
    lista.scrollLeft = 0;
    return;
  }

  lista.innerHTML = items.map(item => {
    const referencia = marcadorEscapeHTML(
      `${item.libro} ${item.capitulo}:${item.versiculo}`
    );

    const resumenPlano =
      String(item.texto || "")
        .replace(/\s+/g, " ")
        .trim();

    const resumen = marcadorEscapeHTML(
      resumenPlano.length > 120
        ? resumenPlano.slice(0, 120).trim() + " (...)"
        : resumenPlano
    );

    const fondo = item.color || "#fff3b0";

    const colorTexto =
      typeof colorContraste === "function"
        ? colorContraste(fondo)
        : "#000";

    const idSeguro =
      String(item.id || "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'");

    return `
      <div
        class="card-marcador nota-lista-card"
        style="
          --nota-bg:${fondo};
          --nota-color:${colorTexto};
        "
      >
        <div
          class="nota-lista-contenido"
          onclick="abrirResaltadoDesdeLista('${idSeguro}')"
          title="Ir a este versículo"
        >
          <div class="nota-lista-titulo">
            ${referencia}
          </div>

          ${
            resumen
              ? `
                <div class="nota-lista-resumen va-texto-usuario">${resumen}</div>
              `
              : ``
          }
        </div>

        <div class="nota-lista-botones">
          <button
            type="button"
            class="pm-btn"
            onclick="
              event.stopPropagation();
              abrirResaltadoDesdeLista('${idSeguro}');
            "
            title="Ir al versículo"
            aria-label="Ir al versículo"
          >
            <i class="fa-solid fa-book-open"></i>
          </button>
        </div>
      </div>
    `;
  }).join("");

  vaRenderSubrayadosPalabra(lista,palabras);
  lista.scrollTop = 0;
  lista.scrollLeft = 0;
}

window.abrirResaltadoDesdeLista = async function(id = "") {
  if (!bibliaData.length && !await cargarDatosBiblia()) return;
  const p = parsearIdResaltadoBiblia(id);
  if (!p) return;

  const libros =
    [...new Set((bibliaData || []).map(v => v.Libro))];

  if (!libros.includes(p.libro)) {
    mostrarToast?.("No encontré ese versículo en esta versión.");
    return;
  }

  libroSel.value = p.libro;
  cargarCapitulos();
  capSel.value = String(p.capitulo);

  mostrarTexto({
    irArriba: false,
    guardar: true
  });

  cerrarMarcadores();

  setTimeout(() => {
    const idV =
      `${p.libro}_${p.capitulo}_${p.versiculo}`;

    const el = document.querySelector(
      `.versiculo[data-id="${CSS.escape(idV)}"]`
    );

    if (el) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }
  }, 120);
};


// ================= ✨ Render Lista Marcadores 📌=================
function renderListaMarcadores() {
  const lista = document.getElementById(
    "listaMarcadores"
  );

  if (!lista) return;

  actualizarToggleMarcadores();

  document.getElementById('modalMarcadores')?.classList.toggle('va-items-abierto', vistaMarcadoresActual === 'items');
  if (vistaMarcadoresActual === "items") {
    vaRenderListaItems(lista, busquedaMarcadoresLibro);
    return;
  }

  if (vistaMarcadoresActual === "resaltados") {
    renderListaResaltadosMarcadores();
    return;
  }

  /*
    Primero reunimos todas las notas de Biblia.
    Las notas de ABC continúan usando su propia lista.
  */
  const todosItems = Object.entries(
    marcadores || {}
  )
    .map(([id, m]) => ({
      ...(m || {}),
      id
    }))
    .filter(m => m?.origen !== "abc" && !["itemPalabra", "formatoPalabra"].includes(m?.tipo))
    .sort(
      (a, b) =>
        Number(b.fecha || 0) -
        Number(a.fecha || 0)
    );

  const busqueda = marcadoresNormalizarBusqueda(
    busquedaMarcadoresLibro
  );

  /*
    Solo se revisan el libro y la referencia.

    No se buscan coincidencias dentro del título
    ni dentro del contenido de la nota.
  */
  const items = busqueda
    ? todosItems.filter(m => {
        const libroYReferencia =
          marcadoresNormalizarBusqueda(
            `${m.libro || ""} ${m.ref || ""}`
          );

        return libroYReferencia.includes(
          busqueda
        );
      })
    : todosItems;

  let header = "";

  if (
    modoMarcador &&
    Object.keys(
      seleccionMarcador || {}
    ).length > 0
  ) {
    header = `
      <div
        class="card-marcador nota-lista-card nota-lista-card-cta"
      >
        <div class="nota-lista-contenido">
          <div class="nota-lista-titulo">
            Guardar nuevo marcador
          </div>

          <div class="nota-lista-resumen">
            Abrí el formulario para guardar la nota con los versículos seleccionados.
          </div>
        </div>

        <div class="nota-lista-botones">
          <button
            type="button"
            class="pm-btn"
            onclick="abrirFormNuevoMarcador()"
            title="Continuar"
          >
            <i class="fa-solid fa-circle-check"></i>
          </button>
        </div>
      </div>
    `;
  }

  if (todosItems.length === 0) {
    lista.innerHTML =
      header +
      `
        <p class="muted">
          Todavía no guardaste marcadores.
        </p>
      `;

    lista.scrollTop = 0;
    lista.scrollLeft = 0;
    return;
  }

  if (items.length === 0) {
    lista.innerHTML =
      header +
      `
        <p class="muted">
          No encontré notas de ese libro.
        </p>
      `;

    lista.scrollTop = 0;
    lista.scrollLeft = 0;
    return;
  }

  lista.innerHTML =
    header +
    items.map(m => {
      const linea = marcadorEscapeHTML(m.titulo || "Marcador");

      const fondoNota =
        m.color || "#fff3b0";

      const colorTexto =
        typeof colorContraste === "function"
          ? colorContraste(fondoNota)
          : "#000";

      const notaVieneDeCompartidos =
        typeof notaPanelVieneDeCompartidos ===
        "function"
          ? notaPanelVieneDeCompartidos(m)
          : (
              m?.origen === "compartidos" ||
              !!m?.sourceCompKey
            );

      const puedeEditarNota =
        !notaVieneDeCompartidos;

      const resumen = marcadorEscapeHTML(
        notaResumenVersiculoLista(m, 110)
      );

      return `
        <div
          class="card-marcador nota-lista-card"
          style="
            --nota-bg:${fondoNota};
            --nota-color:${colorTexto};
          "
        >
          <div
            class="nota-lista-contenido"
            onclick="abrirMarcador('${m.id}')"
          >
            <div class="nota-lista-titulo">
              ${linea}
            </div>

            ${
              resumen
                ? `
                  <div class="nota-lista-resumen">
                    ${resumen}
                  </div>
                `
                : ``
            }
          </div>

          ${referenciasHTML(m,{agruparPorCapitulo:true,lineaUnica:true,unirConY:true})}
          <div class="nota-lista-botones">
            <button
              type="button"
              class="pm-btn"
              onclick="
                event.stopPropagation();
                abrirVistaMarcadorDesdeLista(
                  '${m.id}',
                  'biblia'
                );
              "
              title="Ver nota"
            >
              <i class="fa-solid fa-rectangle-list"></i>
            </button>

            ${
              puedeEditarNota
                ? `
                  <button
                    type="button"
                    class="pm-btn"
                    onclick="
                      event.stopPropagation();
                      editarMarcadorDesdeLista(
                        '${m.id}'
                      );
                    "
                    title="Editar"
                  >
                    <i class="fa-solid fa-pen-to-square"></i>
                  </button>
                `
                : ``
            }
          </div>
        </div>
      `;
    }).join("");

  lista.scrollTop = 0;
  lista.scrollLeft = 0;
}

window.volverListaMarcadoresDesdeVista = function(origenLista = "biblia") {
  const lista = document.getElementById("listaMarcadores");
  const form = document.getElementById("formNuevoMarcador");

  if (form) form.style.display = "none";
  if (lista) lista.style.display = "block";

  if (origenLista === "abc" && typeof window.abcAbrirListaNotasABC === "function") {
    window.abcAbrirListaNotasABC();
    return;
  }

  renderListaMarcadores();
};

// =========================================================
// 🎧 AUDIO PARA NOTAS DE BIBLIA
// =========================================================

function notaAudioArmarTexto(m = {}) {
  const datos =
    notaShareDatosDesdeMarcador(m);

  return [
    datos.titulo || "",
    datos.referencia || "",
    datos.versiculo || "",
    datos.texto || ""
  ]
    .map(texto =>
      String(texto || "").trim()
    )
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

window.abrirAudioNota = function(
  idMarcador
) {
  const m =
    (marcadores || {})[idMarcador];

  if (!m) {
    mostrarToast?.(
      "No encontré esta nota."
    );
    return;
  }

  const texto =
    notaAudioArmarTexto(m);

  if (!texto) {
    mostrarToast?.(
      "Esta nota no tiene texto para convertir en audio."
    );
    return;
  }

  /*
    Indicamos a biblia.audio.js que esta vez
    el audio viene desde una nota.
  */
  window.__AUDIO_ORIGEN = "nota";
  window.__AUDIO_NOTA_ID = idMarcador;
  window.__AUDIO_NOTA_TEXTO = texto;

  /*
    Si la nota ya tiene un audio guardado,
    se carga en el reproductor.
  */
  window.__AUDIO_NOTA_URL =
    String(m.audioUrl || "").trim();

  window.__AUDIO_NOTA_ORIGEN_LISTA =
    m?.origen === "abc"
      ? "abc"
      : "biblia";

  if (
    typeof window.abrirModalAudio !==
    "function"
  ) {
    mostrarToast?.(
      "Todavía no cargó el sistema de audio."
    );
    return;
  }

  window.abrirModalAudio();
};

// =========================================================
// AUDIO DE NOTAS: GUARDAR, REGENERAR, QUITAR Y SINCRONIZAR
// =========================================================

function vaAudioUrlAttr(url = "") {
  return String(url || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/*
  Actualiza solamente los campos del audio en la publicación
  que ya existe en Compartidos, sin cambiar la fecha ni moverla.
*/
async function vaSincronizarAudioNotaCompartida(
  idMarcador,
  audio = null
) {
  const publicada =
    typeof notaPanelPublicacionCompartida === "function"
      ? notaPanelPublicacionCompartida(idMarcador)
      : null;

  const compId = String(
    publicada?.compId || ""
  ).trim();

  if (!compId) return;

  const base =
    `compartidos/notas/${compId}`;

  /*
    Quitar audio de Compartidos.
  */
  if (!audio?.url) {
    const campos = [
      "audioUrl",
      "audioGithubUrl",
      "audio",
      "audioTexto",
      "audioFecha",
      "audioOk"
    ];

    await Promise.all(
      campos.map(campo =>
        remove(
          ref(db, `${base}/${campo}`)
        ).catch(() => null)
      )
    );

    return;
  }

  const ahora = Number(
    audio.fecha || Date.now()
  );

  await Promise.all([
    set(
      ref(db, `${base}/audioUrl`),
      String(audio.url)
    ),

    set(
      ref(db, `${base}/audioGithubUrl`),
      String(audio.url)
    ),

    set(
      ref(db, `${base}/audioTexto`),
      String(audio.texto || "")
    ),

    set(
      ref(db, `${base}/audioFecha`),
      ahora
    ),

    set(
      ref(db, `${base}/audioOk`),
      true
    )
  ]);
}

window.vaGuardarAudioNota =
  async function({
    id = "",
    url = "",
    texto = ""
  } = {}) {
    if (!uid) {
      throw new Error(
        "Necesitás iniciar sesión."
      );
    }

    const idLimpio =
      String(id || "").trim();

    const urlLimpia =
      String(url || "").trim();

    if (!idLimpio || !urlLimpia) {
      throw new Error(
        "Faltan los datos del audio."
      );
    }

    const actual =
      (marcadores || {})[idLimpio];

    if (!actual) {
      throw new Error(
        "No encontré la nota."
      );
    }

    const ahora = Date.now();

    /*
      Guardamos solamente los campos del audio.
      Así no pisamos el resto de la nota.
    */
    await Promise.all([
      set(
        ref(
          db,
          `marcadores/${uid}/${idLimpio}/audioUrl`
        ),
        urlLimpia
      ),

      set(
        ref(
          db,
          `marcadores/${uid}/${idLimpio}/audioGithubUrl`
        ),
        urlLimpia
      ),

      set(
        ref(
          db,
          `marcadores/${uid}/${idLimpio}/audioTexto`
        ),
        String(texto || "").trim()
      ),

      set(
        ref(
          db,
          `marcadores/${uid}/${idLimpio}/audioFecha`
        ),
        ahora
      ),

      set(
        ref(
          db,
          `marcadores/${uid}/${idLimpio}/audioOk`
        ),
        true
      )
    ]);

    const actualizado = {
      ...actual,

      audioUrl: urlLimpia,
      audioGithubUrl: urlLimpia,
      audioTexto:
        String(texto || "").trim(),

      audioFecha: ahora,
      audioOk: true
    };

    /*
      Actualizamos la memoria local inmediatamente.
    */
    marcadores[idLimpio] = actualizado;

    /*
      Si estaba editando esta nota, conservamos
      también el audio en la base de edición.
    */
    if (
      window.__editMarcadorId === idLimpio
    ) {
      window.__editMarcadorBase = {
        ...(window.__editMarcadorBase || actual),
        audioUrl: urlLimpia,
        audioGithubUrl: urlLimpia,
        audioTexto:
          String(texto || "").trim(),
        audioFecha: ahora,
        audioOk: true
      };
    }

    /*
      Si la nota ya estaba publicada,
      actualizamos también su audio.
    */
    try {
      await vaSincronizarAudioNotaCompartida(
        idLimpio,
        {
          url: urlLimpia,
          texto,
          fecha: ahora
        }
      );
    } catch (errorCompartidos) {
      console.warn(
        "El audio se guardó en la nota, pero no pude sincronizar Compartidos:",
        errorCompartidos
      );
    }

    const form =
      document.getElementById(
        "formNuevoMarcador"
      );

    const sigueEditando =
      window.__editMarcadorId === idLimpio &&
      form &&
      getComputedStyle(form).display !==
        "none";

    /*
      Si estaba dentro del editor, no lo sacamos
      de la edición. Solamente refrescamos el bloque.
    */
    if (sigueEditando) {
      window
        .vaActualizarControlesAudioEdicionNota
        ?.(idLimpio);
    } else {
      const modal =
        document.getElementById(
          "modalMarcadores"
        );

      if (
        modal?.classList.contains(
          "abierto"
        )
      ) {
        window
          .abrirVistaMarcadorDesdeLista
          ?.(
            idLimpio,
            actualizado?.origen === "abc"
              ? "abc"
              : "biblia"
          );
      }
    }

    if (
      typeof renderPanelMarcadores ===
      "function"
    ) {
      renderPanelMarcadores();
    }

    mostrarToast?.(
      "✅ Audio guardado en la nota"
    );

    return actualizado;
  };

/*
  Quitar el audio de la nota y también
  de su publicación en Compartidos.
*/
window.vaQuitarAudioNota =
  async function(idMarcador) {
    const idLimpio =
      String(idMarcador || "").trim();

    const actual =
      (marcadores || {})[idLimpio];

    if (!uid || !actual) {
      mostrarToast?.(
        "No encontré esta nota."
      );
      return;
    }

    const confirmar = confirm(
      "¿Quitar el audio de esta nota?"
    );

    if (!confirmar) return;

    const campos = [
      "audioUrl",
      "audioGithubUrl",
      "audio",
      "audioTexto",
      "audioFecha",
      "audioOk"
    ];

    try {
      await Promise.all(
        campos.map(campo =>
          remove(
            ref(
              db,
              `marcadores/${uid}/${idLimpio}/${campo}`
            )
          ).catch(() => null)
        )
      );

      const actualizado = {
        ...actual,
        audioUrl: "",
        audioGithubUrl: "",
        audio: "",
        audioTexto: "",
        audioFecha: 0,
        audioOk: false
      };

      marcadores[idLimpio] =
        actualizado;

      if (
        window.__editMarcadorId ===
        idLimpio
      ) {
        window.__editMarcadorBase = {
          ...(window.__editMarcadorBase ||
            actual),

          audioUrl: "",
          audioGithubUrl: "",
          audio: "",
          audioTexto: "",
          audioFecha: 0,
          audioOk: false
        };
      }

      try {
        await vaSincronizarAudioNotaCompartida(
          idLimpio,
          null
        );
      } catch (errorCompartidos) {
        console.warn(
          "No pude quitar el audio de Compartidos:",
          errorCompartidos
        );
      }

      const form =
        document.getElementById(
          "formNuevoMarcador"
        );

      const sigueEditando =
        window.__editMarcadorId ===
          idLimpio &&
        form &&
        getComputedStyle(form).display !==
          "none";

      if (sigueEditando) {
        window
          .vaActualizarControlesAudioEdicionNota
          ?.(idLimpio);
      } else {
        const modal =
          document.getElementById(
            "modalMarcadores"
          );

        if (
          modal?.classList.contains(
            "abierto"
          )
        ) {
          window
            .abrirVistaMarcadorDesdeLista
            ?.(
              idLimpio,
              actualizado?.origen ===
                "abc"
                ? "abc"
                : "biblia"
            );
        }
      }

      if (
        typeof renderPanelMarcadores ===
        "function"
      ) {
        renderPanelMarcadores();
      }

      mostrarToast?.(
        "🗑 Audio quitado de la nota"
      );

    } catch (error) {
      console.error(
        "No pude quitar el audio:",
        error
      );

      alert(
        "No pude quitar el audio."
      );
    }
  };

/*
  Regenera el audio usando lo que actualmente
  está escrito en los campos del editor.
*/
window.abrirAudioNotaDesdeEditor =
  function(idMarcador) {
    const idLimpio =
      String(idMarcador || "").trim();

    const m =
      (marcadores || {})[idLimpio];

    if (!m) {
      mostrarToast?.(
        "No encontré esta nota."
      );
      return;
    }

    const tituloActual =
      document
        .getElementById("marcadorTitulo")
        ?.value
        ?.trim() || m.titulo || "";

    const notaActual =
      document
        .getElementById("marcadorNota")
        ?.value ?? m.nota ?? "";

    const temporal = {
      ...m,
      titulo: tituloActual,
      nota: notaActual
    };

    let textoAudio = "";

    if (
      typeof notaAudioArmarTexto ===
      "function"
    ) {
      textoAudio =
        notaAudioArmarTexto(temporal);
    } else {
      const datos =
        notaShareDatosDesdeMarcador(
          temporal
        );

      textoAudio = [
        datos.titulo || "",
        datos.referencia || "",
        datos.versiculo || "",
        datos.texto || ""
      ]
        .map(x => String(x || "").trim())
        .filter(Boolean)
        .join("\n\n");
    }

    if (!textoAudio) {
      mostrarToast?.(
        "La nota no tiene texto para crear el audio."
      );
      return;
    }

    window.__AUDIO_ORIGEN = "nota";
    window.__AUDIO_NOTA_ID = idLimpio;
    window.__AUDIO_NOTA_TEXTO =
      textoAudio;

    window.__AUDIO_NOTA_URL =
      String(
        m.audioUrl ||
        m.audioGithubUrl ||
        m.audio ||
        ""
      ).trim();

    window.__AUDIO_NOTA_ORIGEN_LISTA =
      m?.origen === "abc"
        ? "abc"
        : "biblia";

    if (
      typeof window.abrirModalAudio !==
      "function"
    ) {
      mostrarToast?.(
        "Todavía no cargó el sistema de audio."
      );
      return;
    }

    window.abrirModalAudio();
  };

/*
  Bloque que aparecerá dentro de Editar nota.
*/
window.vaActualizarControlesAudioEdicionNota =
  function(idMarcador = "") {
    const form =
      document.getElementById(
        "formNuevoMarcador"
      );

    if (!form) return;

    let box =
      document.getElementById(
        "vaNotaAudioEdicion"
      );

    if (!idMarcador) {
      vaFijarAccionesNota();
      if (box) {
        box.innerHTML = "";
        box.style.display = "none";
      }
      return;
    }

    const m =
      (marcadores || {})[idMarcador] ||
      window.__editMarcadorBase;

    if (!m) return;

    if (!box) {
      box =
        document.createElement("div");

      box.id = "vaNotaAudioEdicion";
      box.className =
        "va-nota-audio-edicion";

      const btnGuardar =
        document.getElementById(
          "btnGuardarNuevoMarcador"
        );

      const filaGuardar =
        btnGuardar?.parentElement;

      if (
        filaGuardar?.parentElement
      ) {
        filaGuardar.parentElement
          .insertBefore(
            box,
            filaGuardar
          );
      } else {
        form.appendChild(box);
      }
    }

    const audioUrl =
      String(
        m.audioUrl ||
        m.audioGithubUrl ||
        m.audio ||
        ""
      ).trim();

    const puedeCrearAudio =
      !!window.__ES_ADMIN ||
      !!window.__ES_COLABORADOR;

    box.style.display = "flex";

    box.innerHTML = `
      ${
        audioUrl
          ? `
            <div class="va-nota-audio-edicion-titulo">
              Audio actual de la nota
            </div>

            <audio
              controls
              preload="metadata"
              src="${vaAudioUrlAttr(audioUrl)}"
            ></audio>
          `
          : `
            <div class="va-nota-audio-sin-audio">
              Esta nota todavía no tiene audio.
            </div>
          `
      }

      <div class="va-nota-audio-edicion-botones">

        ${
          puedeCrearAudio
            ? `
              <button
                type="button"
                onclick="abrirAudioNotaDesdeEditor('${idMarcador}')"
              >
                <i class="fa-solid fa-headphones"></i>

                <span>
                  ${
                    audioUrl
                      ? "Regenerar audio"
                      : "Crear audio"
                  }
                </span>
              </button>
            `
            : ``
        }

        ${
          audioUrl
            ? `
              <button
                type="button"
                class="va-audio-quitar"
                onclick="vaQuitarAudioNota('${idMarcador}')"
              >
                <i class="fa-solid fa-trash"></i>
                <span>Quitar audio</span>
              </button>
            `
            : ``
        }

      </div>
    `;
    vaFijarAccionesNota();
  };

window.descargarVistaMarcadorDesdeLista = async function(idMarcador, boton = null) {
  const m = (marcadores || {})[idMarcador];
  if (!m) return;

  if (typeof notaShareDatosDesdeMarcador !== "function" || typeof window.notaDescargarComoImagen !== "function") {
    mostrarToast?.("No está lista la descarga de notas.");
    return;
  }

  const datos = notaShareDatosDesdeMarcador(m);
  await window.notaDescargarComoImagen(datos, `nota_${idMarcador}`, boton);
};

window.abrirVistaMarcadorDesdeLista = function(idMarcador, origenLista = "biblia") {
  const m = (marcadores || window.marcadores || {})[idMarcador];
  if (!m) return;

  const modal = document.getElementById("modalMarcadores");
  const lista = document.getElementById("listaMarcadores");
  const form = document.getElementById("formNuevoMarcador");

  if (!modal || !lista) return;

  if (form) form.style.display = "none";
  lista.style.display = "block";

  modal.style.display = "flex";
  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");

  const datos = notaShareDatosDesdeMarcador(m);

  const fondoNota = String(datos.fondo || "#fff3b0").trim();
  const colorTexto = (typeof colorContraste === "function")
    ? colorContraste(fondoNota)
    : "#000";

  const titulo = marcadorEscapeHTML(datos.titulo || "Nota");
  const fecha = marcadorEscapeHTML(notaShareFechaHora(m.fecha));
  const versiculo = vaNotaHTML(datos.versiculo, datos.versiculoFormato);
  const nota = vaNotaHTML(datos.texto || "", datos.notaFormato);

  const audioUrl =
  String(
    m.audioUrl ||
    m.audioGithubUrl ||
    m.audio ||
    ""
  ).trim();

  const notaVieneDeCompartidos =
    (typeof notaPanelVieneDeCompartidos === "function")
      ? notaPanelVieneDeCompartidos(m)
      : (m?.origen === "compartidos" || !!m?.sourceCompKey);

  const puedeEditarNota = !notaVieneDeCompartidos;
  const puedeUsarAudioNota =
  !!window.__ES_ADMIN ||
  !!window.__ES_COLABORADOR ||
  !!m?.audioUrl;

  lista.innerHTML = `
    <div class="nota-vista-lista">
      <div class="nota-vista-top">
        <button
          type="button"
          class="pm-btn"
          onclick="volverListaMarcadoresDesdeVista('${origenLista}')"
          title="Volver"
        >
          <i class="fa-solid fa-arrow-left"></i>
        </button>

        <div class="nota-vista-titulo">
          <b>${titulo}</b>
          ${referenciasHTML(m, {agruparPorCapitulo: true, lineaUnica: true, unirConY: true})}
        </div>
      </div>

      <div
        class="nota-vista-card"
        style="background:${fondoNota} !important; color:${colorTexto} !important;"
      >
        ${versiculo ? `<div class="nota-vista-versiculo">${versiculo}</div>` : ``}
        ${nota ? `<div class="nota-vista-texto">${nota}</div>` : ``}
      </div>

      ${
        audioUrl
          ? `
            <div class="nota-audio-publicado">
              <audio
                controls
                preload="metadata"
                src="${vaAudioUrlAttr(audioUrl)}"
              ></audio>
            </div>
          `
          : ``
      }

      <div class="nota-vista-acciones">

        ${puedeUsarAudioNota ? `
          <button
            type="button"
            class="pm-btn"
            onclick="abrirAudioNota('${idMarcador}')"
            title="${
              m?.audioUrl
                ? "Escuchar o regenerar audio"
                : "Crear audio"
            }"
          >
            <i class="fa-solid fa-headphones"></i>
          </button>
        ` : ``}
      
        <button type="button" class="pm-btn" onclick="verImagenNotaPanel('${idMarcador}', this)" title="Ver imagen" aria-label="Ver imagen de la nota">
          <i class="fa-solid fa-image"></i>
        </button>
        <button
          type="button"
          class="pm-btn"
          onclick="descargarVistaMarcadorDesdeLista('${idMarcador}', this)"
          title="Descargar imagen"
        >
          <i class="fa-solid fa-download"></i>
        </button>

        <button
          type="button"
          class="pm-btn"
          onclick="abrirCompartirMarcador('${idMarcador}')"
          title="Compartir"
        >
          <i class="fa-solid fa-share-nodes"></i>
        </button>

        ${puedeEditarNota ? `
          <button
            type="button"
            class="pm-btn"
            onclick="editarMarcadorDesdeLista('${idMarcador}')"
            title="Editar"
          >
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
        ` : ``}
      </div>
      ${fecha ? `<div class="va-nota-fecha">${fecha}</div>` : ``}
    </div>
  `;
};

// ================= ✨ RENDER PREVIEW VERSICULOS MARCADOR 📌=================
function renderPreviewVersiculosMarcador() {
  const box = document.getElementById('previewVersiculosMarcador');
  if (!box) return;
  box.__vaEditorVersiculo?.destruir(); box.__vaEditorVersiculo = null;
  const form = document.getElementById('formNuevoMarcador');
  const contexto = window.getMarcadorCtx ? window.getMarcadorCtx() : {origen: 'biblia'};
  if (!form || getComputedStyle(form).display === 'none' || creandoNotaLibre || contexto.origen === 'abc') {
    box.replaceChildren(); return;
  }
  const base = window.__editMarcadorBase || null, items = getItemsMarcadorParaForm(base);
  if (!items.length) { box.replaceChildren(); return; }
  const referencia = document.createElement('div'); referencia.className = 'marcador-preview-ref';
  referencia.textContent = referenciaMarcadorEnOrden(items);
  const texto = document.createElement('div'); texto.className = 'marcador-preview-textos va-nota-versiculos';
  box.replaceChildren(referencia, texto);
  const input = document.getElementById('marcadorNota');
  if (!input?.__vaNotaToolbar) vaCargarEditorNota(base || {nota: input?.value || ''});
  const contenido = String(base?.textoVersiculo || base?.textoBiblico || textoVersiculosMarcadorPlano(items));
  const estilos = vaFormatoVersiculoGuardado(contenido, input?.__vaVersiculoFormato);
  box.__vaEditorVersiculo = vaMontarEditorNota(texto, input.__vaNotaToolbar, {
    texto: contenido, formato: estilos, soloFormato: true, label: 'Versículos de la nota'
  }, estado => { input.__vaVersiculoFormato = estado.formato; });
}

// ================= ✨ Abrir Form Nuevo Marcador 📌=================
window.abrirFormNuevoMarcador = () => {
  window.setMarcadorCtx("biblia");

  const lista = document.getElementById("listaMarcadores");
  const form = document.getElementById("formNuevoMarcador");
  const info = document.getElementById("infoMarcadorNuevo");
  const chkKeep = document.getElementById("marcadorKeep");
  const txtKeep = document.getElementById("txtMarcadorKeep");

  if (!lista || !form || !info) return;

  const base = window.__editMarcadorBase || null;
  const items = getItemsMarcadorParaForm(base);
  const esLibre = creandoNotaLibre || (!!base && !items.length);

  if (esLibre) {
    info.textContent = `🗒 Nota (sin versículo) · ${new Date().toLocaleDateString("es-AR")}`;

    if (chkKeep) chkKeep.checked = !!(base?.destacada || base?.keep);
    if (txtKeep) txtKeep.textContent = "⭐ Destacar nota";

  } else {
    const refTxt = referenciaMarcadorEnOrden(items);

    const hoy = new Date().toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });

    info.textContent = `📌 ${refTxt} · ${hoy}`;

    if (chkKeep) chkKeep.checked = !!base?.keep;
    if (txtKeep) txtKeep.textContent = "📌 Mantener resaltado";
  }

  if (!window.__editMarcadorId) {
    const inputTitulo = document.getElementById("marcadorTitulo");
    const inputNota = document.getElementById("marcadorNota");

    if (inputTitulo) inputTitulo.value = "";
    if (inputNota) inputNota.value = "";

    syncMarcadorColorUI(colorActual || "#fff3b0");

    if (chkKeep) chkKeep.checked = true;
  }

  lista.style.display = "none";
  form.style.display = "block";

vaCargarEditorNota(base || {nota: ""});
renderPreviewVersiculosMarcador();

window
  .vaActualizarControlesAudioEdicionNota
  ?.(
    window.__editMarcadorId || ""
  );
};

// ================= ❌ Cancelar Nuevo Marcador 📌=================
window.cancelarNuevoMarcador = () => {
  // cerrar modal marcadores y volver a lista
  const modal = document.getElementById("modalMarcadores");
  const form = document.getElementById("formNuevoMarcador");
  const lista = document.getElementById("listaMarcadores");

  window.__editMarcadorId = null;
  window.__editMarcadorBase = null;
  creandoNotaLibre = false;

  if (form) form.style.display = "none";
  if (lista) lista.style.display = "block";

  // ✅ si estoy en Panel (seccion-panel visible) NO dejo modo marcador prendido
  const seccionPanel = document.getElementById("seccion-panel");
  const estoyEnPanel = seccionPanel && seccionPanel.style.display !== "none";
  if (estoyEnPanel) {
    salirModoMarcadorLimpio();
  }

  // ✅ SI ESTOY EN ABC → volver a modo normal (sin marcador)
  try {
    const ctx = (typeof window.getMarcadorCtx === "function")
      ? window.getMarcadorCtx()
      : { origen: "biblia" };

    const secIglesia = document.getElementById("seccion-iglesia");
    const subABC = document.getElementById("iglesia-abc");

    const estoyEnABC =
      !!(secIglesia && secIglesia.style.display !== "none" &&
         subABC && subABC.style.display !== "none");

    if (estoyEnABC && ctx.origen === "abc") {

      window.__abcEditMarcadorId = null;

      // volver contexto normal
      if (typeof window.setMarcadorCtx === "function") {
        window.setMarcadorCtx("biblia");
      }

      // resetear modo marcador
      if (typeof abcResetModoMarcador === "function") {
        abcResetModoMarcador();
      }

      // reconstruir UI ABC
      if (typeof abcAplicarUIAccionesPorModo === "function") {
        abcAplicarUIAccionesPorModo();
      }

      if (typeof abcHabilitarCheckUI === "function") {
        abcHabilitarCheckUI();
      }

      if (typeof abcMarcarSeleccionUI === "function") {
        abcMarcarSeleccionUI();
      }

      return;
    }

  } catch(e) {}

};

// ================= ✨ Guardar Nuevo Marcador 📌=================
let vaGuardandoNota = false;
async function guardarNuevoMarcador() {
  if (vaGuardandoNota) return;
  vaGuardandoNota = true;
  try {
    if (!uid) {
      window.abrirLoginParaGuardarMiPanel();
      return;
    }

    const titulo = (document.getElementById("marcadorTitulo")?.value || "").trim();
    const nota = document.getElementById("marcadorNota")?.value || "";
    const notaFormato = vaFormatoNotaActual();
    const versiculoFormato = vaFormatoVersiculoNotaActual();
    const color = document.getElementById("marcadorColor")?.value || "#fff3b0";
    const keep = !!document.getElementById("marcadorKeep")?.checked;
    const destacada = creandoNotaLibre ? keep : false;

    if (!titulo) {
      mostrarToast("Poné un título 🙏");
      return;
    }

    const editId = window.__editMarcadorId || null;
    const base = window.__editMarcadorBase || null;
    const esNotaLibre = !!creandoNotaLibre;

    const itemsMarcador = esNotaLibre
      ? []
      : getItemsMarcadorParaForm(base);

    if (!creandoNotaLibre && itemsMarcador.length === 0) {
      mostrarToast("Seleccioná al menos 1 versículo 📌");
      return;
    }

    if (!nota.trim() && !itemsMarcador.length) {
      mostrarToast("Escribí una nota o seleccioná versículos para guardarla.");
      document.getElementById("vaTextoNota")?.focus();
      return;
    }

    const primero = itemsMarcador[0] || null;

    const libro = esNotaLibre ? "" : (primero?.Libro || "");
    const capitulo = esNotaLibre ? 0 : Number(primero?.Capitulo || 0);

const versiculosDetalle = itemsMarcador.map(it => {
  const idItem = it.id || `${it.Libro}_${it.Capitulo}_${it.Versiculo}`;

  return {
    id: idItem,
    libro: it.Libro,
    capitulo: Number(it.Capitulo),
    versiculo: Number(it.Versiculo)
  };
});

    const seleccionOrdenFinal = itemsMarcador.map(it =>
      it.id || `${it.Libro}_${it.Capitulo}_${it.Versiculo}`
    );

    // ✅ Compatibilidad con el sistema viejo:
    // dejamos en versiculos solo los del primer libro/capítulo.
    // La referencia completa queda en ref y el orden real en versiculosDetalle.
    const versiculos = itemsMarcador
      .filter(it =>
        it.Libro === libro &&
        Number(it.Capitulo) === Number(capitulo)
      )
      .map(it => Number(it.Versiculo))
      .filter(n => !isNaN(n));

    const refCompleta = esNotaLibre
      ? ""
      : referenciaMarcadorEnOrden(itemsMarcador);

    const textoVersiculoCompleto = esNotaLibre
      ? ""
      : (document.getElementById("previewVersiculosMarcador")?.__vaEditorVersiculo?.leer().texto || textoVersiculosMarcadorPlano(itemsMarcador));

const audioAnterior =
  editId
    ? (
        (marcadores || {})[editId] ||
        base ||
        {}
      )
    : {};

const audioUrlAnterior =
  String(
    audioAnterior.audioUrl ||
    audioAnterior.audioGithubUrl ||
    audioAnterior.audio ||
    ""
  ).trim();
    
    const data = {
      ...audioAnterior,
      tipo: "nota",
      titulo,
      nota,
      notaFormato,
      versiculoFormato,
      color,
      keep: creandoNotaLibre ? false : keep,
      destacada,

      // compatibilidad vieja
      libro,
      capitulo,
      versiculos,

      // ✅ nuevo sistema ordenado
      versiculosDetalle,
      seleccionOrden: seleccionOrdenFinal,
      ref: refCompleta,
textoVersiculo: textoVersiculoCompleto,

// Conserva el audio cuando se edita la nota.
audioUrl: audioUrlAnterior,
audioGithubUrl: audioUrlAnterior,
audio: audioUrlAnterior,

audioTexto:
  String(
    audioAnterior.audioTexto || ""
  ).trim(),

audioFecha:
  Number(
    audioAnterior.audioFecha || 0
  ),

audioOk: !!audioUrlAnterior,

fecha: Date.now()
    };

    const id = editId || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    const ruta = `marcadores/${uid}/${id}`;

await set(
  ref(db, ruta),
  data
);

/*
  La guardamos también en memoria inmediatamente,
  porque el modal de audio la necesitará antes
  de que Firebase vuelva a responder.
*/
marcadores[id] = {
  id,
  ...data
};
renderPanelMarcadores();
renderListaMarcadores();

limpiarSeleccionMarcadorCompleta();
    creandoNotaLibre = false;
    ultimoMarcadorAplicado = data.keep ? data : null;

    window.__editMarcadorId = null;
    window.__editMarcadorBase = null;

    cerrarMarcadores();

    mostrarToast(editId ? "✅ Marcador actualizado" : "✅ Marcador guardado");
    mostrarTexto();
    refrescarBotonGuardarMarcador();

    if (typeof salirModoMarcadorLimpio === "function") {
      salirModoMarcadorLimpio();
    } else {
      modoMarcador = false;
      limpiarSeleccionMarcadorCompleta();
      document.body.classList.remove("modo-marcador");

      const btnPin = document.getElementById("btnModoMarcadorBarra");
      if (btnPin) btnPin.classList.remove("activo");

      const banner = document.getElementById("bannerModoMarcador");
      if (banner) banner.style.display = "none";

      aplicarUIAccionesPorModo();
      refrescarBotonGuardarMarcador();
      renderPreviewVersiculosMarcador();
      mostrarTexto();
    }

    /*
      Nota nueva:
      NO saltamos automáticamente al generador de audio.

      Si puede generar audio, volvemos a abrir la nota recién guardada
      dentro del mismo editor. Ahí queda el botón "Crear audio",
      igual que cuando editás una nota existente.
    */
    if (
      !editId &&
      (
        window.__ES_ADMIN ||
        window.__ES_COLABORADOR
      )
    ) {
      setTimeout(() => {
        try {
          window.abrirMarcadores?.();

          setTimeout(() => {
            window.editarMarcadorDesdeLista?.(id);
          }, 0);
        } catch (e) {
          console.warn(
            "No pude volver a abrir la nota recién guardada:",
            e
          );
        }
      }, 120);
    }

  } catch (e) {
    console.error("❌ Error guardando marcador:", e);

    const msg = String(e?.message || "");
    const code = String(e?.code || "");

    if (msg.includes("PERMISSION_DENIED") || code.includes("permission-denied")) {
      mostrarToast("⛔ No tenés permiso para guardar (reglas Firebase)");
    } else {
      mostrarToast("❌ No se pudo guardar el marcador");
    }
  } finally {
    vaGuardandoNota = false;
  }
}

// ================= ✨ Abrir Marcador 📌=================
window.abrirMarcador = async (idMarcador) => {
  if (!bibliaData.length && !await cargarDatosBiblia()) return;
  const m = (marcadores || {})[idMarcador];
  if (!m) return;

  const items = itemsMarcadorDesdeData(m);
  const primero = items[0];

  if (!primero) return;

  libroSel.value = primero.Libro;
  cargarCapitulos();
  capSel.value = primero.Capitulo;
  mostrarTexto();

  ultimoMarcadorAplicado = m.keep ? m : null;

  cerrarMarcadores();
  setTimeout(mostrarTexto, 50);

  const idV = `${primero.Libro}_${primero.Capitulo}_${primero.Versiculo}`;

  setTimeout(() => {
    const el = document.querySelector(`.versiculo[data-id="${CSS.escape(idV)}"]`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 120);
};

// ================= ✨ Refrescar Botones Marcador (✅ y 📁) 📌=================
function refrescarBotonGuardarMarcador() {
  const btnGuardar = document.getElementById("btnGuardarMarcador");
  const btnLista = document.getElementById("btnListaMarcadores");

  if (!btnGuardar) return;

  const haySeleccion = getIdsMarcadorEnOrden().length > 0;

  btnGuardar.innerHTML = `
    <i class="fa-solid fa-circle-check"></i>
    <span>Abrir Nota</span>
  `;

  btnGuardar.setAttribute("aria-label", "Abrir nota");

  btnGuardar.style.display = (modoMarcador && haySeleccion) ? "inline-flex" : "none";
  btnGuardar.disabled = !haySeleccion;
  btnGuardar.style.opacity = haySeleccion ? "1" : "0.4";

  if (btnLista) {
    btnLista.style.display = modoMarcador ? "none" : "inline-flex";
  }

  aplicarUIAccionesPorModo();
}

// ================= ✨ Guardar Marcador Rapido 📌 (abre formulario directo)=================
window.guardarMarcadorRapido = () => {
  if (!uid) {
    window.abrirLoginParaGuardarMiPanel();
    return;
  }
  if (!modoMarcador) return;

  const seleccion = Object.keys(seleccionMarcador || {});
  if (seleccion.length === 0) {
    mostrarToast("Seleccioná al menos 1 versículo 📌");
    return;
  }

  // ✅ Abrir modal
  abrirMarcadores();

  // ✅ Pasar directo al formulario
  setTimeout(() => {
    abrirFormNuevoMarcador();
  }, 0);
};

// ================= 🔺RENDER PANEL MARCADORES con orden: fecha o libro/capítulo 📌===================
// (dejá donde ya esté esto en tu archivo)
let ordenMarcadores = "fecha"; // "fecha" | "biblia"

// (dejá estas)
let modoEliminarMarcadores = false;
let seleccionEliminarMarcadores = {}; // {id:true}

// (agregá esta si no existe en otro lado)
let filtroNotasPanel = "todas"; // "todas" | "con" | "sin" | "abc"
let menuFiltroNotasPanelAbierto = false;

/*
  Búsqueda de Mi Panel > Notas.
  Usa el mismo criterio que el listado de Marcadores:
  libro y referencia bíblica.
*/
let busquedaNotasPanelLibro = "";

function aplicarFiltroNotasPanelLibro() {
  const panel =
    document.getElementById("panel-marcadores");

  if (!panel) return;

  const busqueda =
    marcadoresNormalizarBusqueda(
      busquedaNotasPanelLibro
    );

  const cards = Array.from(
    panel.querySelectorAll(
      ".card-marcador[data-panel-nota-libro]"
    )
  );

  let visibles = 0;

  cards.forEach(card => {
    const libroYReferencia =
      String(
        card.dataset.panelNotaLibro || ""
      );

    const mostrar =
      !busqueda ||
      libroYReferencia.includes(busqueda);

    card.style.display =
      mostrar ? "" : "none";

    if (mostrar) visibles++;
  });

  const mensaje =
    document.getElementById(
      "panelNotasSinResultadoBusqueda"
    );

  if (mensaje) {
    mensaje.style.display =
      busqueda &&
      cards.length > 0 &&
      visibles === 0
        ? "block"
        : "none";
  }
}

window.filtrarNotasPanelPorLibro =
  function(valor = "") {
    busquedaNotasPanelLibro =
      String(valor || "");

    /*
      No reconstruimos todo el panel mientras escribe.
      Solo ocultamos o mostramos las cards.
    */
    aplicarFiltroNotasPanelLibro();
  };


// ================= ✨ MI PANEL > RESALTADOS =================
function asegurarPanelResaltadosUI() {
  const seccionPanel =
    document.getElementById("seccion-panel");

  if (!seccionPanel) return;

  const tabs =
    seccionPanel.querySelector(".panel-tabs");

  if (tabs) {
    let btnResaltados =
      tabs.querySelector(
        '[data-panel-tab="resaltados"]'
      );

    if (!btnResaltados) {
      btnResaltados =
        document.createElement("button");

      btnResaltados.type = "button";
      btnResaltados.dataset.panelTab =
        "resaltados";
      btnResaltados.setAttribute(
        "onclick",
        "mostrarSeccion('resaltados')"
      );
      btnResaltados.innerHTML = `
        <i class="fa-solid fa-highlighter"></i>
        <span>Resaltados</span>
      `;

      const btnNotas =
        Array.from(
          tabs.querySelectorAll("button")
        ).find(btn =>
          String(
            btn.getAttribute("onclick") || ""
          ).includes(
            "mostrarSeccion('marcadores')"
          ) ||
          String(
            btn.getAttribute("onclick") || ""
          ).includes(
            'mostrarSeccion("marcadores")'
          )
        );

      if (btnNotas?.nextSibling) {
        tabs.insertBefore(
          btnResaltados,
          btnNotas.nextSibling
        );
      } else {
        tabs.appendChild(btnResaltados);
      }
    }
  }

  let panelResaltados =
    document.getElementById(
      "panel-resaltados"
    );

  if (!panelResaltados) {
    panelResaltados =
      document.createElement("div");

    panelResaltados.id =
      "panel-resaltados";
    panelResaltados.className =
      "panel-seccion";
    panelResaltados.style.display =
      "none";

    const panelNotas =
      document.getElementById(
        "panel-marcadores"
      );

    if (panelNotas?.parentElement) {
      panelNotas.insertAdjacentElement(
        "afterend",
        panelResaltados
      );
    } else {
      seccionPanel.appendChild(
        panelResaltados
      );
    }
  }
}

function renderPanelResaltados() {
  vaEstiloFuenteUsuario();
  asegurarPanelResaltadosUI();

  const panel =
    document.getElementById(
      "panel-resaltados"
    );

  if (!panel) return;

  const ordenBiblia =
    new Map(
      (bibliaData || []).map((v, i) => [
        `${v.Libro}_${v.Capitulo}_${v.Versiculo}`,
        i
      ])
    );

  const items =
    Object.entries(marcados || {})
      .map(([id, data]) => {
        const pos =
          parsearIdResaltadoBiblia(id);

        if (!pos) return null;

        const v =
          obtenerVersiculoResaltadoPorId(
            id
          );

        return {
          id,
          color:
            data?.color || "#fff3b0",
          libro: pos.libro,
          capitulo: pos.capitulo,
          versiculo: pos.versiculo,
          texto: v
            ? String(
                getTextoVersiculo(v) || ""
              ).trim()
            : "",
          orden:
            ordenBiblia.has(id)
              ? Number(
                  ordenBiblia.get(id)
                )
              : Number.MAX_SAFE_INTEGER
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        if (a.orden !== b.orden) {
          return a.orden - b.orden;
        }

        const porLibro =
          a.libro.localeCompare(
            b.libro,
            "es",
            {
              numeric: true,
              sensitivity: "base"
            }
          );

        if (porLibro) return porLibro;
        if (a.capitulo !== b.capitulo) {
          return a.capitulo - b.capitulo;
        }

        return a.versiculo - b.versiculo;
      });

  const palabras=vaSubrayadosPalabra();
  panel.innerHTML = `
    <div class="panel-marcadores-bar">
      <div class="pm-left">
        <div class="pm-left-top">
          <b class="pm-titulo-panel">
            <i class="fa-solid fa-highlighter"></i>
            <span>Resaltados</span>
          </b>
        </div>

        <div
          class="pm-sub muted"
          style="font-size:12px; margin-top:2px;"
        >
          ${items.length || !palabras.length ? `${items.length} ${items.length === 1 ? "versículo resaltado" : "versículos resaltados"}` : ""}
          ${palabras.length ? `${items.length ? " · " : ""}${palabras.length} ${palabras.length === 1 ? "palabra subrayada" : "palabras subrayadas"}` : ""}
        </div>
      </div>
    </div>

    ${
      items.length
        ? items.map(item => {
            const fondo =
              item.color || "#fff3b0";

            const colorTexto =
              typeof colorContraste ===
              "function"
                ? colorContraste(fondo)
                : "#000";

            const idSeguro =
              String(item.id || "")
                .replace(/\\/g, "\\\\")
                .replace(/'/g, "\\'");

            const refTxt =
              marcadorEscapeHTML(
                `${item.libro} ${item.capitulo}:${item.versiculo}`
              );

            const texto =
              marcadorEscapeHTML(
                item.texto || ""
              );

            return `
              <div
                class="card-marcador"
                style="
                  background:${fondo} !important;
                  color:${colorTexto} !important;
                  border:1px solid rgba(0,0,0,.10);
                "
              >
                <div
                  style="
                    display:flex;
                    justify-content:space-between;
                    gap:10px;
                    align-items:center;
                  "
                >
                  <div style="min-width:0; flex:1 1 auto;">
                    <b>${refTxt}</b>
                  </div>

                  <button
                    type="button"
                    class="pm-btn"
                    onclick="abrirResaltadoDesdePanel('${idSeguro}')"
                    title="Volver a este versículo"
                    aria-label="Volver a este versículo"
                  >
                    <i class="fa-solid fa-reply"></i>
                  </button>
                </div>

                ${
                  texto
                    ? `
                      <div
                        class="nota va-texto-usuario"
                        style="
                          margin-top:8px;
                          background:rgba(255,255,255,.38);
                          color:inherit;
                        "
                      >${texto}</div>
                    `
                    : ``
                }
              </div>
            `;
          }).join("")
        : `
          <p style="opacity:.75;">
            ${palabras.length ? "" : "Todavía no guardaste resaltados."}
          </p>
        `
    }
  `;
  vaRenderSubrayadosPalabra(panel,palabras);
}

window.abrirResaltadoDesdePanel =
  function(id = "") {
    if (!id) return;

    try {
      irA("biblia");
    } catch (e) {
      try {
        forzarSeccionActiva(
          "biblia"
        );
      } catch (_) {}
    }

    setTimeout(() => {
      window
        .abrirResaltadoDesdeLista
        ?.(id);
    }, 0);
  };

const notasPanelContraidas = new Map();
let comprimirNotasPanel = false;

function notaPanelContraida(id) {
  return notasPanelContraidas.get(`${uid}:${id}`) ?? comprimirNotasPanel;
}

function actualizarCompresionNotasPanel() {
  const panel = document.getElementById('panel-marcadores');
  if (!panel) return;
  for (const contenido of panel.querySelectorAll('[data-nota-personal]')) {
    const contraida = notaPanelContraida(contenido.dataset.notaPersonal);
    contenido.hidden = contraida;
    const boton = contenido.closest('.card-marcador').querySelector('[data-comprimir-nota]');
    boton.setAttribute('aria-expanded', String(!contraida));
    boton.title = contraida ? 'Desplegar nota' : 'Comprimir nota';
    boton.setAttribute('aria-label', boton.title);
    boton.querySelector('i').className = contraida ? 'fa-solid fa-caret-down' : 'fa-solid fa-caret-up';
  }
  const general = panel.querySelector('[data-comprimir-notas]');
  if (general) {
    const hayDesplegada = [...panel.querySelectorAll('[data-nota-personal]')].some(el => !el.hidden);
    general.setAttribute('aria-expanded', String(hayDesplegada));
    const label = hayDesplegada ? 'Comprimir todas las notas' : 'Desplegar todas las notas';
    general.title = label;
    general.setAttribute('aria-label', label);
    general.querySelector('i').className = hayDesplegada ? 'fa-solid fa-caret-up' : 'fa-solid fa-caret-down';
  }
}

function enlazarCompresionNotasPanel(panel) {
  panel.querySelector('[data-comprimir-notas]')?.addEventListener('click', () => {
    comprimirNotasPanel = [...panel.querySelectorAll('[data-nota-personal]')].some(el => !el.hidden);
    notasPanelContraidas.clear();
    actualizarCompresionNotasPanel();
  });
  for (const boton of panel.querySelectorAll('[data-comprimir-nota]')) {
    boton.onclick = () => {
      const id = boton.dataset.comprimirNota;
      notasPanelContraidas.set(`${uid}:${id}`, !notaPanelContraida(id));
      actualizarCompresionNotasPanel();
    };
  }
  actualizarCompresionNotasPanel();
}

function renderPanelMarcadores() {
  vaEstiloFuenteUsuario();
  const panel = document.getElementById("panel-marcadores");
  if (!panel) return;

  const items = Object.entries(marcadores || {}).map(([id, m]) => ({ ...m, id }));

  const ordenados = items.sort((a, b) => (b.fecha || 0) - (a.fecha || 0));

  const filtrados = ordenados.filter(m => {
    if (["itemPalabra", "formatoPalabra"].includes(m?.tipo)) return false;
    if (!vaEsNotaGuardada(m)) return false;

    const esABC = (m?.origen === "abc");
    const cantVers = referenciasDePublicacion(m).length;

    if (filtroNotasPanel === "todas") return true;
    if (filtroNotasPanel === "abc") return esABC;
    if (filtroNotasPanel === "con") return !esABC && cantVers > 0;
    if (filtroNotasPanel === "sin") return !esABC && cantVers === 0;

    return true;
  });

  const cantSel = Object.keys(seleccionEliminarMarcadores || {}).length;

const tituloPanel =
  filtroNotasPanel === "todas"
    ? `
      <i class="fa-solid fa-rectangle-list"></i>
      <span>Todas las notas</span>
    `
    : filtroNotasPanel === "con"
      ? "📌 Notas de Biblia"
      : filtroNotasPanel === "sin"
        ? "🗒 Notas libres"
        : "🎓 Notas ABC";

  const filtroActualIcono =
    filtroNotasPanel === "todas"
      ? `<i class="fa-solid fa-list-check"></i>`
      : filtroNotasPanel === "con"
        ? `<i class="fa-solid fa-thumbtack"></i>`
        : filtroNotasPanel === "sin"
          ? `<i class="fa-solid fa-sheet-plastic"></i>`
          : `<i class="fa-solid fa-graduation-cap"></i>`;

  panel.innerHTML = `
<div class="panel-marcadores-bar">
  <div class="pm-left">

    <div class="pm-left-top">
      <b class="pm-titulo-panel">
        ${tituloPanel}
      </b>

      <label
        class="panel-notas-busqueda-wrap"
        title="Buscar por libro"
      >
        <i class="fa-solid fa-magnifying-glass"></i>

        <input
          id="buscarNotasPanelLibro"
          type="search"
          placeholder="Libro..."
          autocomplete="off"
          aria-label="Buscar notas por libro"
          value="${marcadorEscapeHTML(busquedaNotasPanelLibro)}"
          oninput="filtrarNotasPanelPorLibro(this.value)"
        >
      </label>
    </div>

    <div
      class="pm-sub muted"
      style="font-size:12px; margin-top:2px;"
    >
      orden: más recientes primero
    </div>
  </div>

  <div class="pm-right" style="position:relative;">
        ${filtrados.some(m => String(m.nota || '').trim()) ? `
          <button type="button" class="pm-btn" data-comprimir-notas title="Comprimir todas las notas" aria-label="Comprimir todas las notas">
            <i class="fa-solid fa-caret-up" aria-hidden="true"></i>
          </button>` : ''}
        <button type="button" class="pm-btn" onclick="abrirNotaLibre()" title="Agregar nota">
          <i class="fa-solid fa-square-plus"></i>
        </button>

        <button type="button" class="pm-btn" onclick="toggleMenuFiltroNotasPanel()" title="Filtrar notas">
          ${filtroActualIcono}
        </button>

        <button type="button" class="pm-btn" onclick="toggleModoEliminarMarcadores()" title="Eliminar">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    </div>

    ${menuFiltroNotasPanelAbierto ? `
      <div style="display:flex; gap:16px; justify-content:flex-end; align-items:flex-start; margin:-4px 0 12px 0; flex-wrap:wrap;">
        <button type="button" class="pm-filter-chip" onclick="setFiltroNotasPanel('todas')" title="Todas">
          <span class="pm-filter-icon ${filtroNotasPanel === "todas" ? "activo" : ""}">
            <i class="fa-solid fa-list-check"></i>
          </span>
          <span class="pm-filter-label">Todas</span>
        </button>

        <button type="button" class="pm-filter-chip" onclick="setFiltroNotasPanel('con')" title="Biblia">
          <span class="pm-filter-icon ${filtroNotasPanel === "con" ? "activo" : ""}">
            <i class="fa-solid fa-thumbtack"></i>
          </span>
          <span class="pm-filter-label">Biblia</span>
        </button>

        <button type="button" class="pm-filter-chip" onclick="setFiltroNotasPanel('sin')" title="Libres">
          <span class="pm-filter-icon ${filtroNotasPanel === "sin" ? "activo" : ""}">
            <i class="fa-solid fa-sheet-plastic"></i>
          </span>
          <span class="pm-filter-label">Libres</span>
        </button>

        <button type="button" class="pm-filter-chip" onclick="setFiltroNotasPanel('abc')" title="ABC">
          <span class="pm-filter-icon ${filtroNotasPanel === "abc" ? "activo" : ""}">
            <i class="fa-solid fa-graduation-cap"></i>
          </span>
          <span class="pm-filter-label">ABC</span>
        </button>
      </div>
    ` : ``}

    ${modoEliminarMarcadores && cantSel > 0 ? `
      <div style="display:flex; justify-content:flex-end; margin-bottom:10px;">
        <button type="button" onclick="confirmarEliminarMarcadores()"
          style="border:none; border-radius:999px; padding:10px 14px; cursor:pointer; background:#d9534f; color:#fff;">
          Eliminar (${cantSel})
        </button>
      </div>
    ` : ``}

    ${filtrados.length ? filtrados.map(m => {
      const fechaTxt = m.fecha ? new Date(m.fecha).toLocaleString("es-AR") : "";

      const checked = !!(seleccionEliminarMarcadores && seleccionEliminarMarcadores[m.id]);

      let textoVers = "";
      let textoABC = "";

      if (m?.origen === "abc") {
        textoABC = String(m?.abcTexto || "").trim();
      }

const textoGuardado = String(m.textoVersiculo || m.textoBiblico || "");

      if (textoGuardado.trim()) {
        textoVers = textoGuardado;
      } else {
        const items = itemsMarcadorDesdeData(m);

        const partes = items.map(it => {
          const vv = bibliaData.find(x =>
            x.Libro === it.Libro &&
            Number(x.Capitulo) === Number(it.Capitulo) &&
            Number(x.Versiculo) === Number(it.Versiculo)
          );

          return vv ? getTextoVersiculo(vv) : "";
        }).filter(Boolean);

        if (partes.length) textoVers = partes.join(" ");
      }

      const bgDestacada = (m.destacada || m.keep) ? (m.color || "#fff3b0") : "";
      const colorTextoDestacada = bgDestacada ? colorContraste(bgDestacada) : "";

      const notaVieneDeCompartidos =
  m?.origen === "compartidos" ||
  !!m?.sourceCompKey;

const notaEstaPublicadaEnCompartidos =
  !notaVieneDeCompartidos &&
  !!notasCompartidasPanel[m.id];

      const puedeEditarNota = !notaVieneDeCompartidos;

const audioUrl =
  String(
    m.audioUrl ||
    m.audioGithubUrl ||
    m.audio ||
    ""
  ).trim();

/*
  Texto utilizado únicamente por la lupa.
  Igual que en Marcadores:
  busca por libro y referencia.
*/
const libroBusquedaPanel =
  marcadorEscapeHTML(
    marcadoresNormalizarBusqueda(
      `${m.libro || ""} ${m.ref || ""}`
    )
  );

return `
<div
  class="card-marcador"
  data-panel-nota-libro="${libroBusquedaPanel}"
  style="${bgDestacada ? `background:${bgDestacada} !important; color:${colorTextoDestacada} !important; border:1px solid rgba(0,0,0,.10);` : ""}"
>
          <div class="va-nota-cabecera">
            <div class="va-nota-titulo-citas">
              <b>${m.destacada ? "⭐ " : ""}${marcadorEscapeHTML(m.titulo || "Nota")}</b>
              ${referenciasHTML(m, {agruparPorCapitulo: true, lineaUnica: true, unirConY: true})}
            </div>

            <div style="display:flex; gap:8px; align-items:center;">
              ${m.nota ? `<button type="button" class="pm-btn" data-comprimir-nota="${marcadorEscapeHTML(m.id)}"
                title="Comprimir nota" aria-label="Comprimir nota"><i class="fa-solid fa-caret-up" aria-hidden="true"></i></button>` : ''}
              ${modoEliminarMarcadores ? `
                <input type="checkbox" ${checked ? "checked":""}
                  onchange="toggleSeleccionEliminarMarcador('${m.id}', this.checked)">
              ` : `
                ${(((m.versiculos || []).length > 0) || m?.origen === "abc") ? `
                  <button type="button" class="pm-btn" onclick="abrirMarcadorDesdePanel('${m.id}')" title="Volver">
                    <i class="fa-solid fa-reply"></i>
                  </button>
                ` : ""}

               ${puedeEditarNota ? `
  <button type="button" class="pm-btn" onclick="editarMarcadorEnPanel('${m.id}')" title="Editar">
    <i class="fa-solid fa-pen-to-square"></i>
  </button>
` : ``}

<button type="button" class="pm-btn" onclick="verImagenNotaPanel('${m.id}', this)" title="Ver imagen" aria-label="Ver imagen de la nota"><i class="fa-solid fa-image"></i></button>
<button type="button"
  class="pm-btn pm-share-main ${notaEstaPublicadaEnCompartidos ? "pm-btn-compartido" : ""}"
  onclick="abrirCompartirMarcador('${m.id}')"
  title="${notaEstaPublicadaEnCompartidos ? "Ya publicada en Compartidos · tocar para compartir nuevamente" : "Compartir"}">
  
  <span class="pm-share-icon-wrap">
    <i class="fa-solid fa-share-nodes"></i>

    ${notaEstaPublicadaEnCompartidos ? `
      <span class="pm-share-mini-check">
        <i class="fa-solid fa-check"></i>
      </span>
    ` : ``}
  </span>
</button>
              `}
            </div>
          </div>

          ${textoVers ? `<div class="nota preview-versiculos-marcador" style="margin-top:8px;">${vaNotaHTML(textoVers, vaFormatoVersiculoGuardado(textoVers, m.versiculoFormato))}</div>` : ""}
          ${(!textoVers && textoABC) ? `<div class="nota preview-versiculos-marcador" style="margin-top:8px;">${textoABC}</div>` : ""}
${m.nota ? `<div class="nota va-nota-personal" data-nota-personal="${marcadorEscapeHTML(m.id)}">${vaNotaPersonalHTML(m.nota, m.notaFormato)}</div>` : ""}

${
  audioUrl
    ? `
      <div class="nota-audio-publicado">
        <audio
          controls
          preload="metadata"
          src="${vaAudioUrlAttr(audioUrl)}"
        ></audio>
      </div>
    `
    : ``
}
<div class="va-nota-fecha">${marcadorEscapeHTML(fechaTxt)}</div>
</div>
      `;
}).join("") : `<p style="opacity:.75">Todavía no tenés notas para este filtro.</p>`}

    ${
      filtrados.length
        ? `
          <p
            id="panelNotasSinResultadoBusqueda"
            style="
              display:none;
              opacity:.75;
              text-align:center;
              padding:12px;
            "
          >
            No encontré notas de ese libro.
          </p>
        `
        : ``
    }
  `;

  enlazarCompresionNotasPanel(panel);

  /*
    Se vuelve a aplicar cuando cambiás entre:
    Todas / Biblia / Libres / ABC.
  */
  requestAnimationFrame(() => {
    aplicarFiltroNotasPanelLibro();
  });
}

window.toggleMenuFiltroNotasPanel = () => {
  menuFiltroNotasPanelAbierto = !menuFiltroNotasPanelAbierto;
  renderPanelMarcadores();
};

window.setFiltroNotasPanel = (filtro) => {
  filtroNotasPanel = filtro || "todas";
  menuFiltroNotasPanelAbierto = false;
  renderPanelMarcadores();
};

// ================= TOGGLES PANEL (iconos tipo sol/luna) =================
window.toggleOrdenMarcadoresPanel = () => {
  ordenMarcadores = (ordenMarcadores === "fecha") ? "biblia" : "fecha";
  renderPanelMarcadores();
};

window.abrirMarcadorDesdePanel = (idMarcador) => {
  const m = (marcadores || {})[idMarcador];
  if (!m) return;

  const esNotaLibre = !referenciasDePublicacion(m).length;

if (esNotaLibre) {
  mostrarToast("Esta nota es libre y no tiene versículo para volver");
  return;
}

  // ✅ si es ABC, ir a Iglesia > ABC
  if (m.origen === "abc" && m.abc) {
    irA("iglesia"); // tu router principal
    setTimeout(async () => {
      // mostrar sub-sección abc (ajustá si tu función se llama distinto)
      if (typeof window.mostrarIglesiaSub === "function") window.mostrarIglesiaSub("abc");
      if (typeof window.mostrarABC === "function") await window.mostrarABC();

      // cargar el tema
      if (typeof m.abc.temaIndex === "number") {
        abcIndex = m.abc.temaIndex;
        await cargarABCTema(true);
      }

      // seleccionar bloque y abrir nota
      if (m.abcBid) {
        abcSeleccionado = m.abcBid;
        abcMarcarSeleccionUI();
        const doc = document.getElementById("abcDoc");
        const el = doc ? doc.querySelector(`.abc-block[data-bid="${m.abcBid}"]`) : null;
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior:"smooth", block:"center" });
        setTimeout(()=> abcAbrirNota(), 150);
      }
    }, 0);
    return;
  }

  // ✅ si NO es ABC, es Biblia como antes
  irA("biblia");
  setTimeout(() => {
    abrirMarcador(idMarcador);
  }, 0);
};

// ================= Editar marcador desde Mi Panel (reusa tu modal) 📌===================
window.editarMarcadorEnPanel = (idMarcador) => {
  const m = (marcadores || {})[idMarcador];
  if (!m) return;

  if (notaPanelVieneDeCompartidos(m)) {
    mostrarToast("Esta nota fue guardada desde Compartidos y no se puede editar.");
    return;
  }

  const base = baseEdicionMarcadorCompleta(m, idMarcador);
  const esNotaLibre = itemsMarcadorDesdeData(base).length === 0;

  window.__editMarcadorId = idMarcador;
  window.__editMarcadorBase = base;
  creandoNotaLibre = esNotaLibre;

  const modal = document.getElementById("modalMarcadores");
  if (modal) {
    modal.style.display = "flex";
    modal.classList.add("abierto");
    modal.setAttribute("aria-hidden", "false");
  }

  setTimeout(() => {
    abrirFormNuevoMarcador();

    const inputTitulo = document.getElementById("marcadorTitulo");
    const inputNota = document.getElementById("marcadorNota");
    const chkKeep = document.getElementById("marcadorKeep");
    const txtKeep = document.getElementById("txtMarcadorKeep");

    if (inputTitulo) inputTitulo.value = m.titulo || "";
    if (inputNota) inputNota.value = m.nota || "";
  vaCargarEditorNota(m);

    syncMarcadorColorUI(m.color || "#fff3b0");

    if (chkKeep) chkKeep.checked = !!(m.destacada || m.keep);

    if (txtKeep) {
      txtKeep.textContent = esNotaLibre ? "⭐ Destacar nota" : "📌 Mantener resaltado";
    }

    renderPreviewVersiculosMarcador();
  }, 0);
};

// ================= 🔺 TOGGLE MODO ELIMINAR MARCADORES ===================
window.toggleModoEliminarMarcadores = () => {
  modoEliminarMarcadores = !modoEliminarMarcadores;
  if (!modoEliminarMarcadores) seleccionEliminarMarcadores = {};
  renderPanelMarcadores();
};

// ================= 🔺 SELECCIONAR ELIMINAR MARCADOR ===================
window.toggleSeleccionEliminarMarcador = (id, checked) => {
  if (checked) seleccionEliminarMarcadores[id] = true;
  else delete seleccionEliminarMarcadores[id];
  renderPanelMarcadores();
};


// ================= 🔺 LIMPUAR RESALTADRO DE ABC NOTAS ==============
async function limpiarResaltadoABCDeMarcador(marcador) {
  try {
    if (!marcador) return;
    if (marcador?.origen !== "abc") return;

    const temaIndex = Number(marcador?.abc?.temaIndex);
    const bids = Array.isArray(marcador?.abcBids)
      ? marcador.abcBids
      : (marcador?.abcBid ? [marcador.abcBid] : []);

    if (!Number.isFinite(temaIndex) || !bids.length) return;

    const fb = window.__FB || {};
    const api = window.__FB_API || {};
    const db = fb.db;
    const refFn = api.ref;
    const removeFn = api.remove;

    if (!db || !refFn || !removeFn) return;

    // 1) borrar de Firebase
    for (const bid of bids) {
      try {
        await removeFn(refFn(db, `abcResaltados/${uid}/${temaIndex}/${bid}`));
      } catch (e) {
        console.warn("No pude borrar resaltado ABC:", bid, e);
      }
    }

    // 2) limpiar cache global si existe
    if (window.abcResaltadosCache) {
      bids.forEach(bid => delete window.abcResaltadosCache[bid]);
    }

    // 3) si estoy viendo ese tema, limpiar visualmente YA
    const doc = document.getElementById("abcDoc");
    if (doc) {
      bids.forEach(bid => {
        const el = doc.querySelector(`.abc-block[data-bid="${bid}"]`);
        if (el && typeof abcLimpiarFondoBloque === "function") {
          abcLimpiarFondoBloque(el);
        }
      });
    }

    // 4) refrescar UI ABC
    if (typeof abcRebuildBloqueadosKeep === "function") abcRebuildBloqueadosKeep();
    if (typeof abcMarcarSeleccionUI === "function") abcMarcarSeleccionUI();

  } catch (e) {
    console.warn("No pude limpiar resaltado ABC del marcador:", e);
  }
}

// ================= 🔺 CONFIRMAR ELIMINAR MARCADORES ===================
window.confirmarEliminarMarcadores = async () => {
  const ids = Object.keys(seleccionEliminarMarcadores);
  if (ids.length === 0) return;

  const ok = confirm(`¿Seguro que querés borrar ${ids.length} marcador(es)?\n\nEsto NO se puede deshacer.`);
  if (!ok) return;

  try {
    for (const id of ids) {
      const marcador = (marcadores || {})[id] || (window.marcadores || {})[id] || null;

      // ✅ si es ABC, borrar también su resaltado guardado
      await limpiarResaltadoABCDeMarcador(marcador);

      // ✅ si era Biblia y justo quedó aplicado en memoria, limpiarlo
      if (
        marcador &&
        marcador?.origen !== "abc" &&
        ultimoMarcadorAplicado &&
        ultimoMarcadorAplicado.libro === marcador.libro &&
        Number(ultimoMarcadorAplicado.capitulo) === Number(marcador.capitulo) &&
        JSON.stringify((ultimoMarcadorAplicado.versiculos || []).map(Number).sort((a,b)=>a-b)) ===
        JSON.stringify((marcador.versiculos || []).map(Number).sort((a,b)=>a-b))
      ) {
        ultimoMarcadorAplicado = null;
      }

      // ✅ borrar marcador
      await remove(ref(db, `marcadores/${uid}/${id}`));

      // ✅ limpiar cache local
      if (window.marcadores && window.marcadores[id]) delete window.marcadores[id];
      if (marcadores && marcadores[id]) delete marcadores[id];
    }

    seleccionEliminarMarcadores = {};
    modoEliminarMarcadores = false;

    // ✅ reconstruir estado ABC
    if (typeof abcRebuildBloqueadosKeep === "function") abcRebuildBloqueadosKeep();

    // ✅ refrescar ABC si estoy ahí
    if (typeof abcMarcarSeleccionUI === "function") abcMarcarSeleccionUI();
    if (typeof abcAplicarUIAccionesPorModo === "function") abcAplicarUIAccionesPorModo();

    // ✅ refrescar Biblia / Panel
    mostrarTexto();
    renderPanelMarcadores();
    refrescarBotonGuardarMarcador();

    // ✅ extra: si estoy en ABC actual, asegurar limpieza visual completa
const doc = document.getElementById("abcDoc");
if (doc) {
  doc.querySelectorAll(".abc-block").forEach(b => {
    const bid = b.dataset.bid;
    const cache = window.abcResaltadosCache || {};
    if (!cache[bid]) {
      b.style.setProperty("background", "transparent", "important");
      b.style.setProperty("background-color", "transparent", "important");

      b.querySelectorAll("*").forEach(x => {
        x.style.setProperty("background", "transparent", "important");
        x.style.setProperty("background-color", "transparent", "important");
      });
    }
  });
}
    mostrarToast("🗑️ Marcadores eliminados");
  } catch (e) {
    console.error(e);
    mostrarToast("❌ No se pudo borrar");
  }
};

// ================= 🔺 LIMPIAR PINTADO DE MARCADOR ELIMINADO ===================
async function limpiarPintadoDeMarcadorEliminado(idMarcador, marcador) {
  try {
    if (!marcador) return;

    // =========================
    // ✅ BIBLIA: si era el último aplicado, limpiarlo
    // =========================
    if (ultimoMarcadorAplicado && (
      (ultimoMarcadorAplicado.id && ultimoMarcadorAplicado.id === idMarcador) ||
      (
        ultimoMarcadorAplicado.libro === marcador.libro &&
        Number(ultimoMarcadorAplicado.capitulo) === Number(marcador.capitulo) &&
        JSON.stringify((ultimoMarcadorAplicado.versiculos || []).map(Number).sort((a,b)=>a-b)) ===
        JSON.stringify((marcador.versiculos || []).map(Number).sort((a,b)=>a-b))
      )
    )) {
      ultimoMarcadorAplicado = null;
    }

    // =========================
    // ✅ ABC: borrar resaltados guardados de esa nota
    // =========================
    if (marcador?.origen === "abc") {
      const bids = Array.isArray(marcador?.abcBids)
        ? marcador.abcBids
        : (marcador?.abcBid ? [marcador.abcBid] : []);

      const temaIndex = marcador?.abc?.temaIndex;

      if (uid && bids.length && typeof temaIndex === "number") {
        const { db } = FB();
        const { ref, remove } = API();

        if (db && ref && remove) {
          for (const bid of bids) {
            try {
              await remove(ref(db, `abcResaltados/${uid}/${temaIndex}/${bid}`));
            } catch(e) {
              console.warn("No pude borrar resaltado ABC:", bid, e);
            }
          }
        }
      }
    }
  } catch (e) {
    console.warn("No pude limpiar pintado del marcador eliminado:", e);
  }
}

function syncMarcadorColorUI(hex = "#fff3b0") {
  const inputColor = document.getElementById("marcadorColor");
  const host = document.getElementById("marcadorColorHost");

  if (inputColor) {
    inputColor.value = hex;
    inputColor.setAttribute("value", hex);
    inputColor.dispatchEvent(new Event("input", { bubbles: true }));
    inputColor.dispatchEvent(new Event("change", { bubbles: true }));
  }

  if (host) {
    host.style.setProperty("--pickr-color", hex);
    host.style.background = hex;
    host.dataset.color = hex;
    host.setAttribute("data-color", hex);
  }

  try {
    if (host && host._pickr) {
      host._pickr.setColor(hex);
    }
  } catch (e) {
    console.warn("No pude sincronizar Pickr de marcador:", e);
  }
}

window.syncMarcadorColorUI = syncMarcadorColorUI;

// ================= ✅ NUEVA NOTA SIN VERSÍCULO =================
window.abrirNotaLibre = () => {
  creandoNotaLibre = true;
  window.__editMarcadorId = null;
  window.__editMarcadorBase = null;
  window.setMarcadorCtx("biblia");

  const modal = document.getElementById("modalMarcadores");
  const lista = document.getElementById("listaMarcadores");
  const form = document.getElementById("formNuevoMarcador");
  const info = document.getElementById("infoMarcadorNuevo");
  const inputTitulo = document.getElementById("marcadorTitulo");
  const inputNota = document.getElementById("marcadorNota");
  const chkKeep = document.getElementById("marcadorKeep");
  const txtKeep = document.getElementById("txtMarcadorKeep");

  if (!modal || !lista || !form || !info) return;

  modal.style.display = "flex";
  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");

  info.textContent = `🗒 Nota libre · ${new Date().toLocaleDateString("es-AR")}`;

  if (inputTitulo) inputTitulo.value = "";
  if (inputNota) inputNota.value = "";

  vaCargarEditorNota({nota: ""});

  // ✅ color default REAL + visual
  syncMarcadorColorUI("#fff3b0");

  // ✅ destacar nota por default
  if (chkKeep) chkKeep.checked = true;
  if (txtKeep) txtKeep.textContent = "⭐ Destacar nota";

  lista.style.display = "none";
  form.style.display = "block";

  renderPreviewVersiculosMarcador();

  // ✅ pequeño refuerzo visual por si Pickr repinta tarde
  requestAnimationFrame(() => {
    syncMarcadorColorUI("#fff3b0");
  });
};

function panelImgMoverAddDebajoGaleria(){
  const row = document.getElementById("panelImgIndexRow");
  const top = document.getElementById("panelImgTopRow");

  if (!row || !top) return;

  top.classList.add("panelImgTopRowDebajo");

  // ✅ mueve el + debajo de la galería
  if (top.previousElementSibling !== row) {
    row.insertAdjacentElement("afterend", top);
  }
}

function panelImgRenderAddBoton() {
  const topRow = document.getElementById("panelImgTopRow");
  if (!topRow) return;

  // ✅ Si no hay usuario o no es admin, no mostramos el +
  if (!uid || !window.__ES_ADMIN) {
    topRow.innerHTML = "";
    return;
  }

  // ✅ Reconstruye el botón aunque Safari/iPhone haya restaurado
  // un HTML viejo o aunque otra función haya vaciado panelImgTopRow.
  topRow.innerHTML = `
    <button
      id="btnPanelImgNuevo"
      type="button"
      class="btn-primary panel-add-redondo"
      onclick="event.preventDefault(); event.stopPropagation(); abrirCrearImagenLibrePanel(); return false;"
      title="Crear imagen"
      aria-label="Crear imagen"
    >
      <i class="fa-solid fa-circle-plus"></i>
    </button>
  `;

  panelImgMoverAddDebajoGaleria();
}

/* =========================================================
   RENDER REUTILIZABLE: IMAGEN DE MI PANEL / BIBLIA
   - Lo usa Mi Panel ahora.
   - Lo va a poder usar Compartidos después sin rehacer la card.
   ========================================================= */

function panelImgHtml(v = "") {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function panelImgAttr(v = "") {
  return panelImgHtml(v)
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function panelImgJs(v = "") {
  return String(v ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, " ");
}

function panelImgNormalizarUrlRaw(url = "") {
  let s = String(url || "").trim();
  if (!s) return "";

  if (/^https?:\/\//i.test(s)) return s;

  if (/^(?:\.\/|\/)?pub-[a-z0-9-]+\.r2\.dev\//i.test(s)) {
    return "https://" + s.replace(/^(?:\.\/|\/)+/, "");
  }

  return s;
}

function panelImagenRenderCardHTML(it = {}, opciones = {}) {
  const idPrefix = opciones.idPrefix ?? "panelImgBig_";
  const domId = opciones.domId ?? `${idPrefix}${it.id || ""}`;

  const mostrarDescargar = opciones.mostrarDescargar ?? true;
  const mostrarCompartir = opciones.mostrarCompartir ?? true;
  const mostrarEliminar = opciones.mostrarEliminar ?? true;

  // ✅ para Compartidos después: podremos pasar otro delete,
  // que borre solo de Compartidos y NO de Mi Panel.
  const eliminarHtmlPersonalizado = opciones.eliminarHtml || "";

  const extraAcciones = opciones.extraAcciones || "";
  const extraFinal = opciones.extraFinal || "";

  const tituloMeta = String(it.titulo || "").trim();
const descripcionMeta = String(it.descripcion || "").trim();
const tieneMetaImagen = !!(tituloMeta || descripcionMeta);

const colorMeta = vaImgMetaHex(it.color || it.colorFondo || "#fff3b0") || "#fff3b0";
const textoMeta = vaImgMetaContraste(colorMeta);

const metaHtml = tieneMetaImagen ? `
  <div class="panel-img-meta" style="background:${panelImgAttr(colorMeta)}; color:${panelImgAttr(textoMeta)};">
    ${tituloMeta ? `<div class="panel-img-meta-title">${panelImgHtml(tituloMeta)}</div>` : ``}
    ${descripcionMeta ? `<div class="panel-img-meta-desc">${panelImgHtml(descripcionMeta)}</div>` : ``}
  </div>
` : ``;

  const urlRaw = panelImgNormalizarUrlRaw(it.url || it.shareUrl || "");
  const urlAttr = panelImgAttr(urlRaw);
  const urlJs = panelImgJs(urlRaw);

  const audioRaw = panelImgNormalizarUrlRaw(
  it.audioGithubUrl ||
  it.audioUrl ||
  it.audio ||
  ""
);

const audioAttr = panelImgAttr(audioRaw);

  const itemId = panelImgJs(it.id || "");

  const eliminarHtml = eliminarHtmlPersonalizado || (mostrarEliminar ? `
    <button
      class="btn-danger panel-img-delete-corner"
      type="button"
      onclick="eliminarImagenPanel('${itemId}')"
      aria-label="Eliminar"
      title="Eliminar"
      style="
        position:absolute;
        right:10px;
        bottom:10px;
        width:28px;
        height:28px;
        min-width:28px;
        min-height:28px;
        padding:0;
        border-radius:999px;
        display:inline-flex;
        align-items:center;
        justify-content:center;
        opacity:.65;
        z-index:3;
      "
    >
      <i class="fa-solid fa-trash"></i>
    </button>
  ` : ``);

const cardKey = domId || `${idPrefix}${it.id || Date.now()}`;
window.__VA_PANEL_IMG_ITEMS[cardKey] = {
  ...it,
  id: it.id || "",
  url: urlRaw
};
const cardKeyJs = panelImgJs(cardKey);
  
  return `
    <div
      class="devBigCard"
      id="${panelImgAttr(domId)}"
      data-panel-img-card-id="${panelImgAttr(it.id || "")}"
style="position:relative; ${tieneMetaImagen ? `background:${panelImgAttr(colorMeta)};` : ``}"
>
 ${metaHtml}
 ${carruselImagenHTML(it,cardKey)}
 ${referenciasHTML(it,{agruparPorCapitulo:true,lineaUnica:true})}

${audioRaw ? `
  <div class="devBigAudioBox">
    <audio controls preload="none" src="${audioAttr}"></audio>
  </div>
` : ``}

<div class="devBigActions">
        ${mostrarDescargar ? `
          <button class="btn-primary" type="button"
       onclick="panelImagenAccionCard('${cardKeyJs}', 'descargar')"
            aria-label="Descargar PNG"
            title="Descargar PNG">
            <i class="fa-solid fa-download"></i>
          </button>
        ` : ``}

        ${mostrarCompartir ? `
          <button class="btn-primary" type="button"
      onclick="panelImagenAccionCard('${cardKeyJs}', 'compartir')"
            aria-label="Compartir"
            title="Compartir">
            <i class="fa-solid fa-share-nodes"></i>
          </button>
        ` : ``}

        ${extraAcciones}
        ${(String(it.publicadoPor || it.uid || uid)===String(uid) && vaImgItemsDesdePanelItem(it).length && panelImagenesGuardadas?.[it.panelItemId || it.sourcePanelItemId || it.id] && !panelImagenVieneDeCompartidos(panelImagenesGuardadas[it.panelItemId || it.sourcePanelItemId || it.id]) && usuarioPuedeCrearImagen()) ? `<button class="btn-primary" type="button" onclick="vaEditarDisenoCard('${cardKeyJs}', true)" title="Copiar con un nuevo diseño" aria-label="Copiar con un nuevo diseño"><i class="fa-solid fa-copy"></i></button>` : ''}
      </div>

      ${eliminarHtml}

      ${extraFinal}
    </div>
  `;
}

// ✅ función pública para que Compartidos pueda reutilizarla después
window.panelImagenRenderCardHTML = panelImagenRenderCardHTML;

// ================= 🔺 RENDERPANELIMAGENES ===================
function renderPanelImagenes(data) {
  const grid = document.getElementById("grid-imagenes"); // compatibilidad
  const vacio = document.getElementById("imagenes-vacio");
  const topRow = document.getElementById("panelImgTopRow");

  if (!uid) {
  if (topRow) topRow.innerHTML = "";
  if (indexRow) indexRow.innerHTML = "";

  if (vacio) vacio.style.display = "none";

  if (feed) {
    feed.innerHTML = `
      <div class="panel-vacio-login">
        Puedes loguearte para guardar aquí tus devocionales preferidos,
        las publicaciones que te gusten, las notas que generes y más.
      </div>
    `;
  }

  return;
}
  
  const indexRow = document.getElementById("panelImgIndexRow");
  const feed = document.getElementById("panelImgFeed");

  if (!vacio || !indexRow || !feed) return;
    panelImgMoverAddDebajoGaleria();
  if (grid) grid.innerHTML = "";

  const items = Object.entries(data || {})
    .map(([id, obj]) => ({ id, ...(obj || {}) }))
    .sort((a, b) => (b.fecha || 0) - (a.fecha || 0));

  function esc(txt = "") {
    return String(txt)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function capitalizarCitaBonitaPanel(s){
    s = String(s || "").trim();
    if (!s) return "";

    return s
      .toLocaleLowerCase("es")
      .split(/\s+/)
      .map(palabra => {
        if (!palabra) return palabra;
        if (/^\d+$/.test(palabra)) return palabra;
        return palabra.charAt(0).toLocaleUpperCase("es") + palabra.slice(1);
      })
      .join(" ");
  }

  function normalizarUrlPanel(url){
    let s = String(url || "").trim();
    if (!s) return "";

    if (/^https?:\/\//i.test(s)) return esc(s);

    if (/^(?:\.\/|\/)?pub-[a-z0-9-]+\.r2\.dev\//i.test(s)) {
      s = "https://" + s.replace(/^(?:\.\/|\/)+/, "");
    }

    s = s.replace(/^https:\//i, "https://");
    s = s.replace(/^http:\//i, "http://");

    return esc(s);
  }

  function esDevocional(it){
    return it?.origen === "devocional" || it?.tipoTexto === "devocional";
  }

  function esLibrePanel(it){
    return !esDevocional(it) && it?.tipoTexto === "libre";
  }

function refBonitaPanel(it){
  const tituloImg = String(it.titulo || "").trim();
if (tituloImg) return tituloImg;
  const cita = capitalizarCitaBonitaPanel(it.cita || "");
  const refDirecta = String(it.ref || "").trim();

  let refBiblia = "";
  if (refDirecta) {
    refBiblia = refDirecta;
  } else if (it.libro && it.capitulo) {
    const vers = Array.isArray(it.versiculos)
      ? it.versiculos.map(Number).filter(n => !isNaN(n)).sort((a,b)=>a-b)
      : [];

    refBiblia = vers.length
      ? `${it.libro} ${it.capitulo}:${formatearVersiculosComoRango(vers)}`
      : `${it.libro} ${it.capitulo}`;
  }

  const versiculo = capitalizarCitaBonitaPanel(it.versiculo || "");
  const libre = String(it.textoLibre || "").trim();

  if (cita) return cita;
  if (refBiblia) return refBiblia;
  if (versiculo) return versiculo.length > 60 ? versiculo.slice(0, 60) + "…" : versiculo;
  if (esLibrePanel(it) && libre) return libre.length > 60 ? libre.slice(0, 60) + "…" : libre;
  return "Imagen";
}

panelImgRenderAddBoton();

  if (!items.length) {
    vacio.style.display = "block";
    indexRow.innerHTML = "";
    feed.innerHTML = "";
    return;
  }

  vacio.style.display = "none";

  indexRow.innerHTML = items.map(it => {
    const refTxt = esc(refBonitaPanel(it));
    const fechaTxt = it.fecha ? new Date(it.fecha).toLocaleDateString("es-AR") : "";
    const url = normalizarUrlPanel(it.url || "");

    return `
      <div class="devIndexCard" onclick="document.getElementById('panelImgBig_${it.id}')?.scrollIntoView({behavior:'smooth', block:'start'})">
        <div class="devIndexBar devIndexBarTop">${refTxt}</div>

        <div class="devIndexImgWrap" data-va-imagen-host>
          ${url ? `<img data-va-imagen src="${url}" loading="lazy" decoding="async" alt="${refTxt}">` : `<div class="devIndexImgFallback">Sin imagen</div>`}
        </div>

        <div class="devIndexBar devIndexBarBottom">${fechaTxt}</div>
      </div>
    `;
  }).join("");

  // feed grande abajo
  // feed grande abajo
  feed.innerHTML = items.map(it => {
    const idJs = String(it.id || "")
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'");

 const yaPublicado = panelImagenPublicadaActiva(it.id, it);

    const esDevocionalPanel = (
      String(it.tipoTexto || "").toLowerCase() === "devocional" ||
      String(it.origen || "").toLowerCase().includes("devocional") ||
      !!it.devocionalKey
    );

    const vieneDeCompartidosPanel = panelImagenVieneDeCompartidos(it);

    const puedeEditarImagenPanel = (
      !esDevocionalPanel &&
      !vieneDeCompartidosPanel &&
      (
        String(it.tipoTexto || "").toLowerCase() === "libre" ||
        String(it.tipoTexto || "").toLowerCase() === "biblia" ||
        vaImgItemsDesdePanelItem(it).length > 0
      )
    );

    const botonEditarHTML = puedeEditarImagenPanel ? `
      <button
        class="btn-primary"
        type="button"
        onclick="vaEditarDisenoCard('panelImgBig_${idJs}', false)"
        aria-label="Editar imagen"
        title="Editar imagen"
      >
        <i class="fa-solid fa-pen-to-square"></i>
      </button>
    ` : ``;

    const botonCompartidosHTML = (esDevocionalPanel || vieneDeCompartidosPanel) ? "" : `
      <button
        class="btn-primary btn-panel-compartidos ${yaPublicado ? "activo" : ""}"
        type="button"
        onclick="publicarImagenPanelEnCompartidos('${idJs}')"
        aria-label="Publicar en Compartidos"
        title="${yaPublicado ? "Ya publicado en Compartidos" : "Publicar en Compartidos"}"
        style="position:relative; overflow:visible;"
      >
        <i class="fa-solid fa-icons"></i>

        ${yaPublicado ? `
          <span
            style="
              position:absolute;
              left:72%;
              bottom:-7px;
              transform:translateX(-50%);
              width:14px;
              height:14px;
              border-radius:999px;
              background:#8dbdff;
              color:#fff;
              display:flex;
              align-items:center;
              justify-content:center;
              box-shadow:0 0 0 2px #fff;
              line-height:1;
              pointer-events:none;
              z-index:2;
            "
          >
            <i class="fa-solid fa-check" style="font-size:8px; line-height:1;"></i>
          </span>
        ` : ``}
      </button>
    `;

    return panelImagenRenderCardHTML(it, {
      idPrefix: "panelImgBig_",
      mostrarDescargar: true,
      mostrarCompartir: true,
      mostrarEliminar: true,

      extraAcciones: botonEditarHTML + botonCompartidosHTML
    });
  }).join("");
}

// ================= 🔺 CAPITULO ANTERIOR ===================
window.capituloAnterior = () => {
  const libros = [...new Set(bibliaData.map(v => v.Libro))];
  const libroActual = libroSel.value;
  const idxLibroActual = libros.indexOf(libroActual);

  // 1) si todavía hay capítulo anterior dentro del mismo libro
  if (capSel.selectedIndex > 0) {
    capSel.selectedIndex--;

    mostrarTexto({ irArriba: false, guardar: true });

    requestAnimationFrame(() => {
      window.scrollTo({
        top: scrollCapituloAnterior || 0,
        behavior: "auto"
      });
    });
    return;
  }

  // 2) si está en capítulo 1, ir al libro anterior en su último capítulo
  if (idxLibroActual > 0) {
    const libroAnterior = libros[idxLibroActual - 1];

    libroSel.value = libroAnterior;

    const capsLibroAnterior = [...new Set(
      bibliaData
        .filter(v => v.Libro === libroAnterior)
        .map(v => Number(v.Capitulo))
    )].sort((a, b) => a - b);

    const ultimoCapitulo = capsLibroAnterior[capsLibroAnterior.length - 1] || 1;

    cargarCapitulos({
      capituloPreferido: ultimoCapitulo,
      irArriba: false,
      guardar: true
    });

    // ✅ al cambiar al libro anterior, quedar abajo del todo
    requestAnimationFrame(() => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "auto"
      });
    });
  }

  // 3) si ya está en Génesis 1, no hace nada
};

// ================= 🔺 CAPITULO SIGUIENTE ===================
window.capituloSiguiente = () => {
  const libros = [...new Set(bibliaData.map(v => v.Libro))];
  const libroActual = libroSel.value;
  const idxLibroActual = libros.indexOf(libroActual);

  // 📌 guardo dónde estaba antes de avanzar
  scrollCapituloAnterior = window.scrollY || document.documentElement.scrollTop || 0;

  // 1) si todavía hay capítulo siguiente dentro del mismo libro
  if (capSel.selectedIndex < capSel.options.length - 1) {
    capSel.selectedIndex++;

    mostrarTexto({ irArriba: false, guardar: true });

    requestAnimationFrame(() => {
      irArribaBiblia();
    });
    return;
  }

  // 2) si ya estaba en el último capítulo, pasar al siguiente libro capítulo 1
  if (idxLibroActual >= 0 && idxLibroActual < libros.length - 1) {
    const siguienteLibro = libros[idxLibroActual + 1];

    libroSel.value = siguienteLibro;

    cargarCapitulos({
      capituloPreferido: 1,
      irArriba: false,
      guardar: true
    });

    requestAnimationFrame(() => {
      irArribaBiblia();
    });
  }

  // 3) si ya está en Apocalipsis 22, no hace nada
};

// ================= 🔍 TOGGLE FILTROS BIBLIA =================
window.toggleFiltrosBiblia = () => {
  const wrap = document.getElementById("wrapFiltrosBiblia");
  if (!wrap) return;

  const abierto = wrap.classList.contains("abierto");

  if (abierto) {
    cerrarFiltrosBiblia(true); // tocar botón otra vez = cancelar
  } else {
    abrirFiltrosBiblia();
  }
};

// ================= CERRAR FILTROS AL TOCAR AFUERA =================
document.addEventListener("click", (e) => {
  const wrap = document.getElementById("wrapFiltrosBiblia");
  const btn = document.getElementById("btnToggleFiltros");
  const titulo = document.getElementById("titulo");

  if (!wrap) return;
  if (!wrap.classList.contains("abierto")) return;

  // Los listados viven en body y elegir un libro puede reconstruir sus opciones.
  const ruta = e.composedPath();
  if (
    Array.from(vaSelectoresBiblia.values()).some(s => ruta.includes(s.panel)) ||
    wrap.contains(e.target) ||
    (btn && btn.contains(e.target)) ||
    (titulo && titulo.contains(e.target))
  ) {
    return;
  }

  cerrarFiltrosBiblia(true); // afuera = cancelar
});


// ================= 🔺 MI PANEL: COMPARTIDOS / ABC / RECURSOS ===================

function panelEsc(txt = "") {
  return String(txt ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function panelFechaBonita(ts) {
  if (!ts) return "";
  try {
    return new Date(Number(ts)).toLocaleDateString("es-AR");
  } catch {
    return "";
  }
}

function panelItemsFromObj(obj) {
  return Object.entries(obj || {})
    .map(([id, data]) => ({ id, ...(data || {}) }))
    .sort((a, b) => Number(b.ts || b.fecha || 0) - Number(a.ts || a.fecha || 0));
}

window.abrirPanelUrl = function(urlCodificada) {
  const url = decodeURIComponent(String(urlCodificada || ""));
  if (!url) {
    alert("Este elemento no tiene archivo para abrir.");
    return;
  }

  window.open(url, "_blank");
};

window.abrirPanelEdicion = function(edicionId) {
  if (!edicionId) return;

  if (typeof window.abrirPresentacionEdicion === "function") {
    window.abrirPresentacionEdicion(edicionId);
    return;
  }

  // respaldo por si Ediciones.js todavía no terminó de cargar
  const base = `${location.origin}${location.pathname}`;
  window.open(`${base}?ver=edicion&id=${encodeURIComponent(edicionId)}`, "_blank");
};

window.eliminarPanelRecursoGuardado = async function(id) {
  if (!id) return;
  if (!confirm("¿Quitar este recurso de Mi Panel?")) return;

  try {
    const uid = window.__UID;
    if (!uid) throw new Error("Usuario no disponible");

    await remove(ref(db, `panelRecursos/${uid}/${id}`));
  } catch (e) {
    console.error(e);
    alert("No pude quitar este recurso de Mi Panel.");
  }
};

window.eliminarPanelEdicionGuardada = async function(id) {
  if (!id) return;
  if (!confirm("¿Quitar este compartido de Mi Panel?")) return;

  try {
    const uid = window.__UID;
    if (!uid) throw new Error("Usuario no disponible");

    await remove(ref(db, `panelEdiciones/${uid}/${id}`));
  } catch (e) {
    console.error(e);
    alert("No pude quitar este compartido de Mi Panel.");
  }
};

function renderPanelCompartidosGuardados() {
  const panel = document.getElementById("panel-compartidos");
  if (!panel) return;

  const items = panelItemsFromObj(panelEdicionesGuardadas);

  if (!items.length) {
    panel.innerHTML = `<p style="opacity:.75;">Todavía no guardaste compartidos en Mi Panel.</p>`;
    return;
  }

  panel.innerHTML = `
    <div class="panel-folder-grid">
      ${items.map(it => {
        const titulo = panelEsc(it.titulo || "Compartido");
        const portada = panelEsc(it.portadaUrl || "");
        const fecha = panelFechaBonita(it.ts);

        return `
          <article class="panel-folder-card">
            <button type="button" class="panel-folder-main" onclick="abrirPanelEdicion('${panelEsc(it.edicionId || it.id)}')">
              <div class="panel-folder-icon panel-folder-cover">
                ${
                  portada
                    ? `<img src="${portada}" alt="${titulo}" loading="lazy">`
                    : `<i class="fa-solid fa-icons"></i>`
                }
              </div>

              <div class="panel-folder-info">
                <b>${titulo}</b>
                <span>Compartido guardado${fecha ? " · " + fecha : ""}</span>
              </div>
            </button>

            <button type="button" class="panel-folder-delete" onclick="eliminarPanelEdicionGuardada('${panelEsc(it.id)}')" title="Quitar">
              <i class="fa-solid fa-trash"></i>
            </button>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

function renderPanelABCGuardados() {
  const panel = document.getElementById("panel-abc");
  if (!panel) return;

  const items = panelItemsFromObj(panelRecursosGuardados)
    .filter(it =>
      it.tipo === "abc" ||
      it.recursoTipo === "abc" ||
      String(it.id || "").startsWith("abc_")
    );

  if (!items.length) {
    panel.innerHTML = `<p style="opacity:.75;">Todavía no guardaste carpetas de ABC en Mi Panel.</p>`;
    return;
  }

  panel.innerHTML = `
    <div class="panel-folder-grid">
      ${items.map(it => {
        const titulo = panelEsc(it.titulo || "ABC");
        const fecha = panelFechaBonita(it.ts);
        const url = encodeURIComponent(it.html || "");

        return `
          <article class="panel-folder-card">
            <button type="button" class="panel-folder-main" onclick="abrirPanelUrl('${url}')">
              <div class="panel-folder-icon">
                <i class="fa-solid fa-font"></i>
              </div>

              <div class="panel-folder-info">
                <b>${titulo}</b>
                <span>ABC guardado${fecha ? " · " + fecha : ""}</span>
              </div>
            </button>

            <button type="button" class="panel-folder-delete" onclick="eliminarPanelRecursoGuardado('${panelEsc(it.id)}')" title="Quitar">
              <i class="fa-solid fa-trash"></i>
            </button>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

function renderPanelRecursosGuardados() {
  const panel = document.getElementById("panel-recursos");
  if (!panel) return;

  const items = panelItemsFromObj(panelRecursosGuardados)
    .filter(it =>
      !(
        it.tipo === "abc" ||
        it.recursoTipo === "abc" ||
        String(it.id || "").startsWith("abc_")
      )
    );

  if (!items.length) {
    panel.innerHTML = `<p style="opacity:.75;">Todavía no guardaste recursos en Mi Panel.</p>`;
    return;
  }

  panel.innerHTML = `
    <div class="panel-folder-grid">
      ${items.map(it => {
        const tipo = panelEsc((it.recursoTipo || it.tipo || "recurso").toUpperCase());
        const titulo = panelEsc(it.titulo || "Recurso");
        const fecha = panelFechaBonita(it.ts);
        const url = encodeURIComponent(it.html || "");

        return `
          <article class="panel-folder-card">
            <button type="button" class="panel-folder-main" onclick="abrirPanelUrl('${url}')">
              <div class="panel-folder-icon">
                <i class="fa-solid fa-shield-heart"></i>
              </div>

              <div class="panel-folder-info">
                <b>${titulo}</b>
                <span>${tipo}${fecha ? " · " + fecha : ""}</span>
              </div>
            </button>

            <button type="button" class="panel-folder-delete" onclick="eliminarPanelRecursoGuardado('${panelEsc(it.id)}')" title="Quitar">
              <i class="fa-solid fa-trash"></i>
            </button>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

// ================= 🔺 PANEL ===================
window.mostrarSeccion = (tipo) => {
  // ✅ Mi Panel solo puede manejar sus pestañas si realmente estamos en Mi Panel
  if (!document.body.classList.contains("en-panel")) return;

  asegurarPanelResaltadosUI();
  vaCompactarTabsPanel();

  if (!uid) {
  mostrarPanelVisitante();
  return;
}

  // ✅ refuerzo: no permitir que Iglesia/Compartidos queden visibles abajo
  if (typeof forzarSeccionActiva === "function") {
    forzarSeccionActiva("panel");
  }

  vaAsegurarPanelItems();
  const permitidas = ["imagenes", "marcadores", "resaltados", "items", "compartidos"];
  if (!permitidas.includes(tipo)) tipo = "imagenes";

  permitidas.forEach(s => {
    const el = document.getElementById("panel-" + s);
    if (el) {
      el.style.setProperty("display", s === tipo ? "block" : "none", "important");
    }
  });

  if (tipo === "marcadores" || tipo === "resaltados") {
    const render = tipo === "marcadores" ? renderPanelMarcadores : renderPanelResaltados;
    try { render(); } catch (error) { console.warn(error); }
    if (!bibliaData.length) {
      cargarDatosBiblia().then(ok => {
        const panel = document.getElementById("panel-" + tipo);
        if (ok && panel?.getClientRects().length) render();
      }).catch(console.warn);
    }
  }
  if (tipo === "items") vaRenderItemsEnPanel();

  if (tipo === "compartidos") {
    try { renderPanelCompartidosGuardados(); } catch(e) { console.warn(e); }
  }

  if (tipo === "abc") {
    try { renderPanelABCGuardados(); } catch(e) { console.warn(e); }
  }

  if (tipo === "recursos") {
    try { renderPanelRecursosGuardados(); } catch(e) { console.warn(e); }
  }

  // ✅ marcar tab activo SOLO en Panel
  const tabsPanel = document.querySelectorAll("#seccion-panel .panel-tabs button");
  tabsPanel.forEach(b => b.classList.remove("activo"));

  const btn = document.querySelector(`#seccion-panel .panel-tabs button[onclick="mostrarSeccion('${tipo}')"]`);
  if (btn) btn.classList.add("activo");

  // ✅ segundo refuerzo por si algún render tarde intenta reabrir otra sección
  requestAnimationFrame(() => {
    if (typeof forzarSeccionActiva === "function") {
      forzarSeccionActiva("panel");
    }
  });
};

// ================= 🔺 IR A LOGIN ===================
window.irALogin = () => {
  window.location.href = "login.html";
};

// ================= 🔺 CONSERVAR TAMAÑO AL CAMBIAR ESTILO ===================
// ✅ Los botones de estilo no deben agrandar ni achicar la letra solos.
// El tamaño vuelve a calcularse automáticamente cuando cambia el texto/versículo.
function conservarTamanoAlCambiarEstilo() {
  const inp = document.getElementById("personalizarTamaño");

  if (inp && inp.value !== "") {
    userSetFontSize = true;
  }
}

// ================= 🔺 TEXTO MAYUSCULAR ===================
window.toggleUpper = () => {
  if (alternarFormatoSeleccion(document.getElementById('previewImagen'), 'textTransform', 'uppercase', 'none')) return;
  conservarTamanoAlCambiarEstilo();

  textStyle.upper = !textStyle.upper;

  const b = document.getElementById("btnUpper");
  if (b) b.classList.toggle("activo", textStyle.upper);

  actualizarPreview();
};

// ================= 🔺 TEXTO NEGRITA ===================
window.toggleBold = () => {
  if (alternarFormatoSeleccion(document.getElementById('previewImagen'), 'fontWeight', '800', '400')) return;
  conservarTamanoAlCambiarEstilo();

  textStyle.bold = !textStyle.bold;

  const b = document.getElementById("btnBold");
  if (b) b.classList.toggle("activo", textStyle.bold);

  actualizarPreview();
};

// ================= 🔺 TEXTO ITALIC ===================
window.toggleItalic = () => {
  if (alternarFormatoSeleccion(document.getElementById('previewImagen'), 'fontStyle', 'italic', 'normal')) return;
  conservarTamanoAlCambiarEstilo();

  textStyle.italic = !textStyle.italic;

  const b = document.getElementById("btnItalic");
  if (b) b.classList.toggle("activo", textStyle.italic);

  actualizarPreview();
};

// ================= 🔺 TEXTO UNDERLINE ===================
window.toggleUnderline = () => {
  if (alternarFormatoSeleccion(document.getElementById('previewImagen'), 'textDecoration', 'underline', 'none')) return;
  conservarTamanoAlCambiarEstilo();

  textStyle.underline = !textStyle.underline;
  aplicarSubrayadoTexto(document.getElementById("previewImagen"), textStyle.underline);

  const b = document.getElementById("btnUnderline");
  if (b) b.classList.toggle("activo", textStyle.underline);

  actualizarPreview();
};
  
// ================= 🔺 SET FORMATO IMAGEN ===========================
window.setFormatoImagen = tipo => {
  formatoImagenActual = (tipo === "story") ? "story" : "post";

  const preview = document.getElementById("previewImagen");
  if (!preview) return;

  preview.classList.remove("preview-post", "preview-story");
  preview.classList.add(formatoImagenActual === "story" ? "preview-story" : "preview-post");

  const bToggle = document.getElementById("btnFormatoToggle");
 if (bToggle) {
  bToggle.title = formatoImagenActual === "story" ? "Cambiar a post" : "Cambiar a story";

  // ✅ Cambiar icono dinámicamente
  bToggle.innerHTML = formatoImagenActual === "story"
    ? '<i class="fa-solid fa-mobile"></i>'   // story
    : '<i class="fa-solid fa-tablet"></i>';  // post
}

  actualizarPreview();

  if (typeof posicionarListaFuentes === "function") {
    const lf = document.getElementById("listaFuentes");
    if (lf && lf.classList.contains("abierto")) posicionarListaFuentes();
  }
};

window.toggleFormatoImagen = function() {
  const siguiente = formatoImagenActual === "post" ? "story" : "post";
  setFormatoImagen(siguiente);
};

function bibliaCompactarControlesMobile() {
  const boxFormato = document.getElementById("boxFormato");
  const rowA = document.getElementById("rowA");

  if (!boxFormato || !rowA) return;

  // ✅ Post/Story SIEMPRE va en la fila de wrapper/opacidad/tamaño.
  // No lo mandamos más a rowB porque rowB es Fuentes / Aa / B / I / U.
  if (boxFormato.parentElement !== rowA) {
    rowA.insertBefore(boxFormato, rowA.firstChild);
  }
}

if (!window.__bibliaCompactarControlesResize) {
  window.__bibliaCompactarControlesResize = true;
  window.addEventListener("resize", () => {
    bibliaCompactarControlesMobile();
  });
}

// ================= 🔺 CAMBIAR TAMAÑO (+/-) LIBRE ===========================
window.cambiarTamanoPreview = (delta) => {
  userSetFontSize = true; // ✅ al tocar +/-, ya es manual

  const inp = document.getElementById("personalizarTamaño");
  if (!inp) return;

  const step = 0.5; // ✅ medio punto
  const cur = Number(inp.value || 32);
  const next = cur + (delta * step);

  inp.value = String(next);
  if (aplicarFormatoSeleccion(document.getElementById('previewImagen'), 'fontSize', next)) return;
  actualizarPreview();
};

// ===============================
// ✅ Estado de barra por sección (Biblia vs ABC)
// ===============================
window.__barraState = window.__barraState || {
  bibliaOculta: false,
  abcOculta: false
};

function estoyEnABCAhora(){
  const secIglesia = document.getElementById("seccion-iglesia");
  const subABC = document.getElementById("iglesia-abc");
  return !!(secIglesia && secIglesia.style.display !== "none" &&
            subABC && subABC.style.display !== "none");
}

function ctxBarraActual(){
  return estoyEnABCAhora() ? "abc" : "biblia";
}

function aplicarEstadoBarra(ctx){
  const bar = document.getElementById("accionesBiblia");
  const btn = document.getElementById("btnMostrarBarra");
  if (!bar || !btn) return;

  const oculta = (ctx === "abc") ? !!window.__barraState.abcOculta
                                 : !!window.__barraState.bibliaOculta;

  // clase global (ok) PERO la manejamos según contexto
  document.body.classList.toggle("barra-oculta", oculta);

  // ✅ regla: si barra visible => botón flotante NO
  // ✅ si barra oculta  => botón flotante SÍ
  bar.style.display = oculta ? "none" : "";
  btn.style.display = oculta ? "inline-flex" : "none";
  btn.style.opacity = oculta ? "0.55" : "0.55"; // tu default
}

window.aplicarEstadoBarra = aplicarEstadoBarra;

// ================= 🔺 OCLTAR BARRA DE ACCIONES ===========================
let timerBarra = null;

window.ocultarBarraAcciones = () => {
  const ctx = ctxBarraActual();

  if (ctx === "abc") window.__barraState.abcOculta = true;
  else window.__barraState.bibliaOculta = true;

  aplicarEstadoBarra(ctx);

  // 🔥 después de unos segundos lo dejo más transparente
  clearTimeout(timerBarra);
  timerBarra = setTimeout(() => {
    const btn = document.getElementById("btnMostrarBarra");
    if (btn) btn.style.opacity = "0.35";
  }, 2500);
};

// ================= 🔺 MOSTRAR BARRA DE ACCIONES ===========================
window.mostrarBarraAcciones = () => {
  const ctx = ctxBarraActual();

  if (ctx === "abc") window.__barraState.abcOculta = false;
  else window.__barraState.bibliaOculta = false;

  clearTimeout(timerBarra);
  aplicarEstadoBarra(ctx);
};

// ================= 🔺 COMPARTIR NOTA COMO IMAGEN PNG ===========================

let __compartirMarcadorId = null;


// Formato por rangos de texto; nunca se guarda HTML introducido por el usuario.
function vaNotaColorSeguro(valor) {
  let color = String(valor || '').trim();
  if (/^#[\da-f]{3,4}$/i.test(color)) color = '#' + color.slice(1).split('').map(c => c + c).join('');
  if (/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(color)) return color.toLowerCase().endsWith('00') && color.length === 9 ? '' : color.toLowerCase();
  const rgb = color.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
  if (!rgb || (rgb[4] !== undefined && Number(rgb[4]) === 0)) return '';
  const alpha = rgb[4] === undefined ? 1 : Math.min(1, Number(rgb[4]));
  return '#' + rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('') + (alpha < 1 ? Math.round(alpha * 255).toString(16).padStart(2, '0') : '');
}

// Una sola barra dirige los controles al texto o al versículo seleccionado.
function vaCrearBarraNota(toolbar) {
  if (toolbar.__vaBarraNota) return toolbar.__vaBarraNota;
  const eventos = new AbortController(), signal = eventos.signal;
  const barra = {activo: null, editores: new Set(), paleta: null};
  toolbar.classList.add('va-nota-toolbar');
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Estilo, resaltado y tamaño del texto');
  const botones = {};
  const boton = (label, nombre, accion) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.title = nombre; b.setAttribute('aria-label', nombre);
    b.addEventListener('pointerdown', e => { barra.activo?.capturar(); e.preventDefault(); }, {signal});
    b.onclick = accion; toolbar.appendChild(b); return b;
  };
  const size = document.createElement('input');
  size.type = 'number'; size.min = '7'; size.max = '160'; size.step = '1';
  size.setAttribute('aria-label', 'Tamaño de letra');
  for (const [key, label, nombre] of [['bold', 'B', 'Negrita'], ['underline', 'U', 'Subrayado'], ['italic', 'I', 'Cursiva'], ['upper', 'A', 'Mayúsculas']]) {
    botones[key] = boton(label, nombre, () => barra.activo?.aplicar(key, botones[key].getAttribute('aria-pressed') !== 'true'));
  }
  const cerrarPaleta = () => {
    barra.paleta?.remove(); barra.paleta = null;
    corazon.setAttribute('aria-expanded', 'false');
  };
  const corazon = boton('♥', 'Resaltadores', () => {
    if (barra.paleta) { cerrarPaleta(); return; }
    barra.activo?.capturar();
    const paleta = document.createElement('div'); paleta.className = 'va-nota-paleta';
    paleta.setAttribute('role', 'group'); paleta.setAttribute('aria-label', 'Colores de resaltado');
    paleta.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
    const elegir = color => { barra.activo?.aplicar('fondo', color); cerrarPaleta(); };
    const colores = typeof resaltadoresConfig !== 'undefined' ? resaltadoresConfig : [{color: '#fff3b0', forma: 'heart'}];
    for (const item of colores) {
      const color = vaNotaColorSeguro(item.color); if (!color) continue;
      const b = document.createElement('button'); b.type = 'button';
      b.title = `Resaltar ${color}`; b.setAttribute('aria-label', b.title);
      b.appendChild(crearNodoFormaResaltador(color, item.forma));
      b.onclick = () => elegir(color); paleta.appendChild(b);
    }
    const quitar = document.createElement('button'); quitar.type = 'button'; quitar.textContent = 'Quitar resaltado';
    quitar.className = 'va-nota-quitar-resaltado'; quitar.onclick = () => elegir(''); paleta.appendChild(quitar);
    document.body.appendChild(paleta); barra.paleta = paleta;
    corazon.setAttribute('aria-expanded', 'true');
    const rect = corazon.getBoundingClientRect(), ancho = Math.min(280, innerWidth - 16);
    paleta.style.width = `${ancho}px`;
    paleta.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - ancho - 8))}px`;
    paleta.style.top = `${Math.max(8, Math.min(rect.bottom + 6, innerHeight - paleta.offsetHeight - 8))}px`;
  });
  corazon.setAttribute('aria-expanded', 'false');
  corazon.setAttribute('aria-haspopup', 'true');
  boton('−', 'Reducir tamaño', () => barra.activo?.aplicar('tamano', Number(size.value) - 1));
  toolbar.appendChild(size);
  size.addEventListener('focus', () => barra.activo?.capturar(), {signal});
  size.addEventListener('change', () => barra.activo?.aplicar('tamano', size.value), {signal});
  boton('+', 'Aumentar tamaño', () => barra.activo?.aplicar('tamano', Number(size.value) + 1));
  barra.reflejar = () => {
    const estado = barra.activo?.estado(); if (!estado) return;
    size.value = String(Math.round(estado.tamano * 10) / 10);
    for (const [key, b] of Object.entries(botones)) b.setAttribute('aria-pressed', String(estado[key]));
    corazon.replaceChildren(crearNodoFormaResaltador(estado.fondo || (typeof colorActual !== 'undefined' ? colorActual : '#fff3b0'), 'heart'));
    corazon.setAttribute('aria-pressed', String(!!estado.fondo));
  };
  barra.activar = api => { barra.activo = api; barra.reflejar(); };
  barra.retirar = api => {
    barra.editores.delete(api);
    if (barra.activo === api) barra.activo = barra.editores.values().next().value || null;
    if (barra.editores.size) barra.reflejar();
    else { cerrarPaleta(); eventos.abort(); delete toolbar.__vaBarraNota; toolbar.replaceChildren(); }
  };
  document.addEventListener('pointerdown', e => {
    if (barra.paleta && !barra.paleta.contains(e.target) && !corazon.contains(e.target)) cerrarPaleta();
  }, {signal});
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && barra.paleta) { e.preventDefault(); e.stopImmediatePropagation(); cerrarPaleta(); }
  }, {signal, capture: true});
  window.addEventListener('resize', cerrarPaleta, {signal});
  window.addEventListener('scroll', cerrarPaleta, {signal, passive: true});
  toolbar.__vaBarraNota = barra;
  return barra;
}

function vaFijarAccionesNota() {
  const form = document.getElementById('formNuevoMarcador');
  if (!form) return;
  const guardar = document.getElementById('btnGuardarNuevoMarcador');
  if (!guardar || !form.contains(guardar)) return;
  let scroll = form.querySelector('.va-nota-form-scroll');
  let footer = form.querySelector('.va-nota-form-acciones');
  if (!scroll) {
    scroll = document.createElement('div'); scroll.className = 'va-nota-form-scroll';
    footer = document.createElement('div'); footer.className = 'va-nota-form-acciones';
    footer.setAttribute('role', 'group'); footer.setAttribute('aria-label', 'Audio y acciones de la nota');
    const fila = guardar.parentElement;
    for (const hijo of Array.from(form.childNodes)) scroll.appendChild(hijo);
    form.append(scroll, footer);
    if (fila !== form && !fila.querySelector('input, textarea, [contenteditable]')) {
      fila.classList.add('va-nota-guardar-row'); footer.appendChild(fila);
    } else {
      const cancelar = form.querySelector('[onclick*="cancelarNuevoMarcador"]');
      if (cancelar) footer.appendChild(cancelar);
      footer.appendChild(guardar);
    }
    form.classList.add('va-nota-form');
    const reflejar = () => document.getElementById('modalMarcadores')?.classList.toggle('va-nota-editando', form.style.display !== 'none');
    new MutationObserver(reflejar).observe(form, {attributes: true, attributeFilter: ['style']});
    reflejar();
  }
  const audio = document.getElementById('vaNotaAudioEdicion');
  if (audio && audio.parentElement !== footer) footer.prepend(audio);
  const toolbar = document.getElementById('marcadorNota')?.__vaNotaToolbar;
  if (toolbar && toolbar.parentElement !== scroll) scroll.prepend(toolbar);
  for (const b of footer.querySelectorAll('button')) {
    const label = b.textContent.trim().replace(/\s+/g, ' ');
    if (label && !b.getAttribute('aria-label')) b.setAttribute('aria-label', label);
    if (label && !b.title) b.title = label;
  }
  if (form.style.display !== 'none') form.style.display = 'flex';
}

function vaFormatoVersiculoNotaActual() {
  return document.getElementById('previewVersiculosMarcador')?.__vaEditorVersiculo?.leer().formato || null;
}

// La tipografía se toma del lector, incluida la preferencia de negrita.
function vaEstiloFuenteUsuario() {
  const nodo = document.querySelector('#texto .versiculo:not(.versiculo-con-fondo-resaltado) .txt') || document.querySelector('#texto .versiculo .txt') || document.getElementById('texto') || document.body;
  const estilo = getComputedStyle(nodo);
  const familia = estilo.fontFamily || '"Lora", Georgia, serif';
  const bold = Number(estilo.fontWeight) >= 600 || estilo.fontWeight === 'bold';
  const italic = estilo.fontStyle === 'italic' || estilo.fontStyle === 'oblique';
  const root = document.documentElement;
  root.style.setProperty('--va-fuente-usuario', familia);
  root.style.setProperty('--va-peso-usuario', bold ? '700' : '400');
  root.style.setProperty('--va-estilo-usuario', italic ? 'italic' : 'normal');
  const verso = document.createElement('span'); verso.className = 'nota-vista-versiculo'; verso.hidden = true; document.body.appendChild(verso);
  const familiaVersiculo = getComputedStyle(verso).fontFamily || familia; verso.remove();
  return {familia, familiaVersiculo, bold, italic};
}

function vaNotaEstilo(datos = {}, tamano = 18) {
  return {
    bold: !!datos.bold, italic: !!datos.italic, underline: !!datos.underline, upper: !!datos.upper,
    tachado: !!datos.tachado, codigo: !!datos.codigo, literalMarkdown: !!datos.literalMarkdown,
    enlace: enlaceNotaSeguro(datos.enlace),
    tamano: Math.min(160, Math.max(7, Number(datos.tamano) || tamano)),
    fondo: vaNotaColorSeguro(datos.fondo)
  };
}

function vaNotaNormalizar(texto, formato = {}) {
  const base = vaNotaEstilo({}, Number(formato?.tamano) || 18);
  const entradas = (Array.isArray(formato?.rangos) ? formato.rangos : Object.values(formato?.rangos || {})).filter(r => r &&
    Number.isInteger(r.inicio) && Number.isInteger(r.fin) && r.inicio >= 0 && r.fin > r.inicio && r.inicio < texto.length
  ).sort((a, b) => a.inicio - b.inicio);
  const rangos = [];
  const agregar = (inicio, fin, estilo) => {
    if (fin <= inicio) return;
    const anterior = rangos[rangos.length - 1];
    if (anterior && anterior.fin === inicio && JSON.stringify(vaNotaEstilo(anterior)) === JSON.stringify(estilo)) anterior.fin = fin;
    else rangos.push({inicio, fin, ...estilo});
  };
  let pos = 0;
  for (const r of entradas) {
    const inicio = Math.max(pos, r.inicio), fin = Math.min(texto.length, r.fin);
    if (inicio > pos) agregar(pos, inicio, base);
    agregar(inicio, fin, vaNotaEstilo(r, base.tamano));
    pos = Math.max(pos, fin);
  }
  agregar(pos, texto.length, base);
  return {version: 1, tamano: base.tamano, rangos};
}

function vaNotaHTML(texto = '', formato = {}, escala = 1, desde = 0, hasta = texto.length) {
  return vaNotaNormalizar(texto, formato).rangos.filter(r => r.fin > desde && r.inicio < hasta).map(r => {
    const resaltado = r.fondo ? `background-color:${r.fondo};color:${notaShareColorContraste(r.fondo)};box-decoration-break:clone;-webkit-box-decoration-break:clone;` : '';
    const decoracion = [r.underline ? 'underline' : '', r.tachado ? 'line-through' : ''].filter(Boolean).join(' ') || 'none';
    const estilo = `${resaltado}font-size:${r.tamano * escala}px;font-weight:${r.bold ? 700 : 400};font-style:${r.italic ? 'italic' : 'normal'};text-decoration:${decoracion};text-transform:${r.upper ? 'uppercase' : 'none'}${r.codigo ? ';font-family:monospace' : ''}`;
    const contenido = `<span${r.literalMarkdown ? ' data-va-literal-markdown="true"' : ''} style="${estilo}">${marcadorEscapeHTML(texto.slice(Math.max(desde, r.inicio), Math.min(hasta, r.fin)))}</span>`;
    return r.enlace ? `<a href="${marcadorEscapeHTML(r.enlace)}" target="_blank" rel="noopener noreferrer">${contenido}</a>` : contenido;
  }).join('');
}

function vaNotaPrepararMarkdown(texto = '', formato = {}) {
  texto = String(texto || '');
  const resultado = interpretarMarkdownNota(texto, vaNotaNormalizar(texto, formato));
  return {texto: resultado.texto, formato: vaNotaNormalizar(resultado.texto, resultado.formato)};
}

function vaNotaPersonalHTML(texto, formato) {
  const preparada = vaNotaPrepararMarkdown(texto, formato);
  return vaNotaHTML(preparada.texto, preparada.formato);
}

function vaNotaLeerDOM(editor, tamano = 18) {
  let texto = '';
  const rangos = [];
  const recorrer = (nodo, heredado) => {
    if (nodo.nodeType === Node.TEXT_NODE) {
      const inicio = texto.length;
      texto += nodo.nodeValue.replace(/\r/g, '');
      if (texto.length > inicio) rangos.push({inicio, fin: texto.length, ...heredado});
      return;
    }
    if (nodo.nodeType !== Node.ELEMENT_NODE) return;
    if (nodo.tagName === 'BR') {
      const inicio = texto.length; texto += '\n'; rangos.push({inicio, fin: texto.length, ...heredado}); return;
    }
    const estilo = {...heredado};
    const css = nodo.style;
    if (css.fontSize) estilo.tamano = vaNotaEstilo({tamano: parseFloat(css.fontSize)}, tamano).tamano;
    if (css.fontWeight) estilo.bold = Number(css.fontWeight) >= 600 || css.fontWeight === 'bold';
    if (css.fontStyle) estilo.italic = css.fontStyle === 'italic';
    if (css.textDecoration) {
      estilo.underline = css.textDecoration.includes('underline');
      estilo.tachado = css.textDecoration.includes('line-through');
    }
    if (css.fontFamily) estilo.codigo = css.fontFamily.includes('monospace');
    if (nodo.dataset?.vaLiteralMarkdown) estilo.literalMarkdown = true;
    if (nodo.tagName === 'A') estilo.enlace = enlaceNotaSeguro(nodo.getAttribute('href'));
    if (['DEL', 'S'].includes(nodo.tagName)) estilo.tachado = true;
    if (nodo.tagName === 'CODE') estilo.codigo = true;
    if (css.textTransform) estilo.upper = css.textTransform === 'uppercase';
    if (css.backgroundColor) estilo.fondo = vaNotaColorSeguro(css.backgroundColor);
    if (['B', 'STRONG'].includes(nodo.tagName)) estilo.bold = true;
    if (['I', 'EM'].includes(nodo.tagName)) estilo.italic = true;
    if (nodo.tagName === 'U') estilo.underline = true;
    if (['DIV', 'P'].includes(nodo.tagName) && texto && !texto.endsWith('\n')) {
      const inicio = texto.length; texto += '\n'; rangos.push({inicio, fin: texto.length, ...estilo});
    }
    for (const hijo of nodo.childNodes) recorrer(hijo, estilo);
  };
  for (const hijo of editor.childNodes) recorrer(hijo, vaNotaEstilo({}, tamano));
  return {texto, formato: vaNotaNormalizar(texto, {tamano, rangos})};
}

function vaNotaSeleccion(editor) {
  const sel = window.getSelection();
  if (!sel?.rangeCount) return null;
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.startContainer) || !editor.contains(range.endContainer)) return null;
  const previo = range.cloneRange();
  previo.selectNodeContents(editor);
  previo.setEnd(range.startContainer, range.startOffset);
  const inicio = previo.toString().length;
  return {inicio, fin: inicio + range.toString().length};
}

function vaNotaRestaurarSeleccion(editor, seleccion) {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  const puntos = [];
  let pos = 0, nodo;
  while ((nodo = walker.nextNode())) {
    puntos.push({nodo, inicio: pos, fin: pos + nodo.length}); pos += nodo.length;
  }
  const ubicar = offset => {
    const p = puntos.find(p => offset <= p.fin) || puntos[puntos.length - 1];
    return p ? [p.nodo, Math.max(0, Math.min(p.nodo.length, offset - p.inicio))] : [editor, 0];
  };
  const range = document.createRange();
  range.setStart(...ubicar(seleccion.inicio)); range.setEnd(...ubicar(seleccion.fin));
  const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
}

function vaMontarEditorNota(editor, toolbar, datos, alCambiar = () => {}) {
  const eventos = new AbortController(), signal = eventos.signal;
  let texto = String(datos.texto || ''), formato = vaNotaNormalizar(texto, datos.formato);
  if (!datos.soloFormato) ({texto, formato} = vaNotaPrepararMarkdown(texto, formato));
  let seleccion = null, historial = [], futuros = [];
  editor.contentEditable = datos.soloFormato ? 'false' : 'true';
  if (datos.soloFormato) { editor.tabIndex = 0; editor.setAttribute('aria-readonly', 'true'); }
  editor.spellcheck = true;
  editor.classList.add('va-nota-editor');
  editor.setAttribute('role', 'textbox');
  editor.setAttribute('aria-multiline', 'true');
  editor.setAttribute('aria-label', datos.label || 'Texto de la nota');
  const barra = vaCrearBarraNota(toolbar);
  let api;
  const activos = () => {
    const rango = vaNotaSeleccion(editor) || seleccion;
    return formato.rangos.filter(r => !rango || rango.inicio === rango.fin ?
      !rango || (r.inicio <= rango.inicio && r.fin > rango.inicio) : r.fin > rango.inicio && r.inicio < rango.fin);
  };
  const actualizar = () => { if (barra.activo === api) barra.reflejar(); };
  const pintar = () => {
    editor.style.fontSize = `${formato.tamano}px`;
    const fuente = vaEstiloFuenteUsuario();
    editor.style.fontFamily = datos.soloFormato ? fuente.familiaVersiculo : fuente.familia;
    editor.innerHTML = datos.renderizar ? datos.renderizar(texto, formato) : vaNotaHTML(texto, formato);
    actualizar();
  };
  const avisar = () => { actualizar(); alCambiar({texto, formato}); };
  const recordar = () => {
    historial.push({texto, formato, seleccion});
    if (historial.length > 60) historial.shift();
    futuros = [];
  };
  const cambiar = (campo, valor) => {
    seleccion = vaNotaSeleccion(editor) || seleccion;
    const inicio = seleccion && seleccion.inicio !== seleccion.fin ? seleccion.inicio : 0;
    const fin = seleccion && seleccion.inicio !== seleccion.fin ? seleccion.fin : texto.length;
    recordar();
    const aplicar = estilo => {
      if (campo === 'tamano') estilo.tamano = Math.min(160, Math.max(7, datos.escalaGlobal && inicio === 0 && fin === texto.length ? estilo.tamano * Number(valor) / formato.tamano : Number(valor) || estilo.tamano));
      else if (campo === 'escala') estilo.tamano = Math.min(160, Math.max(7, estilo.tamano * valor));
      else if (campo === 'fondo') estilo.fondo = vaNotaColorSeguro(valor);
      else estilo[campo] = valor;
      return estilo;
    };
    const rangos = [];
    for (const r of formato.rangos) {
      if (r.fin <= inicio || r.inicio >= fin) { rangos.push(r); continue; }
      if (r.inicio < inicio) rangos.push({...r, fin: inicio});
      rangos.push({...aplicar(vaNotaEstilo(r)), inicio: Math.max(inicio, r.inicio), fin: Math.min(fin, r.fin)});
      if (r.fin > fin) rangos.push({...r, inicio: fin});
    }
    const parcial = datos.escalaGlobal && seleccion && seleccion.inicio !== seleccion.fin;
    const base = parcial ? formato.tamano : campo === 'tamano' ? Number(valor) : campo === 'escala' ? formato.tamano * valor : formato.tamano;
    formato = vaNotaNormalizar(texto, {tamano: base, rangos});
    const seleccionAplicada = seleccion && {...seleccion};
    pintar(); editor.focus({preventScroll: true});
    seleccion = seleccionAplicada;
    if (seleccion) vaNotaRestaurarSeleccion(editor, seleccion);
    avisar();
  };
  const insertar = (contenido, markdown = false) => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || !vaNotaSeleccion(editor)) editor.focus();
    const rango = window.getSelection()?.rangeCount ? window.getSelection().getRangeAt(0) : null;
    if (!rango || !editor.contains(rango.commonAncestorContainer)) return;
    rango.deleteContents();
    let node = document.createTextNode(contenido), ultimo = node;
    if (markdown) {
      const preparado = vaNotaPrepararMarkdown(contenido, {tamano: formato.tamano});
      const plantilla = document.createElement('template');
      plantilla.innerHTML = vaNotaHTML(preparado.texto, preparado.formato);
      node = plantilla.content;
      ultimo = node.lastChild;
    }
    rango.insertNode(node);
    if (ultimo) rango.setStartAfter(ultimo);
    rango.collapse(true); sel.removeAllRanges(); sel.addRange(rango);
    leer();
  };
  const leer = () => {
    recordar();
    const nuevo = vaNotaLeerDOM(editor, formato.tamano);
    texto = nuevo.texto; formato = nuevo.formato; seleccion = vaNotaSeleccion(editor); avisar();
  };
  editor.addEventListener('focus', () => { seleccion = vaNotaSeleccion(editor); barra.activar(api); }, {signal});
  editor.addEventListener('input', leer, {signal});
  editor.addEventListener('beforeinput', e => {
    if (datos.soloFormato) { e.preventDefault(); return; }
    if (['insertParagraph', 'insertLineBreak'].includes(e.inputType)) { e.preventDefault(); insertar('\n'); }
  }, {signal});
  editor.addEventListener('paste', e => { e.preventDefault(); if (datos.soloFormato) return; insertar(e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n'), true); }, {signal});
  editor.addEventListener('blur', () => {
    if (datos.soloFormato) return;
    const preparado = vaNotaPrepararMarkdown(texto, formato);
    if (preparado.texto === texto) return;
    ({texto, formato} = preparado);
    seleccion = null;
    pintar();
    avisar();
  }, {signal});
  editor.addEventListener('drop', e => { e.preventDefault(); }, {signal});
  editor.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase(), campo = {b: 'bold', i: 'italic', u: 'underline'}[key];
    if (campo) { e.preventDefault(); seleccion = vaNotaSeleccion(editor); cambiar(campo, !activos().length || !activos().every(r => r[campo])); }
    if (key === 'z' || key === 'y') {
      e.preventDefault();
      const rehacer = key === 'y' || e.shiftKey;
      const origen = rehacer ? futuros : historial, destino = rehacer ? historial : futuros;
      const anterior = origen.pop();
      if (anterior) {
        destino.push({texto, formato, seleccion});
        ({texto, formato, seleccion} = anterior);
        pintar(); if (seleccion) vaNotaRestaurarSeleccion(editor, seleccion); avisar();
      }
    }
  }, {signal});
  document.addEventListener('selectionchange', () => {
    const actual = vaNotaSeleccion(editor);
    if (actual) { seleccion = actual; barra.activar(api); }
  }, {signal});
  api = {
    capturar: () => { seleccion = vaNotaSeleccion(editor) || seleccion; },
    aplicar: cambiar,
    estado: () => {
      const rangos = activos();
      return {
        tamano: datos.escalaGlobal && (!seleccion || seleccion.inicio === seleccion.fin) ? formato.tamano : rangos[0]?.tamano || formato.tamano, fondo: rangos[0]?.fondo || '',
        ...Object.fromEntries(['bold', 'italic', 'underline', 'upper'].map(k => [k, !!rangos.length && rangos.every(r => r[k])]))
      };
    },
    leer: () => ({texto, formato}),
    cargar: (contenido, estilos = {}) => {
      texto = String(contenido || ''); formato = vaNotaNormalizar(texto, estilos);
      if (!datos.soloFormato) ({texto, formato} = vaNotaPrepararMarkdown(texto, formato));
      seleccion = null; historial = []; futuros = []; pintar(); alCambiar({texto, formato});
    },
    escalar: factor => { seleccion = null; window.getSelection()?.removeAllRanges(); cambiar('escala', factor); },
    destruir: () => { eventos.abort(); barra.retirar(api); }
  };
  barra.editores.add(api);
  if (!barra.activo) barra.activo = api;
  pintar();
  return api;
}

function vaCargarEditorNota(m = {}) {
  const input = document.getElementById('marcadorNota');
  if (!input) return;
  if (!input.__vaNotaEditor) {
    const toolbar = document.createElement('div'), editor = document.createElement('div');
    editor.id = 'vaTextoNota';
    toolbar.id = 'vaNotaEstilos';
    input.__vaNotaToolbar = toolbar;
    editor.dataset.placeholder = input.placeholder || 'Escribí tu nota…';
    input.before(toolbar, editor);
    input.style.setProperty('display', 'none', 'important');
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    for (const label of document.querySelectorAll('label[for="marcadorNota"]')) label.htmlFor = editor.id;
    // Los módulos que siguen usando textarea.value (incluido ABC) se sincronizan.
    const propiedad = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
    let desdeEditor = false;
    if (propiedad?.get && propiedad?.set) Object.defineProperty(input, 'value', {
      configurable: true,
      get() { return propiedad.get.call(this); },
      set(valor) {
        propiedad.set.call(this, valor);
        if (!desdeEditor) this.__vaNotaEditor?.cargar(String(valor ?? ''));
      }
    });
    input.__vaNotaEditor = vaMontarEditorNota(editor, toolbar, {texto: input.value}, estado => {
      desdeEditor = true;
      input.value = estado.texto;
      desdeEditor = false;
      input.dispatchEvent(new Event('input', {bubbles: true}));
    });
  }
  input.__vaNotaEditor.cargar(m.nota ?? input.value, m.notaFormato || {});
  input.__vaVersiculoFormato = m.versiculoFormato || null;
  vaFijarAccionesNota();
}

function vaFormatoNotaActual() {
  const input = document.getElementById('marcadorNota');
  return input?.__vaNotaEditor?.leer().formato || vaNotaNormalizar(input?.value || '');
}

function vaEsNotaGuardada(m = {}) {
  if (['itemPalabra', 'formatoPalabra'].includes(m.tipo)) return false;
  return !!(String(m.nota || '').trim() || String(m.titulo || '').trim() || itemsMarcadorDesdeData(m).length || String(m.abcTexto || '').trim());
}



function notaShareColorContraste(color = "#fff3b0") {
  const c = String(color || "#fff3b0").trim();

  if (c.startsWith("rgb")) {
    const nums = c.match(/\d+/g)?.map(Number) || [255, 255, 255];
    const lum = (0.299 * nums[0]) + (0.587 * nums[1]) + (0.114 * nums[2]);
    return lum > 155 ? "#000000" : "#ffffff";
  }

  let hex = c.replace("#", "");
  if (hex.length === 3) {
    hex = hex.split("").map(x => x + x).join("");
  }

  const rgb = [0, 2, 4].map(inicio => parseInt(hex.slice(inicio, inicio + 2), 16));
  const [r, g, b] = rgb.map(valor => Number.isFinite(valor) ? valor : 255);

  const lum = (0.299 * r) + (0.587 * g) + (0.114 * b);
  return lum > 155 ? "#000000" : "#ffffff";
}

function notaShareNombreArchivo(titulo = "nota") {
  const limpio = String(titulo || "nota")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 46);

  return `nota_${limpio || "vida_abundante"}.png`;
}

function notaShareFondoPantallaActual() {
  const ids = document.body.classList.contains("en-panel")
    ? ["fondoPanel", "fondoCompartidos", "fondoBiblia"]
    : ["fondoCompartidos", "fondoPanel", "fondoBiblia"];

  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el) continue;

    const bg = getComputedStyle(el).backgroundImage;
    if (bg && bg !== "none") {
      return bg;
    }
  }

  return "";
}

function notaShareExtraerUrlFondo(cssBackground = "") {
  const match = String(cssBackground || "").match(/url\((['"]?)(.*?)\1\)/i);
  return match?.[2] || "";
}

const notaShareFondosCache = new Map();
async function notaShareAplicarFondoSeguro(stage) {
  // ✅ Fondo base seguro mientras se prepara la imagen real
  stage.style.backgroundImage =
    "linear-gradient(145deg, rgba(255,214,232,.82), rgba(209,238,255,.82))";

  const cssFondo = notaShareFondoPantallaActual();
  const urlRaw = notaShareExtraerUrlFondo(cssFondo);

  if (!urlRaw || typeof fetchPanelImagenBlob !== "function") return;

  try {
    const urlAbsoluta = new URL(urlRaw, window.location.href).href;

    // ✅ Usa el Worker/proxy que ya tenés en biblia.js.
    // La imagen usa un blob seguro y reutiliza la descarga del fondo.
    if (!notaShareFondosCache.has(urlAbsoluta)) {
      const pendiente = fetchPanelImagenBlob(urlAbsoluta, "fondo_nota.jpg").catch(error => { notaShareFondosCache.delete(urlAbsoluta); throw error; });
      notaShareFondosCache.set(urlAbsoluta, pendiente);
      if (notaShareFondosCache.size > 4) notaShareFondosCache.delete(notaShareFondosCache.keys().next().value);
    }
    const blob = await notaShareFondosCache.get(urlAbsoluta);
    const objectUrl = URL.createObjectURL(blob);

    stage.__notaShareFondoObjectUrl = objectUrl;

    stage.style.backgroundImage = `
      linear-gradient(rgba(255,255,255,.40), rgba(255,255,255,.40)),
      url("${objectUrl}")
    `;
  } catch (e) {
    console.warn("No pude cargar el fondo visual de la nota. Uso fondo suave.", e);
  }
}

function notaShareRangoVersiculos(numeros = []) {
  const nums = [...new Set(
    (numeros || [])
      .map(Number)
      .filter(n => Number.isFinite(n))
  )].sort((a, b) => a - b);

  if (!nums.length) return "";

  const rangos = [];
  let inicio = nums[0];
  let fin = nums[0];

  for (let i = 1; i < nums.length; i++) {
    const actual = nums[i];

    if (actual === fin + 1) {
      fin = actual;
      continue;
    }

    rangos.push(inicio === fin ? `${inicio}` : `${inicio}-${fin}`);
    inicio = actual;
    fin = actual;
  }

  rangos.push(inicio === fin ? `${inicio}` : `${inicio}-${fin}`);

  return rangos.join(" y ");
}

function notaShareTextoVersiculoMarcador(m = {}) {
  if (m?.origen === "abc") {
    return String(m.abcTexto || "").trim();
  }

  const guardado = String(m.textoVersiculo || m.textoBiblico || "");
  if (guardado.trim()) return guardado;

  const items = itemsMarcadorDesdeData(m);
  if (!items.length) return "";

  return textoVersiculosMarcadorPlano(items);
}

function notaShareReferenciaMarcador(m = {}) {
  if (m.ref) return String(m.ref).trim();
  const items=itemsMarcadorDesdeData(m);
  if(items.length)return referenciaMarcadorEnOrden(items);

  if (m.libro && m.capitulo && (m.versiculos || []).length) {
    const rango = notaShareRangoVersiculos(m.versiculos);
    return `${m.libro} ${m.capitulo}:${rango}`;
  }

  if (m.libro && m.capitulo) {
    return `${m.libro} ${m.capitulo}`;
  }

  return "Nota";
}

function notaShareFechaHora(ts) {
  if (!ts) return "";

  try {
    return new Date(Number(ts)).toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

function vaFormatoVersiculoGuardado(texto, formato) {
  const guardado = Array.isArray(formato?.rangos)
    ? formato.rangos
    : Object.values(formato?.rangos || {});
  const rangos = guardado.filter(r => r && Number.isInteger(r.inicio) &&
    Number.isInteger(r.fin) && r.inicio >= 0 && r.fin > r.inicio && r.inicio < texto.length);
  const tamano = Number(formato?.tamano) || 18;
  return {
    ...formato, tamano,
    rangos: rangos.length ? rangos : [{inicio: 0, fin: texto.length, tamano, bold: true, italic: true}]
  };
}

function notaShareDatosDesdeMarcador(m = {}) {
  const referencia = notaShareReferenciaMarcador(m);
  const fecha = notaShareFechaHora(m.fecha);
  const nota = vaNotaPrepararMarkdown(m.nota, m.notaFormato);
  const versiculo = notaShareTextoVersiculoMarcador(m);

  return {
    titulo: String(m.titulo || "Nota").trim() || "Nota",
    referencia,
    meta: [referencia, fecha].filter(Boolean).join(" · "),
    versiculo,
    texto: nota.texto,
    referencias:referenciasDePublicacion(m),
    notaFormato: nota.formato,
    versiculoFormato: vaFormatoVersiculoGuardado(versiculo, m.versiculoFormato),
    fondo: String(m.color || "#fff3b0").trim(),
    fuente: vaEstiloFuenteUsuario()
  };
}

function notaShareCanvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error("No se pudo convertir la nota a PNG."));
          return;
        }

        resolve(blob);
      }, "image/png", 0.98);
    } catch (e) {
      reject(e);
    }
  });
}

// Imagen ajustada al texto; el alto reel solo fija el límite de cada página. La edición de la imagen no modifica la nota guardada.
function notaShareModelo(datos = {}) {
  if (datos.imagenNota) return JSON.parse(JSON.stringify(datos.imagenNota));
  const fuente = datos.fuente || vaEstiloFuenteUsuario();
  let texto = ''; const rangos = [], bloques = [];
  const agregar = (tipo, valor, tamano, antes, formato = null, estilo = {}) => {
    if (!String(valor || '').length) return;
    if (texto) texto += '\n';
    const inicio = texto.length; texto += String(valor);
    const f = vaNotaNormalizar(String(valor), formato || {tamano});
    for (const r of f.rangos) rangos.push({...r, ...estilo, tamano: r.tamano * tamano / f.tamano, inicio: inicio + r.inicio, fin: inicio + r.fin});
    bloques.push({tipo, inicio, fin: texto.length, antes});
  };
  agregar('titulo', datos.titulo, 27, 0, null, {bold: true});
  agregar('versiculo', datos.versiculo, 22, 7, datos.versiculoFormato, datos.versiculoFormato ? {} : {bold: fuente.bold, italic: fuente.italic});
  agregar('citas', datos.referencia, 12, 5, null, {bold: false, italic: false});
  agregar('nota', datos.texto, 22, 10, datos.notaFormato, datos.notaFormato ? {} : {bold: fuente.bold, italic: fuente.italic});
  agregar('firma', 'Vida Abundante App', 7, 12, null, {bold: false, italic: false});
  return {texto, bloques, fuente, formato: vaNotaNormalizar(texto, {tamano: 22, rangos}), caja: {x: 44, y: 44, ancho: 452, alto: 832}};
}

function notaShareActualizarBloques(modelo, texto) {
  const anterior = modelo.texto;
  if (anterior === texto) return;
  let inicio = 0, cola = 0;
  while (inicio < anterior.length && inicio < texto.length && anterior[inicio] === texto[inicio]) inicio++;
  while (cola < anterior.length - inicio && cola < texto.length - inicio && anterior[anterior.length - 1 - cola] === texto[texto.length - 1 - cola]) cola++;
  const finViejo = anterior.length - cola, finNuevo = texto.length - cola, delta = texto.length - anterior.length;
  for (const b of modelo.bloques || []) {
    b.inicio = b.inicio <= inicio ? b.inicio : b.inicio >= finViejo ? b.inicio + delta : inicio;
    b.fin = b.fin < inicio ? b.fin : b.fin >= finViejo ? b.fin + delta : finNuevo;
  }
}

function notaShareBloques(modelo) {
  const bloques = (modelo.bloques || []).filter(b => b.fin > b.inicio && b.inicio >= 0 && b.fin <= modelo.texto.length).sort((a,b) => a.inicio - b.inicio);
  let pos = 0;
  for (const b of bloques) {
    if (b.inicio < pos || modelo.texto.slice(pos, b.inicio).trim()) return [{tipo: 'nota', inicio: 0, fin: modelo.texto.length, antes: 0}];
    pos = b.fin;
  }
  if (!bloques.length || modelo.texto.slice(pos).trim()) return [{tipo: 'nota', inicio: 0, fin: modelo.texto.length, antes: 0}];
  return bloques;
}

function notaShareHTMLBloques(modelo) {
  const bloques = notaShareBloques(modelo);
  return bloques.map((b,i) => {
    const separador = i ? `<span style="display:none">${marcadorEscapeHTML(modelo.texto.slice(bloques[i-1].fin,b.inicio))}</span>` : '';
    return `${separador}<span class="va-nota-bloque" style="display:block;font-size:7px;line-height:1.4;margin-top:${i ? b.antes : 0}px;font-family:${String(b.tipo === 'versiculo' ? modelo.fuente?.familiaVersiculo || modelo.fuente?.familia : modelo.fuente?.familia || 'inherit').replace(/"/g,'&quot;')};text-align:${b.tipo === 'firma' ? 'right' : 'left'};opacity:${b.tipo === 'citas' ? '.7' : '1'}">${vaNotaHTML(modelo.texto, modelo.formato, 1, b.inicio, b.fin)}</span>`;
  }).join('');
}

function notaShareCrearNodo(datos = {}) {
  const modelo = notaShareModelo(datos), stage = document.createElement('div');
  stage.className = 'nota-share-stage'; stage.style.height = `${modelo.altoImagen || 960}px`;
  stage.style.backgroundImage = 'linear-gradient(145deg, rgba(255,214,232,.82), rgba(209,238,255,.82))';
  stage.style.color = notaShareColorContraste(datos.fondo || '#fff3b0');
  stage.style.fontFamily = modelo.fuente?.familia || vaEstiloFuenteUsuario().familia;
  const card = document.createElement('div'); card.className = 'nota-share-card';
  card.style.backgroundColor = vaNotaColorSeguro(datos.fondo) || '#fff3b0';
  const box = document.createElement('div'); box.className = 'nota-share-textbox'; notaShareColocarCaja(box, modelo.caja);
  const contenido = document.createElement('div'); contenido.className = 'va-nota-editor nota-share-contenido';
  contenido.innerHTML = notaShareHTMLBloques(modelo); box.appendChild(contenido); stage.append(card, box); document.body.appendChild(stage);
  return stage;
}

function notaShareColocarCaja(box, caja) {
  Object.assign(box.style, {left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.ancho}px`, height: `${caja.alto}px`});
}

function notaShareFont(estilo, fuente) {
  return `${estilo.italic ? 'italic' : 'normal'} ${estilo.bold ? '700' : '400'} ${estilo.tamano}px ${estilo.familia || fuente.familia}`;
}

async function notaShareEsperarFuentes(modelo) {
  if (!document.fonts) return;
  const fuente = modelo.fuente || vaEstiloFuenteUsuario();
  const fuentes = new Set(vaNotaNormalizar(modelo.texto, modelo.formato).rangos.flatMap(r => [fuente.familia, fuente.familiaVersiculo || fuente.familia].map(familia => notaShareFont({...r, familia}, fuente))));
  await Promise.all(Array.from(fuentes, f => document.fonts.load(f).catch(() => [])));
  await document.fonts.ready;
}

// El mismo plan de líneas mide, pagina y dibuja el PNG; no se captura texto HTML.
function notaSharePlanTexto(modelo, contexto = null, desde = 0, hasta = modelo.texto.length, medidasCache = new Map()) {
  const ctx = contexto || document.createElement('canvas').getContext('2d');
  if (!ctx) throw new Error('No pude iniciar el lienzo de la nota.');
  const fuente = modelo.fuente || vaEstiloFuenteUsuario(), formato = vaNotaNormalizar(modelo.texto, modelo.formato);
  const ancho = modelo.caja.ancho, lineas = [];
  const segmentos = texto => typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('es', {granularity: 'grapheme'}).segment(texto)].map(s => s.segment) : Array.from(texto);
  const agrupar = caracteres => {
    const grupos = [];
    for (const c of caracteres) {
      const font = notaShareFont(c.estilo, fuente), clave = font + '|' + c.estilo.fondo + '|' + c.estilo.underline + '|' + c.estilo.tachado + '|' + c.estilo.upper;
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.clave === clave) { ultimo.original += c.original; ultimo.texto += c.texto; ultimo.fin = c.fin; }
      else grupos.push({clave, font, estilo: c.estilo, original: c.original, texto: c.texto, inicio: c.inicio, fin: c.fin});
    }
    for (const g of grupos) {
      const clave = g.font + '|' + g.texto;
      if (!medidasCache.has(clave)) {ctx.font = g.font; medidasCache.set(clave, ctx.measureText(g.texto).width);}
      g.ancho = medidasCache.get(clave);
    }
    return grupos;
  };
  const medir = caracteres => agrupar(caracteres).reduce((n,g) => n + g.ancho, 0);
  for (const original of notaShareBloques(modelo)) {
    if (original.fin <= desde || original.inicio >= hasta || original.tipo === 'firma' && hasta < modelo.texto.length) continue;
    const bloque = {...original, inicio: Math.max(desde, original.inicio), fin: Math.min(hasta, original.fin), antes: original.inicio < desde ? 0 : original.antes};
    const primeraLineaBloque = lineas.length;
    let pos = bloque.inicio, pendiente = [], primera = true;
    const agregarLinea = (salto = '') => {
      const grupos = agrupar(pendiente), tamano = grupos.length ? Math.max(...grupos.map(g => g.estilo.tamano)) : formato.tamano;
      const alto = Math.ceil(tamano * 1.4);
      lineas.push({grupos, original: pendiente.map(c=>c.original).join('') + salto, alto, antes: primera ? bloque.antes : 0, tipo: bloque.tipo,
        ancho: grupos.reduce((n,g)=>n+g.ancho,0), inicio: pendiente[0]?.inicio ?? pos, fin: pendiente.at(-1)?.fin ?? pos});
      pendiente = []; primera = false;
    };
    const caracteres = segmentos(modelo.texto.slice(bloque.inicio, bloque.fin)).map(original => {
      const inicio = pos; pos += original.length;
      const r = formato.rangos.find(r => inicio >= r.inicio && inicio < r.fin) || vaNotaEstilo({}, formato.tamano);
      return {original, texto: r.upper ? original.toLocaleUpperCase('es') : original, inicio, fin: pos, estilo: {...r, familia: r.codigo ? 'monospace' : bloque.tipo === 'versiculo' ? fuente.familiaVersiculo || fuente.familia : fuente.familia}};
    });
    const tokens = [];
    for (const c of caracteres) {
      if (/[\r\n]/.test(c.original)) tokens.push([c]);
      else {
        const ultimo = tokens.at(-1), espacio = /^\s+$/u.test(c.original);
        if (ultimo && !/[\r\n]/.test(ultimo[0].original) && /^\s+$/u.test(ultimo[0].original) === espacio) ultimo.push(c);
        else tokens.push([c]);
      }
    }
    for (const token of tokens) {
      if (/[\r\n]/.test(token[0].original)) { agregarLinea(token.map(c=>c.original).join('')); continue; }
      if (pendiente.length && medir([...pendiente,...token]) > ancho) agregarLinea();
      for (const c of token) {
        if (medir([c]) > ancho + .01) throw new Error('Una letra no cabe. Agrandá el recuadro o reducí la letra.');
        if (pendiente.length && medir([...pendiente,c]) > ancho + .01) agregarLinea();
        pendiente.push(c);
      }
    }
    if (pendiente.length || !caracteres.length) agregarLinea();
    const recuperado = lineas.slice(primeraLineaBloque).map(l=>l.original).join('');
    if (recuperado !== modelo.texto.slice(bloque.inicio,bloque.fin)) throw new Error('La verificación del texto falló. No se generó una imagen incompleta.');
  }
  return lineas;
}

function notaSharePaginar(modelo) {
  const ctx = document.createElement('canvas').getContext('2d'), medidas = new Map();
  const lineas = notaSharePlanTexto(modelo, ctx, 0, modelo.texto.length, medidas), firma = lineas.filter(l => l.tipo === 'firma');
  const firmaAlto = firma.reduce((n,l)=>n+l.alto,0), reserva = firma.length ? firmaAlto + 12 : 0;
  const limite = 960 - modelo.caja.y - 44 - reserva;
  const paginas = paginarNotaConSentido({texto: modelo.texto, bloques: notaShareBloques(modelo), limite,
    medir: (desde, hasta) => notaSharePlanTexto(modelo, ctx, desde, hasta, medidas)});
  return paginas.map(pagina => {
    const altoTexto = Math.max(1, pagina.alto + reserva), altoImagen = Math.ceil(modelo.caja.y + altoTexto + 44);
    if (altoImagen > 960) throw new Error('El texto supera el espacio disponible. Reducí la letra o movelo más arriba.');
    return {...pagina, firma, altoTexto, altoImagen};
  });
}

function notaSharePintarLineas(ctx, lineas, caja, color, firmaY = null) {
  let yFirma = firmaY;
  for (const l of lineas) {
    const y = firmaY === null ? caja.y + l.y : yFirma;
    let x = caja.x + (l.tipo === 'firma' ? Math.max(0,caja.ancho-l.ancho) : 0);
    const medidas = l.grupos.map(g => { ctx.font = g.font; return ctx.measureText(g.texto); });
    const ascenso = Math.max(0,...medidas.map((m,i)=>m.actualBoundingBoxAscent || l.grupos[i].estilo.tamano*.85));
    const descenso = Math.max(0,...medidas.map((m,i)=>m.actualBoundingBoxDescent || l.grupos[i].estilo.tamano*.2));
    const base = y + (l.alto-ascenso-descenso)/2+ascenso;
    const grupos = l.grupos.map(g=>{const dibujar={...g,x};x+=g.ancho;return dibujar;});
    // Primero todos los fondos: ninguno puede tapar letras cursivas de otro tramo.
    for (const g of grupos) if (g.estilo.fondo) {
      ctx.fillStyle=g.estilo.fondo;ctx.fillRect(g.x,base-ascenso-1,g.ancho,ascenso+descenso+2);
    }
    for (const g of grupos) {
      ctx.font=g.font;ctx.textBaseline='alphabetic';
      ctx.fillStyle=g.estilo.fondo ? notaShareColorContraste(g.estilo.fondo) : color;
      ctx.globalAlpha=l.tipo==='citas' ? .7 : 1;
      ctx.fillText(g.texto,g.x,base);
      if(g.estilo.underline){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(1,g.estilo.tamano*.045);ctx.beginPath();ctx.moveTo(g.x,base+Math.max(2,descenso*.5));ctx.lineTo(g.x+g.ancho,base+Math.max(2,descenso*.5));ctx.stroke();}
      if(g.estilo.tachado){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=Math.max(1,g.estilo.tamano*.045);ctx.beginPath();ctx.moveTo(g.x,base-ascenso*.35);ctx.lineTo(g.x+g.ancho,base-ascenso*.35);ctx.stroke();}
      ctx.globalAlpha=1;
    }
    if(firmaY!==null)yFirma+=l.alto;
  }
}

async function notaShareGenerarArchivo(datos = {}) {
  const modelo = notaShareModelo(datos); await notaShareEsperarFuentes(modelo);
  const paginas = notaSharePaginar(modelo), numero = Math.max(0,Number(modelo.pagina || 1)-1);
  if (!datos.imagenNota?.pagina && paginas.length > 1) throw new Error('La nota necesita varias imágenes. Generala desde su vista de imagen.');
  const pagina = paginas[numero]; if (!pagina) throw new Error('No encontré esa página de la nota.');
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=pagina.altoImagen*2;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No pude iniciar el lienzo.');ctx.scale(2,2);
  const grad=ctx.createLinearGradient(0,0,540,pagina.altoImagen);grad.addColorStop(0,'#ffe5ef');grad.addColorStop(1,'#d1eeff');ctx.fillStyle=grad;ctx.fillRect(0,0,540,pagina.altoImagen);
  const stage={style:{}};
  try {
    await notaShareAplicarFondoSeguro(stage);
    if(stage.__notaShareFondoObjectUrl){
      const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=stage.__notaShareFondoObjectUrl;});
      const factor=Math.max(540/img.naturalWidth,pagina.altoImagen/img.naturalHeight),w=img.naturalWidth*factor,h=img.naturalHeight*factor;
      ctx.drawImage(img,(540-w)/2,(pagina.altoImagen-h)/2,w,h);ctx.fillStyle='rgba(255,255,255,.4)';ctx.fillRect(0,0,540,pagina.altoImagen);
    }
    ctx.fillStyle=vaNotaColorSeguro(datos.fondo)||'#fff3b0';ctx.beginPath();if(ctx.roundRect)ctx.roundRect(20,20,500,pagina.altoImagen-40,26);else ctx.rect(20,20,500,pagina.altoImagen-40);ctx.fill();
    const color=notaShareColorContraste(datos.fondo||'#fff3b0');notaSharePintarLineas(ctx,pagina.lineas,modelo.caja,color);
    const firmaY=pagina.altoImagen-44-pagina.firma.reduce((n,l)=>n+l.alto,0);notaSharePintarLineas(ctx,pagina.firma,modelo.caja,color,firmaY);
    const blob=await notaShareCanvasBlob(canvas),total=paginas.length;
    const nombre=notaShareNombreArchivo(datos.titulo).replace(/\.png$/i,total>1?`_${String(numero+1).padStart(2,'0')}-de-${total}.png`:'.png');
    return new File([blob],nombre,{type:'image/png'});
  } finally { if(stage.__notaShareFondoObjectUrl)URL.revokeObjectURL(stage.__notaShareFondoObjectUrl); }
}

window.notaPrepararComoImagen = async function(datos = {}, claveBase = 'nota') {
  return notaShareGenerarArchivo({...datos,titulo:datos.titulo||claveBase});
};

async function notaShareEditarImagen(datos, claveBase = 'nota') {
  const modelo = notaShareModelo(datos);
  const anterior = document.activeElement;
  const modal = document.createElement('div');
  modal.className = 'va-nota-imagen-modal';
  modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Editar imagen de la nota');
  const dialogo = document.createElement('div'); dialogo.className = 'va-nota-imagen-dialogo';
  const cabecera = document.createElement('div'); cabecera.className = 'va-nota-imagen-cabecera';
  const titulo = document.createElement('strong'); titulo.textContent = 'Imagen para compartir';
  const cerrar = document.createElement('button'); cerrar.type = 'button'; cerrar.textContent = 'Cerrar';
  cabecera.append(titulo, cerrar);
  const toolbar = document.createElement('div');
  const ayuda = document.createElement('p'); ayuda.className = 'va-nota-imagen-ayuda';
  ayuda.textContent = 'Seleccioná palabras para darles estilo. Mové o escalá el texto desde las esquinas de su recuadro.';
  const frame = document.createElement('div'); frame.className = 'va-nota-imagen-preview';
  const stage = notaShareCrearNodo({...datos, imagenNota: modelo}); stage.classList.add('nota-share-stage--editor');
  frame.appendChild(stage);
  const box = stage.querySelector('.nota-share-textbox'); box.classList.add('va-nota-caja-editable');
  const text = box.querySelector('.nota-share-contenido');
  const estado = document.createElement('p'); estado.className = 'va-nota-imagen-estado'; estado.setAttribute('role', 'status');
  const acciones = document.createElement('div'); acciones.className = 'va-nota-imagen-acciones';
  const generar = document.createElement('button'); generar.type = 'button'; generar.textContent = 'Generar imagen';
  const usar = document.createElement('button'); usar.type = 'button'; usar.hidden = true;
  usar.textContent = 'Compartir';
  const descargar = document.createElement('button'); descargar.type = 'button'; descargar.hidden = true; descargar.textContent = 'Descargar';
  acciones.append(generar, descargar, usar);
  const trabajo = document.createElement('div'); trabajo.className = 'va-nota-imagen-trabajo';
  trabajo.append(ayuda, frame, estado);
  dialogo.append(cabecera, toolbar, trabajo, acciones); modal.appendChild(dialogo);
  document.body.appendChild(modal);
  let escala = 1, files = null, ocupado = false, cerrado = false, timer;
  const recalcular = () => {
    const paginas = notaSharePaginar(modelo);
    modelo.caja.alto = paginas[0].altoTexto;
    modelo.altoImagen = paginas[0].altoImagen;
    notaShareColocarCaja(box, modelo.caja);
    stage.style.height = `${modelo.altoImagen}px`;
    frame.style.height = `${modelo.altoImagen * escala}px`;
    const varias = paginas.length > 1;
    estado.classList.toggle('va-nota-desborde', varias);
    estado.textContent = varias ? `El texto supera el alto máximo. Se necesitan ${paginas.length} imágenes con esta letra.` : '';
    generar.textContent = varias ? `Generar ${paginas.length} imágenes` : 'Generar imagen';
    return paginas;
  };
  const actualizar = () => {
    if (cerrado) return;
    files = null; usar.hidden = true; descargar.hidden = true;
    estado.textContent = ''; estado.classList.remove('va-nota-desborde');
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { recalcular(); } catch (e) { estado.textContent = e.message; }
    }, 60);
  };
  const editor = vaMontarEditorNota(text, toolbar, {
    texto: modelo.texto, formato: modelo.formato, label: 'Texto de la imagen', escalaGlobal: true,
    renderizar: (texto, formato) => { notaShareActualizarBloques(modelo, texto); modelo.texto = texto; modelo.formato = formato; return notaShareHTMLBloques(modelo); }
  }, nuevo => {
    notaShareActualizarBloques(modelo, nuevo.texto); modelo.texto = nuevo.texto; modelo.formato = nuevo.formato; actualizar();
  });
  const ajustar = () => {
    escala = Math.min(1, frame.clientWidth / 540);
    stage.style.transform = `scale(${escala})`;
    frame.style.height = `${(modelo.altoImagen || 960) * escala}px`;
  };
  const resize = new ResizeObserver(ajustar); resize.observe(frame); ajustar();
  const registrarAsa = (clase, simbolo, nombre, redimensionar) => {
    const asa = document.createElement('button'); asa.type = 'button'; asa.className = `va-nota-asa ${clase}`;
    asa.textContent = simbolo; asa.title = nombre; asa.setAttribute('aria-label', nombre); box.appendChild(asa);
    let arrastre = null;
    asa.onpointerdown = e => {
      e.preventDefault(); arrastre = {x: e.clientX, y: e.clientY, ...modelo.caja};
      asa.setPointerCapture(e.pointerId);
    };
    const mover = (dx, dy, original = {...modelo.caja}) => {
      if (redimensionar) {
        const proyeccion = 1 + (dx * original.ancho + dy * original.alto) / (original.ancho ** 2 + original.alto ** 2);
        const ancho = Math.max(100, Math.min(516 - original.x, original.ancho * proyeccion));
        const factor = ancho / modelo.caja.ancho;
        modelo.caja.ancho = ancho;
        editor.escalar(factor);
      } else {
        modelo.caja.x = Math.max(24, Math.min(516 - original.ancho, original.x + dx));
        const primeraLinea = Math.max(...modelo.formato.rangos.map(r => r.tamano), modelo.formato.tamano) * 1.4;
        modelo.caja.y = Math.max(24, Math.min(960 - 44 - primeraLinea, original.y + dy));
      }
      notaShareColocarCaja(box, modelo.caja); actualizar();
    };
    asa.onpointermove = e => { if (arrastre) mover((e.clientX - arrastre.x) / escala, (e.clientY - arrastre.y) / escala, arrastre); };
    asa.onpointerup = asa.onpointercancel = () => { arrastre = null; };
    asa.onkeydown = e => {
      const delta = {ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5]}[e.key];
      if (delta) { e.preventDefault(); mover(...delta); }
    };
  };
  registrarAsa('va-nota-mover', '↔', 'Mover texto', false);
  registrarAsa('va-nota-escalar', '↘', 'Escalar texto', true);
  let finalizar;
  const resultado = new Promise(resolve => { finalizar = resolve; });
  const terminar = valor => {
    if (ocupado) return;
    cerrado = true; clearTimeout(timer); resize.disconnect(); editor.destruir(); modal.remove();
    if (stage.__notaShareFondoObjectUrl) URL.revokeObjectURL(stage.__notaShareFondoObjectUrl);
    anterior?.focus?.({preventScroll: true}); finalizar(valor);
  };
  cerrar.onclick = () => terminar(null);
  usar.onclick = () => terminar(files);
  descargar.onclick = () => { if (files) { for (const file of files) notaShareDescargarArchivo(file); estado.textContent = 'Descargando la imagen generada. Podés seguir editando.'; } };
  modal.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); terminar(null); }
    if (e.key === 'Tab') {
      const focos = Array.from(modal.querySelectorAll('button, input, [contenteditable="true"]')).filter(el => !el.disabled && !el.hidden && el.getClientRects().length);
      if (!focos.length) { e.preventDefault(); return; }
      const primero = focos[0], ultimo = focos[focos.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    }
  });
  generar.onclick = async () => {
    if (ocupado) return;
    try {
      await notaShareEsperarFuentes(modelo);
      clearTimeout(timer);
      if (!modelo.texto.trim()) throw new Error('Escribí el texto de la imagen.');
      const paginas = recalcular();
      if (paginas.length > 1 && !confirm(`El texto supera el alto máximo con esta letra. ¿Querés generar ${paginas.length} imágenes para incluirlo completo?`)) return;
      ocupado = true; generar.disabled = true; cerrar.disabled = true;
      toolbar.inert = true; box.inert = true; usar.hidden = true; descargar.hidden = true;
      const nuevas = [];
      for (const index of paginas.keys()) {
        estado.textContent = `Generando imagen ${index + 1} de ${paginas.length}…`;
        nuevas.push(await window.notaPrepararComoImagen({...datos, imagenNota: {
          ...modelo, pagina: index + 1
        }}));
      }
      await notaImagenGuardar(datos, claveBase, modelo, nuevas);
      files = nuevas; usar.hidden = false; descargar.hidden = false;
      usar.textContent = 'Compartir';
      descargar.textContent = files.length === 1 ? 'Descargar' : 'Descargar todas';
      estado.textContent = `${files.length === 1 ? 'Imagen lista' : `${files.length} imágenes listas`}. Podés descargar, compartir o seguir editando.`;
      usar.focus();
    } catch (e) {
      console.error('No pude generar las imágenes de la nota:', e);
      estado.textContent = `No pude generar la imagen. ${e.message || 'Intentá otra vez.'}`;
    } finally {
      ocupado = false; generar.disabled = false; cerrar.disabled = false; toolbar.inert = false; box.inert = false;
    }
  };
  // El fondo se carga una sola vez para la vista previa; su error conserva el degradado.
  notaShareAplicarFondoSeguro(stage).catch(e => console.warn('No pude cargar el fondo de la vista previa:', e)).finally(() => {
    if (cerrado && stage.__notaShareFondoObjectUrl) URL.revokeObjectURL(stage.__notaShareFondoObjectUrl);
  });
  document.fonts?.ready.then(() => { if (!cerrado) actualizar(); });
  try { recalcular(); } catch (e) { estado.textContent = e.message; }
  cerrar.focus();
  return resultado;
}


window.__notaShareAccionEnCurso = false;

function notaShareBusyShow(texto = "Preparando…") {
  let box = document.getElementById("notaShareBusy");

  if (!box) {
    box = document.createElement("div");
    box.id = "notaShareBusy";

    box.style.cssText = `
      position: fixed;
      left: 50%;
      bottom: 82px;
      transform: translateX(-50%);
      z-index: 1000000;
      display: none;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: 999px;
      background: rgba(15,20,30,.92);
      color: #fff;
      font-size: 13px;
      font-weight: 800;
      box-shadow: 0 10px 28px rgba(0,0,0,.25);
      pointer-events: none;
      white-space: nowrap;
    `;

    box.innerHTML = `
      <i class="fa-solid fa-spinner fa-spin"></i>
      <span></span>
    `;

    document.body.appendChild(box);
  }

  const span = box.querySelector("span");
  if (span) span.textContent = texto;

  box.style.display = "inline-flex";
}

function notaShareBusyHide() {
  const box = document.getElementById("notaShareBusy");
  if (box) box.style.display = "none";
}

function notaShareDescargarArchivo(file) {
  const descargarWeb = () => {
    const objectUrl = URL.createObjectURL(file);
    const a = document.createElement("a");

    a.href = objectUrl;
    a.download = file.name || "nota_vida_abundante.png";
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
  };

  try {
    // ✅ APK Android: descarga nativa real
    if (
      file &&
      typeof window.vaAndroidDescargarFile === "function" &&
      window.vaAndroidPuedeArchivos?.()
    ) {
      window.vaAndroidDescargarFile(file, file.name || "nota_vida_abundante.png")
        .then(ok => {
          if (!ok) descargarWeb();
        })
        .catch(() => descargarWeb());

      return;
    }
  } catch (e) {}

  descargarWeb();
}

// La imagen terminada se conserva por usuario y nota; editar es una acción aparte.
const notaImagenMemoria = new Map();
let notaImagenDBPendiente = null;
function notaImagenDB() {
  if (!window.indexedDB) return Promise.resolve(null);
  if (!notaImagenDBPendiente) notaImagenDBPendiente = new Promise(resolve => {
    const abrir = window.indexedDB.open('va-notas-imagenes', 1);
    abrir.onupgradeneeded = () => { if (!abrir.result.objectStoreNames.contains('imagenes')) abrir.result.createObjectStore('imagenes', {keyPath: 'id'}); };
    abrir.onsuccess = () => {
      abrir.result.onversionchange = () => { abrir.result.close(); notaImagenDBPendiente = null; };
      resolve(abrir.result);
    };
    abrir.onerror = abrir.onblocked = () => { notaImagenDBPendiente = null; resolve(null); };
  });
  return notaImagenDBPendiente;
}
function notaImagenIdentidad(datos, clave) {
  const fuente = vaEstiloFuenteUsuario();
  const texto = String(datos.texto || ''), versiculo = String(datos.versiculo || '');
  const huella = JSON.stringify([4, datos.titulo, datos.referencia, versiculo, texto, vaNotaNormalizar(texto, datos.notaFormato), vaNotaNormalizar(versiculo, datos.versiculoFormato), datos.fondo, fuente]);
  const propietario = typeof uid !== 'undefined' && uid ? uid : 'local';
  return {id: `${propietario}:${String(clave || 'nota').replace(/^(panel|nota)_/, '')}`, huella};
}
async function notaImagenLeer(datos, clave) {
  const identidad = notaImagenIdentidad(datos, clave);
  let registro = notaImagenMemoria.get(identidad.id);
  if (!registro) {
    try {
      const dbImagen = await notaImagenDB();
      if (dbImagen) registro = await new Promise(resolve => {
        const tx = dbImagen.transaction('imagenes', 'readonly'), req = tx.objectStore('imagenes').get(identidad.id);
        req.onsuccess = () => resolve(req.result); req.onerror = () => resolve(null); tx.onabort = () => resolve(null);
      });
    } catch (e) { console.warn('No pude recuperar la imagen guardada:', e); }
  }
  if (!registro || registro.huella !== identidad.huella || !registro.archivos?.length) return null;
  notaImagenMemoria.set(identidad.id, registro);
  return registro;
}
function notaImagenArchivos(registro) {
  return registro.archivos.map(a => new File([a.blob], a.nombre, {type: 'image/png'}));
}
async function notaImagenGuardar(datos, clave, modelo, files) {
  const registro = {...notaImagenIdentidad(datos, clave), modelo: JSON.parse(JSON.stringify(modelo)), archivos: files.map(f => ({nombre: f.name, blob: f})), fecha: Date.now()};
  notaImagenMemoria.set(registro.id, registro);
  try {
    const dbImagen = await notaImagenDB();
    if (dbImagen) await new Promise((resolve,reject) => {
      const tx = dbImagen.transaction('imagenes','readwrite');tx.objectStore('imagenes').put(registro);
      tx.oncomplete = resolve;tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('La imagen está lista, pero no pude conservarla para la próxima visita:', e);
    mostrarToast?.('Imagen lista. Descargala para conservarla; no hay espacio para guardarla aquí.');
  }
  return registro;
}
async function notaImagenObtener(datos, clave) {
  const anterior = await notaImagenLeer(datos, clave);
  if (anterior) return anterior;
  const modelo = notaShareModelo(datos); await notaShareEsperarFuentes(modelo);
  const paginas = notaSharePaginar(modelo);
  if (paginas.length > 1 && !confirm(`La nota necesita ${paginas.length} imágenes para incluir todo el texto. ¿Querés generarlas?`)) return null;
  notaShareBusyShow('Generando imagen…');
  const files = [];
  for (let i=0;i<paginas.length;i++) files.push(await notaShareGenerarArchivo({...datos,imagenNota:{...modelo,pagina:i+1}}));
  return notaImagenGuardar(datos, clave, modelo, files);
}
async function notaImagenCompartirArchivos(files, titulo) {
  if (files.length === 1 && await window.vaAndroidCompartirFile?.(files[0], titulo || 'Nota - Vida Abundante')) return true;
  if (navigator.share && navigator.canShare?.({files})) { await navigator.share({files,title:titulo || 'Nota - Vida Abundante'}); return true; }
  if (confirm('Este dispositivo no permite compartir estas imágenes juntas. ¿Querés descargarlas para compartirlas?')) {
    for (const f of files) notaShareDescargarArchivo(f);
    return true;
  }
  return false;
}
function notaImagenAbrirVista(datos, clave, registro) {
  const anterior = document.activeElement, modal = document.createElement('div');
  modal.className='va-nota-imagen-modal va-nota-imagen-vista';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Imagen de la nota');
  const dialogo=document.createElement('div');dialogo.className='va-nota-imagen-dialogo';
  const cabecera=document.createElement('div');cabecera.className='va-nota-imagen-cabecera';
  const titulo=document.createElement('strong');titulo.textContent=datos.titulo||'Imagen de la nota';
  const cerrar=document.createElement('button');cerrar.type='button';cerrar.textContent='Cerrar';cabecera.append(titulo,cerrar);
  const contenido=document.createElement('div');contenido.className='va-nota-imagen-trabajo';
  const img=document.createElement('img');img.className='va-nota-imagen-terminada';img.alt='Imagen generada de la nota';
  const paginas=document.createElement('div');paginas.className='va-nota-imagen-paginador';
  const atras=document.createElement('button'),adelante=document.createElement('button'),contador=document.createElement('span');
  atras.type=adelante.type='button';atras.textContent='Anterior';adelante.textContent='Siguiente';contador.setAttribute('aria-live','polite');paginas.append(atras,contador,adelante);contenido.append(img,paginas);
  const estado=document.createElement('p');estado.className='va-nota-imagen-estado';estado.setAttribute('role','status');contenido.appendChild(estado);
  const acciones=document.createElement('div');acciones.className='va-nota-imagen-acciones';
  const descargar=document.createElement('button'),compartir=document.createElement('button'),editar=document.createElement('button');
  descargar.type=compartir.type=editar.type='button';descargar.textContent='Descargar';compartir.textContent='Compartir';editar.textContent='Editar imagen';acciones.append(descargar,compartir,editar);
  dialogo.append(cabecera);
  const enlaces=document.createElement('div');enlaces.innerHTML=referenciasHTML({versiculos:datos.referencias||[]});dialogo.append(enlaces,contenido,acciones);modal.appendChild(dialogo);document.body.appendChild(modal);
  const files=notaImagenArchivos(registro), urls=files.map(f=>URL.createObjectURL(f));let pagina=0,cerrado=false;
  const pintar=()=>{img.src=urls[pagina];contador.textContent=`${pagina+1} / ${files.length}`;atras.disabled=pagina===0;adelante.disabled=pagina===files.length-1;paginas.hidden=files.length===1;};
  const salir=()=>{if(cerrado)return;cerrado=true;urls.forEach(url=>URL.revokeObjectURL(url));modal.remove();anterior?.focus?.({preventScroll:true});};
  modal.addEventListener('va-referencia-navegar',salir);
  cerrar.onclick=salir;atras.onclick=()=>{pagina--;pintar();};adelante.onclick=()=>{pagina++;pintar();};
  descargar.onclick=()=>{for(const f of files)notaShareDescargarArchivo(f);estado.textContent=files.length===1?'Descargando imagen.':'Descargando todas las imágenes.';};
  compartir.onclick=async()=>{
    compartir.disabled=true;
    try{await notaImagenCompartirArchivos(files,datos.titulo);}
    catch(e){if(!window.vaShareCancelado?.(e)&&e?.name!=='AbortError')estado.textContent='No pude compartir. Podés descargar la imagen o volver a intentar.';}
    finally{compartir.disabled=false;}
  };
  editar.onclick=async()=>{
    salir();
    const resultado=await notaShareEditarImagen({...datos,imagenNota:registro.modelo},clave);
    if(resultado){try{await notaImagenCompartirArchivos(resultado,datos.titulo);}catch(e){if(e?.name!=='AbortError')mostrarToast?.('La imagen quedó guardada. Abrila para compartirla.');}}
    const actual=await notaImagenLeer(datos,clave);
    if(actual)notaImagenAbrirVista(datos,clave,actual);
  };
  modal.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();salir();}
    if(e.key==='Tab'){
      const focos=[...modal.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden&&b.getClientRects().length);
      const primero=focos[0],ultimo=focos.at(-1);
      if(e.shiftKey&&document.activeElement===primero){e.preventDefault();ultimo.focus();}
      else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primero.focus();}
    }
  });
  pintar();cerrar.focus();
}
window.verImagenNotaPanel=async function(id,boton=null){
  const m=(marcadores||{})[id];if(!m)return;
  if(boton)boton.disabled=true;
  try{
    const datos=notaShareDatosDesdeMarcador(m),clave=`nota_${id}`;
    let registro=await notaImagenLeer(datos,clave);
    if(!registro){
      const files=await notaShareEditarImagen(datos,clave);
      if(files){try{await notaImagenCompartirArchivos(files,datos.titulo);}catch(e){if(e?.name!=='AbortError')mostrarToast?.('La imagen quedó guardada. Abrila para compartirla.');}}
      registro=await notaImagenLeer(datos,clave);
    }
    if(registro)notaImagenAbrirVista(datos,clave,registro);
  }catch(e){console.error('No pude abrir la imagen:',e);alert(`No pude abrir la imagen. ${e.message||''}`);}
  finally{if(boton)boton.disabled=false;notaShareBusyHide();}
};

window.notaDescargarComoImagen = async function(datos = {}, claveBase = "nota", boton = null) {
  if (window.__notaShareAccionEnCurso) {
    if (typeof mostrarToast === "function") {
      mostrarToast("⏳ Ya se está preparando una imagen.");
    }
    return false;
  }

  const icono = boton?.querySelector("i");
  const claseAnterior = icono?.className || "";

  window.__notaShareAccionEnCurso = true;

  try {
    if (boton) boton.disabled = true;
    if (icono) icono.className = "fa-solid fa-spinner fa-spin";

    const registro = await notaImagenObtener({...datos, titulo: datos.titulo || claveBase}, claveBase);
    if (!registro) return false;
    const files = notaImagenArchivos(registro);
    for (const file of files) notaShareDescargarArchivo(file);

    if (typeof mostrarToast === "function") {
      mostrarToast("📥 Descargando imágenes");
    }

    return true;

  } catch (e) {
    console.error("No pude descargar la nota como imagen:", e);
    alert("No pude generar la imagen de esta nota.");
    return false;

  } finally {
    window.__notaShareAccionEnCurso = false;
    notaShareBusyHide();

    if (boton) boton.disabled = false;
    if (icono && claseAnterior) icono.className = claseAnterior;
  }
};

window.notaCompartirComoImagen = async function(datos = {}, claveBase = "nota", boton = null) {
  if (window.__notaShareAccionEnCurso) {
    if (typeof mostrarToast === "function") {
      mostrarToast("⏳ Ya se está preparando para compartir.");
    }
    return false;
  }

  const icono = boton?.querySelector("i");
  const claseAnterior = icono?.className || "";

  window.__notaShareAccionEnCurso = true;

  try {
    if (boton) boton.disabled = true;
    if (icono) icono.className = "fa-solid fa-spinner fa-spin";

    const registro = await notaImagenObtener({...datos, titulo: datos.titulo || claveBase}, claveBase);
    if (!registro) return false;
    try { return await notaImagenCompartirArchivos(notaImagenArchivos(registro), datos.titulo); }
    catch (e) {
      if (e?.name === 'NotAllowedError') { notaImagenAbrirVista(datos, claveBase, registro); return false; }
      throw e;
    }

  } catch (e) {
    if (window.vaShareCancelado?.(e)) {
      return false;
    }
    
    if (e?.name === "InvalidStateError") {
      if (typeof mostrarToast === "function") {
        mostrarToast("⏳ Cerrá el compartir anterior antes de volver a intentar.");
      }
      return false;
    }

    console.error("No pude compartir la nota como imagen:", e);
    alert("No pude generar o compartir la imagen de esta nota.");
    return false;

  } finally {
    window.__notaShareAccionEnCurso = false;
    notaShareBusyHide();

    if (boton) boton.disabled = false;
    if (icono && claseAnterior) icono.className = claseAnterior;
  }
};

// ================= 🔺 COMPARTIR NOTA DESDE MI PANEL ===========================

function notaPanelVieneDeCompartidos(m = {}) {
  return (
    m?.origen === "compartidos" ||
    !!m?.sourceCompKey
  );
}

function notaPanelPublicacionCompartida(id) {
  return notasCompartidasPanel?.[id] || null;
}

function actualizarEstadoModalCompartirNota(id) {
  const m = (marcadores || {})[id];
  if (!m) return;

  const btnCompartidos = document.getElementById("btnModalNotaCompartidos");
  const btnRedes = document.getElementById("btnModalNotaRedes");
  const texto = document.getElementById("modalCompartirMarcadorTexto");

  const vieneDeCompartidos = notaPanelVieneDeCompartidos(m);
  const yaPublicadaEnCompartidos =
    !vieneDeCompartidos &&
    !!notaPanelPublicacionCompartida(id);

  const yaCompartidaEnRedes = m?.compartidaEnRedes === true;

  if (btnCompartidos) {
    // ✅ Si esta nota vino de Compartidos, no tiene sentido volver a publicarla allí.
    btnCompartidos.style.display = vieneDeCompartidos ? "none" : "inline-flex";
    btnCompartidos.classList.toggle("marcada", yaPublicadaEnCompartidos);

    btnCompartidos.title = yaPublicadaEnCompartidos
      ? "Volver a mostrar arriba en Compartidos"
      : "Publicar en Compartidos";
  }

  if (btnRedes) {
    btnRedes.classList.toggle("marcada", yaCompartidaEnRedes);
  }

  if (texto) {
    if (vieneDeCompartidos) {
      texto.textContent = "Esta nota ya viene de Compartidos. Podés compartirla en redes.";
    } else if (yaPublicadaEnCompartidos) {
      texto.textContent = "Ya está en Compartidos. Al tocarlo nuevamente volverá arriba del feed.";
    } else {
      texto.textContent = "¿Dónde querés compartir esta nota?";
    }
  }
}

window.abrirCompartirMarcador = (id) => {
  __compartirMarcadorId = id;

  actualizarEstadoModalCompartirNota(id);

  const modal = document.getElementById("modalCompartirMarcador");
  if (modal) {
    modal.style.display = "flex";
    modal.classList.add("abierto");
    modal.setAttribute("aria-hidden", "false");
  }


};

window.cerrarCompartirMarcador = () => {
  __compartirMarcadorId = null;

  const modal = document.getElementById("modalCompartirMarcador");
  if (modal) {
    modal.style.display = "none";
    modal.classList.remove("abierto");
    modal.setAttribute("aria-hidden", "true");
  }
};

window.compartirMarcador = async (destino, boton = null) => {
  const id = __compartirMarcadorId;
  if (!id) return;

  const m = (marcadores || {})[id];
  if (!m) return;

  const vieneDeCompartidos = notaPanelVieneDeCompartidos(m);
  const datos = notaShareDatosDesdeMarcador(m);
  const textoVers = datos.versiculo || "";
  const referencia = datos.referencia || m.ref || "";

  // =========================================================
  // REDES: siempre permitido, incluso si ya está en Compartidos
  // =========================================================
  if (destino === "redes") {
    const compartio = await window.notaCompartirComoImagen(
      datos,
      `panel_${id}`,
      boton
    );

    if (compartio) {
      try {
        // ✅ Recordamos que esta nota ya se compartió en redes.
        await Promise.all([
          set(ref(db, `marcadores/${uid}/${id}/compartidaEnRedes`), true),
          set(ref(db, `marcadores/${uid}/${id}/compartidaEnRedesTs`), Date.now())
        ]);

        actualizarEstadoModalCompartirNota(id);

        if (typeof renderPanelMarcadores === "function") {
          renderPanelMarcadores();
        }

      } catch (e) {
        console.warn("Se compartió la imagen, pero no pude guardar el check de Redes:", e);
      }
    }

    cerrarCompartirMarcador();
    return;
  }

  // =========================================================
  // COMPARTIDOS: una nota recibida desde allí no se republica
  // =========================================================
  if (destino === "compartidos" && vieneDeCompartidos) {
    mostrarToast("Esta nota ya proviene de Compartidos.");
    actualizarEstadoModalCompartirNota(id);
    return;
  }

  try {
    const ahora = Date.now();
    const existente = notaPanelPublicacionCompartida(id);

    // =======================================================
    // YA PUBLICADA: actualizar la MISMA publicación
    // =======================================================
    if (existente?.compId) {
      const publicadaAnterior = existente.item || {};

      await set(ref(db, `compartidos/notas/${existente.compId}`), {
        ...publicadaAnterior,

        // ✅ Conserva el mismo registro, pero actualiza el contenido
        // si la nota fue editada antes de volver a compartirla.
        ...m,

        marcadorId: id,
        uid,
        publicadoPor: uid,
        tipo: "nota",

        textoVersiculo: textoVers,
        textoBiblico: textoVers,
        ref: referencia,
        libro: m.libro || "",
        capitulo: Number(m.capitulo || 0),
        versiculos: Array.isArray(m.versiculos) ? m.versiculos : [],

        // ✅ Mantiene fecha original y refresca posición en el feed.
        fechaOriginal: Number(
          publicadaAnterior.fechaOriginal ||
          publicadaAnterior.fecha ||
          m.fecha ||
          0
        ),
        fecha: ahora,
        publicadoEn: ahora,
        ts: ahora,
        republicadaEn: ahora
      });

      mostrarToast("✅ La nota volvió arriba en Compartidos");
      cerrarCompartirMarcador();
      return;
    }

    // =======================================================
    // PRIMERA PUBLICACIÓN: crear una sola vez
    // =======================================================
    await set(ref(db, `compartidos/notas/${ahora}`), {
      ...m,

      marcadorId: id,
      uid,
      publicadoPor: uid,
      tipo: "nota",

      textoVersiculo: textoVers,
      textoBiblico: textoVers,
      ref: referencia,
      libro: m.libro || "",
      capitulo: Number(m.capitulo || 0),
      versiculos: Array.isArray(m.versiculos) ? m.versiculos : [],

      fechaOriginal: Number(m.fecha || 0),
      fecha: ahora,
      publicadoEn: ahora,
      ts: ahora
    });

    mostrarToast("✅ Compartido en Compartidos");

  } catch (e) {
    console.error(e);
    mostrarToast("❌ No se pudo compartir");
  }

  cerrarCompartirMarcador();
};
// ================= 🔺 FORCE DEFAULT CHECK IGLESIA estado pinta css ===========================
function forceDefaultCheckIglesia() {
  const chk = document.getElementById("checkIglesia");
  if (!chk) return;
  chk.checked = false;
}

// ================= UI: ocultar acciones al entrar en modo marcador =================
const VA_LIMITE_COLAB_IMAGENES_DIA = 3;
const VA_LIMITE_COLAB_AUDIOS_DIA = 3;

function vaFechaArgentinaKey() {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  } catch (_) {
    return new Date().toISOString().slice(0, 10);
  }
}

function vaEsAdminActual() {
  return !!window.__ES_ADMIN;
}

function vaEsColaboradorActual() {
  return !!window.__ES_COLABORADOR;
}

function vaPuedeCrearImagenPorRol() {
  return !!(window.__ES_ADMIN || window.__ES_COLABORADOR);
}

function usuarioPuedeCrearImagen() {
  return (
    vaPuedeCrearImagenPorRol() ||
    window.__PUEDE_CREAR_IMAGEN_BIBLIA === true
  );
}

function vaSetDisplay(el, valor) {
  if (!el) return;
  el.style.setProperty("display", valor, "important");
}

function vaActualizarFlagCrearImagenBiblia() {
  window.__PUEDE_CREAR_IMAGEN_BIBLIA = vaPuedeCrearImagenPorRol();
  return !!window.__PUEDE_CREAR_IMAGEN_BIBLIA;
}

function vaRepintarCrearImagenBibliaConReintentos() {
  [0, 80, 250, 600, 1200].forEach(ms => {
    setTimeout(() => {
      try {
        aplicarUIAccionesPorModo?.();
      } catch(e) {}
    }, ms);
  });
}

window.vaRepintarCrearImagenBibliaConReintentos = vaRepintarCrearImagenBibliaConReintentos;

function vaPathUsoDiarioColaborador(tipo = "crearImagenBiblia") {
  const uidActual = window.__UID || window.__FB?.auth?.currentUser?.uid || "";
  const fecha = vaFechaArgentinaKey();

  return `usuariosConfig/${uidActual}/usoDiario/${fecha}/${tipo}`;
}

async function vaLeerRestantesUsoColaborador(tipo = "crearImagenBiblia", limite = 3) {
  const uidActual = window.__UID || window.__FB?.auth?.currentUser?.uid || "";

  if (!uidActual) return 0;
  if (vaEsAdminActual()) return null;
  if (!vaEsColaboradorActual()) return 0;

  try {
    const snap = await get(ref(db, vaPathUsoDiarioColaborador(tipo)));
    const data = snap.val() || {};
    const cantidad = Number(data.cantidad || 0);

    return Math.max(0, Number(limite || 3) - cantidad);
  } catch (e) {
    console.warn("No pude leer límite diario:", e);
    return 0;
  }
}

async function vaConsumirUsoColaborador(
  tipo = "crearImagenBiblia",
  limite = 3,
  meta = {}
) {
  const uidActual =
    window.__UID ||
    window.__FB?.auth?.currentUser?.uid ||
    "";

  if (vaEsAdminActual()) {
    return {
      ok: true,
      admin: true,
      restantes: null,
      restantesCaracteres: null
    };
  }

  if (!vaEsColaboradorActual()) {
    throw new Error(
      "Solo administradores o colaboradores pueden usar esta función."
    );
  }

  if (!uidActual) {
    throw new Error("Necesitás iniciar sesión.");
  }

  const limiteAudios = Math.max(
    1,
    Number(limite || 3)
  );

  /*
    Los audios tienen además un límite de caracteres.

    Se comparte entre:
    - Crear imagen de Biblia
    - Audio de notas

    Ambos usan el tipo audioBiblia.
  */
  const esTipoAudio =
    String(tipo || "").startsWith("audio");

  const limiteCaracteres =
    esTipoAudio ? 15000 : 0;

  const caracteresNuevos = Math.max(
    0,
    Math.floor(
      Number(meta?.caracteres || 0)
    )
  );

  const path = vaPathUsoDiarioColaborador(tipo);
  const fecha = vaFechaArgentinaKey();

  const res = await runTransaction(
    ref(db, path),
    actual => {
      const data = actual || {};

      const cantidadActual =
        Number(data.cantidad || 0);

      const caracteresActuales =
        Number(data.caracteres || 0);

      /*
        Límite de cantidad de audios.
      */
      if (cantidadActual >= limiteAudios) {
        return;
      }

      /*
        Límite diario de caracteres.
      */
      if (
        limiteCaracteres > 0 &&
        caracteresActuales + caracteresNuevos >
          limiteCaracteres
      ) {
        return;
      }

      return {
        ...data,

        cantidad: cantidadActual + 1,
        limite: limiteAudios,

        caracteres:
          caracteresActuales +
          caracteresNuevos,

        limiteCaracteres,

        fecha,
        actualizadoEn: Date.now(),

        ultimoUso: {
          caracteres: caracteresNuevos,
          contexto: String(
            meta?.contexto || ""
          ),
          voiceName: String(
            meta?.voiceName || ""
          ),
          fecha: Date.now()
        }
      };
    }
  );

  if (!res.committed) {
    const actual =
      res.snapshot?.val() || {};

    const cantidadActual =
      Number(actual.cantidad || 0);

    const caracteresActuales =
      Number(actual.caracteres || 0);

    if (
      limiteCaracteres > 0 &&
      caracteresActuales + caracteresNuevos >
        limiteCaracteres
    ) {
      const disponibles = Math.max(
        0,
        limiteCaracteres -
          caracteresActuales
      );

      throw new Error(
        `Llegaste al límite diario de ${limiteCaracteres.toLocaleString(
          "es-AR"
        )} caracteres. Te quedan ${disponibles.toLocaleString(
          "es-AR"
        )} caracteres disponibles hoy.`
      );
    }

    if (cantidadActual >= limiteAudios) {
      throw new Error(
        `Llegaste al límite diario de ${limiteAudios} audios. Podés volver a usarlo mañana.`
      );
    }

    throw new Error(
      "No pude registrar el uso diario."
    );
  }

  const dataFinal =
    res.snapshot?.val() || {};

  const cantidadFinal =
    Number(dataFinal.cantidad || 0);

  const caracteresFinales =
    Number(dataFinal.caracteres || 0);

  return {
    ok: true,
    admin: false,

    restantes: Math.max(
      0,
      limiteAudios - cantidadFinal
    ),

    restantesCaracteres:
      limiteCaracteres > 0
        ? Math.max(
            0,
            limiteCaracteres -
              caracteresFinales
          )
        : null
  };
}

window.vaLeerRestantesUsoColaborador = vaLeerRestantesUsoColaborador;
window.vaConsumirUsoColaborador = vaConsumirUsoColaborador;

// ================= UI: ocultar acciones al entrar en modo marcador =================
function aplicarUIAccionesPorModo() {
  const acciones = document.getElementById("accionesBiblia");
  if (!acciones) return;

  const puedeCrearImagen = vaActualizarFlagCrearImagenBiblia();

  const btnModo = document.getElementById("btnModoMarcadorBarra");
  const btnGuardar = document.getElementById("btnGuardarMarcador");
  const btnLista = document.getElementById("btnListaMarcadores");
  const btnImagen = document.getElementById("btnImagen");
  const btnCrear = document.getElementById("btnCrearImagen");

  const normales = Array.from(
    acciones.querySelectorAll(".accion-normal, #resaltadorCompacto")
  );

  // ✅ Sin permiso: ocultar fuerte, aunque CSS lo quiera mantener oculto/visible.
  if (!puedeCrearImagen) {
    vaSetDisplay(btnImagen, "none");
    vaSetDisplay(btnCrear, "none");
  }

  // ✅ MODO IMAGEN: mostrar botón de imagen + Crear Imagen a admin/colaborador.
  if (modoImagen) {
    normales.forEach(el => {
      if (el === btnImagen || el === btnCrear) return;
      vaSetDisplay(el, "none");
    });

    vaSetDisplay(btnImagen, puedeCrearImagen ? "inline-flex" : "none");
    vaSetDisplay(btnCrear, puedeCrearImagen ? "inline-flex" : "none");

    vaSetDisplay(btnModo, "none");
    vaSetDisplay(btnGuardar, "none");
    vaSetDisplay(btnLista, "none");
    return;
  }

  // ✅ MODO MARCADOR
  if (modoMarcador) {
    normales.forEach(el => vaSetDisplay(el, "none"));

    vaSetDisplay(btnModo, "inline-flex");
    vaSetDisplay(btnLista, "none");
    vaSetDisplay(btnImagen, "none");
    vaSetDisplay(btnCrear, "none");
    return;
  }

  // ✅ MODO NORMAL
  normales.forEach(el => {
    if (el === btnImagen || el === btnCrear) return;
    el.style.removeProperty("display");
  });

  vaSetDisplay(btnModo, "inline-flex");
  vaSetDisplay(btnLista, "inline-flex");

  // ✅ Admin y colaborador ven el botón para entrar a modo imagen.
  vaSetDisplay(btnImagen, (puedeCrearImagen || !!uid) ? "inline-flex" : "none");

  // ✅ Este solo aparece dentro del modo imagen.
  vaSetDisplay(btnCrear, "none");
}

window.aplicarUIAccionesPorModo = aplicarUIAccionesPorModo;
// ================= Salir de modal limpio ================
function salirModoMarcadorLimpio() {
  modoMarcador = false;
  seleccionMarcador = {};
  document.body.classList.remove("modo-marcador");

  const btn = document.getElementById("btnModoMarcadorBarra");
  if (btn) btn.classList.remove("activo");

  const banner = document.getElementById("bannerModoMarcador");
  if (banner) banner.style.display = "none";

  aplicarUIAccionesPorModo();
  refrescarBotonGuardarMarcador();
  renderPreviewVersiculosMarcador();
  mostrarTexto();

}

// ================= 🔺 HACER FUNCIONES GLOBALES (FIX DESCARGAR/COMPARTIR EN PC) =================
window.generarImagenFinal = generarImagenFinal;
window.descargarImagenFinal = descargarImagenFinal;
window.compartirImagenFinal = compartirImagenFinal;
window.finalizarEdicion = window.finalizarEdicion;
window.cancelarCrearImagen = window.cancelarCrearImagen;

// ================= ✅ INIT ÚNICO =================
document.addEventListener("DOMContentLoaded", () => {

  // 1) UI resaltador
  initResaltadorCompacto();

    // ================= 🎨 modal editar paleta =================
  const btnCerrarPaleta = document.getElementById("cerrarModalEditarPaleta");
  if (btnCerrarPaleta) {
    btnCerrarPaleta.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      cerrarModalEditarPaletaResaltador();
    };
  }

  const btnGuardarPaleta = document.getElementById("btnGuardarPaletaResaltador");
  if (btnGuardarPaleta) {
    btnGuardarPaleta.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      guardarModalEditarPaletaResaltador();
    };
  }

  const btnResetPaleta = document.getElementById("btnResetPaletaResaltador");
  if (btnResetPaleta) {
    btnResetPaleta.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      resetearPaletaResaltador();
    };
  }

  const modalEditarPaleta = document.getElementById("modalEditarPaletaResaltador");
  if (modalEditarPaleta) {
    modalEditarPaleta.addEventListener("click", (e) => {
      if (e.target === modalEditarPaleta) cerrarModalEditarPaletaResaltador();
    });
  }

  // 2) check iglesia por defecto
  forceDefaultCheckIglesia();

  // 3) listeners botones (sin depender del onclick en HTML)
  const btnGuardar = document.getElementById("btnGuardarMarcador");
  if (btnGuardar) {
    btnGuardar.type = "button";
    btnGuardar.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      guardarMarcadorRapido();
    };
  }

  const btnModo = document.getElementById("btnModoMarcadorBarra");
  if (btnModo) {
    btnModo.type = "button";
    btnModo.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleModoMarcador();
    };
  }

  const b = document.getElementById("btnGuardarNuevoMarcador");
  if (b) {
    b.type = "button";
    b.onclick = async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const ctx = getMarcadorCtx();

      if (ctx.origen === "abc") {
  await window.guardarNuevoMarcadorABC();
} else {
  await guardarNuevoMarcador();
}
    };
  }

  // ✅ NUEVO: botón 🔍 (si lo querés sin onclick en HTML)
  // ✅ FILTROS BIBLIA: abre tocando el título "Génesis 1"
  // El botón btnToggleFiltros está oculto por CSS, así que el disparador real es #titulo.
  const btnFiltros = document.getElementById("btnToggleFiltros");
  const tituloBiblia = document.getElementById("titulo");

  function dispararFiltrosBiblia(e) {
    if (e) {
      // ✅ no abrir filtros si tocás RV1960 / NTV u otro botón interno del título
      if (
        e.target?.closest?.(".btn-version-inline") ||
        e.target?.closest?.("button, a, input, select, textarea")
      ) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
    }

    if (typeof window.toggleFiltrosBiblia === "function") {
      window.toggleFiltrosBiblia();
    }
  }

  if (btnFiltros && !btnFiltros.__readyFiltrosBiblia) {
    btnFiltros.__readyFiltrosBiblia = true;
    btnFiltros.type = "button";

    btnFiltros.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();

      if (typeof window.toggleFiltrosBiblia === "function") {
        window.toggleFiltrosBiblia();
      }
    });
  }

if (tituloBiblia && !tituloBiblia.__readyFiltrosBiblia) {
  tituloBiblia.__readyFiltrosBiblia = true;

  // ✅ El HTML ya trae onclick="toggleFiltrosBiblia()".
  // Lo quitamos para que no haga doble toggle: abrir y cerrar en el mismo toque.
  tituloBiblia.removeAttribute("onclick");
  tituloBiblia.onclick = null;

  tituloBiblia.setAttribute("role", "button");
  tituloBiblia.setAttribute("tabindex", "0");
  tituloBiblia.setAttribute("aria-label", "Abrir filtros de Biblia");

  tituloBiblia.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    e.stopPropagation();

    if (typeof window.toggleFiltrosBiblia === "function") {
      window.toggleFiltrosBiblia();
    }
  });

  tituloBiblia.addEventListener("keydown", (e) => {
    if (e.target !== tituloBiblia) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();

      if (typeof window.toggleFiltrosBiblia === "function") {
        window.toggleFiltrosBiblia();
      }
    }
  });
}

// cuando Firebase confirma el usuario
onAuthStateChanged(auth, (user) => {
  if (!user) return;
  cargarResaltadoresUsuario();
});

// asegurar filtros cerrados al iniciar
const secBiblia = document.getElementById("seccion-biblia");
if (secBiblia) secBiblia.classList.remove("filtros-abiertos");
  
// ================= 🔺 IGLESIA: SUB-SECCIONES =================
window.mostrarIglesiaSub = (sub) => {
  // Iglesia solo maneja subsecciones si realmente estamos en Iglesia.
  if (!document.body.classList.contains("en-iglesia")) return;

  // Evita que otras secciones queden visibles debajo.
  if (typeof forzarSeccionActiva === "function") {
    forzarSeccionActiva("iglesia");
  }

  const permitidas = [
    "devocionales",
    "abc",
    "subidos",
    "recursos"
  ];

  if (!permitidas.includes(sub)) {
    sub = "devocionales";
  }

  /*
    RECURSOS:
    solamente admin o colaborador.
    Si no tiene permiso, vuelve a Compartidos.
  */
  if (sub === "recursos") {
    const puedeVerRecursos =
      !!window.__ES_ADMIN ||
      !!window.__ES_COLABORADOR;

    if (!puedeVerRecursos) {
      try {
        window.__IGLESIA_SUB_ACTIVA = "";
        window.__RECURSOS_SUB_ACTIVA = "";

        if (typeof guardarEstadoBiblia === "function") {
          guardarEstadoBiblia({
            seccion: "compartidos",
            subIglesia: "",
            subRecursos: ""
          });
        }

        if (typeof window.irA === "function") {
          window.irA("compartidos");
        } else if (
          typeof window.forzarSeccionActiva === "function"
        ) {
          window.forzarSeccionActiva("compartidos");
        }

        setTimeout(() => {
          try {
            window.mostrarCompartidosSub?.("todo");
          } catch (e) {}

          try {
            window.mostrarCompartidos?.("todo");
          } catch (e) {}

          try {
            window.scrollTo({
              top: 0,
              behavior: "auto"
            });
          } catch (e) {}
        }, 0);

      } catch (e) {
        console.warn(
          "No pude mandar a Compartidos:",
          e
        );
      }

      return;
    }
  }

  /*
    TÍTULO SUPERIOR:
    Devocionales / Agenda / Recursos.
    En ABC se oculta.
  */
  const actualizarTituloIglesia = () => {
    const titulo =
      document.getElementById(
        "vaTituloSubIglesia"
      );

    if (!titulo) return;

    const nombres = {
      devocionales: "Devocionales",
      subidos: "Agenda",
      recursos: "Recursos"
    };

    const texto =
      nombres[sub] || "";

    titulo.textContent = texto;

    if (texto) {
      titulo.hidden = false;
      titulo.removeAttribute("hidden");
    } else {
      titulo.hidden = true;
      titulo.setAttribute("hidden", "");
    }
  };

  window.__IGLESIA_SUB_ACTIVA = sub;

  actualizarTituloIglesia();

  try {
    guardarEstadoBiblia({
      seccion: "iglesia",
      subIglesia: sub
    });
  } catch (e) {}

  // Detecta si antes estaba abierto ABC.
  const abcAntes =
    document.getElementById("iglesia-abc");

  const estabaEnABC = !!(
    abcAntes &&
    getComputedStyle(abcAntes).display !== "none"
  );

  // Al salir de ABC, apaga sus manejadores.
  if (estabaEnABC && sub !== "abc") {
    try {
      window.__abcOnExit?.();
    } catch (e) {
      console.warn(e);
    }
  }

  /*
    Muestra solamente la subsección elegida:
    Devocionales / ABC / Agenda / Recursos.
  */
  permitidas.forEach((nombre) => {
    const elemento =
      document.getElementById(
        "iglesia-" + nombre
      );

    if (!elemento) return;

    elemento.style.setProperty(
      "display",
      nombre === sub ? "block" : "none",
      "important"
    );
  });

  const wrap =
    document.getElementById(
      "seccion-iglesia"
    );

  if (wrap) {
    wrap
      .querySelectorAll(
        ".iglesia-tab, .nav-btn, button"
      )
      .forEach((boton) => {
        boton.classList.remove("activo");
      });

    const botonActivo =
      wrap.querySelector(
        `[onclick="mostrarIglesiaSub('${sub}')"]`
      );

    if (botonActivo) {
      botonActivo.classList.add("activo");
    }
  }

  // Inicialización especial de ABC.
  if (sub === "abc") {
    try {
      bibliaBackupUI();
    } catch (e) {}

    try {
      bibliaApagarModosParaCambiarSeccion();
    } catch (e) {}

    try {
      window.mostrarABC?.();
    } catch (e) {
      console.warn(e);
    }

    try {
      window.__abcOnEnter?.();
    } catch (e) {
      console.warn(e);
    }
  }

  // Abre la subsección interna guardada de Recursos.
  if (sub === "recursos") {
    const estado =
      leerEstadoBiblia?.() || {};

    const subRecursosGuardada =
      window.__RECURSOS_SUB_ACTIVA ||
      estado.subRecursos ||
      "ediciones";

    try {
      window.mostrarRecursosSub?.(
        subRecursosGuardada
      );
    } catch (e) {
      console.warn(e);
    }
  }

  /*
    Refuerzo después del render.
    Mantiene el título correcto aunque Recursos
    cargue contenido de forma asincrónica.
  */
  requestAnimationFrame(() => {
    if (
      typeof forzarSeccionActiva === "function"
    ) {
      forzarSeccionActiva("iglesia");
    }

    actualizarTituloIglesia();
  });
};

// ================= SELECTOR DE COLORES REUTILIZABLE =====  
setTimeout(() => {
initPickrEnHosts(
  "#personalizarColorHost, #personalizarOutlineHost, #marcadorColorHost, #dev1ColorHost, #dev1OutlineColorHost, #dev1OpColorHost, #dev2ColorHost, #dev2OutlineColorHost, #colorFondoPlanoHost, #dev2FondoHost, #colorOpacidadBibliaHost, #colorFondoAppHost, #colorTextoAppHost, #bibliaFondoColor1Host, #bibliaFondoColor2Host, #bibliaFondoColor3Host, #bibliaFondoColor4Host"
);
}, 0);

const btn = document.getElementById("btnAplicarFiltrosBiblia");
if (btn && !btn.__ready) {
  btn.__ready = true;

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    aplicarFiltrosBiblia();
  });
}
  
vaRepintarCrearImagenBibliaConReintentos();
  
}); // ================= ✅ CIERRA INIT ÚNICO =====

// ================= 🔺 MI PANEL IMÁGENES: DESCARGAR / COMPARTIR ARCHIVO REAL ===================

function panelNombreArchivoSeguro(fileName = "imagen_vida_abundante.png"){
  return String(fileName || "imagen_vida_abundante.png")
    .trim()
    .replace(/[\/\\:*?"<>|]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 120) || "imagen_vida_abundante.png";
}

function panelProxyImagenUrl(url, fileName = "imagen_vida_abundante.png", descargar = false){
  return R2_DOWNLOAD_URL +
    "?url=" + encodeURIComponent(url) +
    "&nombre=" + encodeURIComponent(panelNombreArchivoSeguro(fileName)) +
    "&descargar=" + (descargar ? "1" : "0");
}

async function fetchPanelImagenBlob(url, fileName = "imagen_vida_abundante.png"){
  return obtenerBlobImagen(url,fileName);
}

function panelImagenTieneMeta(item = {}) {
  return !!(
    String(item.titulo || "").trim() ||
    String(item.descripcion || "").trim()
  );
}

function panelImagenSlug(txt = "imagen") {
  return String(txt || "imagen")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 60) || "imagen";
}

function panelImagenNombreArchivo(item = {}, tipo = "imagen") {
  const base = panelImagenSlug(item.titulo || item.ref || "vida_abundante");
  return panelNombreArchivoSeguro(`${tipo}_${base}.png`);
}

function panelImagenDescargarFile(file) {
  const descargarWeb = () => {
    const objUrl = URL.createObjectURL(file);

    const a = document.createElement("a");
    a.href = objUrl;
    a.download = file.name || "imagen_vida_abundante.png";
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
  };

  try {
    // ✅ APK Android: descarga nativa real
    if (
      file &&
      typeof window.vaAndroidDescargarFile === "function" &&
      window.vaAndroidPuedeArchivos?.()
    ) {
      window.vaAndroidDescargarFile(file, file.name || "imagen_vida_abundante.png")
        .then(ok => {
          if (!ok) descargarWeb();
        })
        .catch(() => descargarWeb());

      return;
    }
  } catch (e) {}

  descargarWeb();
}

function panelImagenCrearModalSalida() {
  if (document.getElementById("modalImagenSalida")) return;

  document.body.insertAdjacentHTML("beforeend", `
    <div id="modalImagenSalida" class="va-img-salida-modal" aria-hidden="true">
      <div class="va-img-salida-card" role="dialog" aria-modal="true" aria-labelledby="va-img-salida-titulo">
        <h3 id="va-img-salida-titulo">¿Qué querés usar?</h3>
        <p>Publicación incluye título, descripción y color. Imagen es solo el PNG original.</p>

        <div class="va-img-salida-actions">
          <button type="button" class="btn-primary" data-va-img-salida="publicacion">
            <i class="fa-solid fa-newspaper"></i>
            Publicación
          </button>

          <button type="button" class="btn-primary" data-va-img-salida="imagen">
            <i class="fa-solid fa-image"></i>
            Imagen
          </button>

          <button type="button" class="btn-ghost" data-va-img-salida="cancelar">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  `);

  document.getElementById("modalImagenSalida")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-va-img-salida]");

    if (!btn && e.target?.id !== "modalImagenSalida") return;

    const valor = btn?.dataset?.vaImgSalida || "cancelar";
    panelImagenCerrarModalSalida(valor === "cancelar" ? null : valor);
  });
}

function panelImagenCerrarModalSalida(valor) {
  window.__VA_IMG_SALIDA_LIMPIAR?.();window.__VA_IMG_SALIDA_LIMPIAR=null;
  const modal = document.getElementById("modalImagenSalida");

  if (modal) {
    modal.classList.remove("abierto");
    modal.setAttribute("aria-hidden", "true");
    modal.style.display = "none";
  }

  const resolver = window.__VA_IMG_SALIDA_RESOLVE;
  window.__VA_IMG_SALIDA_RESOLVE = null;

  if (resolver) resolver(valor);
}

function panelImagenElegirSalida() {
  panelImagenCrearModalSalida();

  const modal = document.getElementById("modalImagenSalida");
  if (!modal) return Promise.resolve("imagen");

  modal.style.display = "flex";
  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");

  return new Promise(resolve => {
    const previo=document.activeElement;
    const tecla=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();panelImagenCerrarModalSalida(null);}
      if(e.key==='Tab'){
        const botones=[...modal.querySelectorAll('button')],i=botones.indexOf(document.activeElement);
        e.preventDefault();e.stopImmediatePropagation();botones[(i+(e.shiftKey?-1:1)+botones.length)%botones.length]?.focus();
      }
    };
    document.addEventListener('keydown',tecla,true);
    window.__VA_IMG_SALIDA_LIMPIAR=()=>{document.removeEventListener('keydown',tecla,true);previo?.isConnected&&previo.focus?.({preventScroll:true});};
    window.__VA_IMG_SALIDA_RESOLVE = resolve;
    modal.querySelector('button')?.focus();
  });
}

function panelCanvasRoundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelCanvasWrapText(ctx, text, maxWidth) {
  const lineas = [];
  const partes = String(text || "").split(/\n/);

  partes.forEach(parte => {
    const palabras = parte.split(/\s+/).filter(Boolean);

    if (!palabras.length) {
      lineas.push("");
      return;
    }

    let linea = "";

    palabras.forEach(palabra => {
      const prueba = linea ? `${linea} ${palabra}` : palabra;

      if (ctx.measureText(prueba).width > maxWidth && linea) {
        lineas.push(linea);
        linea = palabra;
      } else {
        linea = prueba;
      }
    });

    if (linea) lineas.push(linea);
  });

  return lineas;
}

async function panelImagenBlobToDrawable(blob) {
  if (window.createImageBitmap) {
    return await createImageBitmap(blob);
  }

  return await new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(blob);

    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error("No pude preparar la imagen."));
    };

    img.src = objUrl;
  });
}

async function panelImagenCrearPublicacionFile(item = {}) {
  const url = item.url || item.imagenUrl || "";
  if (!url) throw new Error("No hay imagen para preparar.");

  const titulo = String(item.titulo || item.ref || "Vida Abundante").trim();
  const descripcion = String(item.descripcion || "").trim();
  const fondo = vaImgMetaHex(item.color || item.colorFondo || "#fff3b0") || "#fff3b0";
  const textoColor = vaImgMetaContraste(fondo);

  const imgBlob = await fetchPanelImagenBlob(url, panelImagenNombreArchivo(item, "imagen"));
  const img = await panelImagenBlobToDrawable(imgBlob);

  const W = 1080;

  // ✅ Sin borde vacío externo en la publicación descargada
  const outer = 0;
  const cardX = 0;
  const cardY = 0;
  const cardW = W;

  const pad = 58;
  const innerW = cardW - pad * 2;

  const canvasMedida = document.createElement("canvas");
  const ctxM = canvasMedida.getContext("2d");

  ctxM.font = "800 54px Arial";
  const titleLines = panelCanvasWrapText(ctxM, titulo, innerW);

  ctxM.font = "400 38px Arial";
  const descLines = descripcion ? panelCanvasWrapText(ctxM, descripcion, innerW) : [];

  const imgW0 = img.width || img.videoWidth || 1000;
  const imgH0 = img.height || img.videoHeight || 1000;

  let drawW = innerW;
  let drawH = Math.round(imgH0 * (drawW / imgW0));

  const maxImgH = 1650;
  if (drawH > maxImgH) {
    drawH = maxImgH;
    drawW = Math.round(imgW0 * (drawH / imgH0));
  }

  const titleH = titleLines.length * 64;
  const descH = descLines.length ? descLines.length * 48 + 18 : 0;
  const imgTopGap = 24;

  const cardH = pad + titleH + descH + imgTopGap + drawH + pad;

  // ✅ La altura ya no suma borde externo
  const H = cardH;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext("2d");

  // ✅ Pintamos todo el PNG con el color del contenedor.
  // Así no queda borde blanco/rosado afuera.
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = fondo;
  panelCanvasRoundRect(ctx, cardX, cardY, cardW, cardH, 46);
  ctx.fill();

  let y = cardY + pad;

  ctx.fillStyle = textoColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  ctx.font = "800 54px Arial";
  titleLines.forEach(linea => {
    ctx.fillText(linea, W / 2, y);
    y += 64;
  });

  if (descLines.length) {
    y += 8;
    ctx.font = "400 38px Arial";

    descLines.forEach(linea => {
      ctx.fillText(linea, W / 2, y);
      y += 48;
    });
  }

  y += imgTopGap;

  const imgX = Math.round((W - drawW) / 2);

  ctx.save();
  panelCanvasRoundRect(ctx, imgX, y, drawW, drawH, 28);
  ctx.clip();
  ctx.drawImage(img, imgX, y, drawW, drawH);
  ctx.restore();

  if (typeof img.close === "function") {
    try { img.close(); } catch(e) {}
  }

  const outBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!outBlob) throw new Error("No pude generar la publicación.");

  return new File(
    [outBlob],
    panelImagenNombreArchivo(item, "publicacion"),
    { type: "image/png" }
  );
}

window.panelImagenAccionCard = async function(cardKey, accion = "descargar") {
  const base = window.__VA_PANEL_IMG_ITEMS?.[cardKey];
  const activo=base?disenoActivoDeCard(base,document.getElementById(cardKey)):null;
  return panelImagenAccionItem(base,accion,activo);
};

async function panelImagenAccionItem(base,accion='descargar',activo=null){
  const item=activo?{...base,...activo,id:base.id}:base;

  if (!item || !(item.url || item.imagenUrl)) {
    alert("No encuentro la imagen.");
    return;
  }

  const url = item.url || item.imagenUrl || "";
  const nombreImagen = panelImagenNombreArchivo(item, "imagen");

  if (!panelImagenTieneMeta(item)) {
    if (accion === "descargar") {
      return descargarImagenPanel(url, nombreImagen);
    }

    return compartirImagenPanel(url, nombreImagen);
  }

  const salida = await panelImagenElegirSalida();
  if (!salida) return;

  if (salida === "imagen") {
    if (accion === "descargar") {
      return descargarImagenPanel(url, nombreImagen);
    }

    return compartirImagenPanel(url, nombreImagen);
  }

  try {
    mostrarToast?.("⏳ Preparando publicación...");

    const file = await panelImagenCrearPublicacionFile(item);

    if (accion === "descargar") {
      panelImagenDescargarFile(file);
      mostrarToast?.("📥 Descargando publicación");
      return;
    }

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: item.titulo || "Vida Abundante"
      });
      return;
    }

    panelImagenDescargarFile(file);
    alert("Tu navegador no permite compartir directo. Se descargó la publicación para compartirla manualmente.");

  } catch (e) {
    if (window.vaShareCancelado?.(e)) return;

    console.error(e);
    alert("No se pudo preparar la publicación.\n\nDetalle: " + (e?.message || e));
  }
}

window.descargarImagenPanel = async (url, fileName = "imagen_vida_abundante.png") => {
  try {
    if (!url) {
      alert("No hay imagen para descargar.");
      return;
    }

    fileName = panelNombreArchivoSeguro(fileName);

    if (typeof mostrarToast === "function") {
      mostrarToast("⏳ Preparando descarga...");
    }

    // ✅ baja ARCHIVO REAL
    const blob = await fetchPanelImagenBlob(url, fileName);

    const file = new File([blob], fileName, {
      type: blob.type || "image/png"
    });

    // ✅ APK Android: descarga nativa real
    if (await window.vaAndroidDescargarFile?.(file, fileName)) {
      if (typeof mostrarToast === "function") {
        mostrarToast("📥 Archivo guardado en Descargas / Vida Abundante");
      }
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

    if (typeof mostrarToast === "function") {
      mostrarToast("📥 Descargando imagen...");
    }

  } catch (e) {
    console.error(e);
    alert("No se pudo descargar la imagen.\n\nDetalle: " + (e?.message || e));
  }
};

function normalizarUrlPanelParaDB(url) {
  let s = String(url || "").trim();
  if (!s) return "";

  if (/^https?:\/\//i.test(s)) return s;

  if (/^(?:\.\/|\/)?pub-[a-z0-9-]+\.r2\.dev\//i.test(s)) {
    s = "https://" + s.replace(/^(?:\.\/|\/)+/, "");
  }

  s = s.replace(/^https:\//i, "https://");
  s = s.replace(/^http:\//i, "http://");

  return s;
}

function panelCompInfoDesdePath(path = "") {
  const p = String(path || "").trim();
  if (!p.includes("compartidos/imagenes/")) return null;

  const compId = p.split("/").filter(Boolean).pop();
  if (!compId) return null;

  return {
    compId,
    path: `compartidos/imagenes/${compId}`,
    item: panelImagenesCompartidosCache?.[compId] || null
  };
}

function panelBuscarPublicacionImagenPanel(id, item = {}) {
  const directa = panelImagenesPublicadas?.[id];
  if (directa?.path) return directa;

  const porMismoId = panelImagenesCompartidosCache?.[id];
if (porMismoId) {
  return {
    compId: id,
    path: `compartidos/imagenes/${id}`,
    item: porMismoId
  };
}

  const sourcePath = String(item.sourceCompPath || item.compPath || "").trim();
  const desdePath = panelCompInfoDesdePath(sourcePath);
  if (desdePath) return desdePath;

  const sourceCompId = String(item.sourceCompId || item.compId || item._compId || "").trim();
  if (sourceCompId) {
    return {
      compId: sourceCompId,
      path: `compartidos/imagenes/${sourceCompId}`,
      item: panelImagenesCompartidosCache?.[sourceCompId] || null
    };
  }

  const sourceKey = String(item.sourceOracionesKey || item.sourceCompKey || item.publicacionKey || "").trim();
  const url = normalizarUrlPanelParaDB(item.url || item.imagenUrl || "");
  const vieneDeCompartidos = String(item.origen || "").toLowerCase() === "compartidos";

  for (const [compId, pub] of Object.entries(panelImagenesCompartidosCache || {})) {
    if (!pub || typeof pub !== "object") continue;

    const pubKey = String(pub.sourceOracionesKey || pub.sourceCompKey || pub.publicacionKey || "").trim();

    if (sourceKey && pubKey && sourceKey === pubKey) {
      return {
        compId,
        path: `compartidos/imagenes/${compId}`,
        item: pub
      };
    }

    const pubUrl = normalizarUrlPanelParaDB(pub.url || pub.imagenUrl || "");

    if (
      vieneDeCompartidos &&
      url &&
      pubUrl &&
      url === pubUrl
    ) {
      return {
        compId,
        path: `compartidos/imagenes/${compId}`,
        item: pub
      };
    }
  }

  return null;
}

function panelImagenPublicadaActiva(id, item = {}) {
  const info = panelBuscarPublicacionImagenPanel(id, item);

  if (!info?.compId) return false;

  const compId = String(info.compId || "").trim();

  // ✅ Importante:
  // si la publicación ya no existe en compartidos/imagenes,
  // NO debe quedar activo ni con check en Mi Panel.
  return !!panelImagenesCompartidosCache?.[compId];
}

function panelImagenRefrescarPanelSiVisible() {
  const repintar = () => {
    try {
      // ✅ aunque Mi Panel esté oculto, si el HTML existe lo repintamos igual.
      // Así cuando volvés a Mi Panel ya no queda el check viejo.
      if (
        typeof renderPanelImagenes === "function" &&
        document.getElementById("panelImgFeed")
      ) {
        renderPanelImagenes(panelImagenesGuardadas || {});
      }
    } catch (e) {
      console.warn("No pude refrescar Mi Panel Imágenes:", e);
    }
  };

  repintar();

  // ✅ Reintentos cortos porque Firebase puede actualizar el listener unos ms después.
  setTimeout(repintar, 80);
  setTimeout(repintar, 300);
  setTimeout(repintar, 800);
}

function panelImagenQuitarEstadoPublicado(compId = "", panelId = "") {
  compId = String(compId || "").trim();
  panelId = String(panelId || "").trim();

  const pub = compId ? (panelImagenesCompartidosCache?.[compId] || {}) : {};

  const idsPanel = new Set(
    [
      panelId,
      pub.panelItemId,
      pub.sourcePanelItemId
    ]
      .map(x => String(x || "").trim())
      .filter(Boolean)
  );

  if (compId && panelImagenesCompartidosCache) {
    delete panelImagenesCompartidosCache[compId];
  }

  Object.keys(panelImagenesPublicadas || {}).forEach(pid => {
    const info = panelImagenesPublicadas[pid];

    const mismoComp =
      compId &&
      (
        String(info?.compId || "") === compId ||
        String(info?.path || "") === `compartidos/imagenes/${compId}`
      );

    const mismoPanel = idsPanel.has(String(pid || ""));

    if (mismoComp || mismoPanel) {
      delete panelImagenesPublicadas[pid];
    }
  });

  panelImagenRefrescarPanelSiVisible();
}

window.panelImagenQuitarEstadoPublicado = panelImagenQuitarEstadoPublicado;

function panelImagenVieneDeCompartidos(item = {}) {
  const origen = String(item.origen || "").trim().toLowerCase();

  return (
    origen === "compartidos" ||
    origen.includes("compartidos") ||
    !!item.sourceCompPath ||
    !!item.sourceCompId ||
    !!item.sourceCompKey ||
    !!item.sourceOracionesKey
  );
}

// ================= ✏️ EDITAR IMAGEN DESDE MI PANEL =================
window.editarImagenPanel = async function(id, opciones = {}) {
  try {
    if (!uid) {
      window.abrirLoginParaGuardarMiPanel();
      return;
    }

    if (!usuarioPuedeCrearImagen()) {
      alert("Solo administradores o colaboradores pueden editar imágenes.");
      return;
    }

    id = String(id || "").trim();

    const item = panelImagenesGuardadas?.[id];

    if (!id || !item) {
      alert("No encuentro esta imagen en Mi Panel.");
      return;
    }

    if (panelImagenVieneDeCompartidos(item)) {
      alert("Esta imagen viene de Compartidos. Para no modificar publicaciones ajenas, no se edita desde acá.");
      return;
    }

    const modal = document.getElementById("modalPersonalizar");
    if (!modal) return;

    const tipoTexto = String(item.tipoTexto || "").toLowerCase();
    const itemsBiblia = vaImgItemsDesdePanelItem(item);
    const esLibre = tipoTexto === "libre" || (!!String(item.textoLibre || "").trim() && !itemsBiblia.length);
    const esBiblia = !esLibre && (tipoTexto === "biblia" || itemsBiblia.length);

    if (!esLibre && !esBiblia) {
      alert("Esta imagen no tiene datos de texto para editarla.");
      return;
    }

    resetModalPersonalizar();

    window.__VA_IMG_EDITANDO = {
      id,
      item: { ...item },
      disenoId:opciones.nuevoDiseno ? (crypto.randomUUID?.() || String(Date.now())) : (opciones.disenoId || disenosDeImagen(item)[0]?.id || 'original'),
      nuevoDiseno:!!opciones.nuevoDiseno
    };

    origenModalImagen = esLibre ? "panel" : "biblia";
    modoImagenLibre = !!esLibre;

    if (esLibre) {
      textoLibreImagen = String(item.textoLibre || "").trim() || "ESCRIBÍ\nAQUÍ TU\nTEXTO";
    } else {
      textoLibreImagen = "";

      const cargados = vaImgCargarSeleccionBibliaDesdePanelItem(item);

      if (!cargados.length) {
        alert("No encuentro los versículos originales para editar esta imagen.");
        window.__VA_IMG_EDITANDO = null;
        return;
      }
    }

    modal.classList.add("solo-imagen");
    modal.classList.remove("modo-devocional");

    abrirModalPersonalizar();
    asegurarCajaTextoLibrePanel();
    crearListaVisualFuentes();
    bibliaCompactarControlesMobile?.();

    // ✅ Restaura fondo/textura/adorno/tamaño/fuente/colores si la imagen ya lo tiene guardado.
    const elegido=disenosDeImagen(item).find(d=>d.id===opciones.disenoId) || disenosDeImagen(item)[0];
    const pudoRestaurarDiseno = await vaImgAplicarEstadoDisenoGuardado({...item,disenoImagen:elegido?.disenoImagen || item.disenoImagen});
    if(opciones.nuevoDiseno){
      const chk=document.getElementById('checkIglesia');
      if(chk)chk.checked=!!panelBuscarPublicacionImagenPanel(id,item);
    }

    // ✅ Si es imagen vieja sin datos de diseño, abre igual pero no inventa adornos.
    if (!pudoRestaurarDiseno) {
      cargarFondos();
      setFormatoImagen("post");
      await vaImgRecalcularPreviewDespuesAbrir();
    }

    // ✅ Solo texto libre se puede editar.
    // ✅ Biblia queda bloqueada: no se toca el texto del versículo.
    if (esLibre) {
      requestAnimationFrame(() => {
        const previewTexto = document.getElementById("previewTexto");
        if (!previewTexto) return;

        previewTexto.focus();

        try {
          const sel = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(previewTexto);
          sel.removeAllRanges();
          sel.addRange(range);
        } catch (e) {}
      });
    }

  } catch (e) {
    console.error(e);
    alert("No se pudo abrir la edición de la imagen.");
  }
};

window.publicarImagenPanelEnCompartidos = async function(id) {
  try {
    if (!uid) {
      window.abrirLoginParaGuardarMiPanel();
      return;
    }

    const item = panelImagenesGuardadas?.[id];

    if (!item || !item.url) {
      alert("No encuentro la imagen para publicar en Compartidos.");
      return;
    }

    if (panelImagenVieneDeCompartidos(item)) {
  mostrarToast("Esta imagen ya viene de Compartidos.");
  renderPanelImagenes(panelImagenesGuardadas || {});
  return;
}

    const ts = Date.now();
    const url = normalizarUrlPanelParaDB(item.url);
    const existente = panelBuscarPublicacionImagenPanel(id, item);

    // ✅ YA EXISTE EN COMPARTIDOS:
    // no resubimos, solo cambiamos fecha para que vuelva arriba.
    if (existente?.path) {
      const ok = confirm(
        "Esta imagen ya está en Compartidos.\n\n" +
        "¿Volvemos a compartirla para que quede arriba?"
      );

      if (!ok) return;

      const pubRef = ref(db, existente.path);
      const snap = await get(pubRef);

      if (snap.exists()) {
        const anterior = snap.val() || {};

        await runTransaction(pubRef, actual => ({
          ...(actual || anterior),
          ...item,
          ...combinarDisenosImagen(actual || anterior,item),
          tipo: "imagen",
          url: item.url || anterior.url || url,
          imagenUrl: item.imagenUrl || anterior.imagenUrl || url,

          // ✅ conserva la fecha original y refresca posición
          fechaOriginal: Number(
            anterior.fechaOriginal ||
            anterior.fecha ||
            item.fecha ||
            0
          ),
          fecha: ts,
          publicadoEn: ts,
          ts,
          republicadaEn: ts,

          actualizadoPor: uid,

          // ✅ conserva relación con Mi Panel si ya existía
          panelItemId: anterior.panelItemId || (
            String(item.origen || "").toLowerCase() === "compartidos" ? "" : id
          ),

          // ✅ claves de origen para conservar oraciones
          sourceCompPath: anterior.sourceCompPath || item.sourceCompPath || "",
          sourceCompId: anterior.sourceCompId || item.sourceCompId || "",
          sourceCompKey: anterior.sourceCompKey || item.sourceCompKey || "",
          sourceOracionesKey:
            anterior.sourceOracionesKey ||
            item.sourceOracionesKey ||
            item.sourceCompKey ||
            ""
        }));

        panelImagenesPublicadas[id] = {
          compId: existente.compId,
          path: existente.path,
          item: {
            ...anterior,
            fecha: ts,
            publicadoEn: ts,
            ts
          }
        };

        if (
          document.body.classList.contains("en-panel") &&
          document.getElementById("panel-imagenes")?.offsetParent !== null
        ) {
          renderPanelImagenes(panelImagenesGuardadas || {});
        }

        mostrarToast("✅ La publicación volvió arriba en Compartidos");
        return;
      }
    }

    // ✅ PRIMERA VEZ:
    // crea una sola publicación nueva.
    await set(ref(db, `compartidos/imagenes/${ts}`), {
      ...item,
      url,
      imagenUrl: url,

      uid,
      publicadoPor: uid,
      tipo: item.tipo || "imagen",
      origen: item.origen || "panel",

      fecha: ts,
      publicadoEn: ts,
      ts,
      fechaOriginal: item.fecha || 0,

      panelItemId: id,

      // ✅ si esta imagen venía desde Compartidos,
      // guardamos la clave original para que las oraciones sigan vinculadas.
      sourceCompPath: item.sourceCompPath || "",
      sourceCompId: item.sourceCompId || "",
      sourceCompKey: item.sourceCompKey || "",
      sourceOracionesKey: item.sourceOracionesKey || item.sourceCompKey || ""
    });

    mostrarToast("✅ Publicado en Compartidos");

  } catch (e) {
    console.error(e);
    alert("No se pudo publicar en Compartidos.");
  }
};

window.compartirImagenPanel = async (url, fileName = "imagen_vida_abundante.png") => {
  try {
    if (!url) {
      alert("No hay imagen para compartir.");
      return;
    }

    fileName = panelNombreArchivoSeguro(fileName);

    if (typeof mostrarToast === "function") {
      mostrarToast("⏳ Preparando para compartir.");
    }

    const blob = await fetchPanelImagenBlob(url, fileName);
    const file = new File([blob], fileName, { type: blob.type || "image/png" });

    /*
      APK:
      No usamos fallback de navegador.
      Mandamos el archivo real al Android nativo.
    */
    if (await window.vaAndroidCompartirFile?.(file, "Vida Abundante")) {
      return;
    }

    /*
      PWA / navegador:
      Se mantiene como estaba.
    */
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: "Vida Abundante",
        files: [file]
      });
      return;
    }

    /*
      Fallback real:
      En APK intenta guardar nativo.
      En PWA/navegador usa descarga web.
    */
    if (await window.vaAndroidDescargarFile?.(file, fileName)) {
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

  } catch(e){
    if (window.vaShareCancelado?.(e)) {
      return;
    }

    console.error(e);
    alert("No se pudo compartir la imagen.\n\nDetalle: " + (e?.message || e));
  }
};

window.eliminarImagenPanel = async (id) => {
  const cantidad=disenosDeImagen(panelImagenesGuardadas?.[id]||{}).length;
  if (!confirm(cantidad>1?`¿Eliminar esta publicación de Mi Panel con sus ${cantidad} diseños?`:"¿Eliminar esta imagen de Mi Panel?")) return;

  try {
    const uid = window.__UID;

    // ✅ solo borra la referencia del panel
    // ❌ NO borra el archivo de Storage
    // porque puede estar compartido también en "Compartidos"
    await remove(ref(db, `panelImagenesPersonal/${uid}/${id}`));

  } catch (e) {
    console.error(e);
    alert("No se pudo eliminar la imagen");
  }
};

(function initScrollTopGlobal(){
  const btn = document.getElementById("btnScrollTopGlobal");
  if (!btn || btn.dataset.iniciado === "1") return;

  btn.dataset.iniciado = "1";

  let timerOcultar = null;

  function elementoVisible(el) {
    if (!el) return false;

    return (
      el.getClientRects().length > 0 &&
      getComputedStyle(el).display !== "none"
    );
  }

  function hayModalAbierto() {
    if (document.querySelector(".modal-overlay.abierto, .comp-ora-overlay.abierto")) {
      return true;
    }

    const ids = [
      "modalPersonalizar",
      "modalTema",
      "compMediaViewer",
      "compOraModal",
      "compOraListaModal"
    ];

    return ids.some(id => {
      const el = document.getElementById(id);
      return el && getComputedStyle(el).display !== "none";
    });
  }

function seccionPermiteBoton() {
  return (
    document.body.classList.contains("en-biblia") ||
    document.body.classList.contains("en-iglesia") ||
    document.body.classList.contains("en-panel") ||
    document.body.classList.contains("en-compartidos")
  );
}

function obtenerContenedorScrollActivo() {
  const candidatos = [
    document.querySelector("body.en-biblia #seccion-biblia"),

    document.querySelector("body.en-compartidos #seccion-compartidos"),

    document.querySelector("body.en-iglesia #iglesia-devocionales"),
    document.querySelector("body.en-iglesia #iglesia-abc"),
    document.querySelector("body.en-iglesia #iglesia-subidos"),
    document.querySelector("body.en-iglesia #seccion-iglesia"),

    document.querySelector("body.en-panel #panel-imagenes"),
    document.querySelector("body.en-panel #panel-marcadores"),
    document.querySelector("body.en-panel #panel-resaltados"),
    document.querySelector("body.en-panel #seccion-panel")
  ].filter(elementoVisible);

  for (const el of candidatos) {
    const st = getComputedStyle(el);

    const tieneScrollInterno =
      (st.overflowY === "auto" || st.overflowY === "scroll") &&
      el.scrollHeight > el.clientHeight + 10;

    if (tieneScrollInterno) return el;
  }

  return window;
}

  function obtenerScrollActual() {
    const cont = obtenerContenedorScrollActivo();
    return cont === window ? window.scrollY : cont.scrollTop;
  }

  function ocultarBoton() {
    clearTimeout(timerOcultar);
    btn.classList.remove("mostrar");
  }

  function programarOcultado() {
    clearTimeout(timerOcultar);

    timerOcultar = setTimeout(() => {
      btn.classList.remove("mostrar");
    }, 1800);
  }

function puedeMostrarse() {
  return (
    seccionPermiteBoton() &&
    !hayModalAbierto() &&
    obtenerScrollActual() > 480
  );
}

  function mostrarSoloUnMomento() {
    if (!puedeMostrarse()) {
      ocultarBoton();
      return;
    }

    btn.classList.add("mostrar");
    programarOcultado();
  }

  function revisarSiDebeOcultarse() {
    if (!puedeMostrarse()) {
      ocultarBoton();
    }
  }

  window.addEventListener("scroll", mostrarSoloUnMomento, { passive: true });
  window.addEventListener("resize", revisarSiDebeOcultarse);

[
  "seccion-biblia",
  "seccion-compartidos",
  "iglesia-devocionales",
  "iglesia-abc",
  "iglesia-subidos",
  "panel-imagenes",
  "panel-marcadores",
  "panel-resaltados",
  "seccion-iglesia",
  "seccion-panel"
]
    .map(id => document.getElementById(id))
    .filter(Boolean)
    .forEach(el => {
      el.addEventListener("scroll", mostrarSoloUnMomento, { passive: true });
    });

  btn.addEventListener("mouseenter", () => {
    clearTimeout(timerOcultar);
  });

  btn.addEventListener("mouseleave", () => {
    if (btn.classList.contains("mostrar")) {
      programarOcultado();
    }
  });

  btn.addEventListener("pointerdown", () => {
    clearTimeout(timerOcultar);
  });

  btn.addEventListener("click", () => {
    const cont = obtenerContenedorScrollActivo();

    ocultarBoton();

    if (cont === window) {
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    } else {
      cont.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }
  });

  setInterval(revisarSiDebeOcultarse, 400);
})();

// ================= MODAL TEMA + FONDOS POR SECCIÓN =================
const FONDO_SECCIONES = {
  biblia: {
    seccionId: "seccion-biblia",
    fondoId: "fondoBiblia"
  },
  iglesia: {
    seccionId: "seccion-iglesia",
    fondoId: "fondoIglesia"
  },
  panel: {
    seccionId: "seccion-panel",
    fondoId: "fondoPanel"
  },
  compartidos: {
    seccionId: "seccion-compartidos",
    fondoId: "fondoCompartidos"
  }
};

let fondoTemaDraft = null;

let fondoTemaBackupAbrir = null;

function getNombreSeccionTema(seccion) {
  const nombres = {
    biblia: "Biblia",
    iglesia: "Iglesia",
    panel: "Mi Panel",
    compartidos: "Compartidos"
  };

  return nombres[seccion] || "Biblia";
}

function getSeccionesTemaDestino() {
  if (fondoTemaDraft?.ambito === "todas") {
    return Object.keys(FONDO_SECCIONES);
  }

  return [fondoTemaDraft?.seccion || getSeccionActualFondoKey()];
}

function guardarBackupTemaActual() {
  fondoTemaBackupAbrir = {};

  Object.keys(FONDO_SECCIONES).forEach(seccion => {
    fondoTemaBackupAbrir[seccion] = getEstadoGuardadoSeccion(seccion);
  });
}

function restaurarBackupTemaVisual() {
  const backup = fondoTemaBackupAbrir || {};

  Object.keys(FONDO_SECCIONES).forEach(seccion => {
    const estado = backup[seccion] || getEstadoGuardadoSeccion(seccion);
    aplicarEstadoVisualSeccion(seccion, estado);
  });

  limpiarFondosInternosApp();

  try {
    if (obtenerSeccionActual() === "biblia" && typeof mostrarTexto === "function") {
      mostrarTexto({ guardar: false });
    }
  } catch(e) {}
}

function getEstadoDraftParaSeccionTema(seccion) {
  return normalizarEstadoApariencia(seccion, {
    ...fondoTemaDraft,
    seccion
  });
}

function aplicarDraftTemaVisual() {
  if (!fondoTemaDraft) return;

  getSeccionesTemaDestino().forEach(seccion => {
    aplicarEstadoVisualSeccion(
      seccion,
      getEstadoDraftParaSeccionTema(seccion)
    );
  });

  limpiarFondosInternosApp();
  repintarTextoBibliaTema();
}

function temaGetFirmaImagenInput() {
  const input = document.getElementById("imgFondoApp");
  const file = input?.files?.[0];

  if (!file) return "";

  return `${file.name}|${file.size}|${file.lastModified}`;
}

function temaLeerImagenComprimida(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = function(e) {
      const src = e?.target?.result;

      if (!src) {
        reject(new Error("No pude leer la imagen."));
        return;
      }

      const img = new Image();

      img.onload = () => {
        const maxLado = 1600;
        let { width, height } = img;

        if (width > height && width > maxLado) {
          height = Math.round(height * (maxLado / width));
          width = maxLado;
        } else if (height >= width && height > maxLado) {
          width = Math.round(width * (maxLado / height));
          height = maxLado;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("No pude preparar la imagen."));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };

      img.onerror = () => reject(new Error("La imagen no se pudo cargar."));
      img.src = src;
    };

    reader.onerror = () => reject(new Error("No pude leer el archivo."));
    reader.readAsDataURL(file);
  });
}

async function temaAsegurarImagenSeleccionadaEnDraft({ aplicarVisual = false } = {}) {
  if (!fondoTemaDraft) return false;

  const input = document.getElementById("imgFondoApp");
  const file = input?.files?.[0];

  if (!file) return false;

  const firma = temaGetFirmaImagenInput();

  if (
    input.dataset.temaAplicadoFirma === firma &&
    fondoTemaDraft.tipo === "imagen" &&
    String(fondoTemaDraft.valor || "").startsWith("data:")
  ) {
    return true;
  }

  const dataUrl = await temaLeerImagenComprimida(file);

  fondoTemaDraft.tipo = "imagen";
  fondoTemaDraft.valor = dataUrl;

  input.dataset.temaAplicadoFirma = firma;

  const nombreImagen = document.getElementById("temaNombreImagen");
  if (nombreImagen) nombreImagen.textContent = file.name || "Imagen seleccionada";

  if (aplicarVisual) {
    aplicarDraftTemaVisual();
  }

  return true;
}

function temaSincronizarDraftDesdeControles() {
  if (!fondoTemaDraft) return;

  const slider = document.getElementById("opacidadFondoApp");
  if (slider) {
    fondoTemaDraft.opacidad = slider.value || "0.35";
  }

  const inputTexto = document.getElementById("colorTextoApp");
  if (inputTexto) {
    fondoTemaDraft.colorTexto = inputTexto.value || "";
  }

  const btnBold = document.getElementById("btnBoldTextoBiblia");
  if (btnBold) {
    fondoTemaDraft.textoBold = btnBold.classList.contains("activo");
  }

  const radioImagen = document.getElementById("temaFondoImagen");
  const usarImagen = !!radioImagen?.checked;

  if (!usarImagen) {
    const inputColor = document.getElementById("colorFondoApp");

    fondoTemaDraft.tipo = "color";
    fondoTemaDraft.valor = inputColor?.value || fondoTemaDraft.valor || "#ffffff";
  }
}

function asegurarControlAmbitoTema() {
  if (!fondoTemaDraft) return;

  const host = document.getElementById("fondoSeccionActualLabel");
  if (!host) return;

  const nombre = getNombreSeccionTema(fondoTemaDraft.seccion);
  const ambito = fondoTemaDraft.ambito || "seccion";

  host.classList.add("tema-ambito-wrap");

  host.innerHTML = `
    <button
      type="button"
      id="btnTemaAmbitoSeccion"
      class="tema-ambito-btn ${ambito !== "todas" ? "activo" : ""}"
      onclick="cambiarAmbitoFondoTema('seccion')"
    >
      ${nombre}
    </button>

    <span class="tema-ambito-sep">/</span>

    <button
      type="button"
      id="btnTemaAmbitoTodas"
      class="tema-ambito-btn ${ambito === "todas" ? "activo" : ""}"
      onclick="cambiarAmbitoFondoTema('todas')"
    >
      Todas
    </button>
  `;
}

window.cambiarAmbitoFondoTema = function cambiarAmbitoFondoTema(ambito) {
  if (!fondoTemaDraft) return;

  fondoTemaDraft.ambito = ambito === "todas" ? "todas" : "seccion";

  asegurarControlAmbitoTema();
  asegurarControlColorTextoTema();
  aplicarDraftTemaVisual();
  reflejarDraftEnModal();
};

function getSeccionActualFondoKey() {
  if (document.body.classList.contains("en-iglesia")) return "iglesia";
  if (document.body.classList.contains("en-panel")) return "panel";
  if (document.body.classList.contains("en-compartidos")) return "compartidos";
  return "biblia";
}

function getFondoStorageKey(seccion) {
  return `fondoApp_${seccion}`;
}

function getFondoTipoStorageKey(seccion) {
  return `fondoTipo_${seccion}`;
}

function getFondoOpacidadStorageKey(seccion) {
  return `fondoOpacidad_${seccion}`;
}

function getFondoTextoStorageKey(seccion) {
  return `fondoTexto_${seccion}`;
}

function getFondoTextoBoldStorageKey(seccion) {
  return `fondoTextoBold_${seccion}`;
}

function normalizarEstadoApariencia(seccion, estado = {}) {
  return {
    seccion,
    tipo: estado.tipo || "color",
    valor: estado.valor || "#ffffff",
    opacidad: String(estado.opacidad ?? "0.35"),
    colorTexto: estado.colorTexto || "",
    textoBold: estado.textoBold === true || estado.textoBold === "1" || estado.textoBold === "true"
  };
}

function getAparienciaFirebasePath(seccion) {
  if (!uid) return null;
  return `usuariosConfig/${uid}/apariencia/${seccion}`;
}

function getEstadoGuardadoSeccion(seccion) {
  return normalizarEstadoApariencia(seccion, {
    tipo: localStorage.getItem(getFondoTipoStorageKey(seccion)) || "color",
    valor: localStorage.getItem(getFondoStorageKey(seccion)) || "#ffffff",
    opacidad: localStorage.getItem(getFondoOpacidadStorageKey(seccion)) || "0.35",
    colorTexto: localStorage.getItem(getFondoTextoStorageKey(seccion)) || "",
    textoBold: localStorage.getItem(getFondoTextoBoldStorageKey(seccion)) === "1"
  });
}

function guardarEstadoSeccion(seccion, estado) {
  const limpio = normalizarEstadoApariencia(seccion, estado);

  localStorage.setItem(getFondoTipoStorageKey(seccion), limpio.tipo);
  localStorage.setItem(getFondoStorageKey(seccion), limpio.valor);
  localStorage.setItem(getFondoOpacidadStorageKey(seccion), String(limpio.opacidad));
  localStorage.setItem(getFondoTextoStorageKey(seccion), limpio.colorTexto || "");
  localStorage.setItem(getFondoTextoBoldStorageKey(seccion), limpio.textoBold ? "1" : "0");
}

async function guardarEstadoSeccionFirebase(seccion, estado) {
  if (!uid) return;

  const path = getAparienciaFirebasePath(seccion);
  if (!path) return;

  const limpio = normalizarEstadoApariencia(seccion, estado);

  await set(ref(db, path), {
    tipo: limpio.tipo,
    valor: limpio.valor,
    opacidad: limpio.opacidad,
    colorTexto: limpio.colorTexto || "",
    textoBold: !!limpio.textoBold,
    actualizado: Date.now()
  });
}

async function cargarFondosFirebaseUsuario() {
  if (!uid) {
    aplicarFondosGuardados();
    return;
  }

  try {
    for (const seccion of Object.keys(FONDO_SECCIONES)) {
      const path = getAparienciaFirebasePath(seccion);
      if (!path) continue;

      const snap = await get(ref(db, path));
      const remoto = snap.val();

      if (!remoto) continue;

      const limpio = normalizarEstadoApariencia(seccion, remoto);

      // ✅ guardo copia local rápida
      guardarEstadoSeccion(seccion, limpio);

      // ✅ aplico visualmente
      aplicarEstadoVisualSeccion(seccion, limpio);
    }

    limpiarFondosInternosApp();
  } catch (e) {
    console.warn("No pude cargar apariencia desde Firebase:", e);
    aplicarFondosGuardados();
  }
}

async function subirFondoTemaAR2(dataUrl, seccion) {
  const s = String(dataUrl || "");
  if (!s.startsWith("data:")) return s;

  if (!/^data:image\/[^;]+;base64,/.test(s)) throw new Error("Imagen inválida.");
  const blob = await (await fetch(s)).blob();
  const data = await subirArchivoR2(blob, "fondos-app", `fondo-${seccion}-${Date.now()}.jpg`);
  return data.url;
}

async function prepararEstadoTemaParaGuardar(estado) {
  const limpio = normalizarEstadoApariencia(estado?.seccion || getSeccionActualFondoKey(), estado);

  // ✅ si es imagen nueva en dataUrl, la subimos a R2 y guardamos URL
  if (limpio.tipo === "imagen" && String(limpio.valor || "").startsWith("data:")) {
    limpio.valor = await subirFondoTemaAR2(limpio.valor, limpio.seccion);
  }

  return limpio;
}

function getElementoSeccionFondo(seccion) {
  const cfg = FONDO_SECCIONES[seccion];
  if (!cfg) return null;

  return document.getElementById(cfg.seccionId);
}

function getElementoCapaFondo(seccion) {
  const cfg = FONDO_SECCIONES[seccion];
  if (!cfg) return null;

  return document.getElementById(cfg.fondoId);
}

function limpiarFondosInternosApp() {
  [
    document.getElementById("iglesia-devocionales"),
    document.getElementById("iglesia-abc"),
    document.getElementById("iglesia-subidos"),
    document.getElementById("subidosApp"),
    document.getElementById("iglesia-recursos"),
    document.getElementById("recursos-rh"),
    document.getElementById("recursos-talleres"),
    document.getElementById("recursos-hermanos"),
    document.getElementById("recursos-permisos"),
    document.getElementById("panel-imagenes"),
    document.getElementById("panel-marcadores"),
    document.getElementById("panel-resaltados")
  ].filter(Boolean).forEach(el => {
    el.style.background = "none";
    el.style.backgroundImage = "none";
    el.style.backgroundColor = "transparent";
    el.style.backgroundRepeat = "";
    el.style.backgroundPosition = "";
    el.style.backgroundSize = "";
    el.style.backgroundAttachment = "";
    el.style.opacity = "";
  });
}

function aplicarEstadoVisualSeccion(seccion, estado) {
  const el = getElementoSeccionFondo(seccion);
  const capa = getElementoCapaFondo(seccion);
  const textoBiblia = document.getElementById("texto");
  if (!el || !capa) return;

  const limpio = normalizarEstadoApariencia(seccion, estado);

  const tipo = limpio.tipo;
  const valor = limpio.valor || "#ffffff";
  const opacidad = String(limpio.opacidad || "0.35");
  const colorTexto = limpio.colorTexto || "";

  el.style.background = "none";
  el.style.backgroundImage = "none";
  el.style.backgroundColor = "transparent";

  if (tipo === "imagen") {
    capa.style.backgroundImage = `url("${valor}")`;
    capa.style.backgroundColor = "transparent";
  } else {
    capa.style.backgroundImage = "none";
    capa.style.backgroundColor = valor;
  }

  const abcContenido = document.getElementById("abcContenido");
  const iglesiaABC = document.getElementById("iglesia-abc");
  const abcVisible =
    seccion === "iglesia" &&
    abcContenido &&
    iglesiaABC &&
    iglesiaABC.style.display !== "none";

  // ✅ IMPORTANTE:
  // En Biblia, el slider toca el recuadro detrás de #texto.
  // En ABC, el slider toca el recuadro detrás del HTML.
  if (seccion === "biblia") {
    capa.style.opacity = "1";

    if (textoBiblia) {
      textoBiblia.style.setProperty("--va-biblia-box-opacity", opacidad);
    }
  } else if (abcVisible) {
    capa.style.opacity = "1";
    abcContenido.style.setProperty("--va-abc-box-opacity", opacidad);
  } else {
    capa.style.opacity = opacidad;

    // ✅ No borrar la opacidad del wrapper ABC cuando aplicarFondosGuardados()
    // recorre Biblia / Panel / Compartidos después de Iglesia.
    if (seccion === "iglesia" && abcContenido && !abcVisible) {
      abcContenido.style.removeProperty("--va-abc-box-opacity");
    }
  }
  
  // ✅ Reset de variables de texto
  el.style.color = "";
  el.style.removeProperty("--va-color-texto");
  el.style.removeProperty("--va-color-texto-biblia");
  el.style.removeProperty("--va-peso-texto-biblia");

  // ✅ Color y bold SOLO para el texto bíblico
  if (seccion === "biblia") {
    if (colorTexto) {
      el.style.setProperty("--va-color-texto-biblia", colorTexto);
    }

    if (limpio.textoBold) {
      el.style.setProperty("--va-peso-texto-biblia", "700");
    }
    vaEstiloFuenteUsuario();
  }
}

function aplicarFondosGuardados() {
  Object.keys(FONDO_SECCIONES).forEach(seccion => {
    aplicarEstadoVisualSeccion(seccion, getEstadoGuardadoSeccion(seccion));
  });

  limpiarFondosInternosApp();
}

function cargarDraftDesdeGuardado(seccion) {
  const guardado = getEstadoGuardadoSeccion(seccion);

  fondoTemaDraft = {
    seccion,
    ambito: "seccion",
    tipo: guardado.tipo,
    valor: guardado.valor,
    opacidad: guardado.opacidad,
    colorTexto: guardado.colorTexto || "",
    textoBold: !!guardado.textoBold
  };
}

function repintarTextoBibliaTema() {
  try {
    const tocaBiblia =
      fondoTemaDraft?.seccion === "biblia" ||
      fondoTemaDraft?.ambito === "todas";

    if (
      tocaBiblia &&
      obtenerSeccionActual() === "biblia" &&
      typeof mostrarTexto === "function"
    ) {
      mostrarTexto({ guardar: false });
    }
  } catch(e) {}
}

function asegurarControlColorTextoTema() {
  const modal = document.getElementById("modalTema");
  if (!modal) return;

  let box = document.getElementById("colorTextoAppBox");

  if (!box) {
    box = document.createElement("div");
    box.id = "colorTextoAppBox";
    box.className = "tema-linea tema-linea-full tema-color-texto-box";

    box.innerHTML = `
      <span class="tema-label">Texto bíblico</span>

      <div class="tema-control-row tema-control-row-texto-biblico">
        <input
          id="colorTextoApp"
          type="hidden"
          value="#111111"
        >

        <button
          type="button"
          id="colorTextoAppHost"
          class="pickr-host"
          data-target="#colorTextoApp"
          aria-label="Color de texto bíblico"
        ></button>

        <button
          type="button"
          id="btnBoldTextoBiblia"
          class="btn-bold-biblia"
          onclick="toggleBoldTextoBiblia()"
          title="Texto bíblico en negrita"
        >B</button>
      </div>
    `;
  }

  // ✅ Siempre lo reubicamos antes de Opacidad.
  // Así no queda perdido entre Color/Imagen.
  const labelOpacidad = document.getElementById("labelOpacidadTema");
  const lineaOpacidad = labelOpacidad?.closest(".tema-linea");

  if (lineaOpacidad && box.nextElementSibling !== lineaOpacidad) {
    lineaOpacidad.insertAdjacentElement("beforebegin", box);
  } else if (!lineaOpacidad) {
    modal.querySelector(".tema-grid")?.appendChild(box);
  }

const mostrarTextoBiblico =
  fondoTemaDraft?.seccion === "biblia" ||
  fondoTemaDraft?.ambito === "todas";

box.classList.toggle("oculto", !mostrarTextoBiblico);
box.style.display = mostrarTextoBiblico ? "flex" : "none";

  const input = document.getElementById("colorTextoApp");

  if (input && !input.dataset.ready) {
    input.dataset.ready = "1";

    const handler = () => {
      if (!fondoTemaDraft) return;

      fondoTemaDraft.colorTexto = input.value || "";

aplicarDraftTemaVisual();
    };

    input.addEventListener("input", handler);
    input.addEventListener("change", handler);
  }

  setTimeout(() => {
    if (typeof initPickrEnHosts === "function") {
      initPickrEnHosts("#colorTextoAppHost");
    }
  }, 0);
}

window.aplicarColorTextoTema = () => {
  if (!fondoTemaDraft) return;

  const input = document.getElementById("colorTextoApp");
  if (!input) return;

  fondoTemaDraft.colorTexto = input.value || "";

  aplicarEstadoVisualSeccion(fondoTemaDraft.seccion, fondoTemaDraft);
  limpiarFondosInternosApp();
  repintarTextoBibliaTema();
};

window.toggleBoldTextoBiblia = () => {
  if (!fondoTemaDraft) return;

  fondoTemaDraft.textoBold = !fondoTemaDraft.textoBold;

  const btn = document.getElementById("btnBoldTextoBiblia");
  if (btn) btn.classList.toggle("activo", !!fondoTemaDraft.textoBold);

  aplicarEstadoVisualSeccion(fondoTemaDraft.seccion, fondoTemaDraft);
  limpiarFondosInternosApp();
  repintarTextoBibliaTema();
};

function reflejarDraftEnModal() {
  if (!fondoTemaDraft) return;

  asegurarControlColorTextoTema();

const label = document.getElementById("fondoSeccionActualLabel");
const labelOpacidad = document.getElementById("labelOpacidadTema");
const slider = document.getElementById("opacidadFondoApp");
const inputColor = document.getElementById("colorFondoApp");
const inputTexto = document.getElementById("colorTextoApp");

asegurarControlAmbitoTema();

  if (labelOpacidad) {
    const estoyEnABC =
      fondoTemaDraft.seccion === "iglesia" &&
      document.body.classList.contains("en-abc");

    labelOpacidad.textContent =
      fondoTemaDraft.seccion === "biblia" || estoyEnABC
        ? "Opacidad del recuadro"
        : "Opacidad del fondo";
  }

  if (slider) {
    slider.value = String(fondoTemaDraft.opacidad || "0.35");
  }

  const nombreImagen = document.getElementById("temaNombreImagen");
const radioColor = document.getElementById("temaFondoColor");
const radioImagen = document.getElementById("temaFondoImagen");
const boxColor = document.getElementById("temaBoxColor");
const boxImagen = document.getElementById("temaBoxImagen");

const esImagenGuardada =
  fondoTemaDraft.tipo === "imagen" &&
  String(fondoTemaDraft.valor || "").trim();

if (radioColor) radioColor.checked = fondoTemaDraft.tipo !== "imagen";
if (radioImagen) radioImagen.checked = fondoTemaDraft.tipo === "imagen";

if (boxColor) boxColor.style.display = fondoTemaDraft.tipo === "imagen" ? "none" : "flex";
if (boxImagen) boxImagen.style.display = fondoTemaDraft.tipo === "imagen" ? "flex" : "none";

if (nombreImagen) {
  nombreImagen.textContent = esImagenGuardada ? "Imagen guardada" : "Ninguna";
}

  if (inputColor && fondoTemaDraft.tipo === "color") {
    inputColor.value = fondoTemaDraft.valor || "#ffffff";
    inputColor.dispatchEvent(new Event("input", { bubbles: true }));
    inputColor.dispatchEvent(new Event("change", { bubbles: true }));
  }

 const boxTextoBiblico = document.getElementById("colorTextoAppBox");
if (boxTextoBiblico) {
const mostrarTextoBiblico =
  fondoTemaDraft.seccion === "biblia" ||
  fondoTemaDraft.ambito === "todas";

  boxTextoBiblico.classList.toggle("oculto", !mostrarTextoBiblico);
  boxTextoBiblico.style.display = mostrarTextoBiblico ? "flex" : "none";
}

  if (inputTexto) {
    const colorTexto = fondoTemaDraft.colorTexto || "#111111";
    inputTexto.value = colorTexto;

    const hostTexto = document.getElementById("colorTextoAppHost");
    if (hostTexto) {
      hostTexto.style.setProperty("--pickr-color", colorTexto);
      hostTexto.style.background = colorTexto;

      try {
        if (hostTexto._pickr) {
          hostTexto._pickr.setColor(colorTexto);
        }
      } catch(e) {}
    }
  }

  const btnBoldTexto = document.getElementById("btnBoldTextoBiblia");
  if (btnBoldTexto) {
    btnBoldTexto.classList.toggle("activo", !!fondoTemaDraft.textoBold);
  }
}

const vaModalColorKey=()=> 'va_color_modales_'+(window.__UID||'local');
let vaModalColorDraft=null;
function vaAplicarColorModales(color){
  const root=document.documentElement;if(/^#[0-9a-f]{6}$/i.test(color||'')){root.style.setProperty('--va-modal-fondo',color);const v=color.slice(1).match(/../g).map(x=>parseInt(x,16));root.style.setProperty('--va-modal-tinta',v[0]*.299+v[1]*.587+v[2]*.114<135?'#ffffff':'#183449');root.dataset.modalPersonalizado='true';}else{root.style.removeProperty('--va-modal-fondo');root.style.removeProperty('--va-modal-tinta');delete root.dataset.modalPersonalizado;}
}
function vaCargarColorModales(){try{vaAplicarColorModales(localStorage.getItem(vaModalColorKey()));}catch{}}
window.addEventListener('load',vaCargarColorModales);window.addEventListener('va-permisos-actualizados',vaCargarColorModales);
window.abrirModalTema = () => {
  const modal = document.getElementById("modalTema");
  if (!modal) return;

  guardarBackupTemaActual();
  try{vaModalColorDraft=localStorage.getItem(vaModalColorKey())||'';}catch{vaModalColorDraft='';}const picker=document.getElementById('vaColorModales');picker.value=vaModalColorDraft||'#f5faff';picker.oninput=()=>{vaModalColorDraft=picker.value;vaAplicarColorModales(vaModalColorDraft);};document.getElementById('vaRestaurarModales').onclick=()=>{vaModalColorDraft='';picker.value='#f5faff';vaAplicarColorModales('');};

  const seccion = getSeccionActualFondoKey();
  cargarDraftDesdeGuardado(seccion);

  const inputImagen = document.getElementById("imgFondoApp");
  if (inputImagen) {
    inputImagen.value = "";
    inputImagen.dataset.temaAplicadoFirma = "";
  }

  const boxTextoBiblico = document.getElementById("colorTextoAppBox");
  if (boxTextoBiblico && seccion !== "biblia") {
    boxTextoBiblico.classList.add("oculto");
    boxTextoBiblico.style.display = "none";
  }

  reflejarDraftEnModal();

  modal.style.display = "flex";

  setTimeout(() => {
    if (typeof initPickrEnHosts === "function") {
      initPickrEnHosts("#colorFondoAppHost, #colorTextoAppHost");
    }
  }, 0);
};

window.temaMostrarFondo = function(tipo) {
  const boxColor = document.getElementById("temaBoxColor");
  const boxImagen = document.getElementById("temaBoxImagen");
  const radioColor = document.getElementById("temaFondoColor");
  const radioImagen = document.getElementById("temaFondoImagen");

  const esImagen = tipo === "imagen";

  if (boxColor) boxColor.style.display = esImagen ? "none" : "flex";
  if (boxImagen) boxImagen.style.display = esImagen ? "flex" : "none";

  if (radioColor) radioColor.checked = !esImagen;
  if (radioImagen) radioImagen.checked = esImagen;
};

window.cerrarModalTema = () => {
  vaModalColorDraft=null;vaCargarColorModales();
  const modal = document.getElementById("modalTema");
  if (modal) modal.style.display = "none";
};

window.aplicarColorFondo = () => {
  if (!fondoTemaDraft) return;

  const input = document.getElementById("colorFondoApp");
  if (!input) return;

  fondoTemaDraft.tipo = "color";
  fondoTemaDraft.valor = input.value || "#ffffff";

  aplicarDraftTemaVisual();
};

window.aplicarImagenFondo = async () => {
  if (!fondoTemaDraft) return;

  try {
    const ok = await temaAsegurarImagenSeleccionadaEnDraft({
      aplicarVisual: true
    });

    if (!ok) {
      alert("Elegí una imagen primero.");
    }
  } catch (e) {
    console.error("No pude aplicar la imagen:", e);
    alert("No pude aplicar la imagen.\n\n" + (e?.message || e));
  }
};

window.confirmarFondoTema = async () => {
  if (!fondoTemaDraft) return;

  try {
    temaSincronizarDraftDesdeControles();

    const radioImagen = document.getElementById("temaFondoImagen");

    // ✅ Si eligió una imagen pero no tocó "Aplicar",
    // igual la procesamos y se guarda correctamente.
    if (radioImagen?.checked) {
      await temaAsegurarImagenSeleccionadaEnDraft({
        aplicarVisual: false
      });
    }

    let estadoBase = normalizarEstadoApariencia(
      fondoTemaDraft.seccion || getSeccionActualFondoKey(),
      fondoTemaDraft
    );

    // ✅ Si se aplica a todas, subimos la imagen una sola vez.
    if (
      estadoBase.tipo === "imagen" &&
      String(estadoBase.valor || "").startsWith("data:")
    ) {
      estadoBase.valor = await subirFondoTemaAR2(
        estadoBase.valor,
        fondoTemaDraft.ambito === "todas" ? "todas" : estadoBase.seccion
      );
    }

    const seccionesDestino = getSeccionesTemaDestino();

    for (const seccion of seccionesDestino) {
      const estadoFinal = normalizarEstadoApariencia(seccion, {
        ...estadoBase,
        seccion
      });

      guardarEstadoSeccion(seccion, estadoFinal);
      await guardarEstadoSeccionFirebase(seccion, estadoFinal);
    }

    try{if(vaModalColorDraft)localStorage.setItem(vaModalColorKey(),vaModalColorDraft);else localStorage.removeItem(vaModalColorKey());}catch{}vaModalColorDraft=null;
    fondoTemaDraft = null;
    fondoTemaBackupAbrir = null;

    aplicarFondosGuardados();
    cerrarModalTema();

  } catch (e) {
    console.error("Error al confirmar apariencia:", e);
    alert("No se pudo guardar la apariencia.\n\n" + (e?.message || e));
  }
};

window.cancelarFondoTema = () => {
  restaurarBackupTemaVisual();

  fondoTemaDraft = null;
  fondoTemaBackupAbrir = null;

  cerrarModalTema();
};

// ================= 📱 FIJAR ALTO DEL FONDO EN CELULAR =================
(function fijarAltoFondoEnCelular(){
  const esMovil = window.matchMedia("(max-width: 800px)").matches;
  if (!esMovil) return;

  function fijarAlto(){
    const alto = window.innerHeight || document.documentElement.clientHeight;
    document.documentElement.style.setProperty("--va-alto-fondo-fijo", alto + "px");
  }

  fijarAlto();

  // Solo recalcula si girás el celular, NO mientras scrolleás
  window.addEventListener("orientationchange", () => {
    setTimeout(fijarAlto, 400);
  });
})();

// Chrome móvil cambia el alto visible al mostrar u ocultar su barra de direcciones.
if (/Android.*Chrome/i.test(navigator.userAgent) && !vaEsAndroidAPK() && !vaEsStandalone()) {
  document.body.classList.add("va-biblia-web-movil");
  const barra = document.getElementById("accionesBiblia");
  const medirBarra = () => {
    const alto = barra?.getBoundingClientRect().height;
    if (alto) document.body.style.setProperty("--va-alto-acciones-biblia", alto + "px");
  };
  if (barra && typeof ResizeObserver === "function") {
    new ResizeObserver(medirBarra).observe(barra);
  }
  medirBarra();
}

// ================= CARGAR FONDOS AL INICIAR =================
window.addEventListener("load", () => {
  aplicarFondosGuardados();

  // ✅ si ya hay usuario, después pisa con Firebase
  setTimeout(() => {
    cargarFondosFirebaseUsuario();
  }, 300);

  const slider = document.getElementById("opacidadFondoApp");
  if (slider && !slider.dataset.ready) {
    slider.dataset.ready = "1";

slider.addEventListener("input", () => {
  if (!fondoTemaDraft) return;

  fondoTemaDraft.opacidad = slider.value || "0.35";

  aplicarDraftTemaVisual();
});
  }
});


// =========================================================
// HEADER SUPERIOR GLOBAL
// - Bajando: se oculta.
// - Subiendo: reaparece.
// - Funciona en Biblia, Iglesia, Mi Panel y Compartidos.
// =========================================================

(function vaInstalarHeaderAutoGlobal() {
  if (window.__vaHeaderAutoGlobalInstalado) {
    return;
  }

  window.__vaHeaderAutoGlobalInstalado = true;

  /*
    Conservamos esta variable vieja por compatibilidad
    con cualquier código anterior.
  */
  window.__vaHeaderBibliaAutoInstalado = true;

  const CLASE_OCULTO =
    "va-header-biblia-oculto";

  /*
    Barras internas que también son sticky.
    Cuando aparece el header, bajan debajo de él.
    Cuando se esconde, vuelven al borde superior.
  */
  const STICKY_INTERNOS = [
    "barraTituloBiblia",
    "abcStickyBar",
    "rhStickyBar"
  ];

  let ultimoY =
    Math.max(
      0,
      window.scrollY ||
      document.documentElement.scrollTop ||
      0
    );

  let acumulado = 0;
  let raf = 0;
  let seccionAnterior = "";


  function vaScrollYActual() {
    return Math.max(
      0,
      window.scrollY ||
      document.documentElement.scrollTop ||
      0
    );
  }


  function vaSeccionPrincipalActual() {
    const clases = [
      "en-biblia",
      "en-iglesia",
      "en-panel",
      "en-compartidos"
    ];

    return (
      clases.find(clase =>
        document.body.classList.contains(clase)
      ) ||
      ""
    );
  }


  function vaMedirHeaderGlobal() {
    const header =
      document.getElementById("header");

    if (!header) return 0;

    const alto =
      Math.ceil(
        header.offsetHeight ||
        header.getBoundingClientRect().height ||
        0
      );

    /*
      Conservamos el nombre de variable anterior,
      para que Biblia siga siendo compatible.
    */
    document.documentElement.style.setProperty(
      "--va-header-biblia-alto",
      `${alto}px`
    );

    document.documentElement.style.setProperty(
      "--va-header-global-alto",
      `${alto}px`
    );

    return alto;
  }


  function vaActualizarStickyInternos(
    headerOculto
  ) {
    const alto =
      vaMedirHeaderGlobal();

    const top =
      headerOculto
        ? "0px"
        : `${alto}px`;

    STICKY_INTERNOS.forEach(id => {
      const elemento =
        document.getElementById(id);

      if (!elemento) return;

      /*
        Se aplica inline con important para pisar
        también el top inline que actualmente usa ABC.
      */
      elemento.style.setProperty(
        "top",
        top,
        "important"
      );
    });
  }


  function vaPonerHeaderOculto(
    ocultar
  ) {
    /*
      Los links directos de prédicas esconden el header
      deliberadamente. No interferimos con ese caso.
    */
    if (
      document.body.classList.contains(
        "comp-link-directo"
      )
    ) {
      document.body.classList.remove(
        CLASE_OCULTO
      );

      return;
    }

    document.body.classList.toggle(
      CLASE_OCULTO,
      !!ocultar
    );

    vaActualizarStickyInternos(
      !!ocultar
    );
  }


  function vaActualizarHeaderGlobal() {
    raf = 0;

    const header =
      document.getElementById("header");

    const y =
      vaScrollYActual();

    if (!header) {
      ultimoY = y;
      acumulado = 0;
      return;
    }

    const seccion =
      vaSeccionPrincipalActual();

    /*
      Si todavía no hay una sección principal activa,
      dejamos el header visible.
    */
    if (!seccion) {
      vaPonerHeaderOculto(false);

      ultimoY = y;
      acumulado = 0;
      return;
    }

    const delta =
      y - ultimoY;


    /*
      Cerca del principio siempre visible.
    */
    if (y <= 24) {
      vaPonerHeaderOculto(false);

      ultimoY = y;
      acumulado = 0;
      return;
    }


    if (Math.abs(delta) >= 1) {

      /*
        Si cambia el sentido del scroll,
        reiniciamos el acumulado.
      */
      if (
        (delta > 0 && acumulado < 0) ||
        (delta < 0 && acumulado > 0)
      ) {
        acumulado = 0;
      }

      acumulado += delta;


      /*
        Bajando:
        ocultamos después de un pequeño movimiento,
        para evitar parpadeos.
      */
      if (acumulado >= 14) {
        vaPonerHeaderOculto(true);
        acumulado = 0;
      }


      /*
        Subiendo:
        vuelve un poco más rápidamente.
      */
      if (acumulado <= -9) {
        vaPonerHeaderOculto(false);
        acumulado = 0;
      }
    }

    ultimoY = y;
  }


  function vaPedirHeaderGlobal() {
    if (raf) return;

    raf =
      requestAnimationFrame(
        vaActualizarHeaderGlobal
      );
  }


  window.addEventListener(
    "scroll",
    vaPedirHeaderGlobal,
    { passive:true }
  );


  window.addEventListener(
    "resize",
    () => {
      vaMedirHeaderGlobal();
      vaPedirHeaderGlobal();
    }
  );


  /*
    Cuando cambiamos entre Biblia / Iglesia /
    Mi Panel / Compartidos, lo mostramos nuevamente.
  */
  const observer =
    new MutationObserver(() => {
      const seccionNueva =
        vaSeccionPrincipalActual();

      if (
        seccionNueva === seccionAnterior
      ) {
        return;
      }

      seccionAnterior =
        seccionNueva;

      acumulado = 0;
      ultimoY =
        vaScrollYActual();

      vaPonerHeaderOculto(false);

      /*
        Algunas barras como RH y ABC se crean
        después de abrir la sección.
      */
      setTimeout(
        () => vaActualizarStickyInternos(false),
        0
      );

      setTimeout(
        () => vaActualizarStickyInternos(false),
        150
      );

      setTimeout(
        () => vaActualizarStickyInternos(false),
        450
      );
    });


  observer.observe(
    document.body,
    {
      attributes:true,
      attributeFilter:["class"]
    }
  );


  seccionAnterior =
    vaSeccionPrincipalActual();

  vaMedirHeaderGlobal();
  vaPonerHeaderOculto(false);
  vaActualizarHeaderGlobal();
})();
// ================= LECTURA COMPARADA, VERSÍCULOS E ÍTEMS =================
function vaEstiloLecturaExtras() {
  if (document.getElementById('va-lectura-extras-style')) return;
  const style=document.createElement('style');style.id='va-lectura-extras-style';
  style.textContent=`
    #seccion-biblia #texto.va-lectura-doble{width:calc(100% + 24px);max-width:none;margin:4px -12px 8px;padding:2px;border-radius:12px;}
    #texto.va-lectura-doble .va-biblia-par{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px;align-items:stretch;}
    #texto.va-lectura-doble .versiculo{position:relative;display:block!important;margin:0!important;padding:6px 3px!important;min-width:0;overflow-wrap:break-word;word-break:normal;}
    #texto.va-lectura-doble .versiculo .num{display:inline;width:auto;margin:0 4px 0 0;vertical-align:baseline;}
    #texto.va-lectura-doble .versiculo .txt{display:inline;overflow-wrap:break-word;word-break:normal;}
    #texto.va-lectura-doble .versiculo .icono-nota{position:absolute;top:6px;right:2px;width:auto;font-size:12px;}
    #texto.va-lectura-doble .versiculo:has(.icono-nota){padding-right:17px!important;}
    #barraTituloBiblia{gap:4px!important;}
    #barraTituloBiblia #titulo{flex:1 1 auto;min-width:0;gap:4px;padding:6px!important;}
    #titulo .titulo-libro-cap{white-space:nowrap;flex:1 1 auto;min-width:0;line-height:1.1;}
    #titulo .versiones-inline{flex:0 0 auto;gap:3px;margin-left:0;}
    #barraTituloBiblia .nav-capitulo{flex:0 0 auto;gap:3px;}
    @media(max-width:420px){#titulo .btn-version-inline{padding:3px 5px;font-size:10px;}}
    #texto.va-lectura-doble .versiculo[data-version=NTV]{border-left:1px solid #9daabb!important;}
    #texto.va-lectura-doble .va-columna-activa{box-shadow:inset 0 0 0 1px #779dcc;}
    #seccion-biblia #texto .versiculo .txt{user-select:text!important;-webkit-user-select:text!important;-webkit-touch-callout:default;}
    .va-biblia-versions{display:grid;grid-template-columns:1fr 1fr;gap:2px;font:700 13px Arial,sans-serif;padding:5px 2px;text-align:center;background:var(--ui-azul-claro,#d1eeff);color:#14283f;}
    .va-palabra-item{display:inline-block;position:relative;padding-right:10px;}
    .va-subrayado-palabra{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;}
    .va-mayusculas-palabra{text-transform:uppercase;}
    .va-palabra-item button{position:absolute!important;top:-5px!important;right:0!important;font-size:9px!important;line-height:1!important;padding:1px!important;background:transparent!important;color:inherit!important;border:0!important;border-radius:0!important;min-width:0!important;min-height:0!important;width:10px!important;height:12px!important;}
    #vaCrearItemPalabra{position:fixed;z-index:10050;display:flex;gap:3px;background:#e6f2ff;color:#172535;border:1px solid #3777bd;border-radius:10px;padding:4px;font:700 14px Arial,sans-serif;box-shadow:0 3px 12px #0003;touch-action:manipulation;white-space:nowrap;}
    #vaCrearItemPalabra button{min-width:32px;border:0;border-radius:6px;padding:6px;background:transparent;color:inherit;font:inherit;cursor:pointer;}
    #vaCrearItemPalabra button[aria-pressed=true]{background:#badbff;}
    #vaCrearItemPalabra [data-va-accion=subrayado]{text-decoration:underline;}
    .va-item-check{display:flex;align-items:center;gap:7px;margin:8px 0;font:inherit;}
    .va-item-check input{width:16px;height:16px;margin:0;}
    .va-item-salida{margin-top:10px;}
    .va-item-drawer{position:fixed;z-index:10060;right:12px;bottom:12px;width:min(420px,calc(100vw - 24px));background:#fff;color:#14283f;border:1px solid #849bb5;border-radius:16px;box-shadow:0 8px 36px #0005;padding:16px;font:15px Arial,sans-serif;}
    .va-item-drawer textarea{display:block;width:100%;min-height:90px;margin:12px 0;border:1px solid #8298b0;border-radius:8px;padding:10px;color:#10263e;background:#fff;resize:vertical;font:inherit;}
    .va-item-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px;}
    .va-item-drawer button,.va-item-card button{background:#e1efff;color:#152b45;border:1px solid #9bb4d0;border-radius:9px;padding:7px 10px;font:inherit;cursor:pointer;}
    .va-item-card{border:1px solid #a0b6cc;border-radius:12px;padding:12px;margin:8px 0;background:#fff;color:#14283f;}
    .va-item-card p{white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0;}.va-item-ref{font-size:12px;color:#3b526b;}
    .va-filtro-versiculo{display:inline-flex;gap:6px;align-items:center;margin:4px;}.va-filtro-versiculo select{min-width:65px;}

  `;document.head.appendChild(style);
}
function vaPintarLecturaDoble(libro,capitulo) {
  vaEstiloLecturaExtras();
  const listas=[bibliaDataRV,bibliaDataNTV].map(data=>new Map(data.filter(v=>v.Libro===libro&&Number(v.Capitulo)===capitulo).map(v=>[Number(v.Versiculo),v])));
  const nums=[...new Set([...listas[0].keys(),...listas[1].keys()])].sort((a,b)=>a-b);
  const header=document.createElement('div');header.className='va-biblia-versions';
  header.innerHTML='<span>RV1960</span><span>NTV</span>';texto.appendChild(header);
  for(const num of nums){
    const row=document.createElement('div');row.className='va-biblia-par';
    ['RV1960','NTV'].forEach((version,i)=>{
      const v=listas[i].get(num);
      if(v)pintarVersiculo(v,version,row);
      else{const empty=document.createElement('div');empty.className='versiculo';empty.textContent='—';row.appendChild(empty);}
    });texto.appendChild(row);
  }
  vaMarcarColumnaActiva();
}
function vaMarcarColumnaActiva() {
  for(const cell of texto?.querySelectorAll('.versiculo')||[])cell.classList.toggle('va-columna-activa',lecturaDobleBiblia&&cell.dataset.version===versionActual);
}
// Cada botón marca su versión; siempre queda al menos una seleccionada.
window.vaToggleVersionLectura = version => {
  if (version !== 'RV1960' && version !== 'NTV') return;
  if (!bibliaData.length) {
    cargarDatosBiblia().then(ok => { if (ok) window.vaToggleVersionLectura(version); });
    return;
  }
  // Si quedaron filtros sin aplicar, volver a la cita realmente visible.
  if (document.getElementById('wrapFiltrosBiblia')?.classList.contains('abierto')) {
    cerrarFiltrosBiblia(true);
  }
  if (!lecturaDobleBiblia && version === versionActual) return;
  const anchor = obtenerAnclaScrollBiblia(true);
  const lugar = `${libroSel.value}_${capSel.value}`;
  const versiculo = Number(document.getElementById('versiculoBiblia')?.value || 0);
  if (lecturaDobleBiblia) {
    lecturaDobleBiblia = false;
    versionActual = version === 'NTV' ? 'RV1960' : 'NTV';
  } else {
    lecturaDobleBiblia = true;
    versionActual = version;
  }
  bibliaData = versionActual === 'NTV' ? bibliaDataNTV : bibliaDataRV;
  try { localStorage.setItem('va_lectura_doble_v1', String(lecturaDobleBiblia)); } catch {}
  vaRefrescarFiltroVersiculo(versiculo);
  mostrarTexto({guardar:true});
  if (modoImagen) actualizarPreview();
  // Restaurar en el mismo cambio de vista: no dejar un scroll pendiente
  // que pueda desplazar una búsqueda nueva.
  if (lugar === `${libroSel.value}_${capSel.value}`) restaurarAnclaScrollBiblia(anchor);
};
function vaPosicionarVersion(version, id) {
  if (version !== 'RV1960' && version !== 'NTV') return;
  if (id) window.vaBibliaVersiculoElegido = id;
  if (version === versionActual) return;
  versionActual = version;
  bibliaData = version === 'NTV' ? bibliaDataNTV : bibliaDataRV;
  texto.dataset.versionActiva = version;
  vaMarcarColumnaActiva();actualizarTituloBiblia();guardarEstadoBiblia();
}
window.vaSeleccionarVersionLectura = vaPosicionarVersion;
function vaAjustarNombreLibro() {
  const label = titulo?.querySelector('.titulo-libro-cap');
  if (!label || !label.clientWidth) return;
  label.style.fontSize = '17px';
  if (label.scrollWidth > label.clientWidth) {
    label.style.fontSize = `${Math.max(6, 17 * label.clientWidth / label.scrollWidth)}px`;
  }
}
if (titulo && typeof ResizeObserver === 'function') {
  new ResizeObserver(vaAjustarNombreLibro).observe(titulo);
}
document.fonts?.ready.then(vaAjustarNombreLibro);

function vaAsegurarFiltroVersiculo() {
  if(!capSel||document.getElementById('versiculoBiblia'))return;
  const label=document.createElement('label');label.className='va-filtro-versiculo';
  label.innerHTML='<span>Versículo</span><select id="versiculoBiblia" aria-label="Versículo"><option value="0"></option></select>';
  capSel.insertAdjacentElement('afterend',label);
}
function vaRefrescarFiltroVersiculo(preferido=0){
  vaAsegurarFiltroVersiculo();const select=document.getElementById('versiculoBiblia');if(!select)return;
  const nums=[...new Set(bibliaData.filter(v=>v.Libro===libroSel?.value&&Number(v.Capitulo)===Number(capSel?.value)).map(v=>Number(v.Versiculo)))].sort((a,b)=>a-b);
  select.innerHTML='<option value="0"></option>';
  for(const n of nums){const o=document.createElement('option');o.value=String(n);o.textContent=String(n);select.appendChild(o);}
  select.value=nums.includes(Number(preferido))?String(preferido):'0';
  vaPrepararSelectoresBiblia();
}
function vaIrVersiculo(numero, version = versionActual, inmediato = false) {
  const lugar = `${libroSel.value}_${capSel.value}`;
  const id = `${lugar}_${numero}`;
  const ir = () => {
    if (lugar !== `${libroSel.value}_${capSel.value}`) return;
    const base = `.versiculo[data-id="${CSS.escape(id)}"]`;
    const selector = lecturaDobleBiblia ? `[data-version="${version}"]` : '';
    const el = texto.querySelector(base + selector) || texto.querySelector(base);
    if (el) {
      window.vaBibliaVersiculoElegido = id;
      el.scrollIntoView({block: 'center', behavior: inmediato ? 'instant' : 'smooth'});
    }
  };
  if (inmediato) ir();
  else requestAnimationFrame(ir);
}
// Selectores compactos: los select originales conservan el estado de navegación.
const vaSelectoresBiblia = new Map();

function vaCerrarSelectoresBiblia() {
  for (const selector of vaSelectoresBiblia.values()) selector.cerrar();
}

function vaPosicionarFiltrosBiblia() {
  const wrap = document.getElementById('wrapFiltrosBiblia');
  const panel = wrap?.querySelector('.filtros');
  if (!panel || !wrap.classList.contains('abierto')) return;
  const ancla = document.getElementById('barraTituloBiblia') || document.getElementById('titulo');
  const abajo = ancla?.getBoundingClientRect().bottom || 80;
  panel.style.top = `${Math.max(8, Math.min(abajo + 8, innerHeight - panel.offsetHeight - 8))}px`;
}

function normalizarLibroDeCita(nombre) {
  return normalizarTextoFiltro(nombre).replace(/\s+/g, ' ')
    .replace(/^([1-3])[.°ºª]?\s*(?:de\s+)?(?=[a-z])/, '$1 ')
    .replace(/^(?:salmo|sal\.?)$/, 'salmos')
    .replace(/^cantar de los cantares$/, 'cantares');
}

function buscarCitaBiblia(entrada, libros) {
  const partes = normalizarTextoFiltro(entrada).replace(/\s+/g, ' ')
    .match(/^(.+?)\s+(\d+)(?:(?:\s*:\s*|\s+)(\d+)(?:\s*[-‐‑–—]\s*\d+)?)?$/);
  if (!partes) return null;
  const [, nombre, cap, vers] = partes;
  const libro = Array.from(libros).find(o => !o.disabled &&
    normalizarLibroDeCita(o.textContent) === normalizarLibroDeCita(nombre))?.value;
  const capitulo = Number(cap);
  const versiculo = Number(vers || 0);
  const existe = !!libro && capitulo > 0 && (vers === undefined || versiculo > 0) &&
    bibliaData.some(v => v.Libro === libro && Number(v.Capitulo) === capitulo &&
      (!versiculo || Number(v.Versiculo) === versiculo));
  return {libro, capitulo, versiculo, existe};
}
// La mesa de proyección utiliza el mismo intérprete de citas que el lector.
window.vaInterpretarCitaBiblia = entrada => buscarCitaBiblia(entrada,
  [...new Set(bibliaDataRV.map(v=>v.Libro))].map(value=>({value,textContent:value,disabled:false})));

function vaPrepararSelectoresBiblia() {
  document.getElementById('buscarLibroBiblia')?.remove();
  for (const [id, nombre] of [['libro', 'Libro'], ['capitulo', 'Capítulo'], ['versiculoBiblia', 'Versículo']]) {
    const select = document.getElementById(id);
    if (!select) continue;
    if (vaSelectoresBiblia.has(id)) {
      vaSelectoresBiblia.get(id).actualizar();
      continue;
    }
    const wrap = document.createElement('div');
    wrap.className = 'va-selector-biblia';
    wrap.dataset.campo = id;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'va-selector-boton';
    boton.setAttribute('aria-haspopup', 'listbox');
    boton.setAttribute('aria-expanded', 'false');
    const panel = document.createElement('div');
    panel.id = `va-listado-${id}`;
    panel.className = 'va-selector-listado';
    panel.hidden = true;
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = id === 'libro' ? 'Buscar libro o cita…' : `Buscar ${nombre.toLowerCase()}…`;
    input.setAttribute('aria-label', input.placeholder);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');
    input.autocomplete = 'off';
    if (id !== 'libro') input.inputMode = 'numeric';
    const lista = document.createElement('div');
    lista.id = `${panel.id}-opciones`;
    lista.className = 'va-selector-opciones';
    lista.setAttribute('role', 'listbox');
    lista.setAttribute('aria-label', nombre);
    input.setAttribute('aria-controls', lista.id);
    boton.setAttribute('aria-controls', lista.id);
    panel.append(input, lista);
    select.before(wrap);
    wrap.append(boton, select);
    document.body.appendChild(panel);
    select.style.setProperty('display', 'none', 'important');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    let opciones = [], activo = -1;
    const cerrar = () => {
      panel.hidden = true;
      boton.setAttribute('aria-expanded', 'false');
      input.setAttribute('aria-expanded', 'false');
    };
    const posicionar = () => {
      const rect = boton.getBoundingClientRect();
      const ancho = Math.min(id === 'libro' ? 290 : 210, innerWidth - 16);
      panel.style.width = `${ancho}px`;
      panel.style.left = `${Math.max(8, (innerWidth - ancho) / 2)}px`;
      const alto = Math.min(284, innerHeight - 24);
      panel.style.maxHeight = `${alto}px`;
      panel.style.top = `${Math.max(8, Math.min(rect.bottom + 5, innerHeight - alto - 8))}px`;
    };
    const marcarActivo = index => {
      activo = index;
      Array.from(lista.children).forEach((el, i) => el.classList.toggle('va-opcion-activa', i === index));
      const el = lista.children[index];
      if (el) {
        input.setAttribute('aria-activedescendant', el.id);
        // Desplazar sólo el listado, no la página ni el lector bíblico.
        const opcionRect = el.getBoundingClientRect();
        const listaRect = lista.getBoundingClientRect();
        if (opcionRect.top < listaRect.top) lista.scrollTop += opcionRect.top - listaRect.top;
        else if (opcionRect.bottom > listaRect.bottom) lista.scrollTop += opcionRect.bottom - listaRect.bottom;
      } else input.removeAttribute('aria-activedescendant');
    };
    const elegir = opcion => {
      if (!opcion) return;
      if (opcion.libro) {
        aplicarFiltrosBiblia(opcion);
        return;
      }
      select.value = opcion.value;
      select.dispatchEvent(new Event('change', {bubbles: true}));
      actualizar();
      cerrar();
      boton.focus();
    };
    const filtrar = () => {
      const q = normalizarTextoFiltro(input.value);
      const cita = id === 'libro' ? buscarCitaBiblia(input.value, select.options) : null;
      if (cita) {
        opciones = cita.existe ? [cita] : [];
      } else {
        const alias = id === 'libro' ? normalizarLibroDeCita(q) : '';
        const coincide = o => normalizarTextoFiltro(o.textContent) === q ||
          (!!alias && normalizarLibroDeCita(o.textContent) === alias);
        opciones = Array.from(select.options).filter(o => !o.disabled &&
          (!q || normalizarTextoFiltro(o.textContent).includes(q) || coincide(o)));
        if (q) opciones.sort((a, b) => Number(coincide(b)) - Number(coincide(a)));
      }
      lista.replaceChildren();
      for (const [index, opcion] of opciones.entries()) {
        const item = document.createElement('button');
        item.type = 'button';
        item.tabIndex = -1;
        item.id = `${lista.id}-${index}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(opcion.value === select.value));
        item.textContent = cita
          ? `Ir a ${cita.libro} ${cita.capitulo}${cita.versiculo ? ':' + cita.versiculo : ''}`
          : opcion.textContent.trim() || 'Sin versículo';
        item.onclick = () => elegir(opcion);
        lista.appendChild(item);
      }
      if (!opciones.length) {
        const vacio = document.createElement('p');
        vacio.textContent = cita ? 'No encontré esa cita.' : 'Sin resultados';
        vacio.setAttribute('role', 'status');
        lista.appendChild(vacio);
      }
      marcarActivo(opciones.length ? Math.max(0, opciones.findIndex(o => !q && o.value === select.value)) : -1);
    };
    const actualizar = () => {
      const valor = select.selectedOptions[0]?.textContent.trim() || '—';
      boton.textContent = `${nombre}: ${valor} ▾`;
      boton.setAttribute('aria-label', `${nombre}: ${valor}`);
      if (!panel.hidden) filtrar();
    };
    boton.onclick = () => {
      const abrir = panel.hidden;
      vaCerrarSelectoresBiblia();
      if (!abrir) return;
      input.value = '';
      panel.hidden = false;
      boton.setAttribute('aria-expanded', 'true');
      input.setAttribute('aria-expanded', 'true');
      posicionar();
      filtrar();
      input.focus({preventScroll: true});
    };
    input.oninput = filtrar;
    if (id === 'libro') {
      input.addEventListener('paste', e => {
        const pegado = e.clipboardData?.getData('text/plain');
        if (!pegado) return;
        const cita = buscarCitaBiblia(pegado, select.options);
        if (!cita?.existe || !cita.versiculo) return;
        e.preventDefault();
        aplicarFiltrosBiblia(cita);
      });
    }
    input.onkeydown = e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (opciones.length) marcarActivo((activo + (e.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        elegir(opciones[activo]);
      } else if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); cerrar(); boton.focus();
      } else if (e.key === 'Tab') cerrar();
    };
    select.addEventListener('change', actualizar);
    new MutationObserver(actualizar).observe(select, {childList: true, subtree: true, characterData: true});
    vaSelectoresBiblia.set(id, {actualizar, cerrar, boton, panel, posicionar});
    actualizar();
  }
}

document.addEventListener('pointerdown', e => {
  for (const s of vaSelectoresBiblia.values()) if (!s.panel.contains(e.target) && !s.boton.contains(e.target)) s.cerrar();
});
window.addEventListener('resize', () => {
  vaPosicionarFiltrosBiblia();
  for (const s of vaSelectoresBiblia.values()) if (!s.panel.hidden) s.posicionar();
});
window.addEventListener('scroll', () => { vaCerrarSelectoresBiblia(); vaPosicionarFiltrosBiblia(); }, {passive: true});

function vaCompactarTabsPanel() {
  for (const boton of document.querySelectorAll('#seccion-panel .panel-tabs button')) {
    boton.classList.add('solo-icono-movil');
    const nombre = boton.textContent.trim() || boton.title || boton.getAttribute('aria-label');
    if (nombre) {
      boton.title = nombre;
      boton.setAttribute('aria-label', nombre);
    }
  }
}


function vaItemsPalabra(){return vaPalabrasGuardadas().filter(m=>m.tipo==='itemPalabra');}
function vaPalabrasGuardadas(){
  if(!uid)return [];
  return Object.entries(marcadores||{}).filter(([,m])=>['itemPalabra','formatoPalabra'].includes(m?.tipo)).map(([id,m])=>({...m,id}));
}
function vaMismaPalabra(a,b){
  return a.libro===b.libro && Number(a.capitulo)===Number(b.capitulo) && Number(a.versiculo)===Number(b.versiculo) && a.version===b.version && Number(a.inicio)===Number(b.inicio) && Number(a.fin)===Number(b.fin);
}
function vaPalabraGuardada(data){return vaPalabrasGuardadas().find(m=>m.tipo==='itemPalabra'&&vaMismaPalabra(m,data)) || vaPalabrasGuardadas().find(m=>vaMismaPalabra(m,data));}
function vaTieneSubrayadoPalabra(item){return item?.tipo==='itemPalabra'?item.subrayado!==false:!!item?.subrayado;}
function vaSubrayadosPalabra(){return vaPalabrasGuardadas().filter(m=>m.tipo==='formatoPalabra'&&vaTieneSubrayadoPalabra(m));}
function vaPintarItemsPalabra(container, v, version) {
  const raw = String(v[version] || '');
  const records = vaPalabrasGuardadas().filter(m => m.libro === v.Libro &&
    Number(m.capitulo) === Number(v.Capitulo) && Number(m.versiculo) === Number(v.Versiculo) &&
    m.version === version && Number.isInteger(m.inicio) && Number.isInteger(m.fin) &&
    m.inicio >= 0 && m.fin <= raw.length && m.fin > m.inicio && raw.slice(m.inicio, m.fin) === m.palabra);
  const limites = [...new Set([0, raw.length, ...records.flatMap(m => [m.inicio, m.fin])])].sort((a, b) => a - b);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < limites.length - 1; i++) {
    const inicio = limites[i], fin = limites[i + 1];
    const activos = records.filter(m => m.inicio <= inicio && m.fin >= fin);
    if (!activos.length) { fragment.appendChild(document.createTextNode(raw.slice(inicio, fin))); continue; }
    const span = document.createElement('span'); span.className = 'va-palabra-estilo';
    if (activos.some(vaTieneSubrayadoPalabra)) span.classList.add('va-subrayado-palabra');
    if (activos.some(m => m.mayusculas)) span.classList.add('va-mayusculas-palabra');
    span.appendChild(document.createTextNode(raw.slice(inicio, fin)));
    const items = activos.filter(m => m.tipo === 'itemPalabra' && m.fin === fin);
    if (items.length) {
      span.classList.add('va-palabra-item');
      span.style.paddingRight = `${items.length * 12}px`;
      items.forEach((item, index) => {
        const b = document.createElement('button'); b.type = 'button';
        b.title = `Abrir ítem: ${item.palabra}`; b.setAttribute('aria-label', b.title);
        b.innerHTML = '<i class="fa-brands fa-slack" aria-hidden="true"></i>';
        b.style.setProperty('right', `${index * 12}px`, 'important');
        b.onclick = e => { e.stopPropagation(); e.preventDefault(); vaAbrirItem(item); };
        span.appendChild(b);
      });
    }
    fragment.appendChild(span);
  }
  container.replaceChildren(fragment);
}

async function vaCambiarEstiloPalabra(data,campo){
  if(!uid){window.abrirLoginParaGuardarMiPanel?.();return false;}
  const owner=uid,existing=vaPalabraGuardada(data),{rect,id,...base}=existing||data;
  const record={...base,tipo:existing?.tipo||'formatoPalabra',origen:'biblia',fecha:Date.now(),subrayado:vaTieneSubrayadoPalabra(existing),mayusculas:!!existing?.mayusculas};
  record[campo]=!record[campo];
  const dest=id?ref(db,`marcadores/${owner}/${id}`):push(ref(db,`marcadores/${owner}`));
  try{
    if(record.tipo==='formatoPalabra'&&!record.subrayado&&!record.mayusculas)await remove(dest);
    else await set(dest,record);
    window.getSelection()?.removeAllRanges();document.getElementById('vaCrearItemPalabra')?.remove();
    return true;
  }catch{mostrarToast('No pude guardar el formato de la palabra.');return false;}
}
function vaPedirCierreItem(continuar){
  const drawer=document.getElementById('vaItemDrawer');
  if(!drawer)return false;
  return drawer.__vaPedirCierre?.(continuar)===true;
}
function vaCrearCajon(titulo){
  vaEstiloLecturaExtras();document.getElementById('vaItemDrawer')?.remove();
  const d=document.createElement('div');d.id='vaItemDrawer';d.className='va-item-drawer';d.setAttribute('role','dialog');d.setAttribute('aria-label',titulo);
  vaAplicarTemaItems(d);
  const strong=document.createElement('strong');strong.textContent=titulo;d.appendChild(strong);
  const actions=document.createElement('div');actions.className='va-item-actions';d.appendChild(actions);document.body.appendChild(d);
  d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();d.__vaPedirCierre?.();}});return d;
}
function vaBotonCajon(drawer,label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;drawer.querySelector('.va-item-actions').appendChild(b);return b;}
function vaContextoVersiculoItem(item) {
  vaEstiloFuenteUsuario();
  const lista = item.version === 'NTV' ? bibliaDataNTV : bibliaDataRV;
  const v = (lista || []).find(v => v.Libro === item.libro && Number(v.Capitulo) === Number(item.capitulo) && Number(v.Versiculo) === Number(item.versiculo));
  const texto = String((v ? v[item.version === 'NTV' ? 'NTV' : 'RV1960'] : '') || item.textoVersiculo || '');
  const p = document.createElement('p'); p.className = 'va-item-contexto va-texto-usuario';
  if (!texto) { p.textContent = 'El versículo se mostrará cuando termine de cargar la Biblia.'; return p; }
  let inicio = Number(item.inicio), fin = Number(item.fin);
  if (!Number.isInteger(inicio) || !Number.isInteger(fin) || texto.slice(inicio,fin) !== item.palabra) {
    inicio = texto.indexOf(item.palabra); fin = inicio + String(item.palabra || '').length;
  }
  if (inicio < 0 || fin <= inicio) p.textContent = texto;
  else {
    const palabra = document.createElement('span'); palabra.className = 'va-item-palabra-contexto'; palabra.textContent = texto.slice(inicio,fin);
    p.append(document.createTextNode(texto.slice(0,inicio)), palabra, document.createTextNode(texto.slice(fin)));
  }
  return p;
}
function vaAbrirItem(item){
  if(!uid){window.abrirLoginParaGuardarMiPanel?.();return;}
  if(vaPedirCierreItem(()=>vaAbrirItem(item)))return;
  const owner=uid,drawer=vaCrearCajon(`Ítem: ${item.palabra}`);
  const reference=document.createElement('div');reference.className='va-item-ref';reference.textContent=`${item.libro} ${item.capitulo}:${item.versiculo} · ${item.version}`;drawer.insertBefore(reference,drawer.lastChild);
  drawer.insertBefore(vaContextoVersiculoItem(item),drawer.lastChild);
  vaBotonCajon(drawer,'Ir al versículo',()=>vaIrPalabraGuardada(item));
  const input=document.createElement('textarea');input.maxLength=500;input.value=item.nota||'';input.placeholder='Escribí una nota breve…';input.setAttribute('aria-label','Nota del ítem');drawer.insertBefore(input,drawer.lastChild);
  const label=document.createElement('label');label.className='va-item-check';
  const check=document.createElement('input');check.type='checkbox';check.checked=item.tipo==='itemPalabra'?vaTieneSubrayadoPalabra(item):true;check.setAttribute('aria-label','Subrayar también');label.appendChild(check);label.appendChild(document.createTextNode('Subrayar también'));drawer.insertBefore(label,drawer.lastChild);
  const inicial=input.value.trim(),subrayadoInicial=check.checked;
  const status=document.createElement('div');status.setAttribute('role','status');drawer.insertBefore(status,drawer.lastChild);
  let continuar=null,guardando=false,pregunta=null;
  const cerrar=()=>{drawer.remove();document.getElementById('vaCrearItemPalabra')?.remove();window.getSelection()?.removeAllRanges();};
  const guardar=async()=>{
    if(guardando)return false;
    const note=input.value.trim();if(!note){status.textContent='Escribí algo para guardar el ítem.';input.focus();return false;}
    if(uid!==owner){status.textContent='La sesión cambió. Volvé a abrir el ítem.';return false;}
    guardando=true;for(const b of drawer.querySelectorAll('button'))b.disabled=true;status.textContent='Guardando…';
    try{
      const {id,rect,...data}=item;const record={...data,tipo:'itemPalabra',origen:'biblia',nota:note,subrayado:check.checked,fecha:Date.now()};
      const dest=id?ref(db,`marcadores/${owner}/${id}`):push(ref(db,`marcadores/${owner}`));
      await set(dest,record);cerrar();mostrarToast('Ítem guardado');continuar?.();return true;
    }catch{status.textContent='No pude guardar el ítem. Intentá nuevamente.';return false;}
    finally{guardando=false;for(const b of drawer.querySelectorAll('button'))b.disabled=false;}
  };
  vaBotonCajon(drawer,'Guardar',guardar);
  if(item.id&&item.tipo==='itemPalabra')vaBotonCajon(drawer,'Borrar',async()=>{
    try{await remove(ref(db,`marcadores/${owner}/${item.id}`));cerrar();mostrarToast('Ítem borrado');}
    catch{status.textContent='No pude borrar el ítem.';}
  });
  drawer.__vaPedirCierre=(next)=>{
    continuar=typeof next==='function'?next:null;
    if(guardando)return true;
    const note=input.value.trim();
    if(!note||(item.tipo==='itemPalabra'&&note===inicial&&check.checked===subrayadoInicial)){cerrar();return false;}
    if(!pregunta){
      pregunta=document.createElement('div');pregunta.className='va-item-salida';pregunta.setAttribute('role','group');pregunta.setAttribute('aria-label','Guardar cambios antes de salir');
      const text=document.createElement('div');text.textContent='¿Querés guardar el ítem antes de salir?';pregunta.appendChild(text);
      const actions=document.createElement('div');actions.className='va-item-actions';pregunta.appendChild(actions);
      for(const [name,action] of [['Salir sin guardar',()=>{cerrar();continuar?.();}],['Guardar',guardar]]){const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=action;actions.appendChild(b);}
      drawer.appendChild(pregunta);
    }
    pregunta.querySelector('button')?.focus();return true;
  };
  vaBotonCajon(drawer,'Cerrar',()=>drawer.__vaPedirCierre());input.focus();
}
let vaSeleccionItemActual=null;
function vaCapturarPalabra(){
  const sel=window.getSelection();if(!sel?.rangeCount||sel.isCollapsed)return null;
  const range=sel.getRangeAt(0);const start=range.startContainer.nodeType===3?range.startContainer.parentElement:range.startContainer;
  const txt=start.closest?.('#texto .txt');
  if(!txt||!txt.contains(range.endContainer))return null;
  const cell=txt.closest('.versiculo');if(!cell||!cell.dataset.id)return null;
  const selected=range.toString();const word=selected.trim();if(!word)return null;
  const prefix=range.cloneRange();prefix.selectNodeContents(txt);prefix.setEnd(range.startContainer,range.startOffset);
  const inicio=prefix.toString().length+selected.indexOf(word),fin=inicio+word.length;
  const where=parsearIdResaltadoBiblia(cell.dataset.id);if(!where)return null;
  return {palabra:word,inicio,fin,libro:where.libro,capitulo:where.capitulo,versiculo:where.versiculo,version:cell.dataset.version||versionActual,rect:range.getBoundingClientRect()};
}
function vaMostrarCrearItem(){
  const selection=vaCapturarPalabra();let toolbar=document.getElementById('vaCrearItemPalabra');
  if(document.getElementById('vaItemDrawer')||!selection||!document.body.classList.contains('en-biblia')){toolbar?.remove();return;}
  vaSeleccionItemActual=selection;vaEstiloLecturaExtras();
  if(!toolbar){
    toolbar=document.createElement('div');toolbar.id='vaCrearItemPalabra';toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','Formato e ítem del texto seleccionado');
    toolbar.onpointerdown=e=>{e.preventDefault();e.stopPropagation();};
    for(const [text,action,name]of [['Aa','mayusculas','Mayúsculas'],['U','subrayado','Subrayar'],['*','item','Agregar ítem']]){
      const b=document.createElement('button');b.type='button';b.textContent=text;b.title=name;b.setAttribute('aria-label',name);b.dataset.vaAccion=action;
      b.onclick=async e=>{
        e.preventDefault();e.stopPropagation();if(!vaSeleccionItemActual)return;
        const {rect,...data}=vaSeleccionItemActual;
        if(action==='item'){vaAbrirItem(vaPalabraGuardada(data)||data);toolbar.remove();}
        else{b.disabled=true;try{await vaCambiarEstiloPalabra(data,action);}finally{b.disabled=false;}}
      };
      toolbar.appendChild(b);
    }
    document.body.appendChild(toolbar);
  }
  const saved=vaPalabraGuardada(selection);
  toolbar.querySelector('[data-va-accion=mayusculas]').setAttribute('aria-pressed',String(!!saved?.mayusculas));
  toolbar.querySelector('[data-va-accion=subrayado]').setAttribute('aria-pressed',String(vaTieneSubrayadoPalabra(saved)));
  const width=toolbar.offsetWidth||112,height=toolbar.offsetHeight||38;
  toolbar.style.left=`${Math.max(8,Math.min(innerWidth-width-8,selection.rect.left))}px`;
  const below=selection.rect.bottom+8;
  toolbar.style.top=`${Math.max(8,below+height<innerHeight?below:selection.rect.top-height-8)}px`;
}
let vaItemSelectionTimer;
document.addEventListener('selectionchange',()=>{clearTimeout(vaItemSelectionTimer);vaItemSelectionTimer=setTimeout(vaMostrarCrearItem,100);});
document.addEventListener('pointerup', () => setTimeout(vaMostrarCrearItem, 0));
document.addEventListener('keyup', vaMostrarCrearItem);
window.addEventListener('scroll',()=>{
  if (document.getElementById('vaCrearItemPalabra')) vaMostrarCrearItem();
},{passive:true});
async function vaIrPalabraGuardada(item){
  if(vaPedirCierreItem(()=>vaIrPalabraGuardada(item)))return;
  if (!bibliaData.length && !await cargarDatosBiblia()) return;
  document.getElementById('vaCrearItemPalabra')?.remove();
  window.getSelection()?.removeAllRanges();
  window.cerrarMarcadores();
  window.mostrarSeccionPrincipal?.('biblia');
  forzarSeccionActiva('biblia');
  versionActual=item.version;bibliaData=item.version==='NTV'?bibliaDataNTV:bibliaDataRV;
  libroSel.value=item.libro;reconstruirCapitulosParaLibro(item.libro,item.capitulo);mostrarTexto({guardar:true});vaIrVersiculo(item.versiculo,item.version);
}
function vaRenderSubrayadosPalabra(container,items){
  vaEstiloFuenteUsuario();
  if(!container||!items.length)return;
  vaEstiloLecturaExtras();
  for(const item of items){
    const card=document.createElement('article');card.className='va-item-card va-subrayado-card';
    const word=document.createElement('strong');word.className='va-texto-usuario';word.textContent=item.palabra;if(item.mayusculas)word.classList.add('va-mayusculas-palabra');card.appendChild(word);
    const refText=document.createElement('div');refText.className='va-item-ref';refText.textContent=`${item.libro} ${item.capitulo}:${item.versiculo} · ${item.version}`;card.appendChild(refText);
    const actions=document.createElement('div');actions.className='va-item-actions';card.appendChild(actions);
    for(const [label,action]of [['Ir al versículo',()=>vaIrPalabraGuardada(item)],['Quitar subrayado',()=>vaCambiarEstiloPalabra(item,'subrayado')]]){
      const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;actions.appendChild(b);
    }
    container.appendChild(card);
  }
}
function vaRenderListaItems(container,busqueda=''){
  if(!container)return;container.replaceChildren();
  const modal = container.closest('#modalMarcadores');
  if (modal) vaAplicarTemaItems(modal.querySelector('.modal-contenido') || modal.firstElementChild);
  const q=marcadoresNormalizarBusqueda(busqueda);
  const items=vaItemsPalabra().filter(m=>!q||marcadoresNormalizarBusqueda(`${m.libro} ${m.capitulo}:${m.versiculo} ${m.palabra} ${m.nota}`).includes(q)).sort((a,b)=>Number(b.fecha)-Number(a.fecha));
  if(!items.length){container.textContent='No hay ítems guardados'+(q?' para esta búsqueda.':'.');return;}
  for(const item of items){
    const card=document.createElement('article');card.className='va-item-card';
    const word=document.createElement('strong');word.className='va-texto-usuario';word.textContent=item.palabra;card.appendChild(word);
    const reference=document.createElement('div');reference.className='va-item-ref';reference.textContent=`${item.libro} ${item.capitulo}:${item.versiculo} · ${item.version}`;card.appendChild(reference);
    card.appendChild(vaContextoVersiculoItem(item));
    const note=document.createElement('p');note.className='va-texto-usuario';note.textContent=item.nota||'';card.appendChild(note);
    const actions=document.createElement('div');actions.className='va-item-actions';card.appendChild(actions);
    for(const [label,handler] of [['Ir al versículo',()=>vaIrPalabraGuardada(item)],['Editar',()=>vaAbrirItem(item)],['Borrar',async()=>{
      try{await remove(ref(db,`marcadores/${uid}/${item.id}`));}catch{mostrarToast('No pude borrar el ítem.');}
    }]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;actions.appendChild(b);}
    container.appendChild(card);
  }
}
function vaAsegurarPanelItems(){
  const panel=document.getElementById('seccion-panel');if(!panel)return;
  asegurarPanelResaltadosUI();
  const tabs=panel.querySelector('.panel-tabs');
  if(tabs&&!document.getElementById('vaPanelItemsTab')){
    const b=document.createElement('button');b.type='button';b.id='vaPanelItemsTab';b.dataset.panelTab='items';b.setAttribute('onclick',"mostrarSeccion('items')");b.innerHTML='<i class="fa-brands fa-slack"></i> <span>Ítems</span>';tabs.appendChild(b);
  }
  if (tabs) {
    const resaltados = tabs.querySelector('[data-panel-tab="resaltados"]');
    const items = document.getElementById('vaPanelItemsTab');
    if (resaltados && items && resaltados.nextElementSibling !== items) resaltados.after(items);
    const guardados = [...tabs.children].find(b => (b.getAttribute('onclick') || '').includes("mostrarSeccion('compartidos')"));
    if (guardados && guardados !== tabs.lastElementChild) tabs.appendChild(guardados);
  }
  if(!document.getElementById('panel-items')){
    const div=document.createElement('div');div.id='panel-items';div.className='panel-seccion';div.style.display='none';
    const label=document.createElement('label');label.textContent='Buscar ítems ';
    const input=document.createElement('input');input.type='search';input.placeholder='Palabra, libro o nota…';input.oninput=()=>vaRenderListaItems(list,input.value);label.appendChild(input);div.appendChild(label);
    const list=document.createElement('div');list.id='vaPanelItemsLista';div.appendChild(list);panel.appendChild(div);
  }
  vaCompactarTabsPanel();
}

function vaAplicarTemaItems(contenedor) {
  if (!contenedor) return;
  const seccion = getSeccionActualFondoKey();
  const capa = getElementoCapaFondo(seccion);
  if (!capa) return;
  const fondo = getComputedStyle(capa);
  contenedor.classList.add('va-items-tema');
  contenedor.style.setProperty('--va-items-imagen', fondo.backgroundImage);
  contenedor.style.setProperty('--va-items-color', fondo.backgroundColor);
  contenedor.style.setProperty('--va-items-opacidad', fondo.opacity);
  const fuente = getComputedStyle(getElementoSeccionFondo(seccion));
  contenedor.style.setProperty('--va-items-texto', fuente.getPropertyValue('--va-color-texto-biblia') || fuente.color);
}
function vaRenderItemsEnPanel(){vaAsegurarPanelItems();const panel=document.getElementById('panel-items');if(panel && panel.offsetParent!==null)vaRenderListaItems(document.getElementById('vaPanelItemsLista'),panel?.querySelector('input')?.value||'');}

// Sincronizar el historial por usuario y sección; la copia local sigue funcionando sin red.
configurarUsoFondos(async (seccion, url, usedAt) => {
  if (!uid) return;
  const codificada = btoa(unescape(encodeURIComponent(url))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/,'');
  const registro = ref(db, `usuariosConfig/${uid}/fondosUso/${seccion}/generado-${codificada}`);
  await runTransaction(registro, actual => Number(actual?.usedAt) >= usedAt ? undefined : {url, usedAt});
});
let vaUsoFondosUnsubscribe = null;
onAuthStateChanged(auth, user => {
  vaUsoFondosUnsubscribe?.();
  vaUsoFondosUnsubscribe = null;
  if (!user) return;
  vaUsoFondosUnsubscribe = onValue(ref(db, `usuariosConfig/${user.uid}/fondosUso`), snap => {
    if (uid !== user.uid) return;
    const remoto = snap.val() || {};
    const uso = {biblia: {}, devocionales: {}};
    for (const seccion of Object.keys(uso)) {
      for (const [clave, item] of Object.entries(remoto[seccion] || {})) {
        if (clave.startsWith('generado-') && item?.url) uso[seccion][item.url] = item.usedAt;
      }
    }
    if (combinarUsoFondos(uso)) {
      if (bibliaModalImagenVisible()) cargarFondos();
      window.dispatchEvent(new Event('va-fondos-uso-sincronizado'));
    }
  }, () => {});
});
vaEstiloLecturaExtras();vaAsegurarFiltroVersiculo();vaPrepararSelectoresBiblia();vaAsegurarPanelItems();

// Los controles existentes se usan también para la palabra seleccionada.
function vaSyncSeleccionImagen(selection) {
  const size = document.getElementById('personalizarTamaño');
  const opts = document.getElementById("previewImagen")?.__vaEditor?.opts;
  if (size && opts) size.value = String(selection ? Math.round(selection.size * 10) / 10 : opts.baseFontSize);
  const color = document.getElementById("personalizarColor");
  if (color && opts) {
    color.value = selection ? selection.color : opts.baseColor;
    bibliaSetHostColorVisual("personalizarColorHost", color.value);
  }
  const outline = document.getElementById("personalizarOutlineColor");
  if (outline && opts) {
    outline.value = selection ? selection.outlineColor : opts.baseOutline;
    bibliaSetHostColorVisual("personalizarOutlineHost", outline.value);
  }
  for (const [key,id] of [['upper','btnUpper'],['bold','btnBold'],['italic','btnItalic'],['underline','btnUnderline']]) {
    document.getElementById(id)?.classList.toggle('activo', selection ? selection[key] : textStyle[key]);
  }
}

// Imágenes de versículos: una publicación puede conservar varios diseños.
window.vaEditarDisenoCard = async function(clave,nuevo=false){
  const item=window.__VA_PANEL_IMG_ITEMS?.[clave];if(!item)return;
  const id=String(item.panelItemId||item.sourcePanelItemId||item.id||'');
  const diseno=disenoActivoDeCard(item,document.getElementById(clave));
  await window.editarImagenPanel(id,{disenoId:diseno?.id,nuevoDiseno:!!nuevo});
};

window.abrirOpcionesImagenBiblia = function(){
  if(modoImagen){window.toggleModoImagen();return;}
  if(!uid){window.abrirLoginParaGuardarMiPanel();return;}
  document.getElementById('vaMenuImagenBiblia')?.remove();
  const previo=document.activeElement,modal=document.createElement('div');
  modal.id='vaMenuImagenBiblia';modal.className='va-creadas-modal';
  modal.innerHTML=`<section class="va-imagen-menu" role="dialog" aria-modal="true" aria-labelledby="vaImagenMenuTitulo"><header><strong id="vaImagenMenuTitulo">Imágenes de versículos</strong><button type="button" data-cerrar aria-label="Cerrar">×</button></header>${usuarioPuedeCrearImagen()?'<button type="button" data-crear><i class="fa-solid fa-panorama"></i> Crear imagen</button>':''}<button type="button" data-ver><i class="fa-solid fa-images"></i> Ver imágenes creadas</button></section>`;
  const cerrar=()=>{modal.remove();previo?.focus?.({preventScroll:true});};
  modal.querySelector('[data-cerrar]').onclick=cerrar;
  modal.querySelector('[data-crear]')?.addEventListener('click',()=>{cerrar();window.toggleModoImagen();});
  modal.querySelector('[data-ver]').onclick=()=>{cerrar();window.verImagenesCreadasBiblia();};
  modal.addEventListener('click',e=>{if(e.target===modal)cerrar();});
  modal.addEventListener('keydown',e=>vaTeclasGaleria(e,modal,cerrar));
  document.body.appendChild(modal);modal.querySelector('[data-ver]').focus();
};

function vaTeclasGaleria(e,modal,cerrar){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cerrar();return;}
  if(e.key!=='Tab')return;
  const botones=[...modal.querySelectorAll('button,a[href],input,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length);
  const primero=botones[0],ultimo=botones.at(-1);
  if(e.shiftKey&&document.activeElement===primero){e.preventDefault();ultimo?.focus();}
  else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primero?.focus();}
}

window.verImagenesCreadasBiblia = function(){
  if(!uid){window.abrirLoginParaGuardarMiPanel();return;}
  window.vaCerrarGaleriaCreada?.();
  const previo=document.activeElement,modal=document.createElement('div');
  modal.id='vaGaleriaCreada';modal.className='va-creadas-modal';
  modal.innerHTML='<section class="va-creadas-dialogo" role="dialog" aria-modal="true" aria-labelledby="vaCreadaTitulo"><header><div><h2 id="vaCreadaTitulo">Imágenes creadas</h2><span class="va-creadas-cantidad" aria-live="polite"></span></div><button type="button" data-cerrar aria-label="Cerrar">×</button></header><div class="va-creadas-filtros"><input type="search" placeholder="Libro o referencia…" aria-label="Buscar imágenes por libro o referencia"><button type="button" data-capitulo aria-pressed="false">Este capítulo</button></div><div class="va-creadas-lista" tabindex="0" aria-label="Imágenes creadas, desplazamiento horizontal"></div></section>';
  let soloCapitulo=false;
  const lista=modal.querySelector('.va-creadas-lista'),input=modal.querySelector('input');
  const pintar=()=>{
    const buscar=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const query=buscar(input.value);
    const publicaciones=Object.entries(panelImagenesGuardadas||{}).map(([id,item])=>({...item,id})).filter(item=>{
      if(panelImagenVieneDeCompartidos(item)||(!uid)||(item.uid&&item.uid!==uid))return false;
      const refs=referenciasDePublicacion(item);if(!refs.length)return false;
      if(soloCapitulo&&!refs.some(r=>r.libro===libroSel.value&&r.capitulo===Number(capSel.value)))return false;
      return !query||buscar(refs.map(r=>`${r.libro} ${r.capitulo}:${r.versiculo}`).join(' ')).includes(query);
    });
    const fichas=publicaciones.map(item=>{
      const disenos=disenosDeImagen(item).map((d,i)=>({...d,indiceOriginal:i})).sort((a,b)=>(Number(b.fecha)||0)-(Number(a.fecha)||0)||b.indiceOriginal-a.indiceOriginal);
      const vista={...item,disenosOrden:disenos.map(d=>d.id),disenosImagen:Object.fromEntries(disenos.map(d=>[d.id,d]))};
      const fecha=Math.max(Number(item.fecha)||0,...disenos.map(d=>Number(d.fecha)||0));
      return {item,vista,disenos,fecha};
    }).filter(f=>f.disenos.length).sort((a,b)=>b.fecha-a.fecha);
    const cantidad=fichas.reduce((n,f)=>n+f.disenos.length,0);
    modal.querySelector('.va-creadas-cantidad').textContent=`${cantidad} ${cantidad===1?'imagen':'imágenes'} · ${fichas.length} ${fichas.length===1?'publicación':'publicaciones'}`;
    lista.innerHTML=fichas.length?fichas.map(({item,vista})=>`<article class="va-creada-ficha" data-publicacion="${panelImgAttr(item.id)}"><div class="va-creada-carrusel">${carruselImagenHTML(vista,'creadas_'+item.id)}</div><div class="va-creada-detalle"><strong>${panelImgHtml(item.titulo||item.ref||'Imagen de versículos')}</strong></div>${referenciasHTML(item,{agruparPorCapitulo:true,lineaUnica:true})}<div class="va-creada-acciones"><button type="button" data-descargar="${panelImgAttr(item.id)}" aria-label="Descargar imagen" title="Descargar imagen"><i class="fa-solid fa-download"></i></button><button type="button" data-compartir="${panelImgAttr(item.id)}" aria-label="Compartir imagen" title="Compartir imagen"><i class="fa-solid fa-share-nodes"></i></button>${usuarioPuedeCrearImagen()?`<button type="button" data-copiar="${panelImgAttr(item.id)}" aria-label="Copiar con un nuevo diseño" title="Copiar con un nuevo diseño"><i class="fa-solid fa-copy"></i></button>`:''}</div></article>`).join(''):'<p class="va-creadas-vacio">No hay imágenes para esta búsqueda.</p>';
    for(const card of lista.querySelectorAll('[data-publicacion]')){
      const ficha=fichas.find(f=>f.item.id===card.dataset.publicacion);
      const activo=()=>disenoActivoDeCard(ficha.vista,card);
      const abrir=()=>{const d=activo();if(d)vaAbrirImagenDeGaleria(d.url,ficha.item.titulo||ficha.item.ref||'Imagen',ficha.item,d);};
      card.onclick=e=>{if(!e.target.closest('button,a,.va-referencias,.va-creada-acciones'))abrir();};
      const rail=card.querySelector('.va-disenos-rail');
      rail?.setAttribute('aria-label','Deslizar diseños; presioná Enter para abrir la imagen');
      rail?.addEventListener('keydown',e=>{if(e.target===rail&&['Enter',' '].includes(e.key)){e.preventDefault();abrir();}});
      card.querySelector('[data-copiar]')?.addEventListener('click',async()=>{const d=activo();if(!d)return;cerrar();await window.editarImagenPanel(ficha.item.id,{disenoId:d.id,nuevoDiseno:true});});
      for(const b of card.querySelectorAll('[data-compartir],[data-descargar]'))b.onclick=async()=>{
        const accion=b.hasAttribute('data-descargar')?'descargar':'compartir',d=activo();if(!d||b.disabled)return;
        b.disabled=true;
        try{await panelImagenAccionItem(ficha.item,accion,d);}
        finally{b.disabled=false;}
      };
    }
  };
  const cerrar=()=>{modal.remove();window.vaActualizarGaleriaCreada=null;window.vaCerrarGaleriaCreada=null;previo?.focus?.({preventScroll:true});};
  window.vaActualizarGaleriaCreada=pintar;window.vaCerrarGaleriaCreada=cerrar;
  modal.querySelector('[data-cerrar]').onclick=cerrar;
  const capitulo=modal.querySelector('[data-capitulo]');capitulo.onclick=()=>{soloCapitulo=!soloCapitulo;capitulo.setAttribute('aria-pressed',String(soloCapitulo));pintar();};
  input.oninput=pintar;modal.addEventListener('va-referencia-navegar',cerrar);
  modal.addEventListener('click',e=>{if(e.target===modal)cerrar();});
  modal.addEventListener('keydown',e=>vaTeclasGaleria(e,modal,cerrar));
  document.body.appendChild(modal);pintar();modal.querySelector('[data-cerrar]').focus();
};


function vaAbrirImagenDeGaleria(url,titulo,item=null,diseno=null){
  if(typeof window.compAbrirMedia!=='function'){window.open(url,'_blank','noopener');return;}
  const anterior=document.activeElement;
  window.compAbrirMedia(url,'imagen',titulo);
  const visor=document.getElementById('compMediaViewer');if(!visor)return;
  visor.classList.add('va-desde-galeria');visor.__vaGaleriaFocus=anterior;
  if(item)for(const [id,accion] of [['compMediaBtnDescargar','descargar'],['compMediaBtnCompartir','compartir']]){
    const b=document.getElementById(id);if(b)b.onclick=()=>panelImagenAccionItem(item,accion,diseno);
  }
  if(!visor.__vaGaleriaTeclas){
    visor.__vaGaleriaTeclas=true;
    visor.addEventListener('keydown',e=>{if(visor.classList.contains('va-desde-galeria'))vaTeclasGaleria(e,visor,()=>window.compCerrarMedia());});
  }
  visor.querySelector('.comp-media-close')?.focus();
}
