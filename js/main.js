(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } }
  };
  const mono = n => ((n || '?').trim().split(/\s+/).pop()[0] || '?').toUpperCase();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Ảnh có dự phòng: nếu thiếu file ảnh sẽ hiện khung chữ cái đầu
  function pic(src, alt, cls, label) {
    const fallback = () => { const p = el('div', 'ph ' + (cls || ''), label); p.setAttribute('role', 'img'); p.setAttribute('aria-label', alt); return p; };
    if (!src) return fallback();
    const i = el('img', cls); i.src = src; i.alt = alt; i.loading = 'lazy'; i.decoding = 'async';
    i.onerror = () => i.replaceWith(fallback());
    return i;
  }

  function openCover() {
    const c = $('#cover');
    document.body.classList.remove('locked');
    if (c) { c.classList.add('out'); setTimeout(() => c.remove(), 1000); }
  }

  fetch('data/wedding-data.json')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch(() => { openCover(); document.body.prepend(el('p', 'note', 'Không đọc được data/wedding-data.json. Hãy chạy qua máy chủ (GitHub Pages hoặc "npx serve") thay vì mở file trực tiếp.')); });

  function init(D) {
    const { bride: b = {}, groom: g = {}, wedding: w = {}, music = {}, bank = {}, story = [], gallery = [], wishes = [] } = D;
    const gn = g.nickname || g.name || 'Chú rể', bn = b.nickname || b.name || 'Cô dâu';
    document.title = `Thiệp cưới ${gn} & ${bn}`;
    $('#hGroom').textContent = gn; $('#hBride').textContent = bn; $('#fNames').textContent = `${gn} & ${bn}`;

    // Ngày giờ
    const tm = ((w.time || '').match(/\d{1,2}:\d{2}/) || ['00:00'])[0].padStart(5, '0');
    const when = new Date(`${w.date}T${tm}:00+07:00`);
    const valid = !isNaN(when);
    const dateTxt = valid ? new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(when) : '';
    $('#hDate').textContent = [w.time, dateTxt].filter(Boolean).join(' · ');
    $('#hLunar').textContent = w.lunarDate || '';
    $('#vName').textContent = w.venue || '';
    $('#vTime').textContent = [w.time, dateTxt].filter(Boolean).join(', ');
    $('#vAddr').textContent = w.address || '';

    // Ảnh nền hero lấy từ ảnh đầu tiên trong album (nếu tải được)
    if (gallery[0] && gallery[0].src) {
      const t = new Image();
      t.onload = () => { const h = $('#top'); h.style.backgroundImage = `url("${gallery[0].src}")`; h.classList.add('has-img'); };
      t.src = gallery[0].src;
    }

    countdown(when, valid);
    couple([['Chú rể', g], ['Cô dâu', b]]);
    timeline(story);
    album(gallery);
    map(w);
    gift(bank);
    const play = audio(music.url);
    $('#cNames').textContent = `${gn} & ${bn}`;
    $('#open').onclick = () => { if (play) play(); openCover(); }; // chạm của khách cho phép trình duyệt phát nhạc
    rsvp(wishes);
    effects();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    document.querySelectorAll('.sec .glass,.tl li,.person,.grid button,#map').forEach(n => { n.classList.add('rv'); io.observe(n); });
  }

  function countdown(when, valid) {
    if (!valid) { $('#countdown').hidden = true; return; }
    const n = { D: $('#cdD'), H: $('#cdH'), M: $('#cdM'), S: $('#cdS') };
    const tick = () => {
      let s = Math.floor((when - Date.now()) / 1000);
      if (s <= 0) { $('#cd').replaceChildren(el('p', 'cd-done', 'Chúng mình đã về chung một nhà.')); clearInterval(t); return; }
      n.D.textContent = Math.floor(s / 86400); s %= 86400;
      n.H.textContent = String(Math.floor(s / 3600)).padStart(2, '0'); s %= 3600;
      n.M.textContent = String(Math.floor(s / 60)).padStart(2, '0');
      n.S.textContent = String(s % 60).padStart(2, '0');
    };
    const t = setInterval(tick, 1000); tick();
  }

  function couple(list) {
    const box = $('#coupleBox');
    list.forEach(([role, p]) => {
      const c = el('article', 'person glass');
      c.append(pic(p.avatar, p.name || role, 'av', mono(p.name)), el('h3', '', p.name || role), el('p', 'nick', role + (p.nickname ? ' · ' + p.nickname : '')), el('p', 'd', p.description || ''));
      const l = el('div', 'links');
      if (p.facebook) { const a = el('a', '', 'Facebook'); a.href = p.facebook; a.target = '_blank'; a.rel = 'noopener'; l.append(a); }
      if (p.phone) { const a = el('a', '', p.phone); a.href = 'tel:' + p.phone.replace(/\s/g, ''); l.append(a); }
      c.append(l); box.append(c);
    });
  }

  function timeline(items) {
    const ol = $('#tl');
    if (!items.length) { $('#story').hidden = true; return; }
    items.forEach(s => {
      const li = el('li');
      li.append(el('time', '', s.date || ''), el('h3', '', s.title || ''), el('p', '', s.text || ''));
      if (s.image) li.append(pic(s.image, s.title || 'Ảnh kỷ niệm', '', ''));
      ol.append(li);
    });
  }

  function album(items) {
    const lb = $('#lb'), lbi = lb.querySelector('img');
    if (!items.length) { $('#gallery').hidden = true; return; }
    items.forEach((it, i) => {
      const bt = el('button'); bt.type = 'button'; bt.setAttribute('aria-label', 'Phóng to ' + (it.alt || 'ảnh ' + (i + 1)));
      bt.append(pic(it.src, it.alt || 'Ảnh cưới', '', '♥'));
      bt.onclick = () => { lbi.src = it.src; lbi.alt = it.alt || ''; lb.hidden = false; };
      $('#grid').append(bt);
    });
    lb.onclick = () => { lb.hidden = true; };
    addEventListener('keydown', e => { if (e.key === 'Escape') lb.hidden = true; });
  }

  function map(w) {
    const q = encodeURIComponent(`${w.venue || ''} ${w.address || ''}`.trim());
    const embed = (w.googleMap || '').includes('/embed');
    $('#map').src = embed ? w.googleMap : `https://www.google.com/maps?q=${q}&output=embed`;
    $('#vLink').href = !embed && w.googleMap ? w.googleMap : `https://www.google.com/maps/search/?api=1&query=${q}`;
  }

  function gift(bk) {
    $('#bName').textContent = bk.bankName || ''; $('#bNo').textContent = bk.accountNumber || ''; $('#bOwner').textContent = bk.accountName || '';
    const qr = $('#qr');
    qr.src = bk.qrImage || (bk.accountNumber ? `https://img.vietqr.io/image/${encodeURIComponent(bk.bankCode || bk.bankName)}-${bk.accountNumber}-compact2.png?accountName=${encodeURIComponent(bk.accountName || '')}` : '');
    if (!qr.src) qr.hidden = true;
    qr.onerror = () => { qr.hidden = true; };
    const bt = $('#copy');
    bt.onclick = async () => {
      try { await navigator.clipboard.writeText(bk.accountNumber); bt.textContent = 'Đã sao chép'; }
      catch { const r = document.createRange(); r.selectNodeContents($('#bNo')); getSelection().removeAllRanges(); getSelection().addRange(r); bt.textContent = 'Hãy nhấn Ctrl+C để sao chép'; }
      setTimeout(() => { bt.textContent = 'Sao chép số tài khoản'; }, 2200);
    };
  }

  function audio(url) {
    const a = $('#bgm'), bt = $('#music');
    if (!url) return;
    a.src = url; a.volume = .6;
    a.addEventListener('error', () => { bt.hidden = true; });
    bt.hidden = false;
    const sync = () => bt.classList.toggle('on', !a.paused);
    a.addEventListener('play', sync); a.addEventListener('pause', sync);
    // Trình duyệt chỉ cho phát khi người dùng đã tương tác, nên thử lại ở mỗi lần cuộn/chạm cho đến khi được
    let off = false, busy = false; // off: khách đã tự tắt nhạc thì không tự bật lại
    const evs = ['scroll', 'wheel', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'keydown', 'click'];
    const unbind = () => evs.forEach(ev => removeEventListener(ev, attempt));
    function attempt(e) {
      if (off || busy || (e && bt.contains(e.target))) return;
      busy = true;
      a.play().then(() => { unbind(); bt.classList.remove('hint'); }).catch(() => {}).finally(() => { busy = false; });
    }
    evs.forEach(ev => addEventListener(ev, attempt, { passive: true }));
    a.play().then(unbind).catch(() => bt.classList.add('hint'));
    bt.onclick = e => {
      e.stopPropagation();
      if (a.paused) { off = false; a.play().then(() => bt.classList.remove('hint')).catch(() => {}); }
      else { off = true; a.pause(); }
    };
    return () => { off = false; a.play().then(() => { unbind(); bt.classList.remove('hint'); }).catch(() => {}); };
  }

  function rsvp(base) {
    const KEY = 'wedding-rsvp';
    const render = () => {
      const mine = store.get(KEY, []).filter(r => r.message).map(r => ({ name: r.name, message: r.message }));
      const ul = $('#wishList'); ul.replaceChildren();
      const all = [...mine.reverse(), ...base];
      if (!all.length) { ul.append(el('li', '', 'Hãy là người đầu tiên gửi lời chúc.')); return; }
      all.slice(0, 40).forEach(x => { const li = el('li'); li.append(el('b', '', x.name), el('span', '', x.message)); ul.append(li); });
    };
    $('#form').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const list = store.get(KEY, []);
      list.push({ name: f.get('name').trim(), attend: f.get('attend'), guests: +f.get('guests') || 1, message: f.get('message').trim(), at: Date.now() });
      store.set(KEY, list);
      $('#formNote').textContent = f.get('attend') === 'yes' ? 'Cảm ơn bạn, hẹn gặp bạn tại buổi tiệc.' : 'Cảm ơn bạn đã gửi lời chúc và phản hồi.';
      e.target.reset(); render();
    });
    render();
  }

  function effects() {
    if (reduce) return;
    // Hoa rơi (canvas)
    const cv = $('#petals'), cx = cv.getContext('2d');
    let W, H;
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
    size(); addEventListener('resize', size);
    const cols = ['#f3c6d0', '#f8e1e6', '#e6d3ae'];
    const P = Array.from({ length: innerWidth < 600 ? 14 : 26 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, r: 4 + Math.random() * 6, s: .4 + Math.random() * .9, w: Math.random() * 6.28, v: .01 + Math.random() * .02, a: Math.random() * 6.28, c: cols[i % 3] }));
    (function loop() {
      cx.clearRect(0, 0, W, H);
      P.forEach(p => {
        p.y += p.s; p.w += p.v; p.x += Math.sin(p.w) * .6; p.a += .01;
        if (p.y > H + 12) { p.y = -12; p.x = Math.random() * W; }
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.globalAlpha = .75; cx.fillStyle = p.c;
        cx.beginPath(); cx.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.283); cx.fill(); cx.restore();
      });
      requestAnimationFrame(loop);
    })();
    // Tim bay nhẹ
    const hs = $('#hearts');
    setInterval(() => {
      if (document.hidden || hs.children.length > 8) return;
      const h = el('span', 'heart', '♥');
      h.style.cssText = `left:${Math.random() * 100}%;font-size:${12 + Math.random() * 16}px;animation-duration:${8 + Math.random() * 5}s;--dx:${(Math.random() - .5) * 80}px`;
      h.addEventListener('animationend', () => h.remove());
      hs.append(h);
    }, 1800);
  }
})();
