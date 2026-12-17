'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const ext=path.resolve(process.argv[2]||'extension');
const full=require(path.join(ext,'data/venues.json')).some(r=>r.zone);
const root='https://scholar.google.com/scholar?';
const paper='All Vehicles Can Lie: Efficient Adversarial Defense in Fully Untrusted-Vehicle Collaborative Perception via Pseudo-Random Bayesian Inference';
const link='https://openaccess.thecvf.com/content/CVPR2026/html/Yu_All_Vehicles_Can_Lie_Efficient_Adversarial_Defense_in_Fully_Untrusted-Vehicle_CVPR_2026_paper.html';
const authors='Y Yu, L Wu, Z Zhang, J Qiu, L Huo, J Feng';
function row(title,citation,href,id='official',footer=''){
  return '<div class="gs_r gs_or" id="'+id+'"><h3 class="gs_rt"><a href="'+href+'">'+title+'</a></h3><div class="gs_a">'+citation+'</div><div>'+footer+'</div></div>';
}
function preprint(cluster,title=paper){
  return row(title,authors+'<br>arXiv preprint arXiv:2603.08498, 2026 · arxiv.org','https://arxiv.org/abs/2603.08498','pre',
    cluster?'<a href="/scholar?cluster='+cluster+'&amp;hl=zh-CN">所有 2 个版本</a>':'');
}
const style='<meta charset=utf-8><style>body{font:14px/20px Arial;width:720px;margin:16px}h3{font:18px/22px Arial;margin:0}a{color:#1a0dab;text-decoration:none}.gs_a{color:#006621}.gs_r{padding:8px 0}</style>';
(async()=>{
  const ctx=await chromium.launchPersistentContext('',{channel:process.env.TEST_BROWSER||'chromium',headless:true,
    args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  try{
    const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:9000});
    const errors=[];
    ctx.on('weberror',error=>errors.push(error.error().message));
    await worker.evaluate(()=>chrome.storage.local.set({crossref:false,dblp:false}));
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    const official=row(paper,authors+' - Proceedings of the …, 2026 - openaccess.thecvf.com',link);
    const pages=new Map([['q=paper',preprint('12345')],['cluster=12345&hl=zh-CN',
      row(paper,authors+' - arXiv preprint arXiv …, 2026 - arxiv.org','https://arxiv.org/abs/2603.08498','pre')+
      row(paper,authors+' - arXiv e-prints, 2026 - scixplorer.org','https://scixplorer.org/abs/example','mirror')+official]]);
    await p.route('https://scholar.google.com/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:style+(pages.get(new URL(route.request().url()).search.slice(1))||'')}));
    const expect=async (name,rank)=>{
      await p.waitForSelector('#pre .va-ccf[data-rank="'+rank+'"]');
      assert.equal(await p.locator('#pre .va-published').innerText(),name);
      assert.equal(await p.locator('#pre .va-tags').count(),1);
    };
    await p.goto(root+'q=paper');
    await p.locator('#pre a[href*="cluster"]').click();
    await expect('CVPR 2026','A');
    assert.equal(await p.locator('#mirror .va-published').innerText(),'CVPR 2026');
    assert.equal(await p.locator('#official .va-ccf').count(),1);
    await p.goBack();
    await expect('CVPR 2026','A');
    assert.equal(await p.locator('#pre a.va-published').getAttribute('href'),link);
    assert.match(await p.locator('#pre .gs_rt a').getAttribute('href'),/arxiv\.org/);
    if(process.env.VERSION_PREVIEW)await p.locator('#pre').screenshot({path:process.env.VERSION_PREVIEW});
    let serial=200;
    async function visit(others){
      const k='cluster='+(++serial);
      pages.set(k,preprint()+others);
      await p.goto(root+k);
    }
    const journal=row(paper,authors+' - IEEE Transactions on Pattern Analysis and Machine Intelligence, 2026 - IEEE','https://ieeexplore.ieee.org/document/1234');
    await visit(journal);
    await expect('TPAMI 2026','A');
    assert.equal(await p.locator('#pre .va-zone').count(),full?1:0);
    const acl=row(paper,authors+' - Proceedings of the …, 2025 - aclanthology.org','https://aclanthology.org/2025.emnlp-main.123/');
    await visit(acl+row(paper,authors+' - CVPR, 2025 - example.org','https://example.org/x','repository'));
    await expect('EMNLP 2025','B');
    await visit(row(paper,authors+' - APWeb-WAIM, 2026 - Springer','https://link.springer.com/chapter/123'));
    await expect('APWeb-WAIM 2026','C');
    for(const body of [official+journal,official.replace('CVPR2026','CVPRW2026'),official.replace(paper,paper+' Revised'),official.replace('Y Yu','P Wang'),
      row(paper,authors+' - Proceedings of the …, 2026 - IEEE','https://ieeexplore.ieee.org/document/999'),
      row(paper,authors+' - AAAI Workshops, 2026 - AAAI','https://ojs.aaai.org/abc'), '']){
      await visit(body);
      await p.waitForTimeout(350);
      assert.equal(await p.locator('#pre .va-tags').count(),0,body);
    }
    await worker.evaluate(async title=>{
      const original=self.fetch;
      self.sent=[];
      self.fetch=async (url,opts)=>{
        if(!String(url).startsWith('https://api.crossref.org/'))return original(url,opts);
        self.sent.push(String(url));
        const item={type:'journal-article',title:[title],'container-title':['IEEE Transactions on Pattern Analysis and Machine Intelligence'],
          DOI:'10.1234/paper',issued:{'date-parts':[[2026]]},author:[{family:'Yu'}]};
        return Response.json({message:{items:[{...item,type:'posted-content'}, {...item,'container-title':['arXiv']},item]}});
      };
      await chrome.storage.local.set({crossref:true});
    },paper);
    pages.set('q=check',preprint('99991'));
    await p.goto(root+'q=check');
    await expect('TPAMI 2026','A');
    const sent=await worker.evaluate(()=>self.sent);
    assert(sent.length>=1);
    for(const url of sent)assert.equal(new URL(url).searchParams.get('query.title'),paper);
    assert.equal(await p.locator('#pre a.va-published').getAttribute('href'),'https://doi.org/10.1234/paper');
    assert.deepEqual(errors,[]);
    console.log('Passed Scholar publisher selection, back navigation, journals, conflict, preprint, workshop and Crossref cases.');
  }finally{await ctx.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
