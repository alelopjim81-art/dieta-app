// Apartados del atleta: perfil (nombre, fotos, competiciones y marcas) y su banco de entrenos.
// Usa las funciones de index.html. Todo se guarda en el repositorio privado del atleta.
let PERFIL={nombre:'',competiciones:[],marcas:[]}, fotosList=[];
const esAtleta=()=>!!cfg()?.acceso;
const events=()=>[...(S.plan.events||[]),...(PERFIL.competiciones||[])].sort((a,b)=>a.d.localeCompare(b.d));
const TIPOS_MARCA=['Peso (kg)','Ritmo (/km)','Tiempo','Peso corporal (kg)','Otra'];

async function loadPerfil(){
  const p=await readJson('entrenos/perfil.json');
  if(p)PERFIL={nombre:'',competiciones:[],marcas:[],...p.data};
  await listFotos();
}
async function listFotos(){
  const r=await api('/contents/fotos');
  fotosList=r.ok?(await r.json()).filter(f=>/\.(jpe?g|png|webp)$/i.test(f.name)):[];
}
const iniciales=()=>PERFIL.nombre.trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||S.config?.iniciales||'';

// cada cambio se aplica sobre lo que haya en GitHub, para no pisar otro dispositivo
async function guardaPerfil(cambio,ok){
  try{
    toast('Guardando…');
    const cur=(await readJson('entrenos/perfil.json'))?.data||{},p={nombre:'',competiciones:[],marcas:[],...cur};
    cambio(p);
    await writeJson('entrenos/perfil.json',p);
    PERFIL=p;const y=scrollY;render();scrollTo(0,y);toast(ok||'Guardado');
  }catch(x){toast('No se ha guardado: '+x.message)}
}

function vPerfil(){
  const comps=[...(PERFIL.competiciones||[])].sort((a,b)=>a.d.localeCompare(b.d));
  const grupos={};
  for(const m of [...PERFIL.marcas].sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.id-a.id))(grupos[m.tipo+'|'+m.nombre.toLowerCase()]??=[]).push(m);
  const borrar=(k,v)=>`<button type="button" class="back" data-y="${k}" data-v="${esc(v)}" aria-label="Borrar">✕</button>`;
  return `<div class="top"><button class="sync ${sync[0]}" data-a="gh">${syncText()}</button></div><h1>${esc(PERFIL.nombre||'Perfil')}</h1>
  <form class="card" id="f-nombre"><label>Tu nombre<input type="text" id="pf-nombre" value="${esc(PERFIL.nombre)}" maxlength="60"></label><button class="btn" type="submit">Guardar nombre</button></form>
  <h2>Fotos de fondo</h2><div class="card">${fotosList.map((f,i)=>`<div class="row" style="margin-bottom:6px"><span class="grow">Foto ${i+1}</span>${borrar('delfoto',f.name)}</div>`).join('')||'<div class="sub">Sin fotos.</div>'}
  <label class="btn ghost" style="margin-top:8px;text-align:center;cursor:pointer">Añadir fotos<input type="file" id="pf-fotos" accept="image/*" multiple hidden style="display:none"></label></div>
  <h2>Competiciones</h2><div class="card">${comps.map(c=>`<div class="row" style="margin-bottom:6px"><span class="grow"><b>${esc(c.n)}</b><br><span class="sub">${short(c.d)} ${c.d.slice(0,4)}</span></span>${borrar('delcomp',c.d+'|'+c.n)}</div>`).join('')||'<div class="sub">Sin competiciones.</div>'}</div>
  <form class="card" id="f-comp"><label>Competición<input type="text" id="pf-cn" required maxlength="60"></label><label>Fecha<input type="date" id="pf-cd" required></label><button class="btn" type="submit">Añadir competición</button></form>
  <h2>Marcas, pesos y ritmos</h2>
  <form class="card" id="f-marca"><label>Tipo<select id="pf-mt">${TIPOS_MARCA.map(t=>`<option>${t}</option>`).join('')}</select></label><label>Ejercicio o distancia<input type="text" id="pf-mn" required maxlength="60" placeholder="Sentadilla, 5 km, trineo…"></label><label>Valor<input type="text" id="pf-mv" required maxlength="30" placeholder="80 · 4:35 · 21:58"></label><label>Fecha<input type="date" id="pf-mf" value="${today()}" required></label><button class="btn" type="submit">Apuntar</button></form>
  ${Object.values(grupos).map(g=>`<details class="card"><summary><h3>${esc(g[0].nombre)}</h3><div class="sub">${esc(g[0].tipo)} · último: <b>${esc(g[0].valor)}</b> (${short(g[0].fecha)})</div></summary>${g.map(m=>`<div class="row" style="margin-top:6px"><span class="grow">${short(m.fecha)} ${m.fecha.slice(0,4)} · ${esc(m.valor)}</span>${borrar('delmarca',m.id)}</div>`).join('')}</details>`).join('')||'<div class="card empty">Todavía no hay marcas.</div>'}<button class="btn ghost" data-b="ver">Ver la guía de la app</button>`;
}

