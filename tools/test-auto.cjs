'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const ext=path.resolve(process.argv[2]||'extension');
const live=process.env.LIVE_DBLP==='1';
const title='All Vehicles Can Lie: Efficient Adversarial Defense in Fully Untrusted-Vehicle Collaborative Perception via Pseudo-Random Bayesian Inference';
const profile=process.argv.includes('--profile');
const base=profile?'https://scholar.google.com/citations?hl=zh-CN&user=demo&view_op=list_works&sortby=pubdate':'https://scholar.google.com/scholar?q=versions';
const byline='Y Yu, L Wu, Z Zhang, J Qiu, L Huo, J Feng';
const pre='arXiv preprint arXiv:2603.08498';
const profileHTML='<meta charset=utf-8><style>table{font:13px Arial;color:#666;border-collapse:collapse;width:810px}td{padding:8px;vertical-align:top}.gsc_a_t{width:585px}.gsc_a_at{display:block;font:16px/20px Arial}.gsc_a_c,.gsc_a_y{text-align:center}a{color:#1a0dab;text-decoration:none}.gs_oph{display:none}</style>'+
  '<table id="gsc_a_t"><tbody id="gsc_a_b"><tr class="gsc_a_tr"><td>□</td><td class="gsc_a_t"><a class="gsc_a_at" href="/citations?view_op=view_citation">'+title+'</a>'+
  '<div class="gs_gray">'+byline+'</div><div class="gs_gray">'+pre+'<span class="gs_oph">, 2026</span></div></td>'+
  '<td class="gsc_a_c"><a class="gsc_a_ac gs_ibl" href="/scholar?cites=12345">2</a></td><td class="gsc_a_y"><span class="gsc_a_h gsc_a_hc gs_ibl">2026</span></td></tr></tbody></table>';
const html=profile?profileHTML:'<meta charset=utf-8><style>body{font:14px/21px Arial;width:730px;margin:18px}h3{font:18px/22px Arial;margin:0}a{color:#1a0dab;text-decoration:none}.gs_a{color:#006621}.gs_r{padding:9px}</style>'+
  '<div class="gs_r gs_or"><h3 class="gs_rt"><a href="https://arxiv.org/abs/2603.08498">'+title+'</a></h3>'+
  '<div class="gs_a"><div>Y Yu, L Wu, Z Zhang, J Qiu, L Huo, J Feng</div><div>arXiv preprint arXiv:2603.08498, 2026 · arxiv.org</div></div>'+
  '<a href="/scholar?cluster=2398470234568791234&amp;hl=zh-CN">所有 2 个版本</a></div>';
