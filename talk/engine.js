/* 柯乐笛's engine for an ordinary web page.
   Inside Claude (as an artifact) the page gets its brain, ears and voice from Claude itself and this file does nothing.
   On a normal web page it offers the same four things through OpenRouter: brain, ears, voice, mouth timing.
   Never write a key into this file: a copy asks for your own key in her settings and keeps it in your browser. */
(() => {
if (window.claude && window.claude.use) return;

/* Change these freely in your own copy. */
const CONFIG = {
  brain: ['qwen/qwen3.8-flash', 'qwen/qwen3.7-plus'],            // first choice, then the backup
  eyes: ['qwen/qwen3-vl-235b-a22b-instruct', 'google/gemini-2.5-flash'],
  ears: ['qwen/qwen-audio-3.1-asr-flash', 'qwen/qwen3-asr-0.6b'], // both listen; the better match wins
  voice: 'qwen/qwen-audio-3.1-tts-flash', voiceName: 'longanhuan_v3.1',
  pace: 4.6,                                                       // syllables per second at speed 1.0
  /* Michael's own server. It answers only on his pages; in a copy this part does nothing. */
  host: {pages: ['xn--iqru82bwkw.xn--rhqv96g', 'michaelwartmann.github.io'], api: 'https://ai.xn--iqru82bwkw.xn--rhqv96g/api/or?p='}
};
const stored = k => { try { return JSON.parse(localStorage.getItem(k) || '""') || '' } catch (e) { return '' } };
const hosted = CONFIG.host.pages.includes(location.hostname);
const key = () => stored('kld.key') || (hosted ? stored('ex1.orkey') : '');
const fail = (code, message) => Object.assign(new Error(message || code), {code});

const calls = [];
async function call(path, body, ms) {
  const t0 = performance.now(), log = r => { calls.push([path.split('/').pop(), Math.round(performance.now() - t0), r]); if (calls.length > 30) calls.shift() };
  try { const r = await call1(path, body, ms); log('ok'); return r } catch (e) { log(e.code || 'error'); throw e }
}
async function call1(path, body, ms) {
  const k = key(); if (!k && !hosted) throw fail('no_key');
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 20000);
  try {
    const r = await fetch(k ? 'https://openrouter.ai/api/v1/' + path : CONFIG.host.api + encodeURIComponent(path), {method: 'POST', signal: ctl.signal,
      headers: {'Authorization': 'Bearer ' + (k || 'guest'), 'Content-Type': 'application/json', 'X-Title': 'Ke Ledi'}, body: JSON.stringify(body)});
    if (!r.ok) { const t = (await r.text().catch(() => '')).slice(0, 300); if (/NO_WORDS/.test(t)) throw fail('no_words'); throw fail(r.status === 429 || r.status === 402 ? 'rate_limited' : r.status === 401 ? 'bad_key' : 'upstream_error', r.status + ' ' + t) }
    return path === 'audio/speech' ? await r.blob() : await r.json();
  } catch (e) { throw e.code && typeof e.code === 'string' ? e : fail(e.name === 'AbortError' ? 'timeout' : 'upstream_error', e.message) }
  finally { clearTimeout(to) }
}

/* ---------- brain ---------- */
const dataUrl = async blob => {
  try { const bm = await createImageBitmap(blob), s = Math.min(1, 1024 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = bm.width * s; c.height = bm.height * s; c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82) }
  catch (e) { return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob) }) }
};
async function ask(input, o, json) {
  const imgs = o && o.images || [], models = imgs.length ? CONFIG.eyes : CONFIG.brain;
  const content = imgs.length ? [{type: 'text', text: input}, ...await Promise.all(imgs.map(async b => ({type: 'image_url', image_url: {url: await dataUrl(b)}})))] : input;
  let last;
  for (const model of [models[0], ...models]) {
    try {
      const b = {model, messages: [{role: 'user', content}], temperature: .6, max_tokens: 900};
      if (!imgs.length) b.reasoning = {enabled: false};
      if (json && !imgs.length) b.response_format = {type: 'json_object'};
      const j = await call('chat/completions', b, 20000), t = String(j.choices[0].message.content || '');
      if (!json) { if (!t.trim()) throw fail('empty'); return {text: t.trim(), truncated: false} }
      return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    } catch (e) { last = e; if (['no_key', 'bad_key', 'rate_limited'].includes(e.code)) break }
  }
  throw last && last.code ? last : fail('upstream_error', String(last));
}
const sample = (i, o) => ask(i, o, false);
sample.json = (i, o) => ask(i, o, true);
sample.limits = async () => ({images: true});

