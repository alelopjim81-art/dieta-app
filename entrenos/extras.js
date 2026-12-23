// Cálculos compartidos por la app del atleta y el panel: ritmos y pesos automáticos, gráficas, logros y resumen.
const exNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const exEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const exIso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const exDia=s=>new Date(s+'T12:00');
const exMas=(s,n)=>{const d=exDia(s);d.setDate(d.getDate()+n);return exIso(d)};
const exLunes=s=>exMas(s,-((exDia(s).getDay()+6)%7));
const exFecha=s=>exDia(s).getDate()+'/'+(exDia(s).getMonth()+1);

// "95", "92,5", "4:35" (segundos) o "1:02:10"
function exNum(v){
  const t=String(v??'').trim().replace(',','.');
  if(/^\d+(:\d\d){1,2}/.test(t))return /^[\d:]+/.exec(t)[0].split(':').reduce((a,x)=>a*60+ +x,0);
  const m=/^\d+(\.\d+)?/.exec(t);return m?+m[0]:null;
}
const exReloj=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`};
const exReciente=(a,b)=>String(b.fecha).localeCompare(String(a.fecha))||b.id-a.id;

// la marca cuyo nombre coincide; si no hay exacta, una contenida en el nombre del ejercicio
function exBusca(marcas,tipo,nombre){
  const n=exNorm(nombre),l=(marcas||[]).filter(m=>m.tipo===tipo&&exNum(m.valor)!=null);
  const igual=l.filter(m=>exNorm(m.nombre)===n);
  return igual.length?igual:l.filter(m=>n.includes(exNorm(m.nombre))&&exNorm(m.nombre).length>3);
}
// "umbral+15" -> "4:45/km (umbral +15)". Sin marca con ese nombre, se deja como está
function exRitmo(t,marcas){
  const m=/^\s*([^\d+\-:/][^+\-:/]*?)\s*(?:([+-])\s*(\d+))?\s*(?:\/km)?\s*$/.exec(String(t||''));if(!m)return t;
  const l=(marcas||[]).filter(x=>x.tipo==='Ritmo (/km)'&&exNorm(x.nombre)===exNorm(m[1])&&exNum(x.valor)!=null).sort(exReciente);
  if(!l.length)return t;
  const d=m[2]?(m[2]==='+'?1:-1)*+m[3]:0;
  return `${exReloj(exNum(l[0].valor)+d)}/km (${m[1].trim()}${d?' '+m[2]+m[3]:''})`;
}
// "80%" o "80% sentadilla": porcentaje de la mejor marca de peso de ese ejercicio
function exPeso(kg,ejercicio,marcas){
  const m=/^\s*(\d+(?:[.,]\d+)?)\s*%\s*(.*)$/.exec(String(kg??''));if(!m)return null;
  const pct=+m[1].replace(',','.'),ref=m[2].trim()||ejercicio,l=exBusca(marcas,'Peso (kg)',ref);
  return {pct,ref,kg:l.length?Math.round(Math.max(...l.map(x=>exNum(x.valor)))*pct/100/2.5)*2.5:null};
}
function exPersonaliza(blocks,marcas){
  return (blocks||[]).map(b=>{
    if(b.t==='run')return {...b,rows:(b.rows||[]).map(r=>({...r,target:exRitmo(r.target,marcas)}))};
    if(b.t!=='lift')return b;
    let info=null;
    const sets=(b.sets||[]).map(s=>{const p=exPeso(s.kg,b.name,marcas);if(!p)return s;info=p;const x={...s};if(p.kg==null)delete x.kg;else x.kg=p.kg;return x});
    if(!info)return b;
    const base=String(b.scheme||'').split('·')[0].trim();
    return {...b,sets,scheme:info.kg==null?`${base} · ${info.pct} % (apunta tu marca de ${info.ref} en Perfil)`:`${base} · ${info.kg} kg (${info.pct} % de ${info.ref})`};
  });
}

/* ---------- gráficas de marcas ---------- */
function exSeries(marcas){
  const g={};
  for(const m of marcas||[]){const v=exNum(m.valor);if(v!=null)(g[m.tipo+'|'+exNorm(m.nombre)]??=[]).push({...m,v})}
  return Object.values(g).map(l=>l.sort((a,b)=>-exReciente(a,b))).sort((a,b)=>b.length-a.length);
}
function exLinea(l){
  const vs=l.map(p=>p.v),lo=Math.min(...vs),hi=Math.max(...vs),W=300,H=80;
  const x=i=>l.length<2?W/2:8+i*(W-16)/(l.length-1),y=v=>hi===lo?H/2:H-8-(v-lo)/(hi-lo)*(H-16);
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;margin-top:10px" role="img" aria-label="${exEsc(l[0].nombre)}: de ${exEsc(l[0].valor)} a ${exEsc(l[l.length-1].valor)}">
  <line x1="0" y1="${H-1}" x2="${W}" y2="${H-1}" stroke="rgba(255,255,255,.18)"/>
  ${l.length>1?`<polyline fill="none" stroke="#6b93ff" stroke-width="2" stroke-linejoin="round" points="${l.map((p,i)=>x(i).toFixed(1)+','+y(p.v).toFixed(1)).join(' ')}"/>`:''}
  ${l.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4.5" fill="#6b93ff" stroke="#111a2b" stroke-width="2" data-tip="${exEsc(exFecha(p.fecha)+' · '+p.valor)}"><title>${exEsc(exFecha(p.fecha)+' · '+p.valor)}</title></circle>`).join('')}</svg>`;
}
function exGraficas(marcas){
  return exSeries(marcas).map(l=>{
    const a=l[0],z=l[l.length-1],menos=a.tipo==='Tiempo'||a.tipo==='Ritmo (/km)';
    const d=z.v-a.v,cambio=l.length<2||!d?'':(d>0?'+':'−')+(menos||/:/.test(z.valor)?exReloj(Math.abs(d)):Math.round(Math.abs(d)*10)/10);
    return `<div class="card"><h3>${exEsc(z.nombre)}</h3><div class="sub">${exEsc(a.tipo)}${menos?' · menos es mejor':''}</div>
    <div class="knum">${exEsc(z.valor)}${cambio?`<small>${cambio} desde el ${exFecha(a.fecha)}</small>`:''}</div>${exLinea(l)}<div class="row sub"><span class="grow">${exFecha(a.fecha)}</span><span>${exFecha(z.fecha)}</span></div></div>`;
  }).join('');
}

/* ---------- logros y resumen ---------- */
function exMejoras(marcas){
  return exSeries(marcas).flatMap(l=>{const menos=l[0].tipo==='Tiempo'||l[0].tipo==='Ritmo (/km)';if(l[0].tipo==='Peso corporal (kg)')return [];
    let best=l[0].v;return l.slice(1).filter(p=>{const m=menos?p.v<best:p.v>best;if(m)best=p.v;return m})});
}
function exLogros(sessions,logs,marcas){
  const hechas=Object.values(logs||{}).filter(l=>l.done&&l.date),sem={};
  for(const s of sessions)(sem[exLunes(s.date)]??=[]).push(s);
  const completas=Object.values(sem).filter(l=>l.length>1&&l.every(s=>logs[s.id]?.done)).length;
  const semanas=[...new Set(hechas.map(l=>exLunes(l.date)))].sort();
  let seg=0,max=0,prev=null;for(const w of semanas){seg=prev&&exMas(prev,7)===w?seg+1:1;max=Math.max(max,seg);prev=w}
  const n=hechas.length,r=exMejoras(marcas).length;
  return [['Primera sesión',n,1],['10 sesiones',n,10],['25 sesiones',n,25],['50 sesiones',n,50],['100 sesiones',n,100],
    ['Semana completa',completas,1],['5 semanas completas',completas,5],['4 semanas seguidas',max,4],['12 semanas seguidas',max,12],
    ['Primer récord',r,1],['10 récords',r,10]].map(([t,v,m])=>({t,v:Math.min(v,m),m,ok:v>=m}));
}
function exResumen(sessions,logs,marcas,lunes){
  const fin=exMas(lunes,6),sig=exMas(lunes,7),sem=sessions.filter(s=>s.date>=lunes&&s.date<=fin);
  const rpes=sem.map(s=>+logs[s.id]?.rpe).filter(Boolean);
  return {total:sem.length,hechas:sem.filter(s=>logs[s.id]?.done).length,rpe:rpes.length?Math.round(rpes.reduce((a,b)=>a+b,0)/rpes.length*10)/10:null,
    records:exMejoras(marcas).filter(m=>m.fecha>=lunes&&m.fecha<=fin),
    proxima:sessions.filter(s=>s.date>=sig&&s.date<=exMas(sig,6)).sort((a,b)=>a.date.localeCompare(b.date))};
}
