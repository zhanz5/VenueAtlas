'use strict';
const defaults={ccf:true,core:true,zone:true,dblp:false,crossref:true};
function details(r) {
  return [r.name, r.ccf && 'CCF 第七版 · '+r.area+' · '+r.ccf,
    r.core && 'ICORE 2026 · '+r.core,
    r.zone && '中科院 2025 · '+r.subject+' '+r.zone+'区'+(r.top?' · Top':''),
    ...(r.minor||[]),r.issn && 'ISSN '+r.issn].filter(Boolean).join('\n');
}
function part(tag,cls,txt) {
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=txt;
  return el;
}
function labels(r,settings,source) {
  const wrap=part('span','va-tags','');
  if (r) {
    wrap.title=details(r)+(source?'\nCrossref · '+source:'');
    const badge=(t,source,rank)=>{
      const tag=part('span','va-tag va-'+source,t);
      if(rank)tag.dataset.rank=rank;
      wrap.append(tag);
    };
    if(settings.ccf && r.ccf)badge('CCF '+r.ccf,'ccf',r.ccf);
    if(settings.core && r.core)badge('ICORE '+r.core,'core');
    if(settings.zone && r.zone)badge('中科院 '+r.zone+'区'+(r.top?' · Top':''),'zone',r.zone);
  }
  return wrap;
}
