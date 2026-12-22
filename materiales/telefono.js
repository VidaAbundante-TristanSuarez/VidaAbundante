import {firebaseConfig} from '../firebase-config.js?v=20261222-9';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import {getDatabase,ref,get,set,onValue} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js';
import {datosControlTelefono,montarControlTelefono} from './control-telefono.js?v=20261222-9';
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getDatabase(app),host=document.getElementById('canControlTelefono');let dejar=null,revision=0;
function aviso(t){host.replaceChildren();const p=document.createElement('p');p.className='can-telefono-aviso';p.textContent=t;host.appendChild(p);}
onAuthStateChanged(auth,async user=>{
  const turno=++revision;dejar?.();dejar=null;
  let datos;try{datos=datosControlTelefono(location.hash);}catch(e){aviso(e.message);return;}
  if(!user){aviso('Ingresá con la cuenta administradora o colaboradora que usás en la PC.');const b=document.createElement('button');b.className='can-telefono-ingresar';b.textContent='Ingresar con Google';b.onclick=async()=>{b.disabled=true;try{await signInWithPopup(auth,new GoogleAuthProvider());}catch{aviso('No se pudo iniciar sesión. Volvé a abrir el QR e intentá nuevamente.');}finally{b.disabled=false;}};host.appendChild(b);return;}
  aviso('Conectando con la PC…');
  try{
    const [a,c]=await Promise.all([get(ref(db,'admins/'+user.uid)),get(ref(db,'colaboradores/'+user.uid))]);if(turno!==revision)return;
    if(a.val()!==true&&c.val()!==true){aviso('El control requiere una cuenta administradora o colaboradora.');return;}
    if(user.uid!==datos.cuenta&&a.val()!==true){aviso('Este QR corresponde a otra cuenta. Abrilo con la misma cuenta de la PC.');return;}
    dejar=montarControlTelefono(host,{api:{ref,set,onValue},db,ruta:datos.ruta});
  }catch{if(turno===revision)aviso('No pude validar la cuenta. Revisá la conexión y volvé a abrir el QR.');}
});
window.addEventListener('beforeunload',()=>dejar?.());
