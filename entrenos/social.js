// Ánimos con nombre, récords, mensajes al entrenador y muro del equipo (solo cuentas de atleta).
// El muro usa un repositorio común; en él solo se publica nombre, sesiones hechas y, si se apunta, km.
const GRUPO='entrenos-grupo';
let MENSAJES=[], equipoOk=false, EQUIPO=null;
const nombre=()=>PERFIL.nombre.trim().split(/\s+/)[0]||cfg()?.acceso||'';
const alAzar=a=>a[Math.floor(Math.random()*a.length)];

/* ---------- ánimos, racha y récords ---------- */
function racha(){
  const hechas=new Set(Object.values(S.logs).filter(l=>l.done&&l.date).map(l=>monday(l.date)));
  let w=monday(today()),n=hechas.has(w)?1:0;
  for(;;){w=iso(addD(pd(w),-7));if(!hechas.has(w))return n;n++}
}
function saludo(){
  const t=today(),lunes=monday(t),sem=sessions().filter(s=>monday(s.date)===lunes),ok=sem.filter(s=>S.logs[s.id]?.done).length;
  const hoy=sem.filter(s=>s.date===t),ev=events().find(e=>e.d>=t),r=racha(),n=nombre();
  const frase=hoy.length&&hoy.every(s=>S.logs[s.id]?.done)?`Hecho por hoy, ${n}. Buen trabajo.`
    :hoy.length?`Vamos, ${n}. Hoy toca ${hoy[0].kind.toLowerCase()}.`
    :`${n}, hoy no tienes sesión. Descansar también entrena.`;
  const datos=[sem.length?(ok===sem.length?`Semana completa: ${ok} de ${sem.length}`:`Llevas ${ok} de ${sem.length} esta semana`):'',r>1?`${r} semanas seguidas entrenando`:'',ev?`${Math.round((pd(ev.d)-pd(t))/864e5)} días para ${ev.n}`:''].filter(Boolean);
  const nuevas=respuestasNuevas();
  return `<div class="card"><h3>${esc(frase)}</h3>${datos.length?`<div class="sub" style="margin-top:4px">${esc(datos.join(' · '))}</div>`:''}
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn ghost" style="margin:0" data-s="logros">Logros</button><button class="btn ghost" style="margin:0" data-r="abrir">Recuerdos</button><button class="btn ghost" style="margin:0" data-s="msg">Mensajes${nuevas?' ('+nuevas+')':''}</button>${equipoOk?'<button class="btn ghost" style="margin:0" data-s="equipo">Equipo</button>':''}</div></div>`+(pd(t).getDay()===0?vResumen():'');
}
// resumen de la semana: sale solo los domingos y está siempre en Logros
function vResumen(){
  const r=exResumen(sessions(),S.logs,PERFIL.marcas,monday(today()));
  return `<div class="card"><h3>Tu semana, ${esc(nombre())}</h3><div class="knum">${r.hechas}<small>de ${r.total} sesiones</small></div>
  <div class="sub">${[r.rpe?'Esfuerzo medio '+r.rpe:'',r.records.length?'Récords: '+r.records.map(m=>esc(m.nombre+' '+m.valor)).join(', '):''].filter(Boolean).join(' · ')}</div>
  ${r.proxima.length?`<h2>La semana que viene</h2>${r.proxima.map(s=>`<div class="sub">${short(s.date)} · ${esc(s.title)}</div>`).join('')}`:''}</div>`;
}
function vLogros(){
  const l=exLogros(sessions(),S.logs,PERFIL.marcas);
  return `<button class="back" data-s="hoy">‹ Volver</button><h1>Logros</h1>${vResumen()}
  <div class="card">${l.map(x=>`<div class="row" style="margin-bottom:8px"><span class="grow" style="opacity:${x.ok?1:.6}">${x.ok?'★':'☆'} ${x.t}</span><span class="tag${x.ok?' done':''}">${x.ok?'Conseguido':x.v+' de '+x.m}</span></div>`).join('')}</div>
  <h2>Tus gráficas</h2>${exGraficas(PERFIL.marcas)||'<div class="card sub">Apunta marcas o tu peso en Perfil para ver la evolución.</div>'}`;
}
function banner(texto){
  document.querySelectorAll('.toast').forEach(e=>e.remove());
  const e=document.createElement('div');e.className='toast';e.style.whiteSpace='pre-line';e.textContent=texto;document.body.appendChild(e);setTimeout(()=>e.remove(),5000);
}
// récords de fuerza: el mayor peso marcado hoy frente a todo lo anterior
function recordsDe(id){
  const l=S.logs[id],out=[],top=a=>Math.max(0,...a.filter(x=>x&&x.ok).map(x=>kgNum(x.kg)));
  for(const [ex,series] of Object.entries(l?.sets||{})){
    const hoy=top(series),antes=Math.max(0,...history(ex,id).map(h=>top(h.sets)));
    if(antes&&hoy>antes)out.push(`Nueva marca en ${ex}: ${hoy} kg (+${+(hoy-antes).toFixed(2)})`);
  }
  return out;
}
function celebra(id){
  if(!esAtleta())return;
  const l=S.logs[id],n=nombre();if(!l)return;
  if(l.skipped){banner(`Sin problema, ${n}. La siguiente cuenta.`);return}
  if(!l.done)return;
  const base=l.rpe>=8?[`Sesión dura y dentro, ${n}. Ahora a recuperar.`,`Eso ha costado, ${n}. Bien peleado.`]:[`Bien hecho, ${n}.`,`Una más, ${n}. Sigue así.`,`Así se construye, ${n}.`];
  banner([alAzar(base),...recordsDe(id)].join('\n'));
  publica().catch(()=>{});
}
const enSegundos=v=>{const m=/^\s*(?:(\d+):)?(\d+):(\d+)/.exec(v);return m?(+(m[1]||0))*3600+ +m[2]*60+ +m[3]:NaN};
// mensaje si la marca apuntada mejora las anteriores del mismo ejercicio
function marcaRecord(m){
  if(!/^(Peso \(kg\)|Ritmo|Tiempo)/.test(m.tipo))return '';
  const menor=!m.tipo.startsWith('Peso'),num=v=>menor?enSegundos(v):kgNum(v);
  const antes=PERFIL.marcas.filter(x=>x.tipo===m.tipo&&x.nombre.toLowerCase()===m.nombre.toLowerCase()).map(x=>num(x.valor)).filter(x=>x>0);
  const v=num(m.valor);
  return antes.length&&v>0&&(menor?v<Math.min(...antes):v>Math.max(...antes))?`Nueva marca, ${nombre()}: ${m.nombre} ${m.valor}`:'';
}

