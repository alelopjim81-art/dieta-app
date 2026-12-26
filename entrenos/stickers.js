// Stickers para historias: un PNG (con o sin fondo) dibujado en el móvil con los datos del entreno o de la carrera.
// Nada se sube a ningún sitio: la imagen sale solo si tú la compartes o la copias.
const ST_W=1080,ST_AMA='#FFD23F',ST_NAR='#FF8A1F',ST_F='Manrope,-apple-system,system-ui,sans-serif';
let ST=null;

/* ---------- datos ---------- */
function stSesion(s){
  const l=logOf(s.id),acts=watchActs(s.date)||[],notas=l.notes||'';
  const linea=(/^Reloj: (.+)$/m.exec(notas)||[])[1]||'';
  const run=acts.find(a=>a.tipo==='Run'&&a.m>500),d={titulo:s.title,fecha:s.date,tipo:s.kind,rpe:+l.rpe||0};
  if(run){d.km=run.m/1000;d.seg=run.s||run.min*60;d.fc=run.fc&&Math.round(run.fc)}
  else{
    const km=/([\d,]+) km/.exec(linea),t=/· (?:(\d+):)?(\d{1,2}):(\d\d)(?= ·|$)/.exec(linea),fc=/(\d+) ppm/.exec(linea);
    if(km){d.km=parseFloat(km[1].replace(',','.'));if(t)d.seg=(+t[1]||0)*3600+ +t[2]*60+ +t[3];if(fc)d.fc=+fc[1]}
  }
  const act=run||[...acts].sort((a,b)=>b.min-a.min)[0];
  if(act){d.min=act.min;d.kcal=act.kcal;d.fc??=act.fc&&Math.round(act.fc)}
  // series: tiempo apuntado y la distancia pautada o la medida
  d.series=[];
  for(const b of blocksOf(s,l)){
    if(b.t!=='run')continue;
    const D=serDist(b)||l.splitsM?.[b.title]||[];
    (l.splits?.[b.title]||[]).forEach((t,i)=>{const x=pSec(t);if(x&&D[i])d.series.push(x*1000/D[i])});
  }
  d.pesos=Object.entries(l.sets||{}).map(([n,v])=>{
    const top=(v||[]).filter(x=>x?.ok&&kgNum(x.kg)>0).sort((a,b)=>kgNum(b.kg)-kgNum(a.kg))[0];
    return top&&{n,v:`${String(top.kg).replace('.',',')} kg × ${top.reps||'-'}`,kg:kgNum(top.kg)};
  }).filter(Boolean).slice(0,6);
  d.hechas=Object.values(l.sets||{}).reduce((n,v)=>n+(v||[]).filter(x=>x?.ok).length,0);
  return d;
}
function stCarrera(r){
  const C=CARRERAS[r.tipo],orden=carrOrden(r.tipo),ok=completa(r.tipo,r.t);
  const runs=orden.filter(([x])=>x[0]==='r'&&RUNS.includes(x)&&r.t[x]).map(([x])=>r.t[x]);
  return {titulo:r.n,fecha:r.d,tipo:C.n,total:ok?suma(r.t):0,
    est:C.est.filter(([e])=>r.t[e]).map(([e,n])=>({n,s:r.t[e]})),
    media:runs.length?runs.reduce((a,b)=>a+b,0)/runs.length:0,
    tramos:orden.filter(([x])=>r.t[x]).map(([x])=>({s:r.t[x],run:RUNS.includes(x)}))};
}

/* ---------- modelos y campos ---------- */
const ST_CAMPOS={
  carrera:[['titulo','Título',1],['fecha','Fecha',1],['seg','Tiempo',1],['ritmo','Ritmo',1],['series','Series',1],['fc','Pulso',0],['rpe','RPE',0]],
  entreno:[['titulo','Título',1],['fecha','Fecha',1],['pesos','Pesos',1],['rpe','RPE',1],['fc','Pulso',0],['kcal','kcal',0]],
  prueba:[['titulo','Título',1],['fecha','Fecha',1],['tramos','Gráfica',1],['est','Estaciones',1],['media','Carrera media',1]]
};
const ST_NOMBRE={carrera:'Carrera',entreno:'Entreno',prueba:'Prueba'};

