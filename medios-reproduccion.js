// Reutiliza el proxy de archivos de Vida Abundante para reproducir R2 con rangos.
const R2='https://pub-f0843badb1194dc79fd37b3a5526e273.r2.dev';
const WORKER='https://subir-imagen-r2.vidaabundante-tristansuarez.workers.dev';
export function urlMedioR2(valor){
  if(!valor)return valor;try{const original=new URL(valor,typeof location==='undefined'?R2:location.href);if(original.origin!==R2)return valor;const proxy=new URL(WORKER);proxy.searchParams.set('url',original.href);proxy.searchParams.set('nombre',original.pathname.split('/').pop()||'audio');proxy.searchParams.set('descargar','0');return proxy.href;}catch{return valor;}
}
export function prepararMedioR2(nodo){
  const media=nodo?.matches?.('audio,video')?nodo:nodo?.matches?.('source')?nodo.parentElement:null;
  if(!media?.matches?.('audio,video'))return;
  // No se reinicia un audio que el usuario ya está escuchando.
  if(!media.paused&&media.readyState>0)return;
  let cambio=false;for(const fuente of [media,...media.querySelectorAll('source')]){const src=fuente.getAttribute('src'),nuevo=urlMedioR2(src);if(src&&nuevo!==src){fuente.setAttribute('src',nuevo);cambio=true;}}
  if(cambio){if(!media.autoplay)media.preload='none';if(media.isConnected)media.load();}
}
function revisar(raiz){if(raiz.nodeType!==1&&raiz.nodeType!==9)return;prepararMedioR2(raiz);raiz.querySelectorAll?.('audio,video').forEach(prepararMedioR2);}
if(typeof document!=='undefined'){
  const iniciar=()=>{revisar(document);new MutationObserver(cambios=>{for(const c of cambios){if(c.type==='attributes')prepararMedioR2(c.target);else for(const n of c.addedNodes){revisar(n);if(c.target.matches?.('audio,video'))prepararMedioR2(c.target);}}}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();
}