/* ---------- ears: tap to start, tap when done ---------- */
/* phones give the microphone to one listener only, so the browser's own recogniser stays off there */
const SR = matchMedia('(pointer:coarse)').matches ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
/* decoding needs no loudspeaker, so it uses the light kind of audio context */
const decode = async (blob, sr) => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, sr).decodeAudioData(await blob.arrayBuffer());
async function wav(blob) {
  const sr = 16000, b = await decode(blob, sr), off = new OfflineAudioContext(1, Math.max(1, Math.ceil(b.duration * sr)), sr), src = off.createBufferSource(); src.buffer = b; src.connect(off.destination); src.start();
  const d = (await off.startRendering()).getChannelData(0); let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x));
  const g = pk > .004 && pk < .5 ? Math.min(12, .8 / pk) : 1, out = new DataView(new ArrayBuffer(44 + d.length * 2)), w = (o, s) => [...s].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) { const v = Math.max(-1, Math.min(1, d[i] * g)); out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true) }
  const u8 = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s);
}
const syl = t => { const h = String(t).replace(/[^\u4e00-\u9fff]/g, ''); try { return window.pinyinPro.pinyin(h, {toneType: 'none', type: 'array'}) } catch (e) { return [...h] } };
function close(a, b) { const A = syl(a), B = syl(b), n = A.length, m = B.length; if (!n || !m) return 0; const L = Array.from({length: n + 1}, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]); return L[0][0] / Math.max(n, m * .9) }
async function hear(blob, target, browser) {
  let b64; try { b64 = await wav(blob) } catch (e) { return browser }
  const rs = await Promise.all(CONFIG.ears.map(model => call('audio/transcriptions', {model, input_audio: {data: b64, format: 'wav'}, language: 'zh'}, 8000).then(j => ({t: String(j.text || '').trim()}), e => ({err: e.code}))));
  const all = rs.map(r => r.t || ''); if (browser) all.push(browser);
  if (target) return all.filter(Boolean).sort((a, b) => close(target, b) - close(target, a))[0] || '';
  return all.find(t => /[\u4e00-\u9fff]/.test(t)) || all.find(Boolean) || '';
}
const on = {partial: [], final: [], state: [], quiet: []}, emit = (k, v) => on[k].forEach(f => { try { f(v) } catch (e) { console.error(e) } }), sub = k => f => { on[k].push(f); return () => { on[k] = on[k].filter(x => x !== f) } };
let ses = null, target = '';
/* hands-free: says when the speaker has finished, from the loudness alone */
let ears = null;
function watch(s) {
  try {
    ears = ears || new (window.AudioContext || window.webkitAudioContext)(); ears.resume().catch(() => {});
    const src = ears.createMediaStreamSource(s.stream), an = ears.createAnalyser(), buf = new Float32Array(an.fftSize = 1024); src.connect(an);
    let floor = .02, loud = 0, said = false, still = 0, n = 0; const t0 = Date.now();
    s.meter = setInterval(() => {
      an.getFloatTimeDomainData(buf); let q = 0; for (const x of buf) q += x * x; const v = Math.sqrt(q / buf.length);
      if (!v && n < 40) { n++; return } /* the microphone is still warming up */
      floor = v < floor ? v : Math.min(.03, floor * 1.01 + .00001);
      if (v > Math.max(.008, floor * 3)) { still = 0; if (++loud >= 3) said = true } else { still++; if (!said) loud = 0 }
      if ((said && still >= 26) || Date.now() - t0 > 25000) { clearInterval(s.meter); emit('quiet') }
    }, 50);
    s.unwatch = () => { clearInterval(s.meter); src.disconnect() };
  } catch (e) {}
}
const dictation = {
  hint: t => { target = t || '' }, active: () => !!ses,
  async start() {
    if (ses) return; const s = ses = {chunks: [], text: '', live: true}; emit('state', {state: 'starting'});
    try { s.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}) }
    catch (e) { ses = null; emit('state', {state: 'idle', reason: 'not_granted'}); throw fail(e.name === 'NotAllowedError' ? 'not_granted' : 'upstream_error', e.message) }
    if (ses !== s) { s.stream.getTracks().forEach(t => t.stop()); throw fail('stopped') }
    s.mr = new MediaRecorder(s.stream); s.mr.ondataavailable = e => e.data.size && s.chunks.push(e.data); s.mr.start(); if (on.quiet.length) watch(s);
    /* the browser's own recogniser only shows live text and is the backup */
    if (SR) try { const r = s.sr = new SR(); r.lang = 'zh-CN'; r.continuous = true; r.interimResults = true; r.onerror = () => {}; r.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript; s.text = t; if (s.live) emit('partial', {text: t}) }; r.start() } catch (e) {}
    emit('state', {state: 'listening'});
  },
  async stop() {
    const s = ses; if (!s) return; ses = null; s.live = false; if (s.unwatch) s.unwatch(); emit('state', {state: 'finishing'});
    if (s.mr) {
      const blob = await new Promise(r => { s.mr.onstop = () => r(new Blob(s.chunks, {type: s.mr.mimeType || 'audio/webm'})); try { s.mr.stop() } catch (e) { r(null) } });
      try { s.sr && s.sr.stop() } catch (e) {} s.stream.getTracks().forEach(t => t.stop());
      const t = blob && blob.size > 800 ? await hear(blob, target, s.text.trim()) : s.text.trim();
      emit('partial', {text: ''}); if (t) emit('final', {text: t});
    }
    emit('state', {state: 'idle', reason: 'stopped'});
  },
  onPartial: sub('partial'), onFinal: sub('final'), onState: sub('state'), onQuiet: sub('quiet')
};
const canHear = !!(navigator.mediaDevices && window.MediaRecorder);

