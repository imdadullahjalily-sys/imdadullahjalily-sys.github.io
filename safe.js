 // ---- Security: PIN lock, backup, restore ----
let unlocked=false,hiddenAt=0,tries=0,fileText='',pendingN=0;
const pinKey=()=>'mk-pin-'+(auth.currentUser?auth.currentUser.uid:'');
const hasPin=()=>!!localStorage.getItem(pinKey());
async function hashPin(p){
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(auth.currentUser.uid+':'+p));
  return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function numIn(ph){const i=h('input');i.type='password';i.inputMode='numeric';i.maxLength=4;i.placeholder=ph;return i}

// ---- lock screen ----
const lockEl=h('div'),lockIn=numIn('PIN'),lockMsg=h('small','','');
lockEl.hidden=true;
lockEl.style.cssText='position:fixed;inset:0;z-index:99;background:var(--bg);padding:24px';
const lockBox=h('div','',h('h1','','Mera Khata'),h('p','','PIN likho'),lockIn,lockMsg);
lockBox.style.cssText='max-width:360px;margin:18vh auto 0';
const lockOk=btn('Kholo',async()=>{
  if(!/^\d{4}$/.test(lockIn.value)){lockMsg.textContent='4 ank ka PIN likho.';return}
  if(await hashPin(lockIn.value)===localStorage.getItem(pinKey())){
    unlocked=true;tries=0;lockIn.value='';lockMsg.textContent='';lockEl.hidden=true;return;
  }
  lockIn.value='';
  if(++tries>=5){localStorage.removeItem(pinKey());lockEl.hidden=true;auth.signOut();return}
  lockMsg.textContent='PIN galat hai. '+(5-tries)+' koshish baaki.';
});
lockOk.className='go';
lockBox.append(lockOk,twoTap('PIN bhool gaye (logout)',()=>{localStorage.removeItem(pinKey());unlocked=false;lockEl.hidden=true;auth.signOut()}));
lockEl.append(lockBox);document.body.append(lockEl);
function checkLock(){
  if(auth.currentUser&&!unlocked&&hasPin()){lockEl.hidden=false;lockIn.focus()}
}
$('in').addEventListener('click',()=>{unlocked=true});
$('up').addEventListener('click',()=>{unlocked=true});
auth.onAuthStateChanged(u=>{if(!u){unlocked=false;lockEl.hidden=true}else checkLock();refreshPin()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hiddenAt=Date.now();
  else if(hiddenAt&&Date.now()-hiddenAt>60000){unlocked=false;checkLock()}
});

// ---- Zyada tab: PIN + backup cards ----
const pinIn=numIn('4 ank ka PIN'),pinSt=h('small','','');
const pinBtn=btn('PIN set karo',async()=>{
  const p=pinIn.value;
  if(!/^\d{4}$/.test(p))return pinSt.textContent='PIN 4 ank ka hona chahiye (sirf number).';
  if(hasPin()){
    if(await hashPin(p)!==localStorage.getItem(pinKey()))return pinSt.textContent='Ye PIN galat hai.';
    localStorage.removeItem(pinKey());pinIn.value='';refreshPin('PIN hata diya.');return;
  }
  localStorage.setItem(pinKey(),await hashPin(p));unlocked=true;pinIn.value='';
  refreshPin('PIN laga diya. App dobara kholne par PIN poochhegi.');
});
pinBtn.className='go';
function refreshPin(t){
  pinBtn.textContent=hasPin()?'PIN hatao (purana PIN likho)':'PIN set karo';
  pinSt.textContent=t||(hasPin()?'PIN laga hua hai.':'PIN nahi laga.');
}

