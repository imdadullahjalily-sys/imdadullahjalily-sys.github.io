// ---- Notes: pin, category, search, edit  +  switch Notes | Kaam ----
const NCATS=['Aam','Zaroori','Idea','Hisaab','Other'];
let nEdit=null;
const nSec=$('note');nSec.replaceChildren();
const nSw=h('div','grid',btn('Notes',()=>nGo('n')),btn('Kaam / Calendar',()=>nGo('t')));
nSw.style.marginBottom='10px';
const nPane=h('div'),tPane=h('div');tPane.id='tPane';
nSec.append(nSw,nPane,tPane);
function nGo(t){nPane.hidden=t!=='n';tPane.hidden=t!=='t';nSw.children[0].classList.toggle('on',t==='n');nSw.children[1].classList.toggle('on',t==='t')}
nGo('n');
const nT=h('input'),nB=h('textarea'),nS=h('select'),nC=h('select'),nPin=h('input'),nQ=h('input'),nF=h('select'),nList=h('div');
nT.placeholder='Title';nB.rows=4;nB.placeholder='Yahan likho';
nS.append(new Option('Personal','personal'),new Option('Business','business'));
NCATS.forEach(c=>nC.append(new Option(c,c)));
nPin.type='checkbox';nPin.style.cssText='width:auto;margin-right:6px';
nQ.placeholder='Notes mein dhoondo';
nF.append(new Option('Sab category',''));NCATS.forEach(c=>nF.append(new Option(c,c)));
const nSave=btn('Note save karo',()=>{
  const o={type:'note',title:nT.value.trim(),body:nB.value.trim(),scope:nS.value,cat:nC.value,pin:nPin.checked};
  if(!o.title&&!o.body)return msg('Note khali hai.');
  msg('');
  if(nEdit)col.doc(nEdit).update(o).catch(fail);else col.add({...o,date:today(),at:Date.now()}).catch(fail);
  nReset();
});
nSave.className='go';
const nCancel=btn('Badlav rad karo',()=>nReset());nCancel.className='go';nCancel.hidden=true;
function nReset(){
  nEdit=null;nT.value=nB.value='';nS.value=scope==='business'?'business':'personal';nC.value='Aam';nPin.checked=false;
  nSave.textContent='Note save karo';nCancel.hidden=true;
}
function nStart(x){
  nEdit=x.id;nT.value=x.title||'';nB.value=x.body||'';nS.value=sc(x);nC.value=x.cat||'Aam';nPin.checked=!!x.pin;
  nSave.textContent='Badlav save karo';nCancel.hidden=false;window.scrollTo(0,0);
}
nPane.append(h('div','card',nT,nB,nS,nC,h('label','',nPin,'Upar pin karo'),nSave,nCancel),nQ,nF,nList);
nQ.oninput=()=>drawNotes();nF.onchange=()=>drawNotes();
drawNotes=function(){
  const q=nQ.value.trim().toLowerCase(),f=nF.value;nList.replaceChildren();
  const L=items.filter(x=>x.type==='note'&&(scope==='all'||sc(x)===scope)&&(!f||(x.cat||'Aam')===f)
    &&(!q||((x.title||'')+' '+(x.body||'')).toLowerCase().includes(q)))
    .sort((a,b)=>(b.pin?1:0)-(a.pin?1:0)||(b.at||0)-(a.at||0));
  if(!L.length)nList.append(h('small','','Koi note nahi mila.'));
  L.forEach(x=>{
    const body=h('div','',x.body||'');body.style.whiteSpace='pre-wrap';
    const t=h('b','',(x.pin?'📌 ':'')+(x.title||'Note'),h('span','tag',x.cat||'Aam'));
    if(scope==='all')t.append(h('span','tag',sc(x)==='business'?'Business':'Personal'));
    nList.append(h('div','row',t,body,h('small','',x.date||''),
      btn(x.pin?'Pin hatao':'Pin karo',()=>col.doc(x.id).update({pin:!x.pin}).catch(fail)),btn('Badlo',()=>nStart(x)),delBtn(x.id)));
  });
};
document.head.append(Object.assign(document.createElement('script'),{src:'tasks.js'}));
if(C)render();
