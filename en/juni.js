/* 伝説の剣：全国の順位（足し物。外すと、この端末の順位だけになる）
   名前を決めて「出す」を押した人の点だけを送る。借りる物は window.KenCore だけ。 */
window.KenJuni = (() => {
  'use strict';
  const $ = id => document.getElementById(id), C = () => window.KenCore, J = () => C().save().juni;
  const TAN = { total: 'dmg', slash: 'pts', chant: 'pts', nuki: ' beaten', kyou: 'pts' };
  let zenkoku = true, obi = '0', last = null, ban = 0, kumiZumi = false;

  async function hanasu(url, opt = {}) {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout?.(7000), ...opt }), o = await r.json();
      return o.ok ? o : null;
    } catch (e) { return null; }
  }
  async function okuru(d) {
    last = d;
    if (!J().dasu) return null;
    return hanasu(C().api('juni'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'ken1', go: window.KEN_EIGO ? 'en' : undefined, dare: C().dare(), name: J().na, lv: C().save().lv, han: window.KEN_HAN, tameshi: C().tameshi || undefined, ...d }) });
  }
  function naKaku(ato) {                          // 名前を決める紙
    C().choice('Join the world rankings', 'This name and your scores will appear in the world rankings. Up to 10 letters. Please don’t use your real name.<input id="juni-na" type="text" maxlength="10" placeholder="Nameless" autocomplete="off" style="display:block; width:100%; margin-top:12px; font-size:17px;">', [
      { label: 'Join with this name', id: 'juni-dasu', fn: async () => { J().na = n.value.trim(); J().dasu = true; C().hozon(); await ato?.(); } },
      { label: J().dasu ? 'Leave the rankings' : 'Not now', cls: 'btn-secondary', fn: () => { if (J().dasu) { J().dasu = false; C().hozon(); C().toast('Your scores won’t go to the world rankings anymore'); miseru(); } } }
    ]);
    const n = $('juni-na');
    n.value = J().na || '';
  }

  /* 結果の紙に「全国 何位」を1行で出す */
  async function kekka(btn, d) {
    const id = ++ban;
    btn.hidden = false; btn.disabled = false;
    btn.onclick = () => { C().sfx.osu(); if (J().dasu) { zenkoku = true; C().junihe(d.kyou ? 'kyou' : d.shu === 'nuki' ? 'nuki' : 'total'); } else naKaku(() => kekka(btn, d)); };
    if (!J().dasu) { last = d; btn.textContent = 'Join the world rankings'; return; }
    btn.textContent = 'Checking the world rankings…';
    const o = await okuru(d);
    if (id !== ban) return;
    btn.textContent = !o ? 'Can’t reach the world rankings right now' : o.rank ? `#${o.rank} in the world today (of ${o.nin})` : 'See the world rankings';
  }

  /* 順位の場面 */
  function kumi() {
    if (kumiZumi) return;
    kumiZumi = true;
    $('rank-basho-tabs').hidden = false;
    $('rank-basho-tabs').addEventListener('click', ev => { const b = ev.target.closest('.tab-btn'); if (b) { C().sfx.osu(); zenkoku = b.dataset.basho === 'zen'; miseru(); } });
    $('rank-obi-tabs').addEventListener('click', ev => { const b = ev.target.closest('.tab-btn'); if (b) { C().sfx.osu(); obi = b.dataset.obi; miseru(); } });
    $('btn-juni-na').addEventListener('click', () => { C().sfx.osu(); naKaku(async () => { if (last) await okuru(last); else C().toast('From your next strike, you’re in the world rankings with this name'); miseru(); }); });
  }
  function miseru() { if (C().scene() === 'scene-ranking') C().juniKaku(); }

  // 全国を見ている時は、ここで書いて true を返す。false なら本体がこの端末の順位を書く
  function egaku(cat, kikan) {
    kumi();
    document.querySelectorAll('#rank-basho-tabs .tab-btn').forEach(b => b.classList.toggle('active', (b.dataset.basho === 'zen') === zenkoku));
    document.querySelectorAll('#rank-obi-tabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.obi === obi));
    document.querySelectorAll('#rank-cat-tabs .zen-dake').forEach(b => { b.hidden = !zenkoku || (b.dataset.cat === 'iikoe' && !C().iikoe); });
    $('rank-obi-tabs').hidden = !zenkoku; $('btn-juni-na').hidden = !zenkoku || cat === 'iikoe';
    $('rank-period-tabs').hidden = zenkoku && cat === 'kyou';
    if (!zenkoku) { if (cat === 'nuki' || cat === 'kyou' || cat === 'iikoe') { document.querySelector('#rank-cat-tabs [data-cat="total"]').click(); return true; } return false; }
    if (cat === 'iikoe') { ban++; C().iikoe($('rank-list'), kikan, obi); return true; }
    $('btn-juni-na').textContent = J().dasu ? `Name: ${J().na || 'Nameless'}` : 'Join the rankings';
    const list = $('rank-list'), id = ++ban;
    list.innerHTML = '<div class="card rank-kara">Loading the rankings…</div>';
    hanasu(C().api('juni') + '?' + new URLSearchParams({ mode: 'ken1', cat: cat === 'kyou' && window.KEN_EIGO ? 'kyouen' : cat, kikan: cat === 'kyou' ? 'today' : kikan, obi, dare: J().dasu ? C().dare() : '' })).then(o => {
      if (id !== ban || C().scene() !== 'scene-ranking') return;
      list.textContent = '';
      const kara = t => { const e = document.createElement('div'); e.className = 'card rank-kara'; e.textContent = t; list.append(e); };
      if (!o) return kara('Can’t reach the world rankings right now. Please wait a little and open this again');
      if (!o.juni.length) return kara('Nobody here yet. Be the first!');
      const gyou = (n, r) => {
        const e = document.createElement('div'); e.className = 'rank-item' + (r.ore ? ' highlight' : '');
        e.innerHTML = '<div class="rank-num"></div><div class="rank-na"><b></b><small></small></div><div class="rank-ten"></div>';
        e.children[0].textContent = n; if (n <= 3) e.children[0].classList.add('top' + n);
        e.querySelector('b').textContent = C().naMise(r.na); e.querySelector('small').textContent = `Lv.${r.lv}${cat === 'total' && r.waza ? ' ' + C().naMise(r.waza) : ''}`;
        e.children[2].textContent = r.ten.toLocaleString() + (window.KEN_EIGO ? ' ' + TAN[cat].trim() : TAN[cat]);
        list.append(e);
      };
      o.juni.forEach((r, i) => gyou(i + 1, r));
      if (o.ore && o.ore.rank > o.juni.length) gyou(o.ore.rank, { na: J().na || 'Nameless', lv: C().save().lv, ten: o.ore.ten, ore: true });
    });
    return true;
  }
  return Object.freeze({ okuru, kekka, egaku });
})();
