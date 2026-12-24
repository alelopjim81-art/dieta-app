// Actividad: mapa de los últimos seis meses y entrenos hechos en tarjetas.
// Junta reloj, historial y registros. Nada sale del repositorio privado salvo lo que se comparta con el botón.
const ACT_SEM=26, ACT_GRUPOS={c:['Carrera','#6b93ff'],f:['Fuerza y box','#f0b03f'],h:['Hyrox','#e5579b'],o:['Otros','#c9d0da']};
let actDia=null, actN=5, actConFoto=null;
const actGrupo=k=>/carrera|run/i.test(k)?'c':/hyrox/i.test(k)?'h':/fuerza|box|workout|weight|crossfit/i.test(k)?'f':'o';
const actCard=x=>actGrupo(x)==='c'?'Carrera':'Entreno';

/* ---------- datos ---------- */
const actReloj=a=>({k:a.tipo,t:actCard(a.tipo),min:a.min,m:a.m>300?a.m:0,fc:a.fc&&Math.round(a.fc),kcal:a.kcal});
function actHist(h){
  const s=h.stats||'',n=re=>{const m=re.exec(s);return m?+m[1].replace(',','.'):0};
  return {k:h.kind,t:h.src==='Intervals'?actCard(h.kind):h.title,min:n(/(\d+) min/),m:n(/([\d.,]+) km/)*1000,fc:n(/FC (\d+)/),kcal:n(/(\d+) kcal/),nota:h.src==='Intervals'?'':h.note||''};
}
function actDias(){
  const d={},t=today(),pon=(f,x)=>(d[f]??=[]).push(x),paseo=x=>/walk|caminar|paseo/i.test(x);
  for(const [f,v] of Object.entries(S.reloj?.dias||{}))for(const a of v.act||[])if(!paseo(a.tipo+(a.nombre||'')))pon(f,actReloj(a));
  const conReloj=new Set(Object.keys(d)),conHist=new Set();
  for(const h of S.hist||[]){
    if(conReloj.has(h.date)||paseo(h.title))continue;conHist.add(h.date);
    const x=actHist(h),igual=(d[h.date]||[]).find(y=>actGrupo(y.k)===actGrupo(x.k)&&(h.src!=='Intervals'||y.src!=='Intervals'));
    x.src=h.src;
    if(!igual)pon(h.date,x);
    else for(const k of ['min','m','fc','kcal','nota'])igual[k]||=x[k];
    if(igual&&h.src!=='Intervals')igual.t=h.title;
  }
  for(const a of S.salud?.act||[])if(!conReloj.has(a.d)&&!conHist.has(a.d)&&!paseo(a.tipo+(a.n||'')))pon(a.d,actReloj(a));
  // la sesión del plan marcada como hecha pone el título y permite abrirla
  for(const s of sessions()){
    if(!S.logs[s.id]?.done||s.date>t)continue;
    const l=d[s.date]||[],x=l.find(y=>!y.id&&actGrupo(y.k)===actGrupo(s.kind))||l.find(y=>!y.id);
    if(x)Object.assign(x,{id:s.id,t:s.title,k:s.kind});else pon(s.date,{id:s.id,t:s.title,k:s.kind});
  }
  return d;
}

