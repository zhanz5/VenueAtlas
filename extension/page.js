'use strict';
(()=>{
  const host=location.hostname, get=(el,sel)=>el.querySelector(sel);
  const txt=el=>{
    if(el?.querySelector('.va-tags')){
      el=el.cloneNode(true);
      el.querySelectorAll('.va-tags').forEach(node=>node.remove());
    }
    return (el?.textContent||'').replace(/\s+/g,' ').trim();
  };
  const read=(el,sel)=>txt(get(el,sel));
  const pathOf=s=>(s||'').match(/\/db\/((?:conf|journals)\/[^/?#]+)/)?.[1]||'';
  const doiIn=s=>(s||'').match(/10\.\d{4,9}\/[^\s?#]+/i)?.[0]?.replace(/[.,;]$/,'')||'';
  function parse(el) {
    let anchor,venue='',title='',path='',kind='',doi='',year,manual=false;
    if(host.startsWith('scholar.')) {
      anchor=get(el,'.gs_a');
      if(el.id==='gsc_oci_table'){
        for(const field of el.querySelectorAll('.gsc_oci_field')){
          if(/^(journal|conference|publication|期刊|会议|出版物|杂志|杂誌|會議)$/i.test(txt(field))) {
            anchor=field.nextElementSibling;break;
          }
        }
        if(!anchor?.classList.contains('gsc_oci_value'))return;
        venue=txt(anchor);title=read(document,'#gsc_oci_title');
      } else if(el.matches('tr.gsc_a_tr')){
        anchor=el.querySelectorAll('.gsc_a_t .gs_gray')[1];
        venue=txt(anchor); title=read(el,'.gsc_a_at');
      } else {
        const citation=txt(anchor), fields=citation.split(/\s+[-–—]\s+/);
        if(fields.length<2)return;
        venue=fields[1];title=read(el,'.gs_rt a')||read(el,'.gs_rt').replace(/^\[[^\]]+\]\s*/,'');
      }
      year=Number(venue.match(/\b(?:19|20)\d\d\b/g)?.at(-1))||undefined;
      venue=venue.replace(/,\s*(?:19|20)\d\d\s*$/,'').replace(/\s+\d+\s*\([^)]*\),?\s*[\d–-]*$/,'');
    } else if(host.startsWith('dblp.')) {
      const link=get(el,'cite a[href*="/db/conf/"],cite a[href*="/db/journals/"]');
      anchor=get(el,'cite .title')||get(el,'cite');
      path=pathOf(link?.href)||pathOf(location.pathname);
      venue=txt(link); title=read(el,'.title');
      kind=el.classList.contains('article')?'journal':'conference';
      if(!venue && !path)return;
    } else if(host.startsWith('pubmed.')) {
      kind='journal';
      anchor=get(el,'.docsum-journal-citation.full-journal-citation,.docsum-journal-citation,.journal-actions,.cit');
      const button=get(el,'#full-view-journal-trigger,.journal-actions button');
      venue=button?.getAttribute('title')||txt(button)||txt(anchor).split(/\.\s+(?=\d{4})/)[0];
      title=read(el,'.docsum-title,.heading-title');
      doi=doiIn(read(el,'.full-journal-citation,.citation-doi,.doi'));
    } else {
      anchor=get(el,'.jref,.journal-ref,.tablecell.journal-ref')||get(el,'.comments,.list-comments');
      title=read(el,'h1.title,.title,.list-title').replace(/^Title:\s*/i,'');
      if(!title)return;
      venue=txt(anchor).replace(/^(?:Comments|Journal (?:ref|reference)):\s*/i,'');
      if(/submitted|under review|rejected|targeting|withdrawn|not accepted/i.test(venue))venue='';
      if(anchor?.matches('.comments,.list-comments') && !/accept|appear|publish|present|camera.ready|in press/i.test(venue))venue='';
      venue=venue.replace(/^.*?(?:accepted (?:at|to|by|for|in)|published in|appear in|presented at)\s+/i,'');
      if(!anchor)anchor=get(el,'.title,.list-title');
      manual=true;
    }
    if(!anchor)return;
    doi ||= doiIn(get(el,'a[href*="doi.org/10."]:not([href*="10.48550"])')?.href);
    const incomplete=/…|\.{3}/.test(venue);
    return {anchor,ref:{venue,title,doi,path,kind,year},auto:!!doi||incomplete,manual:manual||incomplete||!!doi};
  }
  const selector=host.startsWith('scholar.')?'.gs_r.gs_or,.gs_r[data-cid],tr.gsc_a_tr,#gsc_oci_table':
    host.startsWith('dblp.')?'li.entry.article,li.entry.inproceedings,li.entry.incollection':
    host.startsWith('pubmed.')?'article.full-docsum,#full-view-heading':'.arxiv-result,#abs,dd:has(.list-title)';
  let settings, generation=0, timer;
  const seen=new WeakMap();
  const send=msg=>chrome.runtime.sendMessage(msg).catch(()=>null);
  function mount(item,r,gen) {
    const {anchor,ref,manual,auto}=item;
    if(!anchor.isConnected||gen!==generation)return;
    let tags=labels(r,settings);
    const lookup=!r && settings.crossref && (manual||auto) && (ref.doi||ref.title);
    if(!tags.childElementCount && !lookup)return;
    if(anchor.matches('td,.gs_a,.gsc_a_t .gs_gray,.gsc_oci_value'))anchor.append(tags);
    else anchor.after(tags);
    if(!lookup)return;
    const btn=part('button','va-lookup','查出处');
    btn.type='button';
    btn.title='用 Crossref 核对这篇论文的出处';
    tags.append(btn);
    async function resolve() {
      if(btn.disabled||gen!==generation||!tags.isConnected)return;
      btn.disabled=true;btn.textContent='查询中…';
      const answer=await send({op:'resolve',ref:{title:ref.title,doi:ref.doi,year:ref.year}});
      if(gen!==generation||!tags.isConnected)return;
      if(answer?.venue){
        const fresh=labels(answer.r,settings,answer.venue);
        if(!answer.r || /…|\.{3}/.test(ref.venue) || !ref.venue)
          fresh.prepend(part('span','va-note',answer.venue));
        fresh.title ||= 'Crossref · '+answer.venue;
        tags.replaceWith(fresh);
      } else {
        btn.textContent=answer?.error||'未查到出处';
        btn.disabled=false;
      }
    }
    btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();resolve();});
    if(auto) {
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){observer.disconnect();resolve();}
      });
      observer.observe(btn);
    }
  }
  async function scan() {
    if(!chrome.runtime?.id || !settings)return;
    const gen=generation, items=[];
    for(const el of document.querySelectorAll(selector)){
      const item=parse(el);
      if(!item)continue;
      const id=JSON.stringify(item.ref), prev=seen.get(item.anchor);
      if(prev?.id===id && prev.gen===gen)continue;
      item.anchor.querySelector(':scope > .va-tags')?.remove();
      if(item.anchor.nextElementSibling?.matches('.va-tags'))item.anchor.nextElementSibling.remove();
      seen.set(item.anchor,{id,gen});items.push(item);
    }
    for(let i=0;i<items.length;i+=150){
      const batch=items.slice(i,i+150);
      const hits=await send({op:'match',refs:batch.map(({ref})=>({venue:ref.venue,path:ref.path,kind:ref.kind}))});
      if(!hits||gen!==generation)return;
      batch.forEach((item,j)=>{if(seen.get(item.anchor)?.id===JSON.stringify(item.ref))mount(item,hits[j],gen);});
    }
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(scan,180);}
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!settings)return;
    for(const k in changes)if(k in defaults)settings[k]=changes[k].newValue??defaults[k];
    generation++;
    document.querySelectorAll('.va-tags').forEach(el=>el.remove());
    schedule();
  });
  chrome.storage.local.get(defaults).then(prefs=>{
    settings=prefs;
    new MutationObserver(changes=>{
      if(changes.some(c=>!c.target.parentElement?.closest('.va-tags') && !c.target.closest?.('.va-tags')
        && [...c.addedNodes,...c.removedNodes].some(n=>!n.matches?.('.va-tags'))))schedule();
    }).observe(document.body,{subtree:true,childList:true,characterData:true});
    scan();
  });
})();
