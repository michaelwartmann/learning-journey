// Slide viewer: scroll mode with notes, plus a full-screen present mode.
// A personal page sets window.PAGE='code' and window.OWN=['02','08']: those slides come from p-code-NN
const PAGE = (window.PAGE || '').toLowerCase().replace(/[^a-z0-9]/g,'');
const OWN = PAGE ? (window.OWN || ['08']) : [];
// Another page (the appendix) can set window.SLIDES_LIST, window.EN_ONLY and window.NO_AUDIO first
// The roadmap page sets window.ROUTE: route slides (English only, no audio) shown after the main ones
const ROUTE = PAGE ? [] : (window.ROUTE || []);
const MAIN = (window.SLIDES_LIST || ['01-cover','02-ladder','03-anki','04-problem','05-speed','06-people','07-trip','08-thanks'])
  .map(id=>OWN.includes(id.slice(0,2)) ? `p-${PAGE}-${id.slice(0,2)}` : id);
const SLIDES = MAIN.concat(ROUTE);
const deck = document.getElementById('deck');
let lang = window.LJ_LANG || ((window.EN_ONLY || location.hash === '#en') ? 'en' : 'zh');
if(window.EN_ONLY && lang==='zh') lang='en';
const T3=(en,de,zh)=>lang==='de'?de:lang==='zh'?zh:en;
let cache = {};          // lang -> [{html, notes}]
let audioOk = {};        // "lang/NN" -> bool
const player = new Audio();
let queue = [], playingBtn = null;

function esc(s){return s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}

async function loadEn(id){
  const t = await (await fetch(`slides/en/${id}.html`,{cache:'no-cache'})).text();
  const sec = new DOMParser().parseFromString(t,'text/html').querySelector('section');
  const aside = sec.querySelector('aside'); const notes = aside ? aside.textContent.trim() : '';
  if(aside) aside.remove();
  return {html: sec.outerHTML, notes};
}
async function load(l){
  if(cache[l]) return cache[l];
  if(l==='zh'){
    const d = await (await fetch('slides/zh.json',{cache:'no-cache'})).json();
    for(const id of SLIDES.filter(x=>x.startsWith('p-'))){ try{ d.push(await (await fetch(`slides/zh-${id}.json`,{cache:'no-cache'})).json()); }catch(e){} }
    const byId = Object.fromEntries(d.map(s=>[s.id,s]));
    const route = await Promise.all(ROUTE.map(id=>byId[id]?Promise.resolve({html:byId[id].html,notes:byId[id].notes,bullets:byId[id].bullets}):loadEn(id)));
    return cache[l] = MAIN.map((id,i)=>byId[id]||d[i]).map(s=>({html:s.html, notes:s.notes, bullets:s.bullets})).concat(route);
  }
  const out = await Promise.all(SLIDES.map(async id=>{
    const t = await (await fetch(`slides/${l}/${id}.html`,{cache:'no-cache'})).text();
    const doc = new DOMParser().parseFromString(t,'text/html');
    const sec = doc.querySelector('section');
    const aside = sec.querySelector('aside'); const notes = aside ? aside.textContent.trim() : '';
    if(aside) aside.remove();
    return {html: sec.outerHTML, notes};
  }));
  return cache[l] = out;
}

function notesHTML(l, notes, bullets){
  if(l==='zh' && bullets && bullets.length) return '<p class="cue">我想说的（关键词）</p><ul class="bullets">'+bullets.map(b=>`<li>${b}</li>`).join('')+'</ul>';
  if(l!=='zh' || typeof notes==='string') return notes.split(/\n\s*\n/).map(p=>`<p class="para"><span class="en" style="color:#222">${esc(p.trim())}</span></p>`).join('');
  return notes.map(p=>`<p class="para"><span class="hz">${p.hz}</span><span class="py">${esc(p.py)}</span><span class="en">${esc(p.en)}</span></p>`).join('');
}

