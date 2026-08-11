/* ==========================================================================
   Toronto Dance Spot — socialballroom.ca
   No framework, no build step, no third-party JavaScript.
   ========================================================================== */
(function () {
  'use strict';

  /* ========================================================================
     1. CONFIG — CONNECT THE SPREADSHEET (one link, that's it)
     ------------------------------------------------------------------------
     1. Upload TDS-Schedule-socialballroom.xlsx to Google Drive, open it with
        Google Sheets.
     2. Share → General access → "Anyone with the link" → Viewer.
     3. Copy the link from the browser bar and paste it as `url` below.

        It looks like:
        https://docs.google.com/spreadsheets/d/1AbC...XyZ/edit#gid=0

     That is the whole setup. From then on the site reads the sheet directly,
     so an edit in Google Sheets shows up on the site — no publishing step, no
     re-uploading, no developer.

     Leave `url` blank and the page shows the built-in demo schedule instead,
     so the site never looks broken before the sheet is connected.
     ===================================================================== */
  var SHEET = {
    url: 'https://docs.google.com/spreadsheets/d/1UQrE1RLZfB4QUZtcw1T1VDw_6-mlFSeO/edit',

    /* Tab names — must match the spreadsheet exactly. */
    weeklyTab: 'WeeklyClasses',
    eventsTab: 'SpecialEvents',

    /* How often to re-check the sheet while a visitor has the page open,
       in minutes. 0 turns live refresh off. The sheet is also re-checked
       whenever someone returns to the tab. */
    refreshMinutes: 10,

    /* Only needed if you used the older File → Share → Publish to web route.
       Paste the two published .csv links here and they take priority. */
    weeklyCsv: '',
    eventsCsv: ''
  };

  var PHONE_DISPLAY = '647-937-9378';
  var PHONE_HREF = 'tel:+16479379378';

  /* Built-in copy of the spreadsheet, used only while SHEET.url is blank. */
  var SEED = {
    weeklyClasses:
      'Day,StartTime,EndTime,ClassName,Level,DropInPrice,FiveWeekPrice,Notes,Show\n' +
      'Wednesday,6:30pm,7:30pm,General Dancing - Starter,Starter,$31 +HST,$115 +HST,No previous experience necessary,no\n' +
      'Wednesday,7:30pm,8:30pm,General Dancing - Beginner,Beginner,$31 +HST,$115 +HST,No previous experience necessary,no\n' +
      'Wednesday,8:00pm,9:00pm,General Dancing - Intro to Ballroom,Intermediate,$31 +HST,$115 +HST,"Couples don\'t pay HST on 5-week passes",yes\n' +
      'Wednesday,8:30pm,9:30pm,Ballroom Club,Experienced,$31 +HST,$115 +HST,Previous experience required,no\n',
    specialEvents:
      'Date,Title,StartTime,EndTime,Price,Notes,Show\n' +
      '2026-08-21,Argentine Tango Class & Teacher-Supported Practica,8:00pm,11:00pm,Class + practica $25 - Practica only $15,Roughly every third Friday at St. Olave\'s,no\n' +
      '2026-09-11,Wedding Dance Crash Course,7:30pm,9:30pm,$150 +HST per couple,Covers the material of your first 2-3 private classes,no\n'
  };

  /* ========================================================================
     2. Small helpers
     ===================================================================== */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function icon(id, cls) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  /* ========================================================================
     3. CSV parser (RFC 4180: quoted fields, embedded commas / newlines / "")
     ===================================================================== */
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var i = 0;

    text = String(text).replace(/^﻿/, '');

    while (i < text.length) {
      var c = text.charAt(i);

      if (inQuotes) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i += 2; continue; }
          inQuotes = false; i++; continue;
        }
        field += c; i++; continue;
      }

      if (c === '"') { inQuotes = true; i++; continue; }
      if (c === ',') { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }

      field += c; i++;
    }
    row.push(field);
    rows.push(row);

    return rows.filter(function (r) {
      return r.some(function (cell) { return String(cell).trim() !== ''; });
    });
  }

  /* Turn CSV text into objects keyed by the header row. */
  function toObjects(text) {
    var rows = parseCSV(text);
    if (rows.length < 2) return [];
    var head = rows[0].map(function (h) { return String(h).trim(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (key, idx) { o[key] = (r[idx] == null ? '' : String(r[idx]).trim()); });
      return o;
    });
  }

  function isShown(row) {
    return String(row.Show || '').trim().toLowerCase() === 'yes';
  }

  /* ========================================================================
     4. Schedule rendering
     ===================================================================== */
  var DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function dayRank(name) {
    var idx = DAY_ORDER.indexOf(String(name || '').trim().toLowerCase());
    return idx === -1 ? 99 : idx;
  }

  function timeRank(t) {
    var m = String(t || '').match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])m?/i);
    if (!m) return 9999;
    var h = parseInt(m[1], 10) % 12;
    if (m[3].toLowerCase() === 'p') h += 12;
    return h * 60 + (m[2] ? parseInt(m[2], 10) : 0);
  }

  function buildDayCard(dayName, rows) {
    var card = el('article', 'sched-day');
    card.setAttribute('data-anim', '');

    var head = el('div', 'sched-day__head');
    head.appendChild(el('h3', 'sched-day__name', dayName));
    head.appendChild(el('span', 'sched-day__venue', "St. Olave's Anglican Church"));
    card.appendChild(head);

    rows.sort(function (a, b) { return timeRank(a.StartTime) - timeRank(b.StartTime); });

    rows.forEach(function (r) {
      var item = el('div', 'sched-row');

      var label = '';
      if (r.StartTime && r.EndTime) label = r.StartTime + ' – ' + r.EndTime;
      else if (r.StartTime || r.EndTime) label = r.StartTime || r.EndTime;

      var time = el('p', 'sched-row__time' + (label ? '' : ' sched-row__time--tba'));
      time.appendChild(icon('i-clock'));
      // A blank time cell is a gap in the sheet, not a class without a time —
      // say so rather than printing an empty chip.
      time.appendChild(document.createTextNode(label || 'Time TBA'));
      item.appendChild(time);

      /* Everything except the time lives in one column, so the row survives
         the client adding or removing columns in the spreadsheet. */
      var body = el('div', 'sched-row__body');

      var name = el('h4', 'sched-row__name');
      name.appendChild(document.createTextNode(r.ClassName || 'Class'));
      if (r.Level) name.appendChild(el('span', 'sched-row__level', r.Level));
      body.appendChild(name);

      /* Optional columns — shown only when the spreadsheet carries them. */
      var start = (r.CourseStartDate || '').trim();
      var length = (r.CourseLength || '').trim();
      if (start || length) {
        var run = el('p', 'sched-row__run');
        run.appendChild(icon('i-cal'));
        var bits = [];
        if (start) {
          bits.push(/^(t\.?b\.?[ad]\.?|n\/a|tbc|-{1,2})$/i.test(start)
            ? 'Next start date TBA'
            : 'Starts ' + start);
        }
        if (length) bits.push(length);
        run.appendChild(document.createTextNode(bits.join(' · ')));
        body.appendChild(run);
      }

      var prices = el('p', 'sched-row__prices');
      if (r.DropInPrice) {
        var d = el('span', null);
        d.appendChild(document.createTextNode('Drop-in '));
        d.appendChild(el('b', null, r.DropInPrice));
        prices.appendChild(d);
      }
      if (r.FiveWeekPrice) {
        var f = el('span', null);
        f.appendChild(document.createTextNode('5-week pass '));
        f.appendChild(el('b', null, r.FiveWeekPrice));
        prices.appendChild(f);
      }
      if (prices.childNodes.length) body.appendChild(prices);

      if (r.Notes) body.appendChild(el('p', 'sched-row__notes', r.Notes));

      item.appendChild(body);
      card.appendChild(item);
    });

    return card;
  }

  function renderSchedule(rows, meta) {
    var root = $('#scheduleRoot');
    if (!root) return;
    root.innerHTML = '';
    root.setAttribute('aria-busy', 'false');

    var visible = rows.filter(isShown);

    if (!visible.length) {
      var empty = el('div', 'sched-empty');
      empty.setAttribute('data-anim', '');
      empty.appendChild(el('h3', 'h3', 'Next course dates are being finalised'));
      var p = el('p', null, 'Our Ballroom and General Dancing classes run on Wednesday evenings at St. Olave\'s. Call us for the next start date and we\'ll save you a spot.');
      empty.appendChild(p);
      var a = el('a', 'btn btn--outline');
      a.href = PHONE_HREF;
      a.appendChild(icon('i-phone'));
      a.appendChild(document.createTextNode('Call ' + PHONE_DISPLAY));
      empty.appendChild(a);
      root.appendChild(empty);
      observeAnimated(root);
      return;
    }

    var byDay = {};
    visible.forEach(function (r) {
      var key = String(r.Day || 'Class').trim();
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(r);
    });

    var dayNames = Object.keys(byDay);
    var grid = el('div', 'sched-grid' + (dayNames.length <= 2 ? ' sched-grid--' + dayNames.length : ''));
    dayNames
      .sort(function (a, b) { return dayRank(a) - dayRank(b); })
      .forEach(function (day, i) {
        var card = buildDayCard(day, byDay[day]);
        if (i) card.setAttribute('data-anim-delay', String(Math.min(i, 5)));
        grid.appendChild(card);
      });
    root.appendChild(grid);

    if (meta && meta.note) {
      root.appendChild(el('p', 'sched-note', meta.note));
    }

    observeAnimated(root);
  }

  function renderEvents(rows, meta) {
    var root = $('#eventsRoot');
    if (!root) return;
    root.innerHTML = '';

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var upcoming = rows.filter(isShown).map(function (r) {
      var m = String(r.Date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return null;
      var d = new Date(+m[1], +m[2] - 1, +m[3]);
      if (isNaN(d.getTime()) || d < today) return null;
      r._date = d;
      return r;
    }).filter(Boolean);

    upcoming.sort(function (a, b) { return a._date - b._date; });

    if (!upcoming.length) {
      var none = el('div', 'sched-empty');
      none.setAttribute('data-anim', '');
      none.appendChild(el('h3', 'h3', 'No special events on the calendar right now'));
      none.appendChild(el('p', null, 'Workshops, practicas and socials are added here as soon as they are booked. Follow us on Facebook or give us a call to hear about the next one first.'));
      var link = el('a', 'link-arrow');
      link.href = 'https://torontodancespot.com/events/';
      link.target = '_blank';
      link.rel = 'noopener';
      link.appendChild(document.createTextNode('See all Toronto Dance Spot events '));
      link.appendChild(icon('i-arrow'));
      none.appendChild(link);
      root.appendChild(none);
      observeAnimated(root);
      return;
    }

    upcoming.forEach(function (r, i) {
      var card = el('article', 'event');
      card.setAttribute('data-anim', '');
      if (i) card.setAttribute('data-anim-delay', String(Math.min(i, 5)));

      var d = r._date;
      var date = el('div', 'event__date');
      var stack = el('div', null);
      stack.appendChild(el('span', 'event__day', String(d.getDate())));
      stack.appendChild(el('span', 'event__wd', WEEKDAYS[d.getDay()]));
      date.appendChild(stack);
      date.appendChild(el('span', 'event__mo', MONTHS[d.getMonth()] + ' ' + d.getFullYear()));
      card.appendChild(date);

      var body = el('div', null);
      body.appendChild(el('h3', 'h3 event__title', r.Title || 'Event'));

      var meta2 = el('p', 'event__meta');
      if (r.StartTime) {
        var t = el('span', null);
        t.appendChild(icon('i-clock'));
        t.appendChild(document.createTextNode(r.StartTime + (r.EndTime ? ' – ' + r.EndTime : '')));
        meta2.appendChild(t);
      }
      if (r.Price) {
        var pr = el('span', null);
        pr.appendChild(icon('i-tag'));
        pr.appendChild(document.createTextNode(r.Price));
        meta2.appendChild(pr);
      }
      if (meta2.childNodes.length) body.appendChild(meta2);
      if (r.Notes) body.appendChild(el('p', 'event__notes', r.Notes));
      card.appendChild(body);

      root.appendChild(card);
    });

    if (meta && meta.note) root.appendChild(el('p', 'sched-note', meta.note));
    observeAnimated(root);
  }

  function scheduleError() {
    var root = $('#scheduleRoot');
    if (root) {
      root.innerHTML = '';
      root.setAttribute('aria-busy', 'false');
      var box = el('div', 'sched-error');
      box.appendChild(el('h3', 'h3', 'The schedule is taking a moment'));
      box.appendChild(el('p', null, 'We could not load the timetable just now. Call ' + PHONE_DISPLAY + ' for the current schedule and we will talk you through it.'));
      var actions = el('div', null);
      var call = el('a', 'btn btn--outline');
      call.href = PHONE_HREF;
      call.appendChild(icon('i-phone'));
      call.appendChild(document.createTextNode('Call ' + PHONE_DISPLAY));
      actions.appendChild(call);
      box.appendChild(actions);
      root.appendChild(box);
    }
    var ev = $('#eventsRoot');
    if (ev) ev.innerHTML = '';
  }

  function warn(msg) {
    if (window.console && console.warn) console.warn('[schedule] ' + msg);
  }

  /* Pull the file id out of any Google Sheets link the client might paste. */
  function sheetId(url) {
    var m = String(url || '').match(/\/spreadsheets\/d\/(?:e\/)?([a-zA-Z0-9-_]{20,})/);
    return m ? m[1] : null;
  }

  /* The gviz endpoint returns CSV for any sheet shared as "anyone with the
     link", sends CORS headers, and reflects edits immediately — no
     publish-to-web step and none of its ~5 minute cache. */
  function tabUrl(id, tabName) {
    return 'https://docs.google.com/spreadsheets/d/' + id +
      '/gviz/tq?tqx=out:csv&sheet=' + encodeURIComponent(tabName);
  }

  function fetchCSV(url, bust) {
    var u = url + (bust ? (url.indexOf('?') > -1 ? '&' : '?') + '_=' + bust : '');
    return fetch(u, { cache: 'no-store', credentials: 'omit' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (text) {
      // A sheet that is not link-shared answers with a sign-in HTML page.
      if (/^\s*</.test(text)) {
        throw new Error('not public — set the sheet to "Anyone with the link → Viewer"');
      }
      return text;
    });
  }

  /* Resolve the two tab URLs from whichever config style is filled in. */
  function resolveSources() {
    if (SHEET.weeklyCsv || SHEET.eventsCsv) {
      return { weekly: SHEET.weeklyCsv || null, events: SHEET.eventsCsv || null };
    }
    var id = sheetId(SHEET.url);
    if (!id) {
      if (SHEET.url) warn('could not read a sheet id from SHEET.url — showing the built-in schedule');
      return null;
    }
    return { weekly: tabUrl(id, SHEET.weeklyTab), events: tabUrl(id, SHEET.eventsTab) };
  }

  var lastCSV = { weekly: null, events: null };
  var loadedOnce = false;

  function applySchedule(weeklyText, eventsText) {
    // Re-rendering restarts the reveal animations, so only touch the DOM when
    // the spreadsheet has genuinely changed.
    if (weeklyText !== null && weeklyText !== lastCSV.weekly) {
      lastCSV.weekly = weeklyText;
      renderSchedule(toObjects(weeklyText), null);
    }
    if (eventsText !== null && eventsText !== lastCSV.events) {
      lastCSV.events = eventsText;
      renderEvents(toObjects(eventsText), null);
    }
    loadedOnce = true;
  }

  function loadSchedule(src, isRefresh) {
    var bust = isRefresh ? String(new Date().getTime()) : '';
    var weekly = src.weekly
      ? fetchCSV(src.weekly, bust)
      : Promise.resolve(SEED.weeklyClasses);
    var events = src.events
      ? fetchCSV(src.events, bust).catch(function (e) { warn('events tab: ' + e.message); return ''; })
      : Promise.resolve(SEED.specialEvents);

    return Promise.all([weekly, events]).then(function (both) {
      applySchedule(both[0], both[1] === '' ? null : both[1]);
    }).catch(function (err) {
      warn(err.message);
      // A failed refresh must never wipe a schedule that is already on screen.
      if (!loadedOnce) scheduleError();
    });
  }

  function initSchedule() {
    var src = resolveSources();

    if (!src) {
      // Demo mode — parses the built-in copy through the same code path.
      applySchedule(SEED.weeklyClasses, SEED.specialEvents);
      return;
    }

    loadSchedule(src, false);

    /* Keep it live. The sheet is re-read on a timer and whenever someone comes
       back to the tab, so a page left open on a phone still shows tonight's
       classes after Ania edits them. */
    var mins = Number(SHEET.refreshMinutes) || 0;
    var lastCheck = new Date().getTime();

    if (mins > 0) {
      window.setInterval(function () {
        if (document.hidden) return;      // don't poll a backgrounded tab
        lastCheck = new Date().getTime();
        loadSchedule(src, true);
      }, mins * 60 * 1000);

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) return;
        var now = new Date().getTime();
        if (now - lastCheck < 60 * 1000) return;   // just glanced away
        lastCheck = now;
        loadSchedule(src, true);
      });
    }
  }

  /* ========================================================================
     5. Scroll reveals
        A plain list swept from the shared rAF scroll frame. No observer to
        misfire, and the list empties as elements reveal, so the cost of the
        sweep falls to zero once the visitor has read the page.
     ===================================================================== */
  var pending = [];

  function reveal(node) {
    node.classList.add('is-in');
    window.setTimeout(function () { node.classList.add('is-done'); }, 1000);
  }

  function sweepReveals() {
    if (!pending.length) return;
    var limit = window.innerHeight * 0.9;
    for (var i = pending.length - 1; i >= 0; i--) {
      var n = pending[i];
      if (!n.isConnected) { pending.splice(i, 1); continue; }
      if (n.getBoundingClientRect().top < limit) {
        reveal(n);
        pending.splice(i, 1);
      }
    }
  }

  function observeAnimated(root) {
    var targets = $$('[data-anim]', root || document).filter(function (n) {
      return !n.classList.contains('is-in') && pending.indexOf(n) === -1;
    });
    if (!targets.length) return;

    if (reduceMotion.matches) {
      targets.forEach(function (n) { n.classList.add('is-in', 'is-done'); });
      return;
    }

    targets.forEach(function (n) { pending.push(n); });
    sweepReveals();
  }

  /* Belt and braces: if anything is still hidden after 8 seconds — a stalled
     font, a paused tab, an engine quirk — show it. Never hide copy from a
     visitor because an animation did not run. */
  window.setTimeout(function () {
    while (pending.length) reveal(pending.pop());
  }, 8000);

  /* ========================================================================
     6. Header, progress bar, scrollspy, parallax, back-to-top
        — one scroll listener, all work batched into a single rAF frame.
     ===================================================================== */
  function initScrollEffects() {
    var header = $('#siteHeader');
    var bar = $('#scrollBar');
    var toTop = $('#toTop');
    var thumbBar = $('#thumbBar');
    var parallax = $$('[data-parallax]');
    var navLinks = $$('.nav__list a[href^="#"]');
    var sections = navLinks.map(function (a) { return $(a.getAttribute('href')); }).filter(Boolean);
    var ticking = false;
    var lastActive = null;

    function frame() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop;
      var vh = window.innerHeight;
      var docH = document.documentElement.scrollHeight - vh;

      sweepReveals();

      if (header) header.classList.toggle('is-stuck', y > 40);

      if (bar) {
        var pct = docH > 0 ? Math.min(1, Math.max(0, y / docH)) : 0;
        bar.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
      }

      var pastHero = y > vh * 0.9;
      if (toTop) {
        toTop.classList.toggle('is-on', pastHero);
        toTop.hidden = !pastHero;
      }
      if (thumbBar) thumbBar.classList.toggle('is-on', pastHero);

      if (!reduceMotion.matches) {
        for (var i = 0; i < parallax.length; i++) {
          var node = parallax[i];
          var rect = node.getBoundingClientRect();
          if (rect.bottom < -200 || rect.top > vh + 200) continue;
          var speed = parseFloat(node.getAttribute('data-parallax')) || 0;
          var offset = (rect.top + rect.height / 2 - vh / 2) * speed;
          var base = node.classList.contains('watermark') ? 'translate(-50%,-50%) ' : '';
          node.style.transform = base + 'translate3d(0,' + offset.toFixed(1) + 'px,0)';
        }
      }

      var active = null;
      for (var s = 0; s < sections.length; s++) {
        if (sections[s].getBoundingClientRect().top <= vh * 0.35) active = sections[s].id;
      }
      if (active !== lastActive) {
        lastActive = active;
        navLinks.forEach(function (a) {
          if (a.getAttribute('href') === '#' + active) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      }
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(frame);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    frame();

    if (toTop) {
      toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      });
    }
  }

  /* ========================================================================
     7. Mobile navigation (focus trap + escape + scrim)
     ===================================================================== */
  function initNav() {
    var nav = $('#primaryNav');
    var openBtn = $('[data-nav-open]');
    var scrim = $('.nav-scrim');
    if (!nav || !openBtn) return;

    var lastFocused = null;

    function focusables() {
      return $$('a[href], button:not([disabled])', nav).filter(function (n) {
        return n.offsetParent !== null;
      });
    }

    function open() {
      lastFocused = document.activeElement;
      nav.classList.add('is-open');
      openBtn.setAttribute('aria-expanded', 'true');
      document.body.classList.add('is-locked');
      if (scrim) { scrim.hidden = false; window.requestAnimationFrame(function () { scrim.classList.add('is-on'); }); }
      // The drawer transitions out of visibility:hidden — a focus() fired in the
      // same tick is dropped, so wait for the panel to actually be paintable.
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          var f = focusables();
          if (f.length) f[0].focus();
        });
      });
      document.addEventListener('keydown', onKey);
    }

    function close() {
      nav.classList.remove('is-open');
      openBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('is-locked');
      if (scrim) {
        scrim.classList.remove('is-on');
        window.setTimeout(function () { scrim.hidden = true; }, 320);
      }
      document.removeEventListener('keydown', onKey);
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    function onKey(e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) return;
      var first = f[0];
      var last = f[f.length - 1];
      // If focus escaped the drawer for any reason, pull it back in.
      if (!nav.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    openBtn.addEventListener('click', function () {
      if (nav.classList.contains('is-open')) close(); else open();
    });

    $$('[data-nav-close]').forEach(function (n) { n.addEventListener('click', close); });
    $$('a[href^="#"]', nav).forEach(function (a) { a.addEventListener('click', close); });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && nav.classList.contains('is-open')) close();
    });
  }

  /* ========================================================================
     8. Testimonials carousel (native scroll-snap + controls)
     ===================================================================== */
  function initQuotes() {
    var track = $('#quotesTrack');
    var dots = $('#quotesDots');
    if (!track) return;

    var slides = $$('.quote', track);
    if (slides.length < 2) { if (dots) dots.remove(); return; }

    var index = 0;

    if (dots) {
      slides.forEach(function (_, i) {
        var b = el('button', 'quotes__dot');
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-label', 'Testimonial ' + (i + 1) + ' of ' + slides.length);
        b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        b.addEventListener('click', function () { go(i); });
        dots.appendChild(b);
      });
    }

    function sync() {
      var i = Math.round(track.scrollLeft / track.clientWidth);
      i = Math.max(0, Math.min(slides.length - 1, i));
      if (i === index) return;
      index = i;
      if (dots) {
        $$('.quotes__dot', dots).forEach(function (d, di) {
          d.setAttribute('aria-selected', di === index ? 'true' : 'false');
        });
      }
    }

    function go(i) {
      index = (i + slides.length) % slides.length;
      track.scrollTo({ left: index * track.clientWidth, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      if (dots) {
        $$('.quotes__dot', dots).forEach(function (d, di) {
          d.setAttribute('aria-selected', di === index ? 'true' : 'false');
        });
      }
    }

    var t = null;
    track.addEventListener('scroll', function () {
      window.clearTimeout(t);
      t = window.setTimeout(sync, 90);
    }, { passive: true });

    var prev = $('[data-quote-prev]');
    var next = $('[data-quote-next]');
    if (prev) prev.addEventListener('click', function () { go(index - 1); });
    if (next) next.addEventListener('click', function () { go(index + 1); });

    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    });

    window.addEventListener('resize', function () { go(index); });
  }

  /* ========================================================================
     9. YouTube facades — no third-party script until the user clicks play
     ===================================================================== */
  function initVideos() {
    $$('[data-video]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-video');
        var start = btn.getAttribute('data-start') || '0';
        var frame = document.createElement('iframe');
        frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
          '?autoplay=1&rel=0&modestbranding=1&start=' + encodeURIComponent(start);
        frame.title = btn.getAttribute('aria-label') || 'Video';
        frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        frame.allowFullscreen = true;
        frame.loading = 'lazy';
        btn.replaceWith(frame);
      });
    });
  }

  /* Map facade — same deal as the videos: Google's map bundle is roughly
     1.6MB of script, so it only loads if a visitor asks to see the map. */
  function initMap() {
    var btn = $('#mapFacade');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var frame = document.createElement('iframe');
      frame.src = btn.getAttribute('data-map');
      frame.title = "Map showing St. Olave's Anglican Church, 360 Windermere Avenue, Toronto";
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.setAttribute('allowfullscreen', '');
      btn.replaceWith(frame);
    });
  }

  /* ========================================================================
     10. Misc
     ===================================================================== */
  function initHero() {
    var hero = $('.hero');
    if (!hero) return;
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () { hero.classList.add('is-ready'); });
    });
  }

  function initYear() {
    var y = $('#year');
    if (y) y.textContent = String(new Date().getFullYear());
  }

  /* Anchor clicks land below the fixed header even without smooth scroll. */
  function initAnchors() {
    $$('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href');
      if (!id || id === '#' || id.length < 2) return;
      a.addEventListener('click', function (e) {
        var target = document.getElementById(id.slice(1));
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.pageYOffset -
          (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hdr'), 10) || 84) - 8;
        window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        if (history.replaceState) history.replaceState(null, '', id);
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    });
  }

  /* ========================================================================
     Boot
     ===================================================================== */
  function boot() {
    initYear();
    initHero();
    initNav();
    initQuotes();
    initVideos();
    initMap();
    initAnchors();
    initScrollEffects();
    observeAnimated(document);
    initSchedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