// entrenos distintos que ha tenido el atleta, para volver a ponerlos el día que quiera
function miBanco(){
  const m=new Map();
  for(const s of [...S.plan.sessions].sort((a,b)=>a.date.localeCompare(b.date))){
    const k=s.title.toLowerCase(),x=m.get(k);m.set(k,{s,n:(x?.n||0)+1});
  }
  return [...m.values()].sort((a,b)=>a.s.title.localeCompare(b.s.title,'es'));
}
function vMyBank(){
  const q=bQ.toLowerCase(),todo=miBanco(),lista=todo.filter(({s})=>!q||JSON.stringify([s.title,s.kind,s.desc||s.blocks]).toLowerCase().includes(q));
  return header('Banco','Tus entrenos, para ponerlos cuando quieras')+`<input type="search" id="bq-mio" placeholder="Buscar" value="${esc(bQ)}" aria-label="Buscar">
  <div id="mio">${cardsMio(lista)}</div>${botonSubir()}`;
}
const cardsMio=lista=>lista.map(({s,n})=>{const i=S.plan.sessions.indexOf(s);return `<details class="card"><summary><h3>${esc(s.title)}</h3><div style="margin-top:4px"><span class="tag">${esc(s.kind)}</span><span class="sub">${n===1?'1 vez':n+' veces'}</span></div></summary>
  ${pdfLines(s).slice(2).map(([k,t])=>k==='h'?`<p style="margin-top:8px"><b>${esc(t)}</b></p>`:`<p>${esc(t)}</p>`).join('')}
  <label style="margin-top:10px">Día<input type="date" id="bk-d${i}" value="${today()}"></label><button class="btn" type="button" data-y="poner" data-v="${i}">Poner en ese día</button></details>`}).join('')||'<div class="card empty">Aún no hay entrenos. Sube un PDF o espera los de tu entrenador.</div>';

async function ponerEntreno(i){
  const s=S.plan.sessions[i],date=$('#bk-d'+i).value;if(!s||!date)return;
  try{
    toast('Guardando…');
    const plan=(await readJson('entrenos/plan.json'))?.data||S.plan;
    let id=date,n=2;while(plan.sessions.some(x=>x.id===id)||S.logs[id])id=date+'-'+n++;
    plan.sessions.push({...JSON.parse(JSON.stringify(s)),id,date,key:false});
    plan.sessions.sort((a,b)=>a.date.localeCompare(b.date));
    await writeJson('entrenos/plan.json',plan);
    S.plan=plan;save();tab='cal';sel=date;month=date.slice(0,7);render();scrollTo(0,0);toast('Entreno puesto el '+short(date));
  }catch(x){toast('No se ha guardado: '+x.message)}
}

async function subirFotos(files){
  try{
    let k=0;
    for(const f of files){
      toast('Subiendo foto '+(++k)+'…');
      const img=await createImageBitmap(f),e=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement('canvas');
      c.width=Math.round(img.width*e);c.height=Math.round(img.height*e);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const r=await api(`/contents/fotos/${Date.now()}.jpg`,{method:'PUT',body:JSON.stringify({message:'entrenos: foto',content:c.toDataURL('image/jpeg',.8).split(',')[1]})});
      if(!r.ok)throw fail(r);
    }
    await listFotos();await loadPhotos();render();toast('Fotos guardadas');
  }catch(x){toast('No se ha subido: '+x.message)}
}
async function borrarFoto(name){
  const f=fotosList.find(f=>f.name===name);if(!f||!confirm('¿Borrar esta foto?'))return;
  try{
    const r=await api('/contents/fotos/'+encodeURIComponent(name),{method:'DELETE',body:JSON.stringify({message:'entrenos: borrar foto',sha:f.sha})});
    if(!r.ok)throw fail(r);
    await listFotos();photos=[];shown='';$('#bg').style.backgroundImage='';await loadPhotos();render();toast('Foto borrada');
  }catch(x){toast('No se ha borrado: '+x.message)}
}

document.addEventListener('submit',e=>{
  const id=e.target.id;if(!['f-nombre','f-comp','f-marca'].includes(id))return;
  e.preventDefault();
  const v=k=>$('#pf-'+k).value.trim();
  if(id==='f-nombre'){const n=v('nombre');guardaPerfil(p=>p.nombre=n)}
  if(id==='f-comp'){const c={d:v('cd'),n:v('cn')};if(c.d&&c.n)guardaPerfil(p=>p.competiciones.push(c),'Competición añadida')}
  if(id==='f-marca'){const m={id:Date.now(),tipo:v('mt'),nombre:v('mn'),valor:v('mv'),fecha:v('mf')};if(m.nombre&&m.valor&&m.fecha){const rec=marcaRecord(m);guardaPerfil(p=>p.marcas.push(m),'Apuntado').then(()=>{if(rec)banner(rec)})}}
});
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-y]');if(!t)return;const a=t.dataset.y,v=t.dataset.v;
  if(a==='poner')ponerEntreno(+v);
  else if(a==='delfoto')borrarFoto(v);
  else if(a==='delcomp'&&confirm('¿Borrar la competición?'))guardaPerfil(p=>p.competiciones=p.competiciones.filter(c=>c.d+'|'+c.n!==v),'Borrada');
  else if(a==='delmarca'&&confirm('¿Borrar la marca?'))guardaPerfil(p=>p.marcas=p.marcas.filter(m=>String(m.id)!==v),'Borrada');
});
document.addEventListener('change',e=>{if(e.target.id==='pf-fotos'&&e.target.files.length)subirFotos([...e.target.files])});
document.addEventListener('input',e=>{
  if(e.target.id!=='bq-mio')return;bQ=e.target.value;
  const q=bQ.toLowerCase();$('#mio').innerHTML=cardsMio(miBanco().filter(({s})=>!q||JSON.stringify([s.title,s.kind,s.desc||s.blocks]).toLowerCase().includes(q)));
});