/* ---------- dibujo ---------- */
const stPinta=(g,texto,x,y,tam,peso,color,o={})=>{
  g.font=`${o.italic?'italic ':''}${peso} ${tam}px ${ST_F}`;g.fillStyle=color;g.textAlign=o.align||'left';g.textBaseline='alphabetic';
  if('letterSpacing' in g)g.letterSpacing=(o.ls||0)+'px';
  let t=String(texto);
  if(o.max)while(t.length>3&&g.measureText(t).width>o.max)t=t.slice(0,-2).trimEnd()+'…';
  g.fillText(t,x,y);const w=g.measureText(t).width;
  if('letterSpacing' in g)g.letterSpacing='0px';
  return w;
};
// barra inclinada: la firma del diseño
function stBarra(g,x,y,w,h,color,inc=14){g.fillStyle=color;g.beginPath();g.moveTo(x+inc,y);g.lineTo(x+w+inc,y);g.lineTo(x+w-inc,y+h);g.lineTo(x-inc,y+h);g.closePath();g.fill()}
// el pollo del club
function stPollo(g,x,y,r){
  const o=(cx,cy,rx,ry,c,a=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x+cx*r,y+cy*r,rx*r,ry*r,a,0,7);g.fill()};
  o(-.22,-1,.14,.3,ST_AMA,-.5);o(.05,-1.08,.15,.36,ST_AMA);o(.32,-.98,.14,.3,ST_AMA,.55);
  o(0,0,1,1,ST_AMA);
  g.save();g.beginPath();g.arc(x,y,r,0,7);g.clip();g.fillStyle='#FF4D4D';g.fillRect(x-r,y-.66*r,2*r,.3*r);g.fillStyle='#fff';g.fillRect(x-r,y-.55*r,2*r,.08*r);g.restore();
  g.fillStyle=ST_NAR;g.beginPath();g.moveTo(x+.62*r,y-.05*r);g.lineTo(x+1.36*r,y+.2*r);g.lineTo(x+.62*r,y+.46*r);g.closePath();g.fill();
  o(.34,-.04,.12,.16,'#1b1b1f');o(.38,-.1,.04,.05,'#fff');
  g.strokeStyle='#1b1b1f';g.lineWidth=.1*r;g.lineCap='round';g.beginPath();g.moveTo(x+.12*r,y-.3*r);g.lineTo(x+.56*r,y-.2*r);g.stroke();
}
// columnas con datos: valor grande y etiqueta
function stColumnas(g,cols,y){
  if(!cols.length)return y;
  const an=(ST_W-160)/cols.length;
  cols.forEach(([v,n],i)=>{
    const x=80+an*i;
    stPinta(g,v,x,y+74,cols.length>3?62:76,800,'#fff',{italic:true,max:an-20});
    stPinta(g,n,x+4,y+118,28,700,ST_AMA,{ls:4,max:an-20});
  });
  return y+170;
}
function stDibuja(g,d,modo,on){
  let y=80;
  stPollo(g,146,y+66,52);
  stPinta(g,'LOS POLLIS',242,y+62,44,800,'#fff',{italic:true,ls:5});
  stPinta(g,[d.tipo,on.fecha?`${short(d.fecha)} ${d.fecha.slice(0,4)}`:''].filter(Boolean).join(' · ').toUpperCase(),242,y+108,28,700,'rgba(255,255,255,.85)',{ls:3,max:ST_W-320});
  y+=170;
  if(on.titulo){stPinta(g,d.titulo,80,y+44,50,700,'#fff',{max:ST_W-160});y+=70}
  const heroe=(valor,uni)=>{
    g.font=`italic 800 240px ${ST_F}`;const esc=Math.min(1,(ST_W-300)/g.measureText(valor).width),tam=240*esc;
    const w=stPinta(g,valor,72,y+tam*.92,tam,800,'#fff',{italic:true,ls:-6});
    if(uni)stPinta(g,uni,72+w+24,y+tam*.92,72,800,ST_AMA,{italic:true});
    y+=tam*.92+34;stBarra(g,84,y,Math.min(w,ST_W-200),20,ST_AMA);y+=62;
  };
  if(modo==='carrera'){
    heroe(d.km.toFixed(2).replace('.',','),'km');
    const cols=[];
    if(on.seg&&d.seg)cols.push([hms(d.seg),'TIEMPO']);
    // con series, el ritmo que cuenta es el de las series, no el total con descansos y estaciones
    if(on.ritmo&&d.series.length>1)cols.push([pFmt(d.series.reduce((a,b)=>a+b,0)/d.series.length),'RITMO SERIES']);
    else if(on.ritmo&&d.seg)cols.push([ritmo(d.km*1000,d.seg),'RITMO /KM']);
    if(on.fc&&d.fc)cols.push([d.fc,'PULSO']);
    if(on.rpe&&d.rpe)cols.push([d.rpe+'/10','RPE']);
    y=stColumnas(g,cols,y);
    if(on.series&&d.series.length>1){
      const n=d.series.length,paso=(ST_W-170)/n,lento=Math.max(...d.series),rapido=Math.min(...d.series);
      stPinta(g,'SERIES · RITMO',80,y+40,28,700,ST_AMA,{ls:4});y+=70;
      d.series.forEach((p,i)=>{
        const h=110+(lento===rapido?60:(lento-p)/(lento-rapido)*110),x=88+paso*i,base=y+270;
        stBarra(g,x,base-h,paso-22,h,p===rapido?ST_NAR:ST_AMA,10);
        stPinta(g,pFmt(p),x+(paso-22)/2+8,base-h-14,n>8?24:32,800,'#fff',{align:'center'});
      });
      y+=300;
    }
  }else if(modo==='entreno'){
    if(d.min)heroe(String(d.min),'min');else if(d.hechas)heroe(String(d.hechas),'series');else{y+=20;stBarra(g,84,y,420,20,ST_AMA);y+=60}
    const cols=[];
    if(d.min&&d.hechas)cols.push([d.hechas,'SERIES']);
    if(on.fc&&d.fc)cols.push([d.fc,'PULSO']);
    if(on.kcal&&d.kcal)cols.push([d.kcal,'KCAL']);
    y=stColumnas(g,cols,y);
    if(on.pesos&&d.pesos.length){
      for(const p of d.pesos){
        const w=stPinta(g,p.v,ST_W-80,y+44,44,800,ST_AMA,{align:'right',italic:true});
        stPinta(g,p.n,80,y+44,40,600,'#fff',{max:ST_W-200-w});y+=72;
      }
      y+=20;
    }
    if(on.rpe&&d.rpe){
      stPinta(g,`ESFUERZO ${d.rpe}/10`,80,y+36,28,700,ST_AMA,{ls:4});y+=58;
      for(let i=0;i<10;i++)stBarra(g,90+i*92,y,70,42,i<d.rpe?(i>7?ST_NAR:ST_AMA):'rgba(255,255,255,.28)',12);
      y+=72;
    }
  }else{
    heroe(d.total?hms(d.total):'Parcial','');
    if(on.tramos&&d.tramos.length){
      const paso=(ST_W-170)/d.tramos.length,max=Math.max(...d.tramos.map(t=>t.s));
      d.tramos.forEach((t,i)=>{const h=Math.max(12,t.s/max*220);stBarra(g,88+paso*i,y+220-h,paso-16,h,t.run?'#fff':ST_AMA,7)});
      y+=262;
      stBarra(g,92,y,30,22,'#fff',6);const w=stPinta(g,'CARRERA',138,y+22,26,700,'#fff',{ls:3});
      stBarra(g,180+w,y,30,22,ST_AMA,6);stPinta(g,'ESTACIÓN',226+w,y+22,26,700,'#fff',{ls:3});y+=66;
    }
    if(on.est&&d.est.length){
      d.est.forEach((e,i)=>{
        const x=80+(i%2)*480,f=y+Math.floor(i/2)*104;
        stPinta(g,hms(e.s),x,f+50,50,800,'#fff',{italic:true});
        stPinta(g,e.n.toUpperCase(),x+2,f+86,24,700,ST_AMA,{ls:2,max:430});
      });
      y+=Math.ceil(d.est.length/2)*104+24;
    }
    if(on.media&&d.media)y=stColumnas(g,[[hms(d.media),'CARRERA MEDIA']],y);
  }
  return y+50;
}
function stLienzo(d,modo,on,tarjeta){
  const tmp=document.createElement('canvas');tmp.width=ST_W;tmp.height=2400;
  const g=tmp.getContext('2d');
  g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=tarjeta?0:18;g.shadowOffsetY=tarjeta?0:3;
  const alto=Math.min(2400,Math.ceil(stDibuja(g,d,modo,on)));
  const c=document.createElement('canvas');c.width=ST_W;c.height=alto;
  const f=c.getContext('2d');
  if(tarjeta){
    const grad=f.createLinearGradient(0,0,ST_W,alto);grad.addColorStop(0,'#18233c');grad.addColorStop(1,'#07090f');
    f.fillStyle=grad;f.beginPath();f.roundRect(16,16,ST_W-32,alto-32,56);f.fill();
    f.strokeStyle='rgba(255,210,63,.55)';f.lineWidth=4;f.stroke();
  }
  f.drawImage(tmp,0,0);
  return c;
}

