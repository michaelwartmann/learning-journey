/* Bridge laptop -> phone relay (Claude).
   Laptop (call tab + my mic): "📱 Phone" sends every teacher line (spk T) and a heartbeat every 3 s.
   Phone: with the laptop code saved, it pulls those lines (~0.7 s) and marks them relayId = laptop session.
   window.BRIDGE.relay = {status:'off'|'connecting'|'paired'|'fallback', sessionId, code}
   The phone falls back to its own room mic only when the heartbeat stops (not when the teacher is quiet).
   Storage: Supabase RPCs bridge_relay_push / bridge_relay_pull, code hashed server-side, rows deleted after 24 h. */
(function(){
const SB='https://tsftpaktnqgrowzwptqg.supabase.co/rest/v1/rpc/',SBK='sb_publishable_mGFc8KNU23-m4AGxsTuIkQ_sH2ZqdIU';
const HB_MS=3000,PAIR_MS=7000,GIVEUP_MS=12000,POLL_MS=700,PUSH_MS=600;
const B=window.BRIDGE||(window.BRIDGE={});
const R=B.relay={status:'off',sessionId:null,code:LS.get('relayCode','')};
const $=id=>document.getElementById(id);
async function rpc(fn,body,ms){
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms||5000);
 try{const r=await fetch(SB+fn,{method:'POST',signal:ac.signal,headers:{apikey:SBK,Authorization:'Bearer '+SBK,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error('relay '+r.status);const x=await r.text();return x?JSON.parse(x):null}finally{clearTimeout(t)}
}
B.relayRpc=rpc;
const clean=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const pretty=c=>c.length===8?c.slice(0,4)+'-'+c.slice(4):c;
function newCode(){const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789',a=crypto.getRandomValues(new Uint8Array(8));return [...a].map(x=>A[x%A.length]).join('')}

/* ---------- laptop side ---------- */
if(!PHONE){
 let on=LS.get('relayOn',false),code=clean(LS.get('relayCode',''))||newCode();LS.set('relayCode',code);R.code=code;
 const sent=new Map();let lastHb=0,wasLive=false,busy=false;
 const b=document.createElement('button');b.id='bphone';
 b.title='Send the teacher\'s lines to Bridge on your phone. On the phone, type this code once under “Laptop code”.';
 const paint=()=>{b.textContent=on?'📱 '+pretty(code):'📱 Phone';b.style.cssText=on?'background:#1f8a5a;border-color:#1f8a5a;color:#fff':''};
 b.onclick=()=>{on=!on;LS.set('relayOn',on);if(on&&!live){const sel=$('src');if(sel&&sel.value!=='tabmic'&&sel.value!=='tab'){sel.value='tabmic';LS.set('src2','tabmic')}}sent.clear();lastHb=0;paint();if(on&&typeof st==='function')st('Phone link on. Code '+pretty(code)+' (type it once on the phone).')};
 const bar=$('bar');bar.insertBefore(b,$('brev')||null);paint();
 B.relaySend=async function(force){
  if(busy)return;const lines=[];let size=0;
  if(on&&live){
   for(const r of LOG){if(r.sess!==SESS||r.spk!=='T'||!r.text)continue;
    const sig=r.text+'|'+(r.tr||'')+'|'+(r.w?r.w.length:0);const lid=r.sess+'|'+r.id;
    if(sent.get(lid)!==sig){const l={id:lid,sig,line:{id:r.id,k:r.k,t:r.t,text:String(r.text).slice(0,1500),tr:String(r.tr||'').slice(0,1500),w:r.w?r.w.slice(0,80):null,dur:r.dur||0,sess:r.sess,fix:r.fix||null}};
     size+=JSON.stringify(l.line).length;if(lines.length&&size>40000)break;lines.push(l)}
    if(lines.length>=30)break}
  }
  const now=Date.now();
  if(on&&(live||wasLive)&&(force||now-lastHb>=HB_MS||lines.length)){lines.push({id:'hb',line:{hb:1,sess:SESS,live:!!live,at:now}});lastHb=now;wasLive=!!live}
  if(!lines.length)return;
  busy=true;try{await rpc('bridge_relay_push',{p_code:code,p_lines:lines.map(l=>({id:l.id,line:l.line}))},6000);
   for(const l of lines)if(l.sig)sent.set(l.id,l.sig); // mark as sent only after the server took it
   R.status=live?'sending':'off';R.lastOk=now;R.err=''}
  catch(e){R.status='error';R.err=String(e.message||e);lastHb=0}
  finally{busy=false}
 };
 setInterval(()=>B.relaySend(),PUSH_MS);
 return;
}

/* ---------- phone side ---------- */
const row=document.createElement('div');row.className='row';row.id='prow';
row.innerHTML='<label style="font-size:15px;color:var(--mute)">Laptop code <input id="pcode" autocomplete="off" spellcheck="false" maxlength="9" placeholder="ABCD-EFGH" style="font-size:17px;width:9em;padding:9px 10px;border-radius:12px;text-transform:uppercase"></label>';
const st0=$('start'),msg=$('smsg');st0.insertBefore(row,msg);
const inp=$('pcode');inp.value=pretty(R.code);
inp.onchange=inp.oninput=()=>{const c=clean(inp.value);R.code=c;LS.set('relayCode',c);seq=0;R.sessionId=null};
let seq=0,lastHb=0,hbLive=false,everPaired=false,startedAt=0,busy=false,wasRunning=false;
function upsert(l){
 if(!l||!l.id||!l.sess||!l.text)return;
 let r=LOG.find(x=>x.relayId===l.sess&&x.id===l.id);
 if(!r){
  r={id:l.id,k:++lineNo,t:l.t,spk:'T',text:l.text,tr:l.tr||'',w:l.w||undefined,dur:l.dur||0,sess:SESS,relayId:l.sess,src:'laptop'};
  if(l.fix)r.fix=l.fix;
  LOG.push(r);return
 }
 const hadTr=!!r.tr;r.text=l.text;if(l.w)r.w=l.w;if(l.fix)r.fix=l.fix;
 if(l.tr){r.tr=l.tr;if(!hadTr&&typeof herRefresh==='function')try{herRefresh(r)}catch(e){}}
}
function status(){
 const now=Date.now();
 if(!live||PRACTICE||!R.code)return 'off';
 if(lastHb&&now-lastHb<PAIR_MS&&hbLive)return 'paired';
 if(everPaired||now-startedAt>GIVEUP_MS)return 'fallback';
 return 'connecting';
}
async function poll(){
 const running=live&&!PRACTICE&&!!R.code;
 if(running&&!wasRunning){startedAt=Date.now();lastHb=0;everPaired=false;seq=0}
 wasRunning=running;
 if(running&&!busy){
  busy=true;
  try{const rows=await rpc('bridge_relay_pull',{p_code:R.code,p_after:seq},4000)||[];
   let hb=null;
   for(const x of rows){seq=Math.max(seq,+x.seq||0);if(x.line&&x.line.hb){if(!hb||x.line.at>hb.at)hb=x.line}}
   if(hb&&Date.now()-startedAt>0){
    // A heartbeat older than this phone session start (from the first catch-up pull) does not count.
    const fresh=!R.sessionId?Date.now()-hb.at<PAIR_MS+60000:true;
    if(fresh){lastHb=Date.now();hbLive=!!hb.live;R.sessionId=hb.sess}
   }
   if(R.sessionId)for(const x of rows)if(x.line&&!x.line.hb&&x.line.sess===R.sessionId)upsert(x.line);
  }catch(e){R.err=String(e.message||e)}
  finally{busy=false}
 }
 const s=status();if(s==='paired')everPaired=true;
 R.status=s;if(!running)R.sessionId=null
}
setInterval(poll,POLL_MS);
})();
