// Convierte un PDF de entreno en sesiones. Reconoce del todo el formato de "Compartir en PDF" de la app;
// con otros PDF de texto saca el contenido y el atleta pone fecha, título y tipo. Todo ocurre en el navegador.
const MESES=['ene','feb','mar','abr','may','jun','jul','ago','sept|sep','oct','nov','dic'];
const TIPOS=['Carrera','Fuerza','Hyrox','Bici','Descanso','Otro'];

async function lineasEntreno(buf){
  const pdfjs=await import('../vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdf.worker.min.mjs',document.baseURI).href;
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf)}).promise,lines=[];
  for(let p=1;p<=doc.numPages;p++){
    let t='',font='',size=0;
    const push=()=>{if(t.trim())lines.push({t:t.replace(/\s+/g,' ').trim(),font,size,page:p});t='';font='';size=0};
    for(const it of (await (await doc.getPage(p)).getTextContent()).items){
      if(it.str.trim()&&!font){font=it.fontName;size=it.height}
      t+=it.str;if(it.hasEOL)push();
    }
    push();
  }
  await doc.loadingTask.destroy();
  return lines;
}

function fechaDe(t){
  let m=/\b(\d{1,2})\s*(?:de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)[a-z.]*\s*(?:de\s+)?(\d{4})\b/i.exec(t);
  if(m){const i=MESES.findIndex(x=>new RegExp('^('+x+')$','i').test(m[2]));return `${m[3]}-${String(i+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`}
  m=/\b(\d{1,2})\s*[\/-]\s*(\d{1,2})\s*[\/-]\s*(\d{4})\b/.exec(t);
  return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';
}

// series de carrera y ejercicios, para poder registrar tiempos y pesos
function bloquesDe(sec){
  const out=[];
  for(const s of sec){
    const rows=[],texto=[];let lift=null;
    for(const l of s.l){
      let m=/^(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(metros|m|km)\b\.?\s*(?:@\s*(.+))?$/i.exec(l);
      if(m){rows.push({n:m[1]+'×',what:`${m[2]} ${m[3].toLowerCase()==='km'?'km':'m'}`,target:(m[4]||'').trim(),rest:''});continue}
      const p=l.split(' · ');
      if(p.length>1&&/^\d+\s*[x×]$/.test(p[0])){rows.push({n:p[0],what:p[1]||'',target:p[2]||'',rest:p.slice(3).join(' · ')});continue}
      m=/^(?:(.+?):\s*)?(\d{1,2})\s*(?:sets?|series)?\s*[x×]\s*(\d{1,3}(?:-\d{1,3})?)\s*(?:reps?|repeticiones)?\b(?!\s*(?:m|metros|km|cuerdas)\b)(.*)$/i.exec(l);
      if(m&&!lift){
        const name=(m[1]||s.h||'Ejercicio').replace(/\.$/,''),kg=/(\d+(?:[.,]\d+)?)\s*kg/i.exec(m[4]);
        const n=Math.min(+m[2],12);
        lift={t:'lift',name,scheme:`${n} × ${m[3]}${m[4].trim()?' '+m[4].trim():''}`,sets:Array.from({length:n},()=>({reps:m[3],...(kg?{kg:kg[1]}:{})}))};
        continue;
      }
      texto.push(l);
    }
    if(rows.length){
      const reps=rows.reduce((t,r)=>t+(parseInt(r.n,10)||0),0);
      out.push({t:'run',title:s.h||'Series',rows,splits:Math.min(reps,30)});
    }
    if(lift)out.push(lift);
    if(texto.length)out.push({t:'text',title:rows.length||lift?(s.h||'Entreno')+' · notas':(s.h||'Entreno'),lines:texto});
  }
  return out;
}

function tipoDe(t){
  if(/hyrox|trineo|wall ?ball|simulacro|burpee/i.test(t))return 'Hyrox';
  if(/series|rodaje|carrera|\brun\b|\/km|pir[aá]mid/i.test(t))return 'Carrera';
  if(/sentadilla|press|peso muerto|fuerza|squat|pull ?up/i.test(t))return 'Fuerza';
  if(/bici|bike|ciclis/i.test(t))return 'Bici';
  return 'Otro';
}

function leerSesiones(lines){
  if(!lines.length)return [];
  const grande=Math.max(...lines.slice(0,3).map(l=>l.size)),propio=grande>=15.5,negrita=lines[0].font;
  const grupos=[];
  for(const l of lines){
    if(!grupos.length||(propio&&l.size>=15.5&&!(grupos[grupos.length-1].length===1)))grupos.push([l]);
    else grupos[grupos.length-1].push(l);
  }
  return grupos.map(g=>{
    const title=g[0].t,sec=[];let date='',kind='',sub='',cur=null,i=1;
    if(g[i]&&fechaDe(g[i].t)){
      date=fechaDe(g[i].t);const k=g[i].t.split('·').pop().trim();if(TIPOS.includes(k))kind=k;i++;
      if(propio&&g[i]&&g[i].size<10.5){sub=g[i].t;i++}
    }
    for(;i<g.length;i++){
      const l=g[i];
      const cabecera=propio?l.font===negrita&&l.size<15.5:l.t.length<50&&/[a-záéíóúñ]{3}/i.test(l.t)&&l.t===l.t.toUpperCase()&&!/\d\s*[x×]\s*\d/i.test(l.t);
      if(cabecera){cur={h:l.t,l:[]};sec.push(cur)}
      else{if(!cur){cur={h:'Entreno',l:[]};sec.push(cur)}cur.l.push(l.t)}
    }
    if(!date)date=fechaDe(g.map(l=>l.t).slice(0,6).join(' '));
    const todo=title+' '+sec.map(s=>s.h+' '+s.l.join(' ')).join(' ');
    return {date,kind:kind||tipoDe(todo),title,sub,sec};
  });
}
const leerEntreno=async buf=>leerSesiones(await lineasEntreno(buf));
// texto editable de la vista previa: "# Cabecera" y debajo sus líneas
const secATexto=sec=>sec.map(s=>['# '+s.h,...s.l].join('\n')).join('\n');
function textoASec(t){
  const sec=[];let cur=null;
  for(const raw of t.split('\n')){
    const l=raw.trim();if(!l)continue;
    if(l[0]==='#'){cur={h:l.slice(1).trim()||'Entreno',l:[]};sec.push(cur)}
    else{if(!cur){cur={h:'Entreno',l:[]};sec.push(cur)}cur.l.push(l)}
  }
  return sec;
}
