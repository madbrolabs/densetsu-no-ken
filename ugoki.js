/* 伝説の剣：敵の動きと、斬った時の見せ方（足し物。外しても本体は動く）
   絵は1枚のまま、息づかい・ため・踏み込み・のけぞり・倒れ方を、足もとを軸にした伸び縮みと傾きで見せる。
   全部「時刻」で動く。画面が1秒に60コマでも120コマでも同じ速さになる。
     pose(now, s)            今の姿勢を返す。長さは敵の背の高さを1とした割合
     css(pose, hgt)          <img> に付ける transform の字
     egaku(ctx, core, …)     キャンバスに姿勢つきで描く
     tsume(ctx, w, h, p, …)  敵の一撃が画面を走る絵
     wakare(ctx, core, …)    斬った線で二つに分かれて倒れる絵
     kime(box, o)            技名の決めの絵（斬った直後に暗転して技名が出る） */
window.KenUgoki = (() => {
  'use strict';
  const lim = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const deru = t => 1 - (1 - t) ** 3;                    // すっと出て止まる
  const PI = Math.PI;

  // kind → 動きの癖。uku=宙に浮く omosa=重いほど動きが小さい semete=攻め方 iro=一撃の色 wareru=倒れる時に二つに割れてよい物
  const KUSE = {
    boar: { omosa: 1.1, semete: 'tosshin', iro: '#ffb27a' }, wolf: { omosa: .8, semete: 'tobi', iro: '#d8ecff' },
    goblin: { omosa: .9, semete: 'furi', iro: '#ffcf7a' }, treant: { omosa: 1.4, semete: 'furi', iro: '#c7e08a', wareru: true },
    crab: { omosa: 1.2, semete: 'hasami', iro: '#ff9d80' }, ghost: { omosa: .6, uku: true, semete: 'furi', iro: '#9fe8dc' },
    arena: { omosa: 1.2, semete: 'tosshin', iro: '#ffd9a0' }, golem: { omosa: 1.6, semete: 'furi', iro: '#ffe0b0', wareru: true },
    gatekeeper: { omosa: 1.1, semete: 'furi', iro: '#ff7d6a', wareru: true }, setsuna: { omosa: .7, semete: 'furi', iro: '#cfe6ff' },
    nox: { omosa: .6, uku: true, semete: 'tobi', iro: '#c9a6ff' }, demonlord: { omosa: 1.3, semete: 'furi', iro: '#ff6a55' },
    voiddragon: { omosa: 1.3, uku: true, semete: 'tobi', iro: '#c3a2ff' }, hero_duel: { omosa: .8, semete: 'furi', iro: '#ffe9a6' },
    allen_tatakai: { omosa: .8, semete: 'furi', iro: '#ffe9a6' }, hei: { omosa: 1, semete: 'furi', iro: '#ffd0c0' },
    narazu_1: { omosa: 1, semete: 'furi', iro: '#ffcf9a' }, genzo_wakai: { omosa: .7, semete: 'furi', iro: '#ffffff' }
  };
  const FUTSUU = { omosa: 1, semete: 'furi', iro: '#ffe0c0' };
  const kuse = kind => KUSE[kind] || FUTSUU;

  /* s = { kind, phase:'matsu'|'tame'|'uchi'|'hirumi'|'taore', at:その姿勢に入った時刻, long:その姿勢の長さ(ms),
           hitAt:最後に斬られた時刻, hitX, hitY:斬られた向き(-1〜1) } */
  function pose(now, s) {
    const k = kuse(s.kind), karui = 1 / k.omosa;
    const t = now / 1000, p = s.long ? lim((now - (s.at || 0)) / s.long) : 0;
    const o = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, shiro: 0, alpha: 1 };
    // 息づかい
    const iki = Math.sin(t * 2.2);
    o.sy += .012 * iki; o.sx -= .006 * iki;
    o.x += .007 * Math.sin(t * .9) * karui; o.rot += .008 * Math.sin(t * .75) * karui;
    if (k.uku) { o.y += .022 * Math.sin(t * 1.6) - .012; o.rot += .018 * Math.sin(t * 1.1); }

    if (s.phase === 'tame') {                            // 引いて力をためる。終わりほど震える
      const e = deru(p);
      o.sx *= 1 - .05 * e; o.sy *= 1 - .07 * e; o.rot -= .075 * e * karui; o.x += .045 * e;
      o.x += .008 * p * p * Math.sin(now / 17);
    } else if (s.phase === 'uchi') {                     // 前へ踏み込んで、戻る
      const mae = p < .38 ? deru(p / .38) : 1 - deru((p - .38) / .62);
      const ooki = k.semete === 'tosshin' ? .42 : k.semete === 'tobi' ? .36 : .26;
      o.sx *= 1 + ooki * mae; o.sy *= 1 + ooki * mae;
      o.y += (k.semete === 'tobi' ? -.10 * Math.sin(p * PI) : 0) + .11 * mae;
      o.rot += (k.semete === 'furi' ? .13 : .04) * mae; o.x -= .05 * mae;
    } else if (s.phase === 'hirumi') {                   // のけぞってふらつく
      const e = 1 - p * .55;
      o.rot += (.13 + .035 * Math.sin(t * 7)) * e; o.x += .035 * e; o.sy *= 1 - .03 * e;
    } else if (s.phase === 'taore') {                    // ひざをつき、後ろへ倒れて消える
      const e = deru(lim(p * 1.25)), kie = lim((p - .55) / .45);
      o.rot += .34 * e * (s.hitX < 0 ? -1 : 1); o.y += .10 * e; o.sy *= 1 - .16 * e; o.alpha = 1 - kie;
    }
    // 斬られた瞬間の手応え
    const h = now - (s.hitAt || -1e9);
    if (h < 300) {
      const e = 1 - h / 300, yure = Math.sin(h / 21) * e;
      o.x += (.055 * (s.hitX || 0) * e + .014 * yure) * karui; o.y += .025 * (s.hitY || 0) * e * karui;
      o.sx *= 1 + .05 * e; o.sy *= 1 - .055 * e;
      o.shiro = h < 90 ? 1 : lim(1 - (h - 90) / 90);
    }
    return o;
  }

  const css = (o, hgt) => `translate(${(o.x * hgt).toFixed(1)}px,${(o.y * hgt).toFixed(1)}px) rotate(${o.rot.toFixed(4)}rad) scale(${o.sx.toFixed(4)},${o.sy.toFixed(4)})`;

  // core.drawHito で、足もと (x,y) に背の高さ hgt で描く
  function egaku(ctx, core, name, x, y, hgt, o, more = 1) {
    ctx.save();
    ctx.translate(x + o.x * hgt, y + o.y * hgt);
    ctx.rotate(o.rot); ctx.scale(o.sx, o.sy);
    ctx.globalAlpha = o.alpha * more;
    core.drawHito(ctx, name, 0, 0, hgt);
    if (o.shiro > .03) { ctx.globalAlpha = o.alpha * more * o.shiro * .85; core.drawHito(ctx, name, 0, 0, hgt, true); }
    ctx.restore();
  }

  // 敵の一撃。p は 0〜1。画面を斜めに走る三日月（突進・飛びかかりは正面からはじける線）
  function tsume(ctx, w, h, p, kind) {
    if (p <= 0 || p >= 1) return;
    const k = kuse(kind), sasu = deru(lim(p * 1.6)), kie = 1 - lim((p - .35) / .65);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (k.semete === 'furi' || k.semete === 'hasami') {
      for (const muki of k.semete === 'hasami' ? [1, -1] : [1]) {
        ctx.save();
        ctx.translate(w / 2, h * .5); ctx.scale(muki, 1); ctx.rotate(-.62);
        const R = Math.hypot(w, h) * .46, a0 = -PI * .62, a1 = a0 + PI * 1.05 * sasu, haba = 34 * kie;
        ctx.globalAlpha = .85 * kie; ctx.fillStyle = k.iro;
        ctx.beginPath(); ctx.arc(0, 0, R, a0, a1); ctx.arc(-haba * .5, haba * .4, Math.max(1, R - haba), a1, a0, true); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = kie; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, 0, R, a0 + .1, a1); ctx.arc(-haba * .14, haba * .12, Math.max(1, R - haba * .28), a1, a0 + .1, true); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.translate(w / 2, h * .5); ctx.strokeStyle = k.iro; ctx.lineCap = 'round';
      const R = Math.hypot(w, h) * .5;
      for (let i = 0; i < 22; i++) {
        const a = i * 2.399, uchi = R * (.22 + .5 * sasu), soto = R * (.42 + .7 * sasu);
        ctx.globalAlpha = kie * (.35 + .5 * ((i * 7) % 5) / 4); ctx.lineWidth = 2 + (i % 4) * 1.6;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * uchi, Math.sin(a) * uchi); ctx.lineTo(Math.cos(a) * soto, Math.sin(a) * soto); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 斬った線 ang で上下に分かれ、ずれて消える。p は 0〜1。(cx,cy) は絵の真ん中
  function wakare(ctx, core, name, cx, cy, hgt, ang, p) {
    const e = deru(p), kie = 1 - lim((p - .5) / .5), R = hgt * 1.6;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.globalAlpha = kie;
      ctx.translate(cx + Math.cos(ang) * s * hgt * .13 * e, cy + Math.sin(ang) * s * hgt * .13 * e + (s > 0 ? hgt * .05 * e : -hgt * .01 * e));
      ctx.rotate(s * .07 * e);
      ctx.save(); ctx.rotate(ang);
      ctx.beginPath(); ctx.rect(-R, s < 0 ? -R : 0, R * 2, R); ctx.restore(); ctx.clip();
      core.drawHito(ctx, name, 0, hgt / 2, hgt);
      ctx.restore();
    }
    if (p < .4) {                                        // 切り口の光
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - p / .4;
      ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = '#fff';
      const L = hgt * .8, W = 7 * (1 - p / .4);
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, -W); ctx.lineTo(L, 0); ctx.lineTo(0, W); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  /* 技名の決めの絵。box の中に1枚重ねる。戻り値 { nokosu(字), owaru() }
     o = { waza:技名, yomi:読み, ken:剣の絵の住所, hito:人の絵の住所, ang:斬った向き(ラジアン), iro:剣の色, warai:ハズレの時 } */
  let iPlaced = false;
  function kime(box, o) {
    if (!iPlaced) {
      iPlaced = true;
      const st = document.createElement('style');
      st.textContent = `
.kime { position:absolute; inset:0; z-index:14; overflow:hidden; pointer-events:none; background:rgba(7,8,14,.0); animation:kime-kura .16s ease-out forwards; }
@keyframes kime-kura { to { background:rgba(7,8,14,.74); } }
.kime-waku { position:absolute; left:0; right:0; top:50%; height:min(100%,360px); transform:translateY(-50%); }
.kime-obi { position:absolute; left:-20%; right:-20%; top:50%; height:38%; transform:translateY(-50%) rotate(-5deg) scaleY(0); background:linear-gradient(180deg,#0d1220,#1b2438 55%,#0d1220); border-top:2px solid var(--kime-iro); border-bottom:2px solid var(--kime-iro); animation:kime-obi .2s .05s cubic-bezier(.2,.9,.3,1) forwards; }
@keyframes kime-obi { to { transform:translateY(-50%) rotate(-5deg) scaleY(1); } }
.kime-mado { position:absolute; inset:0; clip-path:polygon(0 35%,100% 27%,100% 65%,0 73%); }
.kime-hito { position:absolute; left:-6%; top:29%; height:118%; width:auto; max-width:none; opacity:0; animation:kime-hito .3s .1s cubic-bezier(.1,.8,.2,1) forwards; -webkit-mask-image:linear-gradient(90deg,#000 56%,transparent 72%); mask-image:linear-gradient(90deg,#000 56%,transparent 72%); }
@keyframes kime-hito { from { opacity:0; transform:translateX(-46%); } to { opacity:1; transform:none; } }
.kime-ken { position:absolute; right:-4%; top:6%; height:88%; width:auto; max-width:none; opacity:0; transform:rotate(38deg) translateY(30%); animation:kime-ken .34s .08s cubic-bezier(.1,.8,.2,1) forwards; }
@keyframes kime-ken { to { opacity:.7; transform:rotate(38deg); } }
.kime-ji { position:absolute; left:34%; right:4%; top:50%; transform:translateY(-54%); text-align:center; color:#fff6df; }
.kime-ji b { display:block; font-family:var(--fude); font-weight:400; line-height:1.05; letter-spacing:.02em; text-shadow:0 3px 12px #000, 0 0 2px #000; opacity:0; animation:kime-ji .22s .17s cubic-bezier(.2,1.4,.4,1) forwards; }
@keyframes kime-ji { from { opacity:0; transform:scale(2.1); } to { opacity:1; transform:none; } }
.kime-ji small { display:block; margin-top:5px; font-size:13px; letter-spacing:.14em; color:var(--kime-iro); text-shadow:0 1px 5px #000; opacity:0; animation:kime-usu .2s .32s forwards; }
@keyframes kime-usu { to { opacity:1; } }
.kime-shita { position:absolute; left:0; right:0; bottom:9%; text-align:center; font-size:14px; color:#e9ddc4; text-shadow:0 1px 5px #000; opacity:0; transition:opacity .2s; }
.kime-sen { position:absolute; left:50%; top:50%; width:170%; height:5px; margin:-2.5px 0 0 -85%; background:#fff; box-shadow:0 0 14px var(--kime-iro); clip-path:polygon(0 50%,50% 0,100% 50%,50% 100%); transform:rotate(var(--kime-ang)) scaleX(0); animation:kime-sen .5s ease-out forwards; }
@keyframes kime-sen { 18% { transform:rotate(var(--kime-ang)) scaleX(1); opacity:1; } 100% { transform:rotate(var(--kime-ang)) scaleX(1); opacity:0; } }
.kime.owari { transition:opacity .13s, transform .13s; opacity:0; transform:scale(1.12); }
@media (prefers-reduced-motion: reduce) { .kime * { animation-duration:.01s !important; animation-delay:0s !important; } }`;
      document.head.append(st);
    }
    const el = document.createElement('div');
    el.className = 'kime';
    el.style.setProperty('--kime-iro', o.iro || '#f0c878');
    el.style.setProperty('--kime-ang', `${(o.ang || 0).toFixed(3)}rad`);
    const waku = document.createElement('div'); waku.className = 'kime-waku'; el.append(waku);
    const put = (tag, cls, more = {}) => { const n = document.createElement(tag); n.className = cls; Object.assign(n, more); waku.append(n); return n; };
    put('div', 'kime-obi');
    const mado = put('div', 'kime-mado');
    for (const [cls, src] of [['kime-ken', o.ken], ['kime-hito', o.hito]]) if (src) { const m = new Image(); m.className = cls; m.alt = ''; m.src = src; mado.append(m); }
    const ji = put('div', 'kime-ji'), b = document.createElement('b'), sm = document.createElement('small');
    const EN = !!window.KEN_EIGO, nagai = EN ? Math.max(5, ...o.waza.split(/[ -]/).map(w => w.length)) * .56 : Math.max(3, [...o.waza].length);
    b.textContent = o.waza; b.style.fontSize = `${Math.min(EN ? 44 : 54, Math.floor(box.clientWidth * .6 / nagai))}px`;   // 英語は言葉の切れ目で折り返す
    sm.textContent = o.yomi || ''; ji.append(b, sm);
    const shita = put('div', 'kime-shita');
    put('div', 'kime-sen');
    box.append(el);
    let owatta = false;
    return {
      nokosu(ji2) { shita.textContent = ji2; shita.style.opacity = ji2 ? 1 : 0; },
      owaru() { if (owatta) return; owatta = true; el.classList.add('owari'); setTimeout(() => el.remove(), 170); }
    };
  }

  return Object.freeze({ pose, css, egaku, tsume, wakare, kime, kuse });
})();