/* ---------- mapa ---------- */
const ACT_X=14, ACT_P=12;
const actInicio=()=>iso(addD(pd(monday(today())),-7*(ACT_SEM-1)));
function actMapa(d){
  const ini=actInicio(),t=today(),W=ACT_X+ACT_SEM*ACT_P;let g='',mes='';
  for(let w=0;w<ACT_SEM;w++){
    const lun=addD(pd(ini),7*w);
    for(let r=0;r<7;r++){
      const f=iso(addD(lun,r));if(f>t)continue;
      const cs=[...new Set((d[f]||[]).map(x=>actGrupo(x.k)))].slice(0,2).map(k=>ACT_GRUPOS[k][1]);
      const x=ACT_X+w*ACT_P,y=r*ACT_P,caja=(fill,xx,ww)=>`<rect x="${xx}" y="${y}" width="${ww}" height="10" rx="2.5" fill="${fill}"/>`;
      g+=cs.length===2?caja(cs[0],x,4.6)+caja(cs[1],x+5.4,4.6):caja(cs[0]||'rgba(255,255,255,.09)',x,10);
      if(f===actDia)g+=`<rect x="${x-1}" y="${y-1}" width="12" height="12" rx="3.5" fill="none" stroke="#fff" stroke-width="1.4"/>`;
    }
    const m=lun.getMonth();if(m!==mes&&lun.getDate()<=7&&w<ACT_SEM-1)g+=`<text x="${ACT_X+w*ACT_P}" y="96">${MO[m][0].toUpperCase()+MO[m].slice(1)}</text>`;
    mes=m;
  }
  const letras=['L','','X','','V','','D'].map((l,i)=>l?`<text x="0" y="${i*ACT_P+8}">${l}</text>`:'').join('');
  return `<svg id="act-mapa" viewBox="0 -2 ${W} 101" role="img" aria-label="Días con entreno de los últimos seis meses. Toca un día para ver qué hiciste.">${letras}${g}</svg>`;
}
document.addEventListener('click',e=>{
  const s=e.target.closest('#act-mapa');if(!s)return;
  const b=s.getBoundingClientRect(),k=(ACT_X+ACT_SEM*ACT_P)/b.width,w=Math.floor(((e.clientX-b.left)*k-ACT_X+1)/ACT_P),r=Math.floor(((e.clientY-b.top)*k-1)/ACT_P);
  if(w<0||w>=ACT_SEM||r<0||r>6)return;
  const f=iso(addD(pd(actInicio()),7*w+r));if(f>today())return;
  actDia=actDia===f?null:f;const y=scrollY;render();scrollTo(0,y);
});

