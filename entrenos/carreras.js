// Carreras: plan por parciales, cronómetro de competición, resultados y comparación.
// Todo se guarda en entrenos/carreras.json (privado). Al equipo solo va lo que se comparta con el botón.
// Los tiempos por estación son un reparto orientativo: se escalan al objetivo y cada uno puede cambiarlos.
const HYROX_EST=[['ski','SkiErg 1000 m'],['push','Trineo empuje 50 m'],['pull','Trineo arrastre 50 m'],['bbj','Burpee broad jump 80 m'],['row','Remo 1000 m'],['farm','Farmers 200 m'],['lunge','Zancadas 100 m'],['wall','Wall balls 100']];
const con=(l,t)=>l.map(([k,n],i)=>[k,n,t[i]]);
const CARRERAS={
  dobles:{n:'Hyrox dobles',m:1000,goal:4200,run:285,rox:260,est:con(HYROX_EST,[240,150,200,205,250,105,185,250])},
  hyrox:{n:'Hyrox individual',m:1000,goal:4800,run:290,rox:400,est:con(HYROX_EST,[270,165,270,280,285,120,280,340])},
  heart:{n:'Heart Fit',m:500,goal:2400,run:135,rox:80,despues:true,est:[['row','Remo 1000 m',220],['over','30 burpees over line',110],['snatch','40 snatch alternos',110],['lunge','Zancadas 80 m overhead',150],['ski','SkiErg 1000 m',230],['step','50 step-up',140],['wall','75 wall balls',190],['situp','50 sit-up con disco',120]]},
  liga:{n:'Liga Híbrida',m:500,goal:2520,run:145,rox:80,est:[['wall','80 wall balls',230],['row','Remo 60 cal',190],['farm','Farmers 80 m',50],['pull','Arrastre con anillas 80 m',130],['lunge','Zancadas 80 m',150],['ski','SkiErg 60 cal',220],['bbj','Burpees y cajón 50 m',190],['extra','Estación sorpresa',150]]}
};
const CARR0=()=>({tipo:'',planes:{},res:[],ses:[]});
let carrTab='plan', carrVer=null, carrCon='plan', carrNueva=null, carrEq=null;
const RUNS=['r1','r2','r3','r4','r5','r6','r7','r8'];
const suma=t=>Object.values(t).reduce((a,b)=>a+b,0);
const carrTipo=()=>CARRERAS[S.carr.tipo]?S.carr.tipo:carrDe(events().find(e=>e.d>=today())?.n||'');
const carrDe=n=>/heart|hfc/i.test(n)?'heart':/liga|h[ií]brida/i.test(n)?'liga':/hyrox/i.test(n)&&!/doble|double/i.test(n)?'hyrox':'dobles';
const carrProx=k=>events().find(e=>e.d>=today()&&(carrDe(e.n)===k||(/^(hyrox|dobles)$/.test(k)&&/hyrox/i.test(e.n))));

