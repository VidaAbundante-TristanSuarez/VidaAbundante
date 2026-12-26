import {encabezadoCancion,letraSinCabecera,tituloVisible} from './cancionero-texto.js?v=20261222-10';
export const normalClase=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.·:_–—-]+/g,' ').replace(/\s+/g,' ').trim();
const tipos=[['estrofa','Estrofa'],['precoro','Precoro'],['precoro_rep','Precoro repetición'],['estribillo','Estribillo'],['estribillo_rep','Estribillo repetición'],['coro','Coro'],['coro_rep','Coro repetición'],['puente','Puente'],['puente_rep','Puente repetición'],['repeticion','Repetición'],['transicion','Transición'],['introduccion','Introducción'],['adoracion','Adoración espontánea'],['cierre','Cierre'],['comentario','Comentario',true]];
export function catalogosCancionero(config={}){
  const base={canciones:{lenta:{id:'lenta',nombre:'Adoración lenta'},jubilo:{id:'jubilo',nombre:'Adoración de júbilo'}},partes:Object.fromEntries(tipos.map(([id,nombre,comentario],i)=>[id,{id,nombre,comentario:!!comentario,color:['#d7ebff','#e6ddff','#d9f4e3','#ffe7c6','#f9ddec'][i%5]}]))};
  const origen=config.catalogos||config;
  for(const rama of ['canciones','partes'])for(const [id,t]of Object.entries(origen?.[rama]||{}))if(t&&typeof t.nombre==='string'&&/^[a-zA-Z0-9_-]+$/.test(id))base[rama][id]={...base[rama][id],...t,id,nombre:t.nombre.trim().slice(0,80),comentario:!!t.comentario};
  return base;
}
export function tipoDeRotulo(rotulo,catalogos=catalogosCancionero()){
  let q=normalClase(rotulo).replace(/\bpre coro\b/g,'precoro').replace(/\b(?:rep|repetir)\b/g,'repeticion');
  for(const t of Object.values(catalogos.partes))if(normalClase(t.nombre).replace(/\bpre coro\b/g,'precoro')===q)return t;
  if(/^(comentarios?|dicho del cantante|indicaciones?|hablado)$/.test(q))return catalogos.partes.comentario;
  const rep=/repeticion/.test(q),base=q.replace(/\brepeticion(?: de(?:l)?)?\b/g,'').replace(/\b(?:continuacion|espontanea|espontaneo)\b/g,'').replace(/\b(?:\d+|[ivx]+)\b/g,'').trim();
  const id=/^precoro$/.test(base)?'precoro':/^(estrofa|verso)$/.test(base)?'estrofa':/^estribillo$/.test(base)?'estribillo':/^coro$/.test(base)?'coro':/^puente$/.test(base)?'puente':/^transicion$/.test(base)?'transicion':/^(intro|introduccion)$/.test(base)?'introduccion':/^(cierre|final)$/.test(base)?'cierre':/^adoracion$/.test(base)?'adoracion':rep&&!base?'repeticion':'';
  return catalogos.partes[rep&&catalogos.partes[id+'_rep']?id+'_rep':id]||null;
}
export function rangosValidos(texto,rangos=[]){
  const salida=[];let fin=0;
  for(const r of (Array.isArray(rangos)?rangos:Object.values(rangos||{})).filter(Boolean).sort((a,b)=>a.inicio-b.inicio||a.fin-b.fin)){
    const a=Math.max(fin,0,Math.min(texto.length,Number(r.inicio)||0)),b=Math.min(texto.length,Math.max(a,Number(r.fin)||0));
    if(b<=a)continue;salida.push({...r,inicio:a,fin:b,id:String(r.id||'r'+a),grupo:String(r.grupo||r.id||'r'+a),tipoId:String(r.tipoId||''),nombre:String(r.nombre||''),comentario:!!r.comentario});fin=b;
  }return salida;
}
export function modeloDesdeTexto(entrada='',catalogos=catalogosCancionero()){
  let fuente=String(entrada||'').replace(/\r\n?/g,'\n').replace(/\u0000/g,'');
  // Algunos OCR pegan un encabezado en mayúsculas al final del renglón anterior.
  fuente=fuente.replace(/([^\n]) +(ADORACI[ÓO]N ESPONT[ÁA]NEA|PRE[ -]?CORO REPETICI[ÓO]N|TRANSICI[ÓO]N)(?=\s*(?:\n|$))/g,'$1\n$2');
  let texto='',rangos=[],actual=null,grupo='',contador=0;
  const agregar=(trozo,tipo,grupoActual)=>{if(!trozo)return;const inicio=texto.length;texto+=trozo;if(tipo&&trozo.trim()){const previo=rangos.at(-1);if(previo&&previo.grupo===grupoActual&&previo.tipoId===tipo.id&&previo.fin===inicio)previo.fin=texto.length;else rangos.push({id:'r'+(++contador),grupo:grupoActual,inicio,fin:texto.length,tipoId:tipo.id,nombre:tipo.nombre,comentario:!!tipo.comentario});}};
  for(const linea of fuente.split('\n')){
    const limpia=linea.trim();const tipo=tipoDeRotulo(limpia.replace(/^\[|\]$/g,''),catalogos),rotulo=encabezadoCancion(limpia);
    if((rotulo||tipo)&&!limpia.includes('⟦')){actual=tipo||tipoDeRotulo(rotulo,catalogos)||{id:'legado_'+normalClase(rotulo).replace(/[^a-z0-9]+/g,'_'),nombre:rotulo,comentario:false};grupo='b'+(++contador);if(texto&&!texto.endsWith('\n\n'))texto+=texto.endsWith('\n')?'\n':'\n\n';continue;}
    if(!limpia){if(texto&&!texto.endsWith('\n\n'))texto+='\n';grupo='b'+(++contador);continue;}
    if(!grupo)grupo='b'+(++contador);
    if(texto&&!texto.endsWith('\n'))texto+='\n';
    const patron=/⟦comentario⟧([\s\S]*?)⟦\/comentario⟧/g;let pos=0,m;
    while((m=patron.exec(linea))){agregar(linea.slice(pos,m.index),actual,grupo);agregar(m[1],catalogos.partes.comentario,'c'+(++contador));pos=patron.lastIndex;}
    agregar(linea.slice(pos),actual,grupo);
  }
  const recorte=texto.search(/\S/);if(recorte>0){texto=texto.slice(recorte);rangos=rangos.map(r=>({...r,inicio:r.inicio-recorte,fin:r.fin-recorte}));}
  texto=texto.trimEnd();return {version:1,texto,rangos:rangosValidos(texto,rangos)};
}
export function modeloDeCancion(c,catalogos=catalogosCancionero()){
  const m=c?.clasificacionLetra;if(m?.version===1&&typeof m.texto==='string')return {version:1,texto:m.texto.replace(/\r\n?/g,'\n'),rangos:rangosValidos(m.texto,m.rangos)};
  return modeloDesdeTexto(letraSinCabecera(c||{}),catalogos);
}
export function normalizarSelecciones(selecciones,texto){
  const orden=[];for(const s of selecciones||[]){let a=Math.max(0,Math.min(texto.length,Number(s.inicio)||0)),b=Math.max(a,Math.min(texto.length,Number(s.fin)||0));while(a<b&&/\s/.test(texto[a]))a++;while(b>a&&/\s/.test(texto[b-1]))b--;if(b>a)orden.push({inicio:a,fin:b});}
  orden.sort((a,b)=>a.inicio-b.inicio);const res=[];for(const r of orden){const p=res.at(-1);if(p&&r.inicio<p.fin)p.fin=Math.max(p.fin,r.fin);else res.push({...r});}return res;
}
export function clasificarSeleccion(modelo,selecciones,tipo=null){
  const elegido=normalizarSelecciones(selecciones,modelo.texto);let rangos=rangosValidos(modelo.texto,modelo.rangos);const gruposUsados=new Set(rangos.flatMap(r=>[r.id,r.grupo]));
  for(const [indice,s]of elegido.entries()){
    rangos=rangos.flatMap(r=>{if(r.fin<=s.inicio||r.inicio>=s.fin)return [r];const partes=[];if(r.inicio<s.inicio)partes.push({...r,fin:s.inicio,id:r.id+'a'});if(r.fin>s.fin)partes.push({...r,inicio:s.fin,id:r.id+'b'});return partes;});
    if(tipo){const base='u'+Date.now().toString(36)+'_'+indice+'_'+Math.random().toString(36).slice(2,8);let id=base,n=0;while(gruposUsados.has(id))id=base+'_'+(++n);gruposUsados.add(id);rangos.push({...s,id,grupo:id,tipoId:tipo.id,nombre:tipo.nombre,comentario:!!tipo.comentario});}
  }return {...modelo,rangos:rangosValidos(modelo.texto,rangos)};
}
export function actualizarTextoModelo(modelo,nuevoTexto){
  const viejo=modelo.texto,nuevo=String(nuevoTexto).replace(/\r\n?/g,'\n');
  if(viejo===nuevo)return modelo;
  let a=0;while(a<viejo.length&&a<nuevo.length&&viejo[a]===nuevo[a])a++;
  let b=viejo.length,c=nuevo.length;while(b>a&&c>a&&viejo[b-1]===nuevo[c-1]){b--;c--;}
  const originales=rangosValidos(viejo,modelo.rangos),delta=c-b;
  // Reunir solo segmentos del MISMO bloque, separados por espacios o saltos.
  const compactar=(texto,lista)=>{
    const res=[];for(const r of rangosValidos(texto,lista)){const p=res.at(-1);
      if(p&&p.grupo===r.grupo&&p.tipoId===r.tipoId&&!texto.slice(p.fin,r.inicio).trim())p.fin=r.fin;else res.push({...r});
    }return res;
  };
  const rangos=compactar(viejo,originales);
  const tocados=rangos.filter(r=>r.inicio<b&&r.fin>a);
  let dueño=null;
  if(b>a){
    if(tocados.length&&tocados.every(r=>r.grupo===tocados[0].grupo&&r.tipoId===tocados[0].tipoId)&&tocados[0].inicio<=a&&tocados.at(-1).fin>=b)dueño=tocados[0];
  }else{
    dueño=rangos.find(r=>r.inicio<a&&a<r.fin)||rangos.find(r=>r.fin===a)||rangos.find(r=>r.inicio===a)||null;
  }
  const salida=[];
  for(const r of rangos){
    if(r.fin<=a){salida.push({...r});continue;}
    if(r.inicio>=b){salida.push({...r,inicio:r.inicio+delta,fin:r.fin+delta});continue;}
    if(r.inicio<a)salida.push({...r,fin:a});
    if(r.fin>b)salida.push({...r,inicio:c,fin:r.fin+delta});
  }
  if(dueño&&c>a)salida.push({...dueño,inicio:a,fin:c});
  return {...modelo,texto:nuevo,rangos:compactar(nuevo,salida)};
}
export function sinClasificar(modelo){
  const resultado=[];let pos=0;
  const sumar=(a,b)=>{const texto=modelo.texto.slice(a,b),patron=/\S[\s\S]*?(?=\n\s*\n|$)/g;let m;while((m=patron.exec(texto))){const fin=a+m.index+m[0].trimEnd().length;resultado.push({inicio:a+m.index,fin,texto:modelo.texto.slice(a+m.index,fin)});}};
  for(const r of rangosValidos(modelo.texto,modelo.rangos)){if(r.inicio>pos)sumar(pos,r.inicio);pos=r.fin;}if(pos<modelo.texto.length)sumar(pos,modelo.texto.length);return resultado;
}
export function bloquesModelo(modelo,catalogos=catalogosCancionero(),{comentarios=false,pendientes=true}={}){
  const elementos=rangosValidos(modelo.texto,modelo.rangos).map(r=>{const tipo=catalogos.partes[r.tipoId];return {...r,comentario:tipo?!!tipo.comentario:!!r.comentario,rotulo:tipo?.nombre||r.nombre||'Sin clasificar'};});
  if(pendientes)elementos.push(...sinClasificar(modelo).map(r=>({...r,id:'sin'+r.inicio,grupo:'sin'+r.inicio,rotulo:'Sin clasificar',comentario:false,tipoId:''})));
  elementos.sort((a,b)=>a.inicio-b.inicio);const salida=[];
  for(const r of elementos){if(r.comentario&&!comentarios)continue;const texto=modelo.texto.slice(r.inicio,r.fin).trim();if(!texto)continue;const previo=salida.at(-1);
    if(previo&&previo.id===r.grupo&&previo.tipoId===r.tipoId){previo.texto=modelo.texto.slice(previo.desde,r.fin).trim();previo.hasta=r.fin;}
    else salida.push({id:r.grupo,tipoId:r.tipoId,rotulo:r.rotulo,texto,comentario:r.comentario,desde:r.inicio,hasta:r.fin});
  }return salida;
}
export function bloquesDeCancion(c,catalogos=catalogosCancionero(),opciones={}){
  const bloques=bloquesModelo(modeloDeCancion(c,catalogos),catalogos,opciones),orden=Array.isArray(c.ordenBloques)?c.ordenBloques:[],indices=new Map(orden.map((id,i)=>[id,i]));if(!orden.length)return bloques;
  const anclas=new Map();let ancla='';for(const b of bloques){if(!b.comentario)ancla=b.id;else anclas.set(b.id,ancla);}
  return bloques.map((b,i)=>({b,i,peso:indices.has(b.id)?indices.get(b.id):b.comentario&&indices.has(anclas.get(b.id))?indices.get(anclas.get(b.id))+.1+i*.00001:orden.length+i})).sort((a,b)=>a.peso-b.peso||a.i-b.i).map(x=>x.b);
}
export function letraDesdeModelo(modelo,catalogos=catalogosCancionero(),{comentarios=true,clasificacion=true,acordes=false}={}){
  return bloquesModelo(modelo,catalogos,{comentarios}).map(b=>(clasificacion?'['+b.rotulo+']\n':'')+b.texto.split('\n').map(l=>l+(acordes?'\n':'')).join('\n')).join('\n\n');
}
export function cancionClasificada(c,catalogos=catalogosCancionero()){
  const modelo=modeloDeCancion(c,catalogos);return {...c,titulo:tituloVisible(c),clasificacionLetra:modelo,letra:letraDesdeModelo(modelo,catalogos),tituloSeparado:true};
}
export function repartirBloques(bloques,cantidad=3,peso=b=>b.texto.length+80){
  const columnas=Array.from({length:cantidad},()=>[]),total=bloques.reduce((s,b)=>s+Math.max(1,peso(b)),0);let col=0,carga=0;
  bloques.forEach((b,i)=>{const p=Math.max(1,peso(b)),objetivo=total/cantidad;if(col<cantidad-1&&columnas[col].length&&((bloques.length-i)===cantidad-col-1||carga+p/2>objetivo&&(bloques.length-i)>cantidad-col-1)){col++;carga=0;}columnas[col].push(b);carga+=p;});return columnas;
}
export function unirModelos(modelos){
  let texto='',rangos=[];modelos.forEach((m,i)=>{if(!m?.texto)return;if(texto)texto+='\n\n';const offset=texto.length;texto+=m.texto;rangos.push(...m.rangos.map(r=>({...r,inicio:r.inicio+offset,fin:r.fin+offset,id:i+'_'+r.id,grupo:i+'_'+r.grupo})));});return {version:1,texto,rangos};
}
function mapaPalabras(texto){const palabras=[];const patron=/[\p{L}\p{N}]+/gu;let m;while((m=patron.exec(texto)))palabras.push({texto:normalClase(m[0]),inicio:m.index,fin:m.index+m[0].length});return palabras;}
// Recuperar marcas de comentario sin reemplazar ni perder una edición anterior.
export function trasladarComentarios(actual,original,catalogos=catalogosCancionero()){
  const todas=mapaPalabras(actual.texto),fuente=mapaPalabras(original.texto);let resultado=actual;
  for(const bloque of bloquesModelo(original,catalogos,{comentarios:true}).filter(b=>b.comentario)){
    const claves=mapaPalabras(bloque.texto).map(p=>p.texto);if(!claves.length)continue;
    const prev=fuente.filter(p=>p.fin<=bloque.desde).slice(-3).map(p=>p.texto),despues=fuente.filter(p=>p.inicio>=bloque.hasta).slice(0,3).map(p=>p.texto);
    for(let i=0;i<=todas.length-claves.length;i++){
      if(!claves.every((q,j)=>todas[i+j].texto===q))continue;
      const contexto=claves.length>=8||(!prev.length||prev.every((q,j)=>todas[i-prev.length+j]?.texto===q))&&(!despues.length||despues.every((q,j)=>todas[i+claves.length+j]?.texto===q));if(!contexto)continue;
      let inicio=todas[i].inicio,fin=todas[i+claves.length-1].fin;while(inicio>0&&/[¿¡("']/u.test(actual.texto[inicio-1]))inicio--;while(fin<actual.texto.length&&/[.,;:!?…)'"\]]/u.test(actual.texto[fin]))fin++;
      resultado=clasificarSeleccion(resultado,[{inicio,fin}],catalogos.partes.comentario);
    }
  }return resultado;
}
