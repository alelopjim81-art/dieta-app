// Fotos y capturas de cada entreno. Se guardan en el repositorio privado; solo van al equipo las que se compartan.
const FOTOS={}, fotoUrl=new Map();
let compartidas=null;
const dirFotos=id=>'entrenos/fotos-sesion/'+encodeURIComponent(id);
const nombreComp=(id,n)=>`${cfg().repo}__${id}__${n}`;

// una sola descarga por imagen; "llamar" es api() (lo mío) o gapi() (el equipo)
async function urlDe(llamar,sha){
  if(!fotoUrl.has(sha)){
    const g=await llamar('/git/blobs/'+sha);if(!g.ok)throw fail(g);
    fotoUrl.set(sha,URL.createObjectURL(new Blob([Uint8Array.from(atob((await g.json()).content.replace(/\n/g,'')),c=>c.charCodeAt(0))],{type:'image/jpeg'})));
  }
  return fotoUrl.get(sha);
}
async function cargaFotos(id){
  const r=await api('/contents/'+dirFotos(id));
  const l=r.ok?(await r.json()).filter(f=>f.name.endsWith('.jpg')):[];
  if(r.status!==404&&!r.ok)throw fail(r);
  FOTOS[id]=await Promise.all(l.map(async f=>({n:f.name,sha:f.sha,url:await urlDe(api,f.sha)})));
  if(equipoOk){const c=await gapi('/contents/fotos');compartidas=new Map(c.ok?(await c.json()).map(f=>[f.name,f.sha]):[])}
}
function pintaFotos(id){const c=document.querySelector('#fotos-ses');if(c&&c.dataset.id===id)c.innerHTML=cuerpoFotos(id)}
function cuerpoFotos(id){
  const l=FOTOS[id];
  if(!l)return '<div class="sub">Cargando…</div>';
  return l.map(f=>{const sh=compartidas?.has(nombreComp(id,f.n));return `<div style="margin-bottom:12px"><img src="${f.url}" alt="Foto del entreno" style="width:100%;max-height:420px;object-fit:contain;border-radius:16px">
    <button class="btn" style="margin:6px 0 0" data-f="leer" data-n="${esc(f.n)}">Leer datos de la captura</button><div class="leido" style="margin-top:6px"></div>
    <div class="row" style="margin-top:6px">${equipoOk?`<button class="btn ghost" style="margin:0" data-f="${sh?'ocultar':'compartir'}" data-n="${esc(f.n)}">${sh?'Dejar de compartir':'Compartir al equipo'}</button>`:''}<button class="btn ghost" style="margin:0" data-f="borrar" data-n="${esc(f.n)}">Borrar</button></div></div>`}).join('')
    ||'<div class="sub">Sin fotos todavía.</div>';
}
function fotosCard(s){
  if(!cfg())return '';
  if(!FOTOS[s.id])cargaFotos(s.id).then(()=>pintaFotos(s.id)).catch(x=>toast('No se ven las fotos: '+x.message));
  return `<div class="card"><h3>Fotos y capturas del reloj</h3><div id="fotos-ses" data-id="${esc(s.id)}" style="margin-top:10px">${cuerpoFotos(s.id)}</div>
  <label class="btn ghost" style="margin-top:8px;text-align:center;cursor:pointer">Añadir fotos<input type="file" id="ses-fotos" data-id="${esc(s.id)}" accept="image/*" multiple hidden style="display:none"></label></div>`;
}
// se reduce antes de subir: pesa menos y de paso se quitan los datos ocultos de la foto (ubicación incluida)
async function reduce(file){
  const img=await createImageBitmap(file),k=Math.min(1,1600/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.82).split(',')[1];
}
document.addEventListener('change',async e=>{
  if(e.target.id!=='ses-fotos')return;
  const id=e.target.dataset.id,files=[...e.target.files].slice(0,6);e.target.value='';
  try{
    let i=0;
    for(const f of files){
      toast(`Subiendo ${++i} de ${files.length}…`);
      const r=await api('/contents/'+dirFotos(id)+'/'+Date.now()+'.jpg',{method:'PUT',body:JSON.stringify({message:'entrenos: foto',content:await reduce(f)})});
      if(!r.ok)throw fail(r);
    }
    await cargaFotos(id);pintaFotos(id);
  }catch(x){toast('No se ha subido: '+x.message)}
});
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-f]'),caja=document.querySelector('#fotos-ses');
  if(t?.dataset.f==='rellenar'){rellenar();return}
  if(!t||!t.dataset.n||!caja)return;
  const id=caja.dataset.id,n=t.dataset.n,a=t.dataset.f,f=FOTOS[id]?.find(x=>x.n===n);if(!f)return;
  if(a==='leer'){leerCaptura(f.url,t.nextElementSibling);return}
  const comp=nombreComp(id,n);
  try{
    const quitar=async()=>{
      const sha=compartidas?.get(comp);if(!sha)return;
      const r=await gapi('/contents/fotos/'+encodeURIComponent(comp),{method:'DELETE',body:JSON.stringify({message:'equipo: quitar foto',sha})});
      if(!r.ok&&r.status!==404)throw fail(r);
    };
    if(a==='compartir'){
      if(!confirm('La verá todo el equipo. Comprueba que no salga tu recorrido, dónde vives ni datos que no quieras enseñar. ¿Compartir?'))return;
      const g=await api('/git/blobs/'+f.sha);if(!g.ok)throw fail(g);
      const r=await gapi('/contents/fotos/'+encodeURIComponent(comp),{method:'PUT',body:JSON.stringify({message:'equipo: foto',content:(await g.json()).content.replace(/\n/g,'')})});
      if(!r.ok)throw fail(r);
      toast('Compartida con el equipo');
    }else if(a==='ocultar'){await quitar();toast('Ya no se comparte')}
    else if(a==='borrar'){
      if(!confirm('¿Borrar esta foto?'))return;
      await quitar();
      const r=await api('/contents/'+dirFotos(id)+'/'+encodeURIComponent(n),{method:'DELETE',body:JSON.stringify({message:'entrenos: borrar foto',sha:f.sha})});
      if(!r.ok)throw fail(r);
    }
    await cargaFotos(id);pintaFotos(id);
  }catch(x){toast('No se ha podido: '+x.message)}
});
