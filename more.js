// ---- Zyada: accounts, budget, categories, recurring ----
function drawMore(){
  const l=$('lAcc');l.replaceChildren();
  for(const s of ['personal','business']){
    if(scope!=='all'&&s!==scope)continue;
    l.append(h('b','',s==='business'?'Business':'Personal'));
    C.accs.filter(a=>a.scope===s).forEach(a=>{
      const used=items.some(x=>x.type==='money'&&sc(x)===s&&(x.acc===a.acc||x.to===a.acc));
      const r=h('div','row',h('b','',a.name+'  '+rs(C.bal[a.key])),h('small','',a.kind==='cash'?'Cash':a.kind==='bank'?'Bank':'Savings'));
      if(a.kind!=='cash'){
        if(used)r.append(h('small','','Is mein entries hain, isliye delete nahi ho sakta.'));
        else r.append(delBtn(a.id));
      }
      l.append(r);
    });
  }
  const lc=$('lCat');lc.replaceChildren();
  items.filter(x=>x.type==='cat').forEach(x=>lc.append(h('div','row',x.name,delBtn(x.id))));
  const lr=$('lRec');lr.replaceChildren();
  items.filter(x=>x.type==='recur').forEach(x=>{
    lr.append(h('div','row',h('b','',rs(x.amt)+' '+KINDS[x.kind]+' · har mahine '+x.day+' tareekh'),
      h('small','',(sc(x)==='business'?'Business':'Personal')+(x.what?' · '+x.what:'')),delBtn(x.id)));
  });
}
$('addA').onclick=()=>{
  const name=$('aName').value.trim();
  if(!name)return msg('Account ka naam likho.');
  const acc='a'+Date.now().toString(36);
  col.doc('a-'+acc).set({type:'account',acc,kind:$('aKind').value,name,scope:$('aScope').value,opening:Number($('aOpen').value)||0,at:Date.now()}).catch(fail);
  $('aName').value=$('aOpen').value='';
};
$('setC').onclick=()=>{
  const s=$('cScope').value;
  col.doc('a-cash-'+s).set({type:'account',acc:'cash',kind:'cash',name:'Cash',scope:s,opening:Number($('cOpen').value)||0,at:Date.now()}).catch(fail);
  $('cOpen').value='';msg('');
};
$('setB').onclick=()=>{
  const s=$('bScope').value,amt=Number($('bAmt').value);
  if(!(amt>=0)||$('bAmt').value==='')return msg('Budget ki raqam likho.');
  col.doc('budget-'+s).set({type:'budget',scope:s,amt,at:Date.now()}).catch(fail);$('bAmt').value='';msg('');
};
$('addC').onclick=()=>{
  const name=$('cName').value.trim();
  if(!name||cats().includes(name))return msg('Naya naam likho (ye pehle se hai ya khali hai).');
  col.add({type:'cat',name,at:Date.now()}).catch(fail);$('cName').value='';msg('');
};
$('addR').onclick=()=>{
  const amt=Number($('rAmt').value),day=Math.round(Number($('rDay').value));
  if(!(amt>0))return msg('Raqam likho.');
  if(!(day>=1&&day<=28))return msg('Tareekh 1 se 28 ke beech likho.');
  const t=today(),cm=t.slice(0,7),td=+t.slice(8,10);
  col.add({type:'recur',kind:$('rKind').value,amt,scope:$('rScope').value,cat:$('rCat').value,acc:$('rAcc').value||'cash',
    what:$('rWhat').value.trim(),day,last:day>=td?monthAdd(cm,-1):cm,at:Date.now()}).then(runRecur).catch(fail);
  $('rAmt').value=$('rWhat').value=$('rDay').value='';msg('');
};
document.head.append(Object.assign(document.createElement('script'),{src:'safe.js'}));
document.head.append(Object.assign(document.createElement('script'),{src:'reports.js'}));
document.head.append(Object.assign(document.createElement('script'),{src:'notes.js'}));
document.head.append(Object.assign(document.createElement('script'),{src:'vault.js'}));
document.head.append(Object.assign(document.createElement('script'),{src:'vaultbackup.js'}));
