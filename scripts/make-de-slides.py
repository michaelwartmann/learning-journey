import sys,re,glob,os
sys.path.insert(0,'/home/claude/tr')
from de_slides import DE
from de_notes import NOTES_DE
os.makedirs('slides/de',exist_ok=True)
missing=set()
for f in sorted(glob.glob('slides/en/*.html')):
    k=os.path.basename(f)[:-5]
    if k.startswith('p-'): continue
    h=open(f,encoding='utf8').read()
    i=h.find('<aside>'); j=h.find('</aside>')
    body=h[:i]; tail=h[j+8:]
    def sub(m):
        t=m.group(2); s=t.strip()
        if not re.search(r'[A-Za-z]{2}',s): return m.group(0)
        if s in DE: return m.group(1)+t.replace(s,DE[s])+'<'
        missing.add(s); return m.group(0)
    body=re.sub(r'(>)([^<>]+)<',sub,body); tail=re.sub(r'(>)([^<>]+)<',sub,tail)
    body=re.sub(r'alt="[^"]*"',lambda m:m.group(0),body)
    h2=body+'<aside>'+NOTES_DE[k]+'</aside>'+tail
    open('slides/de/'+k+'.html','w',encoding='utf8').write(h2)
print('untranslated:',sorted(missing))
