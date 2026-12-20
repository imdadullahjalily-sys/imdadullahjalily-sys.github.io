firebase.initializeApp({apiKey:"AIzaSyCquqp02FpiqeYImkMOd9sad4mtfMWFPPU",authDomain:"mera-khata-3e631.firebaseapp.com",projectId:"mera-khata-3e631",appId:"1:476492609397:web:cb9313ce72d6244886853c"});
const auth=firebase.auth(),db=firebase.firestore();
db.enablePersistence().catch(()=>{});
const $=id=>document.getElementById(id),msg=t=>$('msg').textContent=t;
const rs=n=>(n<0?'-':'')+'₹'+Math.abs(Math.round(n*100)/100).toLocaleString('en-IN');
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const nowT=()=>new Date().toTimeString().slice(0,5);
const fail=e=>msg('Nahi hua: '+(e&&e.message||e));
function h(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;for(const k of kids.flat())if(k!=null)e.append(k);return e}
function btn(label,fn){const b=h('button','',label);b.onclick=fn;return b}
let items=[],scope='personal',tab='home',editing=null,col,stop,C=null;

// ---- login ----
const cred=()=>[$('em').value.trim(),$('pw').value];
$('in').onclick=()=>{msg('');auth.signInWithEmailAndPassword(...cred()).catch(fail)};
$('up').onclick=()=>{msg('');auth.createUserWithEmailAndPassword(...cred()).catch(fail)};
$('fp').onclick=()=>auth.sendPasswordResetEmail(cred()[0]).then(()=>msg('Email check karo (spam bhi).')).catch(fail);
$('out').onclick=()=>auth.signOut();
auth.onAuthStateChanged(u=>{
  if(stop)stop();
  items=[];$('login').hidden=!!u;$('app').hidden=!u;$('nav').hidden=!u;$('pw').value='';msg('');
  if(!u)return;
  col=db.collection('users').doc(u.uid).collection('items');
  stop=col.onSnapshot(s=>{
    items=s.docs.map(d=>({...d.data(),id:d.id}));
    render();
    if(!s.metadata.fromCache)runRecur();
  },fail);
});
function runRecur(){
  const d=recurDue(items,today());
  if(!d.out.length&&!d.upd.length)return;
  const b=db.batch();
  d.out.forEach(o=>b.set(col.doc(o.id),o.data));
  d.upd.forEach(u=>b.update(col.doc(u.id),{last:u.last}));
  b.commit().catch(fail);
}

// ---- tabs and scope ----
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>{
  tab=b.dataset.t;
  document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('on',x===b));
  ['home','khata','udhaar','note','photo','more'].forEach(t=>$(t).hidden=t!==tab);
  window.scrollTo(0,0);
});
document.querySelectorAll('#sw button').forEach(b=>b.onclick=()=>{
  scope=b.dataset.s;
  document.querySelectorAll('#sw button').forEach(x=>x.classList.toggle('on',x===b));
  if(scope!=='all'){$('fScope').value=scope;$('rScope').value=scope}
  render();
});

// ---- helpers ----
function fill(sel,opts){
  const v=sel.value;sel.replaceChildren();
  opts.forEach(([val,l])=>sel.append(new Option(l,val)));
  if(opts.some(o=>o[0]===v))sel.value=v;
}
const cats=()=>D_CATS.concat(items.filter(x=>x.type==='cat').map(x=>x.name));
const accOpts=s=>C.accs.filter(a=>a.scope===s).map(a=>[a.acc,a.name+(a.kind==='cash'?'':' ('+(a.kind==='bank'?'Bank':'Savings')+')')]);
function fillSelects(){
  const co=[['','Category (koi nahi)']].concat(cats().map(c=>[c,c]));
  fill($('cat'),co);fill($('rCat'),co);
  fill($('acc'),accOpts($('fScope').value));fill($('to'),accOpts($('fScope').value));
  fill($('rAcc'),accOpts($('rScope').value));
}
function kindUI(){
  const k=$('kind').value;
  $('cat').hidden=!(k==='in'||k==='out');
  $('to').hidden=k!=='xfer';
  const loan=k==='owe'||k==='get';
  $('due').hidden=!loan;$('dueL').hidden=!loan;
  $('what').placeholder=loan?'Kiska naam (zaroori)':'Note / kis liye';
}
$('kind').onchange=kindUI;
$('fScope').onchange=()=>{if(C)fillSelects()};
$('rScope').onchange=()=>{if(C)fillSelects()};
function delBtn(id,extra){
  let sure=false;
  return btn('Delete',e=>{
    if(!sure){sure=true;e.target.textContent='Pakka? Dobara dabao';return}
    col.doc(id).delete().catch(fail);if(extra)extra();
  });
}
function delLoanBtn(id){
  let sure=false;
  return btn('Delete',e=>{
    if(!sure){sure=true;e.target.textContent='Pakka? Dobara dabao';return}
    const b=db.batch();b.delete(col.doc(id));
    items.filter(x=>x.type==='pay'&&x.loan===id).forEach(p=>b.delete(col.doc(p.id)));
    b.commit().catch(fail);
  });
}
function accName(x){
  const a=C.accs.find(a=>a.key===(sc(x)+':'+(x.acc||'cash')));return a?a.name:'?';
}

