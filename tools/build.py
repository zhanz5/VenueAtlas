"""Run from VenueAtlas after placing the CCF and ICORE source files in sources/."""
import csv
import json
import re
import unicodedata
from pathlib import Path
from collections import defaultdict


def key(text):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', text.lower().replace('&','and')))

def clean(s):
    return re.sub(r'\s+', ' ', (s or '').strip().replace('- ', '-'))

def save(filename, records):
    Path('extension/data',filename+'.json').write_text(json.dumps(records,ensure_ascii=False,separators=(',',':')),encoding='utf8')

def conferences():
    indexed=defaultdict(list)
    for row in ic:
        indexed[key(row[2])].append(row)
    used=set()
    renames={'S&P':'SP','SIGKDD':'KDD','WiSec':'ACM_WiSec','IEEE BigData':'BigData','IEEE CLOUD':'CLOUD',
             'IEEE CEC':'CEC','ACM SIGOPS ATC':'USENIX'}
    extra={
        'CVPR':['IEEE/CVF Conference on Computer Vision and Pattern Recognition','Conference on Computer Vision and Pattern Recognition'],
        'ICCV':['IEEE/CVF International Conference on Computer Vision'],
        'NeurIPS':['NIPS','Advances in Neural Information Processing Systems','Neural Information Processing Systems'],
        'SIGKDD':['ACM SIGKDD International Conference on Knowledge Discovery and Data Mining'],
        'USENIX Security':['USENIX Security Symposium','USENIX Security','USENIX Security Symposium (USENIX Security)'],
        'S&P':['IEEE S&P','IEEE SP','IEEE Symposium on Security and Privacy (SP)'],
        'ACM MM':['ACM Multimedia','ACM International Conference on Multimedia'],
        'WWW':['International World Wide Web Conference','ACM Web Conference','The Web Conference'],
        'CCS':['ACM SIGSAC Conference on Computer and Communications Security'],
        'ACL':['Meeting of the Association for Computational Linguistics'],
        'EMNLP':['Conference on Empirical Methods in Natural Language Processing'],
        'SIGMOD':['ACM SIGMOD International Conference on Management of Data'],
        'AAAI':['Proceedings of the AAAI Conference on Artificial Intelligence'],
        'IJCAI':['International Joint Conference on Artificial Intelligence'],
        'NDSS':['Network and Distributed System Security Symposium'],
        'ACM SIGOPS ATC':['USENIX ATC','USENIX Annual Technical Conference'],
        'ICML':['International Conference on Machine Learning'],
        'ECCV':['Computer Vision ECCV'],
        'VLDB':['International Conference on Very Large Data Bases'],
    }
    for item in ccf:
        if not item['conf']:continue
        a=item['abbr']
        opts=indexed[key(renames.get(a,a))]
        if len(opts)>1:
            opts=[r for r in opts if key(item['name']) in key(r[1])]
        if len(opts)==1:
            r=opts[0]
            assert r[0] not in used, r
            used.add(r[0])
            item['core']=r[4]
            item['aliases']+=[clean(r[1]),clean(r[2])]
        item['aliases']+=extra.get(a,[])
        yield item
    for ident,n,a,_,grade,*rest in ic:
        if ident not in used:
            yield dict(name=clean(n),abbr=clean(a),core=grade,conf=True,aliases=[])

raw=json.loads(Path('sources/catalog.json').read_text(encoding='utf8'))['entries']
ccf=[]
for r in raw:
    a,*old=clean(r['abbreviation']).split('（原')
    a=a.strip().replace('JCOMPLEXI TY','JCOMPLEXITY').replace('CODES+ ISSS','CODES+ISSS')
    slug=re.search(r'/db/((?:journals|conf)/[^/]+)',r['url'])
    ccf.append(dict(name=clean(r['name']),abbr=a,ccf=r['rank'],conf=r['kind']=='conference',
                    area=r['domain'],dblp=slug[1] if slug else '',aliases=[v.strip(' ）') for v in old]))
with open('sources/icore.csv',encoding='utf8',newline='') as f:
    ic=[r for r in csv.reader(f) if r[4] in ('A*','A','B','C','Australasian B','Australasian C')]
assert len(ccf)==681 and len(ic)==825
confs=list(conferences())

journals=[x for x in ccf if not x['conf']]

alias={
 'TPAMI':['IEEE Trans Pattern Anal Mach Intell','IEEE Trans. Pattern Anal. Mach. Intell.','PAMI'],
 'TIFS':['IEEE Trans Inf Forensics Secur','IEEE Trans. Inf. Forensics Secur.'],
 'TDSC':['IEEE Trans Dependable Secure Comput','IEEE Trans. Dependable Secur. Comput.'],
 'TKDE':['IEEE Trans Knowl Data Eng'],
 'TMM':['IEEE Trans Multimedia'],'TIP':['IEEE Trans Image Process'],
 'TNNLS':['IEEE Trans Neural Netw Learn Syst'],'IJCV':['Int J Comput Vis'],
 'JMLR':['J Mach Learn Res'],'TSE':['IEEE Trans Softw Eng'],
 'TOG':['ACM Trans Graph'],'PR':['Pattern Recognit']
}

byname={}
for x in journals:
    n,*former=x['name'].split('（原')
    x['name']=n.strip()
    x['aliases'] += [a.strip(' ）') for a in former]+alias.get(x['abbr'],[])
    k=key(x['name'])
    if k in byname:
        prior=byname[k]
        assert prior['ccf']==x['ccf']
        prior['area']+='、'+x['area']
    else:
        byname[k]=x
records=confs+list(byname.values())
for x in records:
    if x.get('conf') and '（原' in x['name']:
        current,previous=x['name'].split('（原')
        x['name']=current.strip()
        x['aliases'].append(previous.strip(' ）'))
    if x.get('abbr')=='PR':x['dblp']='journals/pr'
    if x['name'].startswith('ACM Asia Conference on Computer'):x['dblp']='conf/asiaccs'
    x['aliases']=list(dict.fromkeys(a for a in x['aliases'] if a and a not in [x['name'],x.get('abbr')]))
    for k in list(x):
        if not x[k]:del x[k]
save('venues',records)
print('CCF',len(ccf),'ICORE',len(ic),'Combined',len(records))
