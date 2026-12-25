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
  const SHOUON = !navigator.audioSession && /iPhone|iPad/.test(navigator.userAgent) ? '聞こえない時は、端末の消音を外してください' : '';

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
    const box = hiraku('いい声で競う'), id = ++bun, ima = () => mado && id === bun;
    const dai = el('div', { className: 'ii-bun' }), yomi = el('div', { className: 'ii-yomi' }), cv = el('canvas'), si = el('div', { className: 'ii-sirase' }), ashi = el('div', { className: 'ii-ashi' }), waku = el('div', { className: 'ii-nami' }, cv);
    si.setAttribute('aria-live', 'polite');
    box.append(dai, yomi, waku, si, ashi);
    let z = null, ys = [];
    const iu = (t, aka) => { si.textContent = t; si.classList.toggle('aka', !!aka); };
    const kaku = () => { dai.textContent = `「${ch.text}」`; yomi.textContent = ch.ku || ch.kana; };
    const row = (...b) => el('div', { className: 'ii-row' }, ...b);
    const oku = (...k) => { ashi.textContent = ''; ashi.append(...k); };
    function mae(t = '押したら、すぐに唱えよう', aka = false) {
      z = null; ys = []; kaku(); nami(cv, []); iu(t, aka);
      oku(row(osu('唱えて録る', 'btn', hajime)), osu('ほかの詠唱にする', 'moji-osu', () => { ch = C().eishou.erabu(ch); mae(); }), row(osu('閉じる', 'btn btn-secondary btn-sm', tojiru)));
    }
    async function hajime(b) {
      b.disabled = true;
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return mae('この画面では声を録れません。Chrome か Safari で開いてください', true);
      iu('マイクの許可を選ぶと始まります');
      let r;
      try { r = await roku((v, t, on) => { if (!ima()) return; ys.push(v); nami(cv, ys.slice(-90).concat(Array(Math.max(0, 90 - ys.length)).fill(0))); iu(`${on ? '唱えている…' : '今だ、唱えよ！'}　${Math.max(0, Math.ceil(BYOU - t))}`); }); }
      catch (e) { if (ima()) deguchi('playback'); if (ima()) mae(/NotAllowed|Security/.test(e?.name) ? 'マイクが許されていません。端末の設定で許してから、もう一度' : 'マイクが使えません。ほかのアプリを閉じて、もう一度', true); return; }
      if (!ima()) { r.suteta = true; r.owari(); return; }
      rokuon = r;
      oku(row(osu('唱え終えた', 'btn', () => r.owari())));
      const k = await r.koe;
      if (rokuon === r) rokuon = null;
      if (!ima()) return;
      if (!k) return mae('声が聞こえませんでした。もう一度唱えよう', true);
      z = k; ato();
    }
    function ato() {
      const buf = koeBuf(z), y = yama(buf.getChannelData(0), 90), J = C().save().juni;
      const na = el('input', { type: 'text', maxLength: 10, placeholder: '名無しの剣士', autocomplete: 'off', value: J.na || '' });
      const kikuB = osu('聞いてみる', 'btn btn-secondary', () => { if (narashi) return tomeru(); if (narasu(buf, p => nami(cv, y, p), () => { kikuB.textContent = '聞いてみる'; nami(cv, y); })) kikuB.textContent = '止める'; });
      const dasuB = osu('この声で競う', 'btn', async () => {
        tomeru(); dasuB.disabled = kikuB.disabled = nao.disabled = true; iu('声を届けています…');
        const mae1 = S().dasita;
        J.na = na.value.trim(); S().dasita = 'okuri'; C().hozon();      // 返事の前に閉じても、後で消せるように印を付けておく
        const o = await hanasu({ shu: 'dasu', name: J.na, lv: C().save().lv, c: ch.id, oto: ji64(z), tameshi: C().tameshi || undefined });
        if (o.ok || o.code) { S().dasita = o.ok ? o.id || 'tameshi' : mae1; C().hozon(); }
        if (!ima()) return;
        if (o.ok) return sumi();
        dasuB.disabled = kikuB.disabled = nao.disabled = false;
        iu(o.code === 429 ? '今日はもう出せないか、混んでいます。時間をおいて、もう一度' : '届きませんでした。電波を確かめて、もう一度', true);
      });
      const nao = osu('録り直す', 'btn btn-secondary', () => { tomeru(); mae(); });
      nami(cv, y); iu(S().dasita ? '出すと、前の声と入れ替わります' : '聞いてから、出すか決めよう');
      oku(row(kikuB, nao), el('label', {}, '名前（10文字まで。本名は書かない）', na), row(dasuB),
        el('div', { style: 'margin-top:8px; font-size:13px;', textContent: '名前と声が、だれでも聞ける所に出ます。この端末からいつでも消せます。' }),
        el('details', {}, el('summary', { textContent: '詳しく' }), el('div', { textContent: '出せるのは、自分の声で唱えた詠唱だけです。ほかの人の声・曲・悪口・名前や住所は入れないでください。困る声は、知らせがあれば見えなくします。声は1人に1つで、1年たつと消えます。お子さんは、おうちの人に聞いてから出してください。消す時は、ランキングの「いい声」で「消す」を押します。端末の記録を消すと、自分では消せなくなります。その時は「声を送る」から、名前と詠唱を書いて知らせてください。' })));
    }
    function sumi() {
      C().sfx.kachi(); iu('');
      waku.append(el('div', { className: 'ii-in', textContent: '出陣' }));
      oku(el('div', { style: 'text-align:center; font-size:16px; margin:4px 0;', textContent: '声が並びました。ほかの声も聞いてみよう' }), row(osu('ほかの声を聞く', 'btn', () => kiku()), osu('閉じる', 'btn btn-secondary', tojiru)));
    }
    mae();
  }

  /* 1つずつ聞いて押す窓（声を並べて1つを選ばせる形にはしない＝特許部 12/25）。retsu＝先に聞く声の並び。無くなったら、まだあまり聞かれていない声を受け口からもらう */
  function kiku(retsu = []) {
    const box = hiraku('いい声を聞く'), id = ++bun, ima = () => mado && id === bun, naka = el('div');
    box.append(naka);
    retsu = [...retsu];
    let ban = 0;
    const kiita = k => { const l = S().kiita; if (!l.includes(k)) { l.push(k); l.splice(0, l.length - 300); C().hozon(); } };
    const owari = (t, ...b) => { naka.textContent = ''; naka.append(el('div', { style: 'padding:14px 0 4px; font-size:16px; text-align:center;', textContent: t }), el('div', { className: 'ii-row' }, ...b, osu('閉じる', 'btn btn-secondary', tojiru))); };
    async function tsugi() {
      const b = ++ban;
      tomeru();
      let v = retsu.shift();
      if (!v) {
        const o = await hanasu({ shu: 'tsugi', kiita: S().kiita });
        if (!ima() || b !== ban) return;
        if (!o.ok) return owari('今は声につながりません。少し待って、もう一度', osu('もう一度', 'btn', tsugi));
        v = o.koe;
      }
      if (!v) return owari('今ある声は、全部聞きました。自分の声も出してみよう', osu('自分の声を出す', 'btn', () => dasu()), ...(S().kiita.length ? [osu('もう一度聞く', 'btn btn-secondary', () => { S().kiita = []; C().hozon(); tsugi(); })] : []));
      miseru(v, b);
    }
    async function miseru(v, b) {
      const ok = () => ima() && b === ban, ch = C().eishou.id(v.c), cv = el('canvas'), waku = el('div', { className: 'ii-nami' }, cv), si = el('div', { className: 'ii-sirase', textContent: '声を取り寄せています…' });
      si.setAttribute('aria-live', 'polite');
      let buf = null, y = [], naru = false;
      const iu = (t, aka) => { si.textContent = t; si.classList.toggle('aka', !!aka); };
      const kikuB = osu('聞く', 'btn btn-secondary', () => { if (naru) return tomeru(); if (buf) hajime(); else yobu(); });
      const iiB = osu(v.ore ? '自分の声' : v.osita ? 'いい声を押した' : 'いい声！', 'btn', async () => {
        iiB.disabled = true;
        const o = await hanasu({ shu: 'ii', id: v.id });
        if (!ok()) return;
        if (o.wake) return iu('この声には、同じ所からもう押せません', true);
        if (!o.ok) { if (o.code === 400) kikinaosu(); else iiB.disabled = false; return iu(o.code === 400 ? 'もう一度聞いてから押そう' : '今は押せません。少し待って、もう一度', true); }
        v.osita = true; C().sfx.hajiki(); C().furueru(30); iiB.textContent = 'いい声を押した';
        waku.append(el('div', { className: 'ii-in', textContent: '美声' })); iu(`いい声 ${o.ten}人`);
      });
      iiB.disabled = true;
      const tsugiB = osu('次の声', 'btn btn-secondary', () => { if (buf) kiita(v.id); tsugi(); });
      const kikinaosu = () => { tomeru(); buf = null; kikuB.textContent = '聞く'; };      // 次の「聞く」で、受け口からもらい直す
      naka.textContent = '';
      naka.append(el('div', { className: 'ii-bun', textContent: ch ? `「${ch.text}」` : '詠唱' }), el('div', { className: 'ii-na' }, el('b', { textContent: v.na }), `　Lv.${v.lv} ${C().getRankByLv(v.lv)}`), waku, si,
        el('div', { className: 'ii-row' }, iiB), el('div', { className: 'ii-row' }, kikuB, tsugiB));
      if (!v.ore) naka.append(osu('困る声を知らせる', 'moji-osu', () => { tomeru(); C().choice('この声を知らせますか？', 'いやな言葉・ほかの人の声や曲・だれかの名前などが入っている時に押してください。', [
        { label: '知らせる', cls: 'btn-danger', fn: async () => { const o = await hanasu({ shu: 'shirase', id: v.id }); if (o.ok) { C().toast('知らせました。この声はもう流れません'); kiita(v.id); if (ok()) tsugi(); } else if (ok()) { if (o.code === 400) kikinaosu(); iu(o.code === 400 ? 'もう一度聞いてから知らせてください' : '今は知らせられません。少し待って、もう一度', true); } } },
        { label: 'やめておく', cls: 'btn-secondary' }]); }));
      naka.append(osu('閉じる', 'moji-osu', tojiru));
      nami(cv, []);
      function hajime() {
        const t0 = performance.now();
        naru = narasu(buf, p => { nami(cv, y, p); if (iiB.disabled && !v.ore && !v.osita && performance.now() - t0 > 1500) iiB.disabled = false; }, zenbu => { naru = false; kikuB.textContent = 'もう一度聞く'; if (zenbu) { kiita(v.id); if (!v.ore && !v.osita) iiB.disabled = false; } });
        if (naru) { kikuB.textContent = '止める'; iu(v.ore || v.osita ? SHOUON : SHOUON || '心が動いたら「いい声！」'); }
      }
      async function yobu() {
        kikuB.disabled = true; iu('声を取り寄せています…');
        try {
          const r = await fetch(C().api('iikoe/oto') + '?' + new URLSearchParams({ id: v.id, dare: C().dare() }), { cache: 'no-store', signal: AbortSignal.timeout?.(20000) });
          if (!r.ok) throw r.status;
          const ab = await r.arrayBuffer();
          buf = koeBuf(new Int16Array(ab, 44, (ab.byteLength - 44) >> 1)); y = yama(buf.getChannelData(0), 90);
        } catch (e) { if (ok()) { kikuB.disabled = false; iu(e === 400 ? 'この声は、もうありません' : '声が届きませんでした。もう一度押してください', true); if (e === 400) kiita(v.id); } return; }
        if (!ok()) return;
        kikuB.disabled = false;
        if (document.hidden) return iu('「聞く」を押すと鳴ります');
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
    list.append(kara('声を取り寄せています…'));
    const o = await hanasu(null, '?' + new URLSearchParams({ kikan, obi, dare: C().dare() }));
    if (id !== ban || C().scene() !== 'scene-ranking' || !C().iikoeMiteru()) return;
    list.textContent = '';
    if (!o.ok) return list.append(kara('今は声につながりません。少し待って、もう一度開いてください'));
    if (!!S().dasita !== !!o.ore) { S().dasita = o.ore ? o.ore.id : ''; C().hozon(); }
    list.append(el('div', { className: 'ii-osu' }, osu('声を聞く', 'btn btn-sm', () => kiku()), osu(o.ore ? '声を録り直す' : '自分の声を出す', 'btn btn-secondary btn-sm', () => dasu())));
    if (!o.juni.length) list.append(kara(o.kazu ? 'この期間に「いい声」をもらった声は、まだありません。聞いてみよう' : '声はまだ1つもありません。一番乗りをねらおう'));
    o.juni.forEach((v, i) => {
      const e = osu('', 'rank-item' + (v.ore ? ' highlight' : ''), () => kiku(o.juni.slice(i)));
      const n = el('div', { className: 'rank-num' + (i < 3 ? ' top' + (i + 1) : ''), textContent: i + 1 });
      e.append(n, el('div', { className: 'rank-na' }, el('b', { textContent: v.na }), el('small', { textContent: ch(v.c) || `Lv.${v.lv}` })), el('div', { className: 'rank-ten', textContent: `${v.ten}人` }));
      e.setAttribute('aria-label', `${i + 1}位 ${v.na} いい声 ${v.ten}人。押すと聞ける`);
      list.append(e);
    });
    if (o.ore) list.append(el('div', { className: 'card ii-ore' },
      el('div', { textContent: o.ore.kakusu ? '自分の声：知らせがあったので、いまは見えなくしています' : `自分の声：いい声 ${o.ore.ten}人・聞かれた ${o.ore.kiki}回` }),
      el('div', { className: 'ii-row' }, osu('聞く', 'btn btn-secondary btn-sm', () => kiku([{ ...o.ore, ore: true }])), osu('消す', 'btn btn-secondary btn-sm', () => C().choice('自分の声を消しますか？', '声も「いい声」の数も消えます。', [
        { label: '消す', cls: 'btn-danger', fn: async () => { C().toast(await kesu() ? '声を消しました' : '今は消せません。少し待って、もう一度'); C().juniKaku(); } }, { label: 'やめておく', cls: 'btn-secondary' }])))));
  }
  return Object.freeze({ dasu, kiku, kesu, egaku, totonoeru });
})();
