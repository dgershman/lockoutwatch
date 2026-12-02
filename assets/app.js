(function () {
  'use strict';
  var EXPIRY_DAY = Date.UTC(2026, 11, 1); // CBA expires Dec 1, 2026 at 11:59 p.m. ET
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function parse(s) { if (!s) return null; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? { y: +p[0], m: +p[1] - 1, d: +p[2] } : null; }
  function fmtDate(s) { var a = parse(s); return a ? MONTHS[a.m] + ' ' + a.d + ', ' + a.y : ''; }
  function fmtRange(s, e) {
    var a = parse(s), b = parse(e);
    if (!a) return '';
    if (!b) return fmtDate(s);
    if (a.m === b.m && a.y === b.y) return MONTHS[a.m] + ' ' + a.d + '-' + b.d + ', ' + a.y;
    return MONTHS[a.m] + ' ' + a.d + ' to ' + MONTHS[b.m] + ' ' + b.d + ', ' + b.y;
  }
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : null; }
  function sideColor(side) { return side === 'MLB' ? 'var(--mlb)' : side === 'MLBPA' ? 'var(--mlbpa)' : 'var(--neutral)'; }
  function setText(id, v) { var n = $(id); if (n) { n.textContent = v == null ? '' : String(v); n.classList.remove('skel'); } }
  function load(name) {
    return fetch('/data/' + name + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(name); return r.json(); });
  }

  function bars(container, rows, fmt, colorFn) {
    var max = rows.reduce(function (m, r) { return Math.max(m, r.value); }, 0) || 1;
    container.replaceChildren.apply(container, rows.map(function (r) {
      var row = el('div', 'bar-row');
      var lab = el('div', 'bar-lab', r.label);
      if (r.sub) lab.appendChild(el('span', 'bar-sub', r.sub));
      row.appendChild(lab);
      var track = el('div', 'bar-track');
      var bar = el('div', r.cls ? 'bar ' + r.cls : 'bar');
      bar.style.width = 'calc(' + (r.value / max * 100).toFixed(2) + '% - 70px)';
      bar.style.background = colorFn(r);
      track.append(bar, el('span', 'bar-val', fmt(r.value)));
      row.appendChild(track);
      return row;
    }));
  }

  function renderStatus(rows) {
    var s = rows[0] || {};
    setText('headline', s.headline);
    setText('asof', fmtDate(s.as_of));
    setText('phase', s.phase);
    setText('phase_detail', s.phase_detail);
    var locked = s.lockout_day != null && s.lockout_day !== '';
    $('tile-pre').hidden = locked;
    $('tile-post').hidden = !locked;
    if (locked) setText('lockday', s.lockout_day);
    else {
      var today = parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()));
      var days = today ? Math.max(0, Math.round((EXPIRY_DAY - Date.UTC(today.y, today.m, today.d)) / 86400000)) : s.days_until_expiry;
      setText('days', days);
    }
    var lvl = +s.watch_level || 0;
    setText('level', lvl || '');
    var cls = lvl >= 4 ? 'on-bad' : lvl === 3 ? 'on-warn' : 'on-ok';
    Array.prototype.forEach.call($('meter').children, function (sp, i) { sp.className = i < lvl ? cls : ''; });
    setText('watch_label', s.watch_label);
    setText('next_date', fmtDate(s.next_milestone_date));
    setText('next_event', s.next_milestone);
    setText('latest_date', fmtDate(s.latest_date));
    setText('latest', s.latest);
    if (s.headline) document.title = 'Lockout Watch: ' + (s.phase || 'MLB lockout tracker') + ' (' + fmtDate(s.as_of) + ')';
  }

  function renderMoney(rows) {
    var money = function (v) { return '$' + (Math.round(v * 10) / 10) + 'M'; };
    var minFmt = function (v) { return v < 1 ? '$' + Math.round(v * 1000) + 'K' : '$' + (Math.round(v * 100) / 100) + 'M'; };
    var color = function (r) { return sideColor(r.side); };
    bars($('payroll'), rows.filter(function (r) { return r.metric === 'payroll'; }).map(function (r) { return { label: r.label, side: r.side, value: +r.value }; }), money, color);
    bars($('minimum'), rows.filter(function (r) { return r.metric === 'minimum'; }).map(function (r) { return { label: r.label, side: r.side, value: +r.value }; }), minFmt, color);
  }

  function gapClass(g) {
    var t = String(g || '').toLowerCase();
    if (t.indexOf('wide') === 0) return 'g-wide';
    if (t.indexOf('moderate') === 0) return 'g-moderate';
    if (t.indexOf('agreed') === 0) return 'g-agreed';
    if (t.indexOf('overlap') >= 0 || t.indexOf('common') >= 0) return 'g-overlap';
    return 'g-open';
  }

  function renderIssues(rows) {
    var body = $('issues-body');
    body.replaceChildren.apply(body, rows.map(function (r) {
      var tr = el('tr');
      ['issue', 'mlb', 'mlbpa'].forEach(function (k) { tr.appendChild(el('td', null, r[k])); });
      var td = el('td');
      td.appendChild(el('span', 'pill ' + gapClass(r.gap), r.gap));
      tr.appendChild(td);
      return tr;
    }));
  }

  function renderDates(rows) {
    var list = $('dates');
    var sorted = rows.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    list.replaceChildren.apply(list, sorted.map(function (r) {
      var li = el('li', r.state === 'done' ? 'is-done' : null);
      li.appendChild(el('div', 'when', fmtRange(r.date, r.end)));
      var what = el('div', 'what');
      var b = el('b', null, r.event);
      if (r.state === 'next' || r.state === 'done') b.appendChild(el('span', 'badge' + (r.state === 'done' ? ' done' : ''), r.state === 'next' ? 'Next up' : 'Done'));
      what.append(b, el('span', null, r.note));
      li.appendChild(what);
      return li;
    }));
  }

  var timelineRows = [];
  var side = 'All';
  function renderTimeline() {
    var list = $('timeline-list');
    var rows = timelineRows.filter(function (r) { return side === 'All' || r.side === side; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    list.replaceChildren.apply(list, rows.map(function (r) {
      var li = el('li');
      li.appendChild(el('div', 'when', fmtDate(r.date)));
      var what = el('div', 'what');
      var chip = el('span', 'chip');
      var dot = el('i'); dot.style.background = sideColor(r.side);
      chip.append(dot, r.side || '');
      what.append(chip, el('b', null, r.title), el('span', null, r.detail));
      var href = safeUrl(r.url);
      if (href) { var a = el('a', 'src', r.source || 'Source'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; what.appendChild(a); }
      li.appendChild(what);
      return li;
    }));
  }
  document.querySelectorAll('.filters button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      side = btn.getAttribute('data-side');
      document.querySelectorAll('.filters button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      renderTimeline();
    });
  });

  function renderStoppages(rows) {
    var data = rows.map(function (s) {
      var days = Math.round((Date.parse(s.end) - Date.parse(s.start)) / 86400000) + 1;
      var sub = '';
      if (s.games != null && s.games !== '') {
        var g = +s.games;
        sub = g === 0 ? 'No games missed' : g.toLocaleString('en-US') + ' games missed';
        if (s.games_note) sub += ', ' + s.games_note;
      }
      return { label: s.label + ' ' + String(s.type).toLowerCase(), sub: sub, type: s.type, value: days };
    });
    var live = liveLockout(rows, data);
    if (live) data.push(live);
    bars($('stoppages'), data, function (v) { return v + (v === 1 ? ' day' : ' days'); }, function (r) { return r.type === 'Lockout' ? 'var(--mlb)' : 'var(--mlbpa)'; });
  }

  // The current lockout, counted live in Eastern time until the refresh job records its end in stoppages.json.
  function liveLockout(rows, past) {
    if (rows.some(function (s) { return String(s.label).indexOf('2026') === 0; })) return null;
    var t = parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()));
    var s = parse(LOCKOUT_START);
    if (!t || !s) return null;
    var start = Date.UTC(s.y, s.m, s.d);
    var days = Math.round((Date.UTC(t.y, t.m, t.d) - start) / 86400000) + 1;
    if (days < 1) return null;
    var sub = 'Day ' + days + ' and counting';
    var next = past.filter(function (p) { return p.value >= 99 && p.value >= days; }).sort(function (x, y) { return x.value - y.value; })[0];
    if (next) {
      var d = new Date(start + next.value * 86400000);
      var when = MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
      var longest = past.every(function (p) { return p.value <= next.value; });
      sub += '. Passes the ' + next.label + ' (' + next.value + ' days)' + (longest ? ', the longest ever,' : '') + ' on ' + when;
    } else {
      sub += '. The longest work stoppage in baseball history';
    }
    return { label: '2026-27 lockout', sub: sub, type: 'Lockout', value: days, cls: 'live' };
  }

  function renderNews(rows) {
    var list = $('news');
    var sorted = rows.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    list.replaceChildren.apply(list, sorted.map(function (r) {
      var li = el('li');
      li.appendChild(el('div', 'when', fmtDate(r.date)));
      var what = el('div', 'what');
      what.appendChild(el('span', null, r.outlet));
      var href = safeUrl(r.url);
      var head;
      if (href) { head = el('a', null, r.headline); head.href = href; head.target = '_blank'; head.rel = 'noopener'; head.style.fontWeight = '600'; }
      else head = el('b', null, r.headline);
      what.append(head, el('span', null, r.summary));
      li.appendChild(what);
      return li;
    }));
  }

  function renderConfig(cfg) {
    var nl = safeUrl(cfg.newsletter_url);
    if (nl) { $('signup-link').href = nl; $('signup').hidden = false; }
    var offers = (cfg.offers || []).filter(function (o) { return safeUrl(o.url); });
    if (!offers.length) return;
    var box = $('offers');
    box.replaceChildren.apply(box, offers.map(function (o) {
      var card = el('div', 'card offer');
      card.append(el('p', 'tile-label', o.label), el('h2', null, o.title), el('p', 'small', o.body));
      var items = (o.items || []).filter(function (it) { return safeUrl(it.url); });
      if (items.length) {
        var ul = el('ul', 'picks');
        items.forEach(function (it) {
          var li = el('li');
          var link = el('a', null, it.title);
          link.href = safeUrl(it.url); link.target = '_blank'; link.rel = 'sponsored noopener';
          link.addEventListener('click', function () { if (typeof window.gtag === 'function') window.gtag('event', 'affiliate_click', { partner: o.partner || o.id, offer: o.id, item: it.title }); });
          li.append(link, el('span', null, it.note));
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }
      var a = el('a', 'btn', o.cta + (o.partner ? ' at ' + o.partner : ''));
      a.href = safeUrl(o.url); a.target = '_blank'; a.rel = 'sponsored noopener';
      a.addEventListener('click', function () { if (typeof window.gtag === 'function') window.gtag('event', 'affiliate_click', { partner: o.partner || o.id, offer: o.id }); });
      card.appendChild(a);
      return card;
    }));
    $('offers-wrap').hidden = false;
  }

  function renderXPosts(rows) {
    var box = $('xposts');
    var list = rows.filter(function (r) { return safeUrl(r.url); });
    if (!list.length) { $('insiders').hidden = true; return; }
    box.replaceChildren.apply(box, list.map(function (r) {
      var bq = el('blockquote', 'twitter-tweet');
      bq.setAttribute('data-dnt', 'true');
      bq.setAttribute('data-conversation', 'none');
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) bq.setAttribute('data-theme', 'dark');
      var p = el('p', null, r.label + ' (' + r.who + ', ' + fmtDate(r.date) + ')');
      var a = el('a', null, 'View on X'); a.href = safeUrl(r.url.replace('https://x.com/', 'https://twitter.com/'));
      bq.append(p, a);
      return bq;
    }));
    var s = document.createElement('script');
    s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8';
    document.body.appendChild(s);
  }

  function utc(s) { var a = parse(s); return a ? Date.UTC(a.y, a.m, a.d) : NaN; }
  var LOCKOUT_START = '2026-12-02';
  var SCEN_COLORS = { A: 'var(--ok)', B: 'var(--warn)', C: 'var(--bad)' };

  function renderTrack(box, scenarios) {
    var t0 = utc(LOCKOUT_START), t1 = utc('2027-07-01');
    var pos = function (s) { return Math.max(0, Math.min(100, (utc(s) - t0) / (t1 - t0) * 100)); };
    var line = el('div', 'track-line');
    var kids = [line];
    [['2026-12-02', 'Dec'], ['2027-01-01', 'Jan'], ['2027-02-01', 'Feb'], ['2027-03-01', 'Mar'], ['2027-04-01', 'Apr'], ['2027-05-01', 'May'], ['2027-06-01', 'Jun'], ['2027-07-01', 'Jul']].forEach(function (m) {
      var tk = el('span', 'track-month', m[1]); tk.style.left = pos(m[0]) + '%'; kids.push(tk);
    });
    [['2027-02-09', 'Spring training'], ['2027-03-24', 'Opening Day'], ['2027-05-31', '60-game mark']].forEach(function (r) {
      var ref = el('span', 'track-ref'); ref.style.left = pos(r[0]) + '%';
      ref.appendChild(el('span', 'track-ref-label', r[1])); kids.push(ref);
    });
    scenarios.forEach(function (s) {
      var mk = el('span', 'track-mark', s.id);
      mk.style.left = pos(s.end_date) + '%';
      mk.style.background = SCEN_COLORS[s.id] || 'var(--neutral)';
      mk.title = s.name + ': ends ' + s.end_window;
      kids.push(mk);
    });
    box.replaceChildren.apply(box, kids);
  }

  function renderOutlook(o) {
    var scen = (o.scenarios || []).slice();
    setText('outlook-summary', o.summary);
    setText('outlook-method', o.method);
    setText('outlook-reason', o.updated_reason);
    setText('outlook-asof', fmtDate(o.as_of));
    renderTrack($('outlook-track'), scen);
    var top = scen.reduce(function (m, s) { return (+s.odds || 0) > (+m.odds || 0) ? s : m; }, scen[0] || {});
    var box = $('scenarios');
    box.replaceChildren.apply(box, scen.map(function (s) {
      var c = el('div', 'scen' + (s === top ? ' scen-top' : ''));
      var color = SCEN_COLORS[s.id] || 'var(--neutral)';
      var head = el('div', 'scen-head');
      var badge = el('span', 'scen-badge', s.id); badge.style.background = color;
      head.append(badge, el('b', null, s.name));
      if (s === top) head.appendChild(el('span', 'badge', 'Most likely'));
      var odds = el('div', 'scen-odds');
      odds.append(el('span', 'scen-pct', (+s.odds || 0) + '%'), el('span', 'small', 'our odds'));
      var bar = el('div', 'scen-bar'); var fill = el('i'); fill.style.width = Math.max(2, +s.odds || 0) + '%'; fill.style.background = color; bar.appendChild(fill);
      var days = Math.round((utc(s.end_date) - utc(LOCKOUT_START)) / 86400000) + 1;
      var dl = el('dl', 'scen-facts');
      [['Ends', s.end_window], ['Lockout length', isNaN(days) ? '' : 'About ' + days + ' days'], ['The season', s.season_impact]].forEach(function (kv) {
        if (!kv[1]) return; dl.append(el('dt', null, kv[0]), el('dd', null, kv[1]));
      });
      c.append(head, odds, bar, dl, el('p', 'small scen-how', s.how_it_ends));
      if ((s.signals || []).length) {
        c.appendChild(el('p', 'scen-sig-h', 'Signs it is happening'));
        var ul = el('ul', 'scen-sig'); s.signals.forEach(function (x) { ul.appendChild(el('li', null, x)); }); c.appendChild(ul);
      }
      return c;
    }));
    var common = $('common');
    common.replaceChildren.apply(common, (o.common_ground || []).map(function (x) { return el('li', null, x); }));
    var mid = $('middle');
    mid.replaceChildren.apply(mid, (o.middle_ground || []).map(function (m) {
      var c = el('div', 'mid');
      c.append(el('b', null, m.title), el('p', 'small', m.how));
      var dl = el('dl', 'mid-facts');
      [['Owners get', m.owners_get, 'var(--mlb)'], ['Players get', m.players_get, 'var(--mlbpa)'], ['Precedent', m.precedent, '']].forEach(function (kv) {
        if (!kv[1]) return; var dt = el('dt', null, kv[0]); if (kv[2]) dt.style.color = kv[2]; dl.append(dt, el('dd', null, kv[1]));
      });
      c.appendChild(dl);
      return c;
    }));
  }

  function fail(id) { var n = $(id); if (n) { n.classList.remove('skel'); n.textContent = 'Could not load this section. Try refreshing.'; } }

  load('status').then(renderStatus).catch(function () { fail('headline'); });
  load('money').then(renderMoney).catch(function () { fail('payroll'); });
  load('issues').then(renderIssues).catch(function () {});
  load('outlook').then(renderOutlook).catch(function () { $('outlook').hidden = true; });
  load('key_dates').then(renderDates).catch(function () { fail('dates'); });
  load('timeline').then(function (r) { timelineRows = r; renderTimeline(); }).catch(function () { fail('timeline-list'); });
  load('stoppages').then(renderStoppages).catch(function () { fail('stoppages'); });
  load('xposts').then(renderXPosts).catch(function () { $('insiders').hidden = true; });
  load('news').then(renderNews).catch(function () { fail('news'); });
  fetch('/config.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(renderConfig).catch(function () {});
})();
