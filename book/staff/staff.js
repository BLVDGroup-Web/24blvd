/* 24 BLVD staff page — bookings and guest messages (LINE OA, Facebook Messenger, Instagram, WhatsApp) for every venue.
   Each staff member is linked to one venue (Host or Admin); the owner sees all. Who sees what is decided by the database
   (booking_staff + row-level security); this page only follows it.
   All dates and times are venue time (Bangkok, UTC+7, no daylight saving). A "day" runs 06:00 to 06:00. */
(function () {
  'use strict';
  // a browser still holding the old page (without the shared menu) fetches the new one, once
  if (!window.STAFFNAV && !/[?&]r=1/.test(location.search)) { location.replace(location.pathname + '?r=1' + location.search.replace('?', '&')); return; }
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
    // Bookings tab (upcoming / past, all dates) and answered requests
    bkView: 'upcoming', bkRows: [], bkSearch: '', bkLimit: 100, reqView: 'waiting', reqRows: [], reqLimit: 100,
    drawer: null, events: [], toast: null, authMode: 'signin', authMsg: '', newCode: null, channel: null, sound: true, busy: false,
    // messages
    etaxVenues: [], allEtax: [], accounts: [], convs: [], convId: null, msgs: [], msgsLoading: false, msgFilter: 'open', msgSearch: '', draft: {},
    media: {}, guestBookings: [], sending: false, stickBottom: false, nearBottom: true, prefill: null,
    // owner tools, alerts, sharing
    allVenues: [], allSettings: [], allAccounts: [], allStaff: [], alerts: [], lineGroups: [], share: null, pwFor: null,
    // LINE bot, guest profiles
    blockDrawer: null, floors: [], floorId: null, planTime: null, planDate: null, planTable: null, bot: null, faqs: [], app: {}, convGuest: null, guestRows: [], guestSearch: '', guestFilter: 'all', guestDrawer: null, gBookings: [], winKind: ''
  };
  var BOOK_TABS = ['today', 'bookings', 'requests', 'add', 'blocks', 'payments'], SET_TABS = ['settings', 'team', 'bot'], TABS = BOOK_TABS.concat(SET_TABS, ['messages', 'guests', 'venues', 'staff']), ETAX_URL = '/etax/staff/';
  ST.view = window.innerWidth < 640 ? 'list' : 'timeline';
  (function () { try { ST.view = localStorage.getItem('blvd_bk_view') || ST.view; } catch (e) {} })();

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
  // a booking's main table plus any tables joined to it (e.g. VV1 + VV2)
  function tablesOf(b) { return [b.table_id].concat(b.joined_table_ids || []).filter(Boolean); }
  function onTable(b, tid) { return tablesOf(b).indexOf(tid) >= 0; }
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
    app.innerHTML = '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a><span class="label">Bookings · Messages · e-Tax</span></div></header>' +
      '<main><section class="authbox"><span class="label">24 BLVD</span><h1>' + (signup ? 'Create<br><em>account.</em>' : 'Staff<br><em>sign in.</em>') + '</h1>' +
      '<form id="auth-form" class="fields" novalidate>' +
      (signup ? '<label class="field" for="a-code"><span>Invite code (from your venue admin)</span><input id="a-code" autocomplete="off" autocapitalize="characters" spellcheck="false" required value="' + esc(ST.authCode || '') + '"></label>' : '') +
      '<label class="field" for="a-email"><span>Email</span><input id="a-email" type="email" autocomplete="email" required value="' + esc(ST.authEmail || '') + '"></label>' +
      '<label class="field" for="a-pass"><span>Password' + (signup ? ' (at least 8 characters)' : '') + '</span><input id="a-pass" type="password" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" required minlength="' + (signup ? 8 : 1) + '"></label>' +
      (ST.authMsg ? '<div class="alert" role="alert">' + ST.authMsg + '</div>' : '') +
      '<button class="btn" id="a-signin" type="submit"' + (ST.busy ? ' disabled' : '') + '>' + (signup ? 'Create account' : 'Sign in') + '</button></form>' +
      (signup ? '' : '<p class="note"><button class="linkbtn" type="button" data-act="forgot"' + (ST.busy ? ' disabled' : '') + '>Forgot password?</button></p>') +
      '<p class="note">' + (signup ? 'Already have an account? ' : 'New to the team? Create your account with the invite code from your venue admin. ') +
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

  // Forgot password: an email with a link back here, where they set a new one (Supabase sends it).
  function forgotPw() {
    var email = document.getElementById('a-email').value.trim(); ST.authEmail = email;
    if (!email) { ST.authMsg = 'Type your email first, then tap Forgot password.'; return renderAuth(); }
    ST.busy = true; ST.authMsg = ''; renderAuth();
    sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/book/staff/' }).then(function (r) {
      ST.busy = false;
      ST.authMsg = r.error && /rate|security purposes|seconds/i.test(r.error.message || '') ? 'Too many tries. Please wait a few minutes and try again.'
        : r.error ? esc(r.error.message) : 'If ' + esc(email) + ' has a staff account, we’ve emailed a link to set a new password. Check your inbox and spam folder.';
      renderAuth();
    }, function (e) { ST.busy = false; ST.authMsg = esc(errMsg(e)); renderAuth(); });
  }
  // Own password: while signed in (or from the reset link) — no old password needed.
  function accessText() {
    if (!ST.me) return '';
    if (ST.me.admin) return 'All venues · ' + ROLE_NAME.admin;
    return (ST.me.venues || []).map(function (v) { return esc(v.name) + ' · ' + esc(ROLE_NAME[v.role] || v.role); }).join('<br>') || 'No venue yet';
  }
  function pwModal() {
    var p = ST.pw, title = p.recovery ? 'Set a new password' : 'Profile';
    return '<div class="scrim share-scrim" data-act="pw-close"></div><aside class="drawer share" role="dialog" aria-label="' + title + '">' +
      '<div class="head"><span class="label">' + title + '</span><button class="mini" type="button" data-act="pw-close">' + (p.recovery ? 'Later' : 'Close') + '</button></div>' +
      (p.recovery ? '' : '<div class="fields"><div class="field"><span>Email</span><p class="big" style="margin:0">' + esc(ST.me && ST.me.email) + '</p></div>' +
        '<div class="field"><span>Venue and role</span><p style="margin:0">' + accessText() + '</p></div></div>' +
        '<h3 style="margin:22px 0 0">Change password</h3>') +
      '<form id="pw-form" class="fields" novalidate><p class="note" style="padding-top:0">' + (p.recovery ? 'For ' + esc(ST.me && ST.me.email) + '. ' : '') + 'At least 8 characters. You’ll use it the next time you sign in.</p>' +
      '<label class="field" for="pw-new"><span>New password</span><input id="pw-new" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>' +
      '<label class="field" for="pw-again"><span>Type it again</span><input id="pw-again" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>' +
      (p.msg ? '<div class="alert" role="alert">' + p.msg + '</div>' : '') +
      '<button class="btn" id="pw-save" type="submit"' + (p.busy ? ' disabled' : '') + '>' + (p.busy ? 'Saving…' : 'Save new password') + '</button></form>' +
      (p.recovery ? '' : '<button class="btn ghost" type="button" data-act="signout" style="margin-top:22px">Sign out</button>') + '</aside>';
  }
  function openPw(recovery) {
    ST.pw = { recovery: !!recovery }; render();
    var el = document.getElementById('pw-new'); if (el) el.focus();
  }
  function savePw() {
    var p = ST.pw; if (!p || p.busy) return;
    var a = document.getElementById('pw-new').value, b = document.getElementById('pw-again').value;
    var bad = function (msg) { p.msg = msg; render(); var el = document.getElementById('pw-new'); if (el) el.focus(); };
    if (a.length < 8) return bad('Use at least 8 characters.');
    if (a !== b) return bad('The two passwords don’t match. Type them again.');
    p.busy = true; p.msg = ''; render();
    sb.auth.updateUser({ password: a }).then(function (r) {
      p.busy = false;
      if (r.error) {
        var c = r.error.code || '';
        return bad(c === 'same_password' ? 'That’s your current password. Choose a new one.'
          : c === 'weak_password' ? 'That password is too easy to guess. Try a longer one.'
          : c === 'reauthentication_needed' ? 'For safety this needs a fresh sign-in. Sign out, then use Forgot password.'
          : esc(r.error.message || 'Couldn’t save. Please try again.'));
      }
      ST.pw = null; render(); toast('New password saved. Use it next time you sign in.');
    }, function (e) { p.busy = false; bad(esc(errMsg(e))); });
  }

  // New staff: the booking-join function creates the account only for a valid, unused invite code.
  var JOIN_ERR = {
    invalid_invite: 'That code is wrong, used or expired. Ask your venue admin for a new one.',
    email_exists: 'This email already has an account. Sign in instead, then enter the code.',
    weak_password: 'Use a password of at least 8 characters.',
    invalid_input: 'Check the code and the email address.'
  };
  function joinWithCode(email, pass) {
    var codeEl = document.getElementById('a-code'), code = codeEl ? codeEl.value : '';
    if (!code.trim()) { ST.authMsg = 'Enter the invite code from your venue admin.'; return renderAuth(); }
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
    return Promise.all([rpc('booking_me'), rpc('etax_me').then(null, function () { return { venues: [] }; })]).then(function (r) {
      var me = r[0]; ST.me = me; ST.etaxVenues = r[1].venues; ST.etax = ST.etaxVenues.length > 0;
      // One sign-in for bookings and e-Tax: people with e-Tax access only, or who came from the e-Tax page, go straight there.
      if (ST.etax && (!me.venues.length || (/[?&]next=etax\b/.test(location.search) && !ST.pw))) return location.replace(ETAX_URL + (ST.pw ? '?pw=1' : ''));
      loadAppSettings(); countEtax();
      if (!me.venues.length) return renderInvite();
      var saved = null; try { saved = localStorage.getItem('blvd_bk_venue'); } catch (e) {}
      var ids = me.venues.map(function (v) { return v.id; });
      var firstOn = me.venues.filter(function (v) { return v.enabled; })[0];
      var want = (/[?&]tab=([a-z]+)\b/.exec(location.search) || [])[1];                  // from the menu on the e-Tax page
      if (want) { if (TABS.indexOf(want) >= 0) ST.tab = want; history.replaceState(null, '', location.pathname); }
      ST.venueId = ids.indexOf(ST.venueId) >= 0 ? ST.venueId : ids.indexOf(saved) >= 0 ? saved : (firstOn || me.venues[0]).id;
      return loadVenue();
    }, function (e) { ST.authMsg = esc(errMsg(e)); renderAuth(); });
  }
  // e-Tax requests have their own page (/etax/staff/), same sign-in. Here: the tab, with how many are new (the database only counts what this person may see).
  function countEtax() {
    if (!ST.me || !ST.etax) return;
    sb.from('etax_requests').select('id', { count: 'exact', head: true }).eq('status', 'new').then(function (r) {
      if (r.error) return; ST.etaxNew = r.count || 0; STAFFNAV.badge('etax', ST.etaxNew);
    }, function () {});
  }
  // Settings shared by every venue (the LINE guest form), readable by all staff.
  function loadAppSettings() {
    return q(sb.from('app_settings').select('key,value')).then(function (rows) {
      ST.app = {}; (rows || []).forEach(function (r) { ST.app[r.key] = r.value; });
    }, function () {});
  }
  function formLink(venueId) { return ST.app.line_liff_id ? 'https://liff.line.me/' + ST.app.line_liff_id + '?venue=' + encodeURIComponent(venueId) : ''; }
  function renderInvite(msg) {
    app.innerHTML = topBar(true) + '<main><section class="authbox"><span class="label">Signed in as ' + esc(ST.me && ST.me.email) + '</span><h1>Invite<br><em>code.</em></h1>' +
      '<p class="note" style="padding-top:0">Your account isn’t linked to a venue yet. Enter the 8-letter code from your venue admin.</p>' +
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
    ST.drawer = null; ST.blockDrawer = null;
    if (ST.inboxVenue !== v) { ST.inboxVenue = v; ST.convId = null; ST.msgs = []; ST.convs = []; ST.accounts = []; ST.guestBookings = []; ST.prefill = null; ST.convGuest = null; ST.guestRows = []; ST.guestDrawer = null; }
    var cfg = venue() && venue().configured;
    if (SET_TABS.indexOf(ST.tab) >= 0 && !canManage()) ST.tab = cfg ? 'today' : 'messages';
    if (ST.tab === 'settings' && !cfg) ST.tab = 'team';
    if ((ST.tab === 'venues' || ST.tab === 'staff') && !(ST.me && ST.me.admin)) ST.tab = cfg ? 'today' : 'messages';
    if (!cfg && BOOK_TABS.indexOf(ST.tab) >= 0) ST.tab = 'messages';
    if (!cfg) {
      ST.tables = []; ST.hours = []; ST.settings = null; ST.requests = []; ST.floors = [];
      return loadInbox().then(function () { subscribe(); return loadTab(); });
    }
    return Promise.all([
      q(sb.from('booking_tables').select('*').eq('venue_id', v).order('sort').order('name')),
      q(sb.from('booking_hours').select('*').eq('venue_id', v)),
      q(sb.from('booking_settings').select('*').eq('venue_id', v).maybeSingle()),
      loadRequests(true),
      loadInbox(),
      q(sb.from('booking_floors').select('*').eq('venue_id', v).order('sort')).catch(function () { return []; })
    ]).then(function (r) {
      ST.tables = r[0] || []; ST.hours = r[1] || []; ST.settings = r[2];
      ST.floors = r[5] || []; ST.planTable = null; ST.planTime = null;
      if (!ST.floors.some(function (f) { return f.id === ST.floorId; })) ST.floorId = ST.floors.length ? ST.floors[0].id : null;
      subscribe();
      return loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); render(); });
  }
  // Upcoming = from the start of today's service day (06:00) on, oldest first; Past = before it, newest first.
  function loadHistory(which) {
    var past = (which === 'bk' ? ST.bkView : ST.reqView) === 'past', start = isoAt(serviceToday(), '06:00');
    var qy = sb.from('booking_bookings').select('*').eq('venue_id', ST.venueId);
    qy = past ? qy.lt('starts_at', start) : qy.gte('starts_at', start);
    if (which === 'req') qy = qy.eq('from_request', true).neq('status', 'requested');
    else {
      qy = qy.not('status', 'in', '(requested,declined)');
      var term = ST.bkSearch.trim().replace(/[^\p{L}\p{N} +\-]/gu, ' ').trim();
      if (term) qy = qy.or(['guest_name', 'phone', 'ref'].map(function (c) { return c + '.ilike.*' + term + '*'; }).join(','));
    }
    qy = qy.order('starts_at', { ascending: !past }).limit(which === 'bk' ? ST.bkLimit : ST.reqLimit);
    return q(qy).then(function (rows) { if (which === 'bk') ST.bkRows = rows || []; else ST.reqRows = rows || []; });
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
    } else if (ST.tab === 'bookings') {
      p = loadHistory('bk');
    } else if (ST.tab === 'requests') {
      p = ST.reqView === 'waiting' ? loadRequests(true) : Promise.all([loadRequests(true), loadHistory('req')]);
    } else if (ST.tab === 'payments') {
      p = loadPayments();
    } else if (ST.tab === 'messages') {
      p = loadInbox().then(function () {
        if (ST.convId && conv(ST.convId)) return loadThread(ST.convId);
        ST.convId = null;
      });
    } else if (ST.tab === 'blocks') {
      p = q(sb.from('booking_blocks').select('*').eq('venue_id', v).gt('ends_at', new Date().toISOString()).order('starts_at')).then(function (r) { ST.blocks = r || []; });
    } else if (SET_TABS.indexOf(ST.tab) >= 0) {
      var cfgd = !!(venue() && venue().configured), nowIso = new Date().toISOString();
      p = Promise.all([
        q(sb.from('booking_staff').select('*').eq('venue_id', v).order('role').order('email')),
        q(sb.from('booking_invites').select('*').eq('venue_id', v).is('used_at', null).gt('expires_at', nowIso).order('created_at', { ascending: false })),
        cfgd ? q(sb.from('booking_alert_targets').select('*').eq('venue_id', v).order('created_at')) : Promise.resolve([]),
        // LINE groups the venue's OA is in (only these can receive booking alerts)
        cfgd ? q(sb.from('inbox_conversations').select('id,account_id,external_user_id,display_name').eq('venue_id', v).eq('channel', 'line')
          .or('external_user_id.like.C*,external_user_id.like.R*')) : Promise.resolve([]),
        q(sb.from('bot_settings').select('*').eq('venue_id', v).maybeSingle()),
        q(sb.from('bot_faqs').select('*').eq('venue_id', v).order('sort').order('created_at'))
      ]).then(function (r) {
        ST.staff = r[0] || []; ST.invites = r[1] || []; ST.alerts = r[2] || [];
        ST.lineGroups = (r[3] || []).filter(function (c) { return /^[CR]/.test(String(c.external_user_id || '')); });
        ST.bot = r[4] || null; ST.faqs = r[5] || [];
      });
    } else if (ST.tab === 'guests') {
      p = loadGuests();
    } else if (ST.tab === 'venues') {
      p = Promise.all([
        q(sb.from('inbox_venues').select('id,name,active,sort_order').order('sort_order').order('name')),
        q(sb.from('booking_settings').select('venue_id,enabled,testing')),
        q(sb.from('inbox_channel_accounts').select('venue_id,channel,active')),
        loadAppSettings()
      ]).then(function (r) { ST.allVenues = r[0] || []; ST.allSettings = r[1] || []; ST.allAccounts = r[2] || []; });
    } else if (ST.tab === 'staff') {
      p = Promise.all([
        q(sb.from('booking_staff').select('*').order('email')),
        q(sb.from('inbox_venues').select('id,name,active,sort_order').order('sort_order').order('name')),
        q(sb.from('booking_invites').select('*').is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })),
        q(sb.from('etax_access').select('*').order('email'))
      ]).then(function (r) { ST.allStaff = r[0] || []; ST.allVenues = r[1] || []; ST.invites = r[2] || []; ST.allEtax = r[3] || []; });
    } else p = Promise.resolve();
    return p.then(render, function (e) { toast(esc(errMsg(e)), true); render(); });
  }

  // ---------- realtime ----------
  var reloadTimer = null, bkSearchTimer = null;
  function subscribe() {
    if (ST.channel) { try { sb.removeChannel(ST.channel); } catch (e) {} ST.channel = null; }
    if (!ST.venueId) return;
    try {
      ST.channel = sb.channel('staff-' + ST.venueId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_bookings', filter: 'venue_id=eq.' + ST.venueId }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations', filter: 'venue_id=eq.' + ST.venueId }, onConv)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_messages', filter: 'venue_id=eq.' + ST.venueId }, onMsg)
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
    reloadTimer = setTimeout(function () { loadRequests(true).then(function () { if (ST.tab === 'today' || ST.tab === 'requests' || ST.tab === 'bookings') loadTab(); else render(); }); }, 400);
  }

  // ---------- layout ----------
  function topBar(minimal) {
    var vs = (ST.me && ST.me.venues || []);
    return '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a>' +
      '<div class="grow">' + (!minimal && vs.length ? '<select id="venue" aria-label="Venue">' + vs.map(function (v) {
        return '<option value="' + esc(v.id) + '"' + (v.id === ST.venueId ? ' selected' : '') + '>' + esc(v.name) + (v.testing ? ' (booking: test)' : v.configured && !v.enabled ? ' (booking off)' : '') + '</option>';
      }).join('') + '</select>' : '<span class="label">Staff</span>') + '<span class="who">' + esc(ST.me && ST.me.email) + '</span></div>' +
      '<div class="tools">' + (minimal ? '<button class="pill" type="button" data-act="signout">Sign out</button>'
        : '<button class="pill" type="button" data-act="profile">Profile</button>') + '</div></div></header>';
  }
  function tabs() {                                                  // the menu itself is in nav.js, shared with the e-Tax page
    return STAFFNAV.html({ page: 'book', tab: ST.tab, lang: 'en', admin: !!(ST.me && ST.me.admin), venue: venue(), payments: !!(ST.settings && ST.settings.deposit_requests),
      etax: ST.etax, etaxManage: ST.etaxVenues.some(function (x) { return x.manage; }), n: { requests: ST.requests.length, messages: unreadTotal(), etax: ST.etaxNew } });
  }
  function render() {
    if (!ST.me) return renderAuth();
    if (!ST.me.venues.length) return renderInvite();
    var v = venue(), body;
    if (ST.tab === 'messages') body = viewMessages();
    else if (ST.tab === 'guests') body = viewGuests();
    else if (ST.tab === 'venues') body = viewVenues();
    else if (ST.tab === 'staff') body = viewStaffAdmin();
    else if (ST.tab === 'team') body = viewTeam();
    else if (ST.tab === 'bot') body = '<section class="panel"><h2>Messages · ' + esc(v.name) + '</h2>' + botSection() + '</section>';
    else if (!v.configured) {
      body = '<section class="panel"><h2>' + esc(v.name) + '</h2><p class="note">Online booking isn’t set up for this venue yet.' +
        (ST.me.admin ? ' Switch it on in <button class="linkbtn" type="button" data-tab="venues">Venues</button>.' : ' Ask an admin to switch it on.') + '</p></section>';
    } else {
      body = { today: viewDay, bookings: viewBookings, requests: viewRequests, add: viewAdd, blocks: viewBlocks, settings: viewSettings, payments: viewPayments }[ST.tab]();
    }
    // keep what staff are typing, where the cursor is and the chat scroll position across redraws
    var act = document.activeElement, focusId = act && (act.id === 'm-text' || act.id === 'm-search' || act.id === 'g-search' || act.id === 'bk-search') ? act.id : null;
    var selS = focusId ? act.selectionStart : null, selE = focusId ? act.selectionEnd : null;
    var box = document.getElementById('m-msgs'), prevTop = box ? box.scrollTop : 0;
    var scroll = window.scrollY, sh = document.getElementById('share-text');
    var shKeep = sh && act === sh ? [sh.selectionStart, sh.selectionEnd, sh.scrollTop] : null;
    var pwKeep = ST.pw && document.getElementById('pw-new') ? [document.getElementById('pw-new').value, document.getElementById('pw-again').value, act && act.id] : null;
    app.innerHTML = topBar(false) + tabs() + '<main' + (ST.tab === 'messages' ? ' class="msg-main"' : '') + '>' + body + '</main>' +
      (ST.drawer ? drawer() : '') + (ST.guestDrawer ? guestDrawer() : '') + (ST.blockDrawer ? blockDrawerHtml() : '') + (ST.share ? shareModal() : '') + (ST.approve ? approveModal() : '') + (ST.decide ? decideModal() : '') + (ST.pw ? pwModal() : '');
    window.scrollTo(0, scroll);
    if (pwKeep && ST.pw && !ST.pw.msg) {
      document.getElementById('pw-new').value = pwKeep[0]; document.getElementById('pw-again').value = pwKeep[1];
      if (pwKeep[2] === 'pw-new' || pwKeep[2] === 'pw-again') document.getElementById(pwKeep[2]).focus();
    }
    if (ST.tab === 'messages') afterMessages(focusId, selS, selE, prevTop);
    else if (focusId === 'g-search' || focusId === 'bk-search') { var gs = document.getElementById(focusId); if (gs) { gs.focus(); try { gs.setSelectionRange(selS, selE); } catch (x) {} } }
    if (shKeep) { var st2 = document.getElementById('share-text'); if (st2) { st2.focus(); st2.scrollTop = shKeep[2]; try { st2.setSelectionRange(shKeep[0], shKeep[1]); } catch (x) {} } }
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
    var view = ST.view === 'plan' && !ST.floors.length ? 'timeline' : ST.view;
    var html = '<section class="panel"><div class="dayhead">' +
      '<button class="sq" type="button" data-act="prev" aria-label="Previous day">‹</button>' +
      '<input type="date" id="day" value="' + ST.date + '" aria-label="Day">' +
      '<button class="sq" type="button" data-act="next" aria-label="Next day">›</button>' +
      '<button class="mini" type="button" data-act="today">Today</button>' +
      '<button class="mini" type="button" data-act="share-day">Share</button>' +
      '<button class="mini" type="button" data-act="block-open">Block tables</button>' +
      '<div class="seg" role="group" aria-label="View"><button type="button" data-view="timeline" aria-pressed="' + (view === 'timeline') + '">Timeline</button>' +
      '<button type="button" data-view="list" aria-pressed="' + (view === 'list') + '">List</button>' +
      (ST.floors.length ? '<button type="button" data-view="plan" aria-pressed="' + (view === 'plan') + '">Floor plan</button>' : '') + '</div></div>' +
      '<div class="daytitle">' + esc(longDate(ST.date)) + '</div>' +
      '<div class="stats"><span><b>' + active.length + '</b> bookings</span><span><b>' + covers + '</b> covers</span>' +
      '<span><b>' + count('seated') + '</b> seated</span><span><b>' + count('no_show') + '</b> no-show</span><span><b>' + count('cancelled') + '</b> cancelled</span>' +
      (ST.requests.length ? '<span><b>' + ST.requests.length + '</b> requests waiting</span>' : '') + '</div>';
    return html + (view === 'list' ? dayList() : view === 'plan' ? floorPlan() : timeline()) + '</section>';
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
        return '<button type="button" class="tl-block" data-blk="' + esc(k.id) + '" style="left:' + l.toFixed(3) + '%;width:' + (r - l).toFixed(3) + '%" title="' +
          esc(blockLabel(k) + ' · tap to remove') + '" aria-label="' + esc('Blocked: ' + blockLabel(k) + '. Remove') + '"><span>' + esc(k.reason || 'Blocked') + '</span></button>';
      }).join('');
    }
    var rows = '';
    tableGroups(ST.tables.filter(function (t) { return t.active; })).forEach(function (grp) {
      rows += '<div class="tl-area">' + esc(grp.label) + '</div>';
      grp.tables.forEach(function (t) {
        rows += '<div class="tl-row" data-table="' + esc(t.id) + '"><button type="button" class="tl-name" data-blocktable="' + esc(t.id) + '" title="Block ' + esc(t.name) + '">' +
          esc(t.name) + '<small>' + t.min_seats + '–' + t.max_seats + '</small></button>' +
          '<div class="tl-track" style="--n:' + hours + '">' + blk(t.id) + bks(shown.filter(function (b) { return onTable(b, t.id); })) + nowLine + '</div></div>';
      });
    });
    var lost = shown.filter(function (b) { return !b.table_id || !ST.tables.some(function (t) { return t.id === b.table_id && t.active; }); });
    if (lost.length) rows += '<div class="tl-area">No table</div><div class="tl-row tl-lost" data-table=""><div class="tl-name">—</div><div class="tl-track" style="--n:' + hours + '">' + bks(lost) + '</div></div>';
    if (!ST.tables.length) return '<p class="note">No tables yet. ' + (canManage() ? 'Add them in Settings → Bookings.' : 'Ask your venue admin to add them.') + '</p>';
    return '<div class="tl"><div class="tl-inner"><div class="tl-head"><div></div><div class="tl-track" style="--n:' + hours + '">' + ticks + '</div></div>' + rows + '</div></div>' +
      (dayWindow().closed ? '<p class="note">Closed on this weekday by opening hours.</p>' : '');
  }
  // Tables grouped by zone (e.g. Terrace, VIP Zone) when the venue has zones, otherwise by area.
  function tableGroups(list) {
    if (!list.some(function (t) { return t.zone; })) {
      return AREAS.map(function (ar) { return { label: AREA_NAME[ar], tables: list.filter(function (t) { return t.area === ar; }) }; })
        .filter(function (g) { return g.tables.length; });
    }
    var out = [], at = {};
    list.forEach(function (t) {
      var k = t.zone || AREA_NAME[t.area];
      if (!(k in at)) { at[k] = out.length; out.push({ label: k, tables: [] }); }
      out[at[k]].tables.push(t);
    });
    return out;
  }

  // ---------- floor plan: each floor's picture with its tables, coloured by what's happening at a chosen time ----------
  var PLAN_KIND = { free: 'Free', booked: 'Booked', seated: 'Seated', blocked: 'Blocked' };
  function planTime() {
    if (ST.planTime && ST.planDate === ST.date) return ST.planTime;
    var w = dayWindow(), t = Date.now();
    if (!(ST.date === serviceToday() && t >= w.s && t < w.e)) t = Math.min(w.e - 36e5, w.s + 3 * 36e5);
    ST.planDate = ST.date; ST.planTime = hm(new Date(Math.floor(t / 9e5) * 9e5).toISOString());
    return ST.planTime;
  }
  function planTimes() {
    var w = dayWindow(), out = [];
    for (var t = w.s; t < w.e; t += 9e5) out.push(hm(new Date(t).toISOString()));
    if (out.indexOf(planTime()) < 0) out.push(planTime());
    return out;
  }
  function tableState(t, at) {
    var today = ST.date === serviceToday();
    var live = ST.bookings.filter(function (b) { return onTable(b, t.id) && (b.status === 'confirmed' || b.status === 'seated'); });
    var cur = live.filter(function (b) {
      var end = Date.parse(b.ends_at); if (b.status === 'seated' && today) end = Math.max(end, Date.now()); // still at the table
      return Date.parse(b.starts_at) <= at && at < end;
    })[0];
    if (cur) return { kind: cur.status === 'seated' ? 'seated' : 'booked', b: cur };
    var k = ST.blocks.filter(function (x) { return (!x.table_id || x.table_id === t.id) && Date.parse(x.starts_at) <= at && at < Date.parse(x.ends_at); })[0];
    if (k) return { kind: 'blocked', k: k };
    var next = live.filter(function (b) { return Date.parse(b.starts_at) > at; }).sort(function (a, b) { return Date.parse(a.starts_at) - Date.parse(b.starts_at); })[0];
    return { kind: 'free', next: next || null };
  }
  function spotShape(t) {
    var g = t.geom || [];
    if (t.shape === 'c') return '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '"></circle>';
    if (t.shape === 'e') return '<ellipse cx="' + g[0] + '" cy="' + g[1] + '" rx="' + g[2] + '" ry="' + g[3] + '"' + (g[4] ? ' transform="rotate(' + g[4] + ' ' + g[0] + ' ' + g[1] + ')"' : '') + '></ellipse>';
    if (t.shape === 'd') return '<path d="' + esc(String(g)) + '"></path>';
    return '<rect x="' + g[0] + '" y="' + g[1] + '" width="' + g[2] + '" height="' + g[3] + '" rx="' + (g[4] || 6) + '"></rect>';
  }
  function floorPlan() {
    var fl = ST.floors.filter(function (f) { return f.id === ST.floorId; })[0] || ST.floors[0]; ST.floorId = fl.id;
    var at = Date.parse(isoService(ST.date, planTime())), times = planTimes();
    var onFloor = ST.tables.filter(function (t) { return t.active && t.floor_id === fl.id && t.geom; });
    var states = {}, counts = { free: 0, booked: 0, seated: 0, blocked: 0 };
    onFloor.forEach(function (t) { var st = tableState(t, at); states[t.id] = st; counts[st.kind]++; });
    var spots = onFloor.map(function (t) {
      var st = states[t.id], tip = t.name + ' · ' + PLAN_KIND[st.kind] + (st.b ? ' · ' + st.b.guest_name + ' (' + st.b.party_size + ')' : '');
      return '<g class="spot ' + st.kind + (t.id === ST.planTable ? ' sel' : '') + '" data-spot="' + esc(t.id) + '" tabindex="0" role="button" aria-label="' + esc(tip) + '"><title>' + esc(tip) + '</title>' + spotShape(t) + '</g>';
    }).join('');
    var tabs = ST.floors.length > 1 ? '<div class="seg plan-floors" role="group" aria-label="Floor">' + ST.floors.map(function (f) {
      return '<button type="button" data-floor="' + esc(f.id) + '" aria-pressed="' + (f.id === fl.id) + '">' + esc(f.name) + '</button>';
    }).join('') + '</div>' : '<span class="label">' + esc(fl.name) + '</span>';
    return '<div class="plan">' +
      '<div class="plan-bar">' + tabs + '<div class="plan-time"><span class="label">At</span>' +
        '<button class="sq" type="button" data-act="pt-prev" aria-label="15 minutes earlier">‹</button>' +
        '<select id="plan-time" aria-label="Time">' + times.map(function (x) { return '<option' + (x === planTime() ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
        '<button class="sq" type="button" data-act="pt-next" aria-label="15 minutes later">›</button>' +
        (ST.date === serviceToday() ? '<button class="mini" type="button" data-act="pt-now">Now</button>' : '') + '</div></div>' +
      '<div class="plan-legend">' + ['free', 'booked', 'seated', 'blocked'].map(function (k) {
        return '<span><i class="lg ' + k + '"></i>' + PLAN_KIND[k] + ' <b>' + counts[k] + '</b></span>';
      }).join('') + '</div>' +
      '<div class="plan-body"><div class="plan-scroll"><div class="plan-map' + (isDark(fl.background) ? ' dark' : '') + '" style="aspect-ratio:' + fl.width + '/' + fl.height + ';background:' + esc(fl.background || '#fff') + '">' +
        '<img src="' + esc(fl.image) + '" width="' + fl.width + '" height="' + fl.height + '" alt="' + esc(venue().name + ', ' + fl.name) + '">' +
        '<svg viewBox="0 0 ' + fl.width + ' ' + fl.height + '" aria-label="Tables">' + spots + '</svg></div></div>' +
      planCard(onFloor, states, at) + '</div>' +
      (onFloor.length ? '<p class="dim plan-hint">Tap a table to see its bookings, add one or block it.</p>' : '<p class="note">No tables placed on this floor yet.</p>') + '</div>';
  }
  function planCard(onFloor, states, at) {
    var t = onFloor.filter(function (x) { return x.id === ST.planTable; })[0];
    if (!t) {
      // nothing picked: free tables per zone
      return '<aside class="plan-card"><span class="label">At ' + esc(planTime()) + '</span>' + tableGroups(onFloor).map(function (g) {
        var free = g.tables.filter(function (x) { return states[x.id].kind === 'free'; }).length;
        return '<div class="pc-zone"><b>' + esc(g.label) + '</b><span>' + free + ' of ' + g.tables.length + ' free</span></div>';
      }).join('') + '</aside>';
    }
    var st = states[t.id], day = ST.bookings.filter(function (b) { return onTable(b, t.id) && b.status !== 'declined'; });
    var now = st.kind === 'free' ? (st.next ? 'Free until ' + hm(st.next.starts_at) : 'Free for the rest of the day')
      : st.kind === 'blocked' ? 'Blocked ' + hm(st.k.starts_at) + '–' + hm(st.k.ends_at) + (st.k.reason ? ' · ' + st.k.reason : '')
      : PLAN_KIND[st.kind] + ' ' + hm(st.b.starts_at) + '–' + hm(st.b.ends_at);
    return '<aside class="plan-card"><div class="pc-head"><span class="label">' + esc(t.zone || AREA_NAME[t.area]) + '</span><button class="mini" type="button" data-act="pt-close">Close</button></div>' +
      '<h3>' + esc(t.name) + '</h3><p class="pc-seats"><b>' + t.max_seats + (t.max_seats === 1 ? ' seat' : ' seats') + '</b>' +
        (t.min_seats !== t.max_seats ? ' · for ' + t.min_seats + '–' + t.max_seats + ' guests' : '') + '</p>' +
      '<p class="pc-now ' + st.kind + '">' + esc(now) + '</p>' +
      (st.b ? '<button class="pc-bk" type="button" data-open="' + esc(st.b.id) + '"><b>' + esc(st.b.guest_name) + '</b> · ' + guests(st.b.party_size) + (st.b.notes ? '<small>' + esc(st.b.notes) + '</small>' : '') + '</button>' : '') +
      '<h4>This table on ' + esc(dayShort(ST.date)) + '</h4>' +
      (day.length ? day.map(function (b) {
        return '<button class="pc-row" type="button" data-open="' + esc(b.id) + '"><span>' + hm(b.starts_at) + '</span><span>' + esc(b.guest_name) + ' (' + b.party_size + ')</span><span class="dim">' + esc(STATUS_NAME[b.status] || b.status) + '</span></button>';
      }).join('') : '<p class="dim">No bookings yet.</p>') +
      '<div class="row pc-actions"><button class="mini primary" type="button" data-act="pt-add">Add booking</button>' +
      '<button class="mini" type="button" data-blocktable="' + esc(t.id) + '">Block</button></div></aside>';
  }
  function isDark(c) { var m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return false; var n = parseInt(m[1], 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 128; }
  function planStep(d) {
    var times = planTimes().sort(function (a, b) { var r = function (x) { return x < '06:00' ? '3' + x : x; }; return r(a) < r(b) ? -1 : 1; }), i = times.indexOf(planTime());
    ST.planTime = times[Math.max(0, Math.min(times.length - 1, i + d))]; render();
  }

  function dayBlocksNote() {
    if (!ST.blocks.length) return '';
    return '<div class="day-blocks"><span class="label">Blocked</span>' + ST.blocks.map(function (k) {
      return '<button type="button" class="mini" data-blk="' + esc(k.id) + '" title="Tap to remove">' + esc((k.table_id ? tableName(k.table_id) : 'Whole venue') + ' ' + hm(k.starts_at) + '–' + hm(k.ends_at) + (k.reason ? ' · ' + k.reason : '')) + ' ✕</button>';
    }).join('') + '</div>';
  }
  function dayList() {
    if (!ST.bookings.length) return dayBlocksNote() + '<p class="note">No bookings on this day.</p>';
    return dayBlocksNote() + '<div class="scroll-x"><table class="list"><thead><tr><th>Time</th><th>Guest</th><th>Guests</th><th>Table</th><th>Status</th><th></th></tr></thead><tbody>' +
      ST.bookings.map(function (b) {
        return '<tr class="' + esc(b.status) + '" data-open="' + esc(b.id) + '"><td>' + esc(hm(b.starts_at)) + '</td><td>' + esc(b.guest_name) +
          (b.notes ? ' <small class="dim">· ' + esc(b.notes) + '</small>' : '') + '</td><td>' + b.party_size + '</td><td>' + esc(tableName(b.table_id)) +
          '</td><td><span class="chipstatus ' + esc(b.status) + '">' + esc(STATUS_NAME[b.status]) + '</span></td><td class="row">' +
          (b.status === 'confirmed' ? '<button class="mini primary" type="button" data-quick="seated" data-id="' + esc(b.id) + '">Seat</button><button class="mini danger" type="button" data-quick="no_show" data-id="' + esc(b.id) + '">No-show</button>' : '') +
          (b.status === 'seated' ? '<button class="mini" type="button" data-quick="finished" data-id="' + esc(b.id) + '">Finish</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---------- drawer ----------
  var GUEST_TYPES = [['guest', 'Guest (K’)'], ['influencer', 'Influencer'], ['model', 'Model'], ['other', 'Other']];
  function sheetFields(px, b) {
    return '<label class="field"><span>Minimum spend (฿)</span><input id="' + px + '-spend" type="number" min="0" step="500" inputmode="numeric" value="' + (b.min_spend == null ? '' : b.min_spend) + '"></label>' +
      '<label class="field"><span>AE</span><input id="' + px + '-ae" maxlength="60" value="' + esc(b.ae || '') + '"></label>' +
      '<label class="field"><span>Guest type</span><select id="' + px + '-type">' + GUEST_TYPES.map(function (g) {
        return '<option value="' + g[0] + '"' + ((b.guest_type || 'guest') === g[0] ? ' selected' : '') + '>' + g[1] + '</option>'; }).join('') + '</select></label>';
  }
  function sheetValues(px) {
    var v = function (k) { return document.getElementById(px + '-' + k).value.trim(); }, spend = v('spend');
    if (spend !== '' && !(+spend >= 0)) { toast('Minimum spend must be a number.', true); return null; }
    return { min_spend: spend === '' ? null : Math.round(+spend), ae: v('ae') || null, guest_type: v('type') || 'guest' };
  }
  function drawer() {
    var b = ST.drawer, opts = ST.tables.filter(function (t) { return t.active || t.id === b.table_id; });
    var statuses = [['confirmed', 'Booked'], ['seated', 'Seated'], ['finished', 'Finished'], ['no_show', 'No-show'], ['cancelled', 'Cancel']];
    return '<div class="scrim" data-act="close"></div><aside class="drawer" role="dialog" aria-label="Booking ' + esc(b.ref) + '">' +
      '<div class="head"><span class="label">' + esc(b.ref) + ' · ' + esc(b.source.replace('_', '-')) + '</span><span class="row">' +
      '<button class="mini" type="button" data-act="share-bk">Share</button><button class="mini" type="button" data-act="close">Close</button></span></div>' +
      '<h2>' + esc(b.guest_name) + '</h2><span class="chipstatus ' + esc(b.status) + '">' + esc(STATUS_NAME[b.status]) + '</span>' +
      '<dl class="facts"><div><dt>When</dt><dd>' + esc(shortDate(b.starts_at)) + ' · ' + esc(hm(b.starts_at)) + '–' + esc(hm(b.ends_at)) + '</dd></div>' +
      '<div><dt>Guests</dt><dd>' + b.party_size + '</dd></div><div><dt>Table</dt><dd>' + esc(tableName(b.table_id)) + (b.area ? ' · ' + esc(AREA_NAME[b.area] || b.area) : '') + '</dd></div>' +
      '<div><dt>Phone</dt><dd>' + (b.phone && b.phone !== 'walk-in' ? '<a href="tel:' + esc(b.phone.replace(/[^\d+]/g, '')) + '">' + esc(b.phone) + '</a>' : '—') + '</dd></div>' +
      (b.email ? '<div><dt>Email</dt><dd><a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a></dd></div>' : '') +
      (b.nationality ? '<div><dt>Nationality</dt><dd>' + esc(window.blvdCountryName ? window.blvdCountryName(b.nationality, 'en') : b.nationality) + '</dd></div>' : '') +
      (b.marketing_opt_in ? '<div><dt>Friends & Family</dt><dd>Joined · OK to send promotions</dd></div>' : '') +
      (b.occasion ? '<div><dt>Occasion</dt><dd>' + esc(b.occasion) + '</dd></div>' : '') +
      (b.notes ? '<div><dt>Guest notes</dt><dd>' + esc(b.notes) + '</dd></div>' : '') + '</dl>' +
      (b.status === 'requested' ? '<p class="note">This is a request. Confirm it from the Requests tab.</p>' :
        '<div class="statusrow">' + statuses.map(function (s) {
          return '<button class="mini' + (b.status === s[0] ? ' primary' : '') + (s[0] === 'cancelled' || s[0] === 'no_show' ? ' danger' : '') + '" type="button" data-status="' + s[0] + '"' + (b.status === s[0] ? ' disabled' : '') + '>' + s[1] + '</button>';
        }).join('') + '</div>') +
      '<h3>Change</h3><div class="grid2"><label class="field"><span>Table</span><select id="d-table"><option value="">No table</option>' + tableGroups(opts).map(function (g) {
        return '<optgroup label="' + esc(g.label) + '">' + g.tables.map(function (t) {
          return '<option value="' + esc(t.id) + '"' + (t.id === b.table_id ? ' selected' : '') + '>' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>';
        }).join('') + '</optgroup>';}).join('') + '</select></label>' +
      '<label class="field"><span>Time</span><input id="d-time" type="time" step="900" value="' + esc(hm(b.starts_at)) + '"></label>' +
      '<label class="field"><span>Guests</span><input id="d-party" type="number" min="1" max="500" value="' + b.party_size + '"></label>' +
      '<label class="field"><span>Length (minutes)</span><input id="d-mins" type="number" min="15" step="15" value="' + Math.round((new Date(b.ends_at) - new Date(b.starts_at)) / 6e4) + '"></label></div>' +
      '<div class="grid2">' + sheetFields('d', b) +
      '<label class="field"><span>Join tables (hold Ctrl/⌘ to pick more)</span><select id="d-join" multiple size="4">' + tableGroups(opts).map(function (g) {
        return '<optgroup label="' + esc(g.label) + '">' + g.tables.map(function (t) {
          return '<option value="' + esc(t.id) + '"' + ((b.joined_table_ids || []).indexOf(t.id) >= 0 ? ' selected' : '') + '>' + esc(t.name) + '</option>';
        }).join('') + '</optgroup>';}).join('') + '</select></label></div>' +
      '<label class="field" style="margin-top:14px"><span>Staff notes</span><textarea id="d-staff">' + esc(b.staff_notes || '') + '</textarea></label>' +
      '<button class="btn" type="button" data-act="save-booking">Save changes</button>' +
      '<h3>History</h3><div class="history">' + (ST.events.length ? ST.events.map(function (e) {
        var d = e.detail || {};
        var what = e.action === 'created' ? 'Created (' + (d.source || '') + ')' : e.action === 'status' ? (STATUS_NAME[d.from] || d.from) + ' → ' + (STATUS_NAME[d.to] || d.to) : 'Changed table/time/guests';
        return '<span>' + esc(shortDate(e.at) + ' ' + hm(e.at)) + ' · ' + esc(what) + '</span>';
      }).join('') : '<span>—</span>') + '</div></aside>';
  }
  function openDrawer(id) {
    var b = ST.bookings.concat(ST.requests, ST.bkRows, ST.reqRows).filter(function (x) { return x.id === id; })[0]; if (!b) return;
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
    var sheet = sheetValues('d'); if (!sheet) return;
    Object.keys(sheet).forEach(function (k) { patch[k] = sheet[k]; });
    patch.joined_table_ids = Array.prototype.map.call(document.getElementById('d-join').selectedOptions, function (o) { return o.value; })
      .filter(function (id) { return id !== patch.table_id; });
    q(sb.from('booking_bookings').update(patch).eq('id', b.id)).then(function () {
      toast('Saved.'); ST.drawer = null; loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }

  // ---------- requests ----------
  function segBar(attr, cur, items) {
    return '<div class="seg" role="group" aria-label="Show">' + items.map(function (x) {
      return '<button type="button" data-' + attr + '="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + x[1] + '</button>';
    }).join('') + '</div>';
  }
  // bookings over several dates: a row per booking, tap to open it
  function historyTable(rows, cls, withArea) {
    return '<div class="scroll-x"><table class="list ' + cls + '"><thead><tr><th>Date</th><th>Time</th><th>Guest</th><th>Guests</th><th>' + (withArea ? 'Seating' : 'Table') + '</th><th>Status</th></tr></thead><tbody>' +
      rows.map(function (b) {
        var seat = b.table_id ? tableName(b.table_id) + ((b.joined_table_ids || []).length ? ' + ' + b.joined_table_ids.map(tableName).join(' + ') : '') : (b.area === 'private' ? 'Private room' : '—');
        return '<tr class="' + esc(b.status) + '" data-open="' + esc(b.id) + '" tabindex="0"><td>' + esc(shortDate(b.starts_at)) + '</td><td>' + esc(hm(b.starts_at)) + '</td><td>' + esc(b.guest_name) +
          '<small class="dim"> · ' + esc(b.ref) + (b.notes ? ' · ' + esc(b.notes) : '') + '</small></td><td>' + b.party_size + '</td><td>' + esc(seat) +
          '</td><td><span class="chipstatus ' + esc(b.status) + '">' + esc(STATUS_NAME[b.status] || b.status) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function viewBookings() {
    var rows = ST.bkRows, past = ST.bkView === 'past';
    return '<section class="panel"><h2>All bookings</h2><div class="g-tools">' + segBar('bkview', ST.bkView, [['upcoming', 'Upcoming'], ['past', 'Past']]) +
      '<input id="bk-search" type="search" placeholder="Search name, phone, reference" aria-label="Search bookings" autocomplete="off" value="' + esc(ST.bkSearch) + '"></div>' +
      '<p class="note" style="padding-top:0">' + (past ? 'Before today, newest first.' : 'From today on, soonest first.') + ' Requests waiting for an answer are in Requests.</p>' +
      (rows.length ? historyTable(rows, 'bk-hist') +
        (rows.length >= ST.bkLimit ? '<button class="mini" type="button" data-act="bk-more">Show more</button>' : '')
        : '<p class="note">' + (ST.bkSearch.trim() ? 'No bookings match.' : past ? 'No past bookings yet.' : 'No bookings coming up.') + '</p>') + '</section>';
  }
  function viewRequests() {
    var bar = segBar('reqview', ST.reqView, [['waiting', 'Waiting' + (ST.requests.length ? ' (' + ST.requests.length + ')' : '')], ['upcoming', 'Upcoming'], ['past', 'Past']]);
    if (ST.reqView !== 'waiting') {
      var past = ST.reqView === 'past', rows = ST.reqRows;
      return '<section class="panel"><h2>Requests</h2><div class="g-tools">' + bar + '</div><p class="note" style="padding-top:0">Requests already answered, ' +
        (past ? 'before today, newest first.' : 'from today on, soonest first.') + '</p>' +
        (rows.length ? historyTable(rows, 'req-hist', true) + (rows.length >= ST.reqLimit ? '<button class="mini" type="button" data-act="req-more">Show more</button>' : '')
          : '<p class="note">' + (past ? 'No past requests.' : 'No answered requests coming up.') + '</p>') + '</section>';
    }
    if (!ST.requests.length) return '<section class="panel"><h2>Requests</h2><div class="g-tools">' + bar + '</div><p class="note">No requests waiting.</p></section>';
    return '<section class="panel"><h2>Requests</h2><div class="g-tools">' + bar + '</div><p class="note" style="padding-top:0">Call the guest, then confirm with a table or decline. ' +
      '<button class="mini" type="button" data-act="share-req">Share list</button></p><div class="cards">' +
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
          (b.notes ? '<div class="dim">' + esc(b.notes) + '</div>' : '') + (b.pay_method ? depositInfo(b) : '') +
          (b.pay_method ? depositActions(b, fit) : '<div class="actions"><select class="req-table" aria-label="Table">' + fit.map(function (t) {
            return '<option value="' + esc(t.id) + '">' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>';
          }).join('') + '</select><input class="req-time" type="time" step="900" value="' + esc(hm(b.starts_at)) + '" aria-label="Time">' +
          '<button class="mini primary req-confirm" type="button">Confirm</button><button class="mini danger req-decline" type="button">Decline</button></div>') + '</article>';
      }).join('') + '</div></section>';
  }
  // ---------- club deposits: staff send the amount (and card link), the guest pays, staff approve ----------
  function money(n) { return '฿' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function depositInfo(b) {
    var st = b.pay_status, amt = b.deposit_amount ? money(b.deposit_amount) : '';
    var label = !st ? 'Needs deposit: pick the table, enter the amount, send the payment request'
      : st === 'due' ? 'Awaiting payment · ' + amt + ' · until ' + hm(b.pay_due_at)
      : st === 'submitted' ? (b.pay_method === 'card' ? 'Guest says paid by card: check, then approve · ' : 'Slip sent: check it, then approve · ') + amt
      : st === 'expired' ? 'Payment time ran out: send a new payment request or decline' : st;
    return '<div><span class="label">Pays by ' + (b.pay_method === 'card' ? 'card' : 'Thai QR') + '</span>' +
      (b.nationality ? ' · ' + esc(countryName(b.nationality)) : '') + '</div><div class="pay-st ' + esc(st || 'none') + '">' + esc(label) + '</div>';
  }
  function depositActions(b, fit) {
    var st = b.pay_status;
    if (!st || st === 'expired') {
      return '<div class="actions"><select class="req-table" aria-label="Table">' + fit.map(function (t) {
          return '<option value="' + esc(t.id) + '"' + (t.id === b.table_id ? ' selected' : '') + '>' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>';
        }).join('') + '</select>' +
        '<input class="req-amount" type="number" min="1" step="100" inputmode="numeric" placeholder="Deposit ฿" aria-label="Deposit (baht)" value="' + esc(b.deposit_amount || '') + '">' +
        (b.pay_method === 'card' ? '<input class="req-link" type="url" placeholder="Card payment link (https://…)" aria-label="Card payment link" value="' + esc(b.pay_link || '') + '">' : '') +
        '<button class="mini primary req-pay" type="button">Send payment request</button><button class="mini danger req-decline" type="button">Decline</button></div>';
    }
    return '<div class="actions"><span class="dim">Table ' + esc(tableName(b.table_id)) + '</span>' +
      '<button class="mini req-msg" type="button">Message to guest</button>' +
      (st === 'submitted' && b.pay_method !== 'card' ? '<button class="mini req-slip" type="button">View slip</button>' : '') +
      '<label class="mini file-btn">Add receipt<input class="req-receipt" type="file" accept="image/*,application/pdf" hidden></label>' +
      '<button class="mini primary req-approve" type="button">Approve</button><button class="mini danger req-decline" type="button">Decline</button></div>';
  }
  function guestPayMsg(b) {
    var v = venue(), link = location.origin + '/book/manage/?t=' + b.token, amt = b.deposit_amount ? money(b.deposit_amount) : '';
    var mins = (ST.settings && ST.settings.pay_minutes) || 30, until = b.pay_due_at ? hm(b.pay_due_at) : '';
    if (b.lang === 'th') return 'สวัสดี คุณ' + b.guest_name + '\n' + v.name + ' จองโต๊ะ ' + tableName(b.table_id) + ' วันที่ ' + shortDate(b.starts_at) + ' สำหรับ ' +
      b.party_size + ' ท่าน ไว้ให้แล้ว\nมัดจำ ' + amt + ' กรุณาชำระภายใน ' + mins + ' นาที' + (until ? ' (ภายใน ' + until + ' น.)' : '') + ' ที่ลิงก์นี้:\n' + link +
      '\nหากไม่ชำระภายในเวลา โต๊ะจะถูกปล่อยให้ลูกค้าท่านอื่น ขอบคุณ';
    return 'Hi ' + b.guest_name + ',\nYour table at ' + v.name + ' on ' + shortDate(b.starts_at) + ' for ' + b.party_size + ' guests is held for you (table ' +
      tableName(b.table_id) + ').\nDeposit: ' + amt + '. Please pay within ' + mins + ' minutes' + (until ? ' (by ' + until + ')' : '') + ' here:\n' + link +
      '\nIf it isn’t paid in time, the table is released. Thank you!';
  }
  function reqOf(card) { var id = card.getAttribute('data-id'); return ST.requests.filter(function (x) { return x.id === id; })[0]; }
  function sendPayRequest(card) {
    var b = reqOf(card), amt = Number(card.querySelector('.req-amount').value), linkEl = card.querySelector('.req-link');
    var link = linkEl ? linkEl.value.trim() : '';
    if (!(amt > 0)) return toast('Enter the deposit amount.', true);
    if (b.pay_method === 'card' && !/^https:\/\//.test(link)) return toast('Paste the card payment link (it starts with https://).', true);
    rpc('booking_pay_request', { p_id: b.id, p_table_id: card.querySelector('.req-table').value, p_amount: amt, p_link: link || null }).then(function () {
      return loadRequests(true).then(function () {
        var nb = ST.requests.filter(function (x) { return x.id === b.id; })[0] || b;
        toast('Table held. Send the guest the message.'); ST.share = { title: 'Message to guest', text: guestPayMsg(nb) }; render();
      });
    }, function (e) { toast(e && e.code === '23P01' ? 'That table is already booked or held at this time. Pick another.' : esc(errMsg(e)), true); });
  }
  function openFile(path) {
    var w = window.open('', '_blank');
    sb.storage.from('booking-payments').createSignedUrl(path, 600).then(function (x) {
      if (x.error || !x.data) throw x.error; if (w) w.location = x.data.signedUrl; else location.href = x.data.signedUrl;
    }).catch(function () { if (w) w.close(); toast('Couldn’t open the file.', true); });
  }
  function viewSlip(b) {
    q(sb.from('booking_payments').select('file_path').eq('booking_id', b.id).not('file_path', 'is', null).order('created_at', { ascending: false }).limit(1)).then(function (r) {
      if (!r || !r[0]) return toast('No slip yet.', true);
      openFile(r[0].file_path);
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function addReceipt(input) {
    var card = input.closest('.req-card'), b = reqOf(card), file = input.files && input.files[0]; if (!file) return;
    var ext = ((file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)) || 'jpg', path = b.token + '/' + Date.now() + '-receipt.' + ext;
    sb.storage.from('booking-payments').upload(path, file, { contentType: file.type || undefined }).then(function (x) {
      if (x.error) throw x.error;
      return rpc('booking_pay_add', { p_id: b.id, p_path: path, p_amount: null, p_note: 'Receipt added by staff' });
    }).then(function () { toast('Receipt saved.'); }, function () { toast('Couldn’t save the receipt.', true); });
  }
  // approving posts a message on the guest's booking page; staff can edit it first, then also send it by LINE
  function approvalMsg(b) {
    var v = venue(), by = ST.settings && ST.settings.hold_until ? String(ST.settings.hold_until).slice(0, 5) : '';
    var amt = b.deposit_amount ? money(b.deposit_amount) : '';
    if (b.lang === 'th') return 'การจองของคุณที่ ' + v.name + ' ยืนยันแล้ว\n' + shortDate(b.starts_at) + ' · โต๊ะ ' + tableName(b.table_id) + ' · ' + b.party_size + ' ท่าน' +
      (amt ? '\nได้รับมัดจำ ' + amt + ' แล้ว ขอบคุณ' : '') + (by ? '\nกรุณามาถึงภายใน ' + by + ' น.' : '') + '\nแล้วพบกัน';
    return 'Your booking at ' + v.name + ' is confirmed.\n' + shortDate(b.starts_at) + ' · table ' + tableName(b.table_id) + ' · ' + b.party_size + ' guests' +
      (amt ? '\nDeposit ' + amt + ' received, thank you.' : '') + (by ? '\nPlease arrive by ' + by + '.' : '') + '\nSee you soon!';
  }
  function approvePay(card) { var b = reqOf(card); ST.approve = { id: b.id, text: approvalMsg(b) }; render(); }
  function approveModal() {
    var a = ST.approve;
    return '<div class="scrim share-scrim" data-act="approve-close"></div><aside class="drawer share" role="dialog" aria-label="Approve booking">' +
      '<div class="head"><span class="label">Approve booking</span><button class="mini" type="button" data-act="approve-close">Cancel</button></div>' +
      '<p class="note">This message appears on the guest’s booking page (their booking link and My bookings). You can change it first. After approving you can also send it by LINE.</p>' +
      '<textarea id="approve-text" class="share-text" rows="9" maxlength="1000" aria-label="Message to the guest">' + esc(a.text) + '</textarea>' +
      '<div class="row share-acts"><button class="mini primary" type="button" data-act="approve-send"' + (a.busy ? ' disabled' : '') + '>' +
      (a.busy ? 'Approving…' : 'Approve and post message') + '</button></div></aside>';
  }
  function approveSend() {
    var a = ST.approve; if (!a || a.busy) return;
    var text = (document.getElementById('approve-text') || {}).value; text = String(text == null ? a.text : text).trim();
    a.busy = true; render();
    rpc('booking_pay_approve', { p_id: a.id }).then(function () {
      return q(sb.from('booking_bookings').update({ guest_message: text || null, guest_message_at: text ? new Date().toISOString() : null }).eq('id', a.id));
    }).then(function () {
      ST.approve = null; toast('Approved. The message is on the guest’s booking page.');
      ST.share = text ? { title: 'Approval message', text: text } : null;
      return loadRequests(true).then(render);
    }, function (e) { a.busy = false; toast(esc(errMsg(e)), true); render(); });
  }

  // ---------- payments (deposits) for the accountants ----------
  function loadPayments() {
    var today = ymdOf(new Date());
    ST.payTo = ST.payTo || today; ST.payFrom = ST.payFrom || today.slice(0, 8) + '01';
    return q(sb.from('booking_payments').select('*, booking:booking_bookings(ref,guest_name,starts_at,party_size,phone)').eq('venue_id', ST.venueId)
      .gte('created_at', isoAt(ST.payFrom, '00:00')).lt('created_at', isoAt(addDays(ST.payTo, 1), '00:00')).order('created_at', { ascending: false }))
      .then(function (r) { ST.payments = r || []; });
  }
  function viewPayments() {
    var rows = ST.payments || [], total = rows.reduce(function (n, r) { return n + Number(r.amount || 0); }, 0);
    return '<section class="panel"><h2>Payments · ' + esc(venue().name) + '</h2>' +
      '<div class="grid3"><label class="field"><span>From</span><input type="date" id="pay-from" value="' + esc(ST.payFrom || '') + '"></label>' +
      '<label class="field"><span>To</span><input type="date" id="pay-to" value="' + esc(ST.payTo || '') + '"></label></div>' +
      '<p class="note">' + rows.length + ' payment' + (rows.length === 1 ? '' : 's') + ' · ' + money(total) + ' ' +
      '<button class="mini" type="button" data-act="pay-csv">Download spreadsheet</button> <button class="mini primary" type="button" data-act="pay-zip">Download all (slips + spreadsheet)</button></p>' +
      (rows.length ? '<div class="scroll-x"><table class="edit-table"><thead><tr><th>Paid</th><th>Reference</th><th>Guest</th><th>Method</th><th>Amount</th><th>Checked</th><th>File</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var b = r.booking || {};
          return '<tr class="pay-row"><td>' + esc(shortDate(r.created_at) + ' ' + hm(r.created_at)) + '</td><td>' + esc(b.ref || '') + '</td><td>' + esc(b.guest_name || '') + '</td>' +
            '<td>' + (r.method === 'card' ? 'Card' : 'Thai QR') + (r.added_by === 'staff' ? ' · receipt' : '') + '</td><td>' + esc(money(r.amount)) + '</td>' +
            '<td>' + (r.verified_at ? 'Yes' : '—') + '</td><td>' + (r.file_path ? '<button class="mini" type="button" data-act="pay-file" data-path="' + esc(r.file_path) + '">View</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="note">No payments in these dates.</p>') + '</section>';
  }
  function payCsv() {
    var cell = function (x) { x = x == null ? '' : String(x); return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    var lines = [['Paid at', 'Reference', 'Guest', 'Phone', 'Visit date', 'Guests', 'Method', 'Added by', 'Amount (THB)', 'Checked', 'Checked at', 'File', 'Note'].join(',')];
    (ST.payments || []).forEach(function (r) {
      var b = r.booking || {};
      lines.push([shortDate(r.created_at) + ' ' + hm(r.created_at), b.ref, b.guest_name, b.phone, b.starts_at ? serviceDateOf(b.starts_at) : '', b.party_size,
        r.method === 'card' ? 'Card' : 'Thai QR', r.added_by, r.amount, r.verified_at ? 'yes' : 'no', r.verified_at ? shortDate(r.verified_at) + ' ' + hm(r.verified_at) : '',
        r.file_path ? payFileName(r) : '', r.note].map(cell).join(','));
    });
    return '\ufeff' + lines.join('\r\n');
  }
  function payFileName(r) {
    var b = r.booking || {}, ext = (String(r.file_path).split('.').pop() || 'jpg').slice(0, 5);
    return [b.ref || 'booking', r.method === 'card' ? 'card' : 'qr', r.added_by === 'staff' ? 'receipt' : 'slip', String(r.amount || '').replace(/\.00$/, ''), r.id.slice(0, 4)].join('-') + '.' + ext;
  }
  function saveBlob(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function payBase() { return 'payments-' + slugify(venue().name) + '-' + ST.payFrom + '-to-' + ST.payTo; }
  function payZip() {
    var rows = (ST.payments || []).filter(function (r) { return r.file_path; });
    toast('Preparing ' + rows.length + ' file' + (rows.length === 1 ? '' : 's') + '…');
    var lib = window.JSZip ? Promise.resolve() : new Promise(function (ok, bad) {
      var sc = document.createElement('script'); sc.src = '/book/vendor/jszip.min.js'; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc);
    });
    lib.then(function () {
      var zip = new window.JSZip(); zip.file(payBase() + '.csv', payCsv());
      return Promise.all(rows.map(function (r) {
        return sb.storage.from('booking-payments').download(r.file_path).then(function (x) { if (x.data) zip.file(payFileName(r), x.data); });
      })).then(function () { return zip.generateAsync({ type: 'blob' }); });
    }).then(function (blob) { saveBlob(blob, payBase() + '.zip'); toast('Downloaded.'); }, function () { toast('Couldn’t make the download.', true); });
  }

  // Confirm and Decline open a box: the message goes on the guest's booking page (booking link and My bookings).
  // Confirm starts with a ready message staff can change or clear; Decline shows the line the guest gets anyway, plus an optional note.
  function venueName() { return (ST.settings && ST.settings.display_name) || (venue() || {}).name || ''; }
  function guestDay(lang, iso) {
    return lang === 'th' ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso)) : shortDate(iso);
  }
  function confirmMsg(b, tableId, iso) {
    var v = venueName(), day = guestDay(b.lang, iso), at = hm(iso), n = b.party_size;
    if (b.lang === 'th') return 'คำขอจองของคุณที่ ' + v + ' ได้รับการยืนยันแล้ว\n' + day + ' เวลา ' + at + ' น. · ' + tableName(tableId) + ' · ' + n + ' ท่าน\nแล้วพบกัน ขอบคุณ';
    return 'Your booking request at ' + v + ' is confirmed.\n' + day + ' at ' + at + ' · ' + tableName(tableId) + ' · ' + n + (n === 1 ? ' guest' : ' guests') + '\nSee you soon!';
  }
  // the same words the database posts on a decline (private.booking_message_write)
  function declineLine(b) {
    var v = venueName(), day = guestDay(b.lang, b.starts_at);
    return b.lang === 'th' ? 'ขออภัย ' + v + ' ไม่สามารถรับคำขอจองวันที่ ' + day + ' ได้' : 'Sorry, ' + v + ' can’t accept your booking request for ' + day + '.';
  }
  function openDecide(card, kind) {
    var b = reqOf(card); if (!b) return;
    if (kind === 'decline') { ST.decide = { kind: 'decline', id: b.id, text: '' }; return render(); }
    var t = card.querySelector('.req-time').value, table = card.querySelector('.req-table').value;
    var start = t && t !== hm(b.starts_at) ? isoService(serviceDateOf(b.starts_at), t) : null;
    ST.decide = { kind: 'confirm', id: b.id, table: table, start: start, text: confirmMsg(b, table, start || b.starts_at) };
    render();
  }
  function decideModal() {
    var d = ST.decide, yes = d.kind === 'confirm', b = ST.requests.filter(function (x) { return x.id === d.id; })[0];
    if (!b) return '';
    var title = yes ? 'Confirm request' : 'Decline request';
    return '<div class="scrim share-scrim" data-act="decide-close"></div><aside class="drawer share decide" role="dialog" aria-label="' + title + '">' +
      '<div class="head"><span class="label">' + title + ' · ' + esc(b.guest_name) + '</span><button class="mini" type="button" data-act="decide-close">Cancel</button></div>' +
      (yes ? '<p class="note">This message appears on the guest’s booking page (their booking link and My bookings). Change it as you like, or clear it to send nothing. After confirming you can also send it by LINE.</p>'
        : '<p class="note">The guest’s booking page will say:</p><p class="auto">' + esc(declineLine(b)) + '</p><p class="note">Add a note if you like, for example another day or time you can offer.</p>') +
      '<textarea id="decide-text" class="share-text" rows="6" maxlength="1000" aria-label="Message to the guest"' + (yes ? '' : ' placeholder="Note for the guest (optional)"') + '>' + esc(d.text) + '</textarea>' +
      '<div class="row share-acts"><button class="mini ' + (yes ? 'primary' : 'danger') + '" type="button" data-act="decide-send"' + (d.busy ? ' disabled' : '') + '>' +
      (d.busy ? (yes ? 'Confirming…' : 'Declining…') : yes ? 'Confirm' : 'Decline') + '</button></div></aside>';
  }
  function decideSend() {
    var d = ST.decide; if (!d || d.busy) return;
    var yes = d.kind === 'confirm', b = ST.requests.filter(function (x) { return x.id === d.id; })[0] || {};
    var el = document.getElementById('decide-text'), text = String(el ? el.value : d.text || '').trim(), msgFailed = false;
    var msg = text ? { guest_message: text, guest_message_at: new Date().toISOString() } : {};
    d.busy = true; render();
    var work = yes
      ? rpc('booking_confirm_request', { p_id: d.id, p_table_id: d.table, p_starts_at: d.start, p_ends_at: null }).then(function () {
          // the booking is confirmed by now; a failed message must not leave the box open to confirm twice
          return text ? q(sb.from('booking_bookings').update(msg).eq('id', d.id)).then(null, function () { msgFailed = true; }) : null;
        })
      : q(sb.from('booking_bookings').update(Object.assign({ status: 'declined' }, msg)).eq('id', d.id));
    work.then(function () {
      ST.decide = null;
      toast(msgFailed ? 'Confirmed, but the message couldn’t be posted. Send it by LINE or phone.' : yes ? (text ? 'Confirmed. The message is on the guest’s booking page.' : 'Confirmed.')
        : 'Declined. The guest sees it on their booking page.', msgFailed);
      var share = yes ? text : declineLine(b) + (text ? '\n' + text : '');
      ST.share = share ? { title: 'Message to guest', text: share } : null;
      return loadRequests(true).then(render);
    }, function (e) {
      d.busy = false;
      toast(e && e.code === '23P01' ? 'That table is already booked at this time. Pick another.' : esc(errMsg(e)), true); render();
    });
  }

  // ---------- add ----------
  function viewAdd() {
    var tbl = ST.tables.filter(function (t) { return t.active; }), pf = ST.prefill || {}, area = pf.area || 'table';
    return '<section class="panel"><h2>Add booking</h2>' +
      (pf.table ? '<p class="note" style="padding-top:0">' + esc(tableName(pf.table)) + ' at ' + esc(pf.time) + '. Add the guest and check the details.</p>'
        : ST.prefill ? '<p class="note" style="padding-top:0">From the chat with ' + esc(pf.name || 'the guest') + '. Check the date, time and guests, then add.</p>' : '') +
      '<form id="add-form" novalidate><div class="grid3">' +
      '<label class="field"><span>Date</span><input id="n-date" type="date" value="' + (pf.date || ST.date) + '" required></label>' +
      '<label class="field"><span>Time</span><input id="n-time" type="time" step="900" value="' + (pf.time || '19:00') + '" required></label>' +
      '<label class="field"><span>Guests</span><input id="n-party" type="number" min="1" max="500" value="' + (pf.party || 2) + '" required></label>' +
      '<label class="field"><span>Area</span><select id="n-area">' + AREAS.filter(function (a) { return tbl.some(function (t) { return t.area === a; }); }).map(function (a) {
        return '<option value="' + a + '"' + (a === area ? ' selected' : '') + '>' + AREA_NAME[a] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Table</span><select id="n-table"><option value="">Any free table</option>' + tbl.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === pf.table ? ' selected' : '') + '>' + esc(t.name) + ' (' + t.min_seats + '–' + t.max_seats + ')</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>How</span><select id="n-source"><option value="phone">Phone / message</option><option value="walk_in">Walk-in (seat now)</option><option value="staff">Other</option></select></label>' +
      '<label class="field"><span>Name</span><input id="n-name" required maxlength="100" value="' + esc(pf.name || '') + '"></label>' +
      '<label class="field"><span>Phone</span><input id="n-phone" type="tel" maxlength="30" value="' + esc(pf.phone || '') + '"></label>' +
      '<label class="field"><span>Email</span><input id="n-email" type="email" maxlength="200"></label>' + sheetFields('n', {}) + '</div>' +
      '<label class="field" style="margin-top:14px"><span>Notes</span><textarea id="n-notes" maxlength="1000">' + esc(pf.notes || '') + '</textarea></label>' +
      '<div class="row" style="margin-top:6px"><button class="btn" id="n-save" type="submit" style="width:auto;flex:1">Add booking</button>' +
      '<button class="btn ghost" type="button" data-act="walkin" style="width:auto;flex:1">Walk-in now</button></div></form></section>';
  }
  function saveNew() {
    var g = function (id) { return document.getElementById(id).value; };
    var name = g('n-name').trim(); if (!name) { toast('Add the guest’s name.', true); return; }
    var sheet = sheetValues('n'); if (!sheet) return;
    var extra = sheet.min_spend != null || sheet.ae || sheet.guest_type !== 'guest';
    rpc('booking_staff_create', {
      p_venue: ST.venueId, p_starts_at: isoService(g('n-date'), g('n-time')), p_party: parseInt(g('n-party'), 10) || 1,
      p_area: g('n-area'), p_table_id: g('n-table') || null, p_name: name, p_phone: g('n-phone'), p_email: g('n-email'),
      p_notes: g('n-notes'), p_source: g('n-source'), p_minutes: null
    }).then(function (id) {
      return extra && id ? q(sb.from('booking_bookings').update(sheet).eq('id', id)) : null;
    }).then(function () {
      toast('Booking added.'); ST.date = g('n-date'); ST.prefill = null; ST.tab = 'today'; loadTab();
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
    return '<section class="panel"><h2>Blocked tables</h2><p class="note" style="padding-top:0">Close tables, a time, or the whole venue (events, private hire, repairs, a walk-in party). Guests can’t book blocked tables online. ' +
      'You can also block from the Day page: tap a table name, or <b>Block tables</b>.</p>' + blockForm([]) +
      '<h3>Coming up</h3>' + (ST.blocks.length ? '<div class="scroll-x"><table class="list"><thead><tr><th>When</th><th>What</th><th>Reason</th><th></th></tr></thead><tbody>' +
        ST.blocks.map(function (k) {
          return '<tr><td>' + esc(shortDate(k.starts_at) + ' ' + hm(k.starts_at) + ' – ' + (serviceDateOf(k.ends_at) !== serviceDateOf(k.starts_at) ? shortDate(k.ends_at) + ' ' : '') + hm(k.ends_at)) + '</td><td>' +
            esc(k.table_id ? tableName(k.table_id) : 'Whole venue') + '</td><td>' + esc(k.reason || '') + '</td><td><button class="mini danger" type="button" data-unblock="' + esc(k.id) + '">Remove</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="note">No blocks.</p>') + '</section>';
  }
  // Default times: from now (today) or opening time, until closing time.
  function blockDefaults() {
    var h = ST.hours.filter(function (x) { return x.weekday === weekday(ST.date); })[0];
    var open = h && !h.closed ? h.open_time.slice(0, 5) : '17:00', close = h && !h.closed ? h.close_time.slice(0, 5) : '00:00', from = open;
    if (ST.date === serviceToday()) {
      var n = hm(new Date(Date.now() + 15 * 6e4 - 1).toISOString()).split(':'), m = Math.floor(+n[1] / 15) * 15;
      var nowT = n[0] + ':' + (m < 10 ? '0' : '') + m, rel = function (t) { return t < '06:00' ? '3' + t : t; };
      if (rel(nowT) > rel(open)) from = nowT;
    }
    return { date: ST.date, from: from, to: close };
  }
  // Pick several tables at once, or the whole venue.
  function blockForm(pre) {
    var d = blockDefaults(), tbl = ST.tables.filter(function (t) { return t.active; });
    var groups = tableGroups(tbl).map(function (grp) {
      var ts = grp.tables;
      return '<div class="k-area"><span class="label">' + esc(grp.label) + '</span><div class="k-tables">' + ts.map(function (t) {
        return '<label class="k-t"><input type="checkbox" class="k-tb" value="' + esc(t.id) + '"' + (pre.indexOf(t.id) >= 0 ? ' checked' : '') + '><span>' + esc(t.name) + '</span></label>';
      }).join('') + '</div></div>';
    }).join('');
    return '<form id="block-form" novalidate><div class="grid3">' +
      '<label class="field"><span>Date</span><input id="k-date" type="date" value="' + d.date + '" required></label>' +
      '<label class="field"><span>From</span><input id="k-from" type="time" step="900" value="' + d.from + '"></label>' +
      '<label class="field"><span>To</span><input id="k-to" type="time" step="900" value="' + d.to + '"></label></div>' +
      '<div class="k-pick"><label class="check"><input type="checkbox" id="k-all"><span>Whole venue (nobody can book online)</span></label>' + groups + '</div>' +
      '<label class="field" style="margin-top:12px"><span>Reason (staff only)</span><input id="k-reason" maxlength="200" placeholder="Private event"></label>' +
      '<label class="check" style="margin-top:12px"><input type="checkbox" id="k-day"><span>Whole day (06:00 to 06:00)</span></label>' +
      '<button class="btn" type="submit">Block</button></form>';
  }
  function saveBlock() {
    var g = function (id) { return document.getElementById(id); };
    var d = g('k-date').value, whole = g('k-day').checked, from = whole ? '06:00' : g('k-from').value, to = whole ? '06:00' : g('k-to').value;
    if (!d || !from || !to) return toast('Pick a date and times.', true);
    var s = isoService(d, from), e = whole ? isoAt(addDays(d, 1), '06:00') : isoService(d, to);
    if (new Date(e) <= new Date(s)) return toast('“To” must be after “From”.', true);
    var ids = g('k-all').checked ? [null] : Array.prototype.map.call(app.querySelectorAll('.k-tb:checked'), function (x) { return x.value; });
    if (!ids.length) return toast('Tick the tables to block, or Whole venue.', true);
    var reason = g('k-reason').value.trim() || null;
    q(sb.from('booking_blocks').insert(ids.map(function (id) { return { venue_id: ST.venueId, table_id: id, starts_at: s, ends_at: e, reason: reason }; })))
      .then(function () {
        ST.blockDrawer = null;
        toast(ids[0] === null ? 'Whole venue blocked.' : 'Blocked ' + ids.map(tableName).join(', ') + '.');
        loadTab();
      }, function (er) { toast(esc(errMsg(er)), true); });
  }
  function blockLabel(k) { return (k.table_id ? tableName(k.table_id) : 'Whole venue') + ' ' + hm(k.starts_at) + '–' + hm(k.ends_at) + (k.reason ? ' · ' + k.reason : ''); }
  function removeBlock(id) {
    var k = ST.blocks.filter(function (x) { return x.id === id; })[0];
    if (k && !window.confirm('Remove this block?\n' + blockLabel(k))) return;
    q(sb.from('booking_blocks').delete().eq('id', id)).then(function () { toast('Block removed.'); loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
  }
  function blockDrawerHtml() {
    return '<div class="scrim" data-act="block-close"></div><aside class="drawer" role="dialog" aria-label="Block tables">' +
      '<div class="head"><span class="label">Block tables · ' + esc(dayShort(ST.date)) + '</span><button class="mini" type="button" data-act="block-close">Close</button></div>' +
      '<h2>Block tables</h2><p class="note" style="padding-top:0">Guests can’t book these tables online at these times. Bookings you add here still work.</p>' +
      blockForm(ST.blockDrawer.tables) + '</aside>';
  }

  // ---------- settings ----------
  function viewSettings() {
    var s = ST.settings || {}, v = venue();
    var num = function (k, label, min, max, step) { return '<label class="field"><span>' + label + '</span><input type="number" data-set="' + k + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + esc(s[k]) + '"></label>'; };
    var txt = function (k, label) { return '<label class="field"><span>' + label + '</span><input data-set="' + k + '" value="' + esc(s[k] || '') + '"></label>'; };
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var guestUrl = location.origin + ((CFG.pages && CFG.pages[v.id]) || '/book/?venue=' + encodeURIComponent(v.id));
    return '<section class="panel"><h2>Booking settings · ' + esc(v.name) + '</h2>' +
      '<p class="note" style="padding-top:0">Guest booking page: <a href="' + esc(guestUrl) + '" target="_blank" rel="noopener">' + esc(guestUrl) + '</a>' +
      (s.testing && !s.enabled ? ' · <b>Test mode</b>: it opens only for staff signed in to this site in the same browser.' : '') + '</p>' +
      '<div class="section"><h3>Venue</h3><form id="set-form" novalidate><div class="grid2">' +
      '<label class="check" style="grid-column:1/-1"><input type="checkbox" data-set="enabled"' + (s.enabled ? ' checked' : '') + '><span>Online booking is on (guests can book)</span></label>' +
      '<label class="check" style="grid-column:1/-1"><input type="checkbox" data-set="testing"' + (s.testing ? ' checked' : '') + '><span>Test mode while booking is off: staff signed in here can open the guest page and book, guests can’t</span></label>' +
      '<label class="check" style="grid-column:1/-1"><input type="checkbox" data-set="guest_changes"' + (s.guest_changes !== false ? ' checked' : '') + '><span>Guests can change or cancel their booking online (turn off for clubs: guests are asked to contact you)</span></label>' +
      txt('display_name', 'Name shown to guests') + txt('tagline', 'Tagline (English)') + txt('tagline_th', 'Tagline (Thai)') +
      txt('location_note', 'Where (shown to guests)') + txt('map_url', 'Map link') + txt('contact_note', 'How guests contact you') + txt('contact_url', 'Contact link') +
      txt('instagram', 'Instagram (shown to guests, e.g. hone.bangkok)') + txt('phone', 'Phone (shown to guests)') + '</div>' +
      '<h3>Rules</h3><div class="grid3">' + num('slot_minutes', 'Time steps (minutes)', 10, 60, 5) + num('duration_small', 'Table time, small party (min)', 30, 600, 15) +
      num('duration_large', 'Table time, large party (min)', 30, 600, 15) + num('large_party_from', '“Large party” from (guests)', 2, 50) +
      num('max_online_party', 'Largest party online', 1, 50) + num('last_seating_before_close', 'Last booking before close (min)', 0, 600, 15) +
      num('book_ahead_days', 'Book up to (days ahead)', 1, 365) + num('cutoff_minutes', 'Online closes before (min)', 0, 2880, 15) +
      num('cancel_cutoff_minutes', 'Guest can cancel until (min before)', 0, 10080, 15) + num('late_hold_minutes', 'Hold table for late guests (min)', 0, 120, 5) +
      '<label class="field"><span>Hold tables until (optional, e.g. 23:00; replaces the minutes above)</span><input type="time" step="900" data-set="hold_until" value="' + esc((s.hold_until || '').slice(0, 5)) + '"></label>' + '</div>' +
      '<h3>Club requests with a deposit</h3><div class="grid3">' +
      '<label class="check" style="grid-column:1/-1"><input type="checkbox" data-set="deposit_requests"' + (s.deposit_requests ? ' checked' : '') + '><span>Guests send a request and pay a deposit (Thai QR or card); staff approve</span></label>' +
      num('pay_minutes', 'Minutes to pay (table held)', 5, 1440, 5) +
      '<label class="field"><span>PromptPay ID (phone or tax ID, for the QR)</span><input data-set="promptpay_id" inputmode="numeric" maxlength="15" value="' + esc(s.promptpay_id || '') + '"></label>' +
      '<label class="field"><span>PromptPay account name</span><input data-set="promptpay_name" maxlength="120" value="' + esc(s.promptpay_name || '') + '"></label>' +
      '<label class="field" style="grid-column:1/-1"><span>Conditions (English, one per line; the arrive-by time is added first)</span><textarea data-set="conditions" rows="6" maxlength="4000">' + esc(s.conditions || '') + '</textarea></label>' +
      '<label class="field" style="grid-column:1/-1"><span>Conditions (Thai, one per line)</span><textarea data-set="conditions_th" rows="6" maxlength="4000">' + esc(s.conditions_th || '') + '</textarea></label>' +
      '</div>' +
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
      alertsSection() + '</section>';
  }
  function roleSelect() {
    return '<select id="inv-role" style="width:auto"><option value="host">Host (bookings + messages)</option>' +
      (role() === 'admin' ? '<option value="manager">Admin (also settings + invite codes)</option>' : '') + '</select>';
  }
  // A venue admin's own staff (the owner has every venue in viewStaffAdmin).
  function viewTeam() {
    var v = venue();
    return '<section class="panel"><h2>Staff accounts · ' + esc(v.name) + '</h2>' +
      '<p class="note" style="padding-top:0">Staff added here only see ' + esc(v.name) + '. The owner sees every venue.</p>' +
      '<div class="section"><h3>Staff</h3>' + staffList() +
      '<div class="row" style="margin-top:14px">' + roleSelect() +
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
      return '<tr><td>' + esc(s.email || '—') + (me ? ' <small class="dim">(you)</small>' : '') + '</td><td>' + esc(ROLE_NAME[s.role] || s.role) + '</td><td>' + (s.active ? 'Active' : 'Removed') + '</td><td>' +
        (me || (s.role !== 'host' && role() !== 'admin') ? '' : '<button class="mini' + (s.active ? ' danger' : '') + '" type="button" data-staff="' + esc(s.id) + '" data-active="' + (!s.active) + '">' + (s.active ? 'Remove' : 'Restore') + '</button>') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function inviteBox() {
    var html = '';
    if (ST.newCode) html += '<div class="card" style="margin-top:14px"><span class="label">New invite code</span><div class="code">' + esc(ST.newCode) + '</div>' +
      '<p class="note" style="padding:0">Send this code to the person. They open ' + esc(location.origin) + '/book/staff/, create an account with their own email and password, then enter the code. It works once, for 7 days.</p></div>';
    if (ST.invites.length) html += '<p class="label" style="margin-top:16px">Unused codes</p><p class="dim">' + ST.invites.map(function (i) {
      return esc(i.code) + ' (' + esc(ROLE_NAME[i.role] || i.role) + ', until ' + esc(shortDate(i.expires_at)) + ')'; }).join(' · ') + '</p>';
    return html;
  }
  function saveSettings() {
    var patch = {};
    app.querySelectorAll('[data-set]').forEach(function (el) {
      var k = el.getAttribute('data-set');
      patch[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseInt(el.value, 10) : (el.value.trim() || null);
    });
    if (patch.promptpay_id) patch.promptpay_id = patch.promptpay_id.replace(/\D/g, '');
    if (patch.instagram) patch.instagram = patch.instagram.replace(/^@|^https?:\/\/(www\.)?instagram\.com\/|\/.*$/g, '').replace(/\/$/, '');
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

  // ---------- owner: venues and staff ----------
  // Owner: every venue, shown or hidden, with booking and chat status. Hours, tables and rules live in each venue's Settings.
  // online booking: Off / Test (staff signed in can book, guests can't) / On (guests can book)
  function bookingModeCell(id, s) {
    if (!s) return '<span class="cell-state">Not set up</span><button class="mini primary" type="button" data-enable="' + esc(id) + '" data-on="false">Set up</button>';
    var mode = s.enabled ? 'on' : s.testing ? 'test' : 'off';
    var btn = function (m, label, cls) { return '<button class="mini' + (cls ? ' ' + cls : '') + '" type="button" data-bmode="' + esc(id) + '" data-mode="' + m + '">' + label + '</button>'; };
    return '<span class="cell-state">' + { on: 'On', test: 'Test (staff only)', off: 'Off' }[mode] + '</span><div class="row">' +
      (mode !== 'test' ? btn('test', 'Test', '') : '') + (mode !== 'on' ? btn('on', 'Switch on', 'primary') : '') + (mode !== 'off' ? btn('off', 'Switch off', 'danger') : '') + '</div>';
  }
  function viewVenues() {
    var setOf = function (id) { return ST.allSettings.filter(function (s) { return s.venue_id === id; })[0]; };
    var chans = function (id) {
      return ST.allAccounts.filter(function (a) { return a.venue_id === id && a.active; }).map(function (a) { return CH_NAME[a.channel] || a.channel; });
    };
    var maxSort = ST.allVenues.reduce(function (n, v) { return Math.max(n, v.sort_order || 0); }, 0);
    return '<section class="panel"><h2>Venues</h2><p class="note" style="padding-top:0">Add venues, choose which ones show on the staff site and switch online booking on. <b>Test</b> lets staff signed in here try the guest page before guests can. ' +
      'Opening hours, tables and booking rules are set in each venue’s Settings.</p>' +
      '<div class="scroll-x"><table class="list venues-table"><thead><tr><th>Venue</th><th>Staff site</th><th>Online booking</th><th>Chats connected</th><th></th></tr></thead><tbody>' +
      ST.allVenues.map(function (v) {
        var s = setOf(v.id), ch = chans(v.id);
        return '<tr data-vrow="' + esc(v.id) + '"><td><input class="v-name" value="' + esc(v.name) + '" maxlength="60" aria-label="Name of ' + esc(v.name) + '">' +
          '<small class="dim">' + esc(v.id) + '</small></td>' +
          '<td><span class="cell-state">' + (v.active ? 'Shown' : 'Hidden') + '</span><button class="mini' + (v.active ? '' : ' primary') + '" type="button" data-vshow="' + esc(v.id) + '" data-on="' + (!v.active) + '">' + (v.active ? 'Hide' : 'Show') + '</button></td>' +
          '<td>' + bookingModeCell(v.id, s) + '</td>' +
          '<td>' + (ch.length ? esc(ch.join(', ')) : '<span class="dim">None yet</span>') + '</td>' +
          '<td><div class="row"><button class="mini" type="button" data-vsave="' + esc(v.id) + '">Save name</button>' +
          (v.active ? '<button class="mini" type="button" data-goto="' + esc(v.id) + '">Settings</button>' : '') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="section"><h3>Add a venue</h3><form id="venue-form" novalidate><div class="grid3">' +
      '<label class="field"><span>Name</span><input id="nv-name" maxlength="60" required></label>' +
      '<label class="field"><span>Short id (a–z, 0–9, dashes)</span><input id="nv-id" maxlength="40" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="made from the name"></label>' +
      '<label class="field"><span>Order in lists</span><input id="nv-sort" type="number" value="' + (maxSort + 10) + '"></label></div>' +
      '<label class="check" style="margin-top:12px"><input type="checkbox" id="nv-book" checked><span>Set up online booking now (then add opening hours and tables in Settings)</span></label>' +
      '<button class="btn" type="submit">Add venue</button></form></div>' +
      '<div class="section"><h3>LINE guest form</h3><p class="note" style="padding-top:0">Guests fill in their name, phone, email, birthday, nationality and preferences inside LINE, ' +
      'from the bot’s “My details” button or a link staff send. One form serves every venue. Set it up once with a LINE Login channel and a LIFF app (see the setup guide), then enter both here.</p>' +
      '<div class="grid2"><label class="field"><span>LIFF ID</span><input id="as-liff" value="' + esc(ST.app.line_liff_id || '') + '" placeholder="1234567890-AbCdEfGh" autocapitalize="off" autocomplete="off" spellcheck="false"></label>' +
      '<label class="field"><span>LINE Login channel ID</span><input id="as-login" value="' + esc(ST.app.line_login_channel_id || '') + '" inputmode="numeric" placeholder="1234567890" autocomplete="off"></label></div>' +
      '<p class="note">' + (ST.app.line_liff_id && ST.app.line_login_channel_id ? 'Form is on. Link for a venue: ' + esc(formLink('<venue>')).replace(/%3Cvenue%3E/, '&lt;venue id&gt;') : 'Form is off until both are filled in.') + '</p>' +
      '<button class="btn" type="button" data-act="as-save">Save guest form settings</button></div></section>';
  }
  function saveAppSettings() {
    var liff = document.getElementById('as-liff').value.trim(), login = document.getElementById('as-login').value.trim();
    if (liff && !/^\d{6,}-[A-Za-z0-9]+$/.test(liff)) return toast('The LIFF ID looks like 1234567890-AbCdEfGh.', true);
    if (login && !/^\d{6,}$/.test(login)) return toast('The channel ID is a number, like 1234567890.', true);
    q(sb.from('app_settings').upsert([
      { key: 'line_liff_id', value: liff || null, updated_at: new Date().toISOString() },
      { key: 'line_login_channel_id', value: login || null, updated_at: new Date().toISOString() }
    ], { onConflict: 'key' })).then(function () { toast('Saved.'); loadTab(); }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function slugify(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
  function reloadMe() { return rpc('booking_me').then(function (me) { ST.me = me; }); }
  function addVenue() {
    var name = document.getElementById('nv-name').value.trim(), id = slugify(document.getElementById('nv-id').value || name);
    var sort = parseInt(document.getElementById('nv-sort').value, 10) || 0, book = document.getElementById('nv-book').checked;
    if (!name) return toast('Add the venue’s name.', true);
    if (!/^[a-z0-9-]{2,40}$/.test(id)) return toast('Short id needs 2–40 letters, numbers or dashes.', true);
    q(sb.from('inbox_venues').insert({ id: id, name: name, sort_order: sort, active: true })).then(function () {
      return book ? rpc('booking_enable_venue', { p_venue: id, p_enabled: false }) : null;
    }).then(reloadMe).then(function () {
      toast(esc(name) + ' added.' + (book ? ' Set its opening hours and tables, then switch booking on.' : ''));
      ST.venueId = id; ST.tab = book ? 'settings' : 'messages'; ST.inboxVenue = null; loadVenue();
    }, function (e) { toast(esc(e && e.code === '23505' ? 'That short id is already used.' : errMsg(e)), true); });
  }
  function setVenueShown(id, on) {
    q(sb.from('inbox_venues').update({ active: on }).eq('id', id)).then(reloadMe).then(function () {
      toast(on ? 'Shown on the staff site.' : 'Hidden from the staff site.');
      if (!on && ST.venueId === id && ST.me.venues.length) { ST.venueId = ST.me.venues[0].id; ST.inboxVenue = null; }
      loadTab();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function saveVenueName(id) {
    var row = app.querySelector('tr[data-vrow="' + id + '"]'), name = row ? row.querySelector('.v-name').value.trim() : '';
    if (!name) return toast('Add a name.', true);
    q(sb.from('inbox_venues').update({ name: name }).eq('id', id)).then(reloadMe).then(function () { toast('Saved.'); loadTab(); },
      function (e) { toast(esc(errMsg(e)), true); });
  }

  // Owner: everyone's access, across venues. One choice = venue + role; admins cover every venue.
  // Names people see. The database keeps host / manager / admin: a venue's 'manager' is shown as Admin, the all-venues 'admin' as Owner.
  var ROLE_NAME = { host: 'Host', manager: 'Admin', admin: 'Owner', accounts: 'Accounts' };
  var STAFF_ERR = {
    invalid_email: 'Check the email address.', password_needed: 'This email has no account yet. Add a temporary password (8+ characters).',
    weak_password: 'Use a password of at least 8 characters.', not_yourself: 'You can’t change your own access here.',
    already_there: 'This person is already linked to that venue.', workspace_user: 'This person also uses BLVD Workspace, so their password is changed there.',
    guest_account: 'This email belongs to a guest account. Use another email for staff.', other_account: 'This person also uses other parts of the system. They can use “Forgot password” on the sign-in page.',
    forbidden: 'Only the owner can do that.', not_signed_in: 'Please sign in again.', invalid_input: 'Please check the details.'
  };
  // Accounts staff live in etax_access, not booking_staff: they see e-Tax requests and nothing else.
  function accessOptions(sel, adding) {
    var opts = '<option value="admin|"' + (sel === 'admin|' ? ' selected' : '') + '>All venues · Owner</option>';
    ST.allVenues.forEach(function (v) {
      ['manager', 'host'].forEach(function (r) {
        var val = r + '|' + v.id;
        opts += '<option value="' + esc(val) + '"' + (sel === val ? ' selected' : '') + '>' + esc(v.name) + ' · ' + ROLE_NAME[r] + (v.active ? '' : ' (hidden)') + '</option>';
      });
    });
    if (adding) ST.etaxVenues.forEach(function (v) { opts += '<option value="accounts|' + esc(v.id) + '">' + esc(v.name) + ' · Accounts (e-Tax requests only)</option>'; });
    return opts;
  }
  function viewStaffAdmin() {
    var vname = function (id) { var v = ST.allVenues.filter(function (x) { return x.id === id; })[0]; return v ? v.name : id; };
    var rows = ST.allStaff.concat(ST.allEtax.map(function (x) { return { id: x.id, user_id: x.user_id, email: x.email, venue_id: x.venue_id, role: 'accounts', active: x.active }; })).sort(function (a, b) {
      return (a.venue_id ? vname(a.venue_id) : '').localeCompare(b.venue_id ? vname(b.venue_id) : '') || String(a.email).localeCompare(String(b.email));
    });
    var table = !rows.length ? '<p class="note">No staff yet.</p>' :
      '<div class="scroll-x"><table class="list staff-table"><thead><tr><th>Email</th><th>Venue and role</th><th>Status</th><th></th></tr></thead><tbody>' +
      rows.map(function (s) {
        var me = ST.me && s.user_id === ST.me.user_id, val = s.role + '|' + (s.venue_id || '');
        return '<tr data-strow="' + esc(s.id) + '"' + (s.active ? '' : ' class="cancelled"') + '><td>' + esc(s.email || '—') + (me ? ' <small class="dim">(you)</small>' : '') + '</td>' +
          '<td>' + (me || s.role === 'accounts' ? esc((s.venue_id ? vname(s.venue_id) : 'All venues') + ' · ' + ROLE_NAME[s.role]) : '<select class="st-access" aria-label="Venue and role">' + accessOptions(val) + '</select>') + '</td>' +
          '<td>' + (s.active ? 'Active' : 'Removed') + '</td><td><div class="row">' + (me ? '' :
            (s.role === 'accounts' ? '' : '<button class="mini" type="button" data-stsave="' + esc(s.id) + '">Save</button>') +
            '<button class="mini' + (s.active ? ' danger' : '') + '" type="button" data-' + (s.role === 'accounts' ? 'accset' : 'staff') + '="' + esc(s.id) + '" data-active="' + (!s.active) + '">' + (s.active ? 'Remove' : 'Restore') + '</button>' +
            (s.role !== 'admin' ? '<button class="mini" type="button" data-stpw="' + esc(s.id) + '">New password</button>' : '')) + '</div></td></tr>' +
          (ST.pwFor === s.id ? '<tr class="pw-row"><td colspan="4"><div class="row"><input type="text" id="st-pw" autocomplete="off" placeholder="New temporary password (8+ characters)" style="width:auto;flex:1;min-height:44px">' +
            '<button class="mini primary" type="button" data-stpwsave="' + esc(s.id) + '">Set password</button><button class="mini" type="button" data-stpw="">Cancel</button></div></td></tr>' : '');
      }).join('') + '</tbody></table></div>';
    return '<section class="panel"><h2>Staff accounts</h2><p class="note" style="padding-top:0">Link each person to their venue. Hosts handle bookings and messages. Admins also see e-Tax requests, change their venue’s settings and send invite codes for hosts. Accounts staff see and handle e-Tax requests only. Owners see every venue.</p>' +
      table + '<div class="section"><h3>Add staff</h3><form id="staff-form" novalidate><div class="grid3">' +
      '<label class="field"><span>Email</span><input id="ns-email" type="email" autocomplete="off" required maxlength="200"></label>' +
      '<label class="field"><span>Venue and role</span><select id="ns-access">' + accessOptions('host|' + (ST.venueId || ''), true) + '</select></label>' +
      '<label class="field"><span>Temporary password</span><input id="ns-pass" type="text" autocomplete="off" maxlength="72" placeholder="Only for a new account"></label></div>' +
      '<p class="note">New account: they sign in at ' + esc(location.origin) + '/book/staff/ with this email and the temporary password. Already has an account: leave the password empty.</p>' +
      '<div class="row"><button class="btn" type="submit" style="width:auto;flex:1">Add staff</button>' +
      '<button class="btn ghost" type="button" data-act="st-invite" style="width:auto;flex:1">Create invite code instead</button></div></form>' + inviteBox() + '</div></section>';
  }
  function callFn(name, body) {
    return sb.auth.getSession().then(function (r) {
      var token = r.data && r.data.session && r.data.session.access_token;
      return fetch(CFG.url + '/functions/v1/' + name, {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + token }, body: JSON.stringify(body)
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || j.ok === false) throw new Error(j.error || 'server_error');
        return j;
      });
    });
  }
  function splitAccess(val) { var p = String(val || '').split('|'); return { role: p[0], venue: p[1] || null }; }
  function addStaff() {
    var email = document.getElementById('ns-email').value.trim(), a = splitAccess(document.getElementById('ns-access').value);
    var pass = document.getElementById('ns-pass').value;
    if (!email) return toast('Add their email.', true);
    (a.role === 'accounts' ? callFn('etax-staff', { action: 'access_add', email: email, venue: a.venue, password: pass || undefined })
      : callFn('staff-admin', { action: 'add', email: email, role: a.role, venue_id: a.venue, password: pass || undefined })).then(function (j) {
      toast(j.created ? 'Account created. Send them the email and temporary password.' : 'Added. They sign in with their existing password.');
      loadTab();
    }, function (e) { toast(esc(STAFF_ERR[e.message] || errMsg(e)), true); });
  }
  function saveStaffRow(id) {
    var row = app.querySelector('tr[data-strow="' + id + '"]'), a = splitAccess(row.querySelector('.st-access').value);
    callFn('staff-admin', { action: 'update', id: id, role: a.role, venue_id: a.venue }).then(function () { toast('Saved.'); loadTab(); },
      function (e) { toast(esc(STAFF_ERR[e.message] || errMsg(e)), true); });
  }
  function setStaffPassword(id) {
    var pw = document.getElementById('st-pw').value;
    if (pw.length < 8) return toast(STAFF_ERR.weak_password, true);
    var acc = ST.allEtax.some(function (x) { return x.id === id; });
    callFn(acc ? 'etax-staff' : 'staff-admin', { action: acc ? 'access_password' : 'password', id: id, password: pw }).then(function () { ST.pwFor = null; toast('Password set. Send it to them.'); render(); },
      function (e) { toast(esc(STAFF_ERR[e.message] || errMsg(e)), true); });
  }

  // ---------- LINE alerts (Settings): the venue's LINE OA posts bookings into a staff LINE group ----------
  function alertsSection() {
    var v = venue(), line = ST.accounts.filter(function (a) { return a.channel === 'line'; })[0];
    var html = '<div class="section"><h3>LINE alerts</h3>';
    if (!line) return html + '<p class="note" style="padding-top:0">Connect ' + esc(v.name) + '’s LINE OA first (see the setup guide). Then booking alerts and a daily summary can go to your staff LINE group.</p></div>';
    if (!line.allow_push) {
      return html + '<p class="note" style="padding-top:0">Off: LINE free mode is on, and every alert would use the LINE OA monthly message quota. ' +
        'To post the day’s bookings to your staff LINE group for free, use <b>Share → Send in LINE</b> on the Day page. New bookings still pop up and beep on this page.</p></div>';
    }
    html += '<p class="note" style="padding-top:0">Add ' + esc(line.display_name || 'the venue’s LINE OA') + ' to your staff LINE group (invite it like a friend). The group then shows up here. ' +
      'Each alert uses the LINE OA monthly message quota, counted per group member.</p>';
    if (ST.alerts.length) html += '<div class="cards">' + ST.alerts.map(alertCard).join('') + '</div>';
    var used = ST.alerts.map(function (a) { return a.target_id; });
    var free = ST.lineGroups.filter(function (g) { return g.account_id === line.id && used.indexOf(g.external_user_id) < 0; });
    html += free.length ? '<div class="row" style="margin-top:14px"><select id="al-group" style="width:auto">' + free.map(function (g) {
        return '<option value="' + esc(g.external_user_id) + '">' + esc(g.display_name || 'LINE group') + '</option>'; }).join('') +
        '</select><button class="mini primary" type="button" data-act="al-add">Send alerts to this group</button></div>'
      : '<p class="note">' + (ST.alerts.length ? 'To add another group, invite the OA to it.' : 'No LINE group yet.') + ' If the OA was already in the group, send any message there, then open this tab again.</p>';
    return html + '</div>';
  }
  function alertCard(a) {
    var g = ST.lineGroups.filter(function (x) { return x.external_user_id === a.target_id; })[0];
    var chk = function (k, label) { return '<label class="check"><input type="checkbox" data-al="' + k + '"' + (a[k] ? ' checked' : '') + '><span>' + label + '</span></label>'; };
    return '<article class="card" data-alert="' + esc(a.id) + '"><div class="top"><span class="big">' + esc((g && g.display_name) || a.label || 'LINE group') + '</span>' +
      '<span class="label">' + (a.active ? 'On' : 'Off · the OA left') + '</span></div>' +
      chk('on_new', 'New bookings') + chk('on_request', 'New requests') + chk('on_change', 'Confirmed requests and changes') + chk('on_cancel', 'Cancellations, declines and no-shows') +
      '<label class="field"><span>Daily summary at (empty = off)</span><input type="time" step="900" data-al="summary_time" value="' + esc((a.summary_time || '').slice(0, 5)) + '"></label>' +
      '<div class="actions"><button class="mini primary" type="button" data-alsave>Save</button><button class="mini" type="button" data-altest>Send test</button>' +
      '<button class="mini" type="button" data-alnow>Send today’s summary</button><button class="mini danger" type="button" data-aldel>Remove</button></div></article>';
  }
  function addAlert() {
    var line = ST.accounts.filter(function (a) { return a.channel === 'line'; })[0], sel = document.getElementById('al-group');
    if (!line || !sel) return;
    var g = ST.lineGroups.filter(function (x) { return x.external_user_id === sel.value; })[0];
    q(sb.from('booking_alert_targets').insert({ venue_id: ST.venueId, account_id: line.id, target_id: sel.value, label: g && g.display_name, summary_time: '16:00' }))
      .then(function () { toast('Alerts on. Daily summary at 16:00 — change it below.'); loadTab(); }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function alertAction(card, what) {
    var id = card.getAttribute('data-alert');
    if (what === 'save') {
      var patch = {};
      card.querySelectorAll('[data-al]').forEach(function (el) { patch[el.getAttribute('data-al')] = el.type === 'checkbox' ? el.checked : (el.value || null); });
      return q(sb.from('booking_alert_targets').update(patch).eq('id', id)).then(function () { toast('Saved.'); loadTab(); }, function (e) { toast(esc(errMsg(e)), true); });
    }
    if (what === 'delete') return q(sb.from('booking_alert_targets').delete().eq('id', id)).then(function () { toast('Removed.'); loadTab(); }, function (e) { toast(esc(errMsg(e)), true); });
    callFn('booking-alerts', { kind: what === 'test' ? 'test' : 'summary_now', target_id: id }).then(function () { toast('Sent to LINE.'); },
      function (e) { toast(esc(e.message === 'forbidden' ? ERR.forbidden : e.message), true); });
  }

  // ---------- share: copy text, send in LINE, or any app on the phone ----------
  function dayShort(ymd) { return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(utcNoon(ymd)); }
  function venueLabel() { var v = venue(); return (ST.settings && ST.settings.display_name) || (v && v.name) || ''; }
  function dayText() {
    var list = ST.bookings.filter(function (b) { return ['confirmed', 'seated', 'finished', 'no_show'].indexOf(b.status) >= 0; });
    var covers = list.reduce(function (n, b) { return n + b.party_size; }, 0);
    var req = ST.requests.filter(function (b) { return serviceDateOf(b.starts_at) === ST.date; }).length;
    var lines = [venueLabel().toUpperCase() + ' · ' + dayShort(ST.date),
      list.length + (list.length === 1 ? ' booking' : ' bookings') + ' · ' + covers + ' covers' + (req ? ' · ' + req + (req === 1 ? ' request' : ' requests') + ' waiting' : ''), ''];
    list.forEach(function (b) {
      lines.push(hm(b.starts_at) + '  ' + b.guest_name + ' (' + b.party_size + ')' + (b.table_id ? ' · ' + tableName(b.table_id) : '') +
        (b.status !== 'confirmed' ? ' · ' + STATUS_NAME[b.status] : '') + (b.notes ? ' — ' + b.notes : ''));
    });
    if (!list.length) lines.push('No bookings yet.');
    return lines.join('\n');
  }
  // Nightly sheet by table, the way the team posts it in LINE: every table by zone, free ones left blank.
  var SHEET_LINE = '------------------------------';
  function kAmount(n) { return n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(n); }
  function sheetLabel(b) {
    var ts = tablesOf(b).map(function (id) { return ST.tables.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean)
      .sort(function (x, y) { return (x.sort || 0) - (y.sort || 0); });
    var m = ts.map(function (t) { return /^(.*?)(\d+)$/.exec(t.name); });
    var run = ts.length > 1 && m.every(function (x, i) { return x && x[1] === m[0][1] && (!i || +x[2] === +m[i - 1][2] + 1); });
    return run ? m[0][1] + m[0][2] + '-' + m[m.length - 1][2] : ts.map(function (t) { return t.name; }).join('+');
  }
  function sheetLine(b) {
    var type = b.guest_type || 'guest', name = (b.guest_name || '').trim(), who;
    if (type === 'influencer') who = 'Influ ' + name;
    else if (type === 'model') who = 'model ' + name;
    else who = (type === 'guest' && !/^(k\s*['’.]|คุณ|p\s*['’.]|พี่)/i.test(name) ? 'K\'' : '') + name + ' ' + b.party_size + 'pax';
    var note = (b.staff_notes || b.notes || '').replace(/\s+/g, ' ').trim();
    return who + (b.min_spend ? '/' + kAmount(b.min_spend) : '') + (b.ae ? ' (AE ' + b.ae + ')' : '') + (note ? ' /' + note : '') +
      (b.status === 'seated' || b.status === 'finished' ? '✅' : b.status === 'no_show' ? '❌' : '');
  }
  function tableDayText() {
    var list = ST.bookings.filter(function (b) { return ['confirmed', 'seated', 'finished', 'no_show'].indexOf(b.status) >= 0; });
    var tables = ST.tables.filter(function (t) { return t.active; }), ids = tables.map(function (t) { return t.id; });
    var lead = {}, taken = {};
    list.forEach(function (b) {
      var mine = tables.filter(function (t) { return onTable(b, t.id); }); if (!mine.length) return;
      (lead[mine[0].id] = lead[mine[0].id] || []).push(b);
      mine.forEach(function (t) { taken[t.id] = true; });
    });
    var extra = tables.filter(function (t) { return /^ex(tra)?\s*\d+$/i.test(t.name); }).length;
    var d = ST.date.split('-'), pax = list.reduce(function (n, b) { return n + (b.status === 'no_show' ? 0 : b.party_size); }, 0);
    var lines = ['Date ' + d[2] + '/' + d[1] + '/' + d[0] + ' · ' + dayShort(ST.date).split(' ')[0], venueLabel(),
      'โต๊ะทั้งหมด ' + tables.length + ' โต๊ะ' + (extra ? ' (โต๊ะเสริม ' + extra + ')' : '') + ' · จองแล้ว ' + Object.keys(taken).length + ' โต๊ะ · ' + pax + ' pax', SHEET_LINE];
    tableGroups(tables).forEach(function (g) {
      lines.push('💥 ' + g.label + ' 💥');
      g.tables.forEach(function (t) {
        if (lead[t.id]) lead[t.id].forEach(function (b) { lines.push(sheetLabel(b) + ' : ' + sheetLine(b)); });
        else if (!taken[t.id]) lines.push(t.name + ' : ');
      });
      lines.push(SHEET_LINE);
    });
    var loose = list.filter(function (b) { return !tablesOf(b).some(function (id) { return ids.indexOf(id) >= 0; }); });
    if (loose.length) {
      lines.push('💥 ยังไม่มีโต๊ะ 💥');
      loose.forEach(function (b) { lines.push(hm(b.starts_at) + ' : ' + sheetLine(b)); });
      lines.push(SHEET_LINE);
    }
    var req = ST.requests.filter(function (b) { return serviceDateOf(b.starts_at) === ST.date; }).length;
    if (req) lines.push('รอยืนยัน ' + req + ' คำขอ');
    return lines.join('\n');
  }
  function requestsText() {
    var lines = [venueLabel().toUpperCase() + ' · requests waiting (' + ST.requests.length + ')', ''];
    ST.requests.forEach(function (b) {
      lines.push(shortDate(b.starts_at) + ' ' + hm(b.starts_at) + ' · ' + b.guest_name + ' (' + b.party_size + ')' + (b.area === 'private' ? ' · private room' : '') +
        ' · ' + b.phone + (b.notes ? ' — ' + b.notes : ''));
    });
    return lines.join('\n');
  }
  function bookingShareText(b) {
    var lines = [venueLabel().toUpperCase() + ' · booking ' + b.ref, shortDate(b.starts_at) + ' · ' + hm(b.starts_at) + '–' + hm(b.ends_at),
      b.guest_name + ' · ' + guests(b.party_size)];
    if (b.table_id) lines.push(tableName(b.table_id) + (b.area ? ' · ' + (AREA_NAME[b.area] || b.area) : ''));
    if (b.phone && b.phone !== 'walk-in') lines.push('Phone ' + b.phone);
    if (b.occasion) lines.push('Occasion: ' + b.occasion);
    if (b.notes) lines.push('Notes: ' + b.notes);
    lines.push('Status: ' + (STATUS_NAME[b.status] || b.status));
    return lines.join('\n');
  }
  function shareModal() {
    var s = ST.share;
    if (s.live && !s.edited) { s.title = 'Share · ' + dayShort(ST.date); s.text = s.mode === 'table' ? tableDayText() : dayText(); }
    return '<div class="scrim share-scrim" data-act="share-close"></div><aside class="drawer share" role="dialog" aria-label="' + esc(s.title) + '">' +
      '<div class="head"><span class="label">' + esc(s.title) + '</span><button class="mini" type="button" data-act="share-close">Close</button></div>' +
      (s.live ? '<div class="row share-acts"><div class="seg" role="group" aria-label="Summary">' +
        '<button type="button" data-act="share-mode" data-mode="table" aria-pressed="' + (s.mode === 'table') + '">By table</button>' +
        '<button type="button" data-act="share-mode" data-mode="time" aria-pressed="' + (s.mode !== 'table') + '">By time</button></div>' +
        (s.edited ? '<button class="mini" type="button" data-act="share-refresh">Refresh</button>' : '') + '</div>' : '') +
      '<textarea id="share-text" class="share-text" rows="14" aria-label="Text to share">' + esc(s.text) + '</textarea>' +
      '<div class="row share-acts"><button class="mini primary" type="button" data-act="share-copy">Copy text</button>' +
      '<button class="mini" type="button" data-act="share-line">Send in LINE</button>' +
      (navigator.share ? '<button class="mini" type="button" data-act="share-more">Other apps</button>' : '') + '</div>' +
      '<p class="note">' + (s.live ? (s.edited ? 'You edited the text, so it no longer updates. Refresh to start again from the latest bookings. ' :
        'Updates by itself when a booking changes. ') : '') + 'You can edit the text first. “Send in LINE” opens LINE so you can pick a chat or group.</p></aside>';
  }
  function shareText() { var t = document.getElementById('share-text'); return t ? t.value : (ST.share && ST.share.text) || ''; }
  function copyShare() {
    var text = shareText(), done = function () { toast('Copied.'); };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(done, fallback);
    fallback();
    function fallback() {
      var t = document.getElementById('share-text'); if (!t) return;
      t.focus(); t.select();
      try { document.execCommand('copy'); done(); } catch (x) { toast('Select the text and copy it.', true); }
    }
  }

  // ---------- messages: LINE OA, Facebook Messenger, Instagram, WhatsApp ----------
  // Chats arrive through the inbox webhooks; replies go out through the inbox-send function.
  var CH_NAME = { line: 'LINE', messenger: 'Messenger', instagram: 'Instagram', whatsapp: 'WhatsApp' };
  var CONV_COLS = 'id,account_id,channel,external_user_id,display_name,avatar_url,status,last_message_at,last_message_preview,last_inbound_at,unread_count,guest_id';
  var MSG_COLS = 'id,conversation_id,direction,type,text,media_path,media_url,status,error,sent_by,created_at,bot_kind';
  var BOT_NAME = { faq: 'bot', fallback: 'bot · no match', greeting: 'bot · welcome' };
  var OA_CHAT = 'https://chat.line.biz/';
  var FREE_MS = 50e3; // LINE's reply token lasts about a minute; keep a margin
  var MSTATUS = { sending: 'Sending…', sent: 'Sent', delivered: 'Delivered', read: 'Read', failed: 'Not sent' };

  function loadInbox() {
    var v = ST.venueId;
    return Promise.all([
      q(sb.from('inbox_channel_accounts').select('id,channel,display_name,allow_push').eq('venue_id', v).eq('active', true)),
      q(sb.from('inbox_conversations').select(CONV_COLS).eq('venue_id', v).order('last_message_at', { ascending: false, nullsFirst: false }).limit(300))
    ]).then(function (r) {
      if (v !== ST.venueId) return;
      ST.accounts = r[0] || []; ST.convs = r[1] || [];
    }, function () { ST.accounts = []; ST.convs = []; });
  }
  function conv(id) { return ST.convs.filter(function (c) { return c.id === id; })[0] || null; }
  // LINE groups the OA was added to (staff alert groups) are not guest chats
  function isGroup(c) { return c.channel === 'line' && /^[CR]/.test(String(c.external_user_id || '')); }
  function unreadTotal() { return ST.convs.reduce(function (n, c) { return n + (isGroup(c) ? 0 : (c.unread_count || 0)); }, 0); }
  function guestName(c) { return (c && c.display_name) || (c && c.channel === 'whatsapp' ? '+' + c.external_user_id : 'Guest'); }
  function chTag(ch) { return '<span class="ch ch-' + esc(ch) + '">' + esc(CH_NAME[ch] || ch) + '</span>'; }
  function whenShort(iso) {
    if (!iso) return '';
    var d = ymdOf(new Date(iso)), today = ymdOf(new Date());
    if (d === today) return hm(iso);
    if (d === addDays(today, -1)) return 'Yesterday';
    if ((utcNoon(today) - utcNoon(d)) / 864e5 < 7) return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' }).format(new Date(iso));
    return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(iso));
  }
  function initials(s) {
    return String(s || '').replace(/^\+/, '').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase() || '?';
  }
  function avatar(c) {
    return '<span class="av" aria-hidden="true">' + esc(initials(guestName(c))) +
      (c.avatar_url ? '<img src="' + esc(c.avatar_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</span>';
  }
  // text is already escaped; links become clickable
  function linkify(s) { return s.replace(/https?:\/\/[^\s<]+/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'; }); }
  function leftTxt(ms) { var h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return h ? h + ' h ' + m + ' min' : m + ' min'; }

  // What each app allows for a reply right now.
  function replyWindow(c) {
    var since = c.last_inbound_at ? Date.now() - new Date(c.last_inbound_at).getTime() : Infinity, H = 36e5;
    if (c.channel === 'whatsapp') {
      if (since <= 24 * H) return { note: 'WhatsApp reply window: ' + leftTxt(24 * H - since) + ' left.' };
      return { block: true, note: 'More than 24 hours since the guest last wrote. WhatsApp only allows an approved template message now, so wait for the guest to write again.' };
    }
    if (c.channel === 'messenger' || c.channel === 'instagram') {
      if (since <= 24 * H) return { note: '' };
      if (since <= 7 * 24 * H) return { note: 'More than 24 hours since the guest wrote. The reply goes out as a “human agent” message, which Meta has to approve for the app.' };
      return { block: true, note: 'More than 7 days since the guest wrote. Meta no longer allows a reply.' };
    }
    // LINE: a reply is free only with the one-time reply token from the guest's last message (about a minute).
    // The bot uses that token when it answers, and so does the first staff reply.
    var acct = ST.accounts.filter(function (a) { return a.id === c.account_id; })[0];
    var fresh = since <= FREE_MS && guestWroteLast(c);
    if (acct && acct.allow_push) return { note: fresh ? '' : 'Replies count toward the LINE OA monthly message quota.' };
    if (fresh) return { kind: 'free', note: 'Free reply: ' + Math.ceil((FREE_MS - since) / 1000) + ' s left.' };
    return { kind: 'oa', oa: true, note: 'The free minute to reply has passed. Type here, then copy it to LINE OA Manager and send it there (free). ' +
      'Replies sent in OA Manager don’t show on this page.' };
  }
  // The newest message in the open chat is from the guest (nothing has answered it yet).
  function guestWroteLast(c) {
    if (c.id !== ST.convId || ST.msgsLoading) return true;
    for (var i = ST.msgs.length - 1; i >= 0; i--) {
      var m = ST.msgs[i];
      if (m.direction === 'out' && m.status !== 'failed') return false;
      if (m.direction === 'in' && m.type !== 'event') return true;
    }
    return false;
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} ta.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
  }
  // Free mode: staff answer late LINE chats in LINE OA Manager (no quota).
  // Copy first, while this page still has focus, then open OA Manager in the same click.
  function openOA() {
    var ta = document.getElementById('m-text'), text = ta ? ta.value.trim() : '', copied = null;
    if (text) copied = copyText(text);
    window.open(OA_CHAT, '_blank', 'noopener');
    if (copied) copied.then(function () { toast('Copied. Paste it into ' + esc(guestName(conv(ST.convId))) + '’s chat in LINE OA Manager.'); },
      function () { toast('Couldn’t copy. Select the text and copy it yourself.', true); });
  }
  // Countdown for the free LINE reply; redraw when the window closes.
  setInterval(function () {
    if (!ST.me || ST.tab !== 'messages' || !ST.convId) return;
    var c = conv(ST.convId); if (!c || c.channel !== 'line') return;
    var w = replyWindow(c), el = document.getElementById('m-window');
    if ((w.kind || '') !== ST.winKind) { render(); return; }
    if (el && w.kind === 'free') el.textContent = w.note;
  }, 1000);

  function viewMessages() {
    var v = venue();
    if (!ST.accounts.length && !ST.convs.length) {
      return '<section class="panel"><h2>Messages</h2><p class="note">No LINE OA, Facebook, Instagram or WhatsApp account is connected to ' + esc(v.name) + ' yet.' +
        (ST.me.admin ? ' Once one is connected, its chats show up here straight away.' : ' Ask an admin to connect them.') + '</p></section>';
    }
    var c = ST.convId ? conv(ST.convId) : null;
    return '<section class="inbox' + (c ? ' has-open' : '') + '" aria-label="Messages">' +
      '<div class="m-list-col">' + listHead() + '<div id="m-list" class="m-list">' + listItems() + '</div></div>' +
      '<div class="m-thread-col">' + (c ? threadHtml(c) : '<div class="m-empty"><p class="note">Pick a chat.</p></div>') + '</div></section>';
  }
  function listHead() {
    return '<div class="m-listhead"><div class="seg" role="group" aria-label="Show">' + [['open', 'Open'], ['closed', 'Done'], ['all', 'All']].map(function (x) {
      return '<button type="button" data-mfilter="' + x[0] + '" aria-pressed="' + (ST.msgFilter === x[0]) + '">' + x[1] + '</button>';
    }).join('') + '</div><input id="m-search" type="search" placeholder="Search chats" aria-label="Search chats" autocomplete="off" value="' + esc(ST.msgSearch) + '"></div>';
  }
  function listItems() {
    var s = ST.msgSearch.trim().toLowerCase();
    var rows = ST.convs.filter(function (c) {
      if (isGroup(c)) return false;
      if (ST.msgFilter === 'open' && c.status === 'closed') return false;
      if (ST.msgFilter === 'closed' && c.status !== 'closed') return false;
      return !s || (guestName(c) + ' ' + (c.last_message_preview || '')).toLowerCase().indexOf(s) >= 0;
    });
    if (!rows.length) return '<p class="note">' + (s ? 'No chats match.' : ST.msgFilter === 'open' ? 'No open chats.' : ST.msgFilter === 'closed' ? 'Nothing marked done.' : 'No chats yet.') + '</p>';
    return rows.map(function (c) {
      return '<button type="button" class="m-item' + (c.id === ST.convId ? ' on' : '') + (c.unread_count ? ' unread' : '') + '" data-conv="' + esc(c.id) + '">' + avatar(c) +
        '<span class="m-item-main"><span class="m-item-top"><b>' + esc(guestName(c)) + '</b><small>' + esc(whenShort(c.last_message_at)) + '</small></span>' +
        '<span class="m-item-bot">' + chTag(c.channel) + '<span class="m-prev">' + esc(c.last_message_preview || '') + '</span>' +
        (c.unread_count ? '<span class="badge">' + c.unread_count + '</span>' : '') + '</span></span></button>';
    }).join('');
  }
  function threadHtml(c) {
    var v = venue(), acct = ST.accounts.filter(function (a) { return a.id === c.account_id; })[0], w = replyWindow(c);
    var head = '<div class="m-head"><button class="mini m-back" type="button" data-act="m-back">‹ Chats</button>' + avatar(c) +
      '<div class="m-who"><b>' + esc(guestName(c)) + '</b><span>' + chTag(c.channel) + (acct && acct.display_name ? '<small class="dim">' + esc(acct.display_name) + '</small>' : '') + '</span></div>' +
      '<div class="m-acts">' + (v.configured ? '<button class="mini" type="button" data-act="m-book">Create booking</button>' : '') +
      '<button class="mini" type="button" data-act="m-status">' + (c.status === 'closed' ? 'Reopen' : 'Done') + '</button></div></div>';
    var bk = ST.guestBookings.length ? '<div class="m-bookings"><span class="label">Bookings</span>' + ST.guestBookings.map(function (b) {
      return '<span>' + esc(shortDate(b.starts_at) + ' ' + hm(b.starts_at) + ' · ' + guests(b.party_size) + ' · ' + (STATUS_NAME[b.status] || b.status) + ' · ' + b.ref) + '</span>';
    }).join('') + '</div>' : '';
    var body = '<div class="m-msgs" id="m-msgs" aria-live="polite">' + (ST.msgsLoading ? '<p class="loading">Loading…</p>' : msgsHtml()) + '</div>';
    var link = v.configured && v.enabled, form = c.channel === 'line' && formLink(v.id);
    ST.winKind = w.kind || '';
    var send = w.oa
      ? '<button class="mini primary" type="button" data-act="m-oa" title="Copies your reply and opens LINE OA Manager">Copy to OA Manager</button>'
      : '<button class="mini primary" type="submit"' + (w.block || ST.sending ? ' disabled' : '') + '>' + (ST.sending ? 'Sending…' : 'Send') + '</button>';
    var compose = '<form id="m-form" class="m-compose' + (w.oa ? ' oa' : '') + '" novalidate>' + (w.note ? '<p id="m-window" class="m-window' + (w.block ? ' block' : '') + (w.kind ? ' ' + w.kind : '') + '">' + esc(w.note) + '</p>' : '') +
      '<div class="m-composer"><textarea id="m-text" rows="2" placeholder="' + (w.oa ? 'Type your reply, then copy it to LINE OA Manager…' : 'Reply on ' + esc(CH_NAME[c.channel] || '') + '…') + '" aria-label="Reply"' + (w.block ? ' disabled' : '') + '></textarea>' +
      '<div class="m-send">' + (link ? '<button class="mini" type="button" data-act="m-link"' + (w.block ? ' disabled' : '') + '>Booking link</button>' : '') +
      (form && !(ST.convGuest && ST.convGuest.form_submitted_at) ? '<button class="mini" type="button" data-act="m-form-link">Details form</button>' : '') +
      send + '</div></div></form>';
    return head + bk + guestStrip(c) + body + compose;
  }
  // LINE guests: what they told us in the form, kept across every venue they talk to.
  function guestStrip(c) {
    if (c.channel !== 'line' || !c.guest_id) return '';
    var g = ST.convGuest && ST.convGuest.id === c.guest_id ? ST.convGuest : null;
    if (!g) return '';
    var bits = [];
    if (g.full_name) bits.push(g.full_name);
    if (g.phone) bits.push(g.phone);
    if (g.nationality) bits.push(countryName(g.nationality));
    if (g.birthday) bits.push('Birthday ' + bdayText(g.birthday));
    return '<div class="m-guest"><span class="label">Guest</span><span class="m-guest-info">' +
      (g.form_submitted_at ? esc(bits.join(' · ')) : '<span class="dim">No details yet' + (formLink(ST.venueId) ? ' — send the details form.' : '.') + '</span>') +
      (g.preferences ? '<small>' + esc(g.preferences) + '</small>' : '') + '</span>' +
      '<button class="mini" type="button" data-guest="' + esc(g.id) + '">Guest card</button></div>';
  }
  function msgsHtml() {
    if (!ST.msgs.length) return '<p class="note">No messages yet.</p>';
    var html = '', day = '';
    ST.msgs.forEach(function (m) {
      var d = ymdOf(new Date(m.created_at));
      if (d !== day) { day = d; html += '<div class="m-day">' + esc(longDate(d)) + '</div>'; }
      html += msgHtml(m);
    });
    return html;
  }
  function msgHtml(m) {
    if (m.type === 'event') return '<div class="m-event">' + esc((m.text || '') + ' · ' + hm(m.created_at)) + '</div>';
    var out = m.direction === 'out', url = m.media_path ? (ST.media[m.media_path] || {}).url : m.media_url, media = '';
    if (m.media_path || m.media_url) {
      if (m.type === 'image' || m.type === 'sticker') {
        media = url ? '<a class="m-img' + (m.type === 'sticker' ? ' sticker' : '') + '" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"><img src="' + esc(url) +
          '" alt="' + (m.type === 'sticker' ? 'Sticker' : 'Photo') + '" loading="lazy" referrerpolicy="no-referrer"></a>' : '<span class="dim">Photo…</span>';
      } else {
        media = url ? '<a class="m-file" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Open ' + esc(m.type === 'file' ? 'file' : m.type) + '</a>' : '<span class="dim">[' + esc(m.type) + ']</span>';
      }
    } else if (!m.text && ['image', 'video', 'audio', 'file', 'sticker'].indexOf(m.type) >= 0) {
      media = '<span class="dim">[' + esc(m.type) + ']</span>';
    }
    var who = out ? (m.bot_kind ? ' · ' + (BOT_NAME[m.bot_kind] || 'bot') : m.sent_by ? (ST.me && m.sent_by === ST.me.user_id ? ' · you' : '') : ' · from the app') : '';
    var meta = hm(m.created_at) + (out ? ' · ' + (MSTATUS[m.status] || m.status) + who : '');
    return '<div class="m ' + (out ? 'out' : 'in') + (m.status === 'failed' ? ' failed' : '') + (m.type === 'sticker' ? ' stk' : '') + (m.bot_kind ? ' bot' : '') + '"><div class="m-bubble">' + media +
      (m.text ? '<div class="m-text">' + linkify(esc(m.text)) + '</div>' : '') + '</div><div class="m-meta">' + esc(meta) + '</div>' +
      (m.status === 'failed' && m.error ? '<div class="m-err">' + esc(m.error) + '</div>' : '') + '</div>';
  }
  function afterMessages(focusId, selS, selE, prevTop) {
    var ta = document.getElementById('m-text');
    if (ta && ST.convId && ST.draft[ST.convId]) ta.value = ST.draft[ST.convId];
    var box = document.getElementById('m-msgs');
    if (box) box.scrollTop = (ST.stickBottom || ST.nearBottom) ? box.scrollHeight : prevTop;
    ST.stickBottom = false;
    if (focusId) {
      var el = document.getElementById(focusId);
      if (el && !el.disabled) { el.focus(); try { if (selS != null) el.setSelectionRange(selS, selE); } catch (x) {} }
    }
  }

  function openConv(id) {
    if (ST.convId !== id) { ST.msgs = []; ST.guestBookings = []; ST.convGuest = null; ST.msgsLoading = true; }
    ST.convId = id; ST.stickBottom = true; ST.nearBottom = true;
    render();
    var ta = document.getElementById('m-text'); if (ta && window.matchMedia('(pointer: fine)').matches) ta.focus();
    return loadThread(id).then(function () { markRead(id); });
  }
  function loadThread(id) {
    var c = conv(id), v = venue(); if (!c) return Promise.resolve();
    var venueId = ST.venueId;
    // A guest's upcoming bookings, found by phone: WhatsApp gives the number; LINE guests give it in the details form.
    var bookingsFor = function (phoneNorm) {
      if (!phoneNorm || !(v && v.configured)) return Promise.resolve([]);
      return q(sb.from('booking_bookings').select('id,ref,starts_at,party_size,status').eq('venue_id', venueId).eq('phone_norm', phoneNorm)
        .gte('starts_at', new Date(Date.now() - 12 * 36e5).toISOString()).not('status', 'in', '(cancelled,declined)').order('starts_at').limit(5))
        .catch(function () { return []; });
    };
    var guestJob = c.guest_id ? q(sb.from('guests').select('*').eq('id', c.guest_id).maybeSingle()).catch(function () { return null; }) : Promise.resolve(null);
    var jobs = [
      q(sb.from('inbox_messages').select(MSG_COLS).eq('conversation_id', id).order('created_at', { ascending: false }).limit(200)),
      guestJob.then(function (g) { return bookingsFor(c.channel === 'whatsapp' ? c.external_user_id : g && g.phone_norm).then(function (b) { return { g: g, b: b }; }); })
    ];
    return Promise.all(jobs).then(function (r) {
      if (ST.convId !== id) return;
      var tmp = ST.msgs.filter(function (m) { return m.tmp; });
      ST.msgs = (r[0] || []).reverse().concat(tmp); ST.guestBookings = r[1].b || []; ST.convGuest = r[1].g; ST.msgsLoading = false;
      signMedia(ST.msgs);
      if (ST.tab === 'messages') render();
    }, function (e) { ST.msgsLoading = false; toast(esc(errMsg(e)), true); if (ST.tab === 'messages') render(); });
  }
  // Photos and files are private; show them through links that work for an hour.
  function signMedia(list) {
    var now = Date.now(), need = [];
    list.forEach(function (m) {
      var p = m.media_path, s = p && ST.media[p];
      if (p && (!s || (!s.pending && now - s.at > 50 * 6e4)) && need.indexOf(p) < 0) need.push(p);
    });
    if (!need.length) return;
    need.forEach(function (p) { ST.media[p] = { pending: true, url: (ST.media[p] || {}).url, at: 0 }; });
    sb.storage.from('inbox-media').createSignedUrls(need, 3600).then(function (r) {
      (r.data || []).forEach(function (x) { if (x.path) ST.media[x.path] = { url: x.signedUrl || null, at: Date.now() }; });
      if (ST.tab === 'messages') render();
    }, function () { need.forEach(function (p) { delete ST.media[p]; }); });
  }
  function markRead(id) {
    var c = conv(id); if (!c || !c.unread_count) return;
    c.unread_count = 0; updateBadge();
    sb.from('inbox_conversations').update({ unread_count: 0 }).eq('id', id).then(function () {}, function () {});
  }
  function toggleDone() {
    var c = conv(ST.convId); if (!c) return;
    var st = c.status === 'closed' ? 'open' : 'closed';
    q(sb.from('inbox_conversations').update({ status: st }).eq('id', c.id)).then(function () {
      c.status = st; toast(st === 'closed' ? 'Marked done.' : 'Reopened.');
      if (st === 'closed' && ST.msgFilter === 'open') ST.convId = null;
      render();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function sendReply() {
    var ta = document.getElementById('m-text'), c = conv(ST.convId), text = ta ? ta.value.trim() : '';
    if (!text || !c || ST.sending) return;
    var temp = { id: 'tmp-' + Date.now(), tmp: true, conversation_id: c.id, direction: 'out', type: 'text', text: text, status: 'sending',
      sent_by: ST.me.user_id, created_at: new Date().toISOString() };
    ST.sending = true; ST.msgs.push(temp); ST.draft[c.id] = ''; ST.stickBottom = true;
    render();
    sb.auth.getSession().then(function (r) {
      var token = r.data && r.data.session && r.data.session.access_token;
      return fetch(CFG.url + '/functions/v1/inbox-send', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + token },
        body: JSON.stringify({ conversation_id: c.id, text: text })
      });
    }).then(function (res) { return res.json().catch(function () { return {}; }); }).then(function (j) {
      ST.sending = false;
      ST.msgs = ST.msgs.filter(function (m) { return m.id !== temp.id; });
      if (!j.ok) {
        toast(esc(j.error || 'Not sent.'), true);
        ST.draft[c.id] = text; // give the text back, so it can be sent again or copied to LINE OA Manager
      }
      return loadThread(c.id);
    }, function () {
      ST.sending = false; temp.status = 'failed'; temp.error = 'Connection problem. Your text is back in the box; try again.';
      ST.draft[c.id] = text; render();
    });
  }
  function insertBookingLink() {
    var v = venue(); if (!v) return;
    insertLink(location.origin + ((CFG.pages && CFG.pages[v.id]) || '/book/?venue=' + encodeURIComponent(v.id)));
  }
  function insertLink(url) {
    var ta = document.getElementById('m-text'); if (!ta || !url) return;
    var s = ta.selectionStart == null ? ta.value.length : ta.selectionStart, e2 = ta.selectionEnd == null ? s : ta.selectionEnd;
    var before = ta.value.slice(0, s), add = (before && !/\s$/.test(before) ? ' ' : '') + url + ' ';
    ta.value = before + add + ta.value.slice(e2);
    ST.draft[ST.convId] = ta.value; ta.focus();
    try { ta.setSelectionRange(before.length + add.length, before.length + add.length); } catch (x) {}
  }
  function bookFromChat() {
    var c = conv(ST.convId); if (!c) return;
    var g = ST.convGuest && ST.convGuest.id === c.guest_id ? ST.convGuest : null;
    ST.prefill = { name: (g && g.full_name) || c.display_name || '', phone: c.channel === 'whatsapp' ? '+' + c.external_user_id : (g && g.phone) || '',
      notes: 'From ' + (CH_NAME[c.channel] || '') + ' chat' + (g && g.preferences ? ' · ' + g.preferences : '') };
    ST.tab = 'add'; ST.drawer = null; window.scrollTo(0, 0); loadTab();
  }

  // live updates
  var inboxTimer = null;
  function scheduleInbox() {
    clearTimeout(inboxTimer);
    inboxTimer = setTimeout(function () { if (ST.tab === 'messages') render(); else updateBadge(); }, 120);
  }
  function updateBadge() {
    STAFFNAV.badge('messages', unreadTotal());
  }
  function viewingChat(id) { return ST.tab === 'messages' && ST.convId === id && document.visibilityState === 'visible'; }
  function onConv(p) {
    var row = p.new;
    if (p.eventType === 'DELETE') { var gone = p.old && p.old.id; ST.convs = ST.convs.filter(function (c) { return c.id !== gone; }); return scheduleInbox(); }
    if (!row || !row.id) return;
    var i = -1; ST.convs.forEach(function (c, k) { if (c.id === row.id) i = k; });
    var keep = {}; CONV_COLS.split(',').forEach(function (k) { keep[k] = row[k]; });
    if (i >= 0) ST.convs[i] = keep; else ST.convs.push(keep);
    ST.convs.sort(function (a, b) { return String(b.last_message_at || '').localeCompare(String(a.last_message_at || '')); });
    if (keep.unread_count && viewingChat(keep.id)) markRead(keep.id);
    scheduleInbox();
  }
  function onMsg(p) {
    var m = p.new; if (!m || !m.id) return;
    if (m.conversation_id === ST.convId) {
      var i = -1; ST.msgs.forEach(function (x, k) { if (x.id === m.id) i = k; });
      if (i >= 0) ST.msgs[i] = m;
      else {
        if (m.direction === 'out') ST.msgs = ST.msgs.filter(function (x) { return !(x.tmp && x.text === m.text); });
        ST.msgs.push(m);
        ST.msgs.sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
      }
      signMedia([m]);
    }
    if (p.eventType === 'INSERT' && m.direction === 'in' && m.type !== 'event' && !viewingChat(m.conversation_id)) {
      var c = conv(m.conversation_id);
      toast('<b>New ' + esc((c && CH_NAME[c.channel]) || '') + ' message</b> · ' + esc(guestName(c)) + (m.text ? ' · ' + esc(m.text.slice(0, 80)) : ''));
      beep();
    }
    scheduleInbox();
  }

  // ---------- LINE bot (Settings): answers common questions with LINE's free reply ----------
  var FILLS = '{venue} {hours} {booking_link} {location} {map} {form_link}';
  function botSection() {
    var v = venue(), line = ST.accounts.filter(function (a) { return a.channel === 'line'; })[0];
    var html = '<div class="section" id="bot"><h3>LINE bot</h3>';
    if (!line) return html + '<p class="note" style="padding-top:0">Connect ' + esc(v.name) + '’s LINE OA first (see the setup guide). Then a bot can answer common questions there.</p></div>';
    var b = ST.bot || { enabled: false, greeting: '', fallback: '', fallback_hours: 12, form_button: true };
    html += '<p class="note" style="padding-top:0">The bot answers right away, for free (it uses LINE’s free reply). Staff see every answer in Messages. ' +
      'In LINE OA Manager → Response settings, keep Chat and Webhook on, and turn Greeting message and Auto-response off, so guests don’t get two answers.</p>' +
      '<label class="check bot-on"><input type="checkbox" id="bot-on"' + (b.enabled ? ' checked' : '') + '><span>Bot is on</span></label>' +
      '<label class="field"><span>Welcome message (when someone adds the account)</span><textarea id="bot-greeting" rows="3" maxlength="2000">' + esc(b.greeting || '') + '</textarea></label>' +
      '<label class="field"><span>When no question matches (empty = say nothing)</span><textarea id="bot-fallback" rows="3" maxlength="2000">' + esc(b.fallback || '') + '</textarea></label>' +
      '<p class="note" style="padding:4px 0 8px">This reply uses the free reply, so staff then answer that message in LINE OA Manager. Leave it empty and staff get the free minute to reply here instead.</p>' +
      '<div class="grid2"><label class="field"><span>Send that at most once a chat every … hours (0 = never)</span><input id="bot-fbh" type="number" min="0" max="168" value="' + esc(b.fallback_hours) + '"></label>' +
      '<label class="check" style="align-self:end"><input type="checkbox" id="bot-form"' + (b.form_button ? ' checked' : '') + '><span>Show a “My details” button (the guest details form)' + (formLink(v.id) ? '' : ' — needs the form set up in Venues') + '</span></label></div>' +
      '<p class="dim fills">Fill-ins: ' + esc(FILLS) + '</p>' +
      '<button class="btn" type="button" data-act="bot-save">Save bot</button>' +
      '<h3>Questions</h3><p class="note" style="padding-top:0">The bot answers when the guest taps a button or writes one of the keywords (Thai or English, any case). ' +
      'Buttons show under each bot answer, in this order (up to 12).</p><div class="cards" id="faqs">' + ST.faqs.map(faqCard).join('') + '</div>' +
      '<div class="row" style="margin-top:12px"><button class="mini" type="button" data-act="faq-add">+ Add a question</button></div>';
    return html + '</div>';
  }
  function faqCard(f) {
    return '<article class="card faq" data-faq="' + esc(f.id || '') + '"><div class="grid2">' +
      '<label class="field"><span>Button text (up to 20 letters)</span><input class="f-title" maxlength="20" value="' + esc(f.title || '') + '"></label>' +
      '<label class="field"><span>Keywords, separated by commas</span><input class="f-kw" value="' + esc((f.keywords || []).join(', ')) + '" placeholder="hours, open, เปิด"></label></div>' +
      '<label class="field"><span>Answer</span><textarea class="f-answer" rows="3" maxlength="2000">' + esc(f.answer || '') + '</textarea></label>' +
      '<div class="row faq-row"><label class="check"><input type="checkbox" class="f-btn"' + (f.show_button !== false ? ' checked' : '') + '><span>Show as a button</span></label>' +
      '<label class="check"><input type="checkbox" class="f-on"' + (f.active !== false ? ' checked' : '') + '><span>On</span></label>' +
      '<label class="field f-sortf"><span>Order</span><input class="f-sort" type="number" value="' + esc(f.sort == null ? 0 : f.sort) + '"></label>' +
      '<span class="grow"></span><button class="mini primary" type="button" data-faqsave>Save</button><button class="mini" type="button" data-faqdel>' + (f.id ? 'Delete' : 'Remove') + '</button></div></article>';
  }
  function saveBot() {
    var g = function (id) { return document.getElementById(id); };
    var row = { venue_id: ST.venueId, enabled: g('bot-on').checked, greeting: g('bot-greeting').value.trim() || null, fallback: g('bot-fallback').value.trim() || null,
      fallback_hours: Math.max(0, Math.min(168, parseInt(g('bot-fbh').value, 10) || 0)), form_button: g('bot-form').checked, updated_at: new Date().toISOString() };
    q(sb.from('bot_settings').upsert(row, { onConflict: 'venue_id' }).select().maybeSingle()).then(function (b) {
      ST.bot = b || row; toast(row.enabled ? 'Saved. The bot is on.' : 'Saved. The bot is off.');
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function saveFaq(card) {
    var id = card.getAttribute('data-faq'), val = function (c) { return card.querySelector(c); };
    var row = { venue_id: ST.venueId, title: val('.f-title').value.trim(), answer: val('.f-answer').value.trim(),
      keywords: val('.f-kw').value.split(/[,،、，\n]/).map(function (k) { return k.trim(); }).filter(Boolean).slice(0, 40),
      show_button: val('.f-btn').checked, active: val('.f-on').checked, sort: parseInt(val('.f-sort').value, 10) || 0 };
    if (!row.title) return toast('Add the button text.', true);
    if (!row.answer) return toast('Add the answer.', true);
    var p = id ? sb.from('bot_faqs').update(row).eq('id', id) : sb.from('bot_faqs').insert(row);
    q(p.select()).then(function () { toast('Question saved.'); loadTab(); }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function deleteFaq(card) {
    var id = card.getAttribute('data-faq');
    if (!id) { card.remove(); return; }
    if (!window.confirm('Delete this question?')) return;
    q(sb.from('bot_faqs').delete().eq('id', id)).then(function () { toast('Deleted.'); loadTab(); }, function (e) { toast(esc(errMsg(e)), true); });
  }

  // ---------- guests: LINE profiles and the details guests give in the LINE form ----------
  function countryName(code) { return window.blvdCountryName ? window.blvdCountryName(code, 'en') : code; }
  function bdayText(ymd) { return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(utcNoon(String(ymd).slice(0, 10))); }
  function guestLabel(g) { return (g && (g.full_name || g.line_name)) || 'LINE guest'; }
  function loadGuests() {
    var v = ST.venueId;
    return q(sb.from('guest_venues').select('first_seen_at,last_seen_at,source,guest:guests(*)').eq('venue_id', v)
      .order('last_seen_at', { ascending: false }).limit(2000)).then(function (rows) {
      if (v !== ST.venueId) return;
      ST.guestRows = (rows || []).filter(function (r) { return r.guest; });
    });
  }
  function guestMatches(r) {
    var g = r.guest, f = ST.guestFilter, s = ST.guestSearch.trim().toLowerCase();
    if (f === 'details' && !g.form_submitted_at) return false;
    if (f === 'offers' && !g.marketing_consent) return false;
    if (f === 'birthday') {
      var m = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, month: '2-digit' }).format(new Date());
      if (!g.birthday || String(g.birthday).slice(5, 7) !== m) return false;
    }
    if (!s) return true;
    var digits = s.replace(/\D/g, '');
    return [g.full_name, g.line_name, g.email, g.preferences, g.nationality && countryName(g.nationality)].join(' ').toLowerCase().indexOf(s) >= 0 ||
      (digits.length >= 3 && String(g.phone_norm || '').indexOf(digits.replace(/^0/, '')) >= 0);
  }
  function viewGuests() {
    var v = venue(), rows = ST.guestRows.filter(guestMatches), link = formLink(v.id);
    return '<section class="panel"><h2>Booking list · ' + esc(v.name) + '</h2>' +
      '<p class="note" style="padding-top:0">Everyone who has chatted with ' + esc(v.name) + ' on LINE. Name, phone, email, birthday, nationality and preferences come from the LINE details form' +
      (link ? '' : ' (not set up yet — an admin can set it up in Venues)') + '. Use these details only to look after bookings and visits; send offers only to guests marked “Offers OK”.</p>' +
      '<div class="g-tools"><div class="seg" role="group" aria-label="Show">' + [['all', 'All'], ['details', 'With details'], ['offers', 'Offers OK'], ['birthday', 'Birthday this month']].map(function (x) {
        return '<button type="button" data-gfilter="' + x[0] + '" aria-pressed="' + (ST.guestFilter === x[0]) + '">' + x[1] + '</button>';
      }).join('') + '</div><input id="g-search" type="search" placeholder="Search name, phone, email" aria-label="Search guests" autocomplete="off" value="' + esc(ST.guestSearch) + '">' +
      (canManage() ? '<button class="mini" type="button" data-act="g-export"' + (rows.length ? '' : ' disabled') + '>Export CSV</button>' : '') + '</div>' +
      '<p class="dim g-count">' + rows.length + (rows.length === 1 ? ' guest' : ' guests') + (rows.length !== ST.guestRows.length ? ' of ' + ST.guestRows.length : '') + '</p>' +
      (rows.length ? '<div class="scroll-x"><table class="list guests-table"><thead><tr><th>Guest</th><th>Phone</th><th>Email</th><th>Nationality</th><th>Birthday</th><th>Offers</th><th>Last chat</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var g = r.guest;
          return '<tr data-guest="' + esc(g.id) + '" tabindex="0"><td><span class="g-name">' + avatar({ display_name: guestLabel(g), avatar_url: g.line_picture }) + '<span><b>' + esc(guestLabel(g)) + '</b>' +
            (g.full_name && g.line_name && g.full_name !== g.line_name ? '<small class="dim">LINE: ' + esc(g.line_name) + '</small>' : '') + '</span></span></td>' +
            '<td>' + esc(g.phone || '—') + '</td><td>' + esc(g.email || '—') + '</td><td>' + esc(g.nationality ? countryName(g.nationality) : '—') + '</td>' +
            '<td>' + esc(g.birthday ? bdayText(g.birthday) : '—') + '</td><td>' + (g.marketing_consent ? 'OK' : '<span class="dim">No</span>') + '</td>' +
            '<td>' + esc(whenShort(r.last_seen_at)) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<p class="note">' + (ST.guestRows.length ? 'No guests match.' : 'No LINE guests yet. They appear here after they message or add ' + esc(v.name) + '’s LINE OA.') + '</p>') + '</section>';
  }
  function openGuest(id) {
    var r = ST.guestRows.filter(function (x) { return x.guest.id === id; })[0];
    var base = r ? r.guest : (ST.convGuest && ST.convGuest.id === id ? ST.convGuest : null);
    ST.guestDrawer = { id: id, g: base, seen: r || null, loading: !base }; ST.gBookings = [];
    render();
    q(sb.from('guests').select('*').eq('id', id).maybeSingle()).then(function (g) {
      if (!ST.guestDrawer || ST.guestDrawer.id !== id) return;
      if (!g) { ST.guestDrawer = null; toast('This guest is no longer on file.', true); return render(); }
      ST.guestDrawer.g = g; ST.guestDrawer.loading = false;
      var v = venue();
      var jobs = [g.phone_norm && v && v.configured ? q(sb.from('booking_bookings').select('id,ref,starts_at,party_size,status').eq('venue_id', ST.venueId).eq('phone_norm', g.phone_norm)
        .order('starts_at', { ascending: false }).limit(10)).catch(function () { return []; }) : Promise.resolve([])];
      if (!r) jobs.push(q(sb.from('guest_venues').select('first_seen_at,last_seen_at').eq('guest_id', id).eq('venue_id', ST.venueId).maybeSingle()).catch(function () { return null; }));
      return Promise.all(jobs).then(function (x) {
        if (!ST.guestDrawer || ST.guestDrawer.id !== id) return;
        ST.gBookings = x[0] || []; if (x[1]) ST.guestDrawer.seen = x[1];
        render();
      });
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function nationalityOptions(sel) {
    var list = window.blvdCountries ? window.blvdCountries('en') : [];
    return '<option value="">—</option>' + list.map(function (c) { return '<option value="' + c.code + '"' + (c.code === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('');
  }
  function guestDrawer() {
    var d = ST.guestDrawer, g = d.g || {}, when = function (iso) { return iso ? shortDate(iso) + ' ' + new Date(iso).getFullYear() : '—'; };
    var chat = ST.convs.filter(function (c) { return c.guest_id === d.id && !isGroup(c); })[0];
    var fld = function (id, label, val, type, extra) { return '<label class="field"><span>' + label + '</span><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '"' + (extra || '') + '></label>'; };
    return '<div class="scrim" data-act="g-close"></div><aside class="drawer guest-drawer" role="dialog" aria-label="Guest ' + esc(guestLabel(g)) + '">' +
      '<div class="head"><span class="label">Guest · LINE</span><span class="row">' + (chat && ST.tab !== 'messages' ? '<button class="mini" type="button" data-gchat="' + esc(chat.id) + '">Open chat</button>' : '') +
      '<button class="mini" type="button" data-act="g-close">Close</button></span></div>' +
      (d.loading ? '<p class="loading">Loading…</p>' :
      '<div class="g-top">' + avatar({ display_name: guestLabel(g), avatar_url: g.line_picture }) + '<div><h2>' + esc(guestLabel(g)) + '</h2>' +
        '<p class="dim">LINE name: ' + esc(g.line_name || '—') + (g.line_language ? ' · app language ' + esc(g.line_language) : '') + '</p></div></div>' +
      '<dl class="facts"><div><dt>Details form</dt><dd>' + (g.form_submitted_at ? 'Filled in ' + esc(when(g.form_submitted_at)) : 'Not yet') + '</dd></div>' +
        '<div><dt>Data consent</dt><dd>' + (g.data_consent_at ? esc(when(g.data_consent_at)) + (g.consent_version ? ' · ' + esc(g.consent_version) : '') : '—') + '</dd></div>' +
        '<div><dt>Offers</dt><dd>' + (g.marketing_consent ? 'OK since ' + esc(when(g.marketing_consent_at)) : 'No') + '</dd></div>' +
        (d.seen ? '<div><dt>Chats</dt><dd>First ' + esc(when(d.seen.first_seen_at)) + ' · last ' + esc(when(d.seen.last_seen_at)) + '</dd></div>' : '') + '</dl>' +
      '<form id="guest-form" novalidate><div class="grid2">' + fld('g-name', 'Name', g.full_name, 'text', ' maxlength="100"') + fld('g-phone', 'Phone', g.phone, 'tel', ' maxlength="30"') +
        fld('g-email', 'Email', g.email, 'email', ' maxlength="200"') + fld('g-bday', 'Birthday', g.birthday, 'date') +
        '<label class="field" style="grid-column:1/-1"><span>Nationality</span><select id="g-nat">' + nationalityOptions(g.nationality) + '</select></label></div>' +
        '<label class="field"><span>Preferences (from the guest)</span><textarea id="g-pref" rows="3" maxlength="1000">' + esc(g.preferences || '') + '</textarea></label>' +
        '<label class="field"><span>Staff notes (guests never see these)</span><textarea id="g-notes" rows="3" maxlength="2000">' + esc(g.staff_notes || '') + '</textarea></label>' +
        '<div class="row"><button class="btn" type="submit">Save</button>' + (ST.me && ST.me.admin ? '<span class="grow"></span><button class="mini danger" type="button" data-act="g-delete">Delete guest</button>' : '') + '</div></form>' +
      '<h3>Bookings here</h3>' + (ST.gBookings.length ? '<div class="history">' + ST.gBookings.map(function (b) {
        return '<span>' + esc(shortDate(b.starts_at) + ' ' + hm(b.starts_at) + ' · ' + guests(b.party_size) + ' · ' + (STATUS_NAME[b.status] || b.status) + ' · ' + b.ref) + '</span>';
      }).join('') + '</div>' : '<p class="dim">' + (g.phone ? 'None found with this phone number.' : 'Shown once the guest gives a phone number.') + '</p>')) + '</aside>';
  }
  function saveGuest() {
    var d = ST.guestDrawer; if (!d || !d.g) return;
    var g = function (id) { return document.getElementById(id).value.trim(); };
    var patch = { full_name: g('g-name') || null, phone: g('g-phone') || null, email: g('g-email') || null, birthday: g('g-bday') || null,
      nationality: g('g-nat') || null, preferences: g('g-pref') || null, staff_notes: g('g-notes') || null };
    if (patch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email)) return toast('That email doesn’t look right.', true);
    q(sb.from('guests').update(patch).eq('id', d.id).select().maybeSingle()).then(function (row) {
      if (!row) return toast('Not saved: this guest isn’t linked to your venue.', true);
      d.g = row;
      ST.guestRows.forEach(function (r) { if (r.guest.id === row.id) r.guest = row; });
      if (ST.convGuest && ST.convGuest.id === row.id) ST.convGuest = row;
      toast('Saved.'); render();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function deleteGuest() {
    var d = ST.guestDrawer; if (!d) return;
    if (!window.confirm('Delete ' + guestLabel(d.g) + '’s details for every venue? Their chats stay. This can’t be undone.')) return;
    q(sb.from('guests').delete().eq('id', d.id)).then(function () {
      ST.guestRows = ST.guestRows.filter(function (r) { return r.guest.id !== d.id; });
      if (ST.convGuest && ST.convGuest.id === d.id) ST.convGuest = null;
      ST.guestDrawer = null; toast('Guest deleted.'); render();
    }, function (e) { toast(esc(errMsg(e)), true); });
  }
  function exportGuests() {
    var rows = ST.guestRows.filter(guestMatches), v = venue();
    var cell = function (x) { x = x == null ? '' : String(x); return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    var lines = [['Name', 'LINE name', 'Phone', 'Email', 'Birthday', 'Nationality', 'Preferences', 'Staff notes', 'Offers OK', 'Details form', 'First chat', 'Last chat'].join(',')];
    rows.forEach(function (r) {
      var g = r.guest;
      lines.push([g.full_name, g.line_name, g.phone, g.email, g.birthday, g.nationality ? countryName(g.nationality) : '', g.preferences, g.staff_notes,
        g.marketing_consent ? 'yes' : 'no', g.form_submitted_at ? ymdOf(new Date(g.form_submitted_at)) : '', ymdOf(new Date(r.first_seen_at)), ymdOf(new Date(r.last_seen_at))].map(cell).join(','));
    });
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'booking-list-' + slugify(v.name) + '-' + ymdOf(new Date()) + '.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  // ---------- events ----------
  app.addEventListener('input', function (e) {
    if (e.target.id === 'm-search') { ST.msgSearch = e.target.value; var l = document.getElementById('m-list'); if (l) l.innerHTML = listItems(); }
    else if (e.target.id === 'g-search') { ST.guestSearch = e.target.value; render(); }
    else if (e.target.id === 'bk-search') { ST.bkSearch = e.target.value; clearTimeout(bkSearchTimer); bkSearchTimer = setTimeout(function () { ST.bkLimit = 100; loadTab(); }, 300); }
    else if (e.target.id === 'm-text' && ST.convId) ST.draft[ST.convId] = e.target.value;
    else if (e.target.id === 'approve-text' && ST.approve) ST.approve.text = e.target.value;
    else if (e.target.id === 'decide-text' && ST.decide) ST.decide.text = e.target.value;
    else if (e.target.id === 'share-text' && ST.share) { ST.share.text = e.target.value; if (ST.share.live && !ST.share.edited) { ST.share.edited = true; render(); } }
  });
  app.addEventListener('keydown', function (e) {
    // Enter sends on a computer (Shift+Enter for a new line); on phones the Send button is used. Never while typing Thai with an IME.
    if (e.target.id === 'm-text' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && window.matchMedia('(pointer: fine)').matches) {
      var c = conv(ST.convId);
      if (c && replyWindow(c).oa) return; // free mode, late: Enter adds a new line; staff copy the text to LINE OA Manager
      e.preventDefault(); sendReply();
    }
    if (e.key === 'Enter' && e.target.tagName === 'TR' && e.target.hasAttribute('data-guest')) openGuest(e.target.getAttribute('data-guest'));
    if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('data-spot')) { e.preventDefault(); ST.planTable = e.target.getAttribute('data-spot'); render(); }
  });
  app.addEventListener('scroll', function (e) {
    if (e.target.id === 'm-msgs') { var b = e.target; ST.nearBottom = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }
  }, true);
  app.addEventListener('load', function (e) {
    if (e.target.tagName === 'IMG' && ST.nearBottom && e.target.closest('#m-msgs')) { var b = document.getElementById('m-msgs'); b.scrollTop = b.scrollHeight; }
  }, true);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && ST.convId && ST.tab === 'messages') markRead(ST.convId); });
  app.addEventListener('submit', function (e) {
    e.preventDefault();
    var id = e.target.id;
    if (id === 'auth-form') doAuth();
    else if (id === 'pw-form') savePw();
    else if (id === 'invite-form') acceptInvite();
    else if (id === 'add-form') saveNew();
    else if (id === 'block-form') saveBlock();
    else if (id === 'set-form') saveSettings();
    else if (id === 'm-form') sendReply();
    else if (id === 'venue-form') addVenue();
    else if (id === 'staff-form') addStaff();
    else if (id === 'guest-form') saveGuest();
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'plan-time') { ST.planTime = e.target.value; return render(); }
    if ((e.target.id === 'pay-from' || e.target.id === 'pay-to') && e.target.value) {
      if (e.target.id === 'pay-from') ST.payFrom = e.target.value; else ST.payTo = e.target.value;
      return loadPayments().then(render);
    }
    if (e.target.classList && e.target.classList.contains('req-receipt')) return addReceipt(e.target);
    if (e.target.id === 'k-all' && e.target.checked) app.querySelectorAll('.k-tb').forEach(function (x) { x.checked = false; });
    if (e.target.classList && e.target.classList.contains('k-tb') && e.target.checked) { var ka = document.getElementById('k-all'); if (ka) ka.checked = false; }
    if (e.target.id === 'venue') { ST.venueId = e.target.value; ST.newCode = null; loadVenue(); }
    else if (e.target.id === 'day' && e.target.value) { ST.date = e.target.value; loadTab(); }
    else if (e.target.id === 'n-table' && e.target.value) {
      var t = ST.tables.filter(function (x) { return x.id === e.target.value; })[0]; if (t) document.getElementById('n-area').value = t.area;
    }
  });
  app.addEventListener('click', function (e) {
    var el = e.target.closest('button, [data-open], [data-guest], [data-spot], .scrim'); if (!el || !app.contains(el)) return;
    if (el.hasAttribute('data-spot')) { var sp = el.getAttribute('data-spot'); ST.planTable = ST.planTable === sp ? null : sp; return render(); }
    if (el.tagName === 'BUTTON' && el.disabled) return;
    var act = el.getAttribute('data-act');
    if (act === 'forgot') return forgotPw();
    if (act === 'profile') return openPw(false);
    if (act === 'pw-close') { ST.pw = null; return render(); }
    if (act === 'authmode') { ST.authMode = ST.authMode === 'signup' ? 'signin' : 'signup'; ST.authMsg = ''; return renderAuth(); }
    if (act === 'signout') {
      sb.auth.signOut().then(function () {}, function () {});
      ST.me = null; ST.pw = null; ST.convs = []; ST.msgs = []; ST.convId = null; ST.accounts = []; ST.draft = {}; ST.media = {}; ST.inboxVenue = null;
      subscribe(); return renderAuth();
    }
    if (el.hasAttribute('data-conv')) return openConv(el.getAttribute('data-conv'));
    if (el.hasAttribute('data-mfilter')) { ST.msgFilter = el.getAttribute('data-mfilter'); return render(); }
    if (act === 'm-back') { ST.convId = null; return render(); }
    if (act === 'm-status') return toggleDone();
    if (act === 'm-book') return bookFromChat();
    if (act === 'm-link') return insertBookingLink();
    if (act === 'm-form-link') return insertLink(formLink(ST.venueId));
    if (act === 'm-oa') return openOA();
    // guests
    if (el.hasAttribute('data-guest')) return openGuest(el.getAttribute('data-guest'));
    if (el.hasAttribute('data-gfilter')) { ST.guestFilter = el.getAttribute('data-gfilter'); return render(); }
    if (el.hasAttribute('data-bkview')) { ST.bkView = el.getAttribute('data-bkview'); ST.bkLimit = 100; ST.bkRows = []; return loadTab(); }
    if (el.hasAttribute('data-reqview')) { ST.reqView = el.getAttribute('data-reqview'); ST.reqLimit = 100; ST.reqRows = []; return loadTab(); }
    if (act === 'bk-more') { ST.bkLimit += 100; return loadTab(); }
    if (act === 'req-more') { ST.reqLimit += 100; return loadTab(); }
    if (act === 'g-close') { ST.guestDrawer = null; return render(); }
    if (act === 'g-delete') return deleteGuest();
    if (act === 'g-export') return exportGuests();
    if (el.hasAttribute('data-gchat')) { var gc = el.getAttribute('data-gchat'); ST.guestDrawer = null; ST.tab = 'messages'; window.scrollTo(0, 0); return loadInbox().then(function () { return openConv(gc); }); }
    // LINE bot and guest form settings
    if (act === 'bot-save') return saveBot();
    if (act === 'faq-add') { var fl = document.getElementById('faqs'); fl.insertAdjacentHTML('beforeend', faqCard({ sort: (ST.faqs.length + 1) * 10, show_button: true, active: true })); fl.lastElementChild.querySelector('.f-title').focus(); return; }
    if (el.hasAttribute('data-faqsave')) return saveFaq(el.closest('[data-faq]'));
    if (el.hasAttribute('data-faqdel')) return deleteFaq(el.closest('[data-faq]'));
    if (act === 'as-save') return saveAppSettings();
    // blocking tables from the Day page
    if (act === 'block-open') { ST.drawer = null; ST.blockDrawer = { tables: [] }; return render(); }
    if (el.hasAttribute('data-blocktable')) { ST.drawer = null; ST.blockDrawer = { tables: [el.getAttribute('data-blocktable')] }; return render(); }
    if (act === 'block-close') { ST.blockDrawer = null; return render(); }
    // floor plan
    if (el.hasAttribute('data-floor')) { ST.floorId = el.getAttribute('data-floor'); ST.planTable = null; return render(); }
    if (act === 'pt-prev') return planStep(-1);
    if (act === 'pt-next') return planStep(1);
    if (act === 'pt-now') { ST.planTime = null; return render(); }
    if (act === 'pt-close') { ST.planTable = null; return render(); }
    if (act === 'pt-add') {
      var pt = ST.tables.filter(function (x) { return x.id === ST.planTable; })[0];
      ST.prefill = { table: pt.id, area: pt.area, time: planTime(), date: ST.date, party: Math.min(pt.max_seats, Math.max(pt.min_seats, 2)) };
      ST.tab = 'add'; window.scrollTo(0, 0); return loadTab();
    }
    if (el.hasAttribute('data-blk')) return removeBlock(el.getAttribute('data-blk'));
    // sharing
    if (act === 'share-day') { ST.share = { live: true, mode: ST.settings && ST.settings.hold_until ? 'table' : 'time' }; return render(); }
    if (act === 'share-mode' && ST.share) { ST.share.mode = el.getAttribute('data-mode'); ST.share.edited = false; return render(); }
    if (act === 'share-refresh' && ST.share) { ST.share.edited = false; return render(); }
    if (act === 'share-req') { ST.share = { title: 'Share · requests', text: requestsText() }; return render(); }
    if (act === 'share-bk' && ST.drawer) { ST.share = { title: 'Share · ' + ST.drawer.ref, text: bookingShareText(ST.drawer) }; return render(); }
    if (act === 'share-close') { ST.share = null; return render(); }
    if (act === 'share-copy') return copyShare();
    if (act === 'share-line') { window.open('https://line.me/R/share?text=' + encodeURIComponent(shareText()), '_blank', 'noopener'); return; }
    if (act === 'share-more') { navigator.share({ text: shareText() }).then(function () {}, function () {}); return; }
    // owner: venues and staff
    if (el.hasAttribute('data-vshow')) return setVenueShown(el.getAttribute('data-vshow'), el.getAttribute('data-on') === 'true');
    if (el.hasAttribute('data-vsave')) return saveVenueName(el.getAttribute('data-vsave'));
    if (el.hasAttribute('data-stsave')) return saveStaffRow(el.getAttribute('data-stsave'));
    if (el.hasAttribute('data-stpw')) { ST.pwFor = el.getAttribute('data-stpw') || null; render(); var pw = document.getElementById('st-pw'); if (pw) pw.focus(); return; }
    if (el.hasAttribute('data-stpwsave')) return setStaffPassword(el.getAttribute('data-stpwsave'));
    if (el.hasAttribute('data-accset')) return callFn('etax-staff', { action: 'access_set', id: el.getAttribute('data-accset'), active: el.getAttribute('data-active') === 'true' }).then(function () { toast('Updated.'); loadTab(); }, function (x) { toast(esc(STAFF_ERR[x.message] || errMsg(x)), true); });
    if (act === 'st-invite') { var acc = splitAccess(document.getElementById('ns-access').value); if (acc.role === 'accounts') return toast('Accounts staff don’t use invite codes. Add their email and a temporary password.', true); return createInvite(acc.venue, acc.role); }
    // LINE alerts
    if (act === 'al-add') return addAlert();
    if (el.hasAttribute('data-alsave')) return alertAction(el.closest('[data-alert]'), 'save');
    if (el.hasAttribute('data-altest')) return alertAction(el.closest('[data-alert]'), 'test');
    if (el.hasAttribute('data-alnow')) return alertAction(el.closest('[data-alert]'), 'summary');
    if (el.hasAttribute('data-aldel')) return alertAction(el.closest('[data-alert]'), 'delete');
    if (el.hasAttribute('data-tab')) { ST.tab = el.getAttribute('data-tab'); ST.drawer = null; ST.guestDrawer = null; ST.blockDrawer = null; ST.newCode = null; ST.prefill = null; window.scrollTo(0, 0); return loadTab(); }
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
    if (el.classList.contains('req-confirm')) return openDecide(el.closest('.req-card'), 'confirm');
    if (el.classList.contains('req-pay')) return sendPayRequest(el.closest('.req-card'));
    if (el.classList.contains('req-approve')) return approvePay(el.closest('.req-card'));
    if (el.classList.contains('req-slip')) return viewSlip(reqOf(el.closest('.req-card')));
    if (el.classList.contains('req-msg')) { ST.share = { title: 'Message to guest', text: guestPayMsg(reqOf(el.closest('.req-card'))) }; return render(); }
    if (act === 'pay-csv') return saveBlob(new Blob([payCsv()], { type: 'text/csv;charset=utf-8' }), payBase() + '.csv');
    if (act === 'pay-zip') return payZip();
    if (act === 'approve-close') { ST.approve = null; return render(); }
    if (act === 'approve-send') return approveSend();
    if (act === 'decide-close') { ST.decide = null; return render(); }
    if (act === 'decide-send') return decideSend();
    if (act === 'pay-file') return openFile(el.getAttribute('data-path'));
    if (el.classList.contains('req-decline')) return openDecide(el.closest('.req-card'), 'decline');
    if (act === 'walkin') return walkIn();
    if (el.hasAttribute('data-unblock')) return q(sb.from('booking_blocks').delete().eq('id', el.getAttribute('data-unblock'))).then(function () { toast('Block removed.'); loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
    if (act === 'save-hours') return saveHours();
    if (act === 'add-table') { var tb = document.querySelector('#tables-edit tbody'); tb.insertAdjacentHTML('beforeend', tableRow({ area: 'table', min_seats: 2, max_seats: 4, sort: 99, active: true })); tb.lastElementChild.querySelector('.t-name').focus(); return; }
    if (act === 'save-tables') return saveTables();
    if (act === 'invite') return createInvite(ST.venueId, document.getElementById('inv-role').value);
    if (act === 'invite-admin') return createInvite(null, 'admin');
    if (el.hasAttribute('data-staff')) return rpc('booking_set_staff_active', { p_id: el.getAttribute('data-staff'), p_active: el.getAttribute('data-active') === 'true' }).then(function () { toast('Updated.'); loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
    if (el.hasAttribute('data-enable')) return rpc('booking_enable_venue', { p_venue: el.getAttribute('data-enable'), p_enabled: el.getAttribute('data-on') === 'true' }).then(function () { toast('Updated.'); return reloadMe(); }).then(function () { loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
    if (el.hasAttribute('data-bmode')) {
      var bm = el.getAttribute('data-mode');
      return rpc('booking_set_mode', { p_venue: el.getAttribute('data-bmode'), p_mode: bm })
        .then(function () { toast(bm === 'on' ? 'Online booking is on: guests can book.' : bm === 'test' ? 'Test mode: only staff signed in here can book.' : 'Online booking is off.'); return reloadMe(); })
        .then(function () { loadTab(); }, function (x) { toast(esc(errMsg(x)), true); });
    }
    if (el.hasAttribute('data-goto')) { ST.venueId = el.getAttribute('data-goto'); ST.tab = 'settings'; return loadVenue(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (ST.pw) { ST.pw = null; render(); } else if (ST.decide && !ST.decide.busy) { ST.decide = null; render(); } else if (ST.share) { ST.share = null; render(); } else if (ST.guestDrawer) { ST.guestDrawer = null; render(); } else if (ST.blockDrawer) { ST.blockDrawer = null; render(); } else if (ST.drawer) { ST.drawer = null; render(); }
  });
  // keep the day fresh on a host-stand tablet left open all night
  setInterval(function () { if (ST.me && ST.tab === 'today' && !ST.drawer && !ST.pw && document.visibilityState === 'visible') loadTab(); }, 120000);
  setInterval(function () { if (document.visibilityState === 'visible') countEtax(); }, 60000);
  // and the chat list, in case a live update was missed while the screen slept
  setInterval(function () {
    if (ST.me && ST.tab === 'messages' && !ST.sending && document.visibilityState === 'visible') loadInbox().then(function () { if (ST.tab === 'messages') render(); });
  }, 90000);

  // ---------- start ----------
  sb.auth.onAuthStateChange(function (evt) {
    if (evt === 'SIGNED_OUT' && ST.me) { ST.me = null; ST.pw = null; ST.etax = false; ST.etaxNew = 0; renderAuth(); }
    if (evt === 'PASSWORD_RECOVERY') { ST.pw = { recovery: true }; if (ST.me) render(); }
  });
  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) loadMe(); else renderAuth(); }, renderAuth);
})();
