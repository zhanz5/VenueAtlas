'use strict';
function norm(s='') {
  return s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/&/g,' and ')
    .replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function buildIndex(rows) {
  const names=new Map(), ids=new Map(), codes=new Map(), queries=[];
  const conferences=new Map(),journals=new Map();
  function add(map,k,r) {
    if (k) map.set(k,map.has(k) && map.get(k)!==r ? null : r);
  }
  for (const r of rows) {
    const words=[r.name,r.abbr,...(r.aliases||[])].filter(Boolean).map(norm);
    const serial=norm(r.issn).replaceAll(' ','');
    add(ids,serial,r);
    add(ids,r.dblp,r);
    for (const w of words) {
      add(names,w,r);
      add(r.conf?conferences:journals,w,r);
      if (r.conf && w.length<=18) add(codes,w,r);
    }
    queries.push({r,words:[...new Set([...words,serial].filter(Boolean))]});
  }
  function find({venue='',issn=[],path='',kind=''}) {
    for(const s of issn) {
      const r=ids.get(norm(s).replaceAll(' ',''));
      if(r) return r;
    }
    const direct=ids.get(path);
    const sideEvent=/\b(workshops?|companion|tutorials?|findings of|poster session|demo track)\b/i.test(venue);
    const acceptable=r=> r && (kind==='journal'?!r.conf:kind==='conference'?r.conf:true);
    if (acceptable(direct) && !sideEvent)return direct;
    const table=kind==='conference'?conferences:kind==='journal'?journals:names;
    if (/(?:…|\.{3})/.test(venue))return null;
    const exact=table.get(norm(venue));
    if(acceptable(exact)) return exact;
    if(sideEvent)return null;
    const raw=venue.replace(/^[\s:–-]*(?:in:)?\s*/i,'').replace(/^(?:19|20)\d\d\s+/,'')
      .replace(/\s+(?:19|20)\d\d\b.*$/,'').replace(/\s*[,;:]\s*(?:vol\.?\s*)?\d+.*$/i,'')
      .replace(/\s+\d+\s*\(\d+.*$/,'').replace(/\s+\d{1,4}\s*$/,'').trim();
    if(!raw)return null;
    const stripped=raw.replace(/\s*\([^()]*\)\s*$/,'').trim();
    for(const s of [raw,stripped]) {
      const n=norm(s);
      const hit=table.get(n);
      if(acceptable(hit)) return hit;
      const proc=n.replace(/^(?:proceedings|proc) (?:of )?(?:the )?/,'')
        .replace(/^(?:the )?(?:\d+(?:st|nd|rd|th) )?(?:annual )?/,'')
        .replace(/\b\d+(st|nd|rd|th) /g,'')
        .replace(/^(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth) /,'');
      const c=(/\b(?:proceedings|conference|symposium)\b/.test(n)?conferences:table).get(proc);
      if(c?.conf && acceptable(c)) return c;
    }
    if(kind==='journal') return null;
    const hits=new Set();
    for (const m of raw.matchAll(/\(([A-Za-z0-9& -]{2,20})\)|\b([A-Z][A-Za-z0-9&-]{2,15})\b/g)) {
      const s=m[1]||m[2], c=codes.get(norm(s));
      if(c && !/^(IEEE|ACM|THE|AND|FOR|NEW|IN|ON|OF|PRE|USA|DATA|AI|ML|BIG|WWW)$/i.test(s)
         && (m[1] || (s===c.abbr && (s.match(/[A-Z]/g)||[]).length>=2))) hits.add(c);
    }
    return hits.size===1?[...hits][0]:null;
  }
  function search(q) {
    const k=norm(q).replace(/^(\d{4}) (\d{3}[\dx])$/,'$1$2');
    if(!k)return [];
    const results=[];
    for(const {r,words} of queries) {
      const score=words.includes(k)?0:words.some(w=>w.startsWith(k))?1:
        words.some(w=>w.includes(k))?2:3;
      if(score<3)results.push({r,score});
    }
    return results.sort((a,b)=>a.score-b.score || Number(!!b.r.ccf)-Number(!!a.r.ccf)
      || a.r.name.length-b.r.name.length).slice(0,40).map(m=>m.r);
  }
  return {search,find};
}