/* ---------- plan ---------- */
// objetivo por tramo {run, rox, estaciones}: lo que fijes se respeta y el resto se escala hasta cuadrar con el total
function carrPlan(k){
  const C=CARRERAS[k],P=S.carr.planes[k]||{},fijo=P.seg||{},H=k==='dobles'&&S.plan.hyrox;
  const base={run:C.run,rox:C.rox};C.est.forEach(([e,,s])=>base[e]=s);
  if(H)for(const g of H.segments)if(g.k in base)base[g.k]=g.target/(g.mult||1);
  const goal=P.goal||(H?H.goal:C.goal),v=x=>x==='run'?8:1,ks=Object.keys(base);
  const usado=ks.filter(x=>fijo[x]).reduce((a,x)=>a+fijo[x]*v(x),0),libre=ks.filter(x=>!fijo[x]).reduce((a,x)=>a+base[x]*v(x),0);
  const f=libre&&goal>usado?(goal-usado)/libre:1,t={};
  for(const x of ks)t[x]=fijo[x]||Math.round(base[x]*f);
  const total=()=>ks.reduce((a,x)=>a+t[x]*v(x),0),aj=ks.find(x=>x!=='run'&&!fijo[x]);
  if(aj&&goal>usado&&libre)t[aj]+=goal-total();
  return {goal,t,fijo,total:total()};
}
// orden real de la prueba, 16 tramos
function carrOrden(k){
  const C=CARRERAS[k];
  return C.est.flatMap(([e,n],i)=>{const r=['r'+(i+1),'Carrera '+(i+1)+' · '+C.m+' m'],s=[e,n];return C.despues?[s,r]:[r,s]});
}
// parciales del plan con el mismo formato que un resultado; sin "rox", la transición va dentro de cada carrera
function planComo(k,p,conRox){
  const t={};carrOrden(k).forEach(([x])=>t[x]=x[0]==='r'&&RUNS.includes(x)?p.t.run+(conRox?0:Math.floor(p.t.rox/8)+(+x[1]<=p.t.rox%8?1:0)):p.t[x]);
  if(conRox)t.rox=p.t.rox;
  return t;
}
const sinRox=t=>{if(!t.rox)return t;const o={...t};delete o.rox;for(const r of RUNS)if(o[r])o[r]+=t.rox/8;return o};
const completa=(k,t)=>carrOrden(k).every(([x])=>t[x]);
const signo=d=>{d=Math.round(d);return d===0?'0:00':(d>0?'+':'−')+hms(Math.abs(d))};
const delta=d=>`<span class="dif ${Math.round(d)>0?'mal':Math.round(d)<0?'bien':''}">${signo(d)}</span>`;

function vCarreras(){
  const k=carrTipo();
  if(carrNueva)return vCarrNueva();
  if(carrVer)return vCarrRes();
  return `<select id="carr-tipo" class="prueba" aria-label="Prueba">${Object.entries(CARRERAS).map(([x,c])=>`<option value="${x}"${x===k?' selected':''}>${c.n}</option>`).join('')}</select>
  <div class="seg">${[['plan','Plan'],['res','Resultados'],['fuerte','Puntos débiles']].map(([x,n])=>`<button data-c="sub" data-v="${x}" aria-pressed="${carrTab===x}">${n}</button>`).join('')}</div>`+(carrTab==='res'?vCarrLista(k):carrTab==='fuerte'?vCarrFuerte(k):vCarrPlan(k));
}
function vCarrPlan(k){
  const C=CARRERAS[k],p=carrPlan(k),ev=carrProx(k),dif=p.total-p.goal;
  const fila=(x,n,nota)=>`<div class="seg-row"><div><b>${n}</b>${nota?`<div class="sub">${nota}</div>`:''}</div><input type="text" inputmode="numeric" class="${p.fijo[x]?'fijo':''}" data-seg="${x}" value="${hms(p.t[x])}" aria-label="${n}"></div>`;
  return `<div class="card"><div class="khead"><span>Tiempo objetivo</span>${ev?`<span class="tag">Quedan ${Math.round((pd(ev.d)-pd(today()))/864e5)} días</span>`:''}</div>
  <input type="text" inputmode="numeric" id="carr-goal" class="meta" value="${hms(p.goal)}" aria-label="Tiempo objetivo">
  <div class="tiles"><div><span>Ritmo</span><b>${ritmo(C.m,p.t.run)} /km</b></div><div><span>Estaciones</span><b>${hms(C.est.reduce((a,[e])=>a+p.t[e],0))}</b></div><div><span>Transiciones</span><b>${hms(p.t.rox)}</b></div></div>
  ${Math.abs(dif)>5?`<div class="sub" style="margin-top:12px;color:var(--warn)">Con los tiempos que has fijado salen ${hms(p.total)}, ${hms(Math.abs(dif))} ${dif>0?'por encima':'por debajo'} del objetivo.</div>`:''}
  <button class="btn" data-c="salida" style="margin-top:16px">Ir a la salida</button></div>
  <details class="card" id="carr-rep"><summary><h3>Reparto por tramos</h3><div class="sub">Cambia uno y el resto se reajusta</div></summary>
  ${fila('run','Cada carrera','8 × '+C.m+' m')}${C.est.map(([e,n])=>fila(e,n)).join('')}${fila('rox','Transiciones','En total')}
  ${Object.keys(p.fijo).length?'<button class="btn ghost" data-c="limpia" style="margin-top:12px">Volver al reparto automático</button>':''}</details>
  ${k==='dobles'&&S.plan.hyrox?`<details class="card" id="carr-marcas"><summary><h3>Marcas sueltas</h3><div class="sub">Lo que tardas en cada parte cuando la entrenas</div></summary>${S.plan.hyrox.segments.map(g=>{const a=S.marks[g.k]||[],u=a[a.length-1];return `<div class="seg-row"><div><b>${esc(g.n)}</b><div class="sub">${u?`Última ${hms(u.s)} (${short(u.d)})`:'Sin marca'}</div></div><input type="text" data-mark="${esc(g.k)}" placeholder="m:ss" aria-label="${esc(g.n)}"></div>`}).join('')}</details>`:''}
  <p class="sub" style="margin:4px 2px 12px">El reparto inicial es orientativo.</p>`;
}

