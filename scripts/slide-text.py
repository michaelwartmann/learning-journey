# Lists / replaces the text nodes of English slides (outside the notes), for translation.
import sys,re,json,glob,os
def parts(html):
    i=html.find('<aside>'); j=html.find('</aside>')
    body,aside=(html[:i]+html[j+8:],html[i+7:j]) if i>=0 else (html,'')
    return body,aside
if sys.argv[1]=='list':
    out={}
    for f in sorted(glob.glob('slides/en/*.html')):
        h=open(f,encoding='utf8').read(); body,aside=parts(h)
        texts=[t.strip() for t in re.findall(r'>([^<>]+)<',body) if re.search(r'[A-Za-z]{2}',t)]
        out[os.path.basename(f)]={'texts':texts,'notes':aside.strip()}
    json.dump(out,open('/home/claude/slides-en.json','w'),ensure_ascii=False,indent=1)
