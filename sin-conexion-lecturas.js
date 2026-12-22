import {aplicarEscriturasLocales} from './sin-conexion-escrituras.js?v=20261222-11';
import {leerLocal,guardarLocal,borrarLocal,avisarAlmacenLocal,sinRed} from './sin-conexion-almacen.js?v=20261222-11';
export function snapshotLocal(datos,referencia=null){
  const valor=()=>datos==null?null:typeof structuredClone==='function'?structuredClone(datos):JSON.parse(JSON.stringify(datos));
  return {ref:referencia,key:referencia?.key??null,val:valor,exportVal:valor,exists:()=>datos!=null,get size(){return datos&&typeof datos==='object'?Object.keys(datos).length:0;},hasChildren:()=>datos&&typeof datos==='object'&&Object.keys(datos).length>0,hasChild:r=>r.split('/').reduce((v,k)=>v?.[k],datos)!=null,child(r){const v=r.split('/').reduce((v,k)=>v?.[k],datos);return snapshotLocal(v??null,{key:r.split('/').at(-1)});},forEach(fn){for(const [key,v]of Object.entries(datos&&typeof datos==='object'?datos:{}))if(fn(snapshotLocal(v,{key}))===true)return true;return false;},getPriority:()=>null};
}
const denegado=e=>/permission.?denied|unauthorized/i.test(e?.code||e?.message||'');
export function crearLecturasLocales({onValue:redOnValue,get:redGet,uidActual=()=>globalThis.window?.__FB?.auth?.currentUser?.uid||'',espera=2500}){
  const clave=(r,uid)=>'lectura|'+uid+'|'+r.toString();
  const omitir=r=>/\/\.info\//.test(r.toString());
  function onValue(r,callback,cancelar,opciones){
    if(omitir(r))return redOnValue(r,callback,cancelar,opciones);
    const uid=uidActual(),k=clave(r,uid);let activa=true,recibida=false,revision=0;
    const misma=()=>activa&&uidActual()===uid;
    const copia=async(forzar=false)=>{const n=revision,c=await leerLocal(k),datos=await aplicarEscriturasLocales(r,c?.datos??null,uid);if(misma()&&n===revision&&(forzar||!recibida)&&(c||datos!==null))callback(snapshotLocal(datos,r));};
    copia().catch(avisarAlmacenLocal);
    const cambio=e=>{if(e.detail?.uid===uid)copia(true).catch(avisarAlmacenLocal);};globalThis.addEventListener?.('va-escritura-local',cambio);
    const dejar=redOnValue(r,async s=>{if(!misma())return;recibida=true;const n=++revision;let datos=s.val();try{await guardarLocal(k,{uid,datos,fecha:Date.now()});datos=await aplicarEscriturasLocales(r,datos,uid);}catch(e){avisarAlmacenLocal(e);}if(misma()&&n===revision)callback(snapshotLocal(datos,r));},e=>{if(!misma())return;if(denegado(e)){recibida=true;revision++;borrarLocal(k).catch(avisarAlmacenLocal);callback(snapshotLocal(null,r));}if(typeof cancelar==='function')cancelar(e);},opciones);
    return ()=>{activa=false;dejar?.();globalThis.removeEventListener?.('va-escritura-local',cambio);};
  }

  async function get(r){
    if(omitir(r))return redGet(r);const uid=uidActual(),k=clave(r,uid),c=await leerLocal(k).catch(()=>undefined);
    if(uidActual()!==uid)throw Error('La sesión cambió. Volvé a abrir este contenido.');
    const entregar=async datos=>{const v=await aplicarEscriturasLocales(r,datos,uid);if(uidActual()!==uid)throw Error('La sesión cambió.');return snapshotLocal(v,r);};
    if(sinRed()){if(c)return entregar(c.datos);throw Error('Este contenido todavía no está guardado en el dispositivo. Abrilo con conexión una vez.');}
    let reloj;const red=redGet(r).then(async s=>{if(uidActual()===uid)guardarLocal(k,{uid,datos:s.val(),fecha:Date.now()}).catch(avisarAlmacenLocal);return entregar(s.val());});
    try{return await Promise.race([red,new Promise((_,reject)=>{reloj=setTimeout(()=>reject(Error('No se pudo conectar.')),espera);})]);}catch(e){if(denegado(e)){await borrarLocal(k);throw e;}if(c&&uidActual()===uid)return entregar(c.datos);throw e;}finally{clearTimeout(reloj);}
  }
  return {onValue,get};
}
