/* 伝説の剣：戦いモード「何人抜き」（足し物。外すと本体に残した前の戦いモードで動く）
   敵は1人ずつ。ためてから打ってくるので、輪が重なる時に「守り」で弾く。体に走る光の線に沿って斬ると大きく効く。
   気がたまったら、奥義の札を押すか、覚えた技の名を叫ぶ。負けるまでに何人抜いたかを競う。
   本体から借りる物は全部 window.KenCore の中。本体の中の変数には触らない。 */
window.KenTatakai = (() => {
  'use strict';
  // e=絵 haba=体の幅（背の高さを1とした割合） se=背の高さ（画面の高さの割合） ma=次に打つまで tame=ためる長さ ren=続けて打つ数
  const TEKI = [
    { na: 'ならず者', e: 'narazu_1', ba: 'outskirts', se: .60, haba: .24, ma: 2300, tame: 1050, ren: 1 },
    { na: '大猪', e: 'boar', ba: 'road', se: .40, haba: .52, ma: 2100, tame: 1000, ren: 1 },
    { na: '角の小鬼', e: 'goblin', ba: 'forest', se: .54, haba: .28, ma: 2000, tame: 950, ren: 1 },
    { na: '白狼', e: 'wolf', ba: 'snow', se: .37, haba: .60, ma: 1700, tame: 820, ren: 2 },
    { na: '双盾の闘士', e: 'arena', ba: 'arena', se: .62, haba: .34, ma: 1900, tame: 950, ren: 2, nushi: true },
    { na: '歩く大樹', e: 'treant', ba: 'forest', se: .64, haba: .32, ma: 2100, tame: 1050, ren: 1 },
    { na: '鎧ガニ', e: 'crab', ba: 'port', se: .38, haba: .60, ma: 1800, tame: 900, ren: 2 },
    { na: '船幽霊', e: 'ghost', ba: 'ghost', se: .58, haba: .26, ma: 1600, tame: 850, ren: 1 },
    { na: '石の巨兵', e: 'golem', ba: 'desert', se: .66, haba: .30, ma: 2200, tame: 1100, ren: 1 },
    { na: '漆黒の門番', e: 'gatekeeper', ba: 'gate', se: .64, haba: .27, ma: 1600, tame: 850, ren: 2, nushi: true },
    { na: '鎧武者', e: 'hei', ba: 'field', se: .61, haba: .26, ma: 1600, tame: 820, ren: 2 },
    { na: '氷の剣士', e: 'setsuna', ba: 'snow', se: .62, haba: .26, ma: 1400, tame: 760, ren: 2 },
    { na: '影の刺客', e: 'nox', ba: 'ruins', se: .58, haba: .22, ma: 1250, tame: 700, ren: 3 },
    { na: '虚無の古龍', e: 'voiddragon', ba: 'sky', se: .46, haba: .62, ma: 1700, tame: 900, ren: 2 },
    { na: '魔王', e: 'demonlord', ba: 'throne', se: .68, haba: .32, ma: 1450, tame: 780, ren: 3, nushi: true }
  ];
  const lim = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const erabu = a => Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a || '';
  const $ = id => document.getElementById(id);
  let C, S = null, raf = 0, el = null, tsunagu = false;

  function kumi() {                               // 画面の部品を1回だけ足す
    if (el) return;
    const st = document.createElement('style');
    st.textContent = `
#battle-arena { overflow: clip; background-image: linear-gradient(180deg, rgba(7,10,22,.05), rgba(7,10,22,.32)), var(--ba, url('haikei/outskirts.webp?1')); }
#battle-arena .battle-slash-guide { display: none; }
.tt-koe { position: absolute; left: 14px; right: 14px; top: 12px; z-index: 6; text-align: center; font-size: 16px; line-height: 1.5; color: #fff6df; text-shadow: 0 1px 4px #000, 0 0 3px #000; pointer-events: none; transition: opacity .25s; }
.tt-na { position: absolute; left: 0; right: 0; top: 34%; z-index: 6; text-align: center; pointer-events: none; opacity: 0; color: #fff6df; text-shadow: 0 3px 12px #000, 0 0 3px #000; }
.tt-na b { display: block; font-family: var(--fude); font-weight: 400; font-size: 46px; line-height: 1.1; } .tt-na span { font-size: 15px; letter-spacing: .2em; color: #f0c878; }
.tt-na.deru { animation: tt-na 1.15s ease-out; } @keyframes tt-na { 0% { opacity: 0; transform: scale(1.7); } 16% { opacity: 1; transform: none; } 76% { opacity: 1; } 100% { opacity: 0; } }
.tt-ougi { position: absolute; right: 14px; bottom: 20px; z-index: 10; width: 74px; min-height: 126px; border: 0; padding: 20px 0 10px; cursor: pointer; touch-action: none; color: #24150a; background: url('sozai/kifuda.webp?1') center / 100% 100%; filter: brightness(.5); display: flex; align-items: center; justify-content: center; }
.tt-ougi b { writing-mode: vertical-rl; font-family: var(--fude); font-weight: 400; font-size: 22px; line-height: 1; } .tt-ougi.michi { filter: drop-shadow(0 4px 5px rgba(0,0,0,.6)); animation: tt-ougi .9s ease-in-out infinite; } @keyframes tt-ougi { 50% { transform: translateY(-6px); } }
.tt-ki { position: absolute; right: 14px; bottom: 10px; z-index: 10; width: 74px; height: 6px; background: rgba(0,0,0,.6); } .tt-ki i { display: block; height: 100%; width: 0; background: #e0a83c; transition: width .15s; }
.tt-ougi:not(.michi), .tt-ki { pointer-events: none; }
.tt-wa { position: absolute; left: 50%; top: 50%; width: 116px; height: 116px; margin: -58px 0 0 -58px; border: 4px solid #ffd76a; border-radius: 50%; pointer-events: none; opacity: 0; }
.tt-kekka { position: absolute; left: 14px; right: 14px; top: 50%; transform: translateY(-50%); z-index: 20; padding: 24px 18px 20px; text-align: center; animation: tt-kekka .3s ease-out; } @keyframes tt-kekka { from { opacity: 0; transform: translateY(-42%); } }
.tt-kekka .kazu { font-family: var(--fude); font-size: 66px; line-height: 1.1; color: #9c2f1c; } .tt-kekka .kazu small { font-size: 27px; margin-left: 6px; } .tt-kekka p { margin: 8px 0; font-size: 15px; line-height: 1.6; } .tt-kekka .jiko { display: inline-block; padding: 1px 9px; background: #9c2f1c; color: #fff3d6; font-weight: 700; }
.tt-kekka .btn { margin-top: 10px; }
@media (prefers-reduced-motion: reduce) { .tt-ougi.michi { animation: none; } }`;
    document.head.append(st);
    const arena = $('battle-arena'), put = (tag, cls, html = '') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; arena.append(n); return n; };
    el = { arena, cv: $('battle-canvas'), mamori: $('btn-battle-guard'), koe: put('div', 'tt-koe'), na: put('div', 'tt-na', '<span></span><b></b>'), ougi: put('button', 'tt-ougi', '<b></b>'), ki: put('div', 'tt-ki', '<i></i>') };
    el.ougi.type = 'button'; el.ougi.id = 'btn-battle-ougi';
    el.wa = document.createElement('div'); el.wa.className = 'tt-wa'; el.mamori.append(el.wa);
    el.mamori.lastElementChild.previousElementSibling.textContent = '輪が重なる時';
  }

  function tsunageru() {                          // 指の受け口も1回だけ
    if (tsunagu) return;
    tsunagu = true;
    const pos = ev => { const r = el.cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top, at: performance.now() }; };
    el.cv.addEventListener('pointerdown', ev => {
      if (!S || S.owari || S.yubi !== null) return;
      ev.preventDefault(); el.cv.setPointerCapture(ev.pointerId);
      S.yubi = ev.pointerId; S.sen = [pos(ev)]; S.atatta = false; S.saki = S.sen[0];
    });
    el.cv.addEventListener('pointermove', ev => {
      if (!S || S.yubi !== ev.pointerId) return;
      ev.preventDefault();
      const p = pos(ev), a = S.sen.at(-1), L = Math.hypot(p.x - a.x, p.y - a.y);
      S.sen.push(p); S.saki = p;
      if (L > 14 && p.at - S.furiAt > 260) { S.furiAt = p.at; C.sfx.furu(Math.min(1.5, L / 30)); }
      kiruKa(a, p);
    });
    const hanasu = ev => { if (S && S.yubi === ev.pointerId) { S.yubi = null; if (S.sen.length > 1) S.ato.push(S.sen); S.sen = []; } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.cv.addEventListener(n, hanasu);
    const osu = ev => { ev.preventDefault(); if (!S || S.owari) return; S.mamoru = true; S.osuAt = S.t - S.oshita < 450 ? -1e9 : S.t; S.oshita = S.t;   /* 連打では弾けない（受けるだけ） */ el.mamori.classList.add('guarding'); };
    const yameru = () => { if (S) S.mamoru = false; el.mamori.classList.remove('guarding'); };
    el.mamori.addEventListener('pointerdown', osu);
    for (const n of ['pointerup', 'pointerleave', 'pointercancel']) el.mamori.addEventListener(n, yameru);
    el.ougi.addEventListener('pointerdown', ev => { ev.preventDefault(); if (S) ougi(C.waza()); });
  }

  /* ---- 始まりと終わり ---- */
  function hajime() {
    C = window.KenCore;
    kumi(); tsunageru();
    yameruMae();
    const w = Math.max(280, el.arena.clientWidth), h = Math.max(320, el.arena.clientHeight), d = Math.min(window.devicePixelRatio || 1, 2);
    el.cv.width = w * d; el.cv.height = h * d;
    const ctx = el.cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
    S = { ctx, w, h, t: 0, mae: performance.now(), hayasa: 1, tomeru: 0, n: 0, hp: 100, ki: 25, ren: 0, saiRen: 0, keiken: 0, okane: 0, yubi: null, sen: [], ato: [], saki: { x: w * .72, y: h * .6 }, furiAt: 0, osuAt: -1e9, oshita: -1e9, yoyaku: null, junbi: false, mamoru: false,
      ji: [], hibana: [], yure: 0, aka: 0, colors: C.colors(), owari: false, teki: null, kimeru: null, tsume: null, atari: null };
    $('btn-battle-restart').style.display = 'none'; $('btn-battle-exit').textContent = '撤退する';
    tsugiNoTeki();
    kiku();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(kurikaesu);
  }
  function kiku() {
    if (!S || S.owari || C.kokoro()) return;
    const s = S;
    s.kikiBase = 0;                               // 聞き直しは最初の字から
    // マイクの許可の窓が出ている間は、戦いを始めない
    const kimatta = () => { if (s.junbi) { s.junbi = false; if (S === s) iu('', 0); } };
    navigator.permissions?.query({ name: 'microphone' }).then(p => {
      if (p.state !== 'prompt' || S !== s) return;
      s.junbi = true; iu('マイクの許可を選ぶと始まります', 20000); setTimeout(kimatta, 20000);
    }).catch(() => {});
    C.kiku(txt => {
      if (S !== s || s.owari) return;
      if (s.ki < 100) { s.kikiBase = txt.length; return; }
      const k = C.koeNoWaza(txt, s.kikiBase);
      if (!k) return;
      s.kikiBase = k.owari;
      if (s.teki.phase === 'taore') s.yoyaku = k.sk; else ougi(k.sk);   // 倒れている間に届いた声は、次の敵に出す
    }, st => { if (st !== '声の準備中…') kimatta(); });
  }
  function yameruMae() { document.querySelectorAll('.tt-kekka').forEach(n => n.remove()); S?.kimeru?.owaru(); el.koe.textContent = ''; }
  function tomaru(suteru) {                       // 途中で離れても、抜いた分は残す（記録を消す時だけ捨てる）
    cancelAnimationFrame(raf); raf = 0;
    if (!S) return;
    if (!suteru && !S.owari && S.n) C.kiroku({ nuki: S.n, keiken: S.keiken, okane: S.okane });
    yameruMae(); S = null; C.kikuYame();
  }

  function tsugiNoTeki() {
    const n = S.n, moto = TEKI[n % TEKI.length], shuu = Math.floor(n / TEKI.length);
    const hp = Math.round(150 * 1.115 ** n * (moto.nushi ? 1.7 : 1)), haya = Math.max(.62, 1 - n * .012);
    S.teki = { ...moto, na: (shuu ? ['', '真・', '極・', '神・'][Math.min(3, shuu)] : '') + moto.na, hp, max: hp, atk: Math.min(60, Math.round(14 * 1.05 ** n)), ma: moto.ma * haya, tame: moto.tame * haya, phase: 'matsu', at: S.t, long: 0, deru: S.t, tsugi: S.t + (n ? 500 : 900), nokori: 0, sen: null, senAt: S.t + 900, itta: 0, hitAt: -1e9, hitX: 0, hitY: 0 };
    el.arena.style.setProperty('--ba', `url('haikei/${moto.ba}.webp?1')`);
    C.saki(TEKI[(n + 1) % TEKI.length].e, TEKI[(n + 1) % TEKI.length].ba);
    el.na.querySelector('span').textContent = moto.nushi ? '強敵' : `${n + 1}人目`; el.na.querySelector('b').textContent = S.teki.na;
    el.na.classList.remove('deru'); void el.na.offsetWidth; el.na.classList.add('deru');
    if (moto.nushi) C.sfx.kizashi();
    hud();
  }
  function hud() {
    const t = S.teki, pc = (a, b) => `${Math.max(0, a / b * 100)}%`;
    $('bt-player-hp-txt').textContent = `${Math.max(0, Math.round(S.hp))}/100`; $('bt-player-hp-bar').style.width = pc(S.hp, 100);
    $('bt-enemy-name').textContent = t.na; $('bt-enemy-hp-txt').textContent = `${Math.max(0, t.hp).toLocaleString()}`; $('bt-enemy-hp-bar').style.width = pc(t.hp, t.max);
    $('bt-wave').textContent = `${S.n}人抜き`; $('bt-status').textContent = S.ren >= 2 ? `${S.ren}連` : '光る線に沿って斬れ';
    el.ki.firstElementChild.style.width = pc(S.ki, 100);
    const michi = S.ki >= 100;
    if (michi !== el.ougi.classList.contains('michi')) { el.ougi.classList.toggle('michi', michi); if (michi) C.sfx.hikari(); }
    const wz = C.waza().name; el.ougi.firstElementChild.textContent = wz; el.ougi.firstElementChild.style.fontSize = `${Math.min(22, Math.floor(100 / [...wz].length))}px`;
  }
  let koeTimer = 0;
  function iu(ji, ms = 2200) { if (!ji && ms) return; el.koe.textContent = ji; el.koe.style.opacity = 1; clearTimeout(koeTimer); koeTimer = setTimeout(() => { el.koe.style.opacity = 0; }, ms); }
  const serifu = bamen => erabu(window.KEN_KOTOBA?.serifu?.teki?.[S.teki.e.split('_')[0]]?.[bamen]);
  const kaku = (text, x, y, iro, size = 24, more = {}) => S.ji.push({ text, x, y, iro, size, life: 1, ...more });
  function hibana(x, y, n, ang = 0, iro = '#fff6d0') { for (let i = 0; i < n; i++) { const a = ang + (Math.random() - .5) * 1.7, v = 3 + Math.random() * 8; S.hibana.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, size: 1.6 + Math.random() * 3, life: 1, color: i % 3 ? '#fff6d0' : iro }); } }

  /* ---- 斬る ---- */
  const karada = () => { const t = S.teki, H = S.h * t.se, ashi = S.h * .82; return { cx: S.w / 2, cy: ashi - H * .52, rx: Math.max(34, H * t.haba), ry: H * .47, H, ashi }; };
  function kiruKa(a, b) {
    const t = S.teki;
    if (S.atatta || !t || t.phase === 'taore' || S.kimeru || S.t - t.deru < 420) return;
    const k = karada(), dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
    if (L2 < 9) return;
    const u = lim(((k.cx - a.x) * dx + (k.cy - a.y) * dy) / L2), px = a.x + dx * u, py = a.y + dy * u;
    if (((px - k.cx) / (k.rx + 12)) ** 2 + ((py - k.cy) / (k.ry + 8)) ** 2 > 1) return;
    // 短くこするだけ・間の無い続け斬りは数えない（線が 48 に届いた所で当たる）
    if (S.t - t.hitAt < 160 || S.sen.reduce((n, q, i) => i ? n + Math.hypot(q.x - S.sen[i - 1].x, q.y - S.sen[i - 1].y) : 0, 0) < 48) return;
    S.atatta = true;
    const st = S.sen, s0 = st[Math.max(0, st.length - 7)], ang = Math.atan2(b.y - s0.y, b.x - s0.x), hayasa = Math.hypot(b.x - s0.x, b.y - s0.y) / Math.max(12, b.at - s0.at);
    const eq = C.eq(), hirumi = t.phase === 'hirumi';
    // 光る線に沿った向き（逆向きでもよい）なら大きく効く
    const sotta = t.sen !== null && S.t >= t.senAt && Math.abs(Math.sin(ang - t.sen)) < .42;
    S.ren += 1; S.saiRen = Math.max(S.saiRen, S.ren);
    const dmg = Math.max(1, Math.round((14 + C.save().lv * 1.5) * eq * (.72 + .4 * lim(hayasa / 1.1)) * (sotta ? 1.7 : 1) * (hirumi ? 2 : 1) * (1 + Math.min(.5, S.ren * .02)) * (.94 + Math.random() * .12)));
    S.ki = Math.min(100, S.ki + (sotta ? 11 : 6));
    t.hitAt = S.t; t.hitX = Math.cos(ang); t.hitY = Math.sin(ang);
    S.atari = { x: px, y: py, angle: ang, at: performance.now() };
    S.tomeru = performance.now() + (sotta || hirumi ? 85 : 45); S.yure = Math.min(14, S.yure + (sotta ? 9 : 5));
    C.sfx.zuba(sotta || hirumi); C.furueru(sotta ? 35 : 18);
    hibana(px, py, sotta ? 22 : 11, ang, S.colors[0]);
    kaku(dmg.toLocaleString(), k.cx + (Math.random() - .5) * k.rx, k.cy - k.ry * .35 - Math.random() * 26, sotta ? '#ffd23f' : '#fff6e0', sotta ? 40 : hirumi ? 34 : 27);
    const tome = t.hp <= dmg;   // とどめの時は「一本」だけを大きく見せる
    if (sotta) { if (!tome) kaku('見切った', px, py + 34, '#ffe9a6', 20); t.sen = null; t.senAt = S.t + 520; }
    // ための前半に見切ると、出ばなをくじける
    if (sotta && !tome && t.phase === 'tame' && S.t - t.at < t.long * .6) { kaku('くじいた', k.cx, k.cy - k.ry - 4, '#9fe0ff', 26); hirumaseru(1100); }
    ataeru(dmg, ang);
  }
  function ataeru(dmg, ang) {
    const t = S.teki;
    t.hp -= dmg;
    if (t.hp <= 0) return taosu(ang);
    const w = t.hp < t.max / 4 ? 2 : t.hp < t.max / 2 ? 1 : 0;
    if (w > t.itta) { t.itta = w; iu(serifu(w === 2 ? 'tsuyoi' : 'hanbun')); }
    hud();
  }
  function hirumaseru(ms) { const t = S.teki; t.phase = 'hirumi'; t.at = S.t; t.long = ms; t.nokori = 0; t.tsugi = S.t + ms + t.ma * .7; }
  function taosu(ang) {
    const t = S.teki;
    t.hp = 0; t.phase = 'taore'; t.at = S.t; t.long = 900; t.ang = ang;
    S.n += 1; S.hayasa = .28; S.modosu = performance.now() + 420;
    C.sfx.boom(t.nushi); if (t.nushi) C.sfx.kachi(false);
    C.furueru([50, 30, 90]);
    const k = karada(); hibana(k.cx, k.cy, 40, ang, S.colors[0]);
    kaku(t.nushi ? '討ち取った' : '一本', k.cx, k.cy - 10, '#fff', t.nushi ? 52 : 58, { sumi: true, osoi: true });
    iu(serifu('maketa'), 1500);
    S.hp = Math.min(100, S.hp + (t.nushi ? 24 : 12)); S.keiken += 30 + S.n * 6; S.okane += t.nushi ? 40 : 10;
    S.kaeru = S.t + 1050;
    hud();
  }

  /* ---- 守る ---- */
  const UCHI = 340, ATARU = 115;                  // 踏み込みの長さと、その中で刃が届く時
  const todoku = () => { const t = S.teki; return t.phase === 'tame' ? t.at + t.long + ATARU : t.phase === 'uchi' ? t.at + ATARU : Infinity; };
  function semeru() {
    const t = S.teki;
    if (t.phase === 'matsu' && S.t >= t.tsugi) { t.phase = 'tame'; t.at = S.t; t.long = t.tame; t.nokori = 1 + Math.floor(Math.random() * t.ren); C.sfx.kizashi(); }
    else if (t.phase === 'tame' && S.t >= t.at + t.long) { t.at += t.long; t.phase = 'uchi'; t.long = UCHI; t.uketa = false; C.sfx.furu(1.3); S.tsume = { at: S.t, long: 300 }; }
    else if (t.phase === 'uchi') {
      if (!t.uketa && S.t >= t.at + ATARU + 60) {  // 押すのが少し遅れても間に合う
        t.uketa = true;
        const sa = t.at + ATARU - S.osuAt;
        if (sa <= 250 && sa >= -60) return hajiku();
        if (S.mamoru) { S.hp -= Math.ceil(t.atk * .3); S.ren = 0; C.sfx.uke(); kaku('受けた', S.w * .3, S.h * .68, '#cfe6ff', 24); S.yure = 5; }
        else { S.hp -= t.atk; S.ren = 0; S.aka = 1; S.yure = 13; C.sfx.uke(); C.furueru(60); kaku(`-${t.atk}`, S.w / 2, S.h * .7, '#ff8a6b', 36); }
        hud();
        if (S.hp <= 0) return makeru();
      }
      if (S.t >= t.at + t.long) {
        t.nokori -= 1;
        if (t.nokori > 0) { t.phase = 'tame'; t.at = S.t; t.long = Math.max(430, t.tame * .55); C.sfx.kizashi(); }
        else { t.phase = 'matsu'; t.at = S.t; t.tsugi = S.t + t.ma * (.8 + Math.random() * .4); }
      }
    } else if (t.phase === 'hirumi' && S.t >= t.at + t.long) { t.phase = 'matsu'; t.at = S.t; }
    if (t.sen === null && S.t >= t.senAt && t.phase !== 'taore') t.sen = [Math.PI / 2, 0, Math.PI * .75, Math.PI * .25][Math.floor(Math.random() * 4)];
  }
  function hajiku() {
    const k = karada();
    C.sfx.hajiki(); C.furueru(35);
    S.ki = Math.min(100, S.ki + 28); S.yure = 9; S.tomeru = performance.now() + 110; S.tsume = null; S.ren += 1;
    kaku('弾いた', k.cx, k.cy - k.ry * .7, '#ffd23f', 44, { sumi: true });
    hibana(k.cx, k.cy, 26, -Math.PI / 2, '#ffe9a6');
    hirumaseru(1700); hud();
  }

  /* ---- 奥義 ---- */
  function ougi(sk) {
    const t = S.teki;
    if (S.owari || S.ki < 100 || S.kimeru || t.phase === 'taore' || !sk) return;
    S.ki = 0; S.hayasa = 0; S.yubi = null; S.sen = [];
    const ang = C.muki(sk.shape);
    S.kimeru = C.kime(el.arena, sk, ang) || { owaru() {} };
    C.sfx.nuketa();
    const s = S;
    setTimeout(() => {
      if (S !== s || s.owari || !s.kimeru) return;
      S.kimeru.owaru(); S.kimeru = null; S.hayasa = 1;
      const k = karada(), now = performance.now(), sen = C.katachi(S.w, S.h, sk.shape, k.cy);
      sen.forEach((p, i) => S.ato.push(p.map((q, j) => ({ ...q, at: now + i * 90 + j / p.length * 70 }))));
      const dmg = Math.round((14 + C.save().lv * 1.5) * C.eq() * (4.2 + sk.power / 42) * (t.phase === 'hirumi' ? 1.5 : 1));
      C.sfx.kiru(true); C.furueru([60, 30, 120]);
      S.yure = 20; S.shiro = 1; t.hitAt = S.t; t.hitX = Math.cos(ang); t.hitY = Math.sin(ang); S.ren += 1;
      hibana(k.cx, k.cy, 46, ang, S.colors[0]);
      kaku(dmg.toLocaleString(), k.cx, k.cy - k.ry * .5, '#ffd23f', 54, { osoi: true });
      hirumaseru(900); ataeru(dmg, ang);
    }, 900);
    hud();
  }

  function yameru() {                             // 撤退：抜いた数があれば結果を見せる
    if (!S || S.owari || !S.n) return false;
    makeru(true);
    return true;
  }
  function makeru(tettai) {
    S.owari = true; S.yubi = null; S.sen = []; S.hayasa = .5; S.kimeru?.owaru(); S.kimeru = null;
    if (!tettai) S.hp = 0;
    C.kikuYame(); if (!tettai) C.sfx.dame(); hud();
    const n = S.n, r = C.kiroku({ nuki: n, keiken: S.keiken, okane: S.okane }), s = S;
    setTimeout(() => {
      if (S !== s) return;
      const box = document.createElement('div'), ka = erabu(window.KEN_KOTOBA?.serifu?.hantei?.[n >= 15 ? 'goku' : n >= 8 ? 'ryou' : n >= 3 ? 'ka' : 'shugyou']);
      box.className = 'tt-kekka kami';
      box.innerHTML = `<div class="kazu">${n}<small>人抜き</small></div>${r.jiko ? '<span class="jiko">自己最高</span>' : `<p>自己最高 ${r.sai}人</p>`}<p>最も続いた斬り ${S.saiRen}連　経験 +${S.keiken}　${S.okane} G</p>${r.waza ? `<p>${r.waza}</p>` : ''}${ka ? `<p>源蔵「${ka.replace(/[「」]/g, '')}」</p>` : ''}<button type="button" class="moji-osu" id="bt-zenkoku" hidden></button>`;
      const b = document.createElement('button'); b.className = 'btn btn-block'; b.id = 'btn-tt-mouichido'; b.textContent = 'もう一度挑む'; b.addEventListener('click', () => { C.sfx.osu(); hajime(); });
      box.append(b);
      if (window.KenFuda) { const f = document.createElement('button'); f.className = 'btn btn-secondary btn-block btn-sm'; f.textContent = '札にして残す'; f.addEventListener('click', () => { C.sfx.osu(); KenFuda.miseru({ ten: n, tan: '人抜き', midashi: '何人抜き', ken: 'hero', ba: s.teki.ba, bun: `最も続いた斬り ${s.saiRen}連`, sub: `${C.getRankByLv(C.save().lv)}　Lv.${C.save().lv}` }); }); box.append(f); }
      el.arena.append(box); $('btn-battle-exit').textContent = 'ホームへ戻る';
      if (n) window.KenJuni?.kekka(box.querySelector('#bt-zenkoku'), { shu: 'nuki', nuki: n, koe: !C.kokoro() });
    }, tettai ? 250 : 1100);
  }

  /* ---- 1コマ ---- */
  function kurikaesu(now) {
    if (!S || C.scene() !== 'scene-battle') return;
    const dt = Math.min(60, now - S.mae); S.mae = now;
    if (S.modosu && now >= S.modosu) { S.hayasa = 1; S.modosu = 0; }
    const tomari = now < S.tomeru;
    if (S.teishi || S.junbi) { raf = requestAnimationFrame(kurikaesu); return; }
    if (!tomari) S.t += dt * S.hayasa;
    if (!S.owari && !S.kimeru) { semeru(); if (S && S.kaeru && S.t >= S.kaeru) { S.kaeru = 0; tsugiNoTeki(); }
      if (S && S.yoyaku && S.teki.phase !== 'taore' && S.t - S.teki.deru > 420) { const sk = S.yoyaku; S.yoyaku = null; ougi(sk); } }
    egaku(now, dt / 16.667 * (tomari ? 0 : S.hayasa));
    raf = requestAnimationFrame(kurikaesu);
  }
  function egaku(now, k) {
    const { ctx, w, h } = S, t = S.teki, U = window.KenUgoki, b = karada();
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (S.yure > .3) { ctx.translate((Math.random() - .5) * S.yure, (Math.random() - .5) * S.yure); S.yure *= .84 ** Math.max(k, .3); }
    // 足もとの影
    ctx.save(); ctx.globalAlpha = .4 * (t.phase === 'taore' ? 1 - lim((S.t - t.at) / t.long) : 1); ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.ellipse(b.cx, b.ashi, b.rx * 1.05, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const deru = lim((S.t - t.deru) / 420), p = lim((S.t - t.at) / (t.long || 1));
    if (U && t.phase === 'taore' && U.kuse(t.e).wareru) U.wakare(ctx, C, t.e, b.cx, b.ashi - b.H / 2, b.H, t.ang || 0, p);
    else if (U) { const o = U.pose(S.t, { kind: t.e, phase: t.phase, at: t.at, long: t.long, hitAt: t.hitAt, hitX: t.hitX, hitY: t.hitY }); o.x += (1 - deru) ** 3 * .9; U.egaku(ctx, C, t.e, b.cx, b.ashi, b.H, o, deru); }
    else C.drawHito(ctx, t.e, b.cx, b.ashi, b.H);
    // 斬るとよく効く線
    if (t.sen !== null && t.phase !== 'taore' && !S.owari && deru === 1) {
      const e = lim((S.t - t.senAt) / 160), L = Math.min(b.H * .42, w * .38) * e, pul = .72 + .28 * Math.sin(S.t / 130);
      ctx.save(); ctx.translate(b.cx, b.cy); ctx.rotate(t.sen); ctx.globalCompositeOperation = 'lighter';
      for (const [W, iro, al] of [[9, S.colors[0], .5], [3, '#fff', .95]]) { ctx.globalAlpha = al * pul; ctx.fillStyle = iro; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, -W); ctx.lineTo(L, 0); ctx.lineTo(0, W); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    // ためている間：目の光と、守りの輪
    const nokoru = todoku() - S.t, zen = t.phase === 'tame' ? t.long + ATARU : 1;
    if (t.phase === 'tame' || (t.phase === 'uchi' && nokoru > 0)) {
      const q = lim(1 - nokoru / Math.max(zen, 400)), g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .38, w / 2, h / 2, Math.hypot(w, h) * .55);
      g.addColorStop(0, 'rgba(176,34,20,0)'); g.addColorStop(1, `rgba(176,34,20,${(.2 + .42 * q).toFixed(3)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      el.wa.style.opacity = 1; el.wa.style.transform = `scale(${(1 + .85 * lim(nokoru / 900)).toFixed(3)})`; el.wa.style.borderColor = nokoru < 250 ? '#fff' : '#ffd76a';
    } else el.wa.style.opacity = 0;
    if (S.tsume) { const q = (S.t - S.tsume.at) / S.tsume.long; if (q >= 1) S.tsume = null; else U?.tsume(ctx, w, h, q, t.e); }
    // 太刀筋と剣
    S.ato = S.ato.filter(s => now - s.at(-1).at < 260);
    C.drawSwordTrails(ctx, [S.sen, ...S.ato.filter(s => s[0].at <= now)], S.colors[0], now);
    C.drawSwordImpact(ctx, S.atari, S.colors[0], now);
    const kamae = { x: w * .7, y: h * .62 + Math.sin(S.t / 600) * 4 }, mato = S.yubi !== null ? S.saki : kamae;
    S.ken ??= { ...kamae }; const kk = 1 - (S.yubi !== null ? .3 : .85) ** Math.max(k, .4); S.ken.x += (mato.x - S.ken.x) * kk; S.ken.y += (mato.y - S.ken.y) * kk;
    if (!S.owari) C.drawHeldSword(ctx, w, h, S.ken, S.colors, { alpha: S.yubi !== null ? 1 : .55 });
    S.hibana = S.hibana.filter(q => (q.life -= .028 * k) > 0); for (const q of S.hibana) { q.x += q.vx * k; q.y += q.vy * k; q.vy += .16 * k; C.drawHibana(ctx, q); }
    ctx.restore();
    if (S.aka > .02) { ctx.fillStyle = `rgba(170,20,10,${(S.aka * .42).toFixed(3)})`; ctx.fillRect(0, 0, w, h); S.aka *= .9 ** k; }
    if (S.shiro > .02) { ctx.fillStyle = `rgba(255,250,230,${(S.shiro * .8).toFixed(3)})`; ctx.fillRect(0, 0, w, h); S.shiro *= .84 ** k; }
    if (S.owari) { ctx.fillStyle = 'rgba(5,6,12,.5)'; ctx.fillRect(0, 0, w, h); }
    S.ji = S.ji.filter(f => (f.life -= (f.osoi ? .013 : .024) * Math.max(k, .12)) > 0);
    for (const f of S.ji) {
      const s = 1 + .5 * lim((f.life - .88) / .12);
      ctx.save(); ctx.translate(f.x, f.y - (1 - f.life) * 34); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, f.life * 2.4);
      ctx.font = `${f.size}px KenFude, serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,4,.9)'; ctx.strokeText(f.text, 0, 0); ctx.fillStyle = f.iro; ctx.fillText(f.text, 0, 0); ctx.restore();
    }
  }

  return Object.freeze({ hajime, tomaru, yameru, kiku, tomeru: x => { if (S) { S.teishi = x; S.yubi = null; S.sen = []; } }, ima: () => S && { n: S.n, hp: S.hp, ki: S.ki, phase: S.teki.phase, sen: S.teki.sen, senOk: S.t >= S.teki.senAt, nokoru: todoku() - S.t, tekiHp: S.teki.hp, na: S.teki.na, owari: S.owari, ren: S.ren, ...karada() }, TEKI });
})();
