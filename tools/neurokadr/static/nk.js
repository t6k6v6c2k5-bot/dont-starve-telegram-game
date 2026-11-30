/* Нейрокадр: поведение интерфейса. Без библиотек. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* тексты интерфейса: язык берём из <html lang> */
  var TX = {
    uk: { pick: 'Оберіть фото', show: 'Показати пароль', hide: 'Сховати пароль', sec: 'с', secs: ['секунду', 'секунди', 'секунд'], text: 'Тут з’явиться ваш текст',
          empty: 'Це поле порожнє. Заповніть його, будь ласка.', email: 'Перевірте пошту: потрібна адреса на кшталт name@gmail.com.', short: 'Пароль потрібен від 8 символів.', back: 'Повернутися до кроку',
          running: 'Нейромережа працює.', lt1: 'менше 1 ₴', copied: 'Скопійовано', done: 'Готово! Відкриваємо результат.', failed: 'Не вийшло. Відкриваємо подробиці.',
          min: function (m) { return 'Нейромережа працює. Минуло ' + m + ' хв.'; } },
    ru: { pick: 'Выберите фото', show: 'Показать пароль', hide: 'Скрыть пароль', sec: 'с', secs: ['секунду', 'секунды', 'секунд'], text: 'Здесь появится ваш текст',
          empty: 'Это поле пустое. Заполните его, пожалуйста.', email: 'Проверьте почту: нужен адрес вида name@gmail.com.', short: 'Пароль нужен от 8 символов.', back: 'Вернуться к шагу',
          running: 'Нейросеть работает.', lt1: 'меньше 1 ₴', copied: 'Скопировано', done: 'Готово! Открываем результат.', failed: 'Не получилось. Открываем подробности.',
          min: function (m) { return 'Нейросеть работает. Прошло ' + m + ' мин.'; } }
  }[document.documentElement.lang === 'ru' ? 'ru' : 'uk'];



  /* ---------- субтитры с подсветкой слова (как в готовом ролике) ---------- */
  var karaoke = [];
  function splitWords(el, text) {
    el.textContent = '';
    (text || '').split(/\s+/).filter(Boolean).slice(0, 14).forEach(function (w, i) {
      if (i) el.appendChild(document.createTextNode(' '));
      var s = document.createElement('span'); s.textContent = w; el.appendChild(s);
    });
    el._i = 0; el._run = true; if (el.firstElementChild) el.firstElementChild.classList.add('on');
  }
  // один проход по словам (до 5 секунд) и остановка; наведение или новый текст запускают заново
  var kTimer = null;
  function kStart() { if (!kTimer && !reduce && karaoke.length) kTimer = setInterval(tick, 380); }
  $$('[data-karaoke]').forEach(function (el) {
    splitWords(el, el.textContent); karaoke.push(el);
    var host = el.closest('.tool, .app-frame, .closing__pic, .wizard__side, .auth__aside') || el;
    host.addEventListener('pointerenter', function () { el._i = 0; el._run = true; kStart(); });
  });
  function tick() {
    var any = false;
    karaoke.forEach(function (el) {
      var w = el.children; if (!w.length || !el._run) return;
      if (el._i >= w.length) { el._run = false; return; }
      any = true;
      for (var k = 0; k < w.length; k++) w[k].classList.remove('on');
      w[el._i].classList.add('on'); el._i++;
    });
    if (!any) { clearInterval(kTimer); kTimer = null; }  // один проход и тишина: ничего не мигает дольше 5 секунд
  }
  kStart();

  /* ---------- прослушивание голосов ---------- */
  var audio, audioBtn;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.listen'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var box = b.closest('.voice'), radio = box && box.querySelector('input[type=radio]');
    if (radio && !radio.checked) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
    if (audio && audioBtn === b && !audio.paused) { audio.pause(); b.classList.remove('is-playing'); return; }
    if (audio) { audio.pause(); if (audioBtn) audioBtn.classList.remove('is-playing'); }
    audio = new Audio(b.dataset.src); audioBtn = b; b.classList.add('is-playing');
    audio.play().catch(function () { b.classList.remove('is-playing'); });
    audio.onended = function () { b.classList.remove('is-playing'); };
  });

  /* ---------- примеры текста ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-example]'); if (!b) return;
    var f = $(b.dataset.fill); if (!f) return;
    f.value = b.dataset.example; f.removeAttribute('aria-invalid');
    var err = f.getAttribute('aria-describedby') && document.getElementById(f.getAttribute('aria-describedby'));
    if (err) err.classList.remove('show');
    f.dispatchEvent(new Event('input', { bubbles: true })); f.focus();
  });

  /* ---------- файлы: превью выбранного фото ---------- */
  $$('[data-drop]').forEach(function (d) {
    var inp = $('input[type=file]', d), b = $('b', d);
    ['dragenter', 'dragover'].forEach(function (t) { d.addEventListener(t, function () { d.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { d.addEventListener(t, function () { d.classList.remove('is-over'); }); });
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; var old = $('img.thumb', d); if (old) old.remove();
      if (!f) { d.classList.remove('has-file'); b.textContent = TX.pick; return; }
      d.classList.add('has-file'); b.textContent = f.name.length > 28 ? f.name.slice(0, 26) + '…' : f.name;
      var err = document.getElementById(inp.getAttribute('aria-describedby')); if (err) err.classList.remove('show');
      if (/^image\//.test(f.type)) {
        var url = URL.createObjectURL(f), img = document.createElement('img'); img.className = 'thumb'; img.alt = ''; img.src = url; d.insertBefore(img, d.firstChild);
        var pv = $('[data-preview-img]'); if (pv) { pv.src = url; }
        d.dispatchEvent(new Event('nk:file', { bubbles: true }));
      }
    });
  });

  /* ---------- цены и проверка форм ---------- */
  function plural(n, a, b, c) { var d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : (d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c); }
  function setSecs(scope, n) { $$('[data-secs-word]', scope).forEach(function (w) { w.textContent = plural(n, TX.secs[0], TX.secs[1], TX.secs[2]); }); }
  function clean(v) { return (v || '').replace(/\s+/g, ' ').trim(); }
  function ttsPrice(t) { return Math.max(2, Math.ceil(clean(t).length / 20)); }
  function uahTxt(p, rate) { var v = p * rate; return v < 1 ? TX.lt1 : '≈ ' + Math.round(v) + ' ₴'; }

  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function setErr(f, msg) {
    f.setAttribute('aria-invalid', 'true');
    var ids = (f.getAttribute('aria-describedby') || '').split(/\s+/), err = null;
    ids.forEach(function (id) { var e = id && document.getElementById(id); if (!err && e && e.classList.contains('field__error')) err = e; });
    if (err) { if (msg) err.textContent = msg; err.classList.add('show'); }
  }
  /* проверка формы: пустые поля, файл, почта, длина пароля, галочка. Сообщения под полем на языке сайта. */
  function makeCheck(form) {
    return function (scope) {
      var root = scope || form, bad = [];
      $$('.field__error', root).forEach(function (e) { e.classList.remove('show'); });
      $$('[aria-invalid]', root).forEach(function (e) { e.removeAttribute('aria-invalid'); });
      $$('[required]', root).forEach(function (f) {
        if (f.closest('[hidden]')) return;
        var err = f.getAttribute('aria-describedby') && document.getElementById(f.getAttribute('aria-describedby').split(' ')[0]);
        if (f.type === 'checkbox') { if (!f.checked) { bad.push(f); setErr(f); } return; }
        var v = clean(f.value);
        if (!v) { bad.push(f); setErr(f, err && err.dataset.msgEmpty); return; }
        if (f.type === 'email' && !EMAIL.test(v)) { bad.push(f); setErr(f, (err && err.dataset.msgBad) || TX.email); return; }
        if (f.minLength > 0 && v.length < f.minLength) { bad.push(f); setErr(f, (err && err.dataset.msgShort) || TX.short); }
      });
      $$('[data-need-file]', root).forEach(function (f) { if (f.closest('[hidden]')) return; if (!f.files || !f.files.length) { bad.push(f); setErr(f); } });
      if (form.hasAttribute('data-wizard') && (!scope || scope.dataset.step === '3')) {
        var bgv = $('[data-bg]', form).value;
        if (bgv === 'upload') { var fi = $('[name=image]', form); if (!fi.files || !fi.files.length) { bad.push(fi); setErr(fi); } }
        if (bgv === 'ai') { var bp = $('[name=bg_prompt]', form); if (!clean(bp.value)) { bad.push(bp); setErr(bp); } }
      }
      var sum = $('[data-err-summary]', form);  // одно сообщение для экранного диктора: сколько полей исправить
      if (sum) sum.textContent = bad.length ? plural(bad.length, sum.dataset.tplOne || sum.dataset.tpl, sum.dataset.tplFew || sum.dataset.tpl, sum.dataset.tpl).replace('{n}', bad.length) : '';
      if (bad.length) { var first = bad[0]; (first.type === 'file' ? first.closest('[data-drop]') || first : first).scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); try { first.focus({ preventScroll: true }); } catch (_) {} }
      return !bad.length;
    };
  }
  $$('form[data-validate]:not([data-price])').forEach(function (form) {
    form._check = makeCheck(form);
    form.addEventListener('submit', function (e) { if (!form._check()) e.preventDefault(); });
    form.addEventListener('input', function (e) {  // ошибка уходит, как только поле исправили
      var f = e.target; if (f.getAttribute('aria-invalid') !== 'true') return;
      f.removeAttribute('aria-invalid');
      (f.getAttribute('aria-describedby') || '').split(/\s+/).forEach(function (id) { var x = id && document.getElementById(id); if (x && x.classList.contains('field__error')) x.classList.remove('show'); });
    });
  });

  $$('form[data-price]').forEach(function (form) {
    var kind = form.dataset.price, bal = +form.dataset.balance || 0, rate = +form.dataset.rate || 0.36;
    var text = $('[data-text]', form), count = $('[data-count]', form), secs = $('[data-secs]', form);
    var outs = $$('[data-price-out]', form), uahs = $$('[data-uah-out]', form), cost = $$('[data-cost]', form), submit = $('[data-submit]', form);
    var down = form.hasAttribute('data-down');
    var swrap = $('[data-secs-wrap]', form), sempty = $('[data-secs-empty]', form);

    function price() {
      if (kind === 'tts') return ttsPrice(text.value);
      if (kind === 'sfx') return 3 + Math.ceil(+$('[data-seconds]', form).value || 5);
      if (kind === 'clip') {
        var p = ttsPrice(text.value) + (+form.dataset.fee || 0);
        if ($('[data-bg]', form).value === 'ai') p += (+form.dataset.ai || 0);
        return p;
      }
      if (kind === 'story') {
        var L = clean(text.value).length, n = Math.max(3, Math.min(6, Math.ceil(L / 90)));
        var an = $('[name=motion]:checked', form), anim = an && an.value === 'animate';
        var ah = $('[data-animate]', form); if (ah) ah.value = anim ? '1' : '';
        var sc = $('[data-sum="scenes"]', form); if (sc) sc.textContent = n;
        return ttsPrice(text.value) + (+form.dataset.fee || 0) + n * ((+form.dataset.img || 8) + (anim ? (+form.dataset.anim || 60) : 0));
      }
      var mdl = $('[name=model]:checked', form); return mdl ? +mdl.dataset.price || 0 : 0;
    }
    function update() {
      if (text && count) count.textContent = clean(text.value).length;
      if (secs) {
        var L = clean(text.value).length, sn = L ? Math.max(1, Math.round(L / 15)) : 0; secs.textContent = sn; setSecs(form, sn);
        if (swrap) swrap.hidden = !L;
        if (sempty) sempty.hidden = !!L;  // «0 секунд» не показываем, пока нет текста
      }
      var p = price(); outs.forEach(function (o) { o.textContent = p; });
      uahs.forEach(function (o) { o.textContent = uahTxt(p, rate); });
      var short = !down && p > bal;
      cost.forEach(function (c) { c.classList.toggle('is-short', short); });
      // «Не хватает ⚡»: живая область всегда в документе, текст появляется, только когда правда не хватает
      $$('[data-short]', form).forEach(function (sm) {
        if (short && !sm.firstChild) {
          sm.appendChild(document.createTextNode(sm.dataset.msg + ' '));
          var a = document.createElement('a'); a.className = 'link'; a.href = sm.dataset.href; a.textContent = sm.dataset.link; sm.appendChild(a);
        } else if (!short && sm.firstChild) sm.textContent = '';
      });
      form.classList.toggle('is-short', short);  // вместо выключенной кнопки показываем «Поповнити ⚡»
      if (submit && !submit.dataset.busy) submit.setAttribute('aria-disabled', short || down ? 'true' : 'false');
      var so = $('[data-sec-out]', form); if (so) so.textContent = $('[data-seconds]', form).value + ' ' + TX.sec;
    }
    form._update = update;
    form.addEventListener('input', update); form.addEventListener('change', update);
    update();

    // видео: фото нужно только для «оживить фото»; адрес и заголовок следуют за выбором
    if (form.hasAttribute('data-video')) {
      var h1 = $('[data-tool-title]');
      var sync = function (ev) {
        var m = $('[name=model]:checked', form), i2v = !!(m && m.dataset.i2v), mode = i2v ? 'i2v' : 't2v';
        $$('[data-i2v-only]', form).forEach(function (x) { x.hidden = !i2v; });
        $$('[data-t2v-only]', form).forEach(function (x) { x.hidden = i2v; });
        if (!m) return;
        var md = $('[data-mode]', form); if (md) md.value = mode;  // после ошибки вернёмся в тот же режим
        if (h1) h1.textContent = h1.dataset[mode];
        $$('.toolchips a').forEach(function (a) {
          var on = /tab=video/.test(a.getAttribute('href')) && a.getAttribute('href').indexOf('mode=' + mode) > -1;
          if (on) a.setAttribute('aria-current', 'page'); else if (/tab=video/.test(a.getAttribute('href'))) a.removeAttribute('aria-current');
        });
        if (ev && window.history && history.replaceState) {
          var u = new URL(location.href); u.searchParams.set('mode', mode); u.searchParams.delete('from'); history.replaceState(null, '', u.pathname + u.search);
        }
      };
      form.addEventListener('change', function (e) { if (e.target.name === 'model') sync(e); }); sync();
    }

    form._check = makeCheck(form);
    // кнопка неактивна (не хватает ⚡ или идёт отправка): показываем, что делать
    if (submit) submit.addEventListener('click', function (e) {
      if (submit.getAttribute('aria-disabled') !== 'true') return;
      e.preventDefault();
      if (down) {  // услуга ещё не работает: показываем объяснение
        var sn = $('#soon-note');
        if (sn) { sn.setAttribute('tabindex', '-1'); sn.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); sn.focus({ preventScroll: true }); }
        return;
      }
      var msg = $$('[data-short]', form).filter(function (x) { return x.offsetParent && x.firstChild; })[0];
      if (msg) { msg.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); var l = $('a', msg); if (l) l.focus({ preventScroll: true }); }
    });
    form.addEventListener('submit', function (e) {
      if (submit && submit.dataset.busy) { e.preventDefault(); return; }
      if (!form._check()) { e.preventDefault(); if (form._go) { var bf = $('[aria-invalid=true]', form), st = bf && bf.closest('[data-step]'); if (st) form._go(+st.dataset.step); } return; }
      if (price() > bal) { e.preventDefault(); return; }
      if (submit) { submit.dataset.busy = '1'; submit.setAttribute('aria-busy', 'true'); }  // крутилка на кнопке, пока грузится
    });
    // запуск не удался: ошибка стоит у кнопки, фокус на ней
    var le = $('[data-launch-err]', form);
    if (le && !form.hasAttribute('data-wizard')) setTimeout(function () { le.scrollIntoView({ block: 'start' }); le.focus({ preventScroll: true }); }, 50);
  });

  /* ---------- мастер «Готовый ролик» ---------- */
  var wz = $('[data-wizard]');
  if (wz) {
    var steps = $$('[data-step]', wz), marks = $$('[data-steps] li', wz), at = 1, startAt = +wz.dataset.at || 1;
    var preview = $('[data-preview]'), pSubs = $('[data-preview-subs]'), pImg = document.createElement('img');
    pImg.alt = ''; pImg.hidden = true; pImg.setAttribute('data-preview-img', ''); preview.insertBefore(pImg, preview.firstChild);
    var bgIn = $('[data-bg]', wz), grIn = $('[data-gradient]', wz);
    var tplStyle = { cartoon: 'yellow', sketch: 'yellow', anime: 'neon', comic: 'yellow', cinema: 'white', fairy: 'white' };

    var moved = false;  // первый показ страницы не прокручиваем, переходы между шагами да
    function go(n) {
      at = n; wz.dataset.at = n;
      steps.forEach(function (s) { s.classList.toggle('is-active', +s.dataset.step === n); });
      marks.forEach(function (li, i) {
        var done = i + 1 < n;
        li.classList.toggle('is-done', done); li.classList.toggle('is-now', i + 1 === n);
        li.querySelector('b').textContent = done ? '✓' : i + 1;
        if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
        // пройденный шаг работает как кнопка: можно вернуться
        if (done) { li.setAttribute('role', 'button'); li.tabIndex = 0; li.setAttribute('aria-label', TX.back + ' ' + (i + 1) + ': ' + li.textContent.replace('✓', '').trim()); }
        else { li.removeAttribute('role'); li.removeAttribute('tabindex'); li.removeAttribute('aria-label'); }
      });
      var top = wz.getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
      var h = $('[data-step="' + n + '"] h2', wz);
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); if (moved) h.scrollIntoView({ block: 'nearest' }); }
    }
    wz._go = go;
    wz.addEventListener('click', function (e) {
      if (e.target.closest('[data-next]')) { var cur = $('[data-step="' + at + '"]', wz); if (wz._check(cur)) { moved = true; go(at + 1); } }
      if (e.target.closest('[data-prev]')) { moved = true; go(at - 1); }
    });
    marks.forEach(function (li, i) {
      li.addEventListener('click', function () { if (i + 1 < at) { moved = true; go(i + 1); } });
      li.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && i + 1 < at) { e.preventDefault(); moved = true; go(i + 1); } });
    });
    if (marks[0]) marks[0].setAttribute('aria-current', 'step');
    wz.dataset.at = 1;

    function syncBg() {
      var t = $('[name=bgtile]:checked', wz); if (!t) return;
      var v = t.value;
      if (v.indexOf('g:') === 0) { bgIn.value = 'gradient'; grIn.value = v.slice(2); preview.style.background = 'linear-gradient(160deg,' + t.dataset.c0 + ',' + t.dataset.c1 + ')'; pImg.hidden = true; }
      else { bgIn.value = v; preview.style.background = v === 'ai' ? 'linear-gradient(160deg,#3b3326,#8f5d00)' : '#2b2822'; pImg.hidden = !(v === 'upload' && pImg.getAttribute('src')); }
      $$('[data-show]', wz).forEach(function (x) { x.hidden = x.dataset.show !== v; });
      var sb = $('[data-sum="bg"]', wz); if (sb) sb.textContent = t.dataset.label;
    }
    function syncAll() {
      syncBg();
      var a = $('[name=aspect]:checked', wz); if (a) { preview.dataset.aspect = a.value; $('[data-sum="aspect"]', wz).textContent = a.value; }
      var st = $('[name=style]:checked', wz); if (st) pSubs.dataset.style = st.value;
      var tp = $('[name=template]:checked', wz); if (tp) pSubs.dataset.style = tplStyle[tp.value] || 'yellow';
      var v = $('[name=voice]:checked', wz); if (v) $('[data-sum="voice"]', wz).textContent = v.dataset.name;
      var t = clean($('[data-text]', wz).value);
      $('[data-sum="secs"]', wz).textContent = t.length ? Math.max(1, Math.round(t.length / 15)) : 0;
    }
    var lastText = null;
    wz.addEventListener('input', function () {
      var t = clean($('[data-text]', wz).value);
      if (t !== lastText) { lastText = t; splitWords(pSubs, t ? t.split(' ').slice(0, 8).join(' ') : (pSubs.dataset.placeholder || TX.text)); }
      syncAll();
    });
    wz.addEventListener('change', syncAll);
    wz.addEventListener('nk:file', function () { pImg.hidden = bgIn.value !== 'upload'; });
    syncAll();
    if (clean($('[data-text]', wz).value)) wz.dispatchEvent(new Event('input'));  // текст вернулся после «Спробувати ще раз»
    // запуск не удался: открываем шаг с кнопкой, всё введённое на месте, фокус на ошибке
    if (startAt > 1) {
      go(startAt);
      var wle = $('[data-launch-err]', wz);
      if (wle && startAt === 4) setTimeout(function () { wle.scrollIntoView({ block: 'center' }); wle.focus({ preventScroll: true }); }, 50);
    }
  }

  /* ---------- фокус на главном сообщении страницы (ошибка задачи) ---------- */
  var af = $('[data-autofocus]'); if (af) af.focus({ preventScroll: true });

  /* ---------- ряд услуг на телефоне листается вбок: текущая услуга сразу видна ---------- */
  $$('.toolchips').forEach(function (row) {
    var cur = $('[aria-current]', row);
    if (cur && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, cur.offsetLeft - row.offsetLeft - 24);
  });

  /* ---------- копирование реквизитов ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return;
    var src = $(b.dataset.copy); if (!src || !navigator.clipboard) return;
    navigator.clipboard.writeText(src.textContent.trim()).then(function () {
      var lbl = b.lastChild, old = lbl.textContent; lbl.textContent = TX.copied;
      setTimeout(function () { lbl.textContent = old; }, 1800);
    }, function () {});
  });

  /* ---------- липкая полоса запуска: поле в фокусе не прячется под ней (scroll-padding-bottom в nk.css) ---------- */
  var bar = $('.submitbar');
  if (bar && window.ResizeObserver) {
    new ResizeObserver(function () { document.documentElement.style.setProperty('--submitbar-h', bar.offsetHeight + 'px'); }).observe(bar);
  }

  /* ---------- пароль: показать ---------- */
  $$('[data-pw]').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.parentNode.querySelector('input'); var show = i.type === 'password';
      i.type = show ? 'text' : 'password'; b.setAttribute('aria-label', show ? TX.hide : TX.show); b.setAttribute('aria-pressed', show);
    });
  });

  /* ---------- страница задачи: ждём результат ---------- */
  /* страница задачи и «Мои файлы»: ждём, пока задачи закончатся, и обновляем страницу */
  var jobs = $$('[data-job]');
  if (jobs.length) {
    var t0 = Date.now(), tm = $('[data-timer]');
    if (tm) setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); tm.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }, 1000);
    var poll = setInterval(function () {
      jobs.forEach(function (job) {
        fetch('/job/' + job.dataset.job + '/status', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
          .then(function (d) {
            var st = $('[data-job-status]');
            if (d.status === 'done' || d.status === 'failed') {
              clearInterval(poll);
              if (st) { st.textContent = d.status === 'done' ? TX.done : TX.failed; setTimeout(function () { location.reload(); }, 1200); } else location.reload();
              return;
            }
            // диктор слышит смену состояния и раз в минуту, сколько прошло, а не каждую секунду таймера
            if (st && d.status === 'running') {
              var mins = Math.floor((Date.now() - t0) / 60000), txt = mins ? TX.min(mins) : TX.running;
              if (st.textContent !== txt) st.textContent = txt;
            }
          }).catch(function () {});
      });
    }, jobs.length > 1 ? 5000 : 3000);
  }
})();
