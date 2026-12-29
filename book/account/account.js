/* My bookings: guests sign in with email or phone and password and see their bookings.
   Accounts are made on the booking page (the guest sets a password); this page never creates one.
   Guest sign-in is kept apart from staff sign-in (its own storage key). The Staff switch on the sign-in
   screen signs staff in with the staff site's own storage key and sends them on to /book/staff/. */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {};
  var app = document.getElementById('app');
  var TZ = CFG.timezone || 'Asia/Bangkok';
  var q = new URLSearchParams(location.search);

  var W = {
    en: {
      kicker: '24 BLVD', title: 'My bookings', intro: 'Your 24 BLVD bookings in one place.',
      email: 'Email', login: 'Email or phone', password: 'Password', sign_in: 'Sign in', signing_in: 'Signing in…',
      forgot: 'Forgot your password?', need_email: 'Type your email first, then tap “Forgot your password?”.',
      sent: 'If {email} has an account, we’ve sent it a link to choose a new password.',
      bad_login: 'That email or phone and password don’t match.', no_account: 'No account yet? Create a password when you book a table.',
      too_many: 'Too many tries. Please wait 15 minutes and try again.',
      new_pass: 'New password (at least 6 characters)', save_pass: 'Save new password', pass_saved: 'Your new password is saved.',
      e_pass: 'Your password needs at least 6 characters.', e_network: 'Connection problem. Please try again.',
      signed_in_as: 'Signed in as {email}', sign_out: 'Sign out', upcoming: 'Coming up', past: 'Past',
      none: 'No bookings yet.', book: 'Book a table', manage: 'Change or cancel', view: 'View booking', loading: 'Loading',
      guest_one: '1 guest', guest_many: '{n} guests', bkk_time: 'Times are Bangkok time.',
      st_confirmed: 'Booked', st_requested: 'Request sent', st_seated: 'Seated', st_finished: 'Visited',
      st_cancelled: 'Cancelled', st_declined: 'Declined', st_no_show: 'Missed',
      tab_bookings: 'Bookings', tab_inbox: 'Inbox', tab_profile: 'Profile', inbox_empty: 'No messages yet.', new_tag: 'New',
      k_deposit_request: 'Deposit request', k_message: 'Message', k_expired: 'Payment time ran out', k_declined: 'Request declined',
      pay_now: 'Pay now', p_name: 'Name', p_phone: 'Phone', p_nat: 'Nationality', choose: 'Choose',
      p_ff: 'Friends & Family: send me promotions and events', p_save: 'Save profile', p_saved: 'Profile saved.',
      e_profile: 'Please check your name and phone number.', p_pass_title: 'Change password', p_pass_save: 'Change password', pass_changed: 'Password changed.',
      as_guest: 'Guest', as_staff: 'Staff', staff_email: 'Staff email', staff_sign_in: 'Sign in to staff site', staff_bad: 'Wrong email or password.',
      staff_note: 'For venue staff. Guests sign in on the Guest tab.', not_staff: 'This account isn’t a staff account. Guests sign in on the Guest tab.',
      staff_signed: 'Signed in to the staff site as {email}.', staff_open: 'Open staff site',
      staff_sent: 'If {email} has a staff account, we’ve emailed a link to set a new password. Check your inbox and spam folder.'
    },
    th: {
      kicker: '24 BLVD', title: 'การจองของฉัน', intro: 'การจองทั้งหมดของคุณที่ร้านในเครือ 24 BLVD',
      email: 'อีเมล', login: 'อีเมลหรือเบอร์โทร', password: 'รหัสผ่าน', sign_in: 'เข้าสู่ระบบ', signing_in: 'กำลังเข้าสู่ระบบ…',
      forgot: 'ลืมรหัสผ่าน?', need_email: 'กรุณาพิมพ์อีเมลก่อน แล้วกด “ลืมรหัสผ่าน?”',
      sent: 'หาก {email} มีบัญชีอยู่ เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปแล้ว',
      bad_login: 'อีเมล/เบอร์โทร หรือรหัสผ่านไม่ถูกต้อง', no_account: 'ยังไม่มีบัญชี? ตั้งรหัสผ่านตอนจองโต๊ะ',
      too_many: 'ลองหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่',
      new_pass: 'รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)', save_pass: 'บันทึกรหัสผ่านใหม่', pass_saved: 'บันทึกรหัสผ่านใหม่แล้ว',
      e_pass: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', e_network: 'การเชื่อมต่อมีปัญหา กรุณาลองอีกครั้ง',
      signed_in_as: 'เข้าสู่ระบบด้วย {email}', sign_out: 'ออกจากระบบ', upcoming: 'การจองที่กำลังจะมาถึง', past: 'ที่ผ่านมา',
      none: 'ยังไม่มีการจอง', book: 'จองโต๊ะ', manage: 'เปลี่ยนหรือยกเลิก', view: 'ดูการจอง', loading: 'กำลังโหลด',
      guest_one: '1 ท่าน', guest_many: '{n} ท่าน', bkk_time: 'เวลาทั้งหมดเป็นเวลากรุงเทพฯ',
      st_confirmed: 'จองแล้ว', st_requested: 'ส่งคำขอแล้ว', st_seated: 'มาถึงแล้ว', st_finished: 'มาใช้บริการแล้ว',
      st_cancelled: 'ยกเลิกแล้ว', st_declined: 'ไม่ได้รับการยืนยัน', st_no_show: 'ไม่ได้มา',
      tab_bookings: 'การจอง', tab_inbox: 'กล่องข้อความ', tab_profile: 'โปรไฟล์', inbox_empty: 'ยังไม่มีข้อความ', new_tag: 'ใหม่',
      k_deposit_request: 'แจ้งชำระมัดจำ', k_message: 'ข้อความ', k_expired: 'หมดเวลาชำระ', k_declined: 'คำขอไม่ได้รับการยืนยัน',
      pay_now: 'ชำระเงิน', p_name: 'ชื่อ', p_phone: 'เบอร์โทร', p_nat: 'สัญชาติ', choose: 'เลือก',
      p_ff: 'Friends & Family: รับโปรโมชันและข่าวกิจกรรม', p_save: 'บันทึกโปรไฟล์', p_saved: 'บันทึกโปรไฟล์แล้ว',
      as_guest: 'ลูกค้า', as_staff: 'พนักงาน', staff_email: 'อีเมลพนักงาน', staff_sign_in: 'เข้าสู่ระบบหน้าพนักงาน', staff_bad: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
      staff_note: 'สำหรับพนักงานของร้าน ลูกค้ากรุณาเข้าสู่ระบบที่แท็บ ลูกค้า', not_staff: 'บัญชีนี้ไม่ใช่บัญชีพนักงาน ลูกค้ากรุณาเข้าสู่ระบบที่แท็บ ลูกค้า',
      staff_signed: 'เข้าสู่ระบบหน้าพนักงานด้วย {email} อยู่แล้ว', staff_open: 'เปิดหน้าพนักงาน',
      staff_sent: 'หาก {email} มีบัญชีพนักงาน เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ทางอีเมลแล้ว กรุณาตรวจกล่องจดหมายและสแปม',
      e_profile: 'กรุณาตรวจสอบชื่อและเบอร์โทร', p_pass_title: 'เปลี่ยนรหัสผ่าน', p_pass_save: 'เปลี่ยนรหัสผ่าน', pass_changed: 'เปลี่ยนรหัสผ่านแล้ว'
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

  var A = { mode: q.get('as') === 'staff' ? 'staff' : 'guest', tab: /^(inbox|profile)$/.test(q.get('tab') || '') ? q.get('tab') : 'bookings', inbox: null, profile: null, ready: false, session: null, recovery: false, busy: false, error: '', note: '', noteSent: false, list: null };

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

  // Guest | Staff switch on the sign-in screen
  function modeBar() {
    return '<div class="acct-tabs login-as" role="tablist">' + ['guest', 'staff'].map(function (k) {
      return '<button class="sq label" type="button" role="tab" data-mode="' + k + '" aria-selected="' + (A.mode === k) + '">' + esc(t('as_' + k)) + '</button>';
    }).join('') + '</div>';
  }
  // the staff site keeps its own sign-in under this key; a second client here uses the same key, so signing in here signs in there
  var STAFF_KEY = 'blvd-bookings-auth', staffSb = null;
  function staffClient() {
    return staffSb || (staffSb = window.supabase.createClient(CFG.url, CFG.key, { auth: { storageKey: STAFF_KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } }));
  }
  function staffSignedAs() {
    try { var x = JSON.parse(localStorage.getItem(STAFF_KEY) || 'null'); return (x && x.user && x.user.email) || ''; } catch (e) { return ''; }
  }
  function viewStaff() {
    var email = (document.getElementById('s-email') || {}).value || A.staffEmail || '', who = staffSignedAs();
    return '<section class="step">' + modeBar() +
      (who ? '<div class="staff-on"><p class="note">' + esc(t('staff_signed', { email: who })) + '</p><a class="btn ghost" href="/book/staff/">' + esc(t('staff_open')) + '</a></div>' : '') +
      '<form id="s-form" class="fields" novalidate>' +
      field('s-email', t('staff_email'), '<input id="s-email" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="200" value="' + esc(email) + '">') +
      field('s-pass', t('password'), '<input id="s-pass" type="password" autocomplete="current-password" maxlength="72">') +
      msgs() + '<button class="btn" id="s-signin" type="submit"' + (A.busy ? ' disabled' : '') + '>' + esc(A.busy ? t('signing_in') : t('staff_sign_in')) + '</button>' +
      '<button class="linkbtn" id="s-forgot" type="button" data-act="s-forgot">' + esc(t('forgot')) + '</button>' +
      '<p class="note">' + esc(t('staff_note')) + '</p></form></section>';
  }
  function viewSignIn() {
    if (A.mode === 'staff') return viewStaff();
    var email = (document.getElementById('a-email') || {}).value || A.email || '';
    return '<section class="step">' + modeBar() + '<form id="a-form" class="fields" novalidate>' +
      field('a-email', t('login'), '<input id="a-email" type="text" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="200" value="' + esc(email) + '">') +
      field('a-pass', t('password'), '<input id="a-pass" type="password" autocomplete="current-password" maxlength="72">') +
      msgs() + '<button class="btn" id="a-signin" type="submit"' + (A.busy ? ' disabled' : '') + '>' + esc(A.busy ? t('signing_in') : t('sign_in')) + '</button>' +
      '<button class="linkbtn" id="a-forgot" type="button" data-act="forgot">' + esc(t('forgot')) + '</button>' +
      '<p class="note">' + esc(t('no_account')) + '</p></form></section>';
  }
  function viewNewPass() {
    return '<section class="step"><form id="p-form" class="fields" novalidate>' +
      field('p-pass', t('new_pass'), '<input id="p-pass" type="password" autocomplete="new-password" minlength="6" maxlength="72">') +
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
  function tabsBar() {
    var email = A.session && A.session.user ? A.session.user.email : '';
    var unread = (A.inbox || []).filter(function (m) { return !m.read; }).length;
    return '<div class="acct-bar"><span class="label dim">' + esc(t('signed_in_as', { email: email })) + '</span></div>' +
      '<div class="acct-tabs" role="tablist">' + ['bookings', 'inbox', 'profile'].map(function (k) {
        return '<button class="sq label" type="button" role="tab" data-tab="' + k + '" aria-selected="' + (A.tab === k) + '">' + esc(t('tab_' + k)) +
          (k === 'inbox' && unread ? ' <span class="badge">' + unread + '</span>' : '') + '</button>';
      }).join('') + '</div>' + msgs();
  }
  function viewAccount() { return A.tab === 'inbox' ? viewInbox() : A.tab === 'profile' ? viewProfile() : viewList(); }
  function viewInbox() {
    var head = tabsBar(); if (!A.inbox) return head + '<p class="loading">' + esc(t('loading')) + '…</p>';
    if (!A.inbox.length) return head + '<p class="note">' + esc(t('inbox_empty')) + '</p>';
    return head + '<div class="bk-list inbox">' + A.inbox.map(function (m) {
      var due = m.kind === 'deposit_request' && m.pay_status === 'due' && m.status === 'requested';
      return '<article class="bk-card msg-card' + (A.unseen && A.unseen[m.id] ? ' unread' : '') + '"><span class="label">' + esc(m.venue) + ' · ' + esc(t('k_' + m.kind)) +
        (A.unseen && A.unseen[m.id] ? ' · <b>' + esc(t('new_tag')) + '</b>' : '') + '</span>' +
        '<span class="label dim">' + esc(when(m.created_at)) + ' · ' + esc(m.ref) + '</span><p class="msg">' + esc(m.body) + '</p>' +
        '<a class="btn' + (due ? '' : ' ghost') + ' manage" href="/book/manage/?t=' + encodeURIComponent(m.token) + '">' + esc(t(due ? 'pay_now' : 'view')) + '</a></article>';
    }).join('') + '</div>';
  }
  function viewProfile() {
    var head = tabsBar(), p = A.profile, out = '<section class="step"><button class="btn ghost" type="button" data-act="signout">' + esc(t('sign_out')) + '</button></section>';
    if (!p) return head + '<p class="loading">' + esc(t('loading')) + '…</p>' + out;
    var nats = window.blvdCountries ? window.blvdCountries(lang) : [];
    nats = nats.filter(function (c) { return c.code === 'TH'; }).concat(nats.filter(function (c) { return c.code !== 'TH'; }));
    return head + '<section class="step"><form id="prof-form" class="fields" novalidate>' +
      field('p-email', t('email'), '<input id="p-email" type="email" value="' + esc(p.email || '') + '" disabled>') +
      field('p-name', t('p_name'), '<input id="p-name" maxlength="100" autocomplete="name" value="' + esc(p.full_name || '') + '">') +
      field('p-phone', t('p_phone'), '<input id="p-phone" type="tel" maxlength="30" autocomplete="tel" value="' + esc(p.phone || '') + '">') +
      field('p-nat', t('p_nat'), '<select id="p-nat"><option value="">' + esc(t('choose')) + '</option>' + nats.map(function (c) {
        return '<option value="' + c.code + '"' + (c.code === p.nationality ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>') +
      (CFG.friends_signup ? '<label class="check"><input type="checkbox" id="p-ff"' + (p.marketing_consent ? ' checked' : '') + '><span>' + esc(t('p_ff')) + '</span></label>' : '') +
      '<button class="btn" type="submit"' + (A.busy ? ' disabled' : '') + '>' + esc(t('p_save')) + '</button></form></section>' +
      '<section class="step"><h2 class="cat-head">' + esc(t('p_pass_title')) + '</h2><form id="pw-form" class="fields" novalidate>' +
      field('pw-new', t('new_pass'), '<input id="pw-new" type="password" autocomplete="new-password" minlength="6" maxlength="72">') +
      '<button class="btn ghost" type="submit"' + (A.busy ? ' disabled' : '') + '>' + esc(t('p_pass_save')) + '</button></form></section>' + out;
  }
  function viewList() {
    var head = tabsBar();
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
    app.innerHTML = shell(A.recovery ? viewNewPass() : A.session ? viewAccount() : viewSignIn());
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
    return claimPending().then(function () { return Promise.all([sb.rpc('booking_my_bookings'), sb.rpc('booking_my_inbox')]); }).then(function (r) {
      if (r[0].error) throw r[0].error;
      A.list = r[0].data || []; A.inbox = (r[1] && r[1].data) || [];
      openTab(A.tab);
    }).catch(function () { A.list = A.list || []; A.inbox = A.inbox || []; A.error = t('e_network'); render(); });
  }
  // opening the inbox marks its messages read; they keep a "New" tag until the guest leaves the tab
  function openTab(k) {
    A.tab = k; A.error = ''; A.note = '';
    if (k === 'inbox' && A.inbox) {
      A.unseen = {}; A.inbox.forEach(function (m) { if (!m.read) { A.unseen[m.id] = true; m.read = true; } });
      if (Object.keys(A.unseen).length) sb.rpc('booking_inbox_read').then(function () {}, function () {});
    } else A.unseen = null;
    if (k === 'profile' && !A.profile) {
      sb.rpc('booking_my_profile').then(function (r) { A.profile = (r && r.data) || {}; render(); }, function () { A.profile = {}; render(); });
    }
    render();
  }
  function saveProfile() {
    var v = function (id) { return document.getElementById(id).value.trim(); };
    var name = v('p-name'), phone = v('p-phone'), nat = v('p-nat') || null, ff = document.getElementById('p-ff') ? document.getElementById('p-ff').checked : !!(A.profile && A.profile.marketing_consent);
    if (!name || phone.replace(/\D/g, '').length < 8) { A.error = t('e_profile'); return render(); }
    A.busy = true; A.error = ''; A.note = ''; render();
    sb.rpc('booking_profile_save', { p_name: name, p_phone: phone, p_nationality: nat, p_marketing: ff }).then(function (r) {
      A.busy = false;
      if (r.error) { A.error = t(/invalid/.test(r.error.message || '') ? 'e_profile' : 'e_network'); return render(); }
      A.profile = r.data; A.note = t('p_saved'); render();
    }, function () { A.busy = false; A.error = t('e_network'); render(); });
  }
  function changePass() {
    var pass = document.getElementById('pw-new').value; A.error = ''; A.note = '';
    if (pass.length < 6) { A.error = t('e_pass'); return render(); }
    A.busy = true; render();
    sb.auth.updateUser({ password: pass }).then(function (r) {
      A.busy = false;
      if (r.error) { A.error = /least|short|weak/i.test(r.error.message || '') ? t('e_pass') : t('e_network'); return render(); }
      A.note = t('pass_changed'); render();
    }, function () { A.busy = false; A.error = t('e_network'); render(); });
  }

  function signIn() {
    var email = document.getElementById('a-email').value.trim(), pass = document.getElementById('a-pass').value;
    A.email = email; A.error = ''; A.note = '';
    if (!email || !pass) { A.error = t('bad_login'); return render(); }
    A.busy = true; render();
    var done = function (r) {
      A.busy = false;
      if (r.error || !r.data.session) { A.error = r.error && /fetch|network/i.test(r.error.message || '') ? t('e_network') : t('bad_login'); return render(); }
      A.session = r.data.session; load();
    }, fail = function () { A.busy = false; A.error = t('e_network'); render(); };
    if (email.indexOf('@') >= 0) return sb.auth.signInWithPassword({ email: email, password: pass }).then(done, fail);
    // a phone number: the guest-login function finds their account and checks the password
    if (email.replace(/\D/g, '').length < 8) { A.busy = false; A.error = t('bad_login'); return render(); }
    fetch(CFG.url + '/functions/v1/guest-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key },
      body: JSON.stringify({ phone: email, password: pass }) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, status: res.status, j: j }; }); })
      .then(function (x) {
        if (!x.ok) { A.busy = false; A.error = x.status === 429 ? t('too_many') : t('bad_login'); return render(); }
        return sb.auth.setSession({ access_token: x.j.access_token, refresh_token: x.j.refresh_token }).then(done, fail);
      }, fail);
  }
  function forgot() {
    var el = document.getElementById('a-email'), email = el ? el.value.trim() : '';
    A.email = email; A.error = ''; A.note = ''; A.noteSent = false;
    if (!email || email.indexOf('@') < 0) { A.error = t('need_email'); return render(); }
    sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/book/account/' }).then(function () {
      A.note = t('sent', { email: email }); A.noteSent = true; render();
    }, function () { A.error = t('e_network'); render(); });
  }
  // staff: sign in with the staff site's key, check the account is staff, then go to the staff site
  function staffSignIn() {
    var email = document.getElementById('s-email').value.trim(), pass = document.getElementById('s-pass').value;
    A.staffEmail = email; A.error = ''; A.note = '';
    if (!email || !pass) { A.error = t('staff_bad'); return render(); }
    A.busy = true; render();
    var c = staffClient(), fail = function () { A.busy = false; A.error = t('e_network'); render(); };
    c.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
      if (r.error || !r.data.session) {
        A.busy = false; A.error = r.error && /fetch|network/i.test(r.error.message || '') ? t('e_network') : t('staff_bad'); return render();
      }
      return c.rpc('booking_me').then(function (x) {
        var v = x && !x.error && x.data && x.data.venues;
        if (v && v.length) { location.href = '/book/staff/'; return; }
        var net = x && x.error && /fetch|network/i.test(x.error.message || '');
        // not staff: drop this sign-in again (this browser only), the guest sign-in is untouched
        return c.auth.signOut({ scope: 'local' }).then(null, function () {}).then(function () {
          A.busy = false; A.error = net ? t('e_network') : t('not_staff'); render();
        });
      });
    }, fail);
  }
  function staffForgot() {
    var el = document.getElementById('s-email'), email = el ? el.value.trim() : '';
    A.staffEmail = email; A.error = ''; A.note = ''; A.noteSent = false;
    if (!email || email.indexOf('@') < 0) { A.error = t('need_email'); return render(); }
    staffClient().auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/book/staff/' }).then(function (r) {
      if (r && r.error) { A.error = /rate|security purposes|seconds/i.test(r.error.message || '') ? t('too_many') : t('e_network'); return render(); }
      A.note = t('staff_sent', { email: email }); A.noteSent = true; render();
    }, function () { A.error = t('e_network'); render(); });
  }
  function savePass() {
    var pass = document.getElementById('p-pass').value; A.error = ''; A.note = '';
    if (pass.length < 6) { A.error = t('e_pass'); return render(); }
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
    if (e.target.id === 's-form') staffSignIn();
    if (e.target.id === 'p-form') savePass();
    if (e.target.id === 'prof-form') saveProfile();
    if (e.target.id === 'pw-form') changePass();
  });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !app.contains(b)) return;
    var act = b.getAttribute('data-act');
    if (act === 'lang') { lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {} return render(); }
    if (act === 'forgot') return forgot();
    if (act === 's-forgot') return staffForgot();
    if (b.hasAttribute('data-mode')) {
      A.mode = b.getAttribute('data-mode') === 'staff' ? 'staff' : 'guest'; A.error = ''; A.note = '';
      try { var m = new URL(location.href); if (A.mode === 'staff') m.searchParams.set('as', 'staff'); else m.searchParams.delete('as'); history.replaceState(null, '', m.pathname + m.search); } catch (x) {}
      return render();
    }
    if (b.hasAttribute('data-tab')) {
      try { var u = new URL(location.href); u.searchParams.set('tab', b.getAttribute('data-tab')); history.replaceState(null, '', u.pathname + u.search); } catch (x) {}
      return openTab(b.getAttribute('data-tab'));
    }
    if (act === 'signout') {
      sb.auth.signOut().then(function () {}, function () {});
      A.session = null; A.list = null; A.inbox = null; A.profile = null; A.error = ''; A.note = ''; return render();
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
