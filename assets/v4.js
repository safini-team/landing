/* Safini landing V4-A - newsletter, store links + nav behaviour, shared by en / ru / uz.
   Copy strings come from window.SAFINI_MSG, set inline on each language page. */
(function () {
  'use strict';

  // newsletter signups still land in the waiting-list table
  var API = 'https://api.safini.fun/v1/waiting-list';
  var APP_STORE = 'https://apps.apple.com/us/app/safini/id6761075183';
  var PLAY = 'https://play.google.com/store/apps/details?id=com.safini.app';
  var MSG = window.SAFINI_MSG || {};

  function say(el, text, state) {
    if (!el) return;
    el.textContent = text;
    el.setAttribute('data-state', state);
  }

  document.querySelectorAll('form.joinform').forEach(function (form) {
    var msgEl = document.getElementById(form.getAttribute('data-msg-target'));
    var btn = form.querySelector('button[type=submit]');
    var btnLabel = btn ? btn.textContent : '';

    form.addEventListener('submit', async function (e) {
      e.preventDefault();

      var field = form.querySelector('input[name=email]');
      var email = (field && field.value || '').trim();
      if (!email) return;

      if (btn) { btn.disabled = true; btn.textContent = MSG.sending || 'Subscribing…'; }
      say(msgEl, MSG.sending || 'Subscribing…', 'pending');

      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 10000);
      var rawUtm = new URLSearchParams(window.location.search).get('utm_source');
      var utmSource = rawUtm ? 'landing_page+' + rawUtm : 'landing_page';

      function reset() {
        if (btn) { btn.disabled = false; btn.textContent = btnLabel; }
      }

      try {
        var resp = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ email: email, utm_source: utmSource }),
          signal: controller.signal
        });
        clearTimeout(timer);

        if (resp.status === 201) {
          say(msgEl, MSG.ok || "You're subscribed.", 'ok');
          form.reset();
          reset();
          if (typeof gtag !== 'undefined') {
            gtag('event', 'newsletter_signup', {
              event_category: 'engagement',
              event_label: form.id || 'newsletter_form'
            });
          }
        } else if (resp.status === 409) {
          say(msgEl, MSG.duplicate || 'That email is already subscribed.', 'error');
          reset();
        } else {
          say(msgEl, MSG.error || 'Something went wrong. Please try again.', 'error');
          reset();
        }
      } catch (err) {
        clearTimeout(timer);
        say(msgEl, err.name === 'AbortError'
          ? (MSG.timeout || 'Timed out. Please try again.')
          : (MSG.error || 'Something went wrong. Please try again.'), 'error');
        reset();
      }
    });
  });

  // Download buttons go straight to the store on a phone, to #download elsewhere
  var ua = navigator.userAgent;
  var store = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? APP_STORE
    : /Android/.test(ua) ? PLAY : null;
  if (store) {
    document.querySelectorAll('a[data-store-link]').forEach(function (a) { a.href = store; });
  }

  // smooth scroll for in-page anchors, offset for the sticky nav
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      window.scrollTo({ top: target.offsetTop - 80, behavior: 'smooth' });
    });
  });
})();

/* Demo video: plays muted once it is on screen, pauses when it leaves.
   Chapters seek; with reduced motion it waits for the play button. */
(function () {
  'use strict';
  var stage = document.querySelector('.demo-stage');
  if (!stage) return;
  var video = stage.querySelector('video');
  var play = stage.querySelector('.demo-play');
  var sound = stage.querySelector('.demo-sound');
  var toggle = stage.querySelector('.demo-toggle');
  // Once the visitor pauses, scrolling never restarts it on its own.
  var userPaused = false;
  var chapters = Array.prototype.slice.call(document.querySelectorAll('.demo-chapters button'));
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var started = false;

  function start() {
    started = true;
    var p = video.play();
    if (p && p.catch) p.catch(function () { started = false; });
  }
  function label() {
    toggle.setAttribute('aria-label', toggle.getAttribute(video.paused ? 'data-play' : 'data-pause'));
  }
  video.addEventListener('play', function () { stage.classList.add('is-playing'); label(); });
  video.addEventListener('pause', function () { stage.classList.remove('is-playing'); label(); });
  play.addEventListener('click', function () { userPaused = false; start(); });
  function flip() {
    if (video.paused) { userPaused = false; start(); } else { userPaused = true; video.pause(); }
  }
  toggle.addEventListener('click', flip);
  video.addEventListener('click', flip);

  sound.addEventListener('click', function () {
    video.muted = !video.muted;
    stage.classList.toggle('has-sound', !video.muted);
    sound.setAttribute('aria-pressed', String(!video.muted));
    if (video.paused) { userPaused = false; start(); }
  });

  chapters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      video.currentTime = parseFloat(btn.getAttribute('data-at')) || 0;
      if (video.paused) { userPaused = false; start(); }
    });
  });
  video.addEventListener('timeupdate', function () {
    var t = video.currentTime;
    chapters.forEach(function (btn, i) {
      var from = parseFloat(btn.getAttribute('data-at'));
      var to = i + 1 < chapters.length ? parseFloat(chapters[i + 1].getAttribute('data-at')) : video.duration - 4.4;
      var on = t >= from && t < to;
      btn.setAttribute('aria-current', on ? 'true' : 'false');
      btn.style.setProperty('--p', on ? Math.min(100, ((t - from) / (to - from)) * 100) + '%' : t >= to ? '100%' : '0%');
    });
  });

  if (calm || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting && e.intersectionRatio > 0.5) {
        if (video.paused && !userPaused) start();
      } else if (!video.paused) {
        video.pause();
      }
    });
  }, { threshold: [0, 0.5, 1] }).observe(stage);
})();
