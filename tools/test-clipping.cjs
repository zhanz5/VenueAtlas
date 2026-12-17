'use strict';
const path=require('node:path'), fs=require('node:fs'), vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'extension');
const rows=require(path.join(root,'data/venues.json'));
const src=fs.readFileSync(path.join(root,'index.js'),'utf8');
const {index,variants,extra}=vm.runInNewContext(src+';({index:buildIndex(rows),variants:venueVariants,extra:jointWebConference(rows)})',{rows});
const ranked=rows.filter(r=>r.ccf);
assert.equal(ranked.length,677);
// A short or ambiguous cut may stay blank. It must never become another venue.
function cuts(records,wordOnly){
  let tested=0,hits=0;
  for(const row of records){
    for(let i=1;i<row.name.length;i++){
      if(wordOnly && !/\s/.test(row.name[i]))continue;
      const venue=row.name.slice(0,i)+' …';
      const hit=index.find({venue});
      tested++;
      if(!hit)continue;
      assert.equal(hit,row,venue+' -> '+hit.name+' instead of '+row.name);
      hits++;
    }
  }
  assert(hits>0);
  console.log(wordOnly?'All catalogue word cuts':'CCF character cuts',{tested,hits,blank:tested-hits});
}
cuts(ranked,false);
cuts(rows,true);
let aliases=0;
for(const row of [...ranked,...extra]){
  const path=row.abbr==='SIGSPATIAL'?'conf/gis':row.dblp;
  for(const alias of new Set([row.abbr,...(row.aliases||[]),...(variants.get(path)||[]),...(row===extra[0]?[row.name]:[])])){
    if(!alias)continue;
    for(let i=1;i<=alias.length;i++){
      const venue=alias.slice(0,i)+' …';
      const hit=index.find({venue});
      aliases++;
      if(hit)assert.equal(hit.name,row.name,venue);
    }
  }
}
console.log('Alias and joint cuts checked:',aliases);
for(const row of ranked.filter(r=>!r.conf && r.abbr)){
  const venue=row.name+' ('+row.abbr+') …';
  assert.equal(index.find({venue,kind:'journal'}),row,venue);
}
assert(!index.find({venue:'Intelligent Data Analysis (IDA)'}));
const meetings=ranked.filter(r=>r.conf && r.abbr);
for(const row of meetings){
  for(const suffix of [')',' …', ' 2024), pp. 100-120']){
    const venue=row.name+' ('+row.abbr+suffix;
    assert.equal(index.find({venue}),row,venue);
  }
  for(const suffix of [' ('+row.abbr+'W)',' (W)',' Wkshp',' - Poster Session']){
    const venue=row.name+suffix;
    assert.equal(index.find({venue})??null,null,venue);
  }
}
console.log('Acronym and side event checks passed:',meetings.length*7);
