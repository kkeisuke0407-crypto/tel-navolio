/* Navolio電話営業支援のLP。作りは一通入魂LP（案件_手書きDM営業/LP_v2/assets/lp.js）と同じ。
   受付は ../GAS の Code.gs（Google Apps Script）。localhost では ?bookapi=http://localhost:8792 で差し替えられる。
   専用ページ：?c=目印 で開くと、c/目印.json の社名と番号のアクセス数を入れて表示する（作り方は ../会社ページの作り方.md） */
const DCHO = (() => {
  const API = 'https://script.google.com/macros/s/AKfycbzvu5nHQtPLIgHn6p5wxWeNYDdg9Sohh4xXS5mOgNDQGk4R959gQ0UVFiEuaBDrIKIL/exec';
  const q = new URLSearchParams(location.search);
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 保存できない端末はそのまま */ } },
  };
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const api = (local && q.get('bookapi')) || API;
  if (q.has('nocount')) ls.set('dcho_nocount', q.get('nocount') === '0' ? null : '1');
  const test = ls.get('dcho_nocount') === '1';

  // 専用ページの目印（英小文字と数字だけ）
  let company = (q.get('c') || '').toLowerCase();
  if (!/^[a-z0-9]{6,32}$/.test(company)) company = '';

  /* 経路：専用ページなら c-目印。?from=xxx があればそれ。なければ web か direct。最初の経路を30日おぼえる */
  let src = company ? ('c-' + company).slice(0, 20) : (q.get('from') || '').toLowerCase();
  if (!/^[a-z0-9_-]{1,20}$/.test(src)) src = '';
  if (q.has('from') || q.has('nocount')) {
    q.delete('from'); q.delete('nocount');
    const s = q.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }
  let saved = null;
  try { saved = JSON.parse(ls.get('dcho_src') || 'null'); } catch (e) { saved = null; }
  if (src) ls.set('dcho_src', JSON.stringify({ src, t: Date.now() }));
  else if (saved && Date.now() - saved.t < 30 * 864e5) src = saved.src;
  else {
    const r = document.referrer;
    src = r && r.indexOf(location.origin) !== 0 ? 'web' : 'direct';
    ls.set('dcho_src', JSON.stringify({ src, t: Date.now() }));
  }
  if (test) src = 'test';

  const send = (ev, extra) => {
    if (!api || (navigator.webdriver && !local)) return;
    const body = JSON.stringify(Object.assign({ kind: 'hit', ev, src }, extra || {}));
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(api, body)) return;
      fetch(api, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).catch(() => {});
    } catch (e) { /* 数えられなくてもページは動かす */ }
  };
  const contact = document.getElementById('contact');
  if (contact) {
    const today = new Date().toLocaleDateString('sv');
    const first = ls.get('dcho_day') !== today;
    ls.set('dcho_day', today);
    send('pv', { u: first ? 1 : 0 });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (!es.some(x => x.isIntersecting)) return; io.disconnect(); send('contact'); }, { threshold: 0.15 });
      io.observe(contact);
    }
  }
  return { src, api, company, send };
})();

/* 試算の結果（予約・問い合わせに添える） */
const SIM_STATE = { text: '', numbers: '', company: '' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* 100人の点（data-people="出る,止める,止めない"。残りは何もしない） */
  $$('[data-people]').forEach(g => {
    const [a, l, s] = g.dataset.people.split(',').map(Number);
    let h = '';
    for (let i = 0; i < 100; i++) h += `<i class="${i < a ? 'a' : i < a + l ? 'l' : i < a + l + s ? 's' : ''}" style="--i:${i}"></i>`;
    g.innerHTML = h;
  });

  /* スクロールで表示 */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  $$('.rv').forEach(t => io.observe(t));

  /* 追従ボタン・目次 */
  const fv = $('#fv'), stick = $('#stick'), close = $('#contact'), index = $('#index');
  if (!index || !fv || !stick || !close) return;
  const secs = $$('[data-index]');
  secs.forEach((s, i) => {
    if (!s.id) s.id = 'sec-' + i;
    const li = document.createElement('li');
    li.innerHTML = `<a href="#${s.id}">${s.dataset.index}</a>`;
    index.appendChild(li);
  });
  const links = $$('a', index);
  function onScroll() {
    const vh = innerHeight;
    stick.classList.toggle('is-on', fv.getBoundingClientRect().bottom < 0 && close.getBoundingClientRect().top > vh * 0.7);
    let cur = 0;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * 0.4) cur = i; });
    links.forEach((a, i) => a.classList.toggle('is-current', i === cur));
  }
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
})();

