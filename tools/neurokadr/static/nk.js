/* Нейрокадр: поведение интерфейса. Без библиотек. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* тексты интерфейса: язык берём из <html lang> */
  var TX = {
    uk: { pick: 'Оберіть фото', show: 'Показати пароль', hide: 'Сховати пароль', sec: 'с', secs: ['секунду', 'секунди', 'секунд'], text: 'Тут з’явиться ваш текст' },
    ru: { pick: 'Выберите фото', show: 'Показать пароль', hide: 'Скрыть пароль', sec: 'с', secs: ['секунду', 'секунды', 'секунд'], text: 'Здесь появится ваш текст' }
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
  $$('[data-karaoke]').forEach(function (el) {
    splitWords(el, el.textContent); karaoke.push(el);
    var host = el.closest('.tool, .app-frame, .closing__pic, .wizard__side, .auth__aside') || el;
    host.addEventListener('pointerenter', function () { el._i = 0; el._run = true; });
  });
  function tick() {
    karaoke.forEach(function (el) {
      var w = el.children; if (!w.length || !el._run) return;
      if (el._i >= w.length) { el._run = false; return; }
      for (var k = 0; k < w.length; k++) w[k].classList.remove('on');
      w[el._i].classList.add('on'); el._i++;
    });
  }
  if (karaoke.length && !reduce) setInterval(tick, 380);

  /* ---------- прослушивание голосов ---------- */
  var audio, audioBtn;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.listen'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var radio = b.closest('label') && b.closest('label').querySelector('input[type=radio]');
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

  $$('form[data-price]').forEach(function (form) {
    var kind = form.dataset.price, bal = +form.dataset.balance || 0;
    var text = $('[data-text]', form), count = $('[data-count]', form), secs = $('[data-secs]', form);
    var outs = $$('[data-price-out]', form), cost = $$('[data-cost]', form), submit = $('[data-submit]', form);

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
      if (secs) { var L = clean(text.value).length, sn = L ? Math.max(1, Math.round(L / 15)) : 0; secs.textContent = sn; setSecs(form, sn); }
      var p = price(); outs.forEach(function (o) { o.textContent = p; });
      var short = p > bal;
      cost.forEach(function (c) { c.classList.toggle('is-short', short); });
      if (submit && !submit.dataset.busy) submit.setAttribute('aria-disabled', short ? 'true' : 'false');
      var so = $('[data-sec-out]', form); if (so) so.textContent = $('[data-seconds]', form).value + ' ' + TX.sec;
    }
    form._update = update;
    form.addEventListener('input', update); form.addEventListener('change', update);
    update();

    // видео: фото нужно только для «оживить фото»
    if (form.hasAttribute('data-video')) {
      var sync = function () {
        var m = $('[name=model]:checked', form), i2v = !!(m && m.dataset.i2v);
        $$('[data-i2v-only]', form).forEach(function (x) { x.hidden = !i2v; });
        $$('[data-t2v-only]', form).forEach(function (x) { x.hidden = i2v; });
      };
      form.addEventListener('change', sync); sync();
    }

    form._check = function (scope) {
      var bad = [];
      $$('[required]', scope || form).forEach(function (f) { if (!clean(f.value) && !f.closest('[hidden]')) bad.push(f); });
      $$('[data-need-file]', scope || form).forEach(function (f) { if (f.closest('[hidden]')) return; if (!f.files || !f.files.length) bad.push(f); });
      if (form.hasAttribute('data-wizard') && (!scope || scope.dataset.step === '3')) {
        var bg = $('[data-bg]', form).value;
        if (bg === 'upload') { var fi = $('[name=image]', form); if (!fi.files || !fi.files.length) bad.push(fi); }
        if (bg === 'ai') { var bp = $('[name=bg_prompt]', form); if (!clean(bp.value)) bad.push(bp); }
      }
      $$('.field__error', scope || form).forEach(function (e) { e.classList.remove('show'); });
      $$('[aria-invalid]', scope || form).forEach(function (e) { e.removeAttribute('aria-invalid'); });
      bad.forEach(function (f) {
        f.setAttribute('aria-invalid', 'true');
        var err = document.getElementById(f.getAttribute('aria-describedby')); if (err) err.classList.add('show');
      });
      if (bad.length) { var first = bad[0]; (first.type === 'file' ? first.closest('[data-drop]') || first : first).scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); try { first.focus({ preventScroll: true }); } catch (_) {} }
      return !bad.length;
    };
    form.addEventListener('submit', function (e) {
      if (!form._check()) { e.preventDefault(); if (form._go) { var bf = $('[aria-invalid=true]', form), st = bf && bf.closest('[data-step]'); if (st) form._go(+st.dataset.step); } return; }
      if (price() > bal) { e.preventDefault(); return; }
      if (submit) { submit.dataset.busy = '1'; submit.setAttribute('aria-disabled', 'true'); }
    });
  });

  /* ---------- мастер «Готовый ролик» ---------- */
  var wz = $('[data-wizard]');
  if (wz) {
    var steps = $$('[data-step]', wz), marks = $$('[data-steps] li', wz), at = 1;
    var preview = $('[data-preview]'), pSubs = $('[data-preview-subs]'), pImg = document.createElement('img');
    pImg.alt = ''; pImg.hidden = true; pImg.setAttribute('data-preview-img', ''); preview.insertBefore(pImg, preview.firstChild);
    var bgIn = $('[data-bg]', wz), grIn = $('[data-gradient]', wz);
    var tplStyle = { cartoon: 'yellow', sketch: 'yellow', anime: 'neon', comic: 'yellow', cinema: 'white', fairy: 'white' };

    function go(n) {
      at = n; wz.dataset.at = n;
      steps.forEach(function (s) { s.classList.toggle('is-active', +s.dataset.step === n); });
      marks.forEach(function (li, i) {
        li.classList.toggle('is-done', i + 1 < n); li.classList.toggle('is-now', i + 1 === n);
        li.querySelector('b').textContent = i + 1 < n ? '✓' : i + 1;
      });
      var top = wz.getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
      var h = $('[data-step="' + n + '"] h2', wz); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    wz._go = go;
    wz.addEventListener('click', function (e) {
      if (e.target.closest('[data-next]')) { var cur = $('[data-step="' + at + '"]', wz); if (wz._check(cur)) go(at + 1); }
      if (e.target.closest('[data-prev]')) go(at - 1);
    });
    marks.forEach(function (li, i) { li.style.cursor = 'pointer'; li.addEventListener('click', function () { if (i + 1 < at) go(i + 1); }); });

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
  }

  /* ---------- пароль: показать ---------- */
  $$('[data-pw]').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.parentNode.querySelector('input'); var show = i.type === 'password';
      i.type = show ? 'text' : 'password'; b.setAttribute('aria-label', show ? TX.hide : TX.show); b.setAttribute('aria-pressed', show);
    });
  });

  /* ---------- страница задачи: ждём результат ---------- */
  var job = $('[data-job]');
  if (job) {
    var t0 = Date.now(), tm = $('[data-timer]');
    setInterval(function () { if (tm) { var s = Math.round((Date.now() - t0) / 1000); tm.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); } }, 1000);
    setInterval(function () {
      fetch('/job/' + job.dataset.job + '/status', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
        .then(function (d) { if (d.status === 'done' || d.status === 'failed') location.reload(); }).catch(function () {});
    }, 3000);
  }
})();