/* ---------- resultados ---------- */
const resDe=k=>S.carr.res.filter(r=>r.tipo===k).sort((a,b)=>b.d.localeCompare(a.d)||b.id-a.id);
function vCarrLista(k){
  const l=resDe(k);
  return (l.map(r=>{const ok=completa(k,r.t),d=ok&&r.plan?suma(r.t)-suma(r.plan):null;
    return `<button class="card tap" data-c="ver" data-v="${r.id}"><div class="row"><div class="grow"><h3>${esc(r.n)}</h3><div class="sub">${short(r.d)} ${r.d.slice(0,4)}</div></div><div class="fin"><b>${ok?hms(suma(r.t)):'Parcial'}</b>${d==null?'':delta(d)}</div></div></button>`}).join('')
    ||'<div class="card empty">Todavía no hay resultados. Se guardan solos al usar el cronómetro de carrera, o puedes apuntarlos a mano.</div>')+'<button class="btn ghost" data-c="nueva">Apuntar un resultado</button>';
}
function vCarrNueva(){
  const k=carrTipo(),N=carrNueva,campo=(x,n)=>`<div class="seg-row"><b>${n}</b><input type="text" inputmode="numeric" data-ct="${x}" value="${N.t[x]?hms(N.t[x]):''}" placeholder="0:00" aria-label="${n}"></div>`;
  return `<div class="top"><button class="back" data-c="cierra">‹ Volver</button></div><h2>Resultado de ${CARRERAS[k].n}</h2>
  <div class="card"><label class="sub">Nombre<input type="text" id="cn-n" maxlength="60" value="${esc(N.n)}"></label><label class="sub" style="display:block;margin-top:12px">Fecha<input type="date" id="cn-d" value="${esc(N.d)}"></label></div>
  <div class="card">${carrOrden(k).map(([x,n])=>campo(x,n)).join('')}${campo('rox','Transiciones (en total)')}</div>
  <p class="sub" style="margin:0 2px 12px">Escribe solo los números: 524 es 5:24. Si no tienes las transiciones aparte, déjalas vacías.</p>
  <button class="btn" data-c="guarda">Guardar</button>`;
}
function vCarrRes(){
  const r=S.carr.res.find(x=>x.id===carrVer);if(!r){carrVer=null;return vCarreras()}
  const k=r.tipo,prev=resDe(k).filter(x=>x.id!==r.id&&x.d<=r.d)[0];
  const deEq=r.sh&&carrEq?carrEq.filter(p=>p.id!==cfg().repo).flatMap(p=>(p.carreras||[]).filter(c=>c.tipo===k).map(c=>({v:p.id+'|'+c.id,n:`${p.nombre} · ${/^\d{4}-\d\d-\d\d$/.test(c.d)?short(c.d):''}`,t:carrLimpia(c.t)}))):[];
  const ops=[r.plan&&{v:'plan',n:'Tu plan',t:r.plan},prev&&{v:'prev',n:`Tu carrera anterior (${short(prev.d)})`,t:prev.t},...deEq].filter(Boolean);
  const o=ops.find(x=>x.v===carrCon)||ops[0];
  let a=r.t,b=o?.t;if(b&&(!a.rox||!b.rox)){a=sinRox(a);b=sinRox(b)}
  const filas=[...carrOrden(k),['rox','Transiciones']].filter(([x])=>a[x]).map(([x,n])=>({n,s:a[x],d:b?.[x]?a[x]-b[x]:null}));
  const ds=filas.filter(f=>f.d!=null),tope=Math.max(1,...ds.map(f=>Math.abs(f.d))),tot=ds.reduce((s,f)=>s+f.d,0),ok=completa(k,r.t);
  const mejor=ds.filter(f=>f.d<=-1).sort((x,y)=>x.d-y.d).slice(0,3),peor=ds.filter(f=>f.d>=1).sort((x,y)=>y.d-x.d).slice(0,3);
  const lista=(t,l)=>l.length?`<div class="card"><h3>${t}</h3><ul class="lines">${l.map(f=>`<li><div class="row"><span class="grow">${esc(f.n)}</span>${delta(f.d)}</div></li>`).join('')}</ul></div>`:'';
  return `<div class="top"><button class="back" data-c="cierra">‹ Volver</button></div>
  <div class="card"><div class="sub">${CARRERAS[k].n} · ${short(r.d)} ${r.d.slice(0,4)}</div><h3>${esc(r.n)}</h3><div class="knum">${ok?hms(suma(r.t)):'Parcial'}${o&&ds.length?`<small>${delta(tot)}</small>`:''}</div>
  ${ops.length?`<label class="sub" style="display:block;margin-top:12px">Comparar con<select id="carr-con">${ops.map(x=>`<option value="${esc(x.v)}"${x===o?' selected':''}>${esc(x.n)}</option>`).join('')}</select></label>`:''}</div>
  ${lista('Donde ganaste tiempo',mejor)}${lista('Donde lo perdiste',peor)}
  <div class="card"><h3>Parciales</h3><div class="par">${filas.map(f=>`<div><span>${esc(f.n)}</span><b>${hms(f.s)}</b>${f.d==null?'<i></i>':delta(f.d)}${f.d==null?'':`<u><s class="${f.d>0?'mal':'bien'}" style="width:${(Math.abs(f.d)/tope*50).toFixed(1)}%"></s></u>`}</div>`).join('')}</div></div>
  <button class="btn" data-st="res">Crear sticker</button>
  <div class="dos">${equipoOk?`<button class="btn ghost" data-c="comp">${r.sh?'Dejar de compartir':'Compartir'}</button>`:''}<button class="btn ghost" data-c="borra">Borrar</button></div>
  ${equipoOk&&!r.sh?'<p class="sub" style="margin:12px 2px">Para compararte con otro, los dos tenéis que haber compartido una carrera del mismo tipo.</p>':''}`;
}
// lo que llega del equipo lo escribe otra persona: solo se aceptan tramos conocidos con segundos razonables
const carrLimpia=t=>Object.fromEntries(Object.entries(t&&typeof t==='object'?t:{}).filter(([k,v])=>/^[a-z0-9]{2,6}$/.test(k)&&Number.isFinite(v)&&v>0&&v<36000));

