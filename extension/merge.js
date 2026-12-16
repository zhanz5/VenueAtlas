'use strict';
// Keep ambiguous journal names separate. A name must identify one record on both sides.
function withJournalData(base,journals) {
  const nameKey=s=>norm(s).replace(/^the /,'').replaceAll(' ','');
  const keys=r=>new Set([r.name,...(r.aliases||[])].map(nameKey).filter(Boolean));
  const index=rows=>{
    const m=new Map();
    for(const r of rows)for(const k of keys(r))m.set(k,m.has(k)?null:r);
    return m;
  };
  const original=index(base.filter(r=>!r.conf)),incoming=index(journals);
  const matched=new Set();
  for(const row of journals){
    const hits=new Set();
    for(const k of keys(row))if(incoming.get(k)===row && original.get(k))hits.add(original.get(k));
    const [target]=hits;
    if(hits.size!==1||matched.has(target)){base.push(row);continue;}
    matched.add(target);
    const {name,aliases=[],...data}=row;
    target.aliases=[...new Set([...(target.aliases||[]),name,...aliases])];
    Object.assign(target,data);
  }
  return base;
}