// Stroke-order animations: <div class="hw" data-char="学">
function initWriters(root){
  if(!window.HanziWriter) return;
  root.querySelectorAll('.hw:not([data-done])').forEach(el=>{
    el.dataset.done='1';
    const size=parseInt(el.style.width)||180;
    try{ HanziWriter.create(el, el.dataset.char, {width:size,height:size,padding:6,charDataLoader:(c,ok,fail)=>fetch('vendor/hanzi-writer-data/'+encodeURIComponent(c)+'.json').then(r=>r.json()).then(ok,fail),strokeColor:'#1A1D2B',radicalColor:'#B8322A',showOutline:true,strokeAnimationSpeed:1,delayBetweenStrokes:250}).loopCharacterAnimation(); }catch(e){}
  });
}
window.initWritersAll=()=>{ initWriters(deck); initWriters(show); };
function fit(wrap){
  const st = wrap.querySelector('.stage'); const w = wrap.clientWidth, h = wrap.clientHeight;
  const s = Math.min(w/1920, h/1080);
  st.style.transform = `scale(${s})`;
  st.style.left = ((w-1920*s)/2)+'px'; st.style.top = ((h-1080*s)/2)+'px';
}
function fitAll(){ document.querySelectorAll('.stagewrap').forEach(fit); if(!show.hidden) fit(document.querySelector('.showstage')); }

async function checkAudio(l,i){
  const k = `${l}/${String(i+1).padStart(2,'0')}`;
  if(window.NO_AUDIO) return false;
  if(i>=MAIN.length || String(SLIDES[i]).startsWith('p-')){ audioOk[k]=false; return false; }  // route slides and personal slides have no talk audio
  if(k in audioOk) return audioOk[k];
  try{ const r = await fetch(`audio/${k}.mp3`,{method:'HEAD'}); audioOk[k] = r.ok; }catch(e){ audioOk[k]=false; }
  return audioOk[k];
}
function src(l,i){ return `audio/${l}/${String(i+1).padStart(2,'0')}.mp3`; }
function setBtn(b,on){ if(b) b.textContent = on ? '❚❚ Pause' : '🔊 Listen'; }
function playSlide(i, btn){
  if(playingBtn===btn && !player.paused){ player.pause(); setBtn(btn,false); queue=[]; return; }
  setBtn(playingBtn,false);
  player.src = src(lang,i); playingBtn = btn;
  player.play().then(()=>setBtn(btn,true)).catch(()=>setBtn(btn,false));
}
player.addEventListener('ended',()=>{
  setBtn(playingBtn,false); playingBtn=null;
  const n = queue.shift(); if(n!=null){ const el=document.getElementById('s'+n); el.scrollIntoView({behavior:'smooth'}); playSlide(n, el.querySelector('.listen')); }
});

async function render(){
  document.body.classList.toggle('lang-en', lang!=='zh');
  document.documentElement.lang = lang==='zh' ? 'zh-Hans' : lang;
  document.querySelectorAll('[data-lang]').forEach(b=>b.classList.toggle('on', b.dataset.lang===lang));
  const data = await load(lang);
  deck.innerHTML = '';
  data.forEach((s,i)=>{
    const row = document.createElement('article'); row.className='slide'; row.id='s'+i;
    const r = i - MAIN.length;   // >= 0: a route slide
    if(r===0){ const h=document.createElement('section'); h.className='intro routehead'; h.id='route';
      h.innerHTML = T3('<h2>The route: train nights, bathhouse days <span class="zh">澡堂地图</span></h2><p>A rough loop, and it keeps changing: Shanghai and Hangzhou, Spring Festival in Fujian with the village god processions, a ferry hop to Kinmen (Taiwan) to restart the visa-free days, Shenzhen and the south, west to Chongqing and Chengdu, north via Xi\'an to Beijing and the coast at Qingdao, back to Shanghai. Sleep on night trains; between trains, a day in a 24-hour bathhouse.</p>',
        '<h2>Die Route: Nächte im Zug, Tage im Badehaus <span class="zh">澡堂地图</span></h2><p>Eine grobe Runde, und sie ändert sich ständig: Shanghai und Hangzhou, Frühlingsfest in Fujian mit den Götterprozessionen in den Dörfern, mit der Fähre kurz nach Kinmen (Taiwan), damit die visafreien Tage neu beginnen, Shenzhen und der Süden, nach Westen nach Chongqing und Chengdu, über Xi\'an nach Norden bis Peking und an die Küste nach Qingdao, zurück nach Shanghai. Geschlafen wird im Nachtzug; zwischen zwei Zügen ein Tag im 24-Stunden-Badehaus.</p>',
        '<h2>路线：晚上坐火车，白天去澡堂 <span class="zh">澡堂地图</span></h2><p>一个大概的路线，而且一直在变：上海和杭州，在福建过春节、看村子里的游神，坐船去金门（台湾）让免签重新开始，深圳和南方，往西到重庆和成都，经过西安往北到北京，再到海边的青岛，最后回上海。晚上在火车上睡觉；两趟火车之间，在24小时的澡堂过一天。</p>');
      deck.appendChild(h); }
    const num = r>=0 ? T3(`Route ${r+1} of ${ROUTE.length}`,`Route ${r+1} von ${ROUTE.length}`,`路线 ${r+1} / ${ROUTE.length}`)
                     : T3(`Slide ${i+1} of ${MAIN.length}`,`Folie ${i+1} von ${MAIN.length}`,`第 ${i+1} 张 / ${MAIN.length}`);
    row.innerHTML = `<div class="stagewrap"><div class="stage">${s.html}</div></div>
      <div class="notes"><div class="num">${num}</div>
      <div class="bar"></div>${notesHTML(lang,s.notes,s.bullets)}</div>`;
    deck.appendChild(row);
    checkAudio(lang,i).then(ok=>{ if(!ok) return; const b=document.createElement('button'); b.className='btn small listen'; b.textContent=T3('🔊 Listen','🔊 Anhören','🔊 听'); b.onclick=()=>{queue=[];playSlide(i,b);}; row.querySelector('.bar').appendChild(b); updatePlayAll(); });
  });
  requestAnimationFrame(()=>{ fitAll(); if(location.hash==='#route' && !render.jumped){ render.jumped=true; const t=document.getElementById('route'); if(t) t.scrollIntoView(); } });
  initWriters(deck);
  updatePlayAll();
}
function updatePlayAll(){
  const any = SLIDES.some((_,i)=>audioOk[`${lang}/${String(i+1).padStart(2,'0')}`]);
  document.getElementById('playall').hidden = !any;
}
document.getElementById('playall').onclick=()=>{
  const idx = SLIDES.map((_,i)=>i).filter(i=>audioOk[`${lang}/${String(i+1).padStart(2,'0')}`]);
  if(!idx.length) return; queue = idx.slice(1);
  const el=document.getElementById('s'+idx[0]); el.scrollIntoView({behavior:'smooth'}); playSlide(idx[0], el.querySelector('.listen'));
};