/* ---------- fuertes y débiles ---------- */
function vCarrFuerte(k){
  const C=CARRERAS[k],p=carrPlan(k),r=resDe(k)[0];let l=[],de='';
  if(r){
    const run=RUNS.map(x=>sinRox(r.t)[x]).filter(Boolean),t=planComo(k,p,false);
    if(run.length)l.push(['Carrera',run.reduce((a,b)=>a+b,0)/run.length,t.r1]);
    C.est.forEach(([e,n])=>r.t[e]&&l.push([n,r.t[e],p.t[e]]));de=`${r.n}, ${short(r.d)}`;
  }else if(k==='dobles'){
    [['run','Carrera'],...C.est].forEach(([e,n])=>{const a=S.marks[e];if(a?.length)l.push([n,a[a.length-1].s,p.t[e]])});de='tus marcas sueltas';
  }
  if(!l.length)return '<div class="card empty">Hace falta un resultado para saber dónde se te va el tiempo. Usa el cronómetro de carrera en un simulacro o apunta uno a mano.</div>';
  l=l.map(([n,s,o])=>({n,s,o,pc:(s/o-1)*100})).sort((a,b)=>b.pc-a.pc);
  const tope=Math.max(10,...l.map(x=>Math.abs(x.pc))),peor=l.filter(x=>x.pc>=1).slice(0,2);
  return `<div class="card"><h3>${peor.length?'Trabaja primero: '+esc(peor.map(x=>x.n).join(' y ')):'Vas en tu objetivo en todo'}</h3><div class="sub" style="margin-top:4px">Comparado con tu objetivo de ${hms(p.goal)}. Datos de ${esc(de)}.</div>
  <div class="par" style="margin-top:14px">${l.map(x=>`<div><span>${esc(x.n)}</span><b>${hms(x.s)}</b><span class="dif ${x.pc>=1?'mal':x.pc<=-1?'bien':''}">${Math.abs(x.pc)<1?'igual':(x.pc>0?'+':'−')+Math.round(Math.abs(x.pc))+' %'}</span><u><s class="${x.pc>0?'mal':'bien'}" style="width:${(Math.abs(x.pc)/tope*50).toFixed(1)}%"></s></u></div>`).join('')}</div>
  <div class="ejes sub"><span>Más rápido</span><span>Más lento</span></div></div>`;
}

