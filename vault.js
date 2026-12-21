// ---- Vault: photos, bills, PDF, documents ----
const VCATS=['Bill / Receipt','Invoice','Personal document','Business document','Photo','Other'];
document.querySelector('#nav [data-t=photo]').textContent='Vault';
$('photo').replaceChildren();
const vT=h('input'),vC=h('select'),vS=h('select'),vF=h('input'),vSt=h('small',''),vQ=h('input'),vFc=h('select'),vList=h('div');
vT.placeholder='Naam (jaise bijli bill, GST invoice)';
VCATS.forEach(c=>vC.append(new Option(c,c)));
vS.append(new Option('Personal','personal'),new Option('Business','business'));
vF.type='file';vF.accept='image/*,application/pdf';
vQ.placeholder='Vault mein dhoondo';
vFc.append(new Option('Sab category',''));VCATS.forEach(c=>vFc.append(new Option(c,c)));
const files=()=>col.parent.collection('files'),fileCache=new Map();
const readURL=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(new Error('File padh nahi payi.'));r.readAsDataURL(f)});
async function packImage(f){
  const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Ye photo khul nahi payi, koi doosri chuno.'));i.src=URL.createObjectURL(f)});
  const c=document.createElement('canvas');let size=1400,d;
  do{
    const k=Math.min(1,size/Math.max(im.width,im.height));
    c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    d=c.toDataURL('image/jpeg',0.72);size*=0.8;
  }while(d.length>800000);
  return d;
}
const vSave=btn('Vault mein save karo',async()=>{
  const f=vF.files[0];
  if(!f)return vSt.textContent='Pehle photo ya PDF chuno.';
  vSt.textContent='Taiyar ho raha hai…';
  try{
    let data,size=f.size,mime=f.type;
    if(f.type==='application/pdf'){
      if(f.size>600*1024)throw new Error('PDF 600 KB se chhoti honi chahiye (ye '+Math.round(f.size/1024)+' KB hai).');
      data=await readURL(f);
    }else if(f.type.startsWith('image/')){data=await packImage(f);mime='image/jpeg';size=Math.round(data.length*3/4)}
    else throw new Error('Sirf photo ya PDF chun sakte ho.');
    const fr=files().doc(),b=db.batch();
    b.set(fr,{data});
    b.set(col.doc(),{type:'doc',title:vT.value.trim()||f.name,cat:vC.value,scope:vS.value,mime,size,fid:fr.id,date:today(),at:Date.now()});
    b.commit().catch(fail);
    vF.value=vT.value='';vSt.textContent='Save ho gaya.';
  }catch(e){vSt.textContent=e.message}
});
vSave.className='go';
async function shareBlob(blob,name,mime){
  const f=new File([blob],name,{type:mime});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return}}
  catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();
}
async function openFile(x,row,b){
  b.disabled=true;
  try{
    let r=fileCache.get(x.fid);
    if(!r){const s=await files().doc(x.fid).get();if(!s.exists)throw new Error('File nahi mili.');r=s.data();fileCache.set(x.fid,r)}
    const blob=await(await fetch(r.data)).blob(),url=URL.createObjectURL(blob),box=h('div');
    if(x.mime==='application/pdf'){const a=h('a','','PDF kholo ');a.href=url;a.target='_blank';a.rel='noopener';box.append(a)}
    else{const im=h('img');im.src=url;im.alt=x.title;box.append(im)}
    box.append(btn('Bhejo / Save',()=>shareBlob(blob,(x.title||'file')+(x.mime==='application/pdf'?'.pdf':'.jpg'),x.mime)));
    row.append(box);
  }catch(e){fail(e)}
  b.disabled=false;
}
function delDoc(x){
  let sure=false;
  return btn('Delete',e=>{
    if(!sure){sure=true;e.target.textContent='Pakka? Dobara dabao';return}
    const b=db.batch();b.delete(col.doc(x.id));b.delete(files().doc(x.fid));b.commit().catch(fail);fileCache.delete(x.fid);
  });
}
$('photo').append(h('div','card',vT,vC,vS,vF,vSave,vSt,h('small','','Photo apne aap chhoti ho jati hai. PDF 600 KB tak.')),vQ,vFc,vList);
vQ.oninput=()=>drawPhotos();vFc.onchange=()=>drawPhotos();
drawPhotos=function(){
  const q=vQ.value.trim().toLowerCase(),f=vFc.value;vList.replaceChildren();
  const L=items.filter(x=>x.type==='photo'||(x.type==='doc'&&(scope==='all'||sc(x)===scope)))
    .filter(x=>!f||(x.type==='photo'?'Photo':x.cat)===f)
    .filter(x=>!q||((x.title||'')+' '+(x.type==='photo'?'Photo':x.cat)).toLowerCase().includes(q))
    .sort((a,b)=>(b.at||0)-(a.at||0));
  if(!L.length)vList.append(h('small','','Vault mein kuch nahi mila.'));
  L.forEach(x=>{
    const row=h('div','row',h('b','',x.title||'Photo'),
      h('small','',[x.type==='photo'?'Photo':x.cat,x.date,x.size?Math.round(x.size/1024)+' KB':'',scope==='all'&&x.type==='doc'?(sc(x)==='business'?'Business':'Personal'):''].filter(Boolean).join(' · ')));
    if(x.type==='photo'){const im=h('img');im.src=x.img;im.alt=x.title||'Photo';row.append(im,delBtn(x.id))}
    else{const kb=btn('Kholo',()=>openFile(x,row,kb));row.append(kb,delDoc(x))}
    vList.append(row);
  });
};
if(C)render();
