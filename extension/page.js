'use strict';
(()=>{
  const host=location.hostname, get=(el,sel)=>el.querySelector(sel);
  const txt=el=>{
    if(el?.querySelector('.va-tags,br') || el?.matches('.gs_a') && el.querySelector('div')){
      el=el.cloneNode(true);
      el.querySelectorAll('.va-tags').forEach(node=>node.remove());
      el.querySelectorAll('br').forEach(node=>node.replaceWith(' '));
      if(el.matches('.gs_a'))el.querySelectorAll('div').forEach(node=>node.before(' '));
    }
    return (el?.textContent||'').replace(/\s+/g,' ').trim();
  };
  const read=(el,sel)=>txt(get(el,sel));
  const isClipped=s=>/…|\.(?:\s*\.){2,}/.test(s);
  const preprintSource=/^(?:(?:arxiv|biorxiv|medrxiv|ssrn)\b|corr\s+abs\b|preprints?\b)/i;
  const publicationYear=text=>Number(text?.match(/\b(?:19|20)\d\d\b/)?.[0])||undefined;
  function preprintInfo(venue,authors,date){
    if(!preprintSource.test(venue))return;
    const first=authors.split(/[,，;；]/)[0].trim();
    const id=venue.match(/\barxiv\s*:\s*(\d{2})(?:0[1-9]|1[0-2])\.\d{4,5}/i);
    const eventYear=publicationYear(date)||publicationYear(venue)||(id?2000+Number(id[1]):undefined);
    return {preprint:true,first,eventYear};
  }
  function scholarSource(anchor){
    const visible=txt(anchor);
    const full=(anchor?.getAttribute('title')||'').trim().replace(/\s+/g,' ');
    if(full && isClipped(visible)){
      const prefix=visible.split(/…|\.(?:\s*\.){2,}/)[0].trim().toLowerCase();
      if(prefix.length>=8 && full.toLowerCase().startsWith(prefix) && !isClipped(full))return full;
    }
    return visible;
  }
  const pathOf=s=>(s||'').match(/\/db\/((?:conf|journals)\/[^/?#]+)/)?.[1]||'';
  const clusterOf=link=>{
    if(!link || link.origin!==location.origin || link.pathname!=='/scholar')return '';
    const id=new URLSearchParams(link.search).get('cluster')||'';
    return /^\d{1,25}$/.test(id)?id:'';
  };
  function publisherInfo(href){
    let url;
    try{url=new URL(href)}catch{return {}}
    if(url.origin===location.origin && url.pathname==='/scholar_url'){
      try{url=new URL(url.searchParams.get('url'))}catch{return {}}
    }
    if(!/^https?:$/.test(url.protocol))return {};
    const domain=url.hostname.toLowerCase(), path=url.pathname;
    const publisher=/(^|\.)(?:ieee\.org|acm\.org|springer\.com|springeropen\.com|sciencedirect\.com|elsevier\.com|wiley\.com|tandfonline\.com|nature\.com|science\.org|oup\.com|sagepub\.com|cambridge\.org|mdpi\.com|iop\.org|acs\.org|aps\.org|doi\.org|thecvf\.com|aclanthology\.org|mlr\.press|neurips\.cc|nips\.cc|aaai\.org|ijcai\.org|usenix\.org|isca-archive\.org|jmlr\.org|vldb\.org|frontiersin\.org)$/.test(domain);
    const result={publisher,href:url.href};
    if(!publisher)return result;
    if(/\/(?:workshops?|findings)(?:\/|[._-])|\/content\/(?:cvpr|iccv|wacv)w\d{4}|\.findings-/i.test(path))return {...result,blocked:true};
    // Only a specific proceedings path can identify a conference by itself.
    let match;
    if(domain==='openaccess.thecvf.com')
      match=path.match(/^\/content\/(CVPR|ICCV|WACV)(20\d\d)\/(?:papers|html)\/[^/]+_paper\.(?:html|pdf)$/i);
    if(domain==='aclanthology.org'){
      const m=path.match(/^\/(20\d\d)\.(acl|emnlp|naacl|eacl|coling)-(?:main|long)\.\d+(?:\.pdf|\/)?$/i);
      if(m)match=['',m[2],m[1]];
    }
    if(/^(?:proceedings|papers)\.(?:neurips|nips)\.cc$/.test(domain)){
      const m=path.match(/^\/paper(?:_files)?\/paper\/(20\d\d)\/(?:hash|file)\/[^/]+-(?:Abstract|Paper)(?:-Conference)?\.(?:html|pdf)$/i);
      if(m)match=['','NeurIPS',m[1]];
    }
    if(/^(www\.)?ijcai\.org$/.test(domain)){
      const m=path.match(/^\/proceedings\/(20\d\d)\/\d+(?:\.pdf)?\/?$/i);
      if(m)match=['','IJCAI',m[1]];
    }
    if(match){
      result.event=match[1].toUpperCase();
      result.eventYear=Number(match[2]);
    }
    return result;
  }
  function scholarResult(el){
    const lines=el.querySelectorAll('.gs_a');
    const anchor=lines[lines.length-1];
    if(!anchor)return;
    const citation=scholarSource(anchor);
    const fields=citation.split(/\s+[-–—]\s+/);
    let first='',venue='';
    const pre=/\b(?:arxiv|biorxiv|medrxiv|ssrn|preprints?|corr\b\s+abs)\b/i;
    const split=citation.search(pre);
    if(split>=0){
      first=citation.slice(0,split).replace(/\s*[-–—·•]\s*$/,'')||txt(anchor.querySelector('a'));
      venue=citation.slice(split);
    }else if(lines.length>1 || anchor.querySelector('br,div') || /\s[·•]\s/.test(citation)){
      const copy=anchor.cloneNode(true);
      copy.querySelectorAll('.va-tags').forEach(node=>node.remove());
      copy.querySelectorAll('br').forEach(node=>node.replaceWith('\n'));
      copy.querySelectorAll('div').forEach(node=>node.before('\n'));
      const parts=copy.textContent.trim().split(/\n+/).map(s=>s.trim()).filter(Boolean);
      first=lines.length>1?txt(lines[0]):parts.length>1?parts[0]:txt(anchor.firstElementChild);
      venue=(parts.length>1?parts.at(-1):citation.slice(citation.startsWith(first)?first.length:0))
        .split(/\s+[·•]\s+/)[0].replace(/^\s*[-–—]\s*/,'').trim();
    }else{
      if(fields.length<2)return;
      first=fields.shift();
      // An internal dash may introduce a workshop, not the publisher.
      if(fields.length>1 && (/\b(?:19|20)\d\d\s*$/.test(fields.at(-2)) ||
        /^(?:[\w.-]+\.[a-z]{2,}|springer|elsevier|wiley|ieee|acm|ieee xplore)$/i.test(fields.at(-1)))
        && !/\b(?:workshops?|companion|findings|posters?|demos?)\b/i.test(fields.at(-1)))fields.pop();
      venue=fields.join(' - ');
    }
    first=(lines.length>1?txt(lines[0]):first).split(/[,，;]/)[0].trim();
    const title=(read(el,'.gs_rt a')||read(el,'.gs_rt')).replace(/^\[[^\]]+\]\s*/,'');
    const href=get(el,'.gs_rt a[href]')?.href||'';
    const info=publisherInfo(href);
    const versionsPage=!!clusterOf(location);
    const cluster=clusterOf(location)||[...el.querySelectorAll('a[href*="cluster="]')].map(clusterOf).find(Boolean)||'';
    const preprint=!info.event && split>=0 && !(fields.length>2 && !pre.test(fields[1]));
    if(!preprint && split>=0 && fields.length>2)venue=fields.slice(1,-1).join(' - ');
    return {anchor,venue,title,info:{first,cluster,versionsPage,preprint,...info}};
  }
  const doiIn=s=>(s||'').match(/10\.\d{4,9}\/[^\s?#]+/i)?.[0]?.replace(/[.,;]$/,'')||'';
  function parse(el) {
    let anchor,venue='',title='',path='',kind='',doi='',year,manual=false,info;
    if(host.startsWith('scholar.')) {
      anchor=get(el,'.gs_a');
      if(el.id==='gsc_oci_table'){
        const fields=[...el.querySelectorAll('.gsc_oci_field')];
        const label=field=>txt(field).replace(/[:：]$/,'').trim();
        const fieldFor=pattern=>fields.find(field=>pattern.test(label(field)) && txt(field.nextElementSibling));
        const journal=fieldFor(/^(journal|期刊|杂志|雜誌|杂誌)$/i);
        const conference=fieldFor(/^(conference|会议|會議)$/i);
        const book=fieldFor(/^(book|book title|proceedings|图书|圖書|书籍|書籍|会议录|會議錄|论文集|論文集)$/i);
        const field=conference||journal||book||fieldFor(/^(publication|出版物)$/i);
        if(!field)return;
        anchor=field.nextElementSibling;
        kind=field===conference?'conference':field===journal?'journal':field===book?'book':'';
        if(!anchor?.classList.contains('gsc_oci_value'))return;
        venue=scholarSource(anchor);title=read(document,'#gsc_oci_title');
        const valueFor=pattern=>txt(fieldFor(pattern)?.nextElementSibling);
        info=preprintInfo(venue,valueFor(/^(authors?|作者|著者)$/i),
          valueFor(/^(publication date|date|year|发表日期|發表日期|出版日期|年份)$/i));
      } else if(el.matches('tr.gsc_a_tr')){
        const lines=el.querySelectorAll('.gsc_a_t .gs_gray');
        anchor=lines[1];
        venue=scholarSource(anchor); title=read(el,'.gsc_a_at');
        info=preprintInfo(venue,txt(lines[0]),read(el,'.gsc_a_y'));
      } else {
        const result=scholarResult(el);
        if(!result || result.info.blocked)return;
        ({anchor,venue,title,info}=result);
      }
      year=info?.eventYear||Number(venue.match(/\b(?:19|20)\d\d\b/g)?.at(-1))||undefined;
      // Keep volume/page punctuation intact for the shared citation parser.
      venue=venue.replace(/,\s*(?:19|20)\d\d\s*$/,'');
    } else if(host.startsWith('dblp.')) {
      const link=get(el,'cite a[href*="/db/conf/"],cite a[href*="/db/journals/"]');
      anchor=get(el,'cite .title')||get(el,'cite');
      path=pathOf(link?.href)||pathOf(location.pathname);
      venue=txt(link); title=read(el,'.title');
      const proceedings=link?.pathname||location.pathname;
      if(/\/(?:cvprw|iccvw|eccvw|findings)\d/i.test(proceedings))return;
      if(/\/conf\/uss\/hotsec\d/i.test(proceedings)){path='';venue='HotSec';}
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
    if(info?.publisher && !doi)doi=doiIn(info.href)?.replace(/\.pdf$/i,'');
    const incomplete=isClipped(venue);
    // Author profiles and citation details have no "All versions" link.
    // The cites= link counts citations and must never be used as a cluster.
    const auto=info?.preprint?!!(info.first && year && (info.cluster || preprintSource.test(venue))):!!doi||incomplete;
    return {anchor,ref:{venue,title,doi,path,kind,year,...info},auto,manual:manual||auto};
  }
  const selector=host.startsWith('scholar.')?'.gs_r.gs_or,.gs_r[data-cid],tr.gsc_a_tr,#gsc_oci_table':
    host.startsWith('dblp.')?'li.entry.article,li.entry.inproceedings,li.entry.incollection':
    host.startsWith('pubmed.')?'article.full-docsum,#full-view-heading':'.arxiv-result,#abs,dd:has(.list-title)';
  let settings, generation=0, timer;
  const seen=new WeakMap(), anchors=new WeakMap();
  const send=msg=>chrome.runtime.sendMessage(msg).catch(()=>null);
  async function mount(item,r,gen) {
    const {anchor,ref,manual,auto}=item;
    const state=seen.get(anchor);
    const current=()=>anchor.isConnected && gen===generation && seen.get(anchor)===state && txt(anchor)===state.source;
    if(!current())return;
    function insert(tags) {
      if(!tags.childElementCount)return;
      state.tags=tags;
      if(anchor.matches('td,.gs_a,.gsc_a_t .gs_gray,.gsc_oci_value'))anchor.append(tags);
      else anchor.after(tags);
    }
    function showVersion(answer){
      const tags=labels(answer.r,settings);
      if(!tags.childElementCount)return;
      const venue=answer.r.abbr||answer.r.name;
      const note=part(answer.href?'a':'span','va-note va-published',venue+(answer.year?' '+answer.year:''));
      if(answer.href){
        note.href=answer.href;note.target='_blank';note.rel='noopener noreferrer';
      }
      tags.title+='\n正式版 · '+answer.source;
      tags.prepend(note);
      insert(tags);
    }
    let versionDOI='';
    if(ref.preprint || ref.collect){
      const answer=await send({op:'version',ref:{...ref,crossref:settings.crossref}});
      if(!current())return;
      if(ref.preprint){
        if(answer?.conflict)return;
        if(answer?.r)return showVersion(answer);
        versionDOI=answer?.doi||'';
        r=null;
      }
    }
    if(r && ref.event && isClipped(ref.venue))
      return showVersion({r,year:ref.year,href:ref.href,source:'论文集链接'});
    if(r){
      const tags=labels(r,settings);
      if(isClipped(ref.venue))tags.title+='\n按页面可见的出处匹配，请核对完整名称。';
      return insert(tags);
    }
    const useDBLP=ref.preprint && auto && settings.dblp;
    if((!settings.crossref && !useDBLP) || !(manual||auto) || !(ref.doi||ref.title))return;
    async function resolve() {
      if(!current())return;
      const query={title:ref.title,doi:versionDOI||ref.doi,year:ref.year,venue:ref.venue,preprint:ref.preprint,first:ref.first,cluster:ref.cluster};
      if(useDBLP && !(query.doi && settings.crossref)){
        const match=await send({op:'dblp',ref:query});
        if(!current() || match?.conflict)return;
        if(match?.r)return showVersion(match);
      }
      if(!settings.crossref)return;
      const answer=await send({op:'resolve',ref:query});
      if(useDBLP && query.doi && !answer?.r && current()){
        const match=await send({op:'dblp',ref:query});
        if(current() && match?.r)return showVersion(match);
      }
      if(!current() || !answer?.r)return;
      if(ref.preprint)return showVersion(answer);
      const fresh=labels(answer.r,settings,answer.venue);
      if(!fresh.childElementCount)return;
      if(answer.venue && (isClipped(ref.venue) || !ref.venue))
        fresh.prepend(part('span','va-note',answer.venue));
      insert(fresh);
    }
    if(auto) {
      const observer=new IntersectionObserver(entries=>{
        if(!current() || entries.some(e=>e.isIntersecting)){observer.disconnect();resolve();}
      });
      state.observer=observer;
      observer.observe(anchor);
    } else {
      const tags=labels(null,settings);
      const btn=part('button','va-lookup','查出处');
      btn.type='button';
      btn.title='用 Crossref 核对这篇论文的出处';
      btn.addEventListener('click',e=>{
        e.preventDefault();e.stopPropagation();state.tags=null;tags.remove();resolve();
      },{once:true});
      tags.append(btn);
      insert(tags);
    }
  }
  async function scan() {
    if(!chrome.runtime?.id || !settings)return;
    const gen=generation, items=[];
    const parsed=[...document.querySelectorAll(selector)].map(el=>[el,parse(el)]);
    const otherVersions=parsed.map(([,item])=>item?.ref).filter(ref=>ref?.first && !ref.preprint)
      .map(({first,title,year,event,href,publisher,venue,cluster,doi})=>({first,title,year,event,href,publisher,venue,cluster,doi}));
    const onlyPublished=clusterOf(location) && !parsed.some(([,item])=>item?.ref.preprint);
    for(const [el,item] of parsed){
      const old=anchors.get(el);
      if(old && old!==item?.anchor){
        const stale=seen.get(old);
        stale?.observer?.disconnect();
        stale?.tags?.remove();
        seen.delete(old);
        anchors.delete(el);
      }
      if(!item)continue;
      if(onlyPublished && item.ref.publisher)item.ref.collect=true;
      if(item.ref.preprint || item.ref.collect)item.ref.others=otherVersions.filter(v=>!v.cluster||!item.ref.cluster||v.cluster===item.ref.cluster);
      anchors.set(el,item.anchor);
      const id=JSON.stringify(item.ref), prev=seen.get(item.anchor);
      if(prev?.id===id && prev.gen===gen && (!prev.tags || prev.tags.isConnected))continue;
      prev?.observer?.disconnect();
      prev?.tags?.remove();
      item.anchor.querySelector(':scope > .va-tags')?.remove();
      if(item.anchor.nextElementSibling?.matches('.va-tags'))item.anchor.nextElementSibling.remove();
      item.state={id,gen,preprint:item.ref.preprint,source:txt(item.anchor)};
      seen.set(item.anchor,item.state);items.push(item);
    }
    for(let i=0;i<items.length;i+=150){
      const batch=items.slice(i,i+150);
      const hits=await send({op:'match',refs:batch.map(({ref})=>({venue:ref.event||ref.venue,path:ref.path,kind:ref.kind}))});
      if(!hits||gen!==generation)return;
      batch.forEach((item,j)=>{if(seen.get(item.anchor)===item.state)mount(item,hits[j],gen);});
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
  if(host.startsWith('scholar.')){
    function revisit(){
      if(!settings || document.hidden || clusterOf(location))return;
      for(const el of document.querySelectorAll(selector)){
        const state=seen.get(anchors.get(el));
        if(state?.preprint)state.id='';
      }
      schedule();
    }
    window.addEventListener('pageshow',e=>{if(e.persisted)revisit()});
    document.addEventListener('visibilitychange',revisit);
  }
  chrome.storage.local.get(defaults).then(prefs=>{
    settings=prefs;
    new MutationObserver(changes=>{
      if(changes.some(c=>!c.target.parentElement?.closest('.va-tags') && !c.target.closest?.('.va-tags')
        && (c.type!=='childList' || c.removedNodes.length ||
          [...c.addedNodes].some(n=>!n.matches?.('.va-tags')))))schedule();
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','href']});
    scan();
  });
})();