/* ---------- mensajes ---------- */
const TEMAS=['Entreno','Dieta','App'];
const visto=()=>+localStorage.getItem('msg-visto')||0;
const respuestasNuevas=()=>MENSAJES.filter(m=>m.respuesta&&m.fechaResp>visto()).length;
async function loadSocial(){
  MENSAJES=(await readJson('entrenos/mensajes.json'))?.data||[];
  await hayEquipo();
}
async function hayEquipo(){const r=await gapi('');return equipoOk=r.ok&&(await r.json()).private===true}
function vMensajes(){
  return `<div class="top"><button class="back" data-s="hoy">‹ Volver</button></div><h1>Mensajes</h1>
  <form class="card" id="f-msg"><label>Sobre<select id="ms-t">${TEMAS.map(t=>`<option>${t}</option>`).join('')}</select></label><label>Mensaje<textarea id="ms-x" rows="4" maxlength="1500" required placeholder="Una sugerencia, algo que cambiar del entreno o la dieta…"></textarea></label><button class="btn" type="submit">Enviar</button></form>
  ${[...MENSAJES].reverse().map(m=>`<div class="card"><div class="sub">${esc(m.tema)} · ${short(m.fecha)}</div><p style="white-space:pre-line">${esc(m.texto)}</p>${m.respuesta?`<p style="margin-top:8px;white-space:pre-line"><b>Respuesta:</b> ${esc(m.respuesta)}</p>`:'<div class="sub" style="margin-top:6px">Sin respuesta todavía</div>'}</div>`).join('')}`;
}
async function enviaMensaje(){
  const texto=$('#ms-x').value.trim(),tema=$('#ms-t').value;if(!texto)return;
  try{
    toast('Enviando…');
    const l=(await readJson('entrenos/mensajes.json'))?.data||[];
    l.push({id:Date.now(),fecha:today(),tema,texto});
    await writeJson('entrenos/mensajes.json',l);
    MENSAJES=l;render();toast('Enviado. Lo verá al abrir su panel');
  }catch(x){toast('No se ha enviado: '+x.message)}
}

