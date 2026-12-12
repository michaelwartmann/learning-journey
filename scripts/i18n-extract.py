# Lists the translatable text blocks of a page: key = normalised text, value = inner HTML (English).
import sys,json,re
from bs4 import BeautifulSoup
SEL=['h1','h2','h3','h4','p','li','td','th','figcaption','dt','dd','summary','label','button','blockquote','caption','legend','option']
def norm(t): return re.sub(r'\s+',' ',t).strip()
def blocks(path):
    soup=BeautifulSoup(open(path,encoding='utf8').read(),'html.parser')
    for t in soup(['script','style','svg','template','noscript']): t.decompose()
    out={}
    for el in soup.find_all(SEL):
        if el.find(SEL): continue
        if el.find_parent(attrs={'data-no-i18n':True}) or el.has_attr('data-no-i18n'): continue
        if el.find_parent(id='deck') or el.find_parent('header',class_='top'): continue
        txt=norm(el.get_text())
        if not re.search(r'[A-Za-z]{2}',txt): continue
        out[txt]=norm(el.decode_contents())
    t=soup.title.get_text() if soup.title else ''
    m=soup.find('meta',attrs={'name':'description'})
    if t: out['__title']=norm(t)
    if m: out['__desc']=norm(m.get('content',''))
    return out
if __name__=='__main__':
    for p in sys.argv[1:]:
        b=blocks(p); json.dump(b,open('/home/claude/i18n-src/'+p.replace('/','_')+'.json','w'),ensure_ascii=False,indent=0)
        print(p,len(b),sum(len(v.split()) for v in b.values()))
