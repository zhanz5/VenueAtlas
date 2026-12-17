'use strict';
// Only local extension data is read here. Never fetch Scholar's cluster pages.
async function titleDigest(title){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(norm(title)));
  return Array.from(new Uint8Array(hash,0,16),b=>b.toString(16).padStart(2,'0')).join('');
}
function familyName(text){
  return norm(text).split(' ').at(-1);
}
function nearby(a,b){
  return !!a && !!b && Math.abs(a-b)<=2;
}
function safeLink(value){
  try{
    const url=new URL(value);
    if(url.protocol==='https:' && !url.username && !url.password){
      url.search='';url.hash='';
      return url.href;
    }
  }catch{}
  return '';
}
async function publishedVersion(ref,index){
  const author=familyName(ref.first), title=norm(ref.title);
  if(!author || !ref.year || title.length<14 || /…|\.{3}/.test(ref.title))return {};
  const digest=await titleDigest(title);
  const cluster=/^\d{1,25}$/.test(ref.cluster)?ref.cluster:'';
  const key=cluster && 'version:2:'+cluster+':'+digest;
  const candidates=[],dois=new Set();
  for(const other of ref.others||[]){
    if(norm(other.title)!==title || familyName(other.first)!==author || !nearby(other.year,ref.year))continue;
    if(other.preprint || other.blocked || isSideEvent(other.venue))continue;
    const venue=other.event||other.venue;
    if(other.publisher && validDOI(other.doi))dois.add(other.doi.toLowerCase());
    const r=index.find({venue});
    if(!r || (!other.publisher && /…|\.{3}/.test(venue)))continue;
    const priority=other.publisher?2:1;
    candidates.push({venue,year:other.year,author,priority,href:other.publisher?safeLink(other.href):'',r});
  }
  // Prefer the publisher over repository mirrors, never the highest ranking.
  const priority=Math.max(0,...candidates.map(c=>c.priority));
  const best=candidates.filter(c=>c.priority===priority);
  const different=new Set(best.map(c=>c.r.name+'|'+c.r.dblp+'|'+!!c.r.conf));
  let found=best[0];
  if(key && ref.versionsPage && found && (priority>1 || !dois.size)){
    const {venue,year,href}=found;
    const record=different.size>1?{conflict:true,author}:{venue,year,href,author};
    await chrome.storage.session.set({[key]:record}).catch(()=>{});
  }
  if(different.size>1)return {conflict:true};
  if(key && !ref.versionsPage && !found){
    const saved=(await chrome.storage.session.get(key))[key];
    if(saved?.author===author && (!saved.source || ref.crossref)){
      if(saved.conflict)return {conflict:true};
      if(nearby(saved.year,ref.year))found={...saved,r:index.find({venue:saved.venue})};
    }
  }
  if(!found && dois.size>1)return {conflict:true};
  if(dois.size && (!found || found.priority===1))return {doi:[...dois][0]};
  return found?.r?{source:'Google 学术 · 其他版本',...found}:{};
}
async function rememberPublished(ref,answer){
  if(!answer?.r || !/^\d{1,25}$/.test(ref.cluster))return;
  const key='version:2:'+ref.cluster+':'+await titleDigest(ref.title);
  const record={author:familyName(ref.first),year:answer.year,venue:answer.venue,href:safeLink(answer.href),source:'Crossref'};
  await chrome.storage.session.set({[key]:record}).catch(()=>{});
}
function officialWork(work,ref){
  const venue=work['container-title']?.[0]||'';
  if(!venue || /\b(?:arxiv|biorxiv|medrxiv|ssrn|corr|preprints?|research square)\b/i.test(venue)
    || /^10\.48550\//i.test(work.DOI||'') || isSideEvent(venue))return false;
  // Compare authors locally. Only the title is sent to Crossref.
  const family=familyName(work.author?.[0]?.family);
  return !!family && family===familyName(ref.first) && norm(work.title?.[0])===norm(ref.title)
    && nearby(work.issued?.['date-parts']?.[0]?.[0],ref.year);
}
