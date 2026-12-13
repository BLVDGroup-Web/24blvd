/* 24 BLVD bookings — staff page for every venue. Hone is the first venue switched on.
   Who sees what is decided by the database (booking_staff + row-level security); this page only follows it.
   All dates and times are venue time (Bangkok, UTC+7, no daylight saving). A "day" runs 06:00 to 06:00. */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {};
  var TZ = CFG.timezone || 'Asia/Bangkok', OFF = '+07:00';
  var sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'blvd-bookings-auth' } });
  var app = document.getElementById('app');
  var AREAS = ['counter', 'table', 'private'];
  var AREA_NAME = { counter: 'Counter', table: 'Table', private: 'Private room' };
  var STATUS_NAME = { requested: 'Request', confirmed: 'Booked', seated: 'Seated', finished: 'Finished', no_show: 'No-show', cancelled: 'Cancelled', declined: 'Declined' };

  var ST = {
    me: null, venueId: null, tab: 'today', date: serviceToday(), view: 'timeline',
    tables: [], hours: [], settings: null, bookings: [], blocks: [], requests: [], staff: [], invites: [],
    drawer: null, events: [], toast: null, authMode: 'signin', authMsg: '', newCode: null, channel: null, sound: true, busy: false
  };
  ST.view = window.innerWidth < 640 ? 'list' : 'timeline';
  (function () { try { ST.view = localStorage.getItem('blvd_bk_view') || ST.view; ST.sound = localStorage.getItem('blvd_bk_sound') !== 'off'; } catch (e) {} })();

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ymdOf(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  function serviceToday() { return ymdOf(new Date(Date.now() - 6 * 3600e3)); }
  function hm(iso) { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)); }
  function utcNoon(ymd) { var p = ymd.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)); }
  function addDays(ymd, n) { var d = utcNoon(ymd); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function weekday(ymd) { return utcNoon(ymd).getUTCDay(); }
  function longDate(ymd) { return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(utcNoon(ymd)); }
  function shortDate(iso) { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso)); }
  function isoAt(ymd, t) { return ymd + 'T' + t.slice(0, 5) + ':00' + OFF; }
  // a time on a service day: anything before 06:00 belongs to the night after midnight
  function isoService(ymd, t) { return isoAt(t.slice(0, 5) < '06:00' ? addDays(ymd, 1) : ymd, t); }
  function serviceDateOf(iso) { return ymdOf(new Date(new Date(iso).getTime() - 6 * 3600e3)); }
  function venue() { return (ST.me && ST.me.venues || []).filter(function (v) { return v.id === ST.venueId; })[0] || null; }
  function role() { var v = venue(); return ST.me && ST.me.admin ? 'admin' : (v ? v.role : null); }
  function canManage() { var r = role(); return r === 'admin' || r === 'manager'; }
  function tableName(id) { var t = ST.tables.filter(function (x) { return x.id === id; })[0]; return t ? t.name : '—'; }
  function guests(n) { return n + (n === 1 ? ' guest' : ' guests'); }

  function rpc(name, params) { return sb.rpc(name, params || {}).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function q(p) { return p.then(function (r) { if (r.error) throw r.error; return r.data; }); }
  var ERR = {
    slot_full: 'That table or time is already taken.', forbidden: 'You don’t have access to do that.', invalid_input: 'Please check the details.',
    invalid_invite: 'That code is wrong, used or expired.', not_found: 'Not found.', not_signed_in: 'Please sign in again.'
  };
  function errMsg(e) {
    if (!e) return 'Something went wrong.';
    if (e.code === '23P01') return ERR.slot_full;
    return ERR[e.message] || e.message || 'Something went wrong.';
  }
  function toast(msg, isErr) {
    ST.toast = { msg: msg, err: !!isErr, at: Date.now() };
    drawToast();
    var at = ST.toast.at; setTimeout(function () { if (ST.toast && ST.toast.at === at) { ST.toast = null; drawToast(); } }, isErr ? 7000 : 5000);
  }
  function drawToast() {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
    el.className = ST.toast ? 'toast' + (ST.toast.err ? ' err' : '') : '';
    el.setAttribute('role', ST.toast && ST.toast.err ? 'alert' : 'status');
    el.innerHTML = ST.toast ? ST.toast.msg : '';
    el.hidden = !ST.toast;
  }
  var audio = null;
  function beep() {
    if (!ST.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach(function (d) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d + 0.15);
        o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.16);
      });
    } catch (e) {}
  }

  // ---------- auth ----------
  function renderAuth() {
    var signup = ST.authMode === 'signup';
    app.innerHTML = '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a><span class="label">Bookings · Staff</span></div></header>' +
      '<main><section class="authbox"><span class="label">24 BLVD</span><h1>' + (signup ? 'Create account' : 'Staff sign in') + '</h1>' +
      '<form id="auth-form" class="fields" novalidate>' +
      (signup ? '<label class="field" for="a-code"><span>Invite code (from your manager)</span><input id="a-code" autocomplete="off" autocapitalize="characters" spellcheck="false" required value="' + esc(ST.authCode || '') + '"></label>' : '') +
      '<label class="field" for="a-email"><span>Email</span><input id="a-email" type="email" autocomplete="email" required value="' + esc(ST.authEmail || '') + '"></label>' +
      '<label class="field" for="a-pass"><span>Password' + (signup ? ' (at least 8 characters)' : '') + '</span><input id="a-pass" type="password" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" required minlength="' + (signup ? 8 : 1) + '"></label>' +
      (ST.authMsg ? '<div class="alert" role="alert">' + ST.authMsg + '</div>' : '') +
      '<button class="btn" id="a-signin" type="submit"' + (ST.busy ? ' disabled' : '') + '>' + (signup ? 'Create account' : 'Sign in') + '</button></form>' +
      '<p class="note">' + (signup ? 'Already have an account? ' : 'New to the team? Create your account with the invite code from your manager. ') +
      '<button class="linkbtn" type="button" data-act="authmode">' + (signup ? 'Sign in' : 'Create account') + '</button></p></section></main>';
    var em = document.getElementById(ST.authEmail ? 'a-pass' : (signup ? 'a-code' : 'a-email')); if (em) em.focus();
  }
  function doAuth() {
    if (ST.busy) return;
    var email = document.getElementById('a-email').value.trim(), pass = document.getElementById('a-pass').value;
    var codeIn = document.getElementById('a-code'); ST.authEmail = email; if (codeIn) ST.authCode = codeIn.value;
    if (!email || !pass) { ST.authMsg = 'Enter your email and password.'; return renderAuth(); }
    if (ST.authMode === 'signup') return joinWithCode(email, pass);
    ST.busy = true; ST.authMsg = ''; renderAuth();
    var p = sb.auth.signInWithPassword({ email: email, password: pass });
    p.then(function (r) {
      ST.busy = false;
      if (r.error) {
        ST.authMsg = r.error.code === 'signup_disabled' || /signups not allowed/i.test(r.error.message || '')
          ? 'New staff accounts are switched off right now. Ask an admin to set up your account.'
          : r.error.code === 'invalid_credentials' ? 'Wrong email or password.' : esc(r.error.message);
        return renderAuth();
      }
      if (!r.data.session) { ST.authMode = 'signin'; ST.authMsg = 'Account created. Check your email to confirm it, then sign in.'; return renderAuth(); }
      loadMe();
    }, function (e) { ST.busy = false; ST.authMsg = esc(errMsg(e)); renderAuth(); });
  }

  // New staff: the booking-join function creates the account only for a valid, unused invite code.
  var JOIN_ERR = {
    invalid_invite: 'That code is wrong, used or expired. Ask your manager for a new one.',
    email_exists: 'This email already has an account. Sign in instead, then enter the code.',
    weak_password: 'Use a password of at least 8 characters.',
    invalid_input: 'Check the code and the email address.'
  };
  function joinWithCode(email, pass) {
    var codeEl = document.getElementById('a-code'), code = codeEl ? codeEl.value : '';
    if (!code.trim()) { ST.authMsg = 'Enter the invite code from your manager.'; return renderAuth(); }
    if (pass.length < 8) { ST.authMsg = JOIN_ERR.weak_password; return renderAuth(); }
    ST.busy = true; ST.authMsg = ''; renderAuth();
    fetch(CFG.url + '/functions/v1/booking-join', {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key },
      body: JSON.stringify({ code: code, email: email, password: pass })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { ST.busy = false; ST.authMsg = JOIN_ERR[res.j && res.j.error] || 'Something went wrong. Please try again.'; return renderAuth(); }
        return sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
          ST.busy = false;
          if (r.error) { ST.authMode = 'signin'; ST.authMsg = 'Account created. Please sign in.'; return renderAuth(); }
          toast('Welcome. Your account is ready.');
          loadMe();
        });
      }, function () { ST.busy = false; ST.authMsg = 'Connection problem. Please try again.'; renderAuth(); });
  }

  // ---------- load ----------
  function loadMe() {
    app.innerHTML = '<p class="loading" style="padding:24px">Loading…</p>';
    return rpc('booking_me').then(function (me) {
      ST.me = me;
      if (!me.venues.length) return renderInvite();
      var saved = null; try { saved = localStorage.getItem('blvd_bk_venue'); } catch (e) {}
      var ids = me.venues.map(function (v) { return v.id; });
      var firstOn = me.venues.filter(function (v) { return v.enabled; })[0];
      ST.venueId = ids.indexOf(ST.venueId) >= 0 ? ST.venueId : ids.indexOf(saved) >= 0 ? saved : (firstOn || me.venues[0]).id;
      return loadVenue();
    }, function (e) { ST.authMsg = esc(errMsg(e)); renderAuth(); });
  }
  function renderInvite(msg) {
    app.innerHTML = topBar(true) + '<main><section class="authbox"><span class="label">Signed in as ' + esc(ST.me && ST.me.email) + '</span><h1>Invite code</h1>' +
      '<p class="note" style="padding-top:0">Your account isn’t linked to a venue yet. Enter the 8-letter code from your manager.</p>' +
      '<form id="invite-form" class="fields" novalidate><label class="field" for="invite-code"><span>Code</span><input id="invite-code" autocomplete="off" autocapitalize="characters" required></label>' +
      (msg ? '<div class="alert" role="alert">' + msg + '</div>' : '') +
      '<button class="btn" id="invite-go" type="submit">Join</button></form></section></main>';
  }
  function acceptInvite() {
    var code = document.getElementById('invite-code').value;
    rpc('booking_accept_invite', { p_code: code }).then(function (me) {
      ST.me = me; ST.venueId = null; toast('You’re in.'); loadMe();
    }, function (e) { if (ST.me && ST.me.venues.length) { toast(esc(errMsg(e)), true); } else renderInvite(esc(errMsg(e))); });
  }

  function loadVenue() {
    var v = ST.venueId;
    try { localStorage.setItem('blvd_bk_venue', v); } catch (e) {}
    ST.drawer = null;
    if (ST.tab === 'settings' && !canManage()) ST.tab = 'today';
    if (ST.tab === 'venues' && !(ST.me && ST.me.admin)) ST.tab = 'today';
    var cfg = venue() && venue().configured;
    if (!cfg) { ST.tables = []; ST.hours = []; ST.settings = null; ST.requests = []; subscribe(); return loadTab(); }
    return Promise.all([
      q(sb.from('booking_tables').select('*').eq('venue_id', v).order('sort').order('name')),
      q(sb.from('booking_hours').select('*').eq('venue_id', v)),
      q(sb.from('booking_settings').select('*').eq('venue_id', v).maybeSingle()),
      loadRequests(true)
    ]).then(function (r) {
      ST.tables = r[0] || []; ST.hours = r[1] || []; ST.settings = r[2];
      subscribe();
      return loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); render(); });
  }
  function loadRequests(silent) {
    return q(sb.from('booking_bookings').select('*').eq('venue_id', ST.venueId).eq('status', 'requested')
      .gte('starts_at', new Date(Date.now() - 864e5).toISOString()).order('starts_at')).then(function (rows) { ST.requests = rows || []; if (!silent) render(); });
  }
  function loadTab() {
    var v = ST.venueId, p;
    if (ST.tab === 'today') {
      var from = isoAt(ST.date, '06:00'), to = isoAt(addDays(ST.date, 1), '06:00');
      p = Promise.all([
        q(sb.from('booking_bookings').select('*').eq('venue_id', v).gte('starts_at', from).lt('starts_at', to).neq('status', 'requested').order('starts_at')),
        q(sb.from('booking_blocks').select('*').eq('venue_id', v).lt('starts_at', to).gt('ends_at', from))
      ]).then(function (r) { ST.bookings = r[0] || []; ST.blocks = r[1] || []; });
    } else if (ST.tab === 'requests') {
      p = loadRequests(true);
    } else if (ST.tab === 'blocks') {
      p = q(sb.from('booking_blocks').select('*').eq('venue_id', v).gt('ends_at', new Date().toISOString()).order('starts_at')).then(function (r) { ST.blocks = r || []; });
    } else if (ST.tab === 'settings' || ST.tab === 'venues') {
      var staffQ = sb.from('booking_staff').select('*').order('role').order('email');
      staffQ = ST.tab === 'venues' ? staffQ.is('venue_id', null) : staffQ.eq('venue_id', v);
      var invQ = sb.from('booking_invites').select('*').is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false });
      invQ = ST.tab === 'venues' ? invQ.is('venue_id', null) : invQ.eq('venue_id', v);
      p = Promise.all([q(staffQ), q(invQ)]).then(function (r) { ST.staff = r[0] || []; ST.invites = r[1] || []; });
    } else p = Promise.resolve();
    return p.then(render, function (e) { toast(esc(errMsg(e)), true); render(); });
  }

  // ---------- realtime ----------
  var reloadTimer = null;
  function subscribe() {
    if (ST.channel) { try { sb.removeChannel(ST.channel); } catch (e) {} ST.channel = null; }
    if (!ST.venueId) return;
    try {
      ST.channel = sb.channel('booking-' + ST.venueId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_bookings', filter: 'venue_id=eq.' + ST.venueId }, onChange)
        .subscribe();
    } catch (e) {}
  }
  function onChange(p) {
    if (p.eventType === 'INSERT' && p.new && p.new.source === 'web') {
      var b = p.new;
      toast('<b>' + (b.status === 'requested' ? 'New request' : 'New booking') + '</b> · ' + esc(b.guest_name) + ' · ' + esc(guests(b.party_size)) + ' · ' + esc(shortDate(b.starts_at)) + ' ' + esc(hm(b.starts_at)));
      beep();
    }
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(function () { loadRequests(true).then(function () { if (ST.tab === 'today' || ST.tab === 'requests') loadTab(); else render(); }); }, 400);
  }

  // ---------- layout ----------
  function topBar(minimal) {
    var vs = (ST.me && ST.me.venues || []);
    return '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a>' +
      '<div class="grow">' + (!minimal && vs.length ? '<select id="venue" aria-label="Venue">' + vs.map(function (v) {
        return '<option value="' + esc(v.id) + '"' + (v.id === ST.venueId ? ' selected' : '') + '>' + esc(v.name) + (v.enabled ? '' : ' (off)') + '</option>';
      }).join('') + '</select>' : '<span class="label">Bookings</span>') + '<span class="who">' + esc(ST.me && ST.me.email) + '</span></div>' +
      '<div class="tools">' + (minimal ? '' : '<button class="pill" type="button" data-act="sound" aria-pressed="' + ST.sound + '">' + (ST.sound ? 'Sound on' : 'Sound off') + '</button>') +
      '<button class="pill" type="button" data-act="signout">Sign out</button></div></div></header>';
  }
  function tabs() {
    var list = [['today', 'Day'], ['requests', 'Requests'], ['add', 'Add booking'], ['blocks', 'Blocks']];
    if (canManage()) list.push(['settings', 'Settings']);
    if (ST.me && ST.me.admin) list.push(['venues', 'Venues']);
    return '<nav class="tabs" aria-label="Sections"><div class="in">' + list.map(function (x) {
      var badge = x[0] === 'requests' && ST.requests.length ? '<span class="badge">' + ST.requests.length + '</span>' : '';
      return '<button type="button" data-tab="' + x[0] + '"' + (ST.tab === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + badge + '</button>';
    }).join('') + '</div></nav>';
  }
  function render() {
    if (!ST.me) return renderAuth();
    if (!ST.me.venues.length) return renderInvite();
    var v = venue(), body;
    if (!v.configured && ST.tab !== 'venues') {
      body = '<section class="panel"><h2>' + esc(v.name) + '</h2><p class="note">Online booking isn’t set up for this venue yet.' +
        (ST.me.admin ? ' Switch it on in <button class="linkbtn" type="button" data-tab="venues">Venues</button>.' : ' Ask an admin to switch it on.') + '</p></section>';
    } else {
      body = { today: viewDay, requests: viewRequests, add: viewAdd, blocks: viewBlocks, settings: viewSettings, venues: viewVenues }[ST.tab]();
    }
    var scroll = window.scrollY;
    app.innerHTML = topBar(false) + tabs() + '<main>' + body + '</main>' + (ST.drawer ? drawer() : '');
    window.scrollTo(0, scroll);
  }

  // ---------- day ----------
  function dayWindow() {
    var h = ST.hours.filter(function (x) { return x.weekday === weekday(ST.date); })[0];
    var open = h && !h.closed ? h.open_time.slice(0, 5) : '17:00', close = h && !h.closed ? h.close_time.slice(0, 5) : '00:00';
    var s = new Date(isoAt(ST.date, open)).getTime();
    var e = new Date(isoAt(close <= open ? addDays(ST.date, 1) : ST.date, close)).getTime();
    ST.bookings.forEach(function (b) {
      if (b.status === 'cancelled' || b.status === 'declined') return;
      s = Math.min(s, new Date(b.starts_at).getTime()); e = Math.max(e, new Date(b.ends_at).getTime());
    });
    s = Math.floor(s / 36e5) * 36e5; e = Math.ceil(e / 36e5) * 36e5;
    return { s: s, e: e, closed: !!(h && h.closed) };
  }
  function viewDay() {
    var active = ST.bookings.filter(function (b) { return ['confirmed', 'seated', 'finished', 'no_show'].indexOf(b.status) >= 0; });
    var covers = active.reduce(function (n, b) { return n + b.party_size; }, 0);
    var count = function (st) { return ST.bookings.filter(function (b) { return b.status === st; }).length; };
    var html = '<section class="panel"><div class="dayhead">' +
      '<button class="sq" type="button" data-act="prev" aria-label="Previous day">‹</button>' +
      '<input type="date" id="day" value="' + ST.date + '" aria-label="Day">' +
      '<button class="sq" type="button" data-act="next" aria-label="Next day">›</button>' +
      '<button class="mini" type="button" data-act="today">Today</button>' +
      '<div class="seg" role="group" aria-label="View"><button type="button" data-view="timeline" aria-pressed="' + (ST.view === 'timeline') + '">Timeline</button>' +
      '<button type="button" data-view="list" aria-pressed="' + (ST.view === 'list') + '">List</button></div></div>' +
      '<div class="daytitle">' + esc(longDate(ST.date)) + '</div>' +
      '<div class="stats"><span><b>' + active.length + '</b> bookings</span><span><b>' + covers + '</b> covers</span>' +
      '<span><b>' + count('seated') + '</b> seated</span><span><b>' + count('no_show') + '</b> no-show</span><span><b>' + count('cancelled') + '</b> cancelled</span>' +
      (ST.requests.length ? '<span><b>' + ST.requests.length + '</b> requests waiting</span>' : '') + '</div>';
    return html + (ST.view === 'list' ? dayList() : timeline()) + '</section>';
  }
  function timeline() {
    var w = dayWindow(), span = w.e - w.s, hours = Math.round(span / 36e5);
    var pct = function (t) { return ((new Date(t).getTime() - w.s) / span * 100); };
    var clamp = function (x) { return Math.max(0, Math.min(100, x)); };
    var ticks = ''; for (var i = 0; i < hours; i++) ticks += '<span class="tl-tick" style="left:' + (i / hours * 100).toFixed(3) + '%">' + hm(new Date(w.s + i * 36e5).toISOString()) + '</span>';
    var now = Date.now(), nowLine = now > w.s && now < w.e ? '<span class="tl-now" style="left:' + pct(new Date(now).toISOString()).toFixed(3) + '%"></span>' : '';
    var shown = ST.bookings.filter(function (b) { return b.status !== 'cancelled' && b.status !== 'declined'; });
    function bks(list) {
      return list.map(function (b) {
        var l = clamp(pct(b.starts_at)), r = clamp(pct(b.ends_at));
        return '<button type="button" class="tl-bk ' + esc(b.status) + '" data-id="' + esc(b.id) + '" style="left:' + l.toFixed(3) + '%;width:' + (r - l).toFixed(3) + '%" title="' +
          esc(hm(b.starts_at) + ' ' + b.guest_name + ' · ' + guests(b.party_size)) + '">' + esc(b.guest_name) + ' · ' + b.party_size + '<small>' + esc(hm(b.starts_at)) + ' ' + esc(STATUS_NAME[b.status]) + '</small></button>';
      }).join('');
    }
    function blk(tid) {
      return ST.blocks.filter(function (k) { return !k.table_id || k.table_id === tid; }).map(function (k) {
        var l = clamp(pct(k.starts_at)), r = clamp(pct(k.ends_at));
        return '<span class="tl-block" style="left:' + l.toFixed(3) + '%;width:' + (r - l).toFixed(3) + '%" title="' + esc(k.reason || 'Blocked') + '"></span>';
      }).join('');
    }
    var rows = '';
    AREAS.forEach(function (ar) {
      var ts = ST.tables.filter(function (t) { return t.area === ar && t.active; }); if (!ts.length) return;
      rows += '<div class="tl-area">' + AREA_NAME[ar] + '</div>';
      ts.forEach(function (t) {
        rows += '<div class="tl-row" data-table="' + esc(t.id) + '"><div class="tl-name">' + esc(t.name) + '<small>' + t.min_seats + '–' + t.max_seats + '</small></div>' +
          '<div class="tl-track" style="--n:' + hours + '">' + blk(t.id) + bks(shown.filter(function (b) { return b.table_id === t.id; })) + nowLine + '</div></div>';
      });
    });
    var lost = shown.filter(function (b) { return !b.table_id || !ST.tables.some(function (t) { return t.id === b.table_id && t.active; }); });
    if (lost.length) rows += '<div class="tl-area">No table</div><div class="tl-row tl-lost" data-table=""><div class="tl-name">—</div><div class="tl-track" style="--n:' + hours + '">' + bks(lost) + '</div></div>';
    if (!ST.tables.length) return '<p class="note">No tables yet. ' + (canManage() ? 'Add them in Settings.' : 'Ask a manager to add them.') + '</p>';
    return '<div class="tl"><div class="tl-inner"><div class="tl-head"><div></div><div class="tl-track" style="--n:' + hours + '">' + ticks + '</div></div>' + rows + '</div></div>' +
      (dayWindow().closed ? '<p class="note">Closed on this weekday by opening hours.</p>' : '');
  }
  function dayList() {
    if (!ST.bookings.length) return '<p class="note">No bookings on this day.</p>';
    return '<div class="scroll-x"><table class="list"><thead><tr><th>Time</th><th>Guest</th><th>Guests</th><th>Table</th><th>Status</th><th></th></tr></thead><tbody>' +
      ST.bookings.map(function (b) {
        return '<tr class="' + esc(b.status) + '" data-open="' + esc(b.id) + '"><td>' + esc(hm(b.starts_at)) + '</td><td>' + esc(b.guest_name) +
          (b.notes ? ' <small class="dim">· ' + esc(b.notes) + '</small>' : '') + '</td><td>' + b.party_size + '</td><td>' + esc(tableName(b.table_id)) +
          '</td><td><span class="chipstatus ' + esc(b.status) + '">' + esc(STATUS_NAME[b.status]) + '</span></td><td class="row">' +
          (b.status === 'confirmed' ? '<button class="mini primary" type="button" data-quick="seated" data-id="' + esc(b.id) + '">Seat</button><button class="mini danger" type="button" data-quick="no_show" data-id="' + esc(b.id) + '">No-show</button>' : '') +
          (b.status === 'seated' ? '<button class="mini" type="button" data-quick="finished" data-id="' + esc(b.id) + '">Finish</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---------- drawer ----------
  function drawer() {
    var b = ST.drawer, opts = ST.tables.filter(function (t) { return t.active || t.id === b.table_id; });
    var statuses = [['confirmed', 'Booked'], ['seated', 'Seated'], ['finished', 'Finished'], ['no_show', 'No-show'], ['cancelled', 'Cancel']];
    return '<div class="scrim" data-act="close"></div><aside class="drawer" role="dialog" aria-label="Booking ' + esc(b.ref) + '">' +
      '<div class="head"><span class="label">' + esc(b.ref) + ' · ' + esc(b.source.replace('_', '-')) + '</span><button class="mini" type="button" data-act="close">Close</button></div>' +
      '<h2>' + esc(b.guest_name) + '</h2><span class="chipstatus ' + esc(b.status) + '">' + esc(STATUS_NAME[b.status]) + '</span>' +
      '<dl class="facts"><div><dt>When</dt><dd>' + esc(shortDate(b.starts_at)) + ' · ' + esc(hm(b.starts_at)) + '–' + esc(hm(b.ends_at)) + '</dd></div>' +
      '<div><dt>Guests</dt><dd>' + b.party_size + '</dd></div><div><dt>Table</dt><dd>' + esc(tableName(b.table_id)) + (b.area ? ' · ' + esc(AREA_NAME[b.area] || b.area) : '') + '</dd></div>' +
      '<div><dt>Phone</dt><dd>' + (b.phone && b.phone !== 'walk-in' ? '<a href="tel:' + esc(b.phone.replace(/[^\d+]/g, '')) + '">' + esc(b.phone) + '</a>' : '—') + '</dd></div>' +
      (b.email ? '<div><dt>Email</dt><dd><a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a></dd></div>' : '') +
      (b.occasion ? '<div><dt>Occasion</dt><dd>' + esc(b.occasion) + '</dd></div>' : '') +
      (b.notes ? '<div><dt>Guest notes</dt><dd>' + esc(b.notes) + '</dd></div>' : '') + '</dl>' +
      (b.status === 'requested' ? '<p class="note">This is a request. Confirm it from the Requests tab.</p>' :
        '<div class="statusrow">' + statuses.map(function (s) {
          return '<button class="mini' + (b.status === s[0] ? ' primary' : '') + (s[0] === 'cancelled' || s[0] === 'no_show' ? ' danger' : '') + '" type="button" data-status="' + s[0] + '"' + (b.status === s[0] ? ' disabled' : '') + '>' + s[1] + '</button>';
        }).join('') + '</div>') +
      '<h3>Change</h3><div class="grid2"><label class="field"><span>Table</span><select id="d-table"><option value="">No table</option>' + opts.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === b.table_id ? ' selected' : '') + '>' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>Time</span><input id="d-time" type="time" step="900" value="' + esc(hm(b.starts_at)) + '"></label>' +
      '<label class="field"><span>Guests</span><input id="d-party" type="number" min="1" max="500" value="' + b.party_size + '"></label>' +
      '<label class="field"><span>Length (minutes)</span><input id="d-mins" type="number" min="15" step="15" value="' + Math.round((new Date(b.ends_at) - new Date(b.starts_at)) / 6e4) + '"></label></div>' +
      '<label class="field" style="margin-top:14px"><span>Staff notes</span><textarea id="d-staff">' + esc(b.staff_notes || '') + '</textarea></label>' +
      '<button class="btn" type="button" data-act="save-booking">Save changes</button>' +
      '<h3>History</h3><div class="history">' + (ST.events.length ? ST.events.map(function (e) {
        var d = e.detail || {};
        var what = e.action === 'created' ? 'Created (' + (d.source || '') + ')' : e.action === 'status' ? (STATUS_NAME[d.from] || d.from) + ' → ' + (STATUS_NAME[d.to] || d.to) : 'Changed table/time/guests';
        return '<span>' + esc(shortDate(e.at) + ' ' + hm(e.at)) + ' · ' + esc(what) + '</span>';
      }).join('') : '<span>—</span>') + '</div></aside>';
  }
  function openDrawer(id) {
    var b = ST.bookings.concat(ST.requests).filter(function (x) { return x.id === id; })[0]; if (!b) return;
    ST.drawer = b; ST.events = []; render();
    q(sb.from('booking_events').select('*').eq('booking_id', id).order('at')).then(function (ev) { if (ST.drawer && ST.drawer.id === id) { ST.events = ev || []; render(); } }, function () {});
  }
  function setStatus(id, status) {
    return q(sb.from('booking_bookings').update({ status: status }).eq('id', id)).then(function () {
      toast(STATUS_NAME[status] + '.');
      ST.bookings.forEach(function (b) { if (b.id === id) b.status = status; });
      if (ST.drawer && ST.drawer.id === id) { ST.drawer.status = status; }
      render(); loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function saveBooking() {
    var b = ST.drawer, t = document.getElementById('d-time').value, mins = parseInt(document.getElementById('d-mins').value, 10) || 120;
    var start = isoService(serviceDateOf(b.starts_at), t);
    var patch = { table_id: document.getElementById('d-table').value || null, starts_at: start,
      ends_at: new Date(new Date(start).getTime() + mins * 6e4).toISOString(),
      party_size: parseInt(document.getElementById('d-party').value, 10) || b.party_size,
      staff_notes: document.getElementById('d-staff').value.trim() || null };
    if (patch.table_id) { var tb = ST.tables.filter(function (x) { return x.id === patch.table_id; })[0]; if (tb) patch.area = tb.area; }
    q(sb.from('booking_bookings').update(patch).eq('id', b.id)).then(function () {
      toast('Saved.'); ST.drawer = null; loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }

  // ---------- requests ----------
  function viewRequests() {
    if (!ST.requests.length) return '<section class="panel"><h2>Requests</h2><p class="note">No requests waiting.</p></section>';
    return '<section class="panel"><h2>Requests</h2><p class="note" style="padding-top:0">Call the guest, then confirm with a table or decline.</p><div class="cards">' +
      ST.requests.map(function (b) {
        var fit = ST.tables.filter(function (t) { return t.active; }).sort(function (a, c) {
          var pa = (b.area === 'private' ? (a.area === 'private' ? 0 : 1) : 0) + (a.max_seats >= b.party_size ? 0 : 2);
          var pc = (b.area === 'private' ? (c.area === 'private' ? 0 : 1) : 0) + (c.max_seats >= b.party_size ? 0 : 2);
          return pa - pc || a.sort - c.sort;
        });
        return '<article class="card req-card" data-id="' + esc(b.id) + '"><div class="top"><span class="big">' + esc(shortDate(b.starts_at)) + ' · ' + esc(hm(b.starts_at)) + '</span>' +
          '<span class="label">' + esc(b.ref) + '</span></div>' +
          '<div><b>' + esc(b.guest_name) + '</b> · ' + esc(guests(b.party_size)) + (b.area === 'private' ? ' · wants the private room' : '') + '</div>' +
          '<div><a href="tel:' + esc(b.phone.replace(/[^\d+]/g, '')) + '">' + esc(b.phone) + '</a>' + (b.email ? ' · <a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a>' : '') + '</div>' +
          (b.notes ? '<div class="dim">' + esc(b.notes) + '</div>' : '') +
          '<div class="actions"><select class="req-table" aria-label="Table">' + fit.map(function (t) {
            return '<option value="' + esc(t.id) + '">' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>';
          }).join('') + '</select><input class="req-time" type="time" step="900" value="' + esc(hm(b.starts_at)) + '" aria-label="Time">' +
          '<button class="mini primary req-confirm" type="button">Confirm</button><button class="mini danger req-decline" type="button">Decline</button></div></article>';
      }).join('') + '</div></section>';
  }
  function confirmRequest(card) {
    var id = card.getAttribute('data-id'), b = ST.requests.filter(function (x) { return x.id === id; })[0];
    var t = card.querySelector('.req-time').value, start = null;
    if (t && t !== hm(b.starts_at)) start = isoService(serviceDateOf(b.starts_at), t);
    rpc('booking_confirm_request', { p_id: id, p_table_id: card.querySelector('.req-table').value, p_starts_at: start, p_ends_at: null }).then(function () {
      toast('Confirmed.'); loadRequests(true).then(render);
    }, function (e) { toast(esc(errMsg(e)), true); });
  }

  // ---------- add ----------
  function viewAdd() {
    var tbl = ST.tables.filter(function (t) { return t.active; });
    return '<section class="panel"><h2>Add booking</h2><form id="add-form" novalidate><div class="grid3">' +
      '<label class="field"><span>Date</span><input id="n-date" type="date" value="' + ST.date + '" required></label>' +
      '<label class="field"><span>Time</span><input id="n-time" type="time" step="900" value="19:00" required></label>' +
      '<label class="field"><span>Guests</span><input id="n-party" type="number" min="1" max="500" value="2" required></label>' +
      '<label class="field"><span>Area</span><select id="n-area">' + AREAS.filter(function (a) { return tbl.some(function (t) { return t.area === a; }); }).map(function (a) {
        return '<option value="' + a + '"' + (a === 'table' ? ' selected' : '') + '>' + AREA_NAME[a] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Table</span><select id="n-table"><option value="">Any free table</option>' + tbl.map(function (t) {
        return '<option value="' + esc(t.id) + '">' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>How</span><select id="n-source"><option value="phone">Phone / message</option><option value="walk_in">Walk-in (seat now)</option><option value="staff">Other</option></select></label>' +
      '<label class="field"><span>Name</span><input id="n-name" required maxlength="100"></label>' +
      '<label class="field"><span>Phone</span><input id="n-phone" type="tel" maxlength="30"></label>' +
      '<label class="field"><span>Email</span><input id="n-email" type="email" maxlength="200"></label></div>' +
      '<label class="field" style="margin-top:14px"><span>Notes</span><textarea id="n-notes" maxlength="1000"></textarea></label>' +
      '<div class="row" style="margin-top:6px"><button class="btn" id="n-save" type="submit" style="width:auto;flex:1">Add booking</button>' +
      '<button class="btn ghost" type="button" data-act="walkin" style="width:auto;flex:1">Walk-in now</button></div></form></section>';
  }
  function saveNew() {
    var g = function (id) { return document.getElementById(id).value; };
    var name = g('n-name').trim(); if (!name) { toast('Add the guest’s name.', true); return; }
    rpc('booking_staff_create', {
      p_venue: ST.venueId, p_starts_at: isoService(g('n-date'), g('n-time')), p_party: parseInt(g('n-party'), 10) || 1,
      p_area: g('n-area'), p_table_id: g('n-table') || null, p_name: name, p_phone: g('n-phone'), p_email: g('n-email'),
      p_notes: g('n-notes'), p_source: g('n-source'), p_minutes: null
    }).then(function () {
      toast('Booking added.'); ST.date = g('n-date'); ST.tab = 'today'; loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function walkIn() {
    var now = new Date(), m = Math.floor((+hm(now.toISOString()).slice(3)) / 15) * 15;
    document.getElementById('n-date').value = serviceToday();
    document.getElementById('n-time').value = hm(now.toISOString()).slice(0, 3) + String(m).padStart(2, '0');
    document.getElementById('n-source').value = 'walk_in';
    if (!document.getElementById('n-name').value) document.getElementById('n-name').value = 'Walk-in';
    document.getElementById('n-name').focus();
  }

  // ---------- blocks ----------
  function viewBlocks() {
    var tbl = ST.tables.filter(function (t) { return t.active; });
    return '<section class="panel"><h2>Blocks</h2><p class="note" style="padding-top:0">Close a whole day, a time, or one table (events, private hire, repairs). Guests can’t book blocked times.</p>' +
      '<form id="block-form" novalidate><div class="grid3">' +
      '<label class="field"><span>Date</span><input id="k-date" type="date" value="' + ST.date + '" required></label>' +
      '<label class="field"><span>From</span><input id="k-from" type="time" step="900" value="17:00"></label>' +
      '<label class="field"><span>To</span><input id="k-to" type="time" step="900" value="00:00"></label>' +
      '<label class="field"><span>What</span><select id="k-table"><option value="">Whole venue</option>' + tbl.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" style="grid-column: span 2"><span>Reason</span><input id="k-reason" maxlength="200" placeholder="Private event"></label></div>' +
      '<label class="check" style="margin-top:12px"><input type="checkbox" id="k-day"><span>Whole day (06:00 to 06:00)</span></label>' +
      '<button class="btn" type="submit">Add block</button></form>' +
      '<h3>Coming up</h3>' + (ST.blocks.length ? '<div class="scroll-x"><table class="list"><thead><tr><th>When</th><th>What</th><th>Reason</th><th></th></tr></thead><tbody>' +
        ST.blocks.map(function (k) {
          return '<tr><td>' + esc(shortDate(k.starts_at) + ' ' + hm(k.starts_at) + ' – ' + (serviceDateOf(k.ends_at) !== serviceDateOf(k.starts_at) ? shortDate(k.ends_at) + ' ' : '') + hm(k.ends_at)) + '</td><td>' +
            esc(k.table_id ? tableName(k.table_id) : 'Whole venue') + '</td><td>' + esc(k.reason || '') + '</td><td><button class="mini danger" type="button" data-unblock="' + esc(k.id) + '">Remove</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="note">No blocks.</p>') + '</section>';
  }
  function saveBlock() {
    var g = function (id) { return document.getElementById(id); };
    var d = g('k-date').value, whole = g('k-day').checked, from = whole ? '06:00' : g('k-from').value, to = whole ? '06:00' : g('k-to').value;
    if (!d || !from || !to) return toast('Pick a date and times.', true);
    var s = isoService(d, from), e = whole ? isoAt(addDays(d, 1), '06:00') : isoService(d, to);
    if (new Date(e) <= new Date(s)) return toast('“To” must be after “From”.', true);
    q(sb.from('booking_blocks').insert({ venue_id: ST.venueId, table_id: g('k-table').value || null, starts_at: s, ends_at: e, reason: g('k-reason').value.trim() || null }))
      .then(function () { toast('Blocked.'); loadTab(); }, function (er) { toast(esc(errMsg(er)), true); });
  }

  // ---------- settings ----------
  function viewSettings() {
    var s = ST.settings || {}, v = venue();
    var num = function (k, label, min, max, step) { return '<label class="field"><span>' + label + '</span><input type="number" data-set="' + k + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + esc(s[k]) + '"></label>'; };
    var txt = function (k, label) { return '<label class="field"><span>' + label + '</span><input data-set="' + k + '" value="' + esc(s[k] || '') + '"></label>'; };
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var guestUrl = location.origin + ((CFG.pages && CFG.pages[v.id]) || '/book/?venue=' + encodeURIComponent(v.id));
    return '<section class="panel"><h2>Settings · ' + esc(v.name) + '</h2>' +
      '<p class="note" style="padding-top:0">Guest booking page: <a href="' + esc(guestUrl) + '" target="_blank" rel="noopener">' + esc(guestUrl) + '</a></p>' +
      '<div class="section"><h3>Venue</h3><form id="set-form" novalidate><div class="grid2">' +
      '<label class="check" style="grid-column:1/-1"><input type="checkbox" data-set="enabled"' + (s.enabled ? ' checked' : '') + '><span>Online booking is on (guests can book)</span></label>' +
      txt('display_name', 'Name shown to guests') + txt('ref_prefix', 'Reference prefix (2–4 letters)') + txt('tagline', 'Tagline (English)') + txt('tagline_th', 'Tagline (Thai)') +
      txt('location_note', 'Where (shown to guests)') + txt('map_url', 'Map link') + txt('contact_note', 'How guests contact you') + txt('contact_url', 'Contact link') + '</div>' +
      '<h3>Rules</h3><div class="grid3">' + num('slot_minutes', 'Time steps (minutes)', 10, 60, 5) + num('duration_small', 'Table time, small party (min)', 30, 600, 15) +
      num('duration_large', 'Table time, large party (min)', 30, 600, 15) + num('large_party_from', '“Large party” from (guests)', 2, 50) +
      num('max_online_party', 'Largest party online', 1, 50) + num('last_seating_before_close', 'Last booking before close (min)', 0, 600, 15) +
      num('book_ahead_days', 'Book up to (days ahead)', 1, 365) + num('cutoff_minutes', 'Online closes before (min)', 0, 2880, 15) +
      num('cancel_cutoff_minutes', 'Guest can cancel until (min before)', 0, 10080, 15) + num('late_hold_minutes', 'Hold table for late guests (min)', 0, 120, 5) + '</div>' +
      '<button class="btn" type="submit">Save venue and rules</button></form></div>' +
      '<div class="section"><h3>Opening hours</h3><p class="note" style="padding-top:0">A closing time at or before the opening time means after midnight (17:00 → 00:00 runs to midnight).</p>' +
      '<div class="scroll-x"><table class="edit-table"><thead><tr><th>Day</th><th>Open</th><th>Close</th><th>Closed</th></tr></thead><tbody>' +
      days.map(function (d, i) {
        var h = ST.hours.filter(function (x) { return x.weekday === i; })[0] || { open_time: '17:00', close_time: '00:00', closed: false };
        return '<tr data-wd="' + i + '"><td>' + d + '</td><td><input type="time" step="900" class="h-open" value="' + esc(h.open_time.slice(0, 5)) + '"></td>' +
          '<td><input type="time" step="900" class="h-close" value="' + esc(h.close_time.slice(0, 5)) + '"></td><td><input type="checkbox" class="h-closed"' + (h.closed ? ' checked' : '') + '></td></tr>';
      }).join('') + '</tbody></table></div><button class="btn" type="button" data-act="save-hours">Save opening hours</button></div>' +
      '<div class="section"><h3>Tables</h3><p class="note" style="padding-top:0">Guests online can choose Counter or Table. The private room is only booked by request.</p>' +
      '<div class="scroll-x"><table class="edit-table" id="tables-edit"><thead><tr><th>Name</th><th>Area</th><th>Min</th><th>Max</th><th>Order</th><th>On</th></tr></thead><tbody>' +
      ST.tables.map(tableRow).join('') + '</tbody></table></div><div class="row"><button class="mini" type="button" data-act="add-table">+ Add table</button></div>' +
      '<button class="btn" type="button" data-act="save-tables">Save tables</button></div>' +
      '<div class="section"><h3>Staff</h3>' + staffList() +
      '<div class="row" style="margin-top:14px"><select id="inv-role" style="width:auto"><option value="host">Host (bookings only)</option><option value="manager">Manager (bookings + settings + staff)</option></select>' +
      '<button class="mini primary" type="button" data-act="invite">Create invite code</button></div>' + inviteBox() + '</div></section>';
  }
  function tableRow(t) {
    return '<tr data-id="' + esc(t.id || '') + '"><td><input class="t-name" value="' + esc(t.name || '') + '" maxlength="40"></td><td><select class="t-area">' + AREAS.map(function (a) {
      return '<option value="' + a + '"' + (t.area === a ? ' selected' : '') + '>' + AREA_NAME[a] + '</option>'; }).join('') + '</select></td>' +
      '<td><input type="number" class="t-min" min="1" value="' + esc(t.min_seats || 1) + '"></td><td><input type="number" class="t-max" min="1" value="' + esc(t.max_seats || 2) + '"></td>' +
      '<td><input type="number" class="t-sort" value="' + esc(t.sort || 0) + '"></td><td><input type="checkbox" class="t-on"' + (t.active !== false ? ' checked' : '') + '></td></tr>';
  }
  function staffList() {
    if (!ST.staff.length) return '<p class="note">No one yet.</p>';
    return '<div class="scroll-x"><table class="list"><thead><tr><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>' + ST.staff.map(function (s) {
      var me = ST.me && s.user_id === ST.me.user_id;
      return '<tr><td>' + esc(s.email || '—') + (me ? ' <small class="dim">(you)</small>' : '') + '</td><td>' + esc(s.role) + '</td><td>' + (s.active ? 'Active' : 'Removed') + '</td><td>' +
        (me ? '' : '<button class="mini' + (s.active ? ' danger' : '') + '" type="button" data-staff="' + esc(s.id) + '" data-active="' + (!s.active) + '">' + (s.active ? 'Remove' : 'Restore') + '</button>') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function inviteBox() {
    var html = '';
    if (ST.newCode) html += '<div class="card" style="margin-top:14px"><span class="label">New invite code</span><div class="code">' + esc(ST.newCode) + '</div>' +
      '<p class="note" style="padding:0">Send this code to the person. They open ' + esc(location.origin) + '/book/staff/, create an account with their own email and password, then enter the code. It works once, for 7 days.</p></div>';
    if (ST.invites.length) html += '<p class="label" style="margin-top:16px">Unused codes</p><p class="dim">' + ST.invites.map(function (i) {
      return esc(i.code) + ' (' + esc(i.role) + ', until ' + esc(shortDate(i.expires_at)) + ')'; }).join(' · ') + '</p>';
    return html;
  }
  function saveSettings() {
    var patch = {};
    app.querySelectorAll('[data-set]').forEach(function (el) {
      var k = el.getAttribute('data-set');
      patch[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseInt(el.value, 10) : (el.value.trim() || null);
    });
    if (patch.ref_prefix) patch.ref_prefix = patch.ref_prefix.toUpperCase();
    q(sb.from('booking_settings').update(patch).eq('venue_id', ST.venueId).select().maybeSingle()).then(function (s) {
      if (s) ST.settings = s; toast('Saved.'); rpc('booking_me').then(function (me) { ST.me = me; render(); });
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function saveHours() {
    var rows = [];
    app.querySelectorAll('tr[data-wd]').forEach(function (tr) {
      rows.push({ venue_id: ST.venueId, weekday: +tr.getAttribute('data-wd'), open_time: tr.querySelector('.h-open').value || '17:00',
        close_time: tr.querySelector('.h-close').value || '00:00', closed: tr.querySelector('.h-closed').checked });
    });
    q(sb.from('booking_hours').upsert(rows, { onConflict: 'venue_id,weekday' }).select()).then(function (h) { ST.hours = h || ST.hours; toast('Opening hours saved.'); render(); },
      function (e) { toast(esc(errMsg(e)), true); });
  }
  function saveTables() {
    var upd = [], add = [], bad = false;
    app.querySelectorAll('#tables-edit tbody tr').forEach(function (tr) {
      var r = { venue_id: ST.venueId, name: tr.querySelector('.t-name').value.trim(), area: tr.querySelector('.t-area').value,
        min_seats: parseInt(tr.querySelector('.t-min').value, 10) || 1, max_seats: parseInt(tr.querySelector('.t-max').value, 10) || 1,
        sort: parseInt(tr.querySelector('.t-sort').value, 10) || 0, active: tr.querySelector('.t-on').checked };
      if (!r.name) return;
      if (r.max_seats < r.min_seats) bad = true;
      var id = tr.getAttribute('data-id'); if (id) { r.id = id; upd.push(r); } else add.push(r);
    });
    if (bad) return toast('Max seats must be at least min seats.', true);
    var jobs = [];
    if (upd.length) jobs.push(q(sb.from('booking_tables').upsert(upd, { onConflict: 'id' })));
    if (add.length) jobs.push(q(sb.from('booking_tables').insert(add)));
    Promise.all(jobs).then(function () {
      return q(sb.from('booking_tables').select('*').eq('venue_id', ST.venueId).order('sort').order('name'));
    }).then(function (t) { ST.tables = t || []; toast('Tables saved.'); render(); }, function (e) {
      toast(esc(e && e.code === '23505' ? 'Two tables have the same name.' : errMsg(e)), true);
    });
  }
  function createInvite(venueId, roleName) {
    rpc('booking_create_invite', { p_venue: venueId, p_role: roleName }).then(function (code) { ST.newCode = code; loadTab(); },
      function (e) { toast(esc(errMsg(e)), true); });
  }

  // ---------- venues (admin) ----------
  function viewVenues() {
    return '<section class="panel"><h2>Venues</h2><p class="note" style="padding-top:0">Switch online booking on for a venue, then set its tables and hours in Settings. ' +
      'Its guest page is ' + esc(location.origin) + '/book/?venue=&lt;id&gt; until it gets its own page.</p>' +
      '<div class="scroll-x"><table class="list"><thead><tr><th>Venue</th><th>Booking</th><th></th></tr></thead><tbody>' +
      ST.me.venues.map(function (v) {
        return '<tr><td>' + esc(v.name) + ' <small class="dim">' + esc(v.id) + '</small></td><td>' + (v.enabled ? 'On' : v.configured ? 'Off' : 'Not set up') + '</td><td class="row">' +
          '<button class="mini' + (v.enabled ? ' danger' : ' primary') + '" type="button" data-enable="' + esc(v.id) + '" data-on="' + (!v.enabled) + '">' + (v.enabled ? 'Switch off' : 'Switch on') + '</button>' +
          '<button class="mini" type="button" data-goto="' + esc(v.id) + '">Open</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="section"><h3>Admins</h3><p class="note" style="padding-top:0">Admins see and manage every venue.</p>' + staffList() +
      '<div class="row" style="margin-top:14px"><button class="mini primary" type="button" data-act="invite-admin">Create admin invite code</button></div>' + inviteBox() + '</div></section>';
  }

  // ---------- events ----------
  app.addEventListener('submit', function (e) {
    e.preventDefault();
    var id = e.target.id;
    if (id === 'auth-form') doAuth();
    else if (id === 'invite-form') acceptInvite();
    else if (id === 'add-form') saveNew();
    else if (id === 'block-form') saveBlock();
    else if (id === 'set-form') saveSettings();
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'venue') { ST.venueId = e.target.value; ST.newCode = null; loadVenue(); }
    else if (e.target.id === 'day' && e.target.value) { ST.date = e.target.value; loadTab(); }
    else if (e.target.id === 'n-table' && e.target.value) {
      var t = ST.tables.filter(function (x) { return x.id === e.target.value; })[0]; if (t) document.getElementById('n-area').value = t.area;
    }
  });
  app.addEventListener('click', function (e) {
    var el = e.target.closest('button, [data-open], .scrim'); if (!el || !app.contains(el)) return;
    if (el.tagName === 'BUTTON' && el.disabled) return;
    var act = el.getAttribute('data-act');
    if (act === 'authmode') { ST.authMode = ST.authMode === 'signup' ? 'signin' : 'signup'; ST.authMsg = ''; return renderAuth(); }
    if (act === 'signout') { sb.auth.signOut().then(function () {}, function () {}); ST.me = null; subscribe(); return renderAuth(); }
    if (act === 'sound') { ST.sound = !ST.sound; try { localStorage.setItem('blvd_bk_sound', ST.sound ? 'on' : 'off'); } catch (x) {} if (ST.sound) beep(); return render(); }
    if (el.hasAttribute('data-tab')) { ST.tab = el.getAttribute('data-tab'); ST.drawer = null; ST.newCode = null; window.scrollTo(0, 0); return loadTab(); }
    if (el.hasAttribute('data-view')) { ST.view = el.getAttribute('data-view'); try { localStorage.setItem('blvd_bk_view', ST.view); } catch (x) {} return render(); }
    if (act === 'prev') { ST.date = addDays(ST.date, -1); return loadTab(); }
    if (act === 'next') { ST.date = addDays(ST.date, 1); return loadTab(); }
    if (act === 'today') { ST.date = serviceToday(); return loadTab(); }
    if (el.classList.contains('tl-bk')) return openDrawer(el.getAttribute('data-id'));
    if (el.hasAttribute('data-quick')) { e.stopPropagation(); return setStatus(el.getAttribute('data-id'), el.getAttribute('data-quick')); }
    if (el.hasAttribute('data-open')) return openDrawer(el.getAttribute('data-open'));
    if (act === 'close') { ST.drawer = null; return render(); }
    if (el.hasAttribute('data-status') && ST.drawer) return setStatus(ST.drawer.id, el.getAttribute('data-status'));
    if (act === 'save-booking') return saveBooking();
    if (el.classList.contains('req-confirm')) return confirmRequest(el.closest('.req-card'));
    if (el.classList.contains('req-decline')) { var c = el.closest('.req-card'); return q(sb.from('booking_bookings').update({ status: 'declined' }).eq('id', c.getAttribute('data-id'))).then(function () { toast('Declined.'); loadRequests(true).then(render); }, function (x) { toast(esc(errMsg(x)), true); }); }
    if (act === 'walkin') return walkIn();
    if (el.hasAttribute('data-unblock')) return q(sb.from('booking_blocks').delete().eq('id', el.getAttribute('data-unblock'))).then(function () { toast('Block removed.'); loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
    if (act === 'save-hours') return saveHours();
    if (act === 'add-table') { var tb = document.querySelector('#tables-edit tbody'); tb.insertAdjacentHTML('beforeend', tableRow({ area: 'table', min_seats: 2, max_seats: 4, sort: 99, active: true })); tb.lastElementChild.querySelector('.t-name').focus(); return; }
    if (act === 'save-tables') return saveTables();
    if (act === 'invite') return createInvite(ST.venueId, document.getElementById('inv-role').value);
    if (act === 'invite-admin') return createInvite(null, 'admin');
    if (el.hasAttribute('data-staff')) return rpc('booking_set_staff_active', { p_id: el.getAttribute('data-staff'), p_active: el.getAttribute('data-active') === 'true' }).then(function () { toast('Updated.'); loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
    if (el.hasAttribute('data-enable')) return rpc('booking_enable_venue', { p_venue: el.getAttribute('data-enable'), p_enabled: el.getAttribute('data-on') === 'true' }).then(function () { toast('Updated.'); return rpc('booking_me'); }).then(function (me) { if (me) { ST.me = me; render(); } }, function (x) { toast(esc(errMsg(x)), true); });
    if (el.hasAttribute('data-goto')) { ST.venueId = el.getAttribute('data-goto'); ST.tab = 'settings'; return loadVenue(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ST.drawer) { ST.drawer = null; render(); } });
  // keep the day fresh on a host-stand tablet left open all night
  setInterval(function () { if (ST.me && ST.tab === 'today' && !ST.drawer && document.visibilityState === 'visible') loadTab(); }, 120000);

  // ---------- start ----------
  sb.auth.onAuthStateChange(function (evt) { if (evt === 'SIGNED_OUT' && ST.me) { ST.me = null; renderAuth(); } });
  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) loadMe(); else renderAuth(); }, renderAuth);
})();
