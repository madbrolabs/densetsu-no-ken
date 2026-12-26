/* 伝説の剣：記録の札（足し物）。一太刀の結果を1枚の絵にして、送ったり取っておいたりできる */
window.KenFuda = (() => {
  'use strict';
  const W = 1080, H = 1350, EN = !!window.KEN_EIGO, URL_ = 'https://madbrolabs.github.io/densetsu-no-ken/' + (EN ? 'en' : '');
  const e = src => new Promise(ok => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = src; });
  // d＝{ ten, tan, midashi, ken, han, bun, sub }
  async function egaku(d) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d');
    cv.width = W; cv.height = H;
    await Promise.all([document.fonts.load('90px KenFude', d.midashi + d.ten), document.fonts.load('40px KenHonbun', d.bun + d.sub)]).catch(() => {});
    const [ba, kami, ken] = await Promise.all([e(`haikei/${d.ba || 'shrine'}.webp?1`), e('sozai/kami.webp?1'), d.ken ? e(window.KenCore.hitoSrc(d.ken)) : null]);
    c.fillStyle = '#141826'; c.fillRect(0, 0, W, H);
    if (ba) { const s = Math.max(W / ba.width, H / ba.height); c.drawImage(ba, (W - ba.width * s) / 2, (H - ba.height * s) / 2, ba.width * s, ba.height * s); }
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(8,10,20,.5)'); g.addColorStop(.45, 'rgba(8,10,20,.12)'); g.addColorStop(1, 'rgba(8,10,20,.72)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (ken) { const h = 900, w = ken.width * h / ken.height; c.save(); c.translate(W * .3, 520); c.rotate(-.32); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 40; c.drawImage(ken, -w / 2, -h / 2, w, h); c.restore(); }
    // 英語の技名は、右に寄せて言葉ごとに折り返す
    if (EN) {
      const go = d.midashi.split(/ (?!of|the|in|to )/), haba = n => { c.font = `${n}px KenFude, serif`; return Math.max(...go.map(g => c.measureText(g).width)); };
      let n = 150; while (haba(n) > 620 && n > 60) n -= 6;
      c.textAlign = 'right'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      go.forEach((g, i) => { const y = 130 + n * (.5 + i * 1.08); c.lineWidth = 16; c.strokeStyle = 'rgba(10,8,6,.8)'; c.strokeText(g, W - 80, y); c.fillStyle = '#fff6df'; c.fillText(g, W - 80, y); });
    }
    // 縦書きの技名
    const ji = EN ? [] : [...d.midashi], fs = Math.min(150, 760 / ji.length);
    c.font = `${fs}px KenFude, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    ji.forEach((x, i) => { const y = 120 + fs * .5 + i * fs * 1.04; c.save(); c.translate(W * .8, y); if (/[ー〜～]/.test(x)) c.rotate(Math.PI / 2); c.lineWidth = 16; c.strokeStyle = 'rgba(10,8,6,.8)'; c.strokeText(x, 0, 0); c.fillStyle = '#fff6df'; c.fillText(x, 0, 0); c.restore(); });
    // 下の和紙
    if (kami) c.drawImage(kami, 60, 940, W - 120, 330); else { c.fillStyle = '#e9dcc0'; c.fillRect(60, 940, W - 120, 330); }
    c.fillStyle = '#9c2f1c'; let ts = 150; const tj = Number(d.ten).toLocaleString();
    do { c.font = `${ts}px KenFude, serif`; ts -= 6; } while (c.measureText(tj).width > 640 && ts > 60);
    c.textAlign = 'left'; c.fillText(tj, 110, 1050); const tw = c.measureText(tj).width; c.font = '44px KenFude, serif'; c.fillText(d.tan, 124 + tw, 1082);
    c.fillStyle = '#3a2413'; c.font = '34px KenHonbun, serif'; c.fillText(!EN && d.bun.length > 26 ? d.bun.slice(0, 25) + '…' : d.bun, 112, 1162, W - 224); c.font = '28px KenHonbun, serif'; c.fillText(d.sub, 112, 1214, W - 224);
    if (d.han) { c.save(); c.translate(W - 190, 1040); c.rotate(-.1); c.fillStyle = '#b3281a'; c.fillRect(-72, -72, 144, 144); c.fillStyle = '#fff3d6'; c.textAlign = 'center'; const hs = EN ? 32 : d.han.length > 1 ? 58 : 104; c.font = `${hs}px KenFude, serif`; (EN ? [d.han] : [...d.han]).forEach((x, i, a) => c.fillText(x, 0, (i - (a.length - 1) / 2) * hs)); c.restore(); }
    c.textAlign = 'center'; c.fillStyle = '#f3e6c8'; c.font = '30px KenHonbun, serif'; c.fillText('Sword or Chikuwa  madbrolabs.github.io/densetsu-no-ken/en', W / 2, 1312);
    c.textAlign = 'right'; c.fillStyle = '#c9bb9c'; c.font = '26px KenHonbun, serif'; c.fillText('KAI Lab', W - 40, 48);
    return new Promise(ok => cv.toBlob(ok, 'image/jpeg', .9));
  }
  let tsukuri = false;                            // 作っている間は、続けて押しても1枚だけ
  async function miseru(d) {
    if (tsukuri) return;
    tsukuri = true;
    document.getElementById('fuda-mado')?.remove();
    let blob = null;
    try { blob = await egaku(d); } finally { tsukuri = false; }
    if (!blob) return;
    const url = URL.createObjectURL(blob), file = new File([blob], 'densetsu-no-ken.jpg', { type: 'image/jpeg' });
    const ov = document.createElement('div'); ov.id = 'fuda-mado';
    ov.style.cssText = 'position:fixed; inset:0; z-index:9998; background:rgba(8,8,12,.86); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; padding:16px;';
    ov.innerHTML = '<img alt="Your record card" style="max-width:100%; max-height:calc(100% - 130px); box-shadow:0 8px 30px #000; pointer-events:auto; -webkit-touch-callout:default;"><div style="display:flex; gap:10px; width:100%; max-width:380px;"></div>';
    ov.firstChild.src = url;
    const tojiru = () => { ov.remove(); URL.revokeObjectURL(url); };
    const put = (t, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.style.flex = 1; b.textContent = t; b.onclick = () => { window.KenCore.sfx.osu(); fn(); }; ov.lastChild.append(b); };
    if (navigator.canShare?.({ files: [file] })) put('Share', '', () => navigator.share({ files: [file], text: `${d.midashi}  ${Number(d.ten).toLocaleString()} ${d.tan}  ${URL_}` }).catch(() => {}));
    put('Save the picture', 'btn-cyan', () => { const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); });
    put('Close', 'btn-secondary', tojiru);
    document.body.append(ov);
  }
  return Object.freeze({ miseru, egaku });
})();
