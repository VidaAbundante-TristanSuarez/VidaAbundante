import {leerLocal,guardarLocal,listarLocal,borrarLocal,sinRed} from './sin-conexion-almacen.js?v=20261222-11';
import {urlMedioR2} from './medios-reproduccion.js?v=20261222-9';
export const CACHE_RECURSOS='vida-abundante-medios-v1';
const tareas=new Map(),uid=()=>globalThis.window?.__FB?.auth?.currentUser?.uid||'';
export function urlRecursoLocal(valor){const u=new URL(valor,import.meta.url);if(u.hostname==='subir-imagen-r2.vidaabundante-tristansuarez.workers.dev'&&u.searchParams.has('url'))return new URL(u.searchParams.get('url')).href;return u.href;}
function permitido(valor){try{const u=new URL(valor,import.meta.url);return u.origin===location.origin||u.hostname==='cdn.pixabay.com'||u.hostname==='pub-f0843badb1194dc79fd37b3a5526e273.r2.dev'||u.hostname==='subir-imagen-r2.vidaabundante-tristansuarez.workers.dev'&&u.searchParams.has('url');}catch{return false;}}
export async function guardarRecursoLocal(recurso,progreso=()=>{}){
  if(!globalThis.caches)throw Error('El navegador no permite guardar archivos sin conexión.');const url=urlRecursoLocal(recurso.url),cuenta=uid(),clave='recurso|'+cuenta+'|'+url;
  if(!permitido(url))throw Error('Este archivo no se puede preparar desde esta galería.');
  if(tareas.has(clave))return tareas.get(clave);
  const tarea=(async()=>{const cache=await caches.open(CACHE_RECURSOS);let res=await cache.match(url);if(!res){if(sinRed())throw Error('Este archivo todavía no está descargado. Elegilo una vez con conexión.');progreso('Descargando '+(recurso.titulo||recurso.nombre||'archivo')+'…');res=await fetch(urlMedioR2(url),{mode:'cors',credentials:'omit'});if(!res.ok||res.status===206)throw Error('No se pudo descargar el archivo completo.');const tamano=Number(res.headers.get('Content-Length'))||0,espacio=await navigator.storage?.estimate?.();if(tamano&&espacio?.quota&&tamano>espacio.quota-(espacio.usage||0))throw Error('Falta espacio en el dispositivo para este archivo.');await cache.put(url,res.clone());}
    if(uid()!==cuenta)throw Error('La sesión cambió. El archivo no se agregó a la cuenta actual.');
    const registro={...recurso,url,uid:cuenta,guardado:Date.now(),bytes:Number(res.headers.get('Content-Length'))||0};await guardarLocal(clave,registro);
    if(recurso.miniatura&&permitido(recurso.miniatura)){try{const r=await fetch(recurso.miniatura,{mode:'cors'});if(r.ok)await cache.put(recurso.miniatura,r);}catch{}}
    globalThis.dispatchEvent?.(new CustomEvent('va-recursos-locales'));return registro;
  })().finally(()=>tareas.delete(clave));tareas.set(clave,tarea);return tarea;
}
export async function recursosLocales(){if(!globalThis.caches)return [];const cache=await caches.open(CACHE_RECURSOS),lista=await listarLocal('recurso|'+uid()+'|'),salida=[];for(const [,r]of lista)if(await cache.match(r.url))salida.push(r);return salida;}
export async function quitarRecursoLocal(url){const clave='recurso|'+uid()+'|'+urlRecursoLocal(url),r=await leerLocal(clave);if(!r)return;await (await caches.open(CACHE_RECURSOS)).delete(r.url);await borrarLocal(clave);globalThis.dispatchEvent?.(new CustomEvent('va-recursos-locales'));}
