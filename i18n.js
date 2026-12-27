// Site language: English (in the HTML), German and Chinese (from i18n/<page>.json).
// Blocks are matched by their English text, so a page keeps working (in English) where a text has changed.
(function(){
  const LANGS=['en','de','zh'];
  const LABEL={en:'EN',de:'DE',zh:'中文'};
  const q=new URLSearchParams(location.search).get('lang');
  let lang=LANGS.includes(q)?q:null;
  if(!lang&&location.hash==='#zh') lang='zh';
  if(!lang&&location.hash==='#en') lang='en';
  try{ if(!lang) lang=localStorage.getItem('lj-lang'); }catch(e){}
  if(!LANGS.includes(lang)){ const n=(navigator.language||'en').toLowerCase(); lang=n.startsWith('de')?'de':n.startsWith('zh')?'zh':'en'; }
  window.LJ_LANG=lang;

  const NAV={
    'index.html':{de:'Die Roadmap',zh:'路线图'},
    'journey.html':{de:'Der Weg',zh:'学习之路'},
    'resources.html':{de:'Material',zh:'学习资源'},
    'song.html':{de:'Das Lied',zh:'歌'},
    'contact.html':{de:'Kontakt',zh:'联系我'},
    'keledi.html':{de:'柯乐笛',zh:'柯乐笛'},
    '../hotpot/':{de:'Yin-Yang-Hotpot',zh:'阴阳火锅'}
  };
  const SEL='h1,h2,h3,h4,p,li,td,th,figcaption,dt,dd,summary,label,button,blockquote,caption,legend,option';
  const norm=t=>t.replace(/\s+/g,' ').trim();
  const page=(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'')||'index';
  const orig=new Map();  // element -> English innerHTML
  let dict=null, origTitle=document.title, origDesc=null;

  if(lang!=='en'){ document.documentElement.style.visibility='hidden'; setTimeout(()=>document.documentElement.style.visibility='',1500); }

  const SKIP='#deck,#show,header.top,[data-no-i18n],svg,.langs';
  function blocks(root){
    const a=[...root.querySelectorAll(SEL)].filter(el=>!el.querySelector(SEL) && !el.closest(SKIP));
    // short labels outside those blocks: buttons as links, tags, small headings
    const b=[...root.querySelectorAll('a,b,span,div,small,strong,em')].filter(el=>el.children.length===0
      && !el.closest(SEL) && !el.closest(SKIP) && /[A-Za-z]{2}/.test(el.textContent));
    return a.concat(b);
  }
  function apply(root){
    root=root||document.body;
    document.documentElement.lang = lang==='zh'?'zh-Hans':lang;
    const d=(dict&&dict[lang])||{};
    for(const el of blocks(root)){
      if(!orig.has(el)) orig.set(el,{html:el.innerHTML,key:norm(el.textContent)});
      const o=orig.get(el);
      const t=lang==='en'?null:d[o.key];
      const want=t!=null?t:o.html;
      if(el.innerHTML!==want) el.innerHTML=want;
    }
    document.title = (lang!=='en'&&d.__title)||origTitle;
    const m=document.querySelector('meta[name=description]');
    if(m){ if(origDesc==null) origDesc=m.content; m.content=(lang!=='en'&&d.__desc)||origDesc; }
    document.querySelectorAll('header.top nav a').forEach(a=>{
      if(!a.dataset.en) a.dataset.en=a.textContent;
      const k=(a.getAttribute('href')||'').split('#')[0];
      a.textContent=(lang!=='en'&&NAV[k]&&NAV[k][lang])||a.dataset.en;
    });
    document.querySelectorAll('.langs button').forEach(b=>b.classList.toggle('on',b.dataset.l===lang));
    const on=document.querySelector('header.top nav a.on'); if(on&&on.parentNode.scrollWidth>on.parentNode.clientWidth) on.parentNode.scrollLeft=on.offsetLeft-16;
  }
  function addHotpot(){
    // the yin-yang hotpot recipe lives on the main Sunflower World site; its menu point is on every page here
    const nav=document.querySelector('header.top nav');
    if(nav && !nav.querySelector('a[href="../hotpot/"]')){
      const a=document.createElement('a'); a.href='../hotpot/'; a.textContent='Yin-yang hotpot';
      nav.appendChild(a);
    }
  }
  function addContact(){
    // a way to write to Michael from every page: in the menu and at the bottom
    const nav=document.querySelector('header.top nav');
    if(nav && !nav.querySelector('a[href="contact.html"]')){
      const a=document.createElement('a'); a.href='contact.html'; a.textContent='Contact';
      if(page==='contact') a.className='on';
      nav.appendChild(a);
    }
    if(!document.querySelector('footer a[href="contact.html"]')){
      const f=document.querySelector('footer'); const p=document.createElement('p'); p.innerHTML='<a href="contact.html">✉ Contact</a>';
      if(f) f.appendChild(p);
    }
  }
  function addSwitch(){
    const host=document.querySelector('header.top')||document.querySelector('header');
    const box=document.createElement('div'); box.className='langs'; box.setAttribute('role','group'); box.setAttribute('aria-label','Language');
    box.innerHTML=LANGS.map(l=>`<button type="button" data-l="${l}">${LABEL[l]}</button>`).join('');
    box.style.cssText='display:inline-flex;gap:2px;margin-left:12px;border:1.5px solid currentColor;border-radius:999px;padding:2px;vertical-align:middle;font-size:13px';
    if(host) host.appendChild(box); else { box.style.cssText+=';position:fixed;top:8px;right:8px;z-index:50;background:#fff;color:#1a1d2b'; document.body.appendChild(box); }
    const st=document.createElement('style');
    st.textContent='.langs button{border:0;background:none;color:inherit;font:inherit;padding:3px 9px;border-radius:999px;cursor:pointer}.langs button.on{background:#1a1d2b;color:#fff}';
    document.head.appendChild(st);
    box.onclick=e=>{ const b=e.target.closest('button'); if(b) setLang(b.dataset.l); };
  }
  async function loadDict(){
    if(dict) return dict;
    const get=async u=>{ try{ return await (await fetch(u,{cache:'no-cache'})).json(); }catch(e){ return {}; } };
    const [c,p]=await Promise.all([get('i18n/_common.json'),get('i18n/'+page+'.json')]);
    dict={de:Object.assign({},c.de,p.de),zh:Object.assign({},c.zh,p.zh)};
    return dict;
  }
  async function setLang(l){
    lang=l; window.LJ_LANG=l;
    try{ localStorage.setItem('lj-lang',l); }catch(e){}
    if(l!=='en') await loadDict();
    apply();
    window.dispatchEvent(new CustomEvent('langchange',{detail:l}));
  }
  window.LJ_I18N={apply,setLang,get lang(){return lang}};
  async function start(){
    addHotpot();
    addContact();
    addSwitch();
    if(lang!=='en') await loadDict();
    apply();
    document.documentElement.style.visibility='';
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
