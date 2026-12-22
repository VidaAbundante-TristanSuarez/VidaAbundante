// Lectura de letras y separaciones. Los originales nunca se modifican.
const limpio=v=>String(v||'').replace(/\r\n?/g,'\n').replace(/\u0000/g,'').trim();
const normal=v=>limpio(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
const SECCION='(?:introduccion|intro|estrofa|verso|coro|estribillo|pre[ -]?coro|puente|adoracion|oracion|clamor|cierre|final|interludio|transicion|repeticion|comentario|comentarios)';
export function encabezadoCancion(linea){
  const entre=/^\s*\[([^\]]+)\]\s*$/.exec(linea);if(entre)return entre[1].trim();
  const t=normal(linea).replace(/[.:;·–—_-]+/g,' ').replace(/\s+/g,' ').trim();
  if(new RegExp('^(?:repeticion|repetir|rep)(?: de(?:l)?| del)? '+SECCION+'(?: \\d+)?$').test(t)||new RegExp('^'+SECCION+'(?: \\d+| [ivx]+)?(?: (?:repeticion|rep|continuacion|espontanea|espontaneo))?$').test(t))return limpio(linea).replace(/\s*[:;]\s*$/,'');
  return '';
}
export function quitarTituloRepetido(letra,titulo=''){
  const lineas=limpio(letra).split('\n');
  if(titulo&&normal(lineas[0])===normal(titulo)&&lineas.slice(1).some(encabezadoCancion)){lineas.shift();while(lineas.length&&!lineas[0].trim())lineas.shift();}
  return lineas.join('\n');
}
export function estrofasCancion(letra='',clasificar=true,titulo=''){
  const lineas=quitarTituloRepetido(letra,titulo).split('\n'),resultado=[];let rotulo='',texto=[];
  const guardar=()=>{const contenido=limpio(texto.join('\n'));if(contenido)resultado.push({rotulo:clasificar?(rotulo||'Estrofa '+(resultado.length+1)):'Bloque '+(resultado.length+1),texto:contenido});texto=[];};
  for(const linea of lineas){const encabezado=encabezadoCancion(linea);if(encabezado){guardar();rotulo=encabezado;continue;}if(!linea.trim()){guardar();continue;}texto.push(linea);}
  guardar();return resultado;
}
export function separarTituloLetra(texto,sugerido='',detectado=''){
  const lineas=limpio(texto).split('\n'),primero=lineas.findIndex(l=>l.trim()),candidato=detectado.trim();
  let titulo=candidato&&!encabezadoCancion(candidato)?candidato:sugerido;
  if(!titulo&&primero>=0&&!encabezadoCancion(lineas[primero]))titulo=lineas[primero].trim();
  if(primero>=0&&normal(lineas[primero])===normal(titulo))lineas.splice(primero,1);
  return {titulo:titulo||'Canción sin título',letra:limpio(lineas.join('\n'))};
}
export function tamanoPrincipal(items){
  const grupos=new Map();for(const item of items){if(!item.str?.trim()||encabezadoCancion(item.str))continue;const alto=Math.round(Math.abs(item.height||item.transform?.[3]||12)*2)/2;grupos.set(alto,(grupos.get(alto)||0)+item.str.length);}
  return [...grupos].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]||12;
}
export function filtrarComentariosPDF(items,principal=tamanoPrincipal(items)){
  const filas=[];
  for(const item of items){if(!item.str?.trim())continue;const y=item.transform?.[5]||0;let fila=filas.find(f=>Math.abs(f.y-y)<Math.max(2,principal*.22));if(!fila){fila={y,items:[]};filas.push(fila);}fila.items.push(item);}
  return filas.flatMap(f=>{const orden=f.items.slice().sort((a,b)=>(a.transform?.[4]||0)-(b.transform?.[4]||0));if(encabezadoCancion(orden.map(i=>i.str).join(' ')))return orden;return orden.filter(i=>Math.abs(i.height||i.transform?.[3]||12)>=principal*.79);});
}
export function textoDesdePDF(items,{sinComentarios=true,principal}={}){
  const fuente=sinComentarios?filtrarComentariosPDF(items,principal):items,filas=[];
  for(const item of fuente.filter(i=>i.str?.trim())){const y=item.transform?.[5]||0,x=item.transform?.[4]||0,alto=Math.abs(item.height||item.transform?.[3]||12);let fila=filas.find(f=>Math.abs(f.y-y)<Math.max(2,Math.min(f.alto,alto)*.3));if(!fila){fila={y,alto,items:[]};filas.push(fila);}fila.items.push({x,str:item.str});fila.alto=Math.max(fila.alto,alto);}
  filas.sort((a,b)=>b.y-a.y);const gaps=filas.slice(1).map((f,i)=>Math.abs(filas[i].y-f.y)).filter(n=>n>2).sort((a,b)=>a-b),paso=gaps[Math.floor(gaps.length/2)]||16;
  return filas.map((f,i)=>(i&&Math.abs(filas[i-1].y-f.y)>paso*1.6?'\n':'')+f.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ')).join('\n').trim();
}
export function textoDesdeOCR(datos){
  if(!Array.isArray(datos.palabras)||!datos.palabras.length)return limpio(datos.text);
  const palabras=datos.palabras.filter(p=>p.texto),altos=palabras.map(p=>Number(p.alto)||12).sort((a,b)=>a-b),base=altos[Math.floor(altos.length*.7)]||12,filas=[];
  for(const p of palabras){const y=(Number(p.y)||0)+(Number(p.alto)||12);let f=filas.find(f=>Math.abs(f.y-y)<base*.4);if(!f){f={y,items:[]};filas.push(f);}f.items.push(p);}
  const items=filas.map(f=>{const hs=f.items.map(p=>Number(p.alto)||12).sort((a,b)=>a-b),alto=hs[Math.floor((hs.length-1)*.8)]||12;return {str:f.items.filter(p=>Number(p.alto)>=alto*.60||/^[^\p{L}\p{N}]+$/u.test(p.texto)).sort((a,b)=>a.x-b.x).map(p=>p.texto).join(' '),height:alto,transform:[1,0,0,alto,0,-f.y]};});
  return quitarParentesis(textoDesdePDF(items));
}
export function quitarParentesis(texto){return String(texto||'').replace(/\([^)]*\)/g,'').split('\n').map(l=>l.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();}
export function tituloVisible(c){
  const titulo=limpio(c.titulo),nombre=titulo.replace(/\.(?:pdf|png|webp|jpe?g|txt)$/i,'').replace(/[-_]/g,' ').replace(/\s+A4$/i,'').trim();
  if(c.tituloSeparado&&!/\.(?:pdf|png|webp|jpe?g|txt)$|_/i.test(titulo)&&!((c.archivos||[]).some(a=>normal(String(a.nombre||'').replace(/\.[^.]+$/,''))===normal(titulo))&&/[-_]/.test(titulo)))return titulo||'Canción sin título';
  const lineas=limpio(c.letra).split('\n').filter(l=>l.trim()),candidatos=lineas.slice(0,4).filter(l=>!encabezadoCancion(l));
  const candidato=candidatos.find(l=>normal(l)===normal(nombre));
  return candidato?.trim()||nombre||'Canción sin título';
}
// Solo se retira la cabecera inicial. Una frase del estribillo que coincide
// con el título, después de [Estrofa]/[Coro], sigue siendo parte de la letra.
export function letraSinCabecera(c){
  const lineas=limpio(c.letra).split('\n'),titulo=tituloVisible(c),archivos=(c.archivos||[]).map(a=>String(a.nombre||'')),nombres=new Set([normal(titulo),normal(c.titulo),...archivos.flatMap(n=>[normal(n),normal(n.replace(/\.[^.]+$/,''))])]);
  let cursor=0,intro=-1;
  while(cursor<lineas.length&&!lineas[cursor].trim())cursor++;
  if(/^\[?(?:intro|introducci[oó]n)\]?\s*[:.]?$/i.test(lineas[cursor]||'')){intro=cursor;cursor++;while(cursor<lineas.length&&!lineas[cursor].trim())cursor++;}
  const esArchivo=/\.(?:pdf|png|webp|jpe?g|txt)$/i.test(lineas[cursor]||'')||archivos.some(n=>/[-_]/.test(n)&&normal(n.replace(/\.[^.]+$/,''))===normal(lineas[cursor]));
  const siguiente=lineas.slice(cursor+1).find(l=>l.trim());
  const cabeceraAntigua=archivos.length&&Number(c.lecturaLimpia||0)<9&&siguiente&&encabezadoCancion(siguiente);
  if(nombres.has(normal(lineas[cursor]))&&(!c.tituloSeparado||esArchivo||cabeceraAntigua)){
    lineas.splice(cursor,1);
    if(intro>=0&&!lineas.slice(intro+1).find(l=>l.trim()&&!encabezadoCancion(l)))lineas.splice(intro,1);
    else if(intro>=0){const siguiente=lineas.slice(intro+1).find(l=>l.trim());if(siguiente&&encabezadoCancion(siguiente))lineas.splice(intro,1);}
  }
  return limpio(lineas.join('\n'));
}
export function cancionParaLeer(c){return {...c,titulo:tituloVisible(c),letra:letraSinCabecera(c),tituloSeparado:true};}
export function textoDesdePDFMarcado(items,{principal=tamanoPrincipal(items)}={}){
  const fuente=items.map(item=>{const alto=Math.abs(item.height||item.transform?.[3]||12),comentario=alto<principal*.79&&!encabezadoCancion(item.str);return {...item,str:comentario&&item.str?.trim()?'⟦comentario⟧'+item.str+'⟦/comentario⟧':item.str};});
  return textoDesdePDF(fuente,{sinComentarios:false});
}
export function textoDesdeOCRMarcado(datos){
  if(!Array.isArray(datos.palabras)||!datos.palabras.length)return limpio(datos.text);
  const palabras=datos.palabras.filter(p=>p.texto),altos=palabras.map(p=>Number(p.alto)||12).sort((a,b)=>a-b),base=altos[Math.floor(altos.length*.7)]||12,filas=[];
  for(const p of palabras){const y=(Number(p.y)||0)+(Number(p.alto)||12);let f=filas.find(f=>Math.abs(f.y-y)<base*.4);if(!f){f={y,items:[]};filas.push(f);}f.items.push(p);}
  const items=filas.map(f=>{const hs=f.items.map(p=>Number(p.alto)||12).sort((a,b)=>a-b),alto=hs[Math.floor((hs.length-1)*.8)]||12,completa=f.items.sort((a,b)=>a.x-b.x).map(p=>p.texto).join(' '),encabezado=encabezadoCancion(completa);return {str:encabezado?completa:f.items.map(p=>Number(p.alto)<alto*.60&&/[\p{L}\p{N}]/u.test(p.texto)?'⟦comentario⟧'+p.texto+'⟦/comentario⟧':p.texto).join(' '),height:alto,transform:[1,0,0,alto,0,-f.y]};});
  return textoDesdePDFMarcado(items);
}