// ---- Home ----
function stat(label,val,cls){const c=h('div','card',h('small','',label),h('b',cls||'',val));return c}
function drawDash(){
  const d=$('dash');d.replaceChildren();
  const t=C.tot,s=C.st;
  d.append(h('div','card',h('small','',scope==='all'?'Total balance (Personal + Business)':'Total balance'),h('div','big '+(t.total<0?'neg':''),rs(t.total))));
  d.append(h('div','grid3',stat('Cash',rs(t.cash)),stat('Bank',rs(t.bank)),stat('Savings',rs(t.savings))));
  d.append(h('div','grid',stat('Aaj income',rs(s.inToday),'pos'),stat('Aaj kharcha',rs(s.outToday),'neg'),stat('Is mahine income',rs(s.inMonth),'pos'),stat('Is mahine kharcha',rs(s.outMonth),'neg')));
  if(C.budget>0){
    const p=s.outMonth/C.budget*100;
    const i=h('i',p>100?'over':'');i.style.width=Math.min(100,p)+'%';
    d.append(h('div','card',h('small','','Mahine ka budget: '+rs(C.budget)),h('div','bar',i),
      h('b',p>100?'neg':'',p>100?rs(s.outMonth-C.budget)+' zyada kharch hua':rs(C.budget-s.outMonth)+' bacha ('+Math.round(p)+'% kharch)')));
  }else d.append(h('div','card',h('small','','Budget set nahi hai. "Zyada" tab mein set karo.')));
  d.append(h('div','grid',stat('Mujhe lena hai',rs(s.get)),stat('Mujhe dena hai',rs(s.owe))));
  const soon=C.loans.filter(l=>l.remaining>0&&l.x.due&&l.x.due<=addDays(today(),3)).sort((a,b)=>a.x.due.localeCompare(b.x.due));
  if(soon.length){
    const rc=h('div','card',h('b','','Udhaar yaad dilana'));
    soon.slice(0,5).forEach(l=>rc.append(h('div','row',h('b',l.overdue?'neg':'',l.person+' · '+rs(l.remaining)),
      h('small','',(l.x.kind==='get'?'Mujhe lena hai':'Mujhe dena hai')+' · wapsi: '+l.x.due+(l.overdue?' (der ho gayi)':'')))));
    d.append(rc);
  }
  const max=Math.max(1,...C.series.flatMap(x=>[x.in,x.out]));
  const ch=h('div','chart');
  for(const x of C.series){
    const a=h('i'),b=h('i');a.style.background='var(--main)';b.style.background='var(--red)';
    a.style.height=Math.max(2,x.in/max*90)+'px';b.style.height=Math.max(2,x.out/max*90)+'px';
    ch.append(h('div','',h('span','',a,b),x.m.slice(5)));
  }
  d.append(h('div','card',h('small','','Income (hara) vs Kharcha (laal), pichhle 6 mahine'),ch));
  const rec=money().slice(0,5);
  const c=h('div','card',h('b','','Haal ki entries'));
  if(!rec.length)c.append(h('small','','Abhi koi entry nahi.'));
  rec.forEach(x=>c.append(rowOf(x,false)));
  d.append(c);
}

