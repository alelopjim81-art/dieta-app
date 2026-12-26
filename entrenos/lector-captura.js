// Lee una captura del reloj en el propio móvil (Tesseract, incluido en vendor/). La imagen no sale a ningún sitio.
let lector=null;
function cargaLector(){
  lector??=(async()=>{
    const base=new URL('../vendor/tesseract/',document.baseURI).href;
    await new Promise((ok,ko)=>{const s=document.createElement('script');s.src=base+'tesseract.min.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)});
    const w=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-simd-lstm.wasm.js',langPath:base.slice(0,-1),workerBlobURL:false});
    await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
    return w;
  })().catch(e=>{lector=null;throw e});
  return lector;
}
// en gris, y en negro sobre blanco si la captura es de modo oscuro
async function preparaCaptura(url){
  const img=await createImageBitmap(await (await fetch(url)).blob()),k=Math.max(1,1400/img.width);
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  const g=c.getContext('2d');g.drawImage(img,0,0,c.width,c.height);
  const d=g.getImageData(0,0,c.width,c.height),p=d.data;
  let suma=0;for(let i=0;i<p.length;i+=4){p[i]=.3*p[i]+.6*p[i+1]+.1*p[i+2];suma+=p[i]}
  const oscuro=suma/(p.length/4)<128;
  for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=oscuro?255-p[i]:p[i];
  g.putImageData(d,0,0);
  return c;
}
const segundos=t=>t.split(':').reduce((a,x)=>a*60+ +x,0);
const tiempoCorto=s=>s<60?String(s):Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function leeTexto(texto){
  const filas=[],total={};
  for(const l of texto.split('\n')){
    // nº (o "Total") · duración · distancia · ritmo · pulso · cadencia
    const m=/(\d{1,2}|Total)\D{0,3}?\s+(\d{1,2}:\d{2}:\d{2})\D+?(\d{1,3}[.,]\d{2})\s+\S{3,9}?\s+(\d{2,3})\s+(\d{1,3})\b/i.exec(l);
    if(!m)continue;
    const f={s:segundos(m[2]),km:parseFloat(m[3].replace(',','.')),fc:+m[4],cad:+m[5]};
    if(/total/i.test(m[1]))Object.assign(total,f);else filas.push(f);
  }
  // si la fila Total no se lee, se suma de los tramos (no vale coger la hora de una fila suelta)
  if(total.s===undefined&&filas.length>1){
    total.s=filas.reduce((n,f)=>n+f.s,0);total.km=Math.round(filas.reduce((n,f)=>n+f.km,0)*100)/100;
    for(const k of ['fc','cad'])total[k]=Math.round(filas.reduce((n,f)=>n+f[k]*f.s,0)/total.s);
  }
  if(total.s===undefined){
    // captura de resumen: lo que se reconozca
    const km=/(\d{1,3}[.,]\d{1,2})\s*km\b/i.exec(texto),kcal=/kcal\D{0,4}(\d{2,4})|(\d{2,4})\s*kcal/i.exec(texto);
    const t=/(?:(\d{1,2})\s*h\s*)?(\d{1,2})\s*m\s+(\d{1,2})\s*s\b/i.exec(texto)||/\b(\d{1,2}):(\d{2}):(\d{2})\b/.exec(texto);
    if(km)total.km=parseFloat(km[1].replace(',','.'));
    if(t)total.s=+(t[1]||0)*3600+ +t[2]*60+ +t[3];
    if(kcal)total.kcal=+(kcal[1]||kcal[2]);
  }
  return {filas,total};
}
// asigna a cada serie pautada el siguiente tramo de esa distancia corrido (no el de descanso andando)
function reparte(filas,bloques){
  const out=[];let j=0;
  for(const b of bloques){
    const D=serDist(b),T=D?null:serTime(b);if(!D&&!T)continue;
    const vale=(f,i)=>f.s/f.km<450&&(D?Math.abs(f.km*1000-D[i])<=Math.max(15,D[i]*.05):Math.abs(f.s-T[Math.min(i,T.length-1)])<=Math.max(5,T[Math.min(i,T.length-1)]*.05));
    // por tiempo se cogen también las series hechas de más
    for(let i=0;i<(D?D.length:30);i++){
      for(let k=j;k<filas.length;k++){
        const f=filas[k];
        if(vale(f,i)){out.push({bloque:b.title,i,metros:D?D[i]:Math.round(f.km*1000),porTiempo:!D,...f});j=k+1;break}
      }
    }
  }
  return out;
}
const lineaTotal=t=>[t.km?String(t.km).replace('.',',')+' km':'',t.s?tiempoCorto(t.s):'',t.fc?t.fc+' ppm':'',t.cad?'cadencia '+t.cad:'',t.kcal?t.kcal+' kcal':''].filter(Boolean).join(' · ');

let leido=null;
async function leerCaptura(url,caja){
  const s=byId(open);if(!s)return;
  caja.innerHTML='<div class="sub">Leyendo la captura… la primera vez tarda más.</div>';
  try{
    const w=await cargaLector(),{data}=await w.recognize(await preparaCaptura(url));
    const r=leeTexto(data.text),series=reparte(r.filas,blocksOf(s,logOf(s.id)).filter(b=>b.t==='run'&&b.splits));
    const resumen=lineaTotal(r.total);
    if(!series.length&&!resumen){caja.innerHTML='<div class="sub">No he reconocido datos en esta imagen. Sirve la pestaña Segmentos o el resumen del entreno.</div>';return}
    leido={id:s.id,series,resumen};
    caja.innerHTML=`<div class="sub" style="margin-bottom:6px">Compruébalo antes de rellenar, puede equivocarse.</div>
      ${series.map(x=>`<div class="run"><b>${x.metros} m</b><span>${tiempoCorto(x.s)}</span><span class="pace">${x.fc} ppm · ${x.cad}</span></div>`).join('')}
      ${resumen?`<p style="margin:8px 0">Total: ${esc(resumen)}</p>`:''}
      ${!series.length&&r.filas.length?'<div class="sub">He leído tramos, pero ninguno coincide con las series de esta sesión.</div>':''}
      <button class="btn" data-f="rellenar">Rellenar</button>`;
  }catch(x){caja.innerHTML='<div class="sub">No se ha podido leer la captura.</div>'}
}
// escribe en los mismos campos que usa a mano, así se guarda igual
function rellenar(){
  if(!leido||leido.id!==open)return;
  const pon=(el,v)=>{if(el){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}};
  const notas=document.querySelector('#notes');
  if(leido.resumen&&notas){
    const linea='Reloj: '+leido.resumen;
    if(!notas.value.includes(linea))pon(notas,(notas.value?notas.value.trimEnd()+'\n':'')+linea);
  }
  touch(open,l=>{for(const x of leido.series){
    const pon2=(k,v)=>{((l[k]??={})[x.bloque]??=[])[x.i]=v};
    pon2('splits',tiempoCorto(x.s));pon2('splitsFc',String(x.fc));pon2('splitsCad',String(x.cad));
    if(x.porTiempo)pon2('splitsM',x.metros);
  }});
  render();
  toast('Datos rellenados');
}
