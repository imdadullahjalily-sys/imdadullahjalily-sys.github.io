// ---- Reports: din / hafta / mahina / saal, PDF aur Excel (CSV) ----
const RK={day:'Din',week:'Hafta',month:'Mahina',year:'Saal'};
let rKind='month',rDate=today();
function rangeOf(k,d){
  if(k==='day')return{a:d,b:d,label:d};
  if(k==='week'){const dow=(new Date(d+'T00:00:00Z').getUTCDay()+6)%7,a=addDays(d,-dow),b=addDays(a,6);return{a,b,label:a+' se '+b}}
  if(k==='month'){const m=d.slice(0,7);return{a:m+'-01',b:addDays(monthAdd(m,1)+'-01',-1),label:m}}
  const y=d.slice(0,4);return{a:y+'-01-01',b:y+'-12-31',label:y};
}
function shiftDate(k,d,n){
  if(k==='day')return addDays(d,n);
  if(k==='week')return addDays(d,7*n);
  if(k==='month')return monthAdd(d.slice(0,7),n)+'-01';
  return(+d.slice(0,4)+n)+'-01-01';
}
function reportData(items,scope,accs,a,b,k){
  const R={inc:0,exp:0,save:0,cat:{},catI:{},days:{},rows:[]};
  const kindOf=(x,id)=>{const q=accs.find(z=>z.key===sc(x)+':'+id);return q?q.kind:''};
  for(const x of items){
    if(x.type!=='money'||!(scope==='all'||sc(x)===scope)||!x.date||x.date<a||x.date>b)continue;
    R.rows.push(x);
    const amt=+x.amt||0,c=x.cat||'Bina category';
    if(x.kind==='in'||x.kind==='out'){
      const key=k==='year'?x.date.slice(0,7):x.date;
      (R.days[key]=R.days[key]||{in:0,out:0})[x.kind]+=amt;
      if(x.kind==='in'){R.inc+=amt;R.catI[c]=(R.catI[c]||0)+amt}
      else{R.exp+=amt;R.cat[c]=(R.cat[c]||0)+amt}
    }else if(x.kind==='xfer'){
      const to=kindOf(x,x.to),from=kindOf(x,x.acc||'cash');
      if(to==='savings'&&from!=='savings')R.save+=amt;
      else if(from==='savings'&&to!=='savings')R.save-=amt;
    }
  }
  R.net=R.inc-R.exp;
  R.rows.sort((p,q)=>(q.date||'').localeCompare(p.date||'')||(q.time||'').localeCompare(p.time||'')||(q.at||0)-(p.at||0));
  const list=o=>Object.entries(o).map(([name,amt])=>({name,amt})).sort((p,q)=>q.amt-p.amt);
  R.catL=list(R.cat);R.catIL=list(R.catI);R.series=[];
  if(k==='week'||k==='month'){for(let d=a;d<=b;d=addDays(d,1))R.series.push({l:d.slice(8),...(R.days[d]||{in:0,out:0})})}
  else if(k==='year'){for(let i=1;i<=12;i++)R.series.push({l:pad(i),...(R.days[a.slice(0,4)+'-'+pad(i)]||{in:0,out:0})})}
  return R;
}
const netLabel=()=>scope==='business'?'Profit / Loss':scope==='personal'?'Bachat (Income - Kharcha)':'Net (Income - Kharcha)';
const scopeLabel=()=>scope==='business'?'Business':scope==='personal'?'Personal':'Personal + Business';