/* ---------- cronómetro de carrera ---------- */
// se guarda en el móvil a cada toque: si se cierra la app a mitad de carrera, sigue donde iba
function salidaEstado(){
  const s=S.salida,o=carrOrden(s.tipo),i=s.laps.length,seg=s.t0?(Date.now()-s.t0)/1000:0,ant=s.laps[i-1]||0;
  let meta=0;for(let j=0;j<=i&&j<16;j++)meta+=s.plan[o[j][0]];
  const antes=meta-(s.plan[o[i]?.[0]]||0),d=Math.max(i?ant-antes:0,seg-meta);
  return {s,o,i,seg,tramo:seg-ant,obj:s.plan[o[i]?.[0]],d};
}
function vSalida(){
  const {s,o,i,obj}=salidaEstado(),n=x=>esc(o[x][1]);
  return `<div class="top"><button class="back" data-c="fuera">‹ ${s.t0?'Abandonar':'Volver'}</button><span class="sub">${CARRERAS[s.tipo].n} · ${hms(suma(s.plan))}</span></div>
  <div class="card salida"><div class="sub">${s.t0?`Tramo ${i+1} de 16`:'Empiezas con'}</div><h1>${n(i)}</h1><div class="clock" id="sa-t">0:00</div><div class="sub">Objetivo ${hms(obj)}</div>
  <div class="tiles"><div><span>Total</span><b id="sa-tot">0:00</b></div><div><span id="sa-dn">Frente al plan</span><b id="sa-d">0:00</b></div></div></div>
  <button class="btn gordo" data-c="${s.t0?'vuelta':'sale'}">${!s.t0?'Empezar':i===15?'Meta':'Siguiente: '+n(i+1)}</button>
  ${i?'<button class="btn ghost" data-c="atras" style="margin-top:10px">Deshacer el último toque</button>':''}
  ${s.t0?'':'<p class="sub" style="margin:14px 2px">Toca al empezar y al acabar cada estación. La transición cuenta dentro de la carrera.</p>'}`;
}
setInterval(()=>{
  const c=document.querySelector('#sa-t');if(!c||!S.salida?.t0)return;
  const {seg,tramo,d}=salidaEstado(),r=Math.round(d);
  c.textContent=clock(tramo);$('#sa-tot').textContent=hms(Math.floor(seg));
  $('#sa-dn').textContent=r>0?'Por detrás':r<0?'Por delante':'Frente al plan';$('#sa-d').textContent=hms(Math.abs(r));$('#sa-d').className=r>0?'mal':r<0?'bien':'';
},250);
function salidaFin(){
  const s=S.salida,t={};carrOrden(s.tipo).forEach(([x],i)=>t[x]=Math.max(1,Math.round(s.laps[i]-(s.laps[i-1]||0))));
  const ev=events().find(e=>e.d===today()),r={id:Date.now(),d:today(),tipo:s.tipo,n:ev?ev.n:'Simulacro',t,plan:s.plan};
  S.carr.res.push(r);delete S.salida;tab='prog';pTab='carr';carrTab='res';carrVer=r.id;carrCon='plan';wake(false);carrGuarda('Carrera guardada');scrollTo(0,0);
}

