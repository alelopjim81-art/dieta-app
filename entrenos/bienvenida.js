// Primera entrada de un atleta: foto y mensaje, y después una guía corta. La foto está en el repositorio privado del equipo.
const claveVista=()=>'bienvenida-'+cfg().repo;
const pasosGuia=()=>[
  ['Hoy','Aquí tienes el entreno del día. Ábrelo para verlo entero y pulsa «Empezar paso a paso» cuando entrenes.'],
  ['Registrar','Al terminar, apunta tiempos, pesos, esfuerzo y sensaciones. Puedes añadir fotos y leer los datos de la captura de tu reloj Huawei.'],
  ['Calendario','Si un día no puedes, mueve el entreno. También puedes subir entrenos en PDF.'],
  ...(ve('comidas')?[['Dieta','Sube el PDF de tu nutricionista cada vez que te dé uno nuevo. Te saca las comidas y la lista de la compra.']]:[]),
  ['Perfil','Pon tu nombre, tus competiciones y tus marcas. Con ellas la app ajusta tus ritmos y pesos.'],
  ['Recuerdos','Guarda fotos y notas de días señalados, para ti o compartidas con el equipo.'],
  ['Equipo y mensajes','Anima a los demás y escríbenos si algo falla o quieres cambiar algo.'],
  ['Antes de empezar','Tu entrenador ve lo que apuntas: entrenos, peso, dieta, notas y mensajes. Añade la app a la pantalla de inicio desde Safari.']
];
function cierraBienvenida(){
  document.querySelector('#bienvenida')?.remove();document.body.style.overflow='';
  localStorage.setItem(claveVista(),'1');
  if(!PERFIL.bienvenida)guardaPerfil(p=>p.bienvenida=true,'¡A por ello!');
}
function capaBienvenida(){
  let c=document.querySelector('#bienvenida');
  if(!c){
    c=document.createElement('div');c.id='bienvenida';c.setAttribute('role','dialog');
    c.style.cssText='position:fixed;inset:0;z-index:100;overflow-y:auto;background:#0f141c;color:#fff;padding:calc(env(safe-area-inset-top) + 20px) 18px calc(env(safe-area-inset-bottom) + 24px)';
    document.body.appendChild(c);document.body.style.overflow='hidden';
  }
  c.scrollTop=0;
  return c;
}
const caja=h=>`<div style="max-width:460px;margin:0 auto;text-align:center">${h}</div>`;
function pantallaFoto(url){
  capaBienvenida().innerHTML=caja(`${url?`<img src="${url}" alt="Foto del equipo" style="width:100%;max-height:68vh;object-fit:cover;object-position:center 65%;border-radius:22px">`:''}
    <h1 style="margin:18px 0 20px;font-size:24px;line-height:1.3">Que la disfrutes, vamos a conseguir muchas cosas juntos</h1><button class="btn" data-b="guia">Continuar</button>`);
}
function pantallaGuia(){
  capaBienvenida().innerHTML=caja(`<h1 style="margin-bottom:16px">Cómo se usa</h1>${pasosGuia().map(([t,x])=>`<div class="card" style="text-align:left"><h3>${esc(t)}</h3><p style="margin-top:6px">${esc(x)}</p></div>`).join('')}<button class="btn" data-b="fin">Empezar</button>`);
}
async function bienvenida(){
  if(!esAtleta()||PERFIL.bienvenida||localStorage.getItem(claveVista())||document.querySelector('#bienvenida'))return;
  let url='';
  try{const r=await gapi('/contents/bienvenida/foto.jpg');if(r.ok)url=await urlDe(gapi,(await r.json()).sha)}catch(x){}
  pantallaFoto(url);
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-b]');if(!t)return;
  if(t.dataset.b==='guia')pantallaGuia();
  else if(t.dataset.b==='fin')cierraBienvenida();
  else if(t.dataset.b==='ver')pantallaGuia();
});
