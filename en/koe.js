/* 伝説の剣：遊んだ人の声を送る窓と、「みんなの声」の板。本体とは window.KenNow だけでつながる */
(function () {
  'use strict';
  const API = new URL('koe', new URL(window.KEN_API || '../api/', location.href)).href;
  const KEY = 'densetsu_no_ken_koe';
  const TAMESHI = new URLSearchParams(location.search).get('tameshi') === '1';
  const HAN = window.KEN_HAN || '';
  const now = window.KenNow || { scene: () => '', heard: () => '' };
  const JOUTAI = {
    uketa: ['BLOCKED', '#375663'], naoshi: ['Fixing', '#8a4b14'], naotta: ['Fixed', '#4a5e23'], miokuri: ['Not now', '#6a573f']
  };
  const KINDS = [['komatta', 'Problem'], ['hoshii', 'I’d like…'], ['yokatta', 'Liked it']];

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
    const box = open('Send feedback');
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
    const text = el('textarea', { id: 'koe-text', maxLength: 500, value: draft.text, placeholder: 'e.g. I say the chant and it doesn’t hear me' });
    text.setAttribute('aria-label', 'Your message');
    text.oninput = () => { draft.text = text.value; msg.textContent = ''; };
    const name = el('input', { type: 'text', id: 'koe-name', maxLength: 12, value: draft.name, placeholder: 'Optional' });
    name.oninput = () => { draft.name = name.value; };
    const chk = el('input', { type: 'checkbox', id: 'koe-heard' });
    const msg = el('div', { className: 'koe-msg', id: 'koe-msg' });
    msg.setAttribute('role', 'status');
    const send = el('button', { className: 'btn', id: 'koe-send', textContent: 'Send' });
    const back = el('button', { className: 'btn btn-secondary', id: 'koe-close', textContent: 'Close', onclick: close });
    send.onclick = async () => {
      if (!text.value.trim()) { msg.textContent = 'Please write something first'; return; }
      send.disabled = true;
      msg.textContent = 'Sending…';
      try {
        const body = { kind: draft.kind, text: text.value, name: name.value, han: HAN, scene: (now.go === 'en' ? 'en ' : '') + scene };
        if (chk.checked) body.heard = heard;
        if (TAMESHI) body.tameshi = true;
        const r = await call(API, body);
        mem.mine = [{ id: r.id, text: text.value.trim().slice(0, 40) }].concat(mem.mine).slice(0, 30);
        keep();
        draft = { kind: 'komatta', text: '', name: name.value };
        const done = open('It reached us!');
        done.append(
          el('p', { textContent: 'Thank you. We read every message and decide what to fix. You can write in any language.' }),
          el('div', { className: 'koe-row' },
            ITA && el('button', { className: 'btn btn-cyan', id: 'koe-to-ita', textContent: 'Everyone’s feedback', onclick: openIta }),
            el('button', { className: 'btn btn-secondary', id: 'koe-close', textContent: 'Close', onclick: close })));
      } catch (e) {
        msg.textContent = e.message === '429' ? 'That’s a lot of messages in a row. Please wait a little and send again' : 'It didn’t go through. Your text is still here. Please press Send again';
        send.disabled = false;
      }
    };
    box.append(kinds, text,
      el('label', {}, 'Name (a nickname, up to 12 letters)', name),
      el('div', { className: 'koe-small', textContent: 'When something gets fixed, we may thank you by this name.' }));
    if (heard) box.append(el('label', {}, chk, ` Also send the last words it heard: “${heard}”`));
    box.append(
      el('div', { className: 'koe-small', style: 'margin-top:8px', textContent: 'Please don’t write your real name, phone number or address. We also receive the screen you were on, the game version and the type of device.' }),
      msg, el('div', { className: 'koe-row' }, send, back), dataNote());
  }

  function dataNote() {
    const d = el('details', { className: 'koe-small' }, el('summary', { textContent: 'Your voice and your data' }));
    [
      'Your browser’s own speech recognition (by Google, Apple or others) turns your voice into text. This game doesn’t keep a recording of it. The one exception is a voice you choose to enter in “Best Voice”: that recording is kept on the game’s server, and you can delete it any time.',
      'English words are checked on your device. Japanese words go to the game’s server for a moment, to look up how they are read, and are not kept. Your finger’s path never leaves your device.',
      'Your records stay on this device. If you choose to join the world rankings (and only then), your name, level, scores, and the names of your move and sword go to the game’s server and appear in the rankings.',
      'Feedback you send from here is kept so we can improve the game. We never show your message to other players as you wrote it.'
    ].forEach(t => d.append(el('p', { textContent: t, style: 'margin:6px 0' })));
    return d;
  }

  const ITA = now.go !== 'en';                    // 「みんなの声」の板は中身が日本語なので、英語版では出さない
  async function openIta() {
    const box = open('Everyone’s feedback');
    const list = el('div', { id: 'koe-list', textContent: 'Loading…' });
    box.append(
      el('div', { className: 'koe-small', style: 'margin-bottom:8px', textContent: `We fix the game based on your feedback. Current version: ${HAN}` }),
      list,
      el('div', { className: 'koe-row' },
        el('button', { className: 'btn', id: 'koe-to-send', textContent: 'Send feedback', onclick: openSend }),
        el('button', { className: 'btn btn-secondary', id: 'koe-close', textContent: 'Close', onclick: close })));
    let d;
    try { d = await call(`${API}/ita?mine=${mem.mine.map(m => m.id).join(',')}`); }
    catch (e) { list.textContent = 'Couldn’t load it. Please wait a little and open it again.'; return; }
    list.textContent = '';
    const state = j => {
      const [t, c] = JOUTAI[j] || JOUTAI.uketa;
      const s = el('span', { className: 'koe-state', textContent: t });
      s.style.color = c;
      return s;
    };
    if (mem.mine.length) {
      list.append(el('b', { textContent: 'Your feedback' }));
      mem.mine.slice(0, 5).forEach(m => {
        const r = (d.mine || {})[m.id] || {}, f = d.fuda.find(c => c.id === r.fuda);
        const c = el('div', { className: 'koe-card' }, f ? state(f.joutai) : el('span', { className: 'koe-state', textContent: r.yonda ? 'Read' : 'Delivered' }), m.text);
        if (f) c.append(el('div', { className: 'koe-small', textContent: `→ ${f.dai}` }));
        list.append(c);
      });
    }
    list.append(el('b', { textContent: 'Everyone’s feedback' }));
    if (!d.fuda.length) list.append(el('div', { className: 'koe-card', textContent: 'Nothing yet. We’re waiting for the first message!' }));
    const order = { naoshi: 0, uketa: 1, naotta: 2, miokuri: 3 };
    d.fuda.slice().sort((a, b) => order[a.joutai] - order[b.joutai] || b.ore - a.ore).forEach(f => {
      const c = el('div', { className: 'koe-card' }, state(f.joutai), el('b', { textContent: f.dai }));
      if (f.hitokoto) c.append(el('div', { textContent: f.hitokoto }));
      const sub = [f.han && `Version ${f.han}`, f.namae && `Thanks to: ${f.namae}`].filter(Boolean).join(' / ');
      if (sub) c.append(el('div', { className: 'koe-small', textContent: sub }));
      if (f.joutai === 'uketa' || f.joutai === 'naoshi') {
        const done = mem.ore.includes(f.id) || mem.mine.some(m => ((d.mine || {})[m.id] || {}).fuda === f.id);
        const b = el('button', { type: 'button', className: 'koe-ore', disabled: done, textContent: `Me too ${f.ore}` });
        b.dataset.fuda = f.id;
        b.onclick = async () => {
          b.disabled = true;
          try {
            await call(`${API}/ore`, { fuda: f.id });
            mem.ore.push(f.id); keep();
            b.textContent = `Me too ${f.ore + 1}`;
          } catch (e) { b.disabled = false; b.textContent = 'Couldn’t send it. Try again'; }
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
    const row = el('div', { className: 'koe-entry' }, el('button', { className: 'btn btn-secondary btn-sm', id, textContent: 'Send feedback', onclick: openSend }));
    if (withIta && ITA) row.append(el('button', { className: 'btn btn-secondary btn-sm', id: id + '-ita', textContent: 'Everyone’s feedback', onclick: openIta }));
    a.after(row);
  }
  entry('btn-open-dojo', true, 'btn-koe-title');
  entry('btn-result-home', false, 'btn-koe-result');
  entry('btn-settings-back', true, 'btn-koe-settings');
})();
