// ---- Backup mein Vault ki files bhi (safe.js aur vault.js ke baad apne aap judta hai) ----
(function boot(n){
  if(typeof doRestore==='undefined'||typeof doBackup==='undefined'||typeof parseBackup==='undefined'||typeof files==='undefined'){
    if(n<50)setTimeout(()=>boot(n+1),200);return;
  }
  const getFiles=async()=>(await files().get()).docs.map(d=>({id:d.id,data:d.data().data}));
  doBackup=async function(photos){
    bkSt.textContent='Ban raha hai…';
    try{
      const rows=items.filter(x=>photos||(x.type!=='photo'&&x.type!=='doc'));
      const fl=photos?await getFiles():[];
      const ok=await sendFile('mera-khata-backup-'+dstr()+'.json',JSON.stringify({app:'mera-khata',v:2,at:new Date().toISOString(),items:rows,files:fl}),'application/json');
      if(ok){localStorage.setItem('mk-bk',Date.now());render();bkSt.textContent='Backup ban gaya ('+rows.length+' entries, '+fl.length+' Vault files). File ko Drive, WhatsApp ya email par sambhal lo.'}
      else bkSt.textContent='Rad kar diya.';
    }catch(e){bkSt.textContent='Nahi hua: '+e.message}
  };
  const _parse=parseBackup,_restore=doRestore;
  parseBackup=function(text){
    const rows=_parse(text);let j=null;
    try{j=JSON.parse(text)}catch(e){}
    rows.files=(j&&Array.isArray(j.files)?j.files:[]).filter(f=>f&&typeof f.id==='string'&&f.id&&!f.id.includes('/')&&typeof f.data==='string'&&f.data.startsWith('data:'));
    return rows;
  };
  doRestore=async function(rows){
    const n=await _restore(rows),fs=rows.files||[];
    let b=db.batch(),k=0,size=0;
    for(const f of fs){
      if(k>=20||size+f.data.length>8e6){await b.commit();b=db.batch();k=0;size=0}
      b.set(files().doc(f.id),{data:f.data});k++;size+=f.data.length;
    }
    if(k)await b.commit();
    return n;
  };
})(0);