// en tu propio modo (sin acceso de atleta) no hay saludo: solo las entradas a recuerdos y equipo
function accesos(){
  return `<div class="card"><div style="display:grid;grid-template-columns:${equipoOk?'1fr 1fr':'1fr'};gap:8px"><button class="btn ghost" style="margin:0" data-r="abrir">Recuerdos</button>${equipoOk?'<button class="btn ghost" style="margin:0" data-s="equipo">Equipo</button>':''}</div></div>`;
}

/* ---------- muro del equipo ---------- */
function gapi(path,opt){
  const c=cfg();
  return fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${GRUPO}${path}`,{cache:'no-store',...opt,headers:{Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json'}});
}
async function gread(path){
  const r=await gapi('/contents/'+path);if(r.status===404)return null;if(!r.ok)throw fail(r);
  const j=await r.json();return {sha:j.sha,data:JSON.parse(unb64(j.content))};
}
// data null borra el archivo
async function gwrite(path,data){
  for(let k=0;k<2;k++){
    const cur=await gread(path);
    if(data===null&&!cur)return;
    const r=await gapi('/contents/'+path,{method:data===null?'DELETE':'PUT',body:JSON.stringify({message:'equipo: '+path,...(data===null?{}:{content:b64(JSON.stringify(data,null,1))}),...(cur?{sha:cur.sha}:{})})});
    if(r.ok)return;
    if(r.status!==409&&r.status!==422)throw fail(r);
  }
  throw new Error('conflicto al guardar');
}
const miFicha=()=>`participantes/${cfg().repo}.json`;
async function publica(extra){
  if(!equipoOk||!PERFIL.muro)return;
  const t=today(),lunes=monday(t),mes=t.slice(0,7),sem=sessions().filter(s=>monday(s.date)===lunes);
  const antes=(await gread(miFicha()))?.data||{};
  await gwrite(miFicha(),{nombre:nombre(),semana:lunes,hechas:sem.filter(s=>S.logs[s.id]?.done).length,total:sem.length,
    mes,sesionesMes:Object.values(S.logs).filter(l=>l.done&&l.date?.startsWith(mes)).length,km:antes.mes===mes?antes.km||0:0,...extra});
}
async function cargaEquipo(){
  const r=await gapi('/contents/participantes');
  const files=r.ok?(await r.json()).filter(f=>f.name.endsWith('.json')):[];
  const gente=await Promise.all(files.map(async f=>({id:f.name.slice(0,-5),...(await gread('participantes/'+f.name))?.data})));
  const fr=await gapi('/contents/fotos');
  const ult=(fr.ok?await fr.json():[]).map(f=>{const [quien,sesion,n]=f.name.split('__');return {quien,sesion,n,sha:f.sha}}).filter(f=>f.n).sort((a,b)=>b.n.localeCompare(a.n)).slice(0,12);
  const fotos=await Promise.all(ult.map(async f=>({...f,url:await urlDe(gapi,f.sha)})));
  EQUIPO={fotos,gente,comp:await compartidos(),reto:(await gread('reto.json'))?.data||null,animos:(await gread(`animos/${cfg().repo}.json`))?.data||[]};
}
async function abreEquipo(){
  tab='equipo';open=null;EQUIPO=null;render();scrollTo(0,0);
  try{await publica();await cargaEquipo();render()}catch(x){toast('No se puede abrir el equipo: '+x.message)}
}
function vEquipo(){
  const top=`<div class="top"><button class="back" data-s="hoy">‹ Volver</button></div><h1>Equipo</h1>
  <div class="card"><label class="row" style="margin:0"><input type="checkbox" id="eq-on" ${PERFIL.muro?'checked':''}><span class="grow">Participar en el muro. Los demás verán tu nombre, tus sesiones hechas y tus km del reto. Nada de peso, dieta ni salud.</span></label></div>`;
  if(!EQUIPO)return top+'<div class="card empty">Cargando…</div>';
  const {gente,reto,animos,comp}=EQUIPO,fotos=EQUIPO.fotos.filter(f=>!comp.some(p=>p.id===f.quien&&(p.sesiones||[]).some(s=>s.id===f.sesion))),ses=actEquipo(comp,EQUIPO.fotos),t=today(),lunes=monday(t),mes=t.slice(0,7),km=reto?.unidad==='km';
  const lleva=p=>p.mes===mes?(km?p.km||0:p.sesionesMes||0):0,activo=reto&&reto.mes===mes;
  const yo=gente.find(p=>p.id===cfg().repo);
  return top+(activo?`<div class="card"><h3>Reto del mes: ${esc(reto.titulo)}</h3><div class="sub">Juntos: ${+gente.reduce((a,p)=>a+lleva(p),0).toFixed(1)} de ${esc(reto.meta)} ${km?'km':'sesiones'}</div>${km&&PERFIL.muro?`<label style="margin-top:8px">Tus km de este mes<input type="text" inputmode="decimal" id="eq-km" value="${esc(yo?lleva(yo):0)}"></label><button class="btn ghost" data-s="km">Guardar km</button>`:''}</div>`:'')
  +(animos.length?`<div class="card"><h3>Para ti</h3>${animos.slice(-5).reverse().map(a=>`<p><b>${esc(a.de)}</b>: ${esc(a.texto)} <span class="sub">${short(a.fecha)}</span></p>`).join('')}</div>`:'')
  +(fotos.length?`<div class="card"><h3>Fotos del equipo</h3>${fotos.map(f=>`<figure style="margin:12px 0 0"><img src="${f.url}" alt="Foto compartida" style="width:100%;max-height:420px;object-fit:contain;border-radius:16px"><figcaption class="sub">${esc(gente.find(p=>p.id===f.quien)?.nombre||f.quien.replace(/^entrenos-/,''))} · ${/^\d{4}-\d\d-\d\d/.test(f.sesion)?short(f.sesion.slice(0,10)):''}</figcaption></figure>`).join('')}</div>`:'')
  +(gente.length?gente.map(p=>{const s=p.semana===lunes;return `<div class="card"><div class="row"><h3 class="grow">${esc(p.nombre)}</h3><span class="tag ${s&&p.total&&p.hechas>=p.total?'done':''}">${s?`${esc(p.hechas)}/${esc(p.total)} esta semana`:'sin actividad'}</span></div>${activo?`<div class="sub">Reto: ${esc(lleva(p))}</div>`:''}${p.id===cfg().repo?'':`<button class="btn ghost" data-s="vamos" data-v="${esc(p.id)}">¡Vamos!</button>`}</div>`}).join(''):'<div class="card empty">Todavía no participa nadie.</div>')+(ses?'<h2>Entrenos compartidos</h2>'+ses:'');
}
async function mandaAnimo(id){
  try{
    const l=(await gread(`animos/${id}.json`))?.data||[];
    l.push({de:nombre(),fecha:today(),texto:alAzar(['¡Vamos!','A por ello','Que no se diga','Te veo fuerte','Hoy toca, sin excusas'])});
    await gwrite(`animos/${id}.json`,l.slice(-30));toast('Ánimo enviado');
  }catch(x){toast('No se ha enviado: '+x.message)}
}

document.addEventListener('submit',e=>{if(e.target.id==='f-msg'){e.preventDefault();enviaMensaje()}});
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-s]');if(!t||!(esAtleta()||equipoOk||t.dataset.s==='hoy'))return;const a=t.dataset.s;
  if(a==='hoy'){tab=tab==='equipo'&&!esAtleta()?'prog':'hoy';render();scrollTo(0,0)}
  else if(a==='msg'){tab='msg';open=null;localStorage.setItem('msg-visto',Date.now());render();scrollTo(0,0)}
  else if(a==='logros'){tab='logros';open=null;render();scrollTo(0,0)}
  else if(a==='equipo')abreEquipo();
  else if(a==='vamos')mandaAnimo(t.dataset.v);
  else if(a==='km'){const km=kgNum($('#eq-km').value);publica({km}).then(cargaEquipo).then(()=>{render();toast('Guardado')}).catch(x=>toast('No se ha guardado: '+x.message))}
});
document.addEventListener('change',async e=>{
  if(e.target.id!=='eq-on')return;const on=e.target.checked;
  const n=on&&!nombre()?(prompt('¿Con qué nombre te verá el equipo?')||'').trim():'';
  if(on&&!nombre()&&!n){e.target.checked=false;return}
  await guardaPerfil(p=>{p.muro=on;if(n)p.nombre=n},on?'Ya estás en el muro':'Has salido del muro');
  try{if(on)await publica();else await gwrite(miFicha(),null);await cargaEquipo();render()}catch(x){toast('No se ha actualizado: '+x.message)}
});