/* ---------- voice, with the mouth timed from the real sound ---------- */
const shapes = p => { const o = []; if (/^[bpm]/.test(p)) o.push('M'); else if (/^f/.test(p)) o.push('F'); else if (/^([zcs]h|r)/.test(p)) o.push('SH'); else if (/^[dtnl]/.test(p)) o.push('L'); else if (/^[zcsjqx]/.test(p)) o.push('C'); const m = {a: 'A', o: 'O', e: 'E', i: 'I', u: 'U', v: 'U', ü: 'U'}; for (const c of p) if (m[c] && o[o.length - 1] !== m[c]) o.push(m[c]); return o.length ? o : ['E'] };
const clips = new Map(), player = new Audio(); player.preload = 'auto';
/* phones only allow sound that began with a tap, so the first tap unlocks the player */
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
addEventListener('pointerdown', () => { if (!player.src) { player.src = SILENT; player.play().catch(() => {}) } }, {once: true, capture: true});
async function clip(text) {
  if (clips.has(text)) return clips.get(text);
  const p = (async () => {
    const blob = await call('audio/speech', {model: CONFIG.voice, input: text, voice: CONFIG.voiceName, response_format: 'mp3', speed: 1}, 15000);
    const c = {url: URL.createObjectURL(blob), v: [], dur: 0, sps: 0};
    try {
      const b = await decode(blob, 24000);
      const d = b.getChannelData(0), hop = Math.round(b.sampleRate * .02), env = []; for (let i = 0; i + hop <= d.length; i += hop) { let q = 0; for (let k = i; k < i + hop; k++) q += d[k] * d[k]; env.push(Math.sqrt(q / hop)) }
      const th = Math.max(...env) * .08, on = env.map(x => x > th), py = syl(text), n = py.length, per = on.filter(Boolean).length / Math.max(1, n); let acc = 0, ci = -1, sil = 0;
      env.forEach((_, f) => { const t = f * 20; if (!on[f]) { if (++sil === 6) c.v.push([t - 60, 'R']); return } sil = 0; const k = Math.min(n - 1, Math.floor(acc++ / per)); if (k !== ci) { ci = k; const q = shapes(py[k] || 'e'); q.forEach((x, i) => c.v.push([Math.round(t + per * 20 * i / q.length), x])) } });
      c.dur = env.length * 20; c.v.push([c.dur, 'R']); c.sps = n / (Math.max(1, on.lastIndexOf(true) - on.indexOf(true) + 1) * .02); c.n = n;
    } catch (e) {}
    return c;
  })();
  clips.set(text, p); if (clips.size > 150) { const k = clips.keys().next().value; clips.get(k).then(c => URL.revokeObjectURL(c.url), () => {}); clips.delete(k) }; p.catch(() => clips.delete(text)); return p;
}
const heard = {pos: [], state: [], track: []}; let turn = 0, endNow = null;
const tts = {
  async speak(text, o) {
    tts.stop(); const me = ++turn, c = await clip(String(text)); if (me !== turn) return {playedMs: 0};
    /* the voice ignores a speed wish, so its real pace is measured and the playback stretched to match */
    const rate = o && o.rate || 1, pr = c.n >= 3 && c.sps ? Math.max(.5, Math.min(1.15, CONFIG.pace * rate / c.sps)) : Math.max(.6, Math.min(1, rate + .1));
    player.src = c.url; player.defaultPlaybackRate = player.playbackRate = pr; player.preservesPitch = true;
    if (c.v.length) heard.track.forEach(f => f({v: c.v, dur: c.dur}));
    await new Promise((res, rej) => {
      let raf = 0, end = 0; const done = e => { cancelAnimationFrame(raf); clearTimeout(end); player.onended = player.onerror = null; endNow = null; heard.state.forEach(f => f({state: 'idle', reason: 'completed'})); e ? rej(e) : res() };
      endNow = () => done(); player.onended = () => done(); player.onerror = () => done(fail('upstream_error'));
      if (c.dur) end = setTimeout(() => done(), c.dur / pr + 5000); // a sound that hangs must not block the talk
      const tick = () => { heard.pos.forEach(f => f({ms: player.currentTime * 1000})); raf = requestAnimationFrame(tick) };
      player.play().then(() => { heard.state.forEach(f => f({state: 'speaking'})); tick() }, e => done(fail(e.name === 'NotAllowedError' ? 'no_gesture' : 'upstream_error', e.message)));
    });
    return {playedMs: Math.round(player.currentTime * 1000)};
  },
  prep: t => { clip(String(t)).catch(() => {}) },
  stop() { turn++; if (endNow) { player.pause(); endNow() } },
  onPosition: f => heard.pos.push(f), onState: f => heard.state.push(f), onTrack: f => heard.track.push(f)
};

/* car mode builds longer sounds from single sentences: samples at 24 kHz, and the voice's own pace */
const pcm = async t => { const c = await clip(String(t)), b = await decode(await (await fetch(c.url)).blob(), 24000); return {d: b.getChannelData(0), sps: c.n ? c.sps : 0} };
window.KLD = {web: true, pcm, pace: CONFIG.pace, hosted, calls, hasKey: () => !!key(), setKey: k => localStorage.setItem('kld.key', JSON.stringify(String(k || '').trim()))};
window.claude = {use: async n => ({sample, tts, dictation: canHear ? dictation : null}[n] || null)};
})();
