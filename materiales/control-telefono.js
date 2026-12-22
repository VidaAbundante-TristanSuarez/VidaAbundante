// Pantalla del teléfono: lee el estado de la PC y envía únicamente pasos.
export function datosControlTelefono(hash){
  const q=new URLSearchParams(String(hash||'').replace(/^#/,'')),id=q.get('pc')||'',cuenta=q.get('cuenta')||'';
  if(!/^[a-f0-9]{32}$/.test(id)||!cuenta||/[.#$\[\]\/\x00-\x1f\x7f]/.test(cuenta)||cuenta.length>128)throw Error('Este QR no contiene una proyección válida.');
  return {id,cuenta,ruta:'proyeccionSesiones/'+cuenta+'/'+id};
}
export function montarControlTelefono(host,{api,db,ruta}){
  host.innerHTML='<main class="can-telefono-letra" aria-live="polite"><div id="canTelefonoCita"></div><div id="canTelefonoTexto"></div><small id="canTelefonoVersion"></small></main><div class="can-telefono-estado" role="status">Conectando con la PC…</div><footer class="can-telefono-pasos"><button type="button" data-paso="anterior" disabled>‹ Anterior</button><button type="button" data-paso="siguiente" disabled>Siguiente ›</button></footer>';
  const texto=host.querySelector('#canTelefonoTexto'),cita=host.querySelector('#canTelefonoCita'),version=host.querySelector('#canTelefonoVersion'),mensaje=host.querySelector('[role=status]'),botones=[...host.querySelectorAll('[data-paso]')];
  let activa=false,ocupado=false,cerrado=false,ultimo=0,estado=null;
  const habilitar=()=>botones.forEach(b=>b.disabled=!activa||ocupado||!estado?.pantallas?.length);
  function escribir(s){
    estado=s;const p=s?.pantallas?.[s.indice];texto.replaceChildren();cita.textContent=s?.tipo==='biblia'?p?.rotulo||'':'';version.textContent=(p?.columnas||[]).map(c=>c.etiqueta).filter(Boolean).join(' · ');
    for(const col of p?.columnas||[]){const parrafo=document.createElement('p');parrafo.textContent=col.texto;texto.appendChild(parrafo);}
    texto.style.fontFamily=s?.fuente||'Arial, sans-serif';texto.style.fontWeight=s?.bold?'700':'400';texto.style.fontStyle=s?.italic?'italic':'normal';texto.style.textDecoration=s?.under?'underline':'none';
    texto.parentElement.scrollTop=0;document.title=(s?.titulo||'Proyección')+' · Control';habilitar();
  }
  const dejar=api.onValue(api.ref(db,ruta),snap=>{
    if(cerrado)return;const data=snap.val();activa=!!data?.activa;ultimo=data?.pcActivo||0;
    if(!activa){texto.replaceChildren();cita.textContent='';version.textContent='';mensaje.textContent='La PC terminó esta proyección.';habilitar();return;}
    escribir(data.estado);mensaje.textContent=Date.now()-ultimo>90000?'La PC está desconectada. Esperando conexión…':'';
  },()=>{activa=false;texto.replaceChildren();cita.textContent='';version.textContent='';habilitar();mensaje.textContent='No pude conectar con la PC. Revisá la sesión y la conexión.';});
  botones.forEach(b=>b.onclick=async()=>{
    if(!activa||ocupado)return;ocupado=true;habilitar();
    try{await api.set(api.ref(db,ruta+'/comando'),{id:crypto.randomUUID(),accion:b.dataset.paso,fecha:Date.now(),emisor:'telefono'});}
    catch{mensaje.textContent='No se pudo enviar el cambio. Volvé a intentarlo.';}
    finally{ocupado=false;habilitar();}
  });
  const vigilar=setInterval(()=>{if(activa&&Date.now()-ultimo>90000){mensaje.textContent='La PC está desconectada. Esperando conexión…';}},15000);
  return ()=>{cerrado=true;dejar();clearInterval(vigilar);activa=false;habilitar();texto.replaceChildren();cita.textContent='';version.textContent='';mensaje.textContent='Conexión cerrada.';};
}
