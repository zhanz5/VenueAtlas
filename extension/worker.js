'use strict';
importScripts('labels.js','index.js','versions.js','dblp.js','merge.js');
let db;
const catalogue=()=>db??=Promise.all([
  fetch(chrome.runtime.getURL('data/venues.json')).then(r=>r.json()),
  chrome.storage.local.get('journals')
]).then(([base,{journals=[]}])=>buildIndex(withJournalData(base,journals)));
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.journals){
    db=undefined;
    chrome.storage.session.clear();
  }
});
const inflight=new Map();
let tail=Promise.resolve(), retryAfter=0;
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
function validDOI(s) {
  return /^10\.\d{4,9}\/[^\s?#]{1,200}$/i.test(s||'') && !/^10\.48550\//i.test(s);
}
async function resolve(ref,index) {
  if(isSideEvent(ref.venue))return {};
  const doi=validDOI(ref.doi)?ref.doi.toLowerCase():'';
  const title=String(ref.title||'').slice(0,400).trim();
  if(!doi && (title.length<14 || norm(title).split(' ').length<3)) return {};
  if(ref.preprint && (!ref.first || !ref.year || /…|\.{3}/.test(title)))return {};
  const key='cr:5:'+(doi||norm(title)+'|'+(ref.year||''))+(ref.preprint?'|published|'+familyName(ref.first)+'|'+await titleDigest(title)+'|'+ref.year:'');
  const cached=(await chrome.storage.session.get(key))[key];
  if(cached)return cached;
  if(inflight.has(key))return inflight.get(key);
  if(inflight.size>=20)return {error:'查询排队中，请稍后重试'};
  const task=tail.then(async()=>{
    if((await chrome.storage.local.get('crossref')).crossref===false)return {};
    if(Date.now()<retryAfter)return {error:'Crossref 暂时限流'};
    const api='https://api.crossref.org/works';
    const url=doi?api+'/'+encodeURIComponent(doi):api+'?'+new URLSearchParams({
      'query.title':title,rows:ref.preprint?'8':'4',select:'title,container-title,ISSN,type,issued,DOI'+(ref.preprint?',author':'')
    });
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7500)});
    if(res.status===429)retryAfter=Date.now()+60000;
    if(!res.ok)throw Error('Crossref '+res.status);
    const {message}=await res.json();
    let works=doi?[message]:message.items.filter(w=>norm(w.title?.[0])===norm(title)
      && (!ref.year || Math.abs((w.issued?.['date-parts']?.[0]?.[0]||0)-ref.year)<=1));
    works=works.filter(w=>['journal-article','proceedings-article','book-chapter'].includes(w.type) && w['container-title']?.[0]);
    if(ref.preprint)works=works.filter(w=>officialWork(w,ref));
    let out={};
    if(works.length && new Set(works.map(w=>norm(w['container-title'][0]))).size===1) {
      const work=works[0], venue=work['container-title'][0];
      const r=index.find({venue,issn:work.ISSN,kind:work.type==='journal-article'?'journal':work.type==='book-chapter'?'book':'conference'});
      out={r,venue};
      if(ref.preprint){
        out.year=work.issued['date-parts'][0][0];
        out.source='Crossref';
        if(validDOI(work.DOI))out.href='https://doi.org/'+work.DOI;
      }
    }
    if(doi || out.venue) await chrome.storage.session.set({[key]:out}).catch(()=>{});
    return out;
  }).catch(()=>({error:'Crossref 暂时不可用'})).finally(()=>inflight.delete(key));
  inflight.set(key,task);
  tail=task.then(()=>sleep(1050));
  return task;
}
async function dispatch(msg) {
  const index=await catalogue();
  if(msg.op==='dblp')return lookupDBLP(msg.ref,index);
  if(msg.op==='version')return publishedVersion(msg.ref,index);
  if(msg.op==='search')return index.search(msg.q);
  if(msg.op==='match')return msg.refs.map(ref=>index.find(ref));
  if(msg.op==='resolve'){
    const answer=await resolve(msg.ref,index);
    if(msg.ref.preprint && answer?.r && (await chrome.storage.local.get('crossref')).crossref!==false)
      await rememberPublished(msg.ref,answer);
    return answer;
  }
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  dispatch(msg).then(reply,err=>{ console.error(err);reply(null); });
  return true;
});
