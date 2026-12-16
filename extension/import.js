'use strict';
function parseCSV(text) {
  const rows=[];
  let quoted=false,field='',row=[];
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){
      if(quoted && text[i+1]==='"'){ field+='"';i++; }
      else quoted=!quoted;
    } else if(!quoted && (c===','||c==='\n'||c==='\r')){
      row.push(field.trim());field='';
      if(c!==','){
        if(row.some(Boolean)) rows.push(row);
        row=[];
        if(c==='\r' && text[i+1]==='\n')i++;
      }
    }else field+=c;
  }
  if(quoted)throw Error('CSV 引号未闭合。');
  if(field||row.length)rows.push([...row,field.trim()]);
  const header=rows.shift()||[];
  if(!header.includes('刊名')||!header.includes('大类分区'))throw Error('请检查首行列名和 UTF-8 编码。');
  if(!rows.length)throw Error('文件没有数据。');
  return rows.map((r,i)=>{
    const get=k=>r[header.indexOf(k)]||'';
    const name=get('刊名'), zone=Number(get('大类分区').replace(/区$/,''));
    if(!name||![1,2,3,4].includes(zone))throw Error('第 '+(i+2)+' 行的刊名或分区无效。');
    const entry={name,zone,subject:get('大类学科')||'大类',top:/^(是|yes|1|true|top)$/i.test(get('Top'))};
    if(get('ISSN'))entry.issn=get('ISSN');
    if(get('中文刊名'))entry.aliases=[get('中文刊名')];
    if(get('小类分区明细'))entry.minor=get('小类分区明细').split('；').map(s=>s.replace(/^[^一-鿿]+(?=[一-鿿])/,''));
    return entry;
  });
}
const file=document.querySelector('#file'), statusText=document.querySelector('#status'), clearBtn=document.querySelector('#clear');
async function refresh(){
  const {journals=[]}=await chrome.storage.local.get('journals');
  statusText.textContent='当前已导入 '+journals.length+' 种期刊。';
  clearBtn.disabled=!journals.length;
}
file.onchange=async()=>{
  if(!file.files.length)return;
  try{
    const journals=parseCSV(await file.files[0].text());
    await chrome.storage.local.set({journals,zone:true});
    await refresh();
  }catch(err){statusText.textContent='未更改原有分区。'+err.message;}
  finally{file.value='';}
};
clearBtn.onclick=async()=>{
  if(confirm('清除已导入的分区数据？')){
    await chrome.storage.local.remove('journals');
    await refresh();
  }
};
refresh();
