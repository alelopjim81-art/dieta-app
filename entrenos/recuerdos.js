// Recuerdos de días: en privado, en el repositorio del atleta; o compartidos en la comunidad (repositorio del equipo).
let RECUERDOS=null, COMUNIDAD=null, verComunidad=false;
const rutaFoto=id=>'entrenos/recuerdos/'+id+'.jpg';
const compartido=id=>'recuerdos/'+cfg().repo+'__'+id;

async function cargaRecuerdos(){
  const lista=(await readJson('entrenos/recuerdos.json'))?.data||[];
  const r=await api('/contents/entrenos/recuerdos');
  const shas=new Map(r.ok?(await r.json()).map(f=>[f.name,f.sha]):[]);
  RECUERDOS=await Promise.all(lista.map(async m=>({...m,url:shas.has(m.id+'.jpg')?await urlDe(api,shas.get(m.id+'.jpg')):''})));
  COMUNIDAD=[];
  if(!equipoOk)return;
  const c=await gapi('/contents/recuerdos');if(!c.ok)return;
  const files=await c.json(),foto=new Map(files.map(f=>[f.name,f.sha]));
  const ult=files.filter(f=>f.name.endsWith('.json')).map(f=>f.name.slice(0,-5)).sort((a,b)=>b.split('__')[1]?.localeCompare(a.split('__')[1])).slice(0,30);
  COMUNIDAD=(await Promise.all(ult.map(async k=>{
    const d=(await gread('recuerdos/'+k+'.json'))?.data;if(!d)return null;
    return {...d,url:foto.has(k+'.jpg')?await urlDe(gapi,foto.get(k+'.jpg')):''};
  }))).filter(Boolean).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
}
async function abreRecuerdos(){
  tab='recuerdos';open=null;RECUERDOS=null;render();scrollTo(0,0);
  try{await cargaRecuerdos();render()}catch(x){toast('No se pueden abrir los recuerdos: '+x.message)}
}
const tarjetaRecuerdo=(m,mio)=>`<div class="card">${m.url?`<img src="${m.url}" alt="Recuerdo" style="width:100%;max-height:420px;object-fit:contain;border-radius:16px">`:''}
  <div class="sub" style="margin-top:8px">${mio?'':esc(m.nombre)+' · '}${esc(String(m.fecha).split('-').reverse().join('/'))}${mio&&m.comunidad?' · en comunidad':''}</div>
  ${m.texto?`<p style="margin-top:6px;white-space:pre-line">${esc(m.texto)}</p>`:''}
  ${mio?`<div class="row" style="margin-top:8px">${equipoOk?`<button class="btn ghost" style="margin:0" data-r="${m.comunidad?'ocultar':'compartir'}" data-v="${esc(m.id)}">${m.comunidad?'Quitar de comunidad':'Compartir'}</button>`:''}<button class="btn ghost" style="margin:0" data-r="borrar" data-v="${esc(m.id)}">Borrar</button></div>`:''}</div>`;
function vRecuerdos(){
  const top=`<div class="top"><button class="back" data-s="hoy">‹ Volver</button></div><h1>Recuerdos</h1>`;
  if(!RECUERDOS)return top+'<div class="card empty">Cargando…</div>';
  const pest=equipoOk?`<div class="seg"><button data-r="ver" data-v="0" aria-pressed="${!verComunidad}">Míos</button><button data-r="ver" data-v="1" aria-pressed="${verComunidad}">Comunidad</button></div>`:'';
  if(verComunidad&&equipoOk)return top+pest+(COMUNIDAD.map(m=>tarjetaRecuerdo(m,false)).join('')||'<div class="card empty">Todavía no hay recuerdos compartidos.</div>');
  return top+pest+`<form class="card" id="f-rec"><label>Día<input type="date" id="rc-f" value="${today()}" required></label><label>Qué pasó<textarea id="rc-t" rows="3" maxlength="600"></textarea></label><label>Foto<input type="file" id="rc-i" accept="image/*"></label>
    <p class="sub">Por defecto no lo ve el resto del equipo. El entrenador tiene acceso a tus datos.</p><button class="btn">Guardar</button></form>`
    +([...RECUERDOS].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(m=>tarjetaRecuerdo(m,true)).join('')||'<div class="card empty">Todavía no tienes ninguno.</div>');
}
async function cambiaLista(fn){
  const l=(await readJson('entrenos/recuerdos.json'))?.data||[];
  await writeJson('entrenos/recuerdos.json',fn(l));
}
async function borraArchivo(llamar,ruta){
  const g=await llamar('/contents/'+ruta);if(g.status===404)return;if(!g.ok)throw fail(g);
  const r=await llamar('/contents/'+ruta,{method:'DELETE',body:JSON.stringify({message:'recuerdos: borrar',sha:(await g.json()).sha})});
  if(!r.ok&&r.status!==404)throw fail(r);
}
async function sube(llamar,ruta,content){
  const r=await llamar('/contents/'+ruta,{method:'PUT',body:JSON.stringify({message:'recuerdos: '+ruta,content})});
  if(!r.ok)throw fail(r);
}
const quitaDeComunidad=async id=>{await borraArchivo(gapi,compartido(id)+'.json');await borraArchivo(gapi,compartido(id)+'.jpg')};
let guardando=false;
document.addEventListener('submit',async e=>{
  if(e.target.id!=='f-rec')return;e.preventDefault();
  const fecha=$('#rc-f').value,texto=$('#rc-t').value.trim(),file=$('#rc-i').files[0];
  if(!texto&&!file){toast('Escribe algo o añade una foto');return}
  if(guardando)return;guardando=true;
  try{
    toast('Guardando…');
    const id=String(Date.now());
    if(file)await sube(api,rutaFoto(id),await reduce(file));
    await cambiaLista(l=>[...l,{id,fecha,texto}]);
    await cargaRecuerdos();render();toast('Guardado');
  }catch(x){toast('No se ha guardado: '+x.message)}
  guardando=false;
});
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-r]');if(!t)return;
  e.preventDefault();
  const a=t.dataset.r,v=t.dataset.v;
  if(a==='abrir'){abreRecuerdos();return}
  if(a==='ver'){verComunidad=v==='1';render();return}
  const m=RECUERDOS?.find(x=>x.id===v);if(!m||guardando)return;
  try{
    if(a==='compartir'){
      if(!confirm('Lo verá todo el equipo, con tu nombre. ¿Compartir?'))return;
      guardando=true;toast('Compartiendo…');
      if(m.url){const g=await api('/contents/'+rutaFoto(v));if(!g.ok)throw fail(g);const b=await api('/git/blobs/'+(await g.json()).sha);if(!b.ok)throw fail(b);await sube(gapi,compartido(v)+'.jpg',(await b.json()).content.replace(/\n/g,''))}
      await gwrite(compartido(v)+'.json',{nombre:nombre(),fecha:m.fecha,texto:m.texto});
      await cambiaLista(l=>l.map(x=>x.id===v?{...x,comunidad:true}:x));
    }else if(a==='ocultar'){
      guardando=true;await quitaDeComunidad(v);await cambiaLista(l=>l.map(x=>x.id===v?{...x,comunidad:false}:x));
    }else if(a==='borrar'){
      if(!confirm('¿Borrar este recuerdo?'))return;
      guardando=true;if(m.comunidad)await quitaDeComunidad(v);
      await borraArchivo(api,rutaFoto(v));await cambiaLista(l=>l.filter(x=>x.id!==v));
    }
    await cargaRecuerdos();render();toast('Hecho');
  }catch(x){toast('No se ha podido: '+x.message)}
  guardando=false;
});
