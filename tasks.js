// ---- Kaam, reminders, calendar ----
const TCATS=['Kaam','Bill','Salary','Yaad','Khaas din'];
const TREP=[['','Ek baar'],['weekly','Har hafte'],['monthly','Har mahine'],['yearly','Har saal']];
let tEdit=null,tView='open',calM=today().slice(0,7),selDay=today();
function nextDue(d,r){
  if(r==='weekly')return addDays(d,7);
  const day=+d.slice(8,10),ym=r==='yearly'?(+d.slice(0,4)+1)+'-'+d.slice(5,7):monthAdd(d.slice(0,7),1);
  return ym+'-'+pad(Math.min(day,+addDays(monthAdd(ym,1)+'-01',-1).slice(8,10)));
}
const tasks=()=>items.filter(x=>x.type==='task'&&(scope==='all'||sc(x)===scope));
function dueText(x){
  if(!x.due)return'Tareekh nahi';
  const t=today();return x.due+(x.due<t?' (der ho gayi)':x.due===t?' (aaj)':x.due===addDays(t,1)?' (kal)':'');
}
const tT=h('input'),tD=h('input'),tS=h('select'),tC=h('select'),tR=h('select'),tList=h('div');
tT.placeholder='Kaam ya reminder (jaise bijli bill, salary)';tD.type='date';
tS.append(new Option('Personal','personal'),new Option('Business','business'));
TCATS.forEach(c=>tC.append(new Option(c,c)));
TREP.forEach(([v,l])=>tR.append(new Option(l,v)));
const tSave=btn('Jodo',()=>{
  const title=tT.value.trim();
  if(!title)return msg('Kaam ka naam likho.');
  if(tR.value&&!tD.value)return msg('Dohrane wale kaam ke liye tareekh zaroori hai.');
  msg('');
  const o={type:'task',title,due:tD.value,scope:tS.value,cat:tC.value,rep:tR.value};
  if(tEdit)col.doc(tEdit).update(o).catch(fail);else col.add({...o,done:false,at:Date.now()}).catch(fail);
  tReset();
});
tSave.className='go';
const tCancel=btn('Badlav rad karo',()=>tReset());tCancel.className='go';tCancel.hidden=true;
function tReset(){tEdit=null;tT.value=tD.value='';tR.value='';tC.value='Kaam';tS.value=scope==='business'?'business':'personal';tSave.textContent='Jodo';tCancel.hidden=true}
function tStart(x){
  tEdit=x.id;tT.value=x.title;tD.value=x.due||'';tS.value=sc(x);tC.value=x.cat||'Kaam';tR.value=x.rep||'';
  tSave.textContent='Badlav save karo';tCancel.hidden=false;window.scrollTo(0,0);
}
function complete(x){
  const b=db.batch();b.update(col.doc(x.id),{done:true,doneAt:today()});
  if(x.rep&&x.due){const{id,done,doneAt,...rest}=x;b.set(col.doc(),{...rest,due:nextDue(x.due,x.rep),done:false,at:Date.now()})}
  b.commit().catch(fail);
}
const tSw=h('div','grid');
const tViews=[['open','Baaki'],['done','Ho gaye'],['cal','Calendar']].map(([v,l])=>{const b=btn(l,()=>{tView=v;drawTasks()});b.style.margin='0 0 8px';return b});
tSw.style.gridTemplateColumns='1fr 1fr 1fr';tSw.append(...tViews);
tPane.append(h('div','card',tT,tD,tS,tC,tR,tSave,tCancel),tSw,tList);
function taskRow(x){
  const row=h('div','row'),b=h('b',!x.done&&x.due&&x.due<today()?'neg':'',x.title);
  if(x.rep)b.append(h('span','tag',TREP.find(r=>r[0]===x.rep)[1]));
  row.append(b,h('small','',[dueText(x),x.cat,scope==='all'?(sc(x)==='business'?'Business':'Personal'):''].filter(Boolean).join(' · ')));
  row.append(x.done?btn('Wapas karo',()=>col.doc(x.id).update({done:false}).catch(fail)):btn('Ho gaya',()=>complete(x)),btn('Badlo',()=>tStart(x)),delBtn(x.id));
  return row;
}
function drawCal(box){
  const dow=(new Date(calM+'-01T00:00:00Z').getUTCDay()+6)%7,days=+addDays(monthAdd(calM,1)+'-01',-1).slice(8);
  const tk=tasks(),head=h('div','grid',btn('◀',()=>{calM=monthAdd(calM,-1);drawTasks()}),btn('▶',()=>{calM=monthAdd(calM,1);drawTasks()}));
  head.style.gridTemplateColumns='1fr 1fr';
  const g=h('div');g.style.cssText='display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center;margin:8px 0';
  ['Som','Mang','Budh','Guru','Shuk','Shani','Ravi'].forEach(n=>g.append(h('small','',n)));
  for(let i=0;i<dow;i++)g.append(h('div'));
  for(let d=1;d<=days;d++){
    const ds=calM+'-'+pad(d),nt=tk.filter(x=>!x.done&&x.due===ds).length,nu=C.loans.filter(l=>l.remaining>0&&l.x.due===ds).length;
    const c=btn(String(d),()=>{selDay=ds;drawTasks()}),s=h('small','',(nt?'●'+nt:'')+(nu?' ◆'+nu:'')||'\u00a0');
    c.style.cssText='padding:6px 0;min-height:46px;line-height:1.15';
    if(ds===today()){c.classList.add('on');s.style.color='inherit'}
    if(ds===selDay)c.style.outline='3px solid var(--main)';
    c.append(s);g.append(c);
  }
  box.append(h('b','',calM),head,g,h('small','','● kaam / reminder   ◆ udhaar ki wapsi'));
  const dd=h('div','card',h('b','',selDay));
  tk.filter(x=>x.due===selDay).forEach(x=>dd.append(taskRow(x)));
  C.loans.filter(l=>l.remaining>0&&l.x.due===selDay).forEach(l=>dd.append(h('div','row',h('b',l.x.kind==='get'?'pos':'neg',l.person+' · '+rs(l.remaining)),
    h('small','',l.x.kind==='get'?'Udhaar wapas milna hai':'Udhaar wapas dena hai'))));
  if(dd.children.length===1)dd.append(h('small','','Is din koi kaam nahi.'));
  box.append(dd);
}
function drawTasks(){
  tViews.forEach((b,i)=>b.classList.toggle('on',['open','done','cal'][i]===tView));
  tList.replaceChildren();
  if(tView==='cal'){if(C)drawCal(tList);return}
  const L=tasks().filter(x=>tView==='done'?x.done:!x.done)
    .sort((a,b)=>tView==='done'?(b.doneAt||'').localeCompare(a.doneAt||''):(a.due||'9999').localeCompare(b.due||'9999')||(a.at||0)-(b.at||0));
  if(!L.length)tList.append(h('small','',tView==='done'?'Abhi koi kaam poora nahi hua.':'Koi baaki kaam nahi.'));
  L.slice(0,150).forEach(x=>tList.append(taskRow(x)));
}
const _d2=drawDash;
drawDash=function(){
  _d2();
  const t=today(),L=tasks().filter(x=>!x.done&&x.due&&x.due<=addDays(t,1)).sort((a,b)=>a.due.localeCompare(b.due));
  if(!L.length)return;
  const c=h('div','card',h('b','','Aaj ke kaam / yaad dilana'));
  L.slice(0,5).forEach(x=>c.append(h('div','row',h('b',x.due<t?'neg':'',x.title),h('small','',dueText(x)+' · '+x.cat),btn('Ho gaya',()=>complete(x)))));
  $('dash').prepend(c);
};
const _r3=render;
render=function(){_r3();drawTasks()};
tReset();
if(C)render();
