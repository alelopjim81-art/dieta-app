// Lee los PDF de dieta con la plantilla "PLAN NUTRICIONAL" (comidas y OPCIÓN 1, 2…). Todo ocurre en el navegador.
const COMIDAS=[['DESAYUNO','Desayuno'],['MEDIAMAÑANA','Media mañana'],['ALMUERZO','Almuerzo'],['COMIDA','Almuerzo'],['MERIENDA','Merienda'],['CENA','Cena']];

async function lineasPdf(buf){
  const pdfjs=await import('../vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdf.worker.min.mjs',document.baseURI).href;
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf)}).promise,lines=[];
  for(let p=1;p<=doc.numPages;p++){
    let cur='';
    for(const it of (await (await doc.getPage(p)).getTextContent()).items){
      cur+=it.str;
      if(it.hasEOL){lines.push(cur);cur=''}
    }
    lines.push(cur);
  }
  await doc.loadingTask.destroy();
  return lines;
}

function leerLineas(lines){
  const out={fecha:null,secciones:[],suplementos:[]};
  let sec=null,op=null,sup=false;
  for(const raw of lines){
    const l=raw.replace(/[​ ﻿]/g,' ').replace(/\s+/g,' ').trim();
    if(!l)continue;
    const f=/Fecha:\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/i.exec(l);
    if(f){out.fecha=`${f[3]}-${f[2].padStart(2,'0')}-${f[1].padStart(2,'0')}`;continue}
    if(/^(PLAN|NUTRICIONAL|PLAN NUTRICIONAL|SUGERENCIAS|Nombre:.*)$/i.test(l))continue;
    const junto=l.toUpperCase().replace(/ /g,'');
    const c=COMIDAS.find(([k])=>k===junto);
    if(c){sec={comida:c[1],opciones:[]};out.secciones.push(sec);op=null;sup=false;continue}
    if(!sec)continue;
    // lo que viene detrás de las comidas (hidratación, lista de la compra, etc.) no son opciones
    if(sec.comida==='Cena'&&/^(RECOMENDACIONES|LISTA DE LA COMPRA|SUPLEMENTACI[OÓ]N|HIDRATACI[OÓ]N|PRE ?-?ENTRENO|INTRA ?-?ENTRENO|POST ?-?ENTRENO|ENTRENAMIENTO|COMPETICI[OÓ]N|OBSERVACIONES|PESO\b|MEDIDAS|COMPOSICI[OÓ]N|ANTROPOMETR)/.test(l.toUpperCase()))break;
    const o=/^OPCI[OÓ]N\s*(\d+)\s*[:.]?\s*(.*)$/i.exec(l);
    if(o){op={n:+o[1],cuando:'',texto:[]};if(o[2])op.texto.push(o[2]);sec.opciones.push(op);sup=false;continue}
    // la columna de suplementos se cuela entre las opciones del desayuno
    const x=/(recomendaci[oó]n\s*:|\d+\s*c[aá]psulas? de|\d+\s*grs?\.?\s*(?:de\s+)?creatina)/i.exec(l);
    if(x){
      const antes=l.slice(0,x.index).trim();
      if(antes&&op)op.texto.push(antes);
      sup=true;out.suplementos.push(l.slice(x.index));continue;
    }
    if(sup){out.suplementos[out.suplementos.length-1]+=' '+l;continue}
    if(!op){op={n:1,cuando:'',texto:[]};sec.opciones.push(op)}
    if(!op.texto.length){
      if(/^\(?(d[ií]as|entrenos|entrenamientos?)\b/i.test(l)&&l.length<45){op.cuando=l;continue}
      if(op.cuando&&l.length<30&&/^[a-záéíóúñ]/.test(l)){op.cuando+=' '+l;continue}
    }
    op.texto.push(l);
  }
  // una línea que empieza en minúscula es la continuación de la anterior
  for(const s of out.secciones)for(const o of s.opciones)o.texto=o.texto.reduce((a,l)=>{
    if(a.length&&(/^[a-záéíóúñ(,]/.test(l)||/[,+]$|\b(de|y|con|en|al|a|o|un|una|el|la)$/i.test(a[a.length-1])))a[a.length-1]+=' '+l;else a.push(l);return a;
  },[]);
  out.secciones=ordena(out.secciones);
  return out;
}
// A veces el PDF entrega el título de la comida siguiente antes de las últimas opciones de la anterior:
// las que siguen la numeración vuelven a su sitio. También se quitan las comidas sin pautar.
function ordena(secciones){
  const res=[];
  for(const s of secciones){
    const ant=res[res.length-1];
    while(ant&&s.opciones.length&&ant.opciones.length&&s.opciones[0].n>1&&s.opciones[0].n===ant.opciones[ant.opciones.length-1].n+1)ant.opciones.push(s.opciones.shift());
    const igual=res.find(x=>x.comida===s.comida);
    if(igual)igual.opciones.push(...s.opciones);else res.push({...s});
  }
  for(const s of res)s.opciones=s.opciones.filter(o=>o.texto.length&&!/^no pautad[oa]$/i.test(o.texto.join(' ').trim()));
  return res.filter(s=>s.opciones.length);
}
const leerDieta=async buf=>leerLineas(await lineasPdf(buf));