/* ---------- guardar y compartir ---------- */
async function carrGuarda(txt,equipo){
  S.carrPending=Date.now();save();const y=scrollY;render();scrollTo(0,y);
  if(equipo&&equipoOk){
    try{
      if(!nombre()){const n=(prompt('¿Con qué nombre te verá el equipo?')||'').trim();if(!n)throw new Error('falta tu nombre');await guardaPerfil(p=>p.nombre=n)}
      const car=S.carr.res.filter(r=>r.sh).map(({id,d,tipo,t})=>({id,d,tipo,t})),ses=S.carr.ses;
      await gwrite(`compartido/${cfg().repo}.json`,car.length||ses.length?{nombre:nombre(),carreras:car,sesiones:ses}:null);
      if(car.length)await carrCargaEq(true);
    }catch(x){toast('Guardado en tu móvil, pero no ha llegado al equipo: '+x.message);await flush();return false}
  }
  await flush();if(txt)toast(txt);return true;
}
async function compartidos(){
  const r=await gapi('/contents/compartido');if(!r.ok)return [];
  return Promise.all((await r.json()).filter(f=>f.name.endsWith('.json')).map(async f=>({id:f.name.slice(0,-5),...(await gread('compartido/'+f.name))?.data})));
}
async function carrCargaEq(ya){
  if(!equipoOk||(carrEq&&!ya))return;
  carrEq=await compartidos();if(carrVer){const y=scrollY;render();scrollTo(0,y)}
}

/* ---------- toques ---------- */
const digitos=v=>{const d=v.replace(/\D/g,'').slice(0,5);return d.length>4?d.slice(0,-4)+':'+d.slice(-4,-2)+':'+d.slice(-2):d.length>2?d.slice(0,-2)+':'+d.slice(-2):d};
const aSeg=v=>{const p=digitos(v).split(':').map(Number);return p.slice(1).some(x=>x>59)?0:p.reduce((a,b)=>a*60+b,0)};
document.addEventListener('input',e=>{if(e.target.matches('[data-seg],[data-ct],#carr-goal'))e.target.value=digitos(e.target.value);
  if(carrNueva){if(e.target.dataset.ct)carrNueva.t[e.target.dataset.ct]=aSeg(e.target.value);if(e.target.id==='cn-n')carrNueva.n=e.target.value;if(e.target.id==='cn-d')carrNueva.d=e.target.value}});