const bkSt=h('small','','');
const fileIn=h('input');fileIn.type='file';fileIn.accept='.json,application/json';
const pasteIn=h('textarea');pasteIn.rows=3;pasteIn.placeholder='Ya backup ka text yahan paste karo';
const dstr=()=>today();
async function sendFile(name,text,type){
  const f=new File([text],name,{type});
  try{
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return true}
  }catch(e){if(e&&e.name==='AbortError')return false}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();
  return true;
}
function backupText(photos){
  const rows=items.filter(x=>photos||x.type!=='photo');
  return JSON.stringify({app:'mera-khata',v:1,at:new Date().toISOString(),items:rows});
}
async function doBackup(photos){
  bkSt.textContent='Ban raha hai…';
  try{
    const ok=await sendFile('mera-khata-backup-'+dstr()+'.json',backupText(photos),'application/json');
    if(ok){localStorage.setItem('mk-bk',Date.now());render();bkSt.textContent='Backup ban gaya. File ko Drive, WhatsApp ya email par sambhal lo.'}
    else bkSt.textContent='Rad kar diya.';
  }catch(e){bkSt.textContent='Nahi hua: '+e.message}
}
const csvCell=v=>{v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
function csvText(){
  const rows=[['Date','Time','Type','Amount','Scope','Account','Category','Person/Note','Wapsi date']];
  items.filter(x=>x.type==='money').sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.at||0)-(b.at||0))
    .forEach(x=>rows.push([x.date,x.time||'',KINDS[x.kind],x.amt,sc(x)==='business'?'Business':'Personal',accName(x),x.cat||'',x.what||'',x.due||'']));
  return'\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
}
function parseBackup(text){
  let j;try{j=JSON.parse(text)}catch(e){throw new Error('Ye backup file sahi nahi hai.')}
  if(!j||j.app!=='mera-khata'||!Array.isArray(j.items))throw new Error('Ye Mera Khata ka backup nahi lagta.');
  return j.items.filter(x=>x&&typeof x.id==='string'&&x.id&&!x.id.includes('/')&&typeof x.type==='string');
}
async function doRestore(rows){
  let b=db.batch(),n=0,size=0,done=0;
  for(const r of rows){
    const{id,...data}=r,s=JSON.stringify(data).length;
    if(n>=400||size+s>8e6){await b.commit();b=db.batch();n=0;size=0}
    b.set(col.doc(id),data);n++;size+=s;done++;
  }
  if(n)await b.commit();
  return done;
}
fileIn.onchange=()=>{
  const f=fileIn.files[0];if(!f)return;
  const r=new FileReader();r.onload=()=>{fileText=String(r.result);pendingN=0;bkSt.textContent='File chuni: '+f.name};r.readAsText(f);
};
let sureRestore=false;
const restoreBtn=btn('Restore karo',async()=>{
  try{
    const rows=parseBackup(fileText||pasteIn.value.trim());
    if(!rows.length)return bkSt.textContent='Backup mein koi entry nahi mili.';
    if(!sureRestore||pendingN!==rows.length){
      sureRestore=true;pendingN=rows.length;
      bkSt.textContent=rows.length+' entries mili. Purana data nahi hatega. Jo entry dono mein ek hi hai wo backup wali se badal jayegi. Pakka karne ke liye "Restore karo" dobara dabao.';
      return;
    }
    sureRestore=false;bkSt.textContent='Restore ho raha hai…';
    const n=await doRestore(rows);
    bkSt.textContent=n+' entries wapas aa gayi.';fileText='';pasteIn.value='';fileIn.value='';
  }catch(e){bkSt.textContent=e.message}
});
restoreBtn.className='go';
const mk=(t,fn)=>{const b=btn(t,fn);b.className='go';b.style.marginBottom='8px';return b};
const pinCard=h('div','card',h('b','','PIN lock'),pinIn,pinBtn,pinSt,
  h('small','','Ye PIN sirf is phone par roakta hai. Asli suraksha aapka email-password login hai. PIN bhool jao to "PIN bhool gaye" se logout karke dobara login karo.'));
const bkCard=h('div','card',h('b','','Backup aur restore'),
  mk('Backup banao (photos ke saath)',()=>doBackup(true)),
  mk('Backup banao (bina photos, chhota)',()=>doBackup(false)),
  mk('Khata ki CSV (Excel ke liye)',async()=>{try{await sendFile('mera-khata-'+dstr()+'.csv',csvText(),'text/csv')}catch(e){bkSt.textContent=e.message}}),
  h('b','','Restore'),fileIn,pasteIn,restoreBtn,bkSt);
$('out').parentElement.before(h('h2','','Suraksha'),pinCard,bkCard);
refreshPin();

// ---- Home: backup yaad dilana ----
const _drawDash=drawDash;
drawDash=function(){
  _drawDash();
  if(!items.some(x=>x.type==='money'))return;
  const last=+localStorage.getItem('mk-bk')||0,days=(Date.now()-last)/864e5;
  if(last&&days<7)return;
  $('dash').prepend(h('div','card',h('b','',last?'Backup liye '+Math.floor(days)+' din ho gaye':'Abhi tak backup nahi liya'),
    h('small','','Data ki ek copy apne paas rakhna achha hai.'),btn('Backup lo',()=>document.querySelector('#nav [data-t=more]').click())));
};
checkLock();
if(C)render();
