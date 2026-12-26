/* Bridge context engine (Claude). Topic context that builds itself from the lesson and fades.
   Forgetting factor: every new line multiplies all topic weights by LAMBDA (half-life HALF lines).
   Topic shift: two content-rich lines in a row with no overlap with the current topic -> old topic
   drops to SHIFT_KEEP of its weight. Nothing is typed in by the learner.
   Public: window.BRIDGE.CTX = {topic, keywords[], recent[] (last 3 non-learner lines), shiftAt, shifts, lines}
   Reads the page's globals LOG and SESS; touches no UI. */
(function(){
const HALF=6,LAMBDA=Math.pow(.5,1/HALF),SHIFT_KEEP=.25,MIN_W=.35,WAIT_GLOSS=6000;
const STOP=new Set('我们 你们 他们 她们 咱们 什么 怎么 怎么样 为什么 这个 那个 一个 一下 一些 一点 有点 可以 还是 但是 因为 所以 已经 现在 时候 知道 觉得 就是 没有 不是 这样 那样 那么 然后 如果 非常 这些 那些 哪里 哪儿 这里 那里 老师 对不对 是不是 好的 是的 对的 谢谢 不好意思 没关系 应该 可能 比较 真的 其实 还有 或者 而且 自己 大家 别人 东西 事情 意思 问题 今天 刚才 一样 怎样 多少 时间 喜欢 我的 你的 他的 她的 这么 那儿 这儿 嗯嗯 哈哈 哪个 哪些 几个 吃过 去过 看过'.split(' '));
const ZH=/[\u3400-\u9fff]/;
const CTX={topic:'',keywords:[],recent:[],shiftAt:0,shifts:0,lines:0};
(window.BRIDGE||(window.BRIDGE={})).CTX=CTX;
let W=new Map(),seen=new Map(),sess=null,miss=0;
function reset(s){sess=s;W=new Map();seen=new Map();miss=0;Object.assign(CTX,{topic:'',keywords:[],recent:[],shiftAt:0,shifts:0,lines:0})}
function words(r){
 let ws;
 if(Array.isArray(r.w)&&r.w.length)ws=r.w.map(x=>String(x[0]||''));
 else{const z=String(r.text||'').replace(/[^\u3400-\u9fff]/g,'');ws=[];for(let i=0;i+1<z.length;i+=2)ws.push(z.slice(i,i+2))}
 return [...new Set(ws.filter(w=>ZH.test(w)&&w.length>=2&&!STOP.has(w)&&!/^[的了吗呢吧啊嗯哦呀啦]/.test(w)))]
}
function log0(){try{return LOG}catch(e){return []}}
function top(n){return [...W].filter(([,v])=>v>=MIN_W).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k])=>k)}
function take(r,done){
 const ws=words(r).filter(w=>!done.has(w)),cur=new Set(top(8));ws.forEach(w=>done.add(w));
 const overlap=ws.filter(w=>cur.has(w)).length;
 if(cur.size>=3&&ws.length>=2&&!overlap)miss++;else if(overlap)miss=0;
 const upd=!!r.recentSkip,step=ws.length>=2||!upd; // each new sentence of a long turn also counts as a step
 if(step&&miss>=2){for(const [k,v] of W)W.set(k,v*SHIFT_KEEP);miss=0;CTX.shiftAt=Date.now();CTX.shifts++}
 if(step)for(const [k,v] of W){const n=v*LAMBDA;n<.05?W.delete(k):W.set(k,n)}
 const g=r.spk==='M'?.7:1;
 for(const w of ws)W.set(w,(W.get(w)||0)+g);
 if(!r.recentSkip)CTX.lines++;
 if(upd){const full=log0().find(x=>x.id===r.id&&x.relayId===r.relayId);if(r.spk!=='M'&&CTX.recent.length&&full)CTX.recent[CTX.recent.length-1]=String(full.text).slice(0,200)}
 else if(r.spk!=='M'){CTX.recent.push(String(r.text).slice(0,200));if(CTX.recent.length>3)CTX.recent.shift()}
 CTX.keywords=top(10);CTX.topic=CTX.keywords.slice(0,3).join(' · ')
}
const zhOnly=t=>String(t||'').replace(/[^\u3400-\u9fff]/g,'');
let pend=new Map();
function tick(){
 let log,s;try{log=LOG;s=SESS}catch(e){return}
 if(s!==sess){reset(s);pend=new Map()}
 const now=Date.now();
 for(const r of log){
  if(r.sess!==s||!r.text||!ZH.test(r.text))continue;
  if(r.spk==='?'&&window.BRIDGE.relay?.status==='paired')continue; // laptop lines are cleaner; avoid counting twice
  const key=r.id+'@'+(r.relayId||''),prev=seen.get(key);
  const wOk=Array.isArray(r.w)&&r.w.length>0&&zhOnly(r.w.map(x=>x[0]).join(''))===zhOnly(r.text);
  const sig=r.text+'|'+(wOk?1:0);
  if(prev&&prev.sig===sig)continue;
  let p=pend.get(key);if(!p||p.text!==r.text){p={text:r.text,at:now};pend.set(key,p)}
  if(!wOk&&now-p.at<WAIT_GLOSS)continue; // wait for the word split, else fall back to character pairs
  const done=prev?prev.done:new Set();
  seen.set(key,{sig,done});
  take({...r,w:wOk?r.w:null,recentSkip:!!prev},done)
 }
}
setInterval(tick,700);
window.BRIDGE.ctxTest={take,reset,words,W:()=>W};
})();