document.addEventListener('change',e=>{
  const t=e.target,k=()=>carrTipo(),abre=()=>{const d=$('#carr-rep');if(d)d.open=true};
  if(t.id==='carr-goal'){const v=aSeg(t.value);if(v<600){toast('Escribe el tiempo entero, por ejemplo 1:05:00');render();return}const P=(S.carr.planes[k()]??={});P.goal=v;carrGuarda()}
  else if(t.dataset.seg){const P=(S.carr.planes[k()]??={}),v=aSeg(t.value);P.goal??=carrPlan(k()).goal;P.seg??={};if(v)P.seg[t.dataset.seg]=v;else delete P.seg[t.dataset.seg];carrGuarda();abre()}
  else if(t.id==='carr-tipo'){S.carr.tipo=t.value;save();const y=scrollY;render();scrollTo(0,y)}
  else if(t.id==='carr-con'){carrCon=t.value;const y=scrollY;render();scrollTo(0,y)}
});
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-c]');if(!t)return;const a=t.dataset.c,v=t.dataset.v,pinta=()=>{render();scrollTo(0,0)},r=S.carr.res.find(x=>x.id===carrVer);
  if(a==='dia'){actDia=null;const y=scrollY;render();scrollTo(0,y)}
  else if(a==='mas'){actN+=10;const y=scrollY;render();scrollTo(0,y)}
  else if(a==='ses')actComparte(t.dataset.d,v);
  else if(a==='sub'){carrTab=v;const y=scrollY;render();scrollTo(0,y)}
  else if(a==='limpia'){const k=carrTipo();delete S.carr.planes[k].seg;carrGuarda()}
  else if(a==='ver'){carrVer=+v;carrCon='plan';pinta();carrCargaEq().catch(()=>{})}
  else if(a==='nueva'){carrNueva={n:carrProx(carrTipo())?.n&&carrProx(carrTipo()).d===today()?carrProx(carrTipo()).n:CARRERAS[carrTipo()].n,d:today(),t:{}};pinta()}
  else if(a==='cierra'){carrNueva=carrVer=null;pinta()}
  else if(a==='guarda'){
    const k=carrTipo(),N=carrNueva,T=Object.fromEntries(Object.entries(N.t).filter(([,s])=>s>0));
    if(!N.d||N.d>today()){toast('Revisa la fecha');return}
    if(!Object.keys(T).some(x=>x!=='rox')){toast('Pon al menos un parcial');return}
    const x={id:Date.now(),d:N.d,tipo:k,n:N.n.trim()||CARRERAS[k].n,t:T,plan:planComo(k,carrPlan(k),!!T.rox)};
    S.carr.res.push(x);carrNueva=null;carrVer=x.id;carrCon='plan';carrGuarda('Resultado guardado');scrollTo(0,0)}
  else if(a==='borra'&&r){if(!confirm('¿Borrar este resultado?'))return;S.carr.res=S.carr.res.filter(x=>x!==r);carrVer=null;carrGuarda('Borrado',!!r.sh)}
  else if(a==='comp'&&r){
    if(!r.sh&&!confirm('El equipo verá tu nombre, la fecha y los parciales de esta carrera. ¿Compartir?'))return;
    r.sh=!r.sh;carrGuarda(r.sh?'Compartida con el equipo':'Ya no se comparte',true)}
  else if(a==='salida'){const k=carrTipo();S.salida={tipo:k,t0:0,laps:[],plan:planComo(k,carrPlan(k),false)};save();tab='salida';pinta()}
  else if(a==='sale'){S.salida.t0=Date.now();save();wake(true);pinta()}
  else if(a==='vuelta'){const s=S.salida,x=(Date.now()-s.t0)/1000;if(x-(s.laps[s.laps.length-1]||0)<2)return;s.laps.push(x);if(s.laps.length===16){salidaFin();return}save();render()}
  else if(a==='atras'){S.salida.laps.pop();save();render()}
  else if(a==='fuera'){if(S.salida.t0&&!confirm('Se perderán los tiempos de esta carrera. ¿Salir?'))return;delete S.salida;save();wake(false);tab='prog';pTab='carr';carrTab='plan';pinta()}
});
