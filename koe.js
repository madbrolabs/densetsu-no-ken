/* 伝説の剣：遊んだ人の声を送る窓と、「みんなの声」の板。本体とは window.KenNow だけでつながる */
(function () {
  'use strict';
  const API = new URL('koe', new URL(window.KEN_API || '../api/', location.href)).href;
  const KEY = 'densetsu_no_ken_koe';
  const TAMESHI = new URLSearchParams(location.search).get('tameshi') === '1';
  const HAN = window.KEN_HAN || '';
  const now = window.KenNow || { scene: () => '', heard: () => '' };
  const JOUTAI = {
    uketa: ['受けた', '#375663'], naoshi: ['直し中', '#8a4b14'], naotta: ['直った', '#4a5e23'], miokuri: ['見送り', '#6a573f']
  };
  const KINDS = [['komatta', '困った'], ['hoshii', 'こうしてほしい'], ['yokatta', '良かった']];

  let mem = { mine: [], ore: [] };
  try {
    const m = JSON.parse(localStorage.getItem(KEY));
    if (m && Array.isArray(m.mine) && Array.isArray(m.ore)) mem = m;
  } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };

  const css = document.createElement('style');
  css.textContent = `
#koe-overlay{position:fixed;inset:0;z-index:9998;background:rgba(10,9,8,.76);display:flex;align-items:center;justify-content:center;padding:14px;touch-action:auto}
#koe-overlay .koe-box{width:100%;max-width:400px;max-height:92vh;max-height:92dvh;overflow-y:auto;overscroll-behavior:contain;padding:20px 18px;font-size:15px;line-height:1.7;touch-action:pan-y;box-sizing:border-box}
#koe-overlay h2{margin:0 0 10px}
#koe-overlay .koe-kinds{display:flex;margin-bottom:12px;border-bottom:2px solid #8a6a44}
#koe-overlay .koe-kinds button{flex:1 1 auto;min-height:44px;padding:8px 4px;border:0;background:none;color:#6a573f;font-size:14px}
#koe-overlay .koe-kinds button[aria-pressed=true]{background:#8a4b14;color:#fff3d6}
#koe-overlay textarea,#koe-overlay input[type=text]{width:100%;box-sizing:border-box;border-radius:0;border:1px solid #8a6a44;background:#f6edd8;color:#2b1a0d;padding:10px;font-size:16px;font-family:inherit;user-select:text;-webkit-user-select:text}
#koe-overlay textarea{height:112px;resize:none}
#koe-overlay .koe-small{font-size:12.5px;color:#6a573f}
#koe-overlay label{display:block;margin-top:10px}
#koe-overlay .koe-msg{min-height:22px;margin:6px 0;color:#9c2f1c}
#koe-overlay .koe-row{display:flex;gap:10px;margin-top:6px}
#koe-overlay .koe-row .btn{flex:1}
#koe-overlay .koe-card{border-bottom:1px solid rgba(74,50,24,.3);padding:10px 0;overflow-wrap:anywhere}
#koe-overlay .koe-state{display:inline-block;margin-right:9px;font-size:13px}
#koe-overlay .koe-ore{margin-top:6px;min-height:40px;padding:6px 16px;border:1px solid #8a4b14;background:none;color:#8a4b14;font-size:14px}
#koe-overlay .koe-ore:disabled{opacity:.6}
#koe-overlay details{margin-top:12px}
.koe-entry{display:flex;gap:8px;margin-top:8px;justify-content:center}`;
  document.head.appendChild(css);

  // 人の書いた文が混ざるので、画面へは必ず文字として入れる
  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    kids.forEach(k => k != null && k !== false && e.append(k));
    return e;
  }

  function open(title) {
    close();
    const box = el('div', { className: 'koe-box kami' }, el('h2', { textContent: title }));
    const ov = el('div', { id: 'koe-overlay' }, box);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', title);
    document.body.appendChild(ov);
    if (window.KenCore && !history.state?.ken) history.pushState({ ken: 1 }, '');   // 端末の「戻る」で窓だけを閉じる
    return box;
  }
  function close() {
    const o = document.getElementById('koe-overlay');
    if (o) o.remove();
  }
  async function call(url, body) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(url, body
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }
        : { signal: ctl.signal });
      if (!r.ok) throw new Error(String(r.status));
      return await r.json();
    } finally { clearTimeout(t); }
  }

  let draft = { kind: 'komatta', text: '', name: '' };

  function openSend() {
    const scene = now.scene(), heard = String(now.heard() || '').slice(-120);
    const box = open('声を送る');
    const kinds = el('div', { className: 'koe-kinds' });
    KINDS.forEach(([k, label]) => {
      const b = el('button', { type: 'button', textContent: label });
      b.dataset.kind = k;
      b.setAttribute('aria-pressed', String(k === draft.kind));
      b.onclick = () => {
        draft.kind = k;
        kinds.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      };
      kinds.append(b);
    });
    const text = el('textarea', { id: 'koe-text', maxLength: 500, value: draft.text, placeholder: '例：「天裂斬」と言っても通らない' });
    text.setAttribute('aria-label', '声の中身');
    text.oninput = () => { draft.text = text.value; msg.textContent = ''; };
    const name = el('input', { type: 'text', id: 'koe-name', maxLength: 12, value: draft.name, placeholder: '書かなくても送れます' });
    name.oninput = () => { draft.name = name.value; };
    const chk = el('input', { type: 'checkbox', id: 'koe-heard' });
    const msg = el('div', { className: 'koe-msg', id: 'koe-msg' });
    msg.setAttribute('role', 'status');
    const send = el('button', { className: 'btn', id: 'koe-send', textContent: '送る' });
    const back = el('button', { className: 'btn btn-secondary', id: 'koe-close', textContent: '閉じる', onclick: close });
    send.onclick = async () => {
      if (!text.value.trim()) { msg.textContent = '中身を書いてください'; return; }
      send.disabled = true;
      msg.textContent = '送っています…';
      try {
        const body = { kind: draft.kind, text: text.value, name: name.value, han: HAN, scene: (now.go === 'en' ? 'en ' : '') + scene };
        if (chk.checked) body.heard = heard;
        if (TAMESHI) body.tameshi = true;
        const r = await call(API, body);
        mem.mine = [{ id: r.id, text: text.value.trim().slice(0, 40) }].concat(mem.mine).slice(0, 30);
        keep();
        draft = { kind: 'komatta', text: '', name: name.value };
        const done = open('届きました！');
        done.append(
          el('p', { textContent: 'ありがとうございます。読んで、直すかどうかを決めます。どうなったかは「みんなの声」で見られます。' }),
          el('div', { className: 'koe-row' },
            ITA && el('button', { className: 'btn btn-cyan', id: 'koe-to-ita', textContent: 'みんなの声', onclick: openIta }),
            el('button', { className: 'btn btn-secondary', id: 'koe-close', textContent: '閉じる', onclick: close })));
      } catch (e) {
        msg.textContent = e.message === '429' ? '続けて届きすぎています。少し待ってから送ってください' : '送れませんでした。書いた文は残っています。もう一度押してください';
        send.disabled = false;
      }
    };
    box.append(kinds, text,
      el('label', {}, '名前（あだ名・12字まで）', name),
      el('div', { className: 'koe-small', textContent: '直った時に、声をくれた人として載せる事があります。' }));
    if (heard) box.append(el('label', {}, chk, ` 最後に聞こえた言葉も送る：「${heard}」`));
    box.append(
      el('div', { className: 'koe-small', style: 'margin-top:8px', textContent: '本名・電話番号・住所などは書かないでください。遊んでいた場面・版・端末の種類も一緒に届きます。' }),
      msg, el('div', { className: 'koe-row' }, send, back), dataNote());
  }

  function dataNote() {
    const d = el('details', { className: 'koe-small' }, el('summary', { textContent: 'マイクの声とデータの扱い' }));
    [
      'マイクの声は、お使いのブラウザの聞き取り機能（Google や Apple など）が文字に変えます。声の録音は、このゲームでは残しません。',
      '聞き取った文字は、読みをひらがなに直すためにゲームのサーバーへ送りますが、残しません。',
      '遊んだ記録は、この端末の中に残ります。「全国の順位に出す」を選んだ時だけ、名前・段位・点・技と剣の名前をゲームのサーバーへ送り、順位に並べます。',
      'ここから送った声は、ゲームを直すために残します。送った文をそのまま他の人に見せる事はありません。'
    ].forEach(t => d.append(el('p', { textContent: t, style: 'margin:6px 0' })));
    return d;
  }

  const ITA = now.go !== 'en';                    // 「みんなの声」の板は中身が日本語なので、英語版では出さない
  async function openIta() {
    const box = open('みんなの声');
    const list = el('div', { id: 'koe-list', textContent: '読み込み中…' });
    box.append(
      el('div', { className: 'koe-small', style: 'margin-bottom:8px', textContent: `届いた声で、ゲームを直しています。今の版：${HAN}` }),
      list,
      el('div', { className: 'koe-row' },
        el('button', { className: 'btn', id: 'koe-to-send', textContent: '声を送る', onclick: openSend }),
        el('button', { className: 'btn btn-secondary', id: 'koe-close', textContent: '閉じる', onclick: close })));
    let d;
    try { d = await call(`${API}/ita?mine=${mem.mine.map(m => m.id).join(',')}`); }
    catch (e) { list.textContent = '読み込めませんでした。少し待って開き直してください。'; return; }
    list.textContent = '';
    const state = j => {
      const [t, c] = JOUTAI[j] || JOUTAI.uketa;
      const s = el('span', { className: 'koe-state', textContent: t });
      s.style.color = c;
      return s;
    };
    if (mem.mine.length) {
      list.append(el('b', { textContent: 'あなたの声' }));
      mem.mine.slice(0, 5).forEach(m => {
        const r = (d.mine || {})[m.id] || {}, f = d.fuda.find(c => c.id === r.fuda);
        const c = el('div', { className: 'koe-card' }, f ? state(f.joutai) : el('span', { className: 'koe-state', textContent: r.yonda ? '読みました' : '届いた' }), m.text);
        if (f) c.append(el('div', { className: 'koe-small', textContent: `→ ${f.dai}` }));
        list.append(c);
      });
    }
    list.append(el('b', { textContent: 'みんなの声' }));
    if (!d.fuda.length) list.append(el('div', { className: 'koe-card', textContent: 'まだありません。最初の声を待っています！' }));
    const order = { naoshi: 0, uketa: 1, naotta: 2, miokuri: 3 };
    d.fuda.slice().sort((a, b) => order[a.joutai] - order[b.joutai] || b.ore - a.ore).forEach(f => {
      const c = el('div', { className: 'koe-card' }, state(f.joutai), el('b', { textContent: f.dai }));
      if (f.hitokoto) c.append(el('div', { textContent: f.hitokoto }));
      const sub = [f.han && `版 ${f.han}`, f.namae && `声をくれた人：${f.namae}`].filter(Boolean).join(' ／ ');
      if (sub) c.append(el('div', { className: 'koe-small', textContent: sub }));
      if (f.joutai === 'uketa' || f.joutai === 'naoshi') {
        const done = mem.ore.includes(f.id) || mem.mine.some(m => ((d.mine || {})[m.id] || {}).fuda === f.id);
        const b = el('button', { type: 'button', className: 'koe-ore', disabled: done, textContent: `俺も ${f.ore}` });
        b.dataset.fuda = f.id;
        b.onclick = async () => {
          b.disabled = true;
          try {
            await call(`${API}/ore`, { fuda: f.id });
            mem.ore.push(f.id); keep();
            b.textContent = `俺も ${f.ore + 1}`;
          } catch (e) { b.disabled = false; b.textContent = '送れませんでした。もう一度'; }
        };
        c.append(el('div', {}, b));
      }
      list.append(c);
    });
  }

  // 入口：タイトル（送る・板）、結果と設定（送る）
  function entry(after, withIta, id) {
    const a = document.getElementById(after);
    if (!a) return;
    const row = el('div', { className: 'koe-entry' }, el('button', { className: 'btn btn-secondary btn-sm', id, textContent: '声を送る', onclick: openSend }));
    if (withIta && ITA) row.append(el('button', { className: 'btn btn-secondary btn-sm', id: id + '-ita', textContent: 'みんなの声', onclick: openIta }));
    a.after(row);
  }
  entry('btn-open-dojo', true, 'btn-koe-title');
  entry('btn-result-home', false, 'btn-koe-result');
  entry('btn-settings-back', true, 'btn-koe-settings');
})();
