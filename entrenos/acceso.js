// Acceso con usuario y contraseña, sin servidor. acceso.json (público) guarda, cifrada con la contraseña,
// la llave de GitHub que solo abre el repositorio de ese atleta. La contraseña no se guarda en ningún sitio.
const ACC_ITER=600000;
const accHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const accB64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const accBin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const accUser=async u=>accHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('entrenos:'+u.trim().toLowerCase())));
async function accKey(pass,salt,use){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ACC_ITER},base,{name:'AES-GCM',length:256},false,[use]);
}
async function accSeal(pass,data){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await accKey(pass,salt,'encrypt'),new TextEncoder().encode(JSON.stringify(data)));
  return {s:accB64(salt),i:accB64(iv),d:accB64(c)};
}
async function accOpen(user,pass){
  const r=await fetch('acceso.json',{cache:'no-store'});
  const e=r.ok?(await r.json())[await accUser(user)]:null;
  if(!e)throw new Error('usuario o contraseña incorrectos');
  try{
    const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:accBin(e.i)},await accKey(pass.trim().toLowerCase(),accBin(e.s),'decrypt'),accBin(e.d));
    return JSON.parse(new TextDecoder().decode(p));
  }catch(x){throw new Error('usuario o contraseña incorrectos')}
}
// 12 caracteres al azar sin letras que se confunden: unos 59 bits, no se puede sacar probando
function accPassword(){
  const A='abcdefghjkmnpqrstuvwxyz23456789';let s='';
  while(s.length<12){const x=crypto.getRandomValues(new Uint8Array(1))[0];if(x<A.length*8)s+=A[x%A.length]}
  return s.match(/.{4}/g).join('-');
}
