/* My bookings: guests with a 24 BLVD Friends & Family account sign in with email and password and see their bookings.
   Accounts are made on the booking page (tick "Join", choose a password); this page never creates one.
   Guest sign-in is kept apart from staff sign-in (its own storage key). */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {};
  var app = document.getElementById('app');
  var TZ = CFG.timezone || 'Asia/Bangkok';
  var q = new URLSearchParams(location.search);

  var W = {
    en: {
      kicker: 'Friends & Family', title: 'My bookings', intro: 'Your 24 BLVD bookings in one place.',
      email: 'Email', password: 'Password', sign_in: 'Sign in', signing_in: 'Signing in…',
      forgot: 'Forgot your password?', need_email: 'Type your email first, then tap “Forgot your password?”.',
      sent: 'If {email} has an account, we’ve sent it a link to choose a new password.',
      bad_login: 'That email and password don’t match.', no_account: 'No account yet? Tick “Join 24 BLVD Friends & Family” when you book a table.',
      new_pass: 'New password (at least 8 characters)', save_pass: 'Save new password', pass_saved: 'Your new password is saved.',
      e_pass: 'Your password needs at least 8 characters.', e_network: 'Connection problem. Please try again.',
      signed_in_as: 'Signed in as {email}', sign_out: 'Sign out', upcoming: 'Coming up', past: 'Past',
      none: 'No bookings yet.', book: 'Book a table', manage: 'Change or cancel', view: 'View booking', loading: 'Loading',
      guest_one: '1 guest', guest_many: '{n} guests', bkk_time: 'Times are Bangkok time.',
      st_confirmed: 'Booked', st_requested: 'Request sent', st_seated: 'Seated', st_finished: 'Visited',
      st_cancelled: 'Cancelled', st_declined: 'Declined', st_no_show: 'Missed'
    },
    th: {
      kicker: 'Friends & Family', title: 'การจองของฉัน', intro: 'การจองทั้งหมดของคุณที่ร้านในเครือ 24 BLVD',
      email: 'อีเมล', password: 'รหัสผ่าน', sign_in: 'เข้าสู่ระบบ', signing_in: 'กำลังเข้าสู่ระบบ…',
      forgot: 'ลืมรหัสผ่าน?', need_email: 'กรุณาพิมพ์อีเมลก่อน แล้วกด “ลืมรหัสผ่าน?”',
      sent: 'หาก {email} มีบัญชีอยู่ เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปแล้ว',
      bad_login: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง', no_account: 'ยังไม่มีบัญชี? ติ๊ก “สมัคร 24 BLVD Friends & Family” ตอนจองโต๊ะ',
      new_pass: 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)', save_pass: 'บันทึกรหัสผ่านใหม่', pass_saved: 'บันทึกรหัสผ่านใหม่แล้ว',
      e_pass: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร', e_network: 'การเชื่อมต่อมีปัญหา กรุณาลองอีกครั้ง',
      signed_in_as: 'เข้าสู่ระบบด้วย {email}', sign_out: 'ออกจากระบบ', upcoming: 'การจองที่กำลังจะมาถึง', past: 'ที่ผ่านมา',
      none: 'ยังไม่มีการจอง', book: 'จองโต๊ะ', manage: 'เปลี่ยนหรือยกเลิก', view: 'ดูการจอง', loading: 'กำลังโหลด',
      guest_one: '1 ท่าน', guest_many: '{n} ท่าน', bkk_time: 'เวลาทั้งหมดเป็นเวลากรุงเทพฯ',
      st_confirmed: 'จองแล้ว', st_requested: 'ส่งคำขอแล้ว', st_seated: 'มาถึงแล้ว', st_finished: 'มาใช้บริการแล้ว',
      st_cancelled: 'ยกเลิกแล้ว', st_declined: 'ไม่ได้รับการยืนยัน', st_no_show: 'ไม่ได้มา'
    }
  };
  var lang = (function () {
    var s = null; try { s = localStorage.getItem('blvd_lang'); } catch (e) {}
    if (q.get('lang') === 'th' || q.get('lang') === 'en') return q.get('lang');
    if (s === 'th' || s === 'en') return s;
    return /^th/i.test(navigator.language || '') ? 'th' : 'en';
  })();
  function t(k, v) {
    var s = (W[lang] && W[lang][k]) || W.en[k] || k;
    return v ? s.replace(/\{(\w+)\}/g, function (_, x) { return v[x] == null ? '' : v[x]; }) : s;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function when(iso) {
    var d = new Date(iso), loc = lang === 'th' ? 'th-TH' : 'en-GB';
    return new Intl.DateTimeFormat(loc, { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(d) + ' · ' +
      new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  }

  if (!CFG.url || !CFG.key || !window.supabase) { app.textContent = 'This page is not available right now.'; return; }
  var sb = window.supabase.createClient(CFG.url, CFG.key, {
    auth: { storageKey: 'blvd-guest-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  var A = { ready: false, session: null, recovery: false, busy: false, error: '', note: '', noteSent: false, list: null };

  function shell(inner) {
    return '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a>' +
      '<button class="pill lang" type="button" data-act="lang">' + (lang === 'th' ? 'EN' : 'ไทย') + '</button></div></header>' +
      '<main><section class="hero"><div><span class="label">' + esc(t('kicker')) + '</span><h1>' + esc(t('title')) + '</h1>' +
      '<p class="tag">' + esc(t('intro')) + '</p></div></section>' + inner +
      '<footer class="foot"><span>24 BLVD · Sukhumvit 24, Bangkok</span><span>' + esc(t('bkk_time')) + '</span>' +
      '<a href="/book/">' + esc(t('book')) + '</a></footer></main>';
  }
  function msgs() {
    return (A.error ? '<div class="alert" role="alert">' + esc(A.error) + '</div>' : '') +
      (A.note ? '<p class="note' + (A.noteSent ? ' sent' : '') + '">' + esc(A.note) + '</p>' : '');
  }
  function field(id, label, control) { return '<label class="field" for="' + id + '"><span>' + esc(label) + '</span>' + control + '</label>'; }

  function viewSignIn() {
    var email = (document.getElementById('a-email') || {}).value || A.email || '';
    return '<section class="step"><form id="a-form" class="fields" novalidate>' +
      field('a-email', t('email'), '<input id="a-email" type="email" autocomplete="email" maxlength="200" value="' + esc(email) + '">') +
      field('a-pass', t('password'), '<input id="a-pass" type="password" autocomplete="current-password" maxlength="72">') +
      msgs() + '<button class="btn" id="a-signin" type="submit"' + (A.busy ? ' disabled' : '') + '>' + esc(A.busy ? t('signing_in') : t('sign_in')) + '</button>' +
      '<button class="linkbtn" id="a-forgot" type="button" data-act="forgot">' + esc(t('forgot')) + '</button>' +
      '<p class="note">' + esc(t('no_account')) + '</p></form></section>';
  }
  function viewNewPass() {
    return '<section class="step"><form id="p-form" class="fields" novalidate>' +
      field('p-pass', t('new_pass'), '<input id="p-pass" type="password" autocomplete="new-password" minlength="8" maxlength="72">') +
      msgs() + '<button class="btn" type="submit"' + (A.busy ? ' disabled' : '') + '>' + esc(t('save_pass')) + '</button></form></section>';
  }
  function card(b, upcoming) {
    var n = b.party_size;
    return '<article class="bk-card"><span class="label">' + esc(b.venue) + '</span><h3>' + esc(when(b.starts_at)) + '</h3>' +
      '<p>' + esc(n === 1 ? t('guest_one') : t('guest_many', { n: n })) + ' · ' + esc(b.ref) + ' · ' + esc(t('st_' + b.status)) + '</p>' +
      (b.location_note ? '<span class="label dim">' + esc(b.location_note) + '</span>' : '') +
      (b.guest_message ? '<p class="msg">' + esc(b.guest_message) + '</p>' : '') +
      (upcoming ? '<a class="btn ghost manage" href="/book/manage/?t=' + encodeURIComponent(b.token) + '">' + esc(t(b.guest_changes === false ? 'view' : 'manage')) + '</a>' : '') + '</article>';
  }
  function viewList() {
    var email = A.session && A.session.user ? A.session.user.email : '';
    var head = '<div class="acct-bar"><span class="label dim">' + esc(t('signed_in_as', { email: email })) + '</span>' +
      '<button class="linkbtn" type="button" data-act="signout">' + esc(t('sign_out')) + '</button></div>' + msgs();
    if (!A.list) return head + '<p class="loading">' + esc(t('loading')) + '…</p>';
    var soon = Date.now() - 4 * 3600e3;
    var up = A.list.filter(function (b) { return ['confirmed', 'requested', 'seated'].indexOf(b.status) >= 0 && Date.parse(b.starts_at) >= soon; })
      .sort(function (x, y) { return Date.parse(x.starts_at) - Date.parse(y.starts_at); });
    var past = A.list.filter(function (b) { return up.indexOf(b) < 0; });
    if (!A.list.length) return head + '<p class="note">' + esc(t('none')) + '</p><a class="btn" href="/book/">' + esc(t('book')) + '</a>';
    return head +
      (up.length ? '<section class="bk-up"><h2 class="cat-head">' + esc(t('upcoming')) + '</h2><div class="bk-list">' + up.map(function (b) { return card(b, true); }).join('') + '</div></section>' : '') +
      (past.length ? '<section class="bk-past"><h2 class="cat-head">' + esc(t('past')) + '</h2><div class="bk-list">' + past.map(function (b) { return card(b, false); }).join('') + '</div></section>' : '') +
      '<a class="btn ghost" href="/book/">' + esc(t('book')) + '</a>';
  }
  function render() {
    document.documentElement.lang = lang;
    if (!A.ready) { app.innerHTML = shell('<p class="loading">' + esc(t('loading')) + '…</p>'); return; }
    app.innerHTML = shell(A.recovery ? viewNewPass() : A.session ? viewList() : viewSignIn());
  }

  // bookings made with an email that already had an account wait here until the guest signs in
  function claimPending() {
    var c = []; try { c = JSON.parse(localStorage.getItem('blvd_claim') || '[]'); } catch (e) {}
    if (!c.length) return Promise.resolve();
    return Promise.all(c.map(function (tok) { return sb.rpc('booking_claim', { p_token: tok }); })).then(function () {
      try { localStorage.removeItem('blvd_claim'); } catch (e) {}
    });
  }
  function load() {
    A.list = null; render();
    return claimPending().then(function () { return sb.rpc('booking_my_bookings'); }).then(function (r) {
      if (r.error) throw r.error;
      A.list = r.data || []; render();
    }).catch(function () { A.list = []; A.error = t('e_network'); render(); });
  }

  function signIn() {
    var email = document.getElementById('a-email').value.trim(), pass = document.getElementById('a-pass').value;
    A.email = email; A.error = ''; A.note = '';
    if (!email || !pass) { A.error = t('bad_login'); return render(); }
    A.busy = true; render();
    sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
      A.busy = false;
      if (r.error || !r.data.session) { A.error = r.error && /fetch|network/i.test(r.error.message || '') ? t('e_network') : t('bad_login'); return render(); }
      A.session = r.data.session; load();
    }, function () { A.busy = false; A.error = t('e_network'); render(); });
  }
  function forgot() {
    var el = document.getElementById('a-email'), email = el ? el.value.trim() : '';
    A.email = email; A.error = ''; A.note = ''; A.noteSent = false;
    if (!email) { A.error = t('need_email'); return render(); }
    sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/book/account/' }).then(function () {
      A.note = t('sent', { email: email }); A.noteSent = true; render();
    }, function () { A.error = t('e_network'); render(); });
  }
  function savePass() {
    var pass = document.getElementById('p-pass').value; A.error = ''; A.note = '';
    if (pass.length < 8) { A.error = t('e_pass'); return render(); }
    A.busy = true; render();
    sb.auth.updateUser({ password: pass }).then(function (r) {
      A.busy = false;
      if (r.error) { A.error = /least|short|weak/i.test(r.error.message || '') ? t('e_pass') : t('e_network'); return render(); }
      A.recovery = false; A.note = t('pass_saved'); load();
    }, function () { A.busy = false; A.error = t('e_network'); render(); });
  }

  app.addEventListener('submit', function (e) {
    e.preventDefault();
    if (A.busy) return;
    if (e.target.id === 'a-form') signIn();
    if (e.target.id === 'p-form') savePass();
  });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !app.contains(b)) return;
    var act = b.getAttribute('data-act');
    if (act === 'lang') { lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {} return render(); }
    if (act === 'forgot') return forgot();
    if (act === 'signout') {
      sb.auth.signOut().then(function () {}, function () {});
      A.session = null; A.list = null; A.error = ''; A.note = ''; return render();
    }
  });

  sb.auth.onAuthStateChange(function (ev, session) {
    if (ev === 'PASSWORD_RECOVERY') { A.recovery = true; A.session = session; A.ready = true; render(); }
  });
  render();
  sb.auth.getSession().then(function (r) {
    A.ready = true;
    A.session = (r.data && r.data.session) || null;
    if (A.recovery) return render();
    if (A.session) load(); else render();
  }, function () { A.ready = true; render(); });
})();
