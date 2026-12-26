/* 伝説の剣：いい声ランキング（足し物。外すと、順位の「いい声」と結果の「いい声で競う」が消えるだけ）
   詠唱を唱えて録り、聞いてから「この声で競う」を押した人の声だけを送る。並べるのは、聞いた人が押した「いい声」の数だけ。借りる物は window.KenCore だけ。 */
window.KenIikoe = (() => {
  'use strict';
  const C = () => window.KenCore, S = () => C().save().iikoe, HZ = 24000, BYOU = 15;
  let mado = null, narashi = null, rokuon = null, bun = 0, hibikiBuf = null;

  const css = document.createElement('style');
  css.textContent = `
#iikoe-mado{position:fixed;inset:0;z-index:9998;background:rgba(10,9,8,.8);display:flex;align-items:center;justify-content:center;padding:14px}
#iikoe-mado .kami{width:100%;max-width:400px;max-height:94vh;max-height:94dvh;overflow-y:auto;overscroll-behavior:contain;padding:18px 18px 16px;box-sizing:border-box;touch-action:pan-y;font-size:14px;line-height:1.6}
#iikoe-mado h2{margin:0 0 6px}
#iikoe-mado .ii-bun{font-family:var(--fude);font-size:26px;line-height:1.4;color:#2b1a0d;text-wrap:balance;overflow-wrap:anywhere}
#iikoe-mado .ii-yomi{font-size:13px;color:#6a573f}
#iikoe-mado .ii-na{margin-top:8px;font-size:16px;overflow-wrap:anywhere}
#iikoe-mado canvas{display:block;width:100%;height:74px;margin:8px 0 2px;border-bottom:1px solid rgba(74,50,24,.35)}
#iikoe-mado .ii-sirase{min-height:23px;text-align:center;color:#6a573f}
#iikoe-mado .ii-sirase.aka{color:#9c2f1c}
#iikoe-mado .ii-row{display:flex;gap:10px;margin-top:10px}
#iikoe-mado .ii-row .btn{flex:1}
#iikoe-mado label{display:block;margin-top:10px;font-size:13px;color:#6a573f}
#iikoe-mado input{display:block;width:100%;box-sizing:border-box;border-radius:0;border:1px solid #8a6a44;background:#f6edd8;color:#2b1a0d;padding:9px 10px;font-size:17px}
#iikoe-mado details{margin-top:8px;font-size:12.5px;color:#5a4630}
#iikoe-mado summary{min-height:34px;line-height:34px;text-decoration:underline;text-underline-offset:4px;color:#7a3a12}
#iikoe-mado .moji-osu{display:block;margin:4px auto 0}
#iikoe-mado .ii-nami{position:relative}
#iikoe-mado .ii-ashi{min-height:154px}
#iikoe-mado .ii-in{position:absolute;right:2px;top:12px;width:66px;height:66px;display:grid;place-items:center;background:#9c2f1c;color:#f6e6c4;font-family:var(--fude);font-size:27px;line-height:1.05;text-align:center;animation:ii-osu .22s cubic-bezier(.3,1.6,.5,1) both}
@keyframes ii-osu{from{opacity:0;transform:rotate(-7deg) scale(2.4)}to{opacity:.94;transform:rotate(-7deg)}}
button.rank-item{width:100%;text-align:left;font:inherit;cursor:pointer}
.ii-osu{display:flex;gap:10px;flex:none;padding:10px 0 12px}
.ii-osu .btn{flex:1}
.ii-ore{flex:none;margin-top:10px}
.ii-ore .ii-row{display:flex;gap:10px;margin-top:8px}
.ii-ore .btn{flex:1}
@media (max-height:600px){#iikoe-mado .ii-bun{font-size:22px}#iikoe-mado canvas{height:52px}}
@media (prefers-reduced-motion:reduce){#iikoe-mado .ii-in{animation-duration:.01s}}`;
  document.head.append(css);

  // 人の書いた名前が混ざるので、画面へは必ず文字として入れる
  const el = (tag, props, ...ko) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...ko.filter(x => x != null)); return e; };
  const osu = (t, cls, fn) => { const b = el('button', { type: 'button', className: cls, textContent: t }); b.onclick = () => { C().sfx.osu(); fn(b); }; return b; };

  // iPhone：消音のままでも声が鳴るようにする（録る間だけ録る用に替え、窓を閉じたら元へ）
  const deguchi = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) {} };
  const SHOUON = !navigator.audioSession && /iPhone|iPad/.test(navigator.userAgent) ? 'Can’t hear it? Turn off silent mode on your device' : '';

  function tojiru() {
    bun++; tomeru(); rokuonSuteru();
    const m = mado;
    mado = null;
    m?.remove();
    deguchi('auto');
    C().kyokuTome(false);
    if (C().scene() === 'scene-ranking') C().juniKaku();
  }
  function hiraku(dai) {
    if (mado) { const m = mado; mado = null; bun++; tomeru(); rokuonSuteru(); m.remove(); }
    const box = el('div', { className: 'kami' }, el('h2', { textContent: dai }));
    mado = el('div', { id: 'iikoe-mado' }, box);
    mado.setAttribute('role', 'dialog'); mado.setAttribute('aria-modal', 'true'); mado.setAttribute('aria-label', dai);
    mado.addEventListener('tojiru', tojiru);       // 端末の「戻る」
    C().modoruTsumu();
    C().kikuYame(); C().kyokuTome(true); deguchi('playback');
    document.body.append(mado);
    return box;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && mado) { tomeru(); rokuon?.owari(); } });

  async function hanasu(body, q = '') {
    try {
      const r = await fetch(C().api('iikoe') + q, { cache: 'no-store', signal: AbortSignal.timeout?.(body?.oto ? 40000 : 9000), ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dare: C().dare(), ...body }) }) });
      const o = await r.json().catch(() => ({}));
      return { ...o, ok: r.ok && !!o.ok, code: r.status };
    } catch (e) { return { ok: false, code: 0 }; }
  }

  /* 音 */
  function hibiki(a) {                             // 祠の中で響く感じ。だれの声にも同じだけ付ける
    if (hibikiBuf?.sampleRate === a.sampleRate) return hibikiBuf;
    const n = Math.floor(a.sampleRate * 1.5), b = a.createBuffer(2, n, a.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .28; d[i] = y * (1 - i / n) ** 3.2; } }
    return hibikiBuf = b;
  }
  function tomeru() {
    const n = narashi;
    narashi = null;
    if (!n) return;
    try { n.src.onended = null; n.src.stop(); } catch (e) {}
    cancelAnimationFrame(n.raf); n.ato?.(false);
  }
  // 鳴らす。susumi(0〜1) は鳴っている間ずっと、ato(最後まで聞いたか) は止まった時に1回
  function narasu(buf, susumi, ato) {
    tomeru();
    const a = C().oto();
    if (!a) return false;
    const src = a.createBufferSource(), kara = a.createGain(), nure = a.createGain(), hb = a.createConvolver();
    src.buffer = buf; hb.buffer = hibiki(a); kara.gain.value = .9; nure.gain.value = .5;
    src.connect(kara).connect(a.destination); src.connect(hb).connect(nure).connect(a.destination);
    const n = narashi = { src, ato, raf: 0 }, from = a.currentTime + .04;
    const mawasu = () => { if (narashi !== n) return; susumi(Math.max(0, Math.min(1, (a.currentTime - from) / buf.duration))); n.raf = requestAnimationFrame(mawasu); };
    src.onended = () => { if (narashi !== n) return; narashi = null; cancelAnimationFrame(n.raf); susumi(1); ato?.(true); };
    src.start(from); mawasu();
    return true;
  }
  const yama = (d, n) => Array.from({ length: n }, (_, i) => { let m = 0; for (let k = Math.floor(i * d.length / n), e = Math.floor((i + 1) * d.length / n); k < e; k += 3) m = Math.max(m, Math.abs(d[k])); return m; });
  function nami(cv, ys, p = 0) {                   // 墨の波。鳴った所まで朱になる
    const r = cv.getBoundingClientRect(), x = devicePixelRatio || 1, w = Math.round(r.width * x), h = Math.round(r.height * x), c = cv.getContext('2d');
    if (!w) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    c.clearRect(0, 0, w, h);
    ys.forEach((y, i) => { const t = Math.max(1.5 * x, y * h * .94); c.fillStyle = i / ys.length < p ? '#9c2f1c' : '#4a3a2c'; c.fillRect(i * w / ys.length, (h - t) / 2, Math.max(1, w / ys.length * .62), t); });
  }

  /* 録る */
  function rokuonSuteru() { const r = rokuon; rokuon = null; if (r) { r.suteta = true; r.owari(); } }
  // 前後の静けさを切り、大きさをそろえる。声が無ければ null
  function totonoeru(d) {
    const W = 480, r = [];
    for (let i = 0; i + W <= d.length; i += W) { let s = 0; for (let k = i; k < i + W; k++) s += d[k] * d[k]; r.push(Math.sqrt(s / W)); }
    const top = Math.max(0, ...r), siki = Math.max(top * .08, .004), aru = r.filter(v => v > siki);
    if (top < .01 || aru.length * W < HZ * .4) return null;
    const a = Math.max(0, r.findIndex(v => v > siki) * W - HZ * .12), b = Math.min(d.length, (r.findLastIndex ? r.findLastIndex(v => v > siki) : r.length - 1 - [...r].reverse().findIndex(v => v > siki)) * W + W + HZ * .25);
    let o = d.slice(Math.floor(a), Math.floor(Math.min(b, a + HZ * BYOU))), peak = 0;
    if (o.length < HZ) { const n = new Float32Array(HZ); n.set(o); o = n; }
    for (const v of o) peak = Math.max(peak, Math.abs(v));
    const g = Math.min(.16 / Math.sqrt(aru.reduce((s, v) => s + v * v, 0) / aru.length), .9 / peak, 30), k = HZ * .012, z = new Int16Array(o.length);
    for (let i = 0; i < o.length; i++) z[i] = Math.max(-1, Math.min(1, o[i] * g * Math.min(1, i / k, (o.length - 1 - i) / k))) * 32767;
    return z;
  }
  async function toku(blob) {                      // 録った物を、どの端末でも同じ形の声へ直す
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, ab = await blob.arrayBuffer();
    const b = await new Promise((ok, ng) => { const p = new O(1, 1, HZ).decodeAudioData(ab, ok, ng); p?.catch?.(ng); });
    const d = Float32Array.from(b.getChannelData(0));
    for (let c = 1; c < b.numberOfChannels; c++) b.getChannelData(c).forEach((v, i) => { d[i] = (d[i] * c + v) / (c + 1); });
    return totonoeru(d);
  }
  const koeBuf = z => { const b = C().oto().createBuffer(1, z.length, HZ), d = b.getChannelData(0); for (let i = 0; i < z.length; i++) d[i] = z[i] / 32768; return b; };
  const ji64 = z => { const u = new Uint8Array(z.buffer); let s = ''; for (let i = 0; i < u.length; i += 8190) s += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return s; };

  // 録り始める。level(0〜1) は録っている間ずっと。戻りは { owari(), koe:Promise<Int16Array|null> }
  async function roku(level) {
    const a = C().oto();
    deguchi('play-and-record');
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    let mr;
    try { mr = new MediaRecorder(st, { audioBitsPerSecond: 128000 }); } catch (e) { st.getTracks().forEach(t => t.stop()); throw e; }
    const kake = [], r = { suteta: false }, from = performance.now();
    let an = null, moto = null, yuka = .02, hajimatta = 0, damari = 0, tm = 0;
    try { moto = a.createMediaStreamSource(st); an = a.createAnalyser(); an.fftSize = 1024; moto.connect(an); } catch (e) { an = null; }
    const d = new Float32Array(1024);
    r.koe = new Promise(ok => {
      mr.ondataavailable = ev => { if (ev.data.size) kake.push(ev.data); };
      mr.onerror = () => r.owari();
      mr.onstop = async () => { clearInterval(tm); st.getTracks().forEach(t => t.stop()); if (mado) deguchi('playback'); try { moto?.disconnect(); } catch (e) {} ok(r.suteta || !kake.length ? null : await toku(new Blob(kake, { type: mr.mimeType })).catch(() => null)); };
    });
    r.owari = () => { if (mr.state !== 'inactive') mr.stop(); };
    st.getAudioTracks()[0].onended = r.owari;      // 電話などでマイクを取られた
    try { mr.start(); } catch (e) { st.getTracks().forEach(t => t.stop()); throw e; }
    tm = setInterval(() => {
      const t = performance.now() - from;
      let v = 0;
      if (an) { an.getFloatTimeDomainData(d); for (const x of d) v += x * x; v = Math.sqrt(v / d.length); }
      if (t < 300) yuka = Math.min(yuka, Math.max(.002, v));
      const deteru = v > Math.max(.012, yuka * 3);
      if (deteru) { hajimatta ||= t; damari = 0; } else damari += 50;
      level(Math.min(1, Math.sqrt(v) * 1.4), t / 1000, !!hajimatta);
      if (t > BYOU * 1000 || (hajimatta && damari > 1900 && t - hajimatta > 1500)) r.owari();   // 言い終えて黙ったら止める
    }, 50);
    return r;
  }

  /* 録って出す窓 */
  function dasu(ch) {
    ch = ch || C().eishou.ima();
    const box = hiraku('Enter Best Voice'), id = ++bun, ima = () => mado && id === bun;
    const dai = el('div', { className: 'ii-bun' }), yomi = el('div', { className: 'ii-yomi' }), cv = el('canvas'), si = el('div', { className: 'ii-sirase' }), ashi = el('div', { className: 'ii-ashi' }), waku = el('div', { className: 'ii-nami' }, cv);
    si.setAttribute('aria-live', 'polite');
    box.append(dai, yomi, waku, si, ashi);
    let z = null, ys = [];
    const iu = (t, aka) => { si.textContent = t; si.classList.toggle('aka', !!aka); };
    const kaku = () => { dai.textContent = `“${ch.text}”`; yomi.textContent = ''; };
    const row = (...b) => el('div', { className: 'ii-row' }, ...b);
    const oku = (...k) => { ashi.textContent = ''; ashi.append(...k); };
    function mae(t = 'Press it, then chant right away', aka = false) {
      z = null; ys = []; kaku(); nami(cv, []); iu(t, aka);
      oku(row(osu('Chant and record', 'btn', hajime)), osu('Pick another chant', 'moji-osu', () => { ch = C().eishou.erabu(ch); mae(); }), row(osu('Close', 'btn btn-secondary btn-sm', tojiru)));
    }
    async function hajime(b) {
      b.disabled = true;
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return mae('You can’t record on this screen. Open the page in Chrome or Safari', true);
      iu('It starts when you allow the microphone');
      let r;
      try { r = await roku((v, t, on) => { if (!ima()) return; ys.push(v); nami(cv, ys.slice(-90).concat(Array(Math.max(0, 90 - ys.length)).fill(0))); iu(`${on ? 'Chanting…' : 'Now! Chant!'}  ${Math.max(0, Math.ceil(BYOU - t))}`); }); }
      catch (e) { if (ima()) deguchi('playback'); if (ima()) mae(/NotAllowed|Security/.test(e?.name) ? 'The microphone is blocked. Allow it in your device settings, then try again' : 'The mic isn’t available. Close other apps and try again', true); return; }
      if (!ima()) { r.suteta = true; r.owari(); return; }
      rokuon = r;
      oku(row(osu('Done chanting', 'btn', () => r.owari())));
      const k = await r.koe;
      if (rokuon === r) rokuon = null;
      if (!ima()) return;
      if (!k) return mae('We didn’t hear a voice. Chant once more', true);
      z = k; ato();
    }
    function ato() {
      const buf = koeBuf(z), y = yama(buf.getChannelData(0), 90), J = C().save().juni;
      const na = el('input', { type: 'text', maxLength: 10, placeholder: 'Nameless', autocomplete: 'off', value: J.na || '' });
      const kikuB = osu('Listen to it', 'btn btn-secondary', () => { if (narashi) return tomeru(); if (narasu(buf, p => nami(cv, y, p), () => { kikuB.textContent = 'Listen to it'; nami(cv, y); })) kikuB.textContent = 'Stop'; });
      const dasuB = osu('Enter this voice', 'btn', async () => {
        tomeru(); dasuB.disabled = kikuB.disabled = nao.disabled = true; iu('Sending your voice…');
        const mae1 = S().dasita;
        J.na = na.value.trim(); S().dasita = 'okuri'; C().hozon();      // 返事の前に閉じても、後で消せるように印を付けておく
        const o = await hanasu({ shu: 'dasu', name: J.na, lv: C().save().lv, c: ch.id, oto: ji64(z), tameshi: C().tameshi || undefined });
        if (o.ok || o.code) { S().dasita = o.ok ? o.id || 'tameshi' : mae1; C().hozon(); }
        if (!ima()) return;
        if (o.ok) return sumi();
        dasuB.disabled = kikuB.disabled = nao.disabled = false;
        iu(o.code === 429 ? 'You’ve reached today’s limit, or the server is busy. Please try again later' : 'It didn’t get there. Check your connection and try again', true);
      });
      const nao = osu('Record again', 'btn btn-secondary', () => { tomeru(); mae(); });
      nami(cv, y); iu(S().dasita ? 'This will replace your earlier voice' : 'Listen first, then decide');
      oku(row(kikuB, nao), el('label', {}, 'Name (up to 10 letters, not your real name)', na), row(dasuB),
        el('div', { style: 'margin-top:8px; font-size:13px;', textContent: 'Anyone can see this name and hear this voice. You can delete it from this device any time.' }),
        el('details', {}, el('summary', { textContent: 'Details' }), el('div', { textContent: 'Please enter only a chant in your own voice. No other people’s voices, no music, no insults, no names or addresses. If someone reports a voice, we may hide it. One voice per person, and it disappears after one year. If you’re a child, ask a parent first. To delete it, open “Best Voice” in the rankings and press “Delete”. If you erase this device’s records you can no longer delete it yourself. In that case, write to us from “Send feedback” with your name and the chant.' })));
    }
    function sumi() {
      C().sfx.kachi(); iu('');
      waku.append(el('div', { className: 'ii-in', textContent: 'GO FORTH' }));
      oku(el('div', { style: 'text-align:center; font-size:16px; margin:4px 0;', textContent: 'Your voice is in. Now listen to the others!' }), row(osu('Hear the others', 'btn', () => kiku()), osu('Close', 'btn btn-secondary', tojiru)));
    }
    mae();
  }

  /* 1つずつ聞いて押す窓（声を並べて1つを選ばせる形にはしない）。retsu＝先に聞く声の並び。無くなったら、まだあまり聞かれていない声を受け口からもらう */
  function kiku(retsu = []) {
    const box = hiraku('Listen to the Voices'), id = ++bun, ima = () => mado && id === bun, naka = el('div');
    box.append(naka);
    retsu = [...retsu];
    let ban = 0;
    const kiita = k => { const l = S().kiita; if (!l.includes(k)) { l.push(k); l.splice(0, l.length - 300); C().hozon(); } };
    const owari = (t, ...b) => { naka.textContent = ''; naka.append(el('div', { style: 'padding:14px 0 4px; font-size:16px; text-align:center;', textContent: t }), el('div', { className: 'ii-row' }, ...b, osu('Close', 'btn btn-secondary', tojiru))); };
    async function tsugi() {
      const b = ++ban;
      tomeru();
      let v = retsu.shift();
      if (!v) {
        const o = await hanasu({ shu: 'tsugi', go: 'en', kiita: S().kiita });
        if (!ima() || b !== ban) return;
        if (!o.ok) return owari('Can’t reach the voices right now. Please wait a little and try again', osu('Try again', 'btn', tsugi));
        v = o.koe;
      }
      if (!v) return owari('You’ve heard every voice there is. How about entering your own?', osu('Enter my voice', 'btn', () => dasu()), ...(S().kiita.length ? [osu('Listen again', 'btn btn-secondary', () => { S().kiita = []; C().hozon(); tsugi(); })] : []));
      miseru(v, b);
    }
    async function miseru(v, b) {
      const ok = () => ima() && b === ban, ch = C().eishou.id(v.c), cv = el('canvas'), waku = el('div', { className: 'ii-nami' }, cv), si = el('div', { className: 'ii-sirase', textContent: 'Loading…' });
      si.setAttribute('aria-live', 'polite');
      let buf = null, y = [], naru = false;
      const iu = (t, aka) => { si.textContent = t; si.classList.toggle('aka', !!aka); };
      const kikuB = osu('Listen', 'btn btn-secondary', () => { if (naru) return tomeru(); if (buf) hajime(); else yobu(); });
      const iiB = osu(v.ore ? 'This is your voice' : v.osita ? 'You liked it' : 'Great voice!', 'btn', async () => {
        iiB.disabled = true;
        const o = await hanasu({ shu: 'ii', id: v.id });
        if (!ok()) return;
        if (o.wake) return iu('No more likes for this voice from your network', true);
        if (!o.ok) { if (o.code === 400) kikinaosu(); else iiB.disabled = false; return iu(o.code === 400 ? 'Listen to it again, then press' : 'Can’t do that right now. Please wait a little and try again', true); }
        v.osita = true; C().sfx.hajiki(); C().furueru(30); iiB.textContent = 'You liked it';
        waku.append(el('div', { className: 'ii-in', textContent: 'BRAVO' })); iu(`Likes: ${o.ten}`);
      });
      iiB.disabled = true;
      const tsugiB = osu('Next voice', 'btn btn-secondary', () => { if (buf) kiita(v.id); tsugi(); });
      const kikinaosu = () => { tomeru(); buf = null; kikuB.textContent = 'Listen'; };      // 次の「聞く」で、受け口からもらい直す
      naka.textContent = '';
      naka.append(el('div', { className: 'ii-bun', textContent: ch ? `“${ch.text}”` : 'Chant' }), el('div', { className: 'ii-na' }, el('b', { textContent: v.na }), `  Lv.${v.lv} ${C().getRankByLv(v.lv)}`), waku, si,
        el('div', { className: 'ii-row' }, iiB), el('div', { className: 'ii-row' }, kikuB, tsugiB));
      if (!v.ore) naka.append(osu('Report this voice', 'moji-osu', () => { tomeru(); C().choice('Report this voice?', 'Press this if you heard insults, someone else’s voice, music, or somebody’s name.', [
        { label: 'Report', cls: 'btn-danger', fn: async () => { const o = await hanasu({ shu: 'shirase', id: v.id }); if (o.ok) { C().toast('Thank you. You won’t hear this voice again'); kiita(v.id); if (ok()) tsugi(); } else if (ok()) { if (o.code === 400) kikinaosu(); iu(o.code === 400 ? 'Listen to it once more before you report it' : 'Can’t report right now. Please wait a little and try again', true); } } },
        { label: 'Not now', cls: 'btn-secondary' }]); }));
      naka.append(osu('Close', 'moji-osu', tojiru));
      nami(cv, []);
      function hajime() {
        const t0 = performance.now();
        naru = narasu(buf, p => { nami(cv, y, p); if (iiB.disabled && !v.ore && !v.osita && performance.now() - t0 > 1500) iiB.disabled = false; }, zenbu => { naru = false; kikuB.textContent = 'Listen again'; if (zenbu) { kiita(v.id); if (!v.ore && !v.osita) iiB.disabled = false; } });
        if (naru) { kikuB.textContent = 'Stop'; iu(v.ore || v.osita ? SHOUON : SHOUON || 'If it moved you, press “Great voice!”'); }
      }
      async function yobu() {
        kikuB.disabled = true; iu('Loading…');
        try {
          const r = await fetch(C().api('iikoe/oto') + '?' + new URLSearchParams({ id: v.id, dare: C().dare() }), { cache: 'no-store', signal: AbortSignal.timeout?.(20000) });
          if (!r.ok) throw r.status;
          const ab = await r.arrayBuffer();
          buf = koeBuf(new Int16Array(ab, 44, (ab.byteLength - 44) >> 1)); y = yama(buf.getChannelData(0), 90);
        } catch (e) { if (ok()) { kikuB.disabled = false; iu(e === 400 ? 'This voice is gone' : 'The voice didn’t arrive. Press the button again', true); if (e === 400) kiita(v.id); } return; }
        if (!ok()) return;
        kikuB.disabled = false;
        if (document.hidden) return iu('Press “Listen” to play it');
        hajime();
      }
      yobu();
    }
    tsugi();
  }

  async function kesu() {                          // 自分の声を消す
    const o = await hanasu({ shu: 'kesu' });
    if (o.ok) { S().dasita = ''; C().hozon(); }
    return o.ok;
  }

  /* 順位の場面の「いい声」 */
  let ban = 0;
  async function egaku(list, kikan, obi) {
    const id = ++ban, kara = t => el('div', { className: 'card rank-kara', textContent: t }), ch = c => C().eishou.id(c)?.text || '';
    list.textContent = '';
    list.append(kara('Loading…'));
    const o = await hanasu(null, '?' + new URLSearchParams({ kikan, obi, dare: C().dare(), go: 'en' }));
    if (id !== ban || C().scene() !== 'scene-ranking' || !C().iikoeMiteru()) return;
    list.textContent = '';
    if (!o.ok) return list.append(kara('Can’t reach the voices right now. Please wait a little and open this again'));
    if (!!S().dasita !== !!o.ore) { S().dasita = o.ore ? o.ore.id : ''; C().hozon(); }
    list.append(el('div', { className: 'ii-osu' }, osu('Listen to voices', 'btn btn-sm', () => kiku()), osu(o.ore ? 'Record again' : 'Enter my voice', 'btn btn-secondary btn-sm', () => dasu())));
    if (!o.juni.length) list.append(kara(o.kazu ? 'No likes yet for this period. Go and listen!' : 'No voices yet. Be the first!'));
    o.juni.forEach((v, i) => {
      const e = osu('', 'rank-item' + (v.ore ? ' highlight' : ''), () => kiku(o.juni.slice(i)));
      const n = el('div', { className: 'rank-num' + (i < 3 ? ' top' + (i + 1) : ''), textContent: i + 1 });
      e.append(n, el('div', { className: 'rank-na' }, el('b', { textContent: v.na }), el('small', { textContent: ch(v.c) || `Lv.${v.lv}` })), el('div', { className: 'rank-ten', textContent: `Likes: ${v.ten}` }));
      e.setAttribute('aria-label', `#${i + 1} ${v.na}. Likes: ${v.ten}. Press to listen`);
      list.append(e);
    });
    if (o.ore) list.append(el('div', { className: 'card ii-ore' },
      el('div', { textContent: o.ore.kakusu ? 'Your voice: hidden for now, because someone reported it' : `Your voice · Likes: ${o.ore.ten} · Plays: ${o.ore.kiki}` }),
      el('div', { className: 'ii-row' }, osu('Listen', 'btn btn-secondary btn-sm', () => kiku([{ ...o.ore, ore: true }])), osu('Delete', 'btn btn-secondary btn-sm', () => C().choice('Delete your voice?', 'The recording and its likes will be gone.', [
        { label: 'Delete', cls: 'btn-danger', fn: async () => { C().toast(await kesu() ? 'Your voice has been deleted' : 'Can’t delete it right now. Please wait a little and try again'); C().juniKaku(); } }, { label: 'Not now', cls: 'btn-secondary' }])))));
  }
  return Object.freeze({ dasu, kiku, kesu, egaku, totonoeru });
})();
