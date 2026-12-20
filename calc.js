const D_CATS=['Food','Travel','Shopping','Bills','Salary','Other'];
const KINDS={in:'Income',out:'Kharcha',owe:'Qarz liya',get:'Qarz diya',xfer:'Transfer'};
const sc=x=>x.scope==='business'?'business':'personal';
const ak=(s,a)=>s+':'+(a||'cash');
const pad=n=>String(n).padStart(2,'0');
function monthAdd(m,n){let y=+m.slice(0,4),k=+m.slice(5,7)-1+n;y+=Math.floor(k/12);k=((k%12)+12)%12;return y+'-'+pad(k+1)}
function accountsOf(items){
  const list=[];
  for(const s of ['personal','business']){
    const d=items.find(x=>x.type==='account'&&x.acc==='cash'&&x.scope===s);
    list.push({key:ak(s,'cash'),acc:'cash',scope:s,kind:'cash',name:'Cash',opening:d?+d.opening||0:0,id:d?d.id:null});
  }
  for(const x of items)if(x.type==='account'&&x.acc!=='cash')
    list.push({key:ak(x.scope,x.acc),acc:x.acc,scope:sc(x),kind:x.kind,name:x.name,opening:+x.opening||0,id:x.id});
  return list;
}
function addDays(d,n){const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
function loansOf(items,today){
  const payBy={};
  items.filter(x=>x.type==='pay').forEach(p=>(payBy[p.loan]=payBy[p.loan]||[]).push(p));
  return items.filter(x=>x.type==='money'&&(x.kind==='owe'||x.kind==='get')).map(x=>{
    const pays=x.done?[]:(payBy[x.id]||[]).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.at||0)-(b.at||0));
    const paid=pays.reduce((s,p)=>s+(+p.amt||0),0),amt=+x.amt||0;
    const remaining=x.done?0:Math.max(0,amt-paid);
    return{x,pays,paid,remaining,status:remaining<=0?'paid':paid>0?'partial':'pending',overdue:remaining>0&&!!x.due&&x.due<today,person:(x.what||'').trim()||'(naam nahi)'};
  });
}
function calc(items,scope,today){
  const accs=accountsOf(items),bal={};
  accs.forEach(a=>bal[a.key]=a.opening);
  const inScope=s=>scope==='all'||s===scope;
  const month=today.slice(0,7);
  const st={inToday:0,outToday:0,inMonth:0,outMonth:0,owe:0,get:0};
  const mo={};
  for(const x of items){
    if(x.type!=='money'||x.kind==='owe'||x.kind==='get')continue;
    const s=sc(x),a=+x.amt||0,k=ak(s,x.acc);
    if(x.kind==='xfer'){bal[k]=(bal[k]||0)-a;const k2=ak(s,x.to);bal[k2]=(bal[k2]||0)+a}
    else if(x.kind==='in')bal[k]=(bal[k]||0)+a;
    else if(x.kind==='out')bal[k]=(bal[k]||0)-a;
    if(!inScope(s))continue;
    const m=(x.date||'').slice(0,7);
    if(x.kind==='in'||x.kind==='out'){
      mo[m]=mo[m]||{in:0,out:0};mo[m][x.kind]+=a;
      if(m===month)st[x.kind+'Month']+=a;
      if(x.date===today)st[x.kind+'Today']+=a;
    }
  }
  const all=loansOf(items,today),loanMap={};
  for(const l of all){
    const x=l.x,s=sc(x),k=ak(s,x.acc),own=x.kind==='owe';
    loanMap[x.id]=l;
    if(!x.done)bal[k]=(bal[k]||0)+(own?1:-1)*(+x.amt||0);
    for(const p of l.pays){const k2=ak(s,p.acc);bal[k2]=(bal[k2]||0)+(own?-1:1)*(+p.amt||0)}
    if(inScope(s))st[x.kind]+=l.remaining;
  }
  const tot={cash:0,bank:0,savings:0,total:0};
  for(const a of accs)if(inScope(a.scope)){tot[a.kind]+=bal[a.key];tot.total+=bal[a.key]}
  const series=[];
  for(let i=5;i>=0;i--){const m=monthAdd(month,-i);series.push({m,in:(mo[m]||{}).in||0,out:(mo[m]||{}).out||0})}
  let budget=0;
  for(const x of items)if(x.type==='budget'&&inScope(x.scope))budget+=+x.amt||0;
  return{accs,bal,tot,st,series,budget,loans:all.filter(l=>inScope(sc(l.x))),loanMap};
}
function recurDue(items,today){
  const out=[],upd=[];
  for(const r of items.filter(x=>x.type==='recur'&&x.active!==false)){
    let m=monthAdd(r.last,1),last=r.last;
    while(m<=today.slice(0,7)){
      const date=m+'-'+pad(r.day);
      if(date>today)break;
      out.push({id:'r-'+r.id+'-'+m,data:{type:'money',kind:r.kind,amt:r.amt,cat:r.cat||'',acc:r.acc||'cash',scope:sc(r),what:r.what||'',date,time:'',rec:r.id,at:Date.now()}});
      last=m;m=monthAdd(m,1);
    }
    if(last!==r.last)upd.push({id:r.id,last});
  }
  return{out,upd};
}
