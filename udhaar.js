let payFor=null;
const openSet=new Set();
const payAcc=p=>{const a=C.accs.find(a=>a.key===sc(p)+':'+(p.acc||'cash'));return a?a.name:'?'};
function startPay(l){
  payFor=l.x.id;
  $('payTitle').textContent=l.person+' · baaki '+rs(l.remaining)+(l.x.kind==='get'?' (aap ko milenge)':' (aap ko dene hain)');
  fill($('pAcc'),accOpts(sc(l.x)));$('pAmt').value=l.remaining;$('pDate').value=today();
  $('payCard').hidden=false;window.scrollTo(0,0);
}
$('payCancel').onclick=()=>{payFor=null;$('payCard').hidden=true};
$('paySave').onclick=()=>{
  const l=C.loanMap[payFor];
  if(!l)return msg('Ye udhaar nahi mila.');
  const amt=Number($('pAmt').value);
  if(!(amt>0))return msg('Sahi raqam likho.');
  if(amt>l.remaining+0.005)return msg('Itne paise baaki nahi hain (baaki '+rs(l.remaining)+').');
  msg('');
  col.add({type:'pay',loan:payFor,amt,acc:$('pAcc').value||'cash',date:$('pDate').value||today(),scope:sc(l.x),at:Date.now()}).catch(fail);
  payFor=null;$('payCard').hidden=true;
};
function twoTap(label,fn){
  let sure=false;
  return btn(label,e=>{if(!sure){sure=true;e.target.textContent='Pakka? Dobara dabao';return}fn()});
}
function loanRow(l){
  const x=l.x,row=h('div','row');
  const tag=l.remaining<=0?'Chukta':l.paid>0?'Aanshik · baaki '+rs(l.remaining):'Baaki';
  const b=h('b',x.kind==='get'?'pos':'neg',rs(x.amt)+'  '+(x.kind==='get'?'Qarz diya':'Qarz liya'),h('span','tag',tag));
  if(l.overdue)b.append(h('span','tag neg','Der ho gayi'));
  row.append(b,h('small','',x.date+(x.due?' · wapsi: '+x.due:'')+(scope==='all'?' · '+(sc(x)==='business'?'Business':'Personal'):'')));
  l.pays.forEach(p=>{
    const s=h('small','','↳ '+(x.kind==='get'?'Wapas mile ':'Wapas diye ')+rs(p.amt)+' · '+p.date+' · '+payAcc(p)+' ');
    s.append(twoTap('Hatao',()=>col.doc(p.id).delete().catch(fail)));row.append(s);
  });
  if(l.remaining>0)row.append(btn('Payment',()=>startPay(l)));
  if(x.done)row.append(btn('Wapas baqi karo',()=>col.doc(x.id).update({done:false}).catch(fail)));
  row.append(btn('Badlo',()=>startEdit(x)),delLoanBtn(x.id));
  return row;
}
function drawUdhaar(){
  const sum=$('uSum');sum.replaceChildren();
  let over=0;C.loans.forEach(l=>{if(l.overdue)over++});
  sum.append(h('div','grid',stat('Mujhe lena hai',rs(C.st.get),'pos'),stat('Mujhe dena hai',rs(C.st.owe),'neg')));
  if(over)sum.append(h('div','card',h('b','neg',over+' udhaar ki wapsi ki tareekh nikal chuki hai')));
  const q=$('uq').value.trim().toLowerCase(),st=$('ust').value;
  const groups=new Map();
  for(const l of C.loans){
    if(st==='open'&&l.remaining<=0)continue;
    if(st==='paid'&&l.remaining>0)continue;
    if(q&&!(l.person+' '+l.x.amt).toLowerCase().includes(q))continue;
    const k=sc(l.x)+'|'+l.person.toLowerCase();
    if(!groups.has(k))groups.set(k,{k,name:l.person,ls:[],get:0,owe:0});
    const g=groups.get(k);g.ls.push(l);g[l.x.kind]+=l.remaining;
  }
  const list=$('uList');list.replaceChildren();
  const gs=[...groups.values()].sort((a,b)=>(b.get+b.owe)-(a.get+a.owe)||a.name.localeCompare(b.name));
  if(!gs.length)list.append(h('small','','Koi udhaar nahi mila.'));
  for(const g of gs){
    const net=[g.get?'Lena '+rs(g.get):'',g.owe?'Dena '+rs(g.owe):''].filter(Boolean).join(' · ')||'Hisaab barabar';
    const d=h('details','card',h('summary','',g.name+'  —  '+net));
    d.open=openSet.has(g.k);
    d.ontoggle=()=>{d.open?openSet.add(g.k):openSet.delete(g.k)};
    g.ls.sort((a,b)=>(b.x.date||'').localeCompare(a.x.date||'')).forEach(l=>d.append(loanRow(l)));
    list.append(d);
  }
}
$('uq').oninput=()=>C&&drawUdhaar();$('ust').onchange=()=>C&&drawUdhaar();
