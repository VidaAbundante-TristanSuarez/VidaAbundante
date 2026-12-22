// Ejecutar después de cambiar archivos/versiones: node herramientas/preparar-sin-conexion.mjs
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),version='20261222-11',archivos=new Map();
const agregar=(url,obligatorio=true,extra={})=>archivos.set(url,{url,obligatorio,...extra});
for(const f of fs.readdirSync(raiz))if(/\.(?:js|css)$/.test(f)&&!['worker.js','functions-index.js','service-worker.js'].includes(f))agregar(f);
for(const carpeta of ['materiales','materiales/vendor','ABC'])for(const f of fs.readdirSync(path.join(raiz,carpeta)))if(/\.(?:js|css|mjs|html)$/.test(f))agregar(carpeta+'/'+f,!/\.html$/.test(f)||['proyeccion.html','telefono.html'].includes(f));
for(const f of fs.readdirSync(path.join(raiz,'materiales/RH')))if(f.endsWith('.html'))agregar('materiales/RH/'+f,false);
for(const f of ['index.html','login.html','manifest.webmanifest'])agregar(f);
agregar('VidaAbundante - RV1960.json?v=2026-05-01-correcciones2',true,{biblia:true});agregar('biblia_ntv.json?v=20261109-proverbios-31',true,{biblia:true});
for(const f of ['icon-192.png','icon-512.png','preview-whatsapp.jpg'])agregar('img/app/'+f,false);
for(const m of ['app','auth','database'])agregar('https://www.gstatic.com/firebasejs/10.7.1/firebase-'+m+'.js');
for(const url of ['https://cdn.jsdelivr.net/npm/@simonwep/pickr/dist/pickr.min.js','https://cdn.jsdelivr.net/npm/@simonwep/pickr/dist/themes/classic.min.css','https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js','https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'])agregar(url);
const indice=fs.readFileSync(path.join(raiz,'index.html'),'utf8');for(const m of indice.matchAll(/(?:src|href)=["']([^"']+)["']/g)){const url=m[1];if(/^(?:https?:|\.\/|[\w-])/.test(url)&&!url.includes('workers.dev')&&/\.(?:js|css)(?:\?|$)|^https:\/\/fonts\.googleapis\.com\/css/.test(url))agregar(url,!url.startsWith('https://fonts.'));}
const salida={version,archivos:[...archivos.values()]};fs.writeFileSync(path.join(raiz,'sin-conexion-manifiesto.json'),JSON.stringify(salida,null,2)+'\n');console.log(salida.archivos.length+' archivos base; dependencias y fuentes se completan durante la preparación.');