// ---- Khata ----
const inScope=x=>scope==='all'||sc(x)===scope;
function money(){
  return items.filter(x=>x.type==='money'&&inScope(x))
    .sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||'')||(b.at||0)-(a.at||0));
}
function rowOf(x,actions){
  const row=h('div','row');
  let t;
  if(x.kind==='xfer'){
    const to=C.accs.find(a=>a.key===sc(x)+':'+x.to);
    t=rs(x.amt)+'  Transfer: '+accName(x)+' → '+(to?to.name:'?');
  }else{
    t=rs(x.amt)+'  '+KINDS[x.kind];
    const L=C.loanMap[x.id];
    if(L)t+=L.remaining<=0?' (chukta)':L.paid>0?' (baaki '+rs(L.remaining)+')':'';
  }
  const b=h('b',x.kind==='in'||x.kind==='owe'?'pos':x.kind==='xfer'?'':'neg',t);
  if(scope==='all')b.append(h('span','tag',sc(x)==='business'?'Business':'Personal'));
  row.append(b);
  row.append(h('small','',[x.date+(x.time?' '+x.time:''),x.due?'wapsi: '+x.due:'',x.cat,x.kind==='xfer'?'':accName(x),x.what].filter(Boolean).join(' · ')));
  if(actions){
    const loan=x.kind==='owe'||x.kind==='get';
    if(loan)row.append(btn('Udhaar dekho',()=>document.querySelector('#nav [data-t=udhaar]').click()));
    row.append(btn('Badlo',()=>startEdit(x)),loan?delLoanBtn(x.id):delBtn(x.id));
  }
  return row;
}
function drawKhata(){
  const q=$('q').value.trim().toLowerCase(),fk=$('fKind').value;
  const l=$('lMoney');l.replaceChildren();
  let n=0;
  for(const x of money()){
    if(fk&&x.kind!==fk)continue;
    if(q&&![x.what,x.cat,String(x.amt),accName(x),KINDS[x.kind]].join(' ').toLowerCase().includes(q))continue;
    if(n++>=200)break;
    l.append(rowOf(x,true));
  }
  if(!n)l.append(h('small','','Koi entry nahi mili.'));
}
$('q').oninput=()=>C&&drawKhata();$('fKind').onchange=()=>C&&drawKhata();
function startEdit(x){
  editing=x.id;
  $('kind').value=x.kind;kindUI();$('amt').value=x.amt;$('fScope').value=sc(x);fillSelects();
  $('cat').value=x.cat||'';$('acc').value=x.acc||'cash';if(x.to)$('to').value=x.to;
  $('what').value=x.what||'';$('due').value=x.due||'';$('date').value=x.date||today();$('time').value=x.time||'';
  $('addM').textContent='Badlav save karo';$('cancel').hidden=false;
  document.querySelector('#nav [data-t=khata]').click();
}
function endEdit(){
  editing=null;$('addM').textContent='Entry save karo';$('cancel').hidden=true;
  $('amt').value=$('what').value=$('due').value='';$('date').value=today();$('time').value=nowT();
}
$('cancel').onclick=endEdit;
$('addM').onclick=()=>{
  const k=$('kind').value,amt=Number($('amt').value);
  if(!(amt>0))return msg('Pehle sahi raqam likho.');
  const loan=k==='owe'||k==='get';
  if(loan&&!$('what').value.trim())return msg('Udhaar ke liye naam likhna zaroori hai.');
  const o={type:'money',kind:k,amt,scope:$('fScope').value,acc:$('acc').value||'cash',cat:(k==='in'||k==='out')?$('cat').value:'',
    what:$('what').value.trim(),date:$('date').value||today(),time:$('time').value||'',due:loan?$('due').value:''};
  if(k==='xfer'){
    o.to=$('to').value;
    if(!o.to||o.to===o.acc)return msg('Transfer ke liye do alag account chuno.');
  }else o.to='';
  msg('');
  const p=editing?col.doc(editing).update(o):col.add({...o,at:Date.now()});
  p.catch(fail);endEdit();
};

// ---- Notes / Photos ----
function drawNotes(){
  const l=$('lNote');l.replaceChildren();
  items.filter(x=>x.type==='note').sort((a,b)=>(b.at||0)-(a.at||0)).forEach(x=>{
    const body=h('div','',x.body||'');body.style.whiteSpace='pre-wrap';
    l.append(h('div','row',h('b','',x.title||'Note'),body,h('small','',x.date||''),delBtn(x.id)));
  });
}
function drawPhotos(){
  const l=$('lPhoto');l.replaceChildren();
  items.filter(x=>x.type==='photo').sort((a,b)=>(b.at||0)-(a.at||0)).forEach(x=>{
    const img=h('img');img.src=x.img;img.alt=x.title||'Photo';
    l.append(h('div','row',h('b','',x.title||'Photo'),img,h('small','',x.date||''),delBtn(x.id)));
  });
}
$('addN').onclick=()=>{
  const title=$('nTitle').value.trim(),body=$('nBody').value.trim();
  if(!title&&!body)return msg('Note khali hai.');
  col.add({type:'note',title,body,date:today(),at:Date.now()}).catch(fail);$('nTitle').value=$('nBody').value='';
};
$('addP').onclick=async()=>{
  const f=$('pFile').files[0];
  if(!f)return msg('Pehle photo chuno.');
  try{
    const bm=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Ye photo khul nahi payi, koi doosri chuno.'));i.src=URL.createObjectURL(f)}),c=document.createElement('canvas');
    let size=1200,img;
    do{
      const k=Math.min(1,size/Math.max(bm.width,bm.height));
      c.width=bm.width*k;c.height=bm.height*k;
      c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
      img=c.toDataURL('image/jpeg',0.7);size*=0.8;
    }while(img.length>700000);
    col.add({type:'photo',img,title:$('pName').value.trim(),date:today(),at:Date.now()}).catch(fail);
    $('pFile').value=$('pName').value='';
  }catch(e){fail(e)}
};

function render(){
  C=calc(items,scope,today());
  fillSelects();kindUI();
  if(!$('date').value)$('date').value=today();
  if(!$('time').value)$('time').value=nowT();
  drawDash();drawKhata();drawUdhaar();drawNotes();drawPhotos();drawMore();
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
