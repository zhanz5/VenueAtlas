'use strict';
// Lookup is limited to visible Scholar preprints. Never send authors, Scholar
// cluster IDs, page URLs, or the user's journal data to the search API.
const dblpPending=new Map();
let dblpQueue=Promise.resolve(), dblpCooldown=0, dblpEpoch=0, dblpActive;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local' || (!changes.dblp && !changes.journals))return;
  dblpEpoch++;
  dblpActive?.abort();
  dblpPending.clear();
  chrome.storage.session.getKeys().then(keys=>{
    const stale=keys.filter(k=>k.startsWith('dblp:'));
    if(stale.length)return chrome.storage.session.remove(stale);
  }).catch(()=>{});
});
async function dblpEnabled(){
  return (await chrome.storage.local.get({dblp:defaults.dblp})).dblp===true;
}
function matchDBLP(result,ref,index){
  const matches=new Map();
  for(const hit of result?.hits?.hit||[]){
    const work=hit.info;
    if(!work || norm(work.title)!==norm(ref.title) || !nearby(Number(work.year),ref.year))continue;
    const authors=work.authors?.author;
    const first=Array.isArray(authors)?authors[0]:authors;
    const family=familyName(String(first?.text||first||'').replace(/\s+\d{4}$/,''));
    if(family!==familyName(ref.first))continue;
    const kind=work.type==='Journal Articles'?'journal':work.type==='Conference and Workshop Papers'?'conference':'';
    const path=work.key?.match(/^(conf|journals)\/[^/]+(?=\/)/)?.[0];
    if(!kind || !path || path==='journals/corr' || (kind==='conference')!==path.startsWith('conf/'))continue;
    const venue=Array.isArray(work.venue)?work.venue[0]:work.venue;
    if(!venue || /^(?:CoRR|arXiv|bioRxiv|medRxiv|SSRN)\b/i.test(venue))continue;
    // Workshops can share a DBLP series with a main conference. For conferences
    // require an independent venue match before accepting a series identifier.
    if(isSideEvent(venue) || /^(?:CVPRW|ICCVW|ECCVW|WACVW|ICDMW|ICDEW|ICMLW)\b/i.test(venue)
       || /\/(?:content\/)?(?:workshops?|(?:cvpr|iccv|wacv)w\d{4})\//i.test(work.ee||''))continue;
    const named=index.find({venue,kind});
    const series=index.find({path,kind,venue:''});
    const r=kind==='journal'?(series||named):named;
    if(!r || (series && named && series!==named && named.abbr!=='APWeb-WAIM'))continue;
    const ee=Array.isArray(work.ee)?work.ee[0]:work.ee;
    const doi=validDOI(work.doi)?'https://doi.org/'+work.doi:'';
    const href=doi||safeLink(ee)||safeLink(work.url);
    matches.set(r,{r,year:Number(work.year),venue,href,source:'DBLP'});
  }
  if(matches.size>1)return {conflict:true};
  return matches.values().next().value||{};
}
async function lookupDBLP(ref,index){
  if(!ref.preprint || !ref.first || !ref.year
    || !ref.title || ref.title.length>400 || /…|\.{3}/.test(ref.title))return {};
  const q=norm(ref.title);
  if(q.length<14 || q.split(' ').length<3 || !(await dblpEnabled()))return {};
  const epoch=dblpEpoch;
  const key='dblp:1:'+await titleDigest(q+' '+familyName(ref.first)+' '+ref.year);
  const cache=(await chrome.storage.session.get(key))[key];
  if(epoch!==dblpEpoch)return {};
  if(cache && cache.until>Date.now())return cache.value;
  if(dblpPending.has(key))return dblpPending.get(key);
  if(dblpPending.size>=20 || Date.now()<dblpCooldown)return {};
  const task=dblpQueue.then(async()=>{
    if(Date.now()<dblpCooldown || !(await dblpEnabled()) || epoch!==dblpEpoch)return {};
    const params=new URLSearchParams({q,format:'json',h:'12',app:'VenueAtlas_'+chrome.runtime.getManifest().version});
    dblpActive=new AbortController();
    const res=await fetch('https://api.dblp.org/v1/search/publ/api?'+params,{
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
      signal:AbortSignal.any([dblpActive.signal,AbortSignal.timeout(8500)])
    });
    if(res.status===429){
      const retry=res.headers.get('Retry-After');
      const wait=Number(retry)*1000||Date.parse(retry)-Date.now()||60000;
      dblpCooldown=Date.now()+Math.max(60000,wait);
    }
    if(res.status!==200)return {};
    const {result}=await res.json();
    if(!result?.hits)return {};
    const value=matchDBLP(result,ref,index);
    if(!(await dblpEnabled()) || epoch!==dblpEpoch)return {};
    const until=Date.now()+(value.r?3600000:300000);
    await chrome.storage.session.set({[key]:{until,value}}).catch(()=>{});
    return value;
  }).catch(()=>({})).finally(()=>{
    if(dblpPending.get(key)===task)dblpPending.delete(key);
  });
  dblpPending.set(key,task);
  dblpQueue=task.then(()=>sleep(1050));
  return task;
}
