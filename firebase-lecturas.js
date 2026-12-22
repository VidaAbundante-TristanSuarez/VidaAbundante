import {onValue as onValueRed,get as getRed,set as setRed,remove as removeRed,runTransaction,ref} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js';
import {crearLecturasLocales} from './sin-conexion-lecturas.js?v=20261222-11';
import {crearEscriturasLocales} from './sin-conexion-escrituras.js?v=20261222-11';
const uidActual=()=>globalThis.window?.__FB?.auth?.currentUser?.uid||'',conectado=()=>globalThis.navigator?.onLine!==false&&globalThis.window?.__VA_DB_CONECTADA__!==false;
export const {onValue,get}=crearLecturasLocales({onValue:onValueRed,get:getRed,uidActual});
const escrituras=crearEscriturasLocales({set:setRed,remove:removeRed,get:getRed,runTransaction,ref,db:()=>window.__FB.db,uidActual,conectado});
export const {set,remove}=escrituras;
if(typeof window!=='undefined'){window.vaEscriturasLocales=escrituras;for(const e of ['online','va-conexion-firebase','va-permisos-actualizados'])window.addEventListener(e,()=>escrituras.sincronizar().catch(()=>{}));}
