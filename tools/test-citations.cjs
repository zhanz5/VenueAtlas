const {chromium}=require('playwright');
const path=require('node:path'), assert=require('node:assert/strict');
const ext=path.resolve(process.argv[2]||'extension');
const rows=require(path.join(ext,'data/venues.json'));
const title='CHDP: Cooperative Hybrid Diffusion Policies for Reinforcement Learning in Parameterized Action Space';
const name='Proceedings of the AAAI Conference on Artificial Intelligence';
const sample=name+' 40 (28), 23640 …';
(async()=>{
  const ctx=await chromium.launchPersistentContext('',{channel:process.env.TEST_BROWSER||'chromium',headless:true,
    args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  try {
    const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:9000});
    const root=worker.url().replace(/worker\.js$/,'');
    const popup=await ctx.newPage();
    await popup.goto(root+'popup.html');
    await popup.waitForSelector('#cvpr .va-core',{timeout:6000});
    await popup.evaluate(()=>chrome.storage.local.set({crossref:false}));
    const match=refs=>popup.evaluate(refs=>chrome.runtime.sendMessage({op:'match',refs}),refs);
    const ranked=rows.filter(r=>r.ccf);
    const suffixes=['',', 123-133',', 123–133, 2024',', pp. 123–133',', 2024, pp. 12-24',
      ' 35 (2), 101-109',' 38, 71-84',', vol. 12, no. 3, pp. 100–109',' 6(2): 1–9',
      ' 2024, 18: 20-40',' 10, 100 …',' 2024 (1), 777-999',' 10 (3), 01234 ...',
      ' 13 (2), pp. 1–5',', 1-12 …',' (2024)',', 2024.',', 2024, 100-118',
      ' 33(5): 1189-',' 46(7), 2340–2349, 2024',' 39 (15), …',' 38, …',' 3 (Special Issue), 1-9',
      ' 4 (1), e1207',' 12 (3), Article 45',', vol. 44, no. 3, pp. 273-286, March 2025',
      ' 8 (CSCW1), 1-27',', 23–28',' 34(1), 11–…'];
    for(const suffix of suffixes){
      const batch=await match(ranked.map(r=>({venue:r.name+suffix,kind:r.conf?'conference':'journal'})));
      batch.forEach((r,i)=>{
        assert.equal(r?.name,ranked[i].name,ranked[i].name+suffix);
        assert.equal(r.ccf,ranked[i].ccf);
      });
    }
    console.log('Typed CCF citations passed:',ranked.length*suffixes.length);
    const pairs=await match(['journal','conference'].flatMap(kind=>['Computational Visual Media','TCC','CSCW'].map(venue=>({venue,kind}))));
    assert.deepEqual(pairs.map(r=>r.dblp),['journals/cvm','journals/tcc','journals/cscw','conf/cvm','conf/tcc','conf/cscw']);
    const joint='Asia-Pacific Web (APWeb) and Web-Age Information Management (WAIM) Joint International Conference on Web and Big Data';
    const books=await match([joint,'APWeb-WAIM 2024','APWeb/WAIM','APWeb-WAIM 2024 Workshops','Learning about WAIM','APWeb','WAIM'].map(venue=>({venue,kind:'book'})));
    assert.deepEqual(books.map(r=>r?.abbr),['APWeb-WAIM','APWeb-WAIM','APWeb-WAIM',undefined,undefined,'APWeb','WAIM']);
    const detail=await ctx.newPage(),detailURL='https://scholar.google.com/citations?view_op=view_citation&demo=1';
    const fields=[['发表日期','2024/8/28'],['图书',joint],['页码范围','100-118']];
    await detail.route(detailURL,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:
      '<style>body{margin:0}#gsc_oci_table{font:13px/17px Arial,sans-serif;width:675px;padding:5px 16px}.row{display:flex;padding:8px 0}.gsc_oci_field{flex:0 0 88px;color:#777;text-align:right;margin-right:16px}</style>'+
      '<div id="gsc_oci_table">'+fields.map(([key,val])=>'<div class="row"><div class="gsc_oci_field">'+key+'</div><div class="gsc_oci_value">'+val+'</div></div>').join('')+'</div>'}));
    await detail.goto(detailURL);
    await detail.waitForSelector('.gsc_oci_value .va-core',{timeout:4000});
    assert.deepEqual(await detail.locator('.va-tag').allTextContents(),['CCF C','ICORE C']);
    if(process.env.JOINT_PREVIEW)await detail.locator('#gsc_oci_table').screenshot({path:process.env.JOINT_PREVIEW});
    for(const [label,grade] of [['期刊','B'],['Conference','C'],['圖書','C']]){
      await detail.locator('.row').nth(1).evaluate((el,label)=>{
        el.querySelector('.gsc_oci_field').textContent=label;
        el.querySelector('.gsc_oci_value').innerHTML='Computational<br>Visual Media';
      },label);
      await detail.waitForSelector('.va-ccf[data-rank="'+grade+'"]',{timeout:4000});
    }
    await detail.close();
    // Profile pages cut the title itself, not just a page range.
    const clipped='Asia-Pacific Web (APWeb) and Web-Age Information Management (WAIM) Joint …';
    const variants=[clipped,clipped.replace('…','...'),clipped.replace('Joint …','Joint International …'),
      'APWeb-WAIM Joint Conference …','APWeb/WAIM …','The '+clipped,
      'Asia-Pacific Web (APWeb) and Web-Age Information …','APWeb-WAIM Workshops …',
      'Other meeting about APWeb and WAIM …','APWeb-WAIM Joint … Workshop','APWeb …'];
    const clippedMatches=await match(variants.map(venue=>({venue})));
    assert.deepEqual(clippedMatches.map(r=>r?.abbr),variants.map((_,i)=>i<6?'APWeb-WAIM':undefined));
    const profile=await ctx.newPage(),profileURL='https://scholar.google.com/citations?user=joint';
    const profileHtml='<style>body{margin:0}table{font:13px/17px Arial;color:#666;border-spacing:12px 4px}td{vertical-align:top}.gsc_a_t{width:600px}.gsc_a_at{display:block;font-size:16px;line-height:20px;color:#1a0dab}.gs_oph{display:none}</style>'+
      '<table><tbody><tr class="gsc_a_tr"><td>□</td><td class="gsc_a_t"><a class="gsc_a_at">Client evaluation and revision in federated learning: Towards defending free-riders and promoting fairness</a>'+
      '<div class="gs_gray">J He, L Wu, Z Zhang, N Lu, X Wei</div><div class="gs_gray">'+clipped+'<span class="gs_oph">, 2024</span></div></td><td>6</td><td>2024</td></tr></tbody></table>';
    await profile.route(profileURL,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:profileHtml}));
    await profile.goto(profileURL);
    await profile.waitForSelector('.gsc_a_t .gs_gray .va-ccf',{timeout:4000});
    assert.deepEqual(await profile.locator('.va-tag').allTextContents(),['CCF C','ICORE C']);
    assert.equal(await profile.locator('.va-lookup,.va-note').count(),0);
    if(process.env.PROFILE_PREVIEW)await profile.locator('table').screenshot({path:process.env.PROFILE_PREVIEW});
    const source=profile.locator('.gsc_a_t > .gs_gray').nth(1);
    const expectRank=async rank=>{
      await source.locator('.va-ccf[data-rank="'+rank+'"]').waitFor({timeout:4000});
      assert.equal(await source.locator('.va-tags').count(),1);
    };
    // Both incremental text edits and replacing a row with identical text are common.
    await source.evaluate((el,value)=>{el.firstChild.data=value},sample);
    await expectRank('A');
    await source.evaluate((el,value)=>{el.textContent=value},sample);
    await expectRank('A');
    await source.evaluate(el=>{
      el.textContent='IEEE/CVF Conference on Computer …';
      el.title='IEEE/CVF Conference on Computer Vision and Pattern Recognition Workshops';
    });
    await source.locator('.va-tags').waitFor({state:'detached',timeout:3000});
    await profile.waitForTimeout(400);
    assert.equal(await source.locator('.va-tags').count(),0);
    await source.evaluate(el=>{el.title=el.title.replace(' Workshops','')});
    await expectRank('A');
    await profile.evaluate((value)=>{
      const row=document.querySelector('tr').cloneNode(true);
      row.querySelectorAll('.gs_gray')[1].textContent=value;
      document.querySelector('tbody').append(row);
    },clipped);
    await profile.waitForSelector('tr:nth-child(2) .va-ccf[data-rank="C"]',{timeout:4000});
    assert.equal(await profile.locator('.va-ccf').count(),2);
    const searchURL='https://scholar.google.com/scholar?q=test';
    await profile.route(searchURL,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:
      ['CVPR - Workshops, 2023 - IEEE','CVPR, 2023 - IEEE','APWeb - WAIM, 2024 - Springer'].map(v=>
        '<div class="gs_r gs_or"><div class="gs_rt">Example paper title</div><div class="gs_a">A Author - '+v+'</div></div>').join('')}));
    await profile.goto(searchURL);
    await profile.waitForSelector('.gs_r:last-child .va-ccf',{timeout:4000});
    assert.deepEqual(await profile.locator('.va-ccf').allTextContents(),['CCF A','CCF C']);
    await profile.locator('.gs_a').nth(1).evaluate(el=>{el.firstChild.data='No publication details'});
    await profile.locator('.gs_a').nth(1).locator('.va-tags').waitFor({state:'detached',timeout:3000});
    const dblpURL='https://dblp.org/pid/test.html';
    await profile.route(dblpURL,r=>r.fulfill({contentType:'text/html',body:'<ul>'+
      ['cvpr/cvprw2025','cvpr/cvpr2025','uss/hotsec2012','gis/gis2020'].map(v=>
        '<li class="entry inproceedings"><cite><span class="title">Test article.</span><a href="/db/conf/'+v+'.html">Volume</a></cite></li>').join('')+'</ul>'}));
    await profile.goto(dblpURL);
    await profile.waitForSelector('li:last-child .va-ccf',{timeout:4000});
    assert.deepEqual(await profile.locator('.va-ccf').allTextContents(),['CCF A','CCF C','CCF C']);
    assert.equal(await profile.locator('li:first-child .va-tags').count(),0);
    await profile.close();
    console.log('APWeb-WAIM clipped profile and negative cases passed offline.');
    const confs=rows.filter(r=>r.ccf && r.conf);
    const full=await match(confs.map(r=>({venue:'Proceedings of the '+r.name+' 40 (28), 23640 …'})));
    assert.deepEqual(full.map(r=>r?.name),confs.map(r=>r.name));
    assert.deepEqual(full.map(r=>r?.ccf),confs.map(r=>r.ccf));
    const workshops=await match(confs.map(r=>({venue:'Proceedings of the '+r.name+' Workshops 40 (28), 23640 …'})));
    assert(!workshops.some(Boolean));
    const examples=[
      [sample,'AAAI'],[name+' 40 (28), 23640 ...','AAAI'],[name+' 40(28), 23640–23648, 2026','AAAI'],
      ['Proceedings of the International AAAI Conference on Web and Social Media 19 (1), 10 …','ICWSM'],
      ['Proceedings of the AAAI Conference on Human Computation and Crowdsourcing','HCOMP'],
      ['Proceedings of the Twenty-Eighth International Joint Conference on Artificial Intelligence','IJCAI'],
      ['Proceedings of the 62nd Annual Meeting of the Association for Computational Linguistics','ACL'],
      ['Advances in Neural Information Processing Systems 36, 54321 …','NeurIPS'],
      ['IEEE Transactions on Pattern Analysis and Machine Intelligence 40 (1), 123 ...','TPAMI'],
      ['Proceedings of the IEEE','Proc. IEEE'],
      ['Proceedings of the Computer Vision and Pattern Recognition Conference, 11-25','CVPR'],
      ['Proceedings of the 31st ACM Joint European Software Engineering Conference and Symposium on the Foundations of Software Engineering','FSE'],
      ['ESEC/FSE 2023','FSE'],['IJCAI-ECAI 2022','IJCAI'],
      ['Machine Learning and Knowledge Discovery in Databases: Research Track','ECML-PKDD'],
      ['23rd USENIX Symposium on Networked Systems Design and Implementation','NSDI'],
      ['Advances in Neural Information Processing Systems 36 (NeurIPS 2023)','NeurIPS'],
      ['IEEE/ACM 45th International Conference on Software Engineering','ICSE'],
      ['NeurIPS 2024 Datasets and Benchmarks Track',undefined],
      ['TCC',undefined],['CSCW',undefined],['ASE',undefined],['Computational Visual Media',undefined],
      ['Proceedings of the AAAI Conference on Artificial …',undefined],['Nature …',undefined],
      ['AAAI Workshops 40 (28), 23640 …',undefined],['FSE',undefined],['Findings of ACL 2026',undefined],
      ['IEEE Transactions on Pattern Analysis and Machine …','TPAMI'],
      ['IEEE Transactions on Information Forensics and …','TIFS'],
      ['IEEE Transactions on Information …',undefined],
      ['Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern …','CVPR'],
      ['Proceedings of the IEEE/CVF International Conference on Computer …','ICCV'],
      ['Proceedings of the 41st International Conference on Machine Learning …',undefined],
      ['Proceedings of the 2024 ACM SIGSAC Conference on Computer and …','CCS'],
      ['ACM Joint European Software Engineering Conference and Symposium on the …','FSE'],
      ['Proceedings of the 2024 Conference on Empirical Methods in Natural …','EMNLP'],
      ['IEEE Transactions on Dependable and Secure …','TDSC'],
      ['AAAI-24','AAAI'],['Advances in Neural Information Processing Systems 36, …','NeurIPS'],
      ['CVPRW',undefined],['ICCVW',undefined],
      ['Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPRW)',undefined],
      ['NeurIPS 2024 Datasets & Benchmarks Track',undefined],['AAAI 2024 (Student Abstracts)',undefined],
      ['A book about CVPR',undefined],['USENIX Workshop on Hot Topics in Security','HotSec'],
      ['Asia‑Pacific Web (APWeb) and Web‑Age Information Management (WAIM) Joint . . .','APWeb-WAIM'],
    ];
    const results=await match(examples.map(([venue])=>({venue})));
    assert.deepEqual(results.map(r=>r?.abbr),examples.map(e=>e[1]));
    await popup.locator('#query').fill(sample);
    await popup.waitForSelector('#results .va-ccf',{timeout:3000});
    assert.match(await popup.locator('#results article').first().innerText(),/AAAI/);
    const p=await ctx.newPage(), url='https://scholar.google.com/citations?user=demo';
    const html='<meta charset="utf-8"><style>body{margin:0;color:#666}table{font:13px Arial;max-width:662px;padding:12px;border-spacing:6px}a{display:block;max-width:565px;color:#1a0dab;font-size:16px;line-height:20px}.gs_gray{line-height:18px}.gs_oph{display:none}</style>'+
      '<table><tr class="gsc_a_tr"><td class="gsc_a_t"><a class="gsc_a_at">'+title+'</a>'+
      '<div class="gs_gray">B Liu, J He, H Shi, E Wang, W Han, J Hao, P Wang, Z Zhang</div>'+
      '<div class="gs_gray">'+sample+'<span class="gs_oph">, 2026</span></div></td></tr></table>';
    await p.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html}));
    await p.goto(url);
    await p.waitForSelector('.gs_gray .va-ccf',{timeout:4000});
    assert.deepEqual(await p.locator('.va-tag').allTextContents(),['CCF A','ICORE A*']);
    assert.equal(await p.locator('.va-lookup').count(),0);
    if(process.env.PREVIEW)await p.locator('table').screenshot({path:process.env.PREVIEW});
    // Reproduce Crossref's serial publication type without transmitting any test data.
    await worker.evaluate(({title,name})=>{
      const original=self.fetch;
      self.fetch=async (url,opts)=>String(url).startsWith('https://api.crossref.org/')?
        Response.json({message:{items:[{type:'journal-article',title:[title],'container-title':[name],
          issued:{'date-parts':[[2026,3,14]]},ISSN:['2374-3468','2159-5399']}]}}):original(url,opts);
    },{title,name});
    await popup.evaluate(()=>chrome.storage.local.set({crossref:true}));
    const side=await popup.evaluate(title=>chrome.runtime.sendMessage({op:'resolve',
      ref:{title,venue:'AAAI Workshops …'}}),title);
    assert(!side?.r);
    await p.locator('.gsc_a_t > .gs_gray').nth(1).evaluate(el=>{el.textContent='Proceedings of the AAAI Conference on Artificial …';});
    await p.waitForSelector('.va-note',{timeout:4000});
    assert.deepEqual(await p.locator('.va-tag').allTextContents(),['CCF A','ICORE A*']);
    await worker.evaluate(()=>{
      self.testRequests=0;
      const original=self.fetch;
      self.fetch=async (url,opts)=>{
        if(!String(url).startsWith('https://api.crossref.org/'))return original(url,opts);
        self.testRequests++;
        if(String(url).includes('offline'))throw Error('Offline');
        if(String(url).includes('chapter'))return Response.json({message:{items:[{
          type:'book-chapter',title:['Sample book chapter lookup'],'container-title':['Web and Big Data']
        }]}});
        return Response.json({message:{items:[]}});
      };
    });
    await p.evaluate(()=>{
      for(const sample of ['missing','offline']){
        const row=document.querySelector('.gsc_a_tr').cloneNode(true);
        row.classList.add('negative');
        row.querySelector('.gsc_a_at').textContent=sample+' publication without source';
        row.querySelectorAll('.gs_gray')[1].textContent='Unknown Conference …';
        document.querySelector('tbody').append(row);
      }
    });
    for(let i=0;i<50 && await worker.evaluate(()=>self.testRequests)<2;i++)await p.waitForTimeout(100);
    assert.equal(await worker.evaluate(()=>self.testRequests),2);
    await p.waitForTimeout(300);
    assert.equal(await p.locator('.negative .va-tags,.negative .va-lookup,.negative .va-note').count(),0);
    const arxiv='https://arxiv.org/abs/1234.00000';
    await p.route(arxiv,r=>r.fulfill({contentType:'text/html',body:'<div id="abs"><h1 class="title">Unpublished paper without a known venue</h1></div>'}));
    await p.goto(arxiv);
    await p.locator('.va-lookup').click({timeout:4000});
    const chapter=await popup.evaluate(()=>chrome.runtime.sendMessage({op:'resolve',ref:{title:'Sample book chapter lookup'}}));
    assert.equal(chapter.r?.ccf,'C');
    assert.equal(chapter.r?.core,'C');
    assert.equal(await worker.evaluate(()=>self.testRequests),4);
    assert.equal(await p.locator('.va-tags').count(),0);
    console.log('APWeb-WAIM, book chapter, empty response, manual and offline fallback passed.');
    console.log('Passed:',confs.length,'CCF conference names and workshop exclusions,',examples.length,'variants, profile, popup and Crossref fallback.');
  }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
