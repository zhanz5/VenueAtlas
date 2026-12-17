'use strict';
function norm(s='') {
  return s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/&/g,' and ')
    .replace(/[’'\u200b\u200c\u200d\ufeff\u00ad]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
// Scholar may truncate only the page range. Never discard an ellipsis inside a name.
function citationName(value) {
  // Strip only complete trailing citation components, from right to left.
  let text=value.normalize('NFKC').replace(/[‐‑‒–—−]/g,'-')
    .replace(/\.(?:\s*\.){2,}/g,'...').trim();
  for(let i=0;i<5;i++){
    const base=text
      .replace(/(\d\)?)\s*[,;:]\s*\.{3}$/,'$1')
      .replace(/,\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d\d\.?$/i,'')
      .replace(/(?:[,;:.]\s*|\s+)(?:\((?:19|20)\d{2}\)|(?:19|20)\d{2})\.?$/,'')
      .replace(/[,;:]\s*(?:(?:article|art\.?)\s*(?:no\.?\s*)?\d+|e\d{3,})\.?$/i,'')
      .replace(/(?:[,;:]\s*|\s+)(?:pp?\.?\s*)?\d+\s*-\s*\d*\s*(?:\.{3}|\.)?$/i,'')
      .replace(/(?:[,;:]\s*|\s+)(?:(?:vol(?:ume)?|no|issue|pp?)\.?\s*)?\d+(?:\s*\(\s*(?:[\d-]+|special issue|suppl\.?\s*\d*|[a-z]{2,10}\d+)\s*\))?\s*(?:\.{3}|\.)?$/i,'')
      .trim();
    if(!base || base===text)break;
    text=base;
  }
  return text;
}
function eventName(n) {
  return n.replace(/^(?:proceedings|proc) (?:of )?/,'')
    .replace(/^(?:the )+/,'')
    .replace(/^(?:19|20)\d\d /,'')
    .replace(/\b\d+(?:st|nd|rd|th) /g,'')
    .replace(/^the /,'')
    .replace(/^(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety) )?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|fortieth|fiftieth|sixtieth|seventieth|eightieth|ninetieth) /,'');
}
// ICORE record 165 identifies APWeb-WAIM as the merged Web and Big Data series.
// Keep the original two directory entries separately searchable.
function jointWebConference(rows) {
  const apweb=rows.find(r=>r.dblp==='conf/apweb');
  const waim=rows.find(r=>r.dblp==='conf/waim');
  if(!apweb || !waim)return [];
  const name='Asia-Pacific Web (APWeb) and Web-Age Information Management (WAIM) Joint International Conference on Web and Big Data';
  return [{
    name,abbr:'APWeb-WAIM',conf:true,area:apweb.area,
    ccf:apweb.ccf===waim.ccf?apweb.ccf:undefined,core:apweb.core,
    aliases:['WAIM/APWeb','APWeb and WAIM','APWeb-WAIM Joint Conference on Web and Big Data',
      'APWeb-WAIM Joint International Conference on Web and Big Data',
      'APWeb-WAIM International Joint Conference on Web and Big Data',
      'Asia-Pacific Web and Web-Age Information Management Joint International Conference on Web and Big Data',
      'Web and Big Data (APWeb-WAIM)']
  }];
}
// Full publishing names and former names. Use a DBLP key, since FSE and other
// abbreviations occur more than once in the CCF directory.
const venueVariants=new Map(Object.entries({
  'conf/sigsoft':['ESEC/FSE','ACM FSE','ACM Joint European Software Engineering Conference and Symposium on the Foundations of Software Engineering',
    'ACM Joint European Software Engineering Conference and Symposium on the Foundations of Software Engineering (ESEC/FSE)',
    'European Software Engineering Conference and Symposium on the Foundations of Software Engineering'],
  'conf/ecml':['Machine Learning and Knowledge Discovery in Databases',
    'Machine Learning and Knowledge Discovery in Databases Research Track',
    'Machine Learning and Principles and Practice of Knowledge Discovery in Databases',
    'European Conference on Machine Learning and Principles and Practice of Knowledge Discovery in Databases (ECML PKDD)'],
  'conf/cvpr':['Computer Vision and Pattern Recognition Conference'],
  'conf/gis':['ACM SIGSPATIAL International Conference on Advances in Geographic Information Systems'],
  'conf/nsdi':['USENIX Symposium on Networked Systems Design and Implementation','Symposium on Networked Systems Design and Implementation'],
  'conf/ifaamas':['International Conference on Autonomous Agents and Multiagent Systems','International Conference on Autonomous Agents and Multi-Agent Systems'],
  'conf/icse':['IEEE/ACM International Conference on Software Engineering','ACM/IEEE International Conference on Software Engineering'],
  'conf/kbse':['IEEE/ACM International Conference on Automated Software Engineering','ACM/IEEE International Conference on Automated Software Engineering'],
  'conf/naacl':['Conference of the North American Chapter of the Association for Computational Linguistics',
    'Conference of the North American Chapter of the Association for Computational Linguistics Human Language Technologies','NAACL-HLT'],
  'conf/asiaccs':['ACM ASIACCS'],
  'conf/sigcomm':['ACM SIGCOMM Conference','ACM SIGCOMM Conference on Applications Technologies Architectures and Protocols for Computer Communication'],
  'conf/www':['The ACM Web Conference','ACM The Web Conference'],
  'conf/mm':['ACM Multimedia Conference'],
  'conf/ndss':['Network and Distributed System Security','Network and Distributed Systems Security Symposium'],
  'conf/ccs':['ACM CCS'],
  'conf/ijcai':['IJCAI-ECAI','IJCAI-PRICAI','IJCAI-ECAI-22','IJCAI-ECAI-26','IJCAI-PRICAI-20'],
  'journals/pacmpl':['PACMPL','Proc ACM Program Lang'],
  'journals/pacmhci':['Proc ACM Hum Comput Interact']
}));
function isSideEvent(venue='') {
  return /\b(workshops?|wkshp?s?|companion|tutorials?|findings(?: of)?|posters?|demo(?:nstration)?s?(?: track)?|doctoral (?:consortium|symposium)|industry track|short papers?|student abstracts?|extended abstracts?|datasets (?:and|&) benchmarks track|cvprw|iccvw|eccvw)\b|\(\s*W\s*\)/i.test(venue);
}
function buildIndex(rows) {
  const names=new Map(), ids=new Map(), codes=new Map(), queries=[];
  const conferences=new Map(),journals=new Map(),events=new Map();
  const literal=new Map();
  // Scholar clips proceedings titles to a prefix. Require the complete pair of
  // acronyms and a matching title, not just two words somewhere in a citation.
  const jointPair=/\b(?:apweb (?:and )?waim|apweb and web age information management waim|waim apweb|ecml pkdd|ijcai (?:ecai|pricai)|esec fse)\b/;
  const prefixes=[];
  function add(map,k,r) {
    if (k) map.set(k,map.has(k) && map.get(k)!==r ? null : r);
  }
  for (const r of rows.concat(jointWebConference(rows))) {
    const path=r.abbr==='SIGSPATIAL' && r.conf?'conf/gis':r.dblp;
    const words=[r.name,r.abbr,...(r.aliases||[]),...(venueVariants.get(path)||[])].filter(Boolean).map(norm);
    add(literal,r.name.toLowerCase().replace(/\s+/g,' '),r);
    const serial=norm(r.issn).replaceAll(' ','');
    add(ids,serial,r);
    add(ids,path,r);
    for (const w of new Set(words)) {
      if(w.includes(' '))prefixes.push([r.conf?eventName(w):w,r]);
      add(names,w,r);
      add(r.conf?conferences:journals,w,r);
      if(r.conf && w.includes(' '))add(events,eventName(w),r);
      if (r.conf && w.length<=18) add(codes,w,r);
    }
    queries.push({r,words:[...new Set([...words,serial].filter(Boolean))]});
  }
  // Search the entire catalogue, including non-CCF venues, for competing names.
  // A prefix is usable only when all its completions refer to one record.
  prefixes.sort(([a],[b])=>a<b?-1:a>b?1:0);
  function lowerBound(key) {
    let lo=0,hi=prefixes.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(prefixes[mid][0]<key)lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  function clipped(name,kind) {
    if(name.indexOf('...')!==name.length-3)return null;
    const key=eventName(norm(name));
    const tokens=key.split(' ');
    const joint=jointPair.test(key);
    if(!joint){
      if(key.length<28 || tokens.length<5)return null;
      if(/\b(?:apweb|waim)\b/.test(key))return null;
      const general=/^(?:an?|the|and|for|in|on|of|to|by|ieee|acm|international|annual|transactions|conference|journal|symposium|proceedings|joint|workshop)$/;
      if(tokens.filter(t=>t.length>=3 && !general.test(t)).length<2)return null;
    }
    let found=null;
    for(let i=lowerBound(key);i<prefixes.length && prefixes[i][0].startsWith(key);i++){
      const [word,r]=prefixes[i];
      if((kind==='journal' && r.conf)||(kind==='conference' && !r.conf))continue;
      if(found && found!==r)return null;
      if(joint && !jointPair.test(word))return null;
      found=r;
    }
    return found;
  }
  function find({venue='',issn=[],path='',kind=''}) {
    const sideEvent=isSideEvent(venue);
    if(!sideEvent)for(const s of issn) {
      const r=ids.get(norm(s).replaceAll(' ',''));
      if(r) return r;
    }
    const book=kind==='book';
    if(book)kind='conference';
    const joint=conferences.get('apweb waim');
    if(joint && kind!=='journal' && !sideEvent &&
       /^(?:web and big data\b.*\b)?(?:apweb[\s/–—-]+waim|waim[\s/–—-]+apweb)\s+(?:19|20)\d\d\b/i.test(venue))return joint;
    const direct=ids.get(path);
    const acceptable=r=> r && (kind==='journal'?!r.conf:kind==='conference'?r.conf:true);
    const table=kind==='conference'?conferences:kind==='journal'?journals:names;
    const name=citationName(venue);
    // Check before matching the stripped name. A digit at the cut can belong
    // to the next word ("3D Graphics") or to a longer publication title.
    if(!sideEvent && /\d\s*(?:…|\.(?:\s*\.){2,})\s*$/.test(venue) && !name.includes('...')){
      const key=eventName(norm(venue));
      if(prefixes[lowerBound(key)]?.[0].startsWith(key))return clipped(key+'...',kind);
    }
    if(!name.includes('...')){
      const exact=table.get(norm(venue)) || table.get(norm(name));
      if(acceptable(exact))return exact;
    }
    // A workshop suffix belongs to its acronym, not the parent conference.
    // Some workshops are independently ranked under their own full names.
    const bracket=name.match(/^(.+?)\s*\(([^()]{1,40}?)\)?\s*(?:\.{3})?$/);
    if(bracket){
      const title=citationName(bracket[1]), base=eventName(norm(title));
      const code=norm(bracket[2].replace(/[\s'’-]+(?:\d{2}|20\d\d)$/,''));
      const record=kind!=='journal' && (events.get(base) || conferences.get(base));
      const journal=kind!=='conference' && (journals.get(norm(title)) || literal.get(title.toLowerCase()));
      if(journal && !journal.conf && code && norm(journal.abbr)===code){
        if(record && norm(record.abbr)===code)return null;
        return journal;
      }
      if(record){
        if(base==='web and big data' && code==='apweb' && name.includes('...'))return null;
        const own=norm(record.abbr);
        if(code && (code===own || codes.get(code)===record))return record;
        if(codes.has(code) || code===own+'w' || code===own+' w')return null;
      }
    }
    if (acceptable(direct) && !sideEvent)return direct;
    if(!name)return null;
    if(name.includes('...'))return sideEvent?null:clipped(name,kind);
    const verbatim=literal.get(name.toLowerCase().replace(/\s+/g,' '));
    if(acceptable(verbatim) && name.includes(' '))return verbatim;
    // Some conference series (e.g. AAAI) register as journal articles in Crossref.
    // Only a complete proceedings title may override that type, never an acronym.
    const key=norm(name), event=eventName(key);
    const proceedings=/^(?:proceedings|proc) /.test(key);
    if(proceedings || kind==='conference' || (kind!=='journal' && event!==key)){
      const match=events.get(event);
      if(match && (kind!=='journal' || (proceedings && event.split(' ').length>=3)))return match;
    }
    if(sideEvent)return null;
    const raw=name.replace(/^[\s:–-]*(?:in:)?\s*/i,'').replace(/^(?:19|20)\d\d\s+/,'')
      .replace(/^([a-z][a-z0-9&]{2,15})[-'’](?:\d\d|20\d\d)$/i,'$1').trim();
    if(!raw)return null;
    const stripped=citationName(raw.replace(/\s*\([^()]*\)\s*$/,'').trim());
    for(const s of [raw,stripped]) {
      const n=norm(s);
      const hit=table.get(n);
      if(acceptable(hit)) return hit;
      const canonical=eventName(n);
      const full=events.get(canonical);
      if(full && acceptable(full) && (canonical!==n || !table.has(n)))return full;
      const proc=canonical.replace(/^annual /,'');
      const c=(/\b(?:proceedings|conference|symposium)\b/.test(n)?conferences:table).get(proc);
      if(c?.conf && acceptable(c)) return c;
    }
    // Ordinary book titles can mention conference acronyms without being proceedings.
    if(kind==='journal' || book) return null;
    if(table.get(norm(raw))===null)return null;
    // A random mention of a venue in a paper or book title is not a citation.
    if(!/^(?:ACM|IEEE|USENIX|[A-Z][A-Za-z0-9&-]{2,15}\s+(?:19|20)\d\d)\b/.test(raw)
       && !/\b(?:proceedings|proc|conference|symposium|congress|meeting)\b/i.test(raw))return null;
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
    const matched=find({venue:q});
    const results=[];
    for(const {r,words} of queries) {
      const score=r===matched?-1:words.includes(k)?0:words.some(w=>w.startsWith(k))?1:
        words.some(w=>w.includes(k))?2:3;
      if(score<3)results.push({r,score});
    }
    return results.sort((a,b)=>a.score-b.score || Number(!!b.r.ccf)-Number(!!a.r.ccf)
      || a.r.name.length-b.r.name.length).slice(0,40).map(m=>m.r);
  }
  return {search,find};
}
