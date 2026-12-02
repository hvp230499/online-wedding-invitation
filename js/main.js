(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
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
    $('#cDate').textContent = valid
      ? new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(when)
      : '';
    // Ảnh nền hero được cấu hình riêng, không lấy từ album
    const heroImage = w.heroImage || (gallery[0] && gallery[0].src);
    if (heroImage) {
      const t = new Image();
      t.onload = () => {
        const h = $('#top');
        h.style.backgroundImage = `url("${heroImage}")`;
        h.style.backgroundPosition = w.heroPosition || '50% 50%';
        h.classList.add('has-img');
      };
      t.src = heroImage;
    }

    countdown(when, valid);
    eventDetails(w, gn, bn, when, valid);
    familyDetails(w);
    couple([['Cô dâu', b], ['Chú rể', g]]);
    timeline(story);
    album(gallery);
    map(w);
    gift(bank);
    const play = audio(music.url);
    $('#cNames').textContent = `${gn} & ${bn}`;
    $('#open').onclick = () => { if (play) play(); openCover(); }; // chạm của khách cho phép trình duyệt phát nhạc
    rsvp(wishes, g.phone, gn, bn, Array.isArray(w.venues) ? w.venues : []);
    effects();
    pageProgress();
    interactiveCards();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    document.querySelectorAll('.sec .glass,.tl li,.person,.carousel-slide').forEach(n => { n.classList.add('rv'); io.observe(n); });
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

  function eventDetails(w, groom, bride, when, valid) {
    if (!valid) { $('#event-info').hidden = true; return; }

    $('#eventCouple').textContent = `${groom} & ${bride}`;
    const venues = Array.isArray(w.venues) ? w.venues : [];
    const hasVenueSchedule = venues.some(v => v && (v.date || v.time));
    const dateTimeBlock = $('#eventTime').parentElement;
    dateTimeBlock.hidden = hasVenueSchedule;
    $('#eventTime').textContent = w.time || '';
    $('#eventDate').textContent = new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh'
    }).format(when);
    $('#eventLunar').textContent = w.lunarDate || '';
    $('#eventLunar').hidden = hasVenueSchedule;

    const formatDate = (date, time) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
      const clock = ((time || '').match(/\d{1,2}:\d{2}/) || ['12:00'])[0].padStart(5, '0');
      const value = new Date(`${date}T${clock}:00+07:00`);
      if (isNaN(value)) return '';
      return new Intl.DateTimeFormat('vi-VN', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh'
      }).format(value);
    };
    const venueList = $('#eventVenues');
    venues.forEach(v => {
      const item = el('p', 'event-place');
      const time = v.time || w.time || '';
      const date = v.date || w.date;
      const schedule = [time, formatDate(date, time)].filter(Boolean).join(' · ');
      item.append(el('strong', '', v.title || v.name || 'Địa điểm'));
      if (schedule) item.append(el('span', 'event-place-time', schedule));
      item.append(el('span', '', [v.name, v.address].filter(Boolean).join(' · ')));
      venueList.append(item);
    });

    const [year, monthNumber, day] = w.date.split('-').map(Number);
    const month = monthNumber - 1;
    const monthLabel = new Intl.DateTimeFormat('vi-VN', {
      month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh'
    }).format(when);
    $('#calendarMonth').textContent = monthLabel;
    const days = $('#calendarDays');
    const firstWeekday = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (let i = 0; i < firstWeekday; i++) {
      const blank = el('span', 'calendar-blank');
      blank.setAttribute('aria-hidden', 'true');
      days.append(blank);
    }
    const eventDays = new Map();
    venues.forEach(v => {
      const date = v.date || w.date;
      const match = (date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match || Number(match[1]) !== year || Number(match[2]) !== monthNumber) return;
      const dateLabels = eventDays.get(Number(match[3])) || [];
      dateLabels.push(v.title || v.name || 'Ngày cưới');
      eventDays.set(Number(match[3]), dateLabels);
    });
    if (!eventDays.has(day)) eventDays.set(day, ['Ngày cưới']);
    for (let n = 1; n <= daysInMonth; n++) {
      const labels = eventDays.get(n);
      const date = el('span', labels ? 'calendar-day is-wedding-day' : 'calendar-day', String(n));
      if (labels) date.setAttribute('aria-label', labels.join(' và '));
      days.append(date);
    }

    const toCalendarDate = date => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const calendarEvents = venues.length
      ? venues
      : [{ title: 'Lễ cưới', date: w.date, time: w.time }];
    const calendarLinks = $('#calendarLinks');
    calendarLinks.replaceChildren();
    calendarEvents.forEach(v => {
      const date = v.date || w.date;
      const time = ((v.time || w.time || '').match(/\d{1,2}:\d{2}/) || ['00:00'])[0].padStart(5, '0');
      const start = new Date(`${date}T${time}:00+07:00`);
      const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
      const place = [v.name, v.address].filter(Boolean).join(', ');
      const title = `${v.title || 'Lễ cưới'} ${groom} & ${bride}`;
      const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: title,
        dates: `${toCalendarDate(start)}/${toCalendarDate(end)}`,
        ctz: 'Asia/Ho_Chi_Minh',
        details: `Ngày vui của ${groom} & ${bride}${place ? ` tại ${place}` : ''}`,
        location: place
      });
      const link = el('a', 'btn ghost', `Thêm ${v.title || 'lễ cưới'} vào lịch`);
      link.href = `https://www.google.com/calendar/render?${params}`;
      link.target = '_blank';
      link.rel = 'noopener';
      calendarLinks.append(link);
    });
  }

  function familyDetails(w) {
    const parents = w.parents || {};
    const brideParents = parents.bride || {};
    const groomParents = parents.groom || {};
    const parentNames = [
      ['#brideFather', 'Ông', brideParents.father],
      ['#brideMother', 'Bà', brideParents.mother],
      ['#groomFather', 'Ông', groomParents.father],
      ['#groomMother', 'Bà', groomParents.mother]
    ];
    if (parentNames.some(([, , name]) => typeof name === 'string' && name.trim())) {
      parentNames.forEach(([selector, title, name]) => {
        $(selector).textContent = name && name.trim() ? `${title} ${name.trim()}` : '';
      });
      $('#parentGroups').hidden = false;
    }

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
    const stage = $('#carouselStage');
    const counter = $('#carouselCounter');
    const previous = $('#galleryPrev');
    const next = $('#galleryNext');
    const slides = items.map((item, index) => {
      const slide = el('button', 'carousel-slide');
      slide.type = 'button';
      slide.append(pic(item.src, item.alt || `Ảnh cưới ${index + 1}`, '', '囍'));
      slide.addEventListener('click', () => {
        if (index !== current) { current = index; render(); return; }
        lbi.src = item.src;
        lbi.alt = item.alt || '';
        lb.hidden = false;
      });
      stage.append(slide);
      return slide;
    });
    let current = 0, pointerStart = null, suppressClick = false;
    const render = () => {
      const half = Math.floor(slides.length / 2);
      slides.forEach((slide, index) => {
        const offset = ((index - current + slides.length + half) % slides.length) - half;
        const distance = Math.abs(offset);
        slide.style.transform = `translate(-50%,-50%) translateX(${offset * 74}%) translateZ(${-distance * 150}px) rotateY(${offset * 42}deg) scale(${Math.max(.55, 1 - distance * .15)})`;
        slide.style.opacity = distance > 2 ? '0' : String(1 - distance * .24);
        slide.style.zIndex = String(slides.length - distance);
        slide.tabIndex = distance <= 1 ? 0 : -1;
        slide.setAttribute('aria-hidden', String(distance > 2));
        slide.setAttribute('aria-pressed', String(index === current));
        slide.setAttribute('aria-label', index === current
          ? `Phóng to ${items[index].alt || `ảnh cưới ${index + 1}`}`
          : `Chuyển đến ${items[index].alt || `ảnh cưới ${index + 1}`}`);
      });
      counter.textContent = `${current + 1} / ${slides.length}`;
      stage.setAttribute('aria-label', `Ảnh ${current + 1} trên ${slides.length}`);
      previous.hidden = slides.length < 2;
      next.hidden = slides.length < 2;
    };
    const move = direction => {
      current = (current + direction + slides.length) % slides.length;
      render();
    };
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    stage.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    });
    stage.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointerStart = e.clientX;
    });
    stage.addEventListener('pointerup', e => {
      if (pointerStart === null) return;
      const distance = e.clientX - pointerStart;
      pointerStart = null;
      if (Math.abs(distance) > 45) {
        suppressClick = true;
        move(distance < 0 ? 1 : -1);
        setTimeout(() => { suppressClick = false; }, 400);
      }
    });
    stage.addEventListener('pointercancel', () => { pointerStart = null; });
    stage.addEventListener('click', e => {
      if (suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    render();
    lb.onclick = () => { lb.hidden = true; };
    addEventListener('keydown', e => { if (e.key === 'Escape') lb.hidden = true; });
  }

  function map(w) {
    const venues = w.venues && w.venues.length ? w.venues : [{
      title: 'Địa điểm tổ chức',
      name: w.venue || '',
      address: w.address || '',
      googleMap: w.googleMap || ''
    }];
    const box = $('#venues');
    box.replaceChildren();

    venues.forEach((venue, index) => {
      let mapLink = venue.googleMap || '';
      if (mapLink.startsWith('ttps://')) mapLink = 'h' + mapLink;
      if (mapLink && !/^https?:\/\//i.test(mapLink)) mapLink = 'https://' + mapLink;

      const item = el('div', 'venue-item');
      const card = el('article', 'glass venue');
      if (venue.title) card.append(el('p', 'v-title', venue.title));
      card.append(el('p', 'v-name', venue.name || venue.title || 'Địa điểm'));
      card.append(el('p', 'v-address', venue.address || ''));

      const link = el('a', 'btn', 'Chỉ đường');
      const q = encodeURIComponent(`${venue.name || ''} ${venue.address || ''}`.trim());
      link.href = mapLink || `https://www.google.com/maps/search/?api=1&query=${q}`;
      link.target = '_blank';
      link.rel = 'noopener';
      card.append(link);

      const embed = mapLink.includes('/embed');
      const iframe = el('iframe');
      iframe.id = 'map-' + index;
      iframe.title = `Bản đồ ${venue.title || venue.name || 'địa điểm tiệc cưới'}`;
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      const pin = Number.isFinite(venue.latitude) && Number.isFinite(venue.longitude)
        ? `${venue.latitude},${venue.longitude}`
        : '';
      iframe.src = embed
        ? mapLink
        : `https://www.google.com/maps?q=${encodeURIComponent(pin || `${venue.name || ''} ${venue.address || ''}`.trim())}&z=17&output=embed`;
      item.append(card, iframe);
      box.append(item);
    });
  }

  function gift(bk) {
    $('#bName').textContent = bk.bankName || ''; $('#bNo').textContent = bk.accountNumber || ''; $('#bOwner').textContent = bk.accountName || '';
    const qr = $('#qr');
    const isDemo = bk.isDemo === true;
    const qrSrc = isDemo
      ? ''
      : bk.qrImage || (bk.accountNumber ? `https://img.vietqr.io/image/${encodeURIComponent(bk.bankCode || bk.bankName)}-${bk.accountNumber}-compact2.png?accountName=${encodeURIComponent(bk.accountName || '')}` : '');
    if (qrSrc) {
      qr.src = qrSrc;
      qr.hidden = false;
    } else {
      qr.removeAttribute('src');
      qr.hidden = true;
    }
    qr.onerror = () => { qr.hidden = true; };
    const bt = $('#copy');
    const canCopyAccount = Boolean(bk.accountNumber) && !isDemo;
    bt.disabled = !canCopyAccount;
    bt.textContent = canCopyAccount ? 'Sao chép số tài khoản' : 'Dữ liệu mẫu — không thể sao chép';
    if (canCopyAccount) {
      bt.onclick = async () => {
        try { await navigator.clipboard.writeText(bk.accountNumber); bt.textContent = 'Đã sao chép'; }
        catch { const r = document.createRange(); r.selectNodeContents($('#bNo')); getSelection().removeAllRanges(); getSelection().addRange(r); bt.textContent = 'Hãy nhấn Ctrl+C để sao chép'; }
        setTimeout(() => { bt.textContent = 'Sao chép số tài khoản'; }, 2200);
      };
    }
    const reveal = $('#giftBox'), details = $('#giftDetails');
    reveal.addEventListener('click', () => {
      const open = details.hidden;
      details.hidden = !open;
      reveal.setAttribute('aria-expanded', String(open));
      reveal.children[1].textContent = open ? 'Đóng hộp quà' : 'Chạm để mở';
      reveal.classList.toggle('is-open', open);
    });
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

  function rsvp(base, recipientPhone, groom, bride, venues) {
    const form = $('#form');
    const note = $('#formNote');
    const sendLink = $('#sendZalo');
    const preparedMessage = $('#rsvpMessage');
    const copyButton = $('#copyRsvpMessage');
    const eventField = $('#rsvpEvents');
    const eventChoices = $('#eventChoices');
    const digits = String(recipientPhone || '').replace(/\D/g, '');
    const zaloPhone = digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
    const availableEvents = venues.filter(v => v && (v.title || v.name));
    if (!availableEvents.length) {
      eventField.hidden = true;
    } else {
      availableEvents.forEach((venue, index) => {
        const title = venue.title || venue.name;
        const input = el('input');
        input.type = 'checkbox';
        input.name = 'events';
        input.value = title;
        input.id = `rsvp-event-${index}`;
        const label = el('label', 'event-choice');
        label.htmlFor = input.id;
        label.append(input, el('span', '', [title, venue.name && venue.name !== title ? venue.name : ''].filter(Boolean).join(' · ')));
        eventChoices.append(label);
      });
    }

    const clearPreparedMessage = () => {
      sendLink.hidden = true;
      sendLink.removeAttribute('href');
      preparedMessage.hidden = true;
      preparedMessage.value = '';
      copyButton.hidden = true;
      note.textContent = 'Điền thông tin rồi chọn “Soạn tin nhắn Zalo” để chuẩn bị lời nhắn.';
    };

    form.addEventListener('input', clearPreparedMessage);
    form.addEventListener('change', clearPreparedMessage);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!/^0\d{9,10}$/.test(zaloPhone)) {
        note.textContent = 'Chưa có số Zalo hợp lệ của chú rể. Vui lòng liên hệ gia đình.';
        return;
      }

      const f = new FormData(form);
      const name = String(f.get('name') || '').trim();
      const attending = f.get('attend') === 'yes';
      const guests = Number(f.get('guests')) || 1;
      const message = String(f.get('message') || '').trim();
      const selectedEvents = f.getAll('events').map(String);
      if (attending && availableEvents.length && !selectedEvents.length) {
        note.textContent = 'Vui lòng chọn buổi tiệc bạn dự định tham dự.';
        return;
      }
      const lines = [
        `Chào ${groom} & ${bride},`,
        `Mình là: ${name}`,
        `Xác nhận: ${attending ? 'Mình sẽ tham dự' : 'Mình rất tiếc, không thể tham dự'}`,
        attending && selectedEvents.length ? `Buổi tiệc tham dự: ${selectedEvents.join(', ')}` : '',
        attending ? `Số người tham dự (tính cả mình): ${guests}` : '',
        message ? `Lời chúc: ${message}` : ''
      ].filter(Boolean);

      preparedMessage.value = lines.join('\n');
      preparedMessage.hidden = false;
      copyButton.hidden = false;
      sendLink.href = `https://zalo.me/${zaloPhone}`;
      sendLink.hidden = false;
      note.textContent = 'Lời nhắn đã sẵn sàng. Hãy sao chép, mở Zalo của chú rể, dán vào cuộc trò chuyện rồi nhấn Gửi.';
    });

    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(preparedMessage.value);
        note.textContent = 'Đã sao chép lời nhắn. Mở Zalo của chú rể, dán vào cuộc trò chuyện rồi nhấn Gửi.';
      } catch {
        preparedMessage.focus();
        preparedMessage.select();
        note.textContent = 'Không thể tự sao chép. Lời nhắn đã được chọn; hãy nhấn Ctrl+C hoặc giữ để sao chép, rồi dán vào Zalo.';
      }
    });

    const ul = $('#wishList');
    ul.replaceChildren();
    if (!base.length) { ul.append(el('li', '', 'Chưa có lời chúc nào được hiển thị.')); return; }
    base.slice(0, 40).forEach(x => {
      const li = el('li');
      li.append(el('b', '', x.name), el('span', '', x.message));
      ul.append(li);
    });
  }

  function pageProgress() {
    const bar = $('#pageProgress');
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = `${max > 0 ? Math.min(100, scrollY / max * 100) : 100}%`;
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }

  function interactiveCards() {
    if (reduce || matchMedia('(pointer: coarse)').matches) return;
    const hero = $('#top'), heroIn = hero.querySelector('.hero-in');
    hero.addEventListener('pointermove', e => {
      const x = (e.clientX / innerWidth - .5) * 12;
      const y = (e.clientY / innerHeight - .5) * 8;
      heroIn.style.transform = `translate(${x * -.35}px, ${y * -.35}px)`;
    });
    hero.addEventListener('pointerleave', () => { heroIn.style.transform = ''; });

    document.querySelectorAll('.person,.venue,.gift').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const rx = ((e.clientY - r.top) / r.height - .5) * -3;
        const ry = ((e.clientX - r.left) / r.width - .5) * 3;
        card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  function effects() {
    if (reduce) return;
    // Hoa rơi (canvas)
    const cv = $('#petals'), cx = cv.getContext('2d');
    let W, H;
    const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
    size(); addEventListener('resize', size);
    const cols = ['#d5bb82', '#f0dfb9', '#b86b56', '#e8d8b8', '#c5a45c'];
    const density = innerWidth < 600 ? 14 : 24;
    const P = Array.from({ length: density }, (_, i) => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 5 + Math.random() * 8,
      s: .35 + Math.random() * .75,
      w: Math.random() * 6.28,
      v: .012 + Math.random() * .028,
      a: Math.random() * 6.28,
      c: cols[i % cols.length],
      opacity: .25 + Math.random() * .3
    }));
    (function loop() {
      cx.clearRect(0, 0, W, H);
      P.forEach(p => {
        p.y += p.s; p.w += p.v; p.x += Math.sin(p.w) * .6; p.a += .01;
        if (p.y > H + 12) { p.y = -12; p.x = Math.random() * W; }
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.globalAlpha = p.opacity; cx.fillStyle = p.c;
        cx.beginPath(); cx.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.283); cx.fill(); cx.restore();
      });
      requestAnimationFrame(loop);
    })();
    // Tim bay nhẹ
    const hs = $('#hearts');
    setInterval(() => {
      if (document.hidden || hs.children.length > 8) return;
      const h = el('span', 'heart', '囍');
      h.style.cssText = `left:${Math.random() * 100}%;font-size:${14 + Math.random() * 22}px;animation-duration:${6 + Math.random() * 5}s;--dx:${(Math.random() - .5) * 130}px`;
      h.addEventListener('animationend', () => h.remove());
      hs.append(h);
    }, 1400);
  }
})();