// ---- screen ----
const rep=h('section'),rK=h('select'),rD=h('input'),rBody=h('div');
rep.hidden=true;rK.append(...Object.entries(RK).map(([v,l])=>new Option(l+' ki report',v)));rK.value=rKind;
rD.type='date';rD.value=rDate;
const rNav=h('div','grid',btn('◀ Pichla',()=>{rDate=shiftDate(rKind,rDate,-1);rD.value=rDate;renderReport()}),btn('Agla ▶',()=>{rDate=shiftDate(rKind,rDate,1);rD.value=rDate;renderReport()}));
rK.onchange=()=>{rKind=rK.value;renderReport()};
rD.onchange=()=>{if(rD.value){rDate=rD.value;renderReport()}};
const rTitle=h('h2','','Reports'),rSt=h('small','','');
const rBtns=h('div','grid');
rBtns.append(btn('PDF banao',()=>doPdf()),btn('Excel (CSV) banao',()=>doCsv()));
rep.append(btn('← Wapas',()=>document.querySelector('#nav [data-t=home]').click()),rTitle,rK,rD,rNav,rBody,rBtns,rSt);
$('app').append(rep);
let RD=null,RR=null;
function renderReport(){
  if(!C)return;
  RR=rangeOf(rKind,rDate);RD=reportData(items,scope,C.accs,RR.a,RR.b,rKind);
  rTitle.textContent=RK[rKind]+' ki report · '+scopeLabel();
  rBody.replaceChildren();
  const net=RD.net;
  rBody.append(h('small','',RR.label),
    h('div','grid',stat('Income',rs(RD.inc),'pos'),stat('Kharcha',rs(RD.exp),'neg'),
      stat(netLabel(),rs(net),net<0?'neg':'pos'),stat('Savings mein jama (transfer)',rs(RD.save))));
  if(RD.series.length){
    const mx=Math.max(1,...RD.series.flatMap(x=>[x.in,x.out])),ch=h('div','chart');
    RD.series.forEach((x,i)=>{
      const a=h('i'),b=h('i');a.style.background='var(--main)';b.style.background='var(--red)';
      a.style.height=Math.max(2,x.in/mx*90)+'px';b.style.height=Math.max(2,x.out/mx*90)+'px';
      const lb=h('div','',h('span','',a,b),RD.series.length>12&&i%5&&i!==RD.series.length-1?'':x.l);lb.style.fontSize='10px';ch.append(lb);
    });
    rBody.append(h('div','card',h('small','','Income (hara) vs Kharcha (laal)'),ch));
  }
  const cats=(t,L,tot)=>{
    const c=h('div','card',h('b','',t));
    if(!L.length)c.append(h('small','','Is period mein koi entry nahi.'));
    L.forEach(x=>{const i=h('i');i.style.width=(tot?x.amt/tot*100:0)+'%';
      c.append(h('div','',h('small','',x.name+' · '+rs(x.amt)+' ('+Math.round(tot?x.amt/tot*100:0)+'%)'),h('div','bar',i)))});
    return c;
  };
  rBody.append(cats('Kharcha category ke hisaab se',RD.catL,RD.exp),cats('Income category ke hisaab se',RD.catIL,RD.inc));
  const tc=h('div','card',h('b','','Entries ('+RD.rows.length+')'));
  RD.rows.slice(0,100).forEach(x=>tc.append(rowOf(x,false)));
  if(RD.rows.length>100)tc.append(h('small','','Baaki entries PDF/Excel mein milengi.'));
  if(!RD.rows.length)tc.append(h('small','','Is period mein koi entry nahi.'));
  rBody.append(tc);
}
function openReports(){
  ['home','khata','udhaar','note','photo','more'].forEach(t=>$(t).hidden=true);
  document.querySelectorAll('#nav button').forEach(x=>x.classList.remove('on'));
  rep.hidden=false;renderReport();window.scrollTo(0,0);
}
document.querySelectorAll('#nav button').forEach(b=>b.addEventListener('click',()=>{rep.hidden=true}));

// ---- export ----
function reportCsv(){
  const L=[['Report',RK[rKind]+' · '+scopeLabel()],['Period',RR.label],['Income',RD.inc],['Kharcha',RD.exp],[netLabel(),RD.net],[],
    ['Date','Time','Type','Amount','Scope','Account','Category','Person/Note','Wapsi date']];
  RD.rows.slice().reverse().forEach(x=>L.push([x.date,x.time||'',KINDS[x.kind],x.amt,sc(x)==='business'?'Business':'Personal',accName(x),x.cat||'',x.what||'',x.due||'']));
  return'\ufeff'+L.map(r=>r.map(csvCell).join(',')).join('\r\n');
}
async function doCsv(){
  try{await sendFile('report-'+rKind+'-'+RR.a+'.csv',reportCsv(),'text/csv');rSt.textContent='CSV ban gayi. Excel ya Google Sheets mein khol sakte ho.'}
  catch(e){rSt.textContent='Nahi hua: '+e.message}
}
const pa=h('div');pa.id='printArea';document.body.append(pa);
document.head.append(h('style','',`#printArea{display:none}
@media print{body>*:not(#printArea){display:none!important}body{background:#fff!important}
#printArea{display:block!important;color:#000;background:#fff;font:13px system-ui,sans-serif;padding:8px}
#printArea table{border-collapse:collapse;width:100%;margin:6px 0 14px}
#printArea td,#printArea th{border:1px solid #888;padding:3px 6px;text-align:left}#printArea h3{margin:10px 0 2px}}`));
function ptable(head,rows){
  const t=h('table'),tr=h('tr');head.forEach(x=>tr.append(h('th','',x)));t.append(tr);
  rows.forEach(r=>{const q=h('tr');r.forEach(x=>q.append(h('td','',String(x))));t.append(q)});return t;
}
function doPdf(){
  pa.replaceChildren(h('h2','','Mera Khata · '+RK[rKind]+' ki report'),h('p','',scopeLabel()+' · '+RR.label+' · banai gayi: '+today()),
    ptable(['Income','Kharcha',netLabel(),'Savings mein jama'],[[rs(RD.inc),rs(RD.exp),rs(RD.net),rs(RD.save)]]),
    h('h3','','Kharcha (category)'),ptable(['Category','Raqam'],RD.catL.map(x=>[x.name,rs(x.amt)])),
    h('h3','','Income (category)'),ptable(['Category','Raqam'],RD.catIL.map(x=>[x.name,rs(x.amt)])),
    h('h3','','Saari entries ('+RD.rows.length+')'),
    ptable(['Date','Type','Raqam','Account','Category','Note'],RD.rows.map(x=>[x.date,KINDS[x.kind],rs(+x.amt||0),accName(x),x.cat||'',x.what||''])));
  rSt.textContent='Print screen mein "Save as PDF" chuno.';
  window.print();
}

// ---- entry points ----
const _dd=drawDash;
drawDash=function(){_dd();$('dash').append(h('div','card',h('b','','Reports'),h('small','','Din, hafta, mahina, saal ki report. PDF aur Excel mein.'),btn('Reports kholo',openReports)))};
const _rn=render;
render=function(){_rn();if(!rep.hidden)renderReport()};
$('more').prepend(h('div','card',h('b','','Reports'),btn('Reports kholo',openReports)));
if(C)render();