/* ---------- tarjetas ---------- */
const actKm=m=>(m/1000).toFixed(2).replace('.',',')+' km';
function actDatos(x){
  const c=[x.min&&['Duración',x.min>=60?Math.floor(x.min/60)+' h '+x.min%60+' min':x.min+' min'],x.m&&['Distancia',actKm(x.m)],
    x.m&&x.min&&actGrupo(x.k)==='c'&&['Ritmo',ritmo(x.m,x.min*60)+' /km'],x.fc&&['Pulso medio',x.fc],x.kcal&&['Calorías',Math.round(x.kcal)]].filter(Boolean);
  const l=c.length>3?c.filter(([n])=>n!=='Calorías').slice(0,3):c;
  return l.length?`<div class="tiles">${l.map(([n,v])=>`<div><span>${n}</span><b>${esc(v)}</b></div>`).join('')}</div>`:'';
}
const actPunto=k=>`<i class="punto" style="background:${ACT_GRUPOS[actGrupo(k)][1]}"></i>`;
const actClave=(f,x)=>x.id||f+'-'+actGrupo(x.k);
function actTarjeta(f,x){
  const id=actClave(f,x),comp=S.carr.ses.some(s=>s.id===id);
  const bot=[x.id&&`<button class="btn ghost" data-a="open" data-id="${esc(x.id)}">Ver entreno</button>`,equipoOk&&`<button class="btn ghost" data-c="ses" data-d="${f}" data-v="${esc(id)}">${comp?'Dejar de compartir':'Compartir'}</button>`].filter(Boolean);
  return `<div class="card act"><div class="sub">${actPunto(x.k)}${DW[pd(f).getDay()]} ${short(f)} · ${ACT_GRUPOS[actGrupo(x.k)][0]}</div><h3>${esc(x.t)}</h3>${actDatos(x)}
  ${x.nota?`<details><summary class="sub">Ver notas</summary><div class="res">${esc(x.nota)}</div></details>`:''}
  ${x.id&&actConFoto?.has(x.id)?`<div class="act-foto" data-foto="${esc(x.id)}"></div>`:''}${bot.length?`<div class="dos">${bot.join('')}</div>`:''}</div>`;
}
function vActividad(){
  const d=actDias(),ini=actInicio(),fs=Object.keys(d).filter(f=>f>=ini).sort().reverse();
  const usados=[...new Set(fs.flatMap(f=>d[f].map(x=>actGrupo(x.k))))];
  const l=(actDia?[actDia]:fs).flatMap(f=>(d[f]||[]).map(x=>[f,x])),ver=actDia?l:l.slice(0,actN);
  setTimeout(actFotos);
  return `<div class="card"><div class="khead"><span>Actividad</span><span class="sub">${fs.length} días en 6 meses</span></div>${actMapa(d)}
  <div class="leyenda">${Object.keys(ACT_GRUPOS).filter(k=>usados.includes(k)).map(k=>`<span>${actPunto(ACT_GRUPOS[k][0])}${ACT_GRUPOS[k][0]}</span>`).join('')}</div></div>
  <div class="cab"><h2>${actDia?`${DW[pd(actDia).getDay()]} ${short(actDia)}`:'Últimos entrenos'}</h2>${actDia?'<button class="back" data-c="dia">Ver todos</button>':equipoOk?'<button class="back" data-s="equipo">Equipo ›</button>':''}</div>
  ${ver.map(([f,x])=>actTarjeta(f,x)).join('')||`<div class="card empty">${actDia?'Ese día no hay entreno.':'Aquí saldrán tus entrenos cuando los marques como hechos.'}</div>`}
  ${!actDia&&l.length>actN?'<button class="btn ghost" data-c="mas">Ver más</button>':''}`;
}
// primera foto de cada entreno; solo se piden las de las tarjetas que se ven
async function actFotos(){
  if(!cfg()||tab!=='prog'||pTab!=='act')return;
  try{
    if(!actConFoto){
      actConFoto=new Set();
      const r=await api('/contents/entrenos/fotos-sesion');
      if(r.ok)actConFoto=new Set((await r.json()).map(f=>decodeURIComponent(f.name)));
      if(actConFoto.size&&tab==='prog'&&pTab==='act'){const y=scrollY;render();scrollTo(0,y);return}
    }
    for(const c of document.querySelectorAll('.act-foto:empty')){
      const id=c.dataset.foto;if(!FOTOS[id])await cargaFotos(id);
      if(FOTOS[id][0])c.innerHTML=`<img src="${FOTOS[id][0].url}" alt="Foto del entreno">`;else c.remove();
    }
  }catch(x){}
}
function actComparte(f,id){
  const ya=S.carr.ses.some(s=>s.id===id);
  if(ya){S.carr.ses=S.carr.ses.filter(s=>s.id!==id);return carrGuarda('Ya no se comparte',true)}
  const x=(actDias()[f]||[]).find(x=>actClave(f,x)===id);if(!x)return;
  if(!confirm('El equipo verá el título, la duración, la distancia y las calorías. El pulso y las notas no. ¿Compartir?'))return;
  S.carr.ses=[{id,d:f,t:x.t,k:x.k,min:x.min||0,m:x.m||0,kcal:x.kcal?Math.round(x.kcal):0},...S.carr.ses].slice(0,20);
  return carrGuarda('Compartido con el equipo',true);
}
// tarjetas compartidas, para la pantalla de Equipo; la foto sale dentro si también se compartió
function actEquipo(comp,fotos){
  return comp.flatMap(p=>(p.sesiones||[]).map(s=>({...s,quien:p}))).sort((a,b)=>String(b.d).localeCompare(String(a.d))).slice(0,8).map(s=>{
    const f=fotos.find(f=>f.quien===s.quien.id&&f.sesion===s.id);
    const x={k:String(s.k),min:+s.min||0,m:+s.m||0,kcal:+s.kcal||0};
    return `<div class="card act"><div class="sub">${actPunto(x.k)}${esc(s.quien.nombre)} · ${/^\d{4}-\d\d-\d\d$/.test(s.d)?short(s.d):''}</div><h3>${esc(s.t)}</h3>${actDatos(x)}${f?`<div class="act-foto"><img src="${f.url}" alt="Foto compartida"></div>`:''}</div>`}).join('');
}
