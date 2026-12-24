// Buscador y categorías del banco de comidas, PDF de la dieta y envío de la lista de la compra.
let busca='', categoria='Todas';
const sinTildes=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const barraBanco=()=>`<input type="search" id="busca" placeholder="Buscar comida o ingrediente" aria-label="Buscar comida o ingrediente" value="${esc(busca)}">
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 12px" role="group" aria-label="Categoría">${['Todas',...ORDEN].map(c=>`<button type="button" class="btn${c===categoria?' primary':''}" data-x="cat" data-v="${c}" aria-pressed="${c===categoria}" style="margin:0;width:auto;padding:7px 12px;font-size:13px">${c}</button>`).join('')}</div>`;
// se filtra sobre lo ya pintado, así no se pierde lo que se está escribiendo
function filtraBanco(){
  const q=sinTildes(busca.trim());let hay=0;
  document.querySelectorAll('[data-cat]').forEach(card=>{
    let n=0;
    card.querySelectorAll('.opt').forEach(o=>{const ok=(categoria==='Todas'||card.dataset.cat===categoria)&&sinTildes(o.textContent).includes(q);o.style.display=ok?'':'none';if(ok)n++});
    card.style.display=n?'':'none';hay+=n;
  });
  const v=document.querySelector('#nada');if(v)v.hidden=!!hay;
}
document.addEventListener('input',e=>{if(e.target.id==='busca'){busca=e.target.value;filtraBanco()}});

function cargaPdf(){
  return window.jspdf?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='../vendor/jspdf.umd.min.js';s.onload=ok;s.onerror=()=>ko(new Error('no se ha podido crear el PDF'));document.head.appendChild(s)});
}
// las fuentes del PDF no tienen todos los signos: se cambian los que saldrían mal
const limpio=t=>String(t).replace(/[≈]/g,'aprox. ').replace(/[–—]/g,'-').replace(/[^\x20-\x7e¡-ÿ€•]/g,'');
function hacePdf(titulo,bloques){
  const d=new jspdf.jsPDF({unit:'mm',format:'a4'});let y=18;
  const escribe=(t,tam,negrita,sangria=0,antes=0)=>{
    d.setFontSize(tam);d.setFont('helvetica',negrita?'bold':'normal');y+=antes;
    for(const l of d.splitTextToSize(limpio(t),180-sangria)){if(y>282){d.addPage();y=18}d.text(l,15+sangria,y);y+=tam*.45}
  };
  escribe(titulo,17,true);
  for(const b of bloques){
    escribe(b.titulo,13,true,0,6);
    for(const c of b.comidas){escribe(c.comida,11,true,0,2);c.lineas.forEach(l=>escribe(l,10,false,4))}
  }
  return d;
}
const bloquesSemana=()=>{
  const lunes=addDays(day,-((pd(day).getDay()+6)%7));
  return Array.from({length:7},(_,i)=>addDays(lunes,i)).map(f=>({titulo:DIAS[pd(f).getDay()]+' '+dmy(f),comidas:ORDEN.filter(c=>dias[f]?.[c]).map(c=>({comida:c,lineas:dias[f][c].texto}))})).filter(b=>b.comidas.length);
};
const bloquesDieta=x=>ORDEN.map(c=>{const s=x.secciones.find(s=>s.comida===c);return s&&{titulo:c,comidas:s.opciones.map((o,i)=>({comida:'Opción '+(o.n||i+1),lineas:o.texto}))}}).filter(Boolean);
// en el móvil abre el menú de compartir; en el ordenador lo descarga
async function entregaPdf(doc,nombre){
  const file=new File([doc.output('blob')],nombre,{type:'application/pdf'});
  if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')doc.save(nombre)}}
  else doc.save(nombre);
}
const botonesPdf=()=>`<div class="card"><h2>Exportar en PDF</h2><button class="btn" data-x="pdfsemana" style="margin-top:0">Menú de esta semana</button>${dietaDe(day)?'<button class="btn" data-x="pdfdieta">Dieta completa con sus opciones</button>':''}</div>`;

function textoCompra(){
  const l=lunesCompra(),ok=marcadas(l);
  const cant=y=>y.u==='g'&&y.cant>=1000?String(Math.round(y.cant/10)/100).replace('.',',')+' kg':y.cant?Math.round(y.cant*10)/10+(y.u?' '+y.u:''):y.veces>1?'× '+y.veces:'';
  // lo ya marcado no se manda
  const lineas=compra(l).filter(y=>!ok.includes(y.k)).map(y=>'• '+y.nom+(cant(y)?': '+cant(y):''));
  return lineas.length?`Lista de la compra, semana del ${dmy(l)}\n\n${lineas.join('\n')}`:'';
}
async function mandaCompra(){
  const text=textoCompra();if(!text){toast('No hay nada pendiente en la lista');return}
  if(navigator.share){try{await navigator.share({text});return}catch(e){if(e.name==='AbortError')return}}
  window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener');
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-x]');if(!t)return;
  const a=t.dataset.x;
  if(a==='cat'){categoria=t.dataset.v;const y=scrollY;render();scrollTo(0,y)}
  else if(a==='compra')mandaCompra();
  else if(a==='pdfsemana'||a==='pdfdieta')run(async()=>{
    await cargaPdf();
    if(a==='pdfsemana'){
      const b=bloquesSemana();if(!b.length)throw new Error('elige antes las comidas de algún día de esta semana');
      await entregaPdf(hacePdf('Menú de la semana',b),'menu-'+day+'.pdf');
    }else{const x=dietaDe(day);await entregaPdf(hacePdf('Dieta del '+dmy(x.fecha),bloquesDieta(x)),'dieta-completa-'+x.fecha+'.pdf')}
  });
});