/* ---------- pantalla ---------- */
function stAbre(datos,modos){
  stCierra();
  ST={datos,modos,modo:modos[0],tarjeta:false,on:{},blob:null};
  for(const m of modos)for(const [k,,v] of ST_CAMPOS[m])ST.on[k]??=!!v;
  const el=document.createElement('div');el.id='sticker';
  el.style.cssText='position:fixed;inset:0;z-index:60;overflow:auto;background:var(--bg);padding:calc(14px + env(safe-area-inset-top)) 16px calc(30px + env(safe-area-inset-bottom))';
  document.body.appendChild(el);document.body.style.overflow='hidden';
  stRefresca();
}
function stCierra(){document.querySelector('#sticker')?.remove();document.body.style.overflow='';ST=null}
async function stRefresca(){
  const el=document.querySelector('#sticker');if(!el||!ST)return;
  try{await Promise.all(['600','700','800','italic 800'].map(p=>document.fonts.load(`${p} 60px Manrope`)))}catch{}
  if(!ST)return;
  const {datos:d,modo,modos,on,tarjeta}=ST,c=stLienzo(d,modo,on,tarjeta),y=el.scrollTop;
  c.style.cssText='display:block;width:auto;height:auto;max-width:100%;max-height:52vh;margin:0 auto';
  const hay=k=>k==='titulo'||k==='fecha'||(k==='ritmo'?!!d.seg:Array.isArray(d[k])?d[k].length>(k==='series'?1:0):!!d[k]);
  const boton=(a,v,n,activo)=>`<button data-st="${a}" data-v="${v}" aria-pressed="${activo}">${n}</button>`;
  el.innerHTML=`<div class="top"><button class="back" data-st="cierra">‹ Volver</button></div>
  <h1 style="font-size:23px">Sticker</h1>
  ${modos.length>1?`<div class="seg">${modos.map(m=>boton('modo',m,ST_NOMBRE[m],m===modo)).join('')}</div>`:''}
  <div class="seg">${boton('fondo','0','Sin fondo',!tarjeta)}${boton('fondo','1','Tarjeta',tarjeta)}</div>
  <div id="st-vista" style="border-radius:16px;padding:10px;margin:10px 0;background:repeating-conic-gradient(#7a7f8a 0 25%,#5d626d 0 50%) 0 0/24px 24px"></div>
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${ST_CAMPOS[modo].filter(([k])=>hay(k)).map(([k,n])=>`<button class="btn ${on[k]?'':'ghost'}" style="width:auto;margin:0;padding:8px 12px;font-size:14px" data-st="campo" data-v="${k}" aria-pressed="${on[k]}">${on[k]?'✓ ':''}${n}</button>`).join('')}</div>
  <button class="btn" data-st="compartir">Compartir o guardar</button>
  <button class="btn ghost" data-st="copiar" style="margin-top:8px">Copiar para pegar en una historia</button>`;
  el.querySelector('#st-vista').appendChild(c);el.scrollTop=y;
  // la imagen se prepara ya: el móvil solo deja copiar o compartir justo al tocar el botón
  ST.blob=null;c.toBlob(b=>{if(ST)ST.blob=b},'image/png');
}
async function stSaca(copiar){
  const b=ST?.blob;if(!b){toast('Un momento, preparando la imagen');return}
  if(copiar){
    try{await navigator.clipboard.write([new ClipboardItem({'image/png':b})]);toast('Copiado. Pégalo sobre tu foto')}
    catch{toast('No se puede copiar aquí: usa Compartir o guardar')}
    return;
  }
  const file=new File([b],'sticker-'+ST.datos.fecha+'.png',{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
// ¿hay algo que enseñar de esta sesión?
function stBoton(s){
  const l=S.logs[s.id];
  return l?.done||watchActs(s.date)||/^Reloj: /m.test(l?.notes||'')?'<button class="btn ghost" data-st="ses" style="margin:0 0 12px">Crear sticker</button>':'';
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-st]');if(!t)return;
  e.preventDefault();const a=t.dataset.st,v=t.dataset.v;
  if(a==='ses'){const s=byId(open);if(!s)return;const d=stSesion(s);stAbre(d,d.km?['carrera','entreno']:['entreno'])}
  else if(a==='res'){const r=S.carr.res.find(x=>x.id===carrVer);if(r)stAbre(stCarrera(r),['prueba'])}
  else if(a==='cierra')stCierra();
  else if(ST&&a==='modo'){ST.modo=v;stRefresca()}
  else if(ST&&a==='fondo'){ST.tarjeta=v==='1';stRefresca()}
  else if(ST&&a==='campo'){ST.on[v]=!ST.on[v];stRefresca()}
  else if(a==='compartir')stSaca(false);
  else if(a==='copiar')stSaca(true);
});