/* FVの試算（不動産投資会社の平均で固定）
   累計アクセス数 × 76.2% × アポ率1% × 成約率3% × 平均単価3,703万円
   ふつうのページ：アクセス数を入れてもらう（空欄は1万回で計算）。専用ページ：会社のアクセス数で計算し、入力欄は出さない */
const SIM = (() => {
  const RATE = 0.762, APPO = 0.01, CLOSE = 0.03, PRICE = 37030000, EXAMPLE = 10000;
  const $ = id => document.getElementById(id);
  const input = $('cAccess');
  if (!input) return null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = { name: '', fixed: null, shown: { access: 0, seen: 0, stop: 0, yen: 0 }, raf: 0 };
  const n = v => { const x = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(x) && x >= 0 ? x : 0; };
  const fmt = v => Math.round(v).toLocaleString('ja-JP');
  // 万円単位で四捨五入して「約2億914万円」の形にする（html=true で単位を小さく）
  const yen = (v, html = true) => {
    const s = t => (html ? `<small>${t}</small>` : t);
    const man = Math.round(v / 1e4);
    if (man < 1) return `${s('約')}${fmt(v)}${s('円')}`;
    const oku = Math.floor(man / 1e4), rest = man % 1e4;
    if (!oku) return `${s('約')}${rest.toLocaleString('ja-JP')}${s('万円')}`;
    return `${s('約')}${oku.toLocaleString('ja-JP')}${s('億')}${rest ? rest.toLocaleString('ja-JP') + s('万円') : s('円')}`;
  };
  // 数字を下から数え上げる
  function show(to) {
    cancelAnimationFrame(st.raf);
    const from = Object.assign({}, st.shown), t0 = performance.now(), dur = reduce ? 0 : 900;
    const paint = k => {
      const cur = {};
      Object.keys(to).forEach(x => { cur[x] = from[x] + (to[x] - from[x]) * k; });
      st.shown = cur;
      if ($('mAccess')) $('mAccess').textContent = fmt(cur.access);
      if ($('fSeen')) $('fSeen').textContent = fmt(cur.seen);
      $('fStop').textContent = fmt(cur.stop);
      $('oYen').innerHTML = yen(cur.yen);
      $('sYen').innerHTML = yen(cur.yen);
    };
    const step = now => {
      const p = dur ? Math.min(1, (now - t0) / dur) : 1;
      paint(1 - Math.pow(1 - p, 3));
      if (p < 1) st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }
  function update() {
    const typed = n(input.value);
    const access = st.fixed !== null ? st.fixed : (typed || EXAMPLE);
    const v = access * RATE * APPO * CLOSE * PRICE;
    show({ access, seen: access, stop: access * RATE, yen: v });
    const ex = st.fixed === null && !typed;
    $('lossLbl').textContent = ex ? '例：1万回なら、口コミによる機会損失は' : '口コミによる機会損失';
    $('oFormula').textContent = `${fmt(access)}回 × 76.2% × アポ率1% × 成約率3% × 平均単価3,703万円`;
    $('sName').textContent = `${st.name || '御社'}の、口コミによる機会損失`;
    const stickYen = $('stickYen');
    if (stickYen) stickYen.textContent = `口コミによる機会損失 ${yen(v, false)}`;
    SIM_STATE.text = ex ? '' : `累計${fmt(access)}回 × 76.2% × アポ率1% × 成約率3% × 平均単価3,703万円 ＝ ${yen(v, false)}`;
  }
  let sent = false;
  input.addEventListener('input', update);
  input.addEventListener('change', () => { if (!sent && n(input.value)) { sent = true; DCHO.send('look', { q: '（アクセス数を入力）', access: n(input.value) }); } });
  update();
  return {
    // 専用ページ用：社名とアクセス数で計算し、入力欄を隠す
    fix(name, access) {
      st.name = name;
      st.fixed = Math.round(access);
      st.shown = { access: 0, seen: 0, stop: 0, yen: 0 };
      $('meterIn').hidden = true;
      $('meterMine').hidden = false;
      update();
    },
  };
})();

/* 専用ページ：?c=目印 のとき、c/目印.json を読んで社名・番号・数字を入れる
   [data-co] は社名（株式会社などを外した短い名前）、[data-main] はいちばん見られている番号に置き換える */
(() => {
  if (!DCHO.company) return;
  fetch(`c/${DCHO.company}.json`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(d => {
    if (!d || !d.name || !Array.isArray(d.numbers) || !d.numbers.length) return;
    const $ = id => document.getElementById(id);
    const num = v => Number(v || 0).toLocaleString('ja-JP');
    const honor = d.honor || '御中';
    const short = d.short || d.name.replace(/株式会社|有限会社|合同会社/g, '').trim() || d.name;
    const total = d.numbers.reduce((s, x) => s + (Number(x.access) || 0), 0);
    const reviews = d.numbers.reduce((s, x) => s + (Number(x.reviews) || 0), 0);
    const main = d.main || d.numbers.slice().sort((a, b) => (b.access || 0) - (a.access || 0))[0].number;
    const uniq = [...new Set(d.numbers.map(x => x.number).filter(Boolean))];

    document.title = `${d.name} ${honor}｜口コミによる機会損失の試算`;
    $('fvSec').innerHTML = `<span>01</span>${esc(short)}様の機会損失を試算しました`;
    $('fvTo').textContent = `${d.name} ${honor}`;
    $('fvTo').hidden = false;
    $('fvCall').textContent = `${main} は、今日も検索されています`;
    const sama = `${short}様`;
    document.querySelectorAll('[data-co]').forEach(el => { el.textContent = sama; });
    document.querySelectorAll('[data-co-plain]').forEach(el => { el.textContent = short; });
    document.querySelectorAll('[data-main]').forEach(el => { el.textContent = main; });

    $('numsTtl').innerHTML = `${esc(sama)}の番号 <b>${uniq.length}</b>件・口コミ <b class="is-red">${num(reviews)}</b>件`;
    const ok = u => ['https://www.jpnumber.com/', 'https://www.telnavi.jp/'].some(p => String(u || '').startsWith(p));
    $('numList').innerHTML = d.numbers.map(x => {
      const inner = `<span class="site">${esc(x.site || '')}</span>
        <span class="mid"><span class="no">${esc(x.number || '')}</span></span>
        <span class="ac"><b>${num(x.access)}</b>アクセス<em class="${Number(x.reviews) > 0 ? 'has' : ''}">口コミ <b>${num(x.reviews)}</b>件</em></span>
        <span class="go" aria-hidden="true">↗</span>`;
      return ok(x.url)
        ? `<li><a class="nrow" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${esc(x.site)}で${esc(x.number)}の掲載ページを開く">${inner}</a></li>`
        : `<li><span class="nrow">${inner}</span></li>`;
    }).join('');
    $('numsAt').textContent = d.at ? `${d.at} 時点。JPナンバー・電話帳ナビに公開されている数字です。` : '';
    $('nums').hidden = false;

    $('cureLead').textContent = `${sama}の番号には、いま口コミが${num(reviews)}件ついています。番号を検索した相手が読んでいるこの口コミは、こちらで対策できます。営業の人数や電話の数を増やす前に、まず30分だけ話を聞いてください。`;
    $('closeLead').textContent = `相談は30分。${sama}の番号${uniq.length}件が、どう見られているかをお伝えします。`;
    $('sName').textContent = `${sama}の、口コミによる機会損失`;
    SIM_STATE.company = d.name;
    SIM_STATE.numbers = uniq.join('、');
    if (SIM) SIM.fix(sama, total);
  }).catch(() => {});
})();

/* 問い合わせ（番号を調べてもらう）。受付へ送り、受け付けたら thanks.html へ */
document.querySelectorAll('form[data-inquiry]').forEach(f => {
  const btn = f.querySelector('button[type="submit"]');
  const label = btn.textContent;
  const msg = document.createElement('p');
  msg.className = 'bk-err'; msg.setAttribute('role', 'alert'); msg.hidden = true;
  btn.before(msg);
  const say = t => { msg.textContent = t; msg.hidden = !t; if (t) msg.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const g = k => (f.elements[k] && f.elements[k].value || '').trim();
  f.addEventListener('change', () => { if (!msg.hidden) say(''); });
  f.addEventListener('submit', e => {
    e.preventDefault();
    const bad = !g('company') || !g('name') ? '会社名とお名前を入れてください。'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g('email')) ? 'メールアドレスを確かめてください。'
      : !f.elements.agree.checked ? 'プライバシーポリシーへの同意が必要です。' : '';
    if (bad) { say(bad); return; }
    if (!DCHO.api) { say('受付は準備中です。'); return; }
    say('');
    btn.disabled = true; btn.textContent = '送信しています…';
    const body = { kind: 'inquiry', agree: true, website: g('website'), src: DCHO.src };
    ['company', 'name', 'email', 'numbers', 'note'].forEach(k => { body[k] = g(k); });
    body.note = (body.note || '番号のアクセス数と試算を希望') + (SIM_STATE.text ? `\n\n（サイトの試算）${SIM_STATE.text}` : '');
    fetch(DCHO.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(r => r.json()).then(j => {
        if (j.ok) { location.href = 'thanks.html?type=inquiry'; return; }
        say(j.error || '送信できませんでした。もう一度お試しください。');
        btn.disabled = false; btn.textContent = label;
      })
      .catch(() => { say('通信できませんでした。電波のよい所でもう一度お試しください。'); btn.disabled = false; btn.textContent = label; });
  });
});

/* 予約・問い合わせのタブと、無料相談の予約（一通入魂LPと同じしくみ） */
(() => {
  const tabs = Array.from(document.querySelectorAll('#ctab [role="tab"]'));
  if (!tabs.length) return;
  const show = id => tabs.forEach(t => {
    const on = t.id === 'tab-' + id;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.id.slice(4)));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const nx = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      show(nx.id.slice(4)); nx.focus();
    });
  });
  document.querySelectorAll('[data-open]').forEach(a => a.addEventListener('click', () => show(a.dataset.open)));
  if (location.hash === '#inquiry') { show('inquiry'); document.getElementById('ctab').scrollIntoView({ block: 'start' }); }

  const book = document.getElementById('book');
  const ways = Array.from(document.querySelectorAll('.way__btn'));
  if (!book) return;
  const api = DCHO.api;
  const WEEK = '日月火水木金土';
  const wd = ymd => { const [y, m, d] = ymd.split('-').map(Number); return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
  const md = ymd => { const [, m, d] = ymd.split('-').map(Number); return { m, d }; };
  const addMin = (hm, k) => { const t = +hm.slice(0, 2) * 60 + +hm.slice(3) + k; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  const when = (ymd, hm) => { const { m, d } = md(ymd); return `${m}月${d}日（${wd(ymd)}）${hm}〜${addMin(hm, st.minutes)}`; };
  const st = { way: 'online', days: null, minutes: 30, day: null, time: null, msg: '', input: {} };

  const toInquiry = () => { show('inquiry'); document.getElementById('pane-inquiry').scrollIntoView({ block: 'start' }); };
  const note = (html, retry) => {
    book.innerHTML = `<p class="book__wait">${html}<br><button type="button" data-act="inquiry">問い合わせへ</button>${retry ? ' <button type="button" data-act="retry">読み込み直す</button>' : ''}</p>`;
  };
  const load = () => {
    book.innerHTML = '<p class="book__wait">空いている日時を読み込んでいます…</p>';
    return fetch(api, { cache: 'no-store' }).then(r => r.json()).then(j => {
      if (!j.ok) throw new Error(j.error || '');
      st.days = j.days || []; st.minutes = j.minutes || 30;
      if (!st.days.some(x => x.date === st.day)) { st.day = st.days[0] ? st.days[0].date : null; st.time = null; }
      draw();
    }).catch(() => note('予約できる日時を読み込めませんでした。<br>時間をおいて開き直すか、「番号を調べてもらう」からご連絡ください。', true));
  };
  const draw = () => {
    if (!api) { note('予約カレンダーは準備中です。'); return; }
    if (!st.days) { load(); return; }
    if (!st.days.length) { note('いま予約できる日時がありません。<br>お手数ですが「番号を調べてもらう」からご連絡ください。'); return; }
    const err = st.msg ? `<p class="bk-err" role="alert">${esc(st.msg)}</p>` : '';
    if (!st.time) {
      const cur = st.days.find(x => x.date === st.day) || st.days[0];
      book.innerHTML = `${err}<p class="bk-h">1. 日にちを選ぶ</p>
        <div class="bk-days">${st.days.map(x => { const { m, d } = md(x.date); return `<button type="button" class="bk-day" data-day="${x.date}" aria-pressed="${x.date === cur.date}">${m}/${d}<small>（${wd(x.date)}）</small></button>`; }).join('')}</div>
        <p class="bk-h">2. 時間を選ぶ<small>${st.minutes}分間</small></p>
        <div class="bk-times">${cur.slots.map(t => `<button type="button" class="bk-time" data-time="${t}">${t}</button>`).join('')}</div>`;
      const on = book.querySelector('.bk-day[aria-pressed="true"]');
      if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return;
    }
    if (!st.input.company && SIM_STATE.company) st.input.company = SIM_STATE.company;
    if (!st.input.numbers && SIM_STATE.numbers) st.input.numbers = SIM_STATE.numbers;
    const v = k => esc(st.input[k] || '');
    const phone = st.way === 'phone';
    book.innerHTML = `<div class="bk-sel"><p><small>${phone ? 'お電話' : 'オンライン（Google Meet）'}</small>${(() => { const { m, d } = md(st.day); return `${m}月${d}日（${wd(st.day)}）<br>${st.time}〜${addMin(st.time, st.minutes)}`; })()}</p><button type="button" data-act="back">日時を変える</button></div>${err}
      <form class="form bk-form" novalidate>
        <label>会社名<em>必須</em><input type="text" name="company" autocomplete="organization" maxlength="100" required value="${v('company')}"></label>
        <label>お名前<em>必須</em><input type="text" name="name" autocomplete="name" maxlength="60" required value="${v('name')}"></label>
        <label>メールアドレス<em>必須</em><input type="email" name="email" autocomplete="email" maxlength="200" required value="${v('email')}"></label>
        <label>電話番号${phone ? '<em>必須</em>' : ''}<input type="tel" name="tel" autocomplete="tel" maxlength="30" ${phone ? 'required' : ''} value="${v('tel')}"></label>
        <label>営業で使っている電話番号<input type="text" name="numbers" maxlength="300" placeholder="分かる範囲で。複数あればすべて" value="${v('numbers')}"></label>
        <label>相談したいこと<textarea name="note" rows="3" maxlength="1000" placeholder="気になっている口コミなど">${v('note')}</textarea></label>
        ${SIM_STATE.text ? `<p class="form__sim">この試算も一緒に送ります<br>${esc(SIM_STATE.text)}</p>` : ''}
        <label class="bk-hp" aria-hidden="true">ホームページ<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
        <label class="form__agree"><input type="checkbox" name="agree" required ${st.input.agree ? 'checked' : ''}><span><a href="privacy.html">プライバシーポリシー</a>に同意する</span></label>
        <button class="btn btn--red" type="submit">この日時で予約する</button>
        <p class="form__note">${phone ? 'ご予約の日時に、こちらからお電話します。' : 'Google Meetのリンクを、招待メールでお送りします。'}</p>
      </form>`;
  };
  const keep = () => {
    const f = book.querySelector('.bk-form');
    if (!f) return;
    ['company', 'name', 'email', 'tel', 'numbers', 'note'].forEach(k => { st.input[k] = f.elements[k].value; });
    st.input.agree = f.elements.agree.checked;
  };
  const check = f => {
    const g = k => f.elements[k].value.trim();
    if (!g('company') || !g('name')) return '会社名とお名前を入れてください。';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g('email'))) return 'メールアドレスを確かめてください。';
    if (st.way === 'phone' && g('tel').replace(/\D/g, '').length < 10) return 'お電話の相談は、電話番号を入れてください。';
    if (!f.elements.agree.checked) return 'プライバシーポリシーへの同意が必要です。';
    return '';
  };
  book.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !book.contains(b)) return;
    if (b.dataset.day) { st.day = b.dataset.day; st.msg = ''; draw(); }
    else if (b.dataset.time) { st.time = b.dataset.time; st.msg = ''; draw(); book.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    else if (b.dataset.act === 'back') { keep(); st.time = null; st.msg = ''; draw(); }
    else if (b.dataset.act === 'inquiry') toInquiry();
    else if (b.dataset.act === 'retry') { st.days = null; draw(); }
  });
  book.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    keep();
    const bad = check(f);
    if (bad) { st.msg = bad; draw(); return; }
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = '予約しています…';
    const body = { way: st.way, date: st.day, time: st.time, agree: true, website: f.elements.website.value, src: DCHO.src, sim: SIM_STATE.text };
    ['company', 'name', 'email', 'tel', 'numbers', 'note'].forEach(k => { body[k] = f.elements[k].value.trim(); });
    fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(r => r.json()).then(j => {
        if (j.ok) { location.href = `thanks.html?type=book&way=${st.way}&at=${encodeURIComponent(when(st.day, st.time))}`; return; }
        st.msg = j.error || '予約できませんでした。もう一度お試しください。';
        if (j.taken) { st.time = null; st.days = null; load().then(() => { st.msg = j.error; draw(); }); return; }
        draw();
      })
      .catch(() => { st.msg = '通信できませんでした。電波のよい所でもう一度お試しください。'; draw(); });
  });
  ways.forEach(b => b.addEventListener('click', () => {
    keep();
    st.way = b.dataset.way; st.msg = '';
    ways.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  // 空き日時は、予約欄が近づいてから読み込む
  if (api && 'IntersectionObserver' in window) {
    book.innerHTML = '<p class="book__wait">空いている日時を読み込んでいます…</p>';
    const bio = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { bio.disconnect(); draw(); } }, { rootMargin: '800px 0px' });
    bio.observe(book);
  } else draw();
})();
