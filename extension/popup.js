'use strict';
const $=s=>document.querySelector(s);
const input=$('#query'), results=$('#results');
chrome.storage.local.get('journals').then(({journals})=>{
  if(journals?.length)$('#manage').textContent='管理分区';
});
let timer, seq=0;
function search(){
  clearTimeout(timer);
  const n=++seq,q=input.value.trim();
  $('#home').hidden=!!q;
  results.replaceChildren();
  if(!q)return;
  results.textContent='查询中…';
  timer=setTimeout(async()=>{
    const rows=await chrome.runtime.sendMessage({op:'search',q}).catch(()=>null);
    if(n!==seq)return;
    results.replaceChildren();
    if(!rows?.length){
      results.textContent=rows?'没有匹配项，试试英文全称或 ISSN。':'本地目录加载失败，请重新加载扩展。';
      return;
    }
    for(const r of rows){
      const node=part('article','',''),top=part('div','rowtop','');
      top.append(part('b','',r.abbr|| (r.conf?'会议':'期刊')),labels(r,defaults));
      node.append(top,part('p','',r.name));
      const meta=[r.area,r.subject,r.issn&&'ISSN '+r.issn].filter(Boolean).join(' · ');
      if(meta)node.append(part('p','hint',meta));
      if(r.minor)node.append(part('p','hint',r.minor.join('　')));
      results.append(node);
    }
    if(rows.length===40)results.append(part('p','hint','显示前 40 项，可输入更完整的名称缩小范围。'));
    results.scrollTop=0;
  },100);
}
input.addEventListener('input',search);
for(const el of document.querySelectorAll('nav button'))el.onclick=()=>{
  input.value=el.textContent;search();input.select();
};
chrome.storage.local.get(defaults).then(async prefs=>{
  const samples=await chrome.runtime.sendMessage({op:'match',refs:[{venue:'CVPR'},{venue:'TPAMI'}]});
  function preview(){
    ['#cvpr','#tpami'].forEach((id,i)=>$(id).replaceChildren(labels(samples[i],prefs)));
  }
  for(const k in prefs){
    const el=$('#'+k);
    el.checked=prefs[k];
    el.onchange=()=>{
      prefs[k]=el.checked;
      chrome.storage.local.set({[k]:el.checked});
      preview();
    };
  }
  preview();
});