(async()=>{
  const ctx=await chromium.launchPersistentContext('',{channel:process.env.TEST_BROWSER||'msedge',headless:true,
    args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  try{
    const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:9000});
    const popup=await ctx.newPage();
    await popup.goto(worker.url().replace(/worker\.js$/,'popup.html'));
    await popup.waitForSelector('#cvpr .va-tag',{timeout:7000});
    const edge=await popup.locator('#dblp-consent').count();
    assert.equal(await popup.locator('#dblp').isChecked(),!edge);
    if(edge){
      await popup.locator('#dblp').click();
      await popup.locator('#dblp-consent [value="cancel"]').click();
      assert.equal(await popup.locator('#dblp').isChecked(),false);
      await popup.locator('#dblp').click();
      await popup.locator('#dblp-consent [value="allow"]').click();
    }
    await worker.evaluate(async ({title,live})=>{
      if(!live)await chrome.storage.local.set({crossref:false});
      const original=self.fetch;
      self.calls=[];
      self.fetch=async(url,opts)=>{
        if(!/^https?:/.test(url))return original(url,opts);
        self.calls.push(String(url));
        if(!String(url).startsWith('https://api.dblp.org/'))throw Error('Unexpected request');
        if(live)return original(url,opts);
        const work={title:title+'.',authors:{author:[{text:'Yi Yu 0013'}]},year:'2026',key:'conf/cvpr/YuWZQHF26',
          venue:'CVPR',type:'Conference and Workshop Papers',ee:'https://openaccess.thecvf.com/content/CVPR2026/html/test.html'};
        return Response.json({result:{hits:{hit:[{info:{...work,type:'Informal and Other Publications',venue:'CoRR',key:'journals/corr/X'}},{info:work}]}}});
      };
    },{title,live});
    const page=await ctx.newPage(),requests=[];
    await page.route('https://scholar.google.com/**',r=>{
      requests.push(r.request().url());
      return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
    });
    await page.goto(base);
    if(process.argv.includes('--baseline')){
      await page.waitForTimeout(1700);
      console.log('Before fix',await worker.evaluate(()=>chrome.runtime.getManifest().version),
        'visible profile rows',await page.locator('tr.gsc_a_tr:visible').count(),
        'requests',await worker.evaluate(()=>self.calls.length),'badges',await page.locator('.va-tag').count());
      return;
    }
    try{await page.waitForSelector('.va-published',{timeout:12000});}
    catch(e){console.error(await worker.evaluate(()=>self.calls));throw e;}
    assert.equal(await page.locator('.va-published').innerText(),'CVPR 2026');
    assert.match(await page.locator('.va-published').getAttribute('href'),/^https:\/\/openaccess\.thecvf\.com\/content\/CVPR2026\//);
    assert.deepEqual(await page.locator('.va-tag').allTextContents(),['CCF A','ICORE A*']);
    assert.equal(page.url(),base);
    assert.deepEqual(requests,[base]);
    if(process.env.AUTO_PREVIEW)await page.locator(profile?'table':'.gs_r').screenshot({path:process.env.AUTO_PREVIEW});
    await page.reload();
    await page.waitForSelector('.va-published',{timeout:4000});
    if(profile){
      await page.evaluate(()=>{
        const row=document.querySelector('.gsc_a_tr');
        row.querySelector('.gs_oph').remove();
        row.querySelector('.gsc_a_c').textContent='';
        row.querySelectorAll('.gs_gray')[1].textContent='arXiv preprint';
      });
      await page.waitForTimeout(500);
      await page.waitForSelector('.gsc_a_tr .va-ccf',{timeout:4000});
      assert.equal(await page.locator('.va-published').innerText(),'CVPR 2026');
      await page.evaluate(pre=>{
        const row=document.querySelector('.gsc_a_tr').cloneNode(true);
        row.querySelector('.gsc_a_y').textContent='';
        row.querySelectorAll('.gs_gray')[1].textContent=pre;
        document.querySelector('tbody').append(row);
      },pre);
      await page.waitForSelector('tr:nth-child(2) .va-published',{timeout:4000});
      assert.equal(await page.locator('tr:nth-child(2) .va-tags').count(),1);
      await page.evaluate(()=>{
        document.querySelector('tr:nth-child(2) .gs_gray').textContent='';
      });
      await page.waitForSelector('tr:nth-child(2) .va-tags',{state:'detached',timeout:3000});
      await page.evaluate(({title,pre,byline})=>{
        const fields=[['作者',byline],['发表日期','2026/03/09'],['期刊',pre]];
        document.body.innerHTML='<div id="gsc_oci_title">'+title+'</div><div id="gsc_oci_table">'+
          fields.map(([k,v])=>'<div><div class="gsc_oci_field">'+k+'</div><div class="gsc_oci_value">'+v+'</div></div>').join('')+'</div>';
      },{title,pre,byline});
      await page.waitForSelector('.gsc_oci_value .va-published',{timeout:4000});
      assert.equal(await page.locator('.va-published').innerText(),'CVPR 2026');
      console.log('Profile, separate year, no version link, dynamic rows, arXiv date fallback and details passed.');
    }
    const calls=await worker.evaluate(()=>self.calls);
    assert.equal(calls.length,1);
    const query=new URL(calls[0]);
    assert.equal(query.origin,'https://api.dblp.org');
    assert.equal(query.searchParams.get('q'),title.toLowerCase().replace(/:/g,'').replace(/-/g,' '));
    assert.deepEqual([...query.searchParams.keys()],['q','format','h','app']);
    const checks=await worker.evaluate(async title=>{
      const ix=await catalogue(),ref={title,first:'Y Yu',year:2026};
      const a={title,authors:{author:{text:'Yi Yu 0013'}},year:'2026',key:'conf/cvpr/Example',venue:'CVPR',type:'Conference and Workshop Papers'};
      const b={...a,key:'journals/pami/Example',venue:'IEEE Trans. Pattern Anal. Mach. Intell.',type:'Journal Articles'};
      const match=(...works)=>matchDBLP({hits:{hit:works.map(info=>({info}))}},ref,ix);
      return [match(b).r?.abbr,match(a,b).conflict,!!match({...a,venue:'CVPR Workshops'}).r,!!match({...a,year:'2010'}).r,
        !!match({...a,authors:{author:'Other Author'}}).r,!!match({...a,title:title+' revised'}).r,!!match({...a,venue:'CVPRW'}).r];
    },title);
    assert.deepEqual(checks,['TPAMI',true,false,false,false,false,false]);
    await popup.locator('#dblp').click();
    await worker.evaluate(()=>chrome.storage.local.set({crossref:false}));
    await page.waitForTimeout(450);
    assert.equal(await page.locator('.va-tags').count(),0);
    await popup.reload();
    await popup.waitForSelector('#cvpr .va-tag',{timeout:7000});
    assert.equal(await popup.locator('#dblp').isChecked(),false);
    await page.reload();
    await page.waitForTimeout(450);
    assert.equal(await page.locator('.va-tags').count(),0);
    assert.equal(await worker.evaluate(()=>self.calls.length),1);
    assert.equal(await worker.evaluate(async()=>Object.keys(await chrome.storage.session.get(null)).some(k=>k.startsWith('dblp:'))),false);
    if(profile && !live){
      await page.goto(base);
      await page.evaluate(()=>{document.body.style.paddingTop='1800px'});
      await worker.evaluate(()=>chrome.storage.local.set({dblp:true}));
      await page.waitForTimeout(600);
      assert.equal(await worker.evaluate(()=>self.calls.length),1,'offscreen preprints must not be sent');
      await page.locator('.gsc_a_tr').scrollIntoViewIfNeeded();
      await page.waitForSelector('.gsc_a_tr .va-published',{timeout:4000});
      assert.equal(await worker.evaluate(()=>self.calls.length),2,'one lookup after scrolling');
      await page.evaluate(()=>{
        const target=document.querySelector('.gsc_a_tr');
        target.parentNode.appendChild(target.cloneNode(true));
      });
      await page.locator('tr:nth-child(2)').scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.waitForSelector('tr:nth-child(2) .va-ccf',{timeout:4000});
      assert.equal(await page.locator('.va-ccf').count(),2);
      assert.equal(await worker.evaluate(()=>self.calls.length),2,'reuse the lookup for duplicates');
      console.log('Viewport, scroll and duplicate-row tests passed.');
    }
    console.log(live?'Live DBLP':'Mock DBLP','passed: automatic lookup, no click, cache, opt-out, conflicts and journal checks');
  }finally{await ctx.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