document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{ lang=b.dataset.lang; history.replaceState(null,'',lang==='en'?'#en':'#zh'); player.pause(); render(); });
window.addEventListener('langchange',e=>{ lang=e.detail; if(window.EN_ONLY&&lang==='zh') lang='en'; player.pause(); render(); });
document.querySelectorAll('[data-layer]').forEach(b=>{ document.body.classList.toggle('hide-'+b.dataset.layer, !b.classList.contains('on')); b.onclick=()=>{ b.classList.toggle('on'); document.body.classList.toggle('hide-'+b.dataset.layer, !b.classList.contains('on')); }; });
// Tap a character on touch screens to show its pinyin
document.addEventListener('click',e=>{ const h=e.target.closest('.h'); document.querySelectorAll('.h.tap').forEach(x=>{ if(x!==h) x.classList.remove('tap'); }); if(h) h.classList.toggle('tap'); });

// Present mode
const show = document.getElementById('show'); let cur = 0;
function showSlide(i){
  cur = Math.max(0, Math.min(SLIDES.length-1, i));
  const st = show.querySelector('.stage'); st.innerHTML = cache[lang][cur].html;
  document.getElementById('count').textContent = `${cur+1} / ${SLIDES.length}`;
  const a = document.getElementById('showaudio'); a.hidden = !audioOk[`${lang}/${String(cur+1).padStart(2,'0')}`];
  fit(document.querySelector('.showstage'));
  initWriters(show);
}
document.getElementById('present').onclick=()=>{ show.hidden=false; const v=[...document.querySelectorAll('.slide')].findIndex(s=>s.getBoundingClientRect().bottom>80); showSlide(v<0?0:v); if(show.requestFullscreen) show.requestFullscreen().catch(()=>{}); };
document.getElementById('close').onclick=()=>{ show.hidden=true; player.pause(); if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); };
document.getElementById('prev').onclick=()=>showSlide(cur-1);
document.getElementById('next').onclick=()=>showSlide(cur+1);
document.getElementById('showaudio').onclick=()=>{ player.src=src(lang,cur); player.play().catch(()=>{}); };
document.addEventListener('keydown',e=>{ if(show.hidden) return; if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();showSlide(cur+1);} if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();showSlide(cur-1);} if(e.key==='Escape') document.getElementById('close').click(); });
let tx=null; show.addEventListener('touchstart',e=>tx=e.touches[0].clientX); show.addEventListener('touchend',e=>{ if(tx==null) return; const dx=e.changedTouches[0].clientX-tx; if(Math.abs(dx)>40) showSlide(cur+(dx<0?1:-1)); tx=null; });
document.addEventListener('fullscreenchange',()=>setTimeout(fitAll,50));
window.addEventListener('resize',fitAll);
render();
