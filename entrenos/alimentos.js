// Estimación de kcal y proteína a partir del texto de una opción de dieta. Valores orientativos por 100 g.
// [patrón, kcal, proteína, gramos por unidad (0 = hace falta la cantidad), gramos por defecto si no hay número]
const ALIMENTOS=[
  [/pan (de )?centeno/,230,8,40],[/pan (de )?integral|pan de molde integral|tostadas? integral/,250,9,35],[/wasa/,340,10,12],[/pan (de )?(hamburguesa|brioche)/,280,9,70],[/bocadillo/,265,9,100],[/\bpan\b|tostadas?/,265,9,40],
  [/tortitas? de (arroz|ma[ií]z)/,385,8,8],[/crunchy|cereales de avena|granola/,420,9,0,60],[/harina de avena/,380,13,0],[/copos? de avena|\bavena\b|porridge/,375,13,0,50],[/corn ?flakes|cereales/,375,7,0,40],[/crema de arroz/,370,7,0],
  [/batido de prote|concentrado de prote|de prote[ií]nas?$|prote[ií]na( en polvo)?$|prote[ií]na en polvo|scoop|whey|aislad/,380,80,30,30],[/yogur.*prote|skyr|pudding|natillas prote/,70,10,125],[/yogur/,60,5,125],[/queso fresco batido/,46,8,0,200],[/cottage/,85,11,0,100],[/queso (fresco|de burgos)/,100,12,60,60],[/queso (rallado|parmesano)/,350,28,0,15],[/queso/,250,20,0,30],
  [/leche/,42,3.4,200,200],[/bebida (de )?(avena|soja|almendra)/,35,1.5,200,200],[/kefir|k[eé]fir/,55,3.5,125],
  [/jam[oó]n serrano|jam[oó]n ib[eé]rico|lomo embuchado/,200,31,0,50],[/jam[oó]n( cocido| york)?/,110,17,0,60],[/pavo (fiambre|cocido)|fiambre de pavo|lonchas? de pavo/,95,17,20,60],
  [/claras?/,48,10.5,33],[/tortilla (de )?(1|un) huevo/,160,12,60],[/huevos?|tortilla francesa/,143,12.5,60],
  [/hamburguesa/,150,18,120],[/muslitos?/,140,18,60],[/contramuslo|alitas/,170,18,0],[/secreto|presa ib/,210,18,0],[/pollo/,110,23,0],[/pavo/,105,22,0],[/ternera|vaca|buey/,135,21,0],[/solomillo|lomo|cerdo/,130,21,0],[/conejo/,135,21,0],
  [/salm[oó]n/,200,20,0],[/at[uú]n|bonito|melva|caballa/,120,24,0,80],[/merluza|pescado|lubina|dorada|bacalao|rape|lenguado|gallo|emperador|pez espada|panga|perca/,95,19,0],[/langostinos|gambas?|marisco|sepia|calamar|pulpo/,85,17,0],
  [/arroz.*(cocido|hervido)|vasito de arroz/,130,2.7,125],[/arroz/,360,7,0],[/pasta.*cocida/,150,5.5,0],[/pasta|macarr|espagueti|fideos/,355,13,0],[/quinoa|quinua/,365,14,0],[/cusc[uú]s/,360,13,0],[/[ñn]oquis|gnocchi/,160,4,0],
  [/lentejas?|garbanzos?|alubias?|legumbres?|jud[ií]as (blancas|pintas)/,110,8,0],[/patatas?/,77,2,150],[/batata|boniato/,86,1.6,150],[/fajitas?|tortitas? de trigo|wraps?/,300,9,60],[/base de pizza|pizza/,260,10,200],[/noodles/,360,11,0],
  [/aguacate/,160,2,120],[/aceite|\baove\b/,900,0,10,10],[/nueces|nuez/,650,15,5],[/almendras?|frutos secos|anacardos|pistachos/,600,21,1.2],[/crema de (cacahuete|almendra)|mantequilla de cacahuete/,600,25,15,15],[/aceitunas/,150,1,4],
  [/pl[aá]tano/,90,1,120],[/manzana/,52,.3,180],[/pera/,57,.4,170],[/naranja/,47,.9,180],[/mandarinas?/,45,.7,80],[/kiwis?/,60,1.1,80],[/ciruelas?/,46,.7,60],[/higos?/,74,.8,50],[/gelatina/,10,2,100,100],[/melocot[oó]n|nectarina|paraguaya/,40,.9,150],[/pi[ñn]a/,50,.5,120,150],[/sand[ií]a/,30,.6,0,200],[/mel[oó]n/,34,.8,0,200],[/fresas?|fresones/,32,.7,12,150],[/ar[aá]ndanos|frambuesas|frutos rojos/,50,.7,0,50],[/uvas?/,70,.6,0,120],[/d[aá]tiles?/,280,2,8],[/pieza de fruta|\bfruta\b/,55,.6,150,150],
  [/mermelada.*(0|light|sin az)/,35,.5,15,20],[/mermelada/,250,.4,15,20],[/miel/,300,.3,10,10],[/chocolate|cacao (85|70)/,560,9,10,20],[/cacao en polvo/,350,20,5,5],
  [/crema de (verduras|calabaza|calabac[ií]n)|pur[eé] de verduras/,40,1.5,0,300],[/verduras?|ensalada|br[oó]coli|calabac[ií]n|espinacas?|champi[ñn]on|setas?|jud[ií]as verdes|menestra|pimientos?|berenjena|esp[aá]rragos|pisto|gazpacho/,28,2,0,200],[/tomates?/,20,1,120,80],[/cebolla|zanahoria|lechuga|pepino/,28,1,0,80]
];
const sinMarca=s=>s.toLowerCase().replace(/\([^)]*\)/g,' ').replace(/\s+/g,' ').trim();
const NUM={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,media:.5,medio:.5};
// trocea "80 gr de pan, tomate, 60 gr de jamón" en alimentos sueltos; de "manzana o plátano" cuenta el primero
function trozos(lineas){
  return lineas.join('\n').split(/\n|,(?!\d)|;|\+|\.(?=\s|$)|\s(?:con|y|m[aá]s)\s/i).map(x=>x.trim()).filter(Boolean);
}
function alimento(trozo){
  const s=sinMarca(trozo).split(/\s+o\s+(?=(?:\d|un|una|medio|media)?\s*[a-záéíóúñ])/)[0];
  const a=ALIMENTOS.find(x=>x[0].test(s));
  const g=/(\d+(?:[.,]\d+)?)\s*(?:gramos|grs?|g|ml|cc)\b/.exec(s);
  if(!a)return {t:trozo,ok:!g&&!/\d/.test(s),nada:true};
  const [,kcal,p,unidad,def]=a;
  let gramos=0;
  if(g)gramos=+g[1].replace(',','.');
  else{
    const n=/(?:^|\s)(\d+(?:\/\d+)?|un|una|uno|dos|tres|cuatro|cinco|media|medio)\s/.exec(' '+s+' ');
    const cuantos=n?(NUM[n[1]]??(n[1].includes('/')?+n[1].split('/')[0]/+n[1].split('/')[1]:+n[1])):null;
    if(/cucharadita/.test(s))gramos=5*(cuantos||1);
    else if(/cucharada/.test(s))gramos=10*(cuantos||1);
    else if(/\blatas?\b/.test(s))gramos=60*(cuantos||1);
    else if(/\bvaso\b/.test(s))gramos=200*(cuantos||1);
    else if(cuantos!=null&&unidad)gramos=unidad*cuantos;
    else if(cuantos!=null&&def&&!/plato|bol|racion|ración/.test(s))gramos=def*cuantos;
    else gramos=def||unidad||0;
  }
  if(!gramos)return {t:trozo,ok:false};
  return {t:trozo,ok:true,kcal:kcal*gramos/100,p:p*gramos/100};
}
// {kcal, p, faltan:[textos sin contar]}
function estimar(lineas){
  const r={kcal:0,p:0,faltan:[]};
  for(const t of trozos(lineas)){
    const a=alimento(t);
    if(a.kcal!=null){r.kcal+=a.kcal;r.p+=a.p}
    else if(!a.ok)r.faltan.push(t);
  }
  r.kcal=Math.round(r.kcal);r.p=Math.round(r.p);
  return r;
}
