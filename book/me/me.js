/* "My details" form for LINE guests: opened inside LINE (LIFF) from a venue's LINE OA.
   LINE signs the guest in; the guest-profile function checks that sign-in with LINE and saves the details.
   One form for every venue: https://liff.line.me/<LIFF ID>?venue=<venue id> */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {};
  var app = document.getElementById('app');
  var FN = CFG.url + '/functions/v1/guest-profile';

  var W = {
    en: {
      loading: 'Loading', signing_in: 'Signing in with LINE', title: 'Your details',
      intro: 'So {venue} can look after you better: quicker bookings, and your favourites remembered.',
      name: 'Name', phone: 'Phone', email: 'Email (optional)', birthday: 'Birthday (optional)', nationality: 'Nationality (optional)', choose: 'Choose',
      prefs: 'Preferences (optional)', prefs_ph: 'Favourite drinks and dishes, where you like to sit, special occasions',
      consent: 'I agree that {venue} and the other 24 BLVD venues may keep these details to look after my bookings and visits.',
      marketing: 'Send me news and offers from 24 BLVD venues (optional).',
      privacy: 'Privacy note',
      privacy_text: 'We keep your LINE name and picture and the details above. Only the teams of the 24 BLVD venues you talk to can see them. We use them only to look after your bookings and visits, and send news and offers only if you tick that box. You can change these details here at any time. To have them deleted, message the venue in LINE.',
      save: 'Save my details', saving: 'Saving…', saved_h: 'Thank you', saved_p: '{venue} has your details. You can change them here at any time.',
      close: 'Back to the chat', edit: 'Change my details', required: 'required',
      e_name: 'Please add your name.', invalid_phone: 'Please check the phone number.', invalid_email: 'Please check the email address.',
      invalid_birthday: 'Please check the birthday.', consent_required: 'Please tick the box to agree, so we can keep your details.',
      not_configured: 'This form isn’t open yet. Please message us in LINE instead.',
      not_signed_in: 'Your LINE sign-in has expired. Please close this page and open the form again.',
      no_liff: 'Please open this form from the venue’s LINE chat.', e_network: 'Connection problem. Please try again.'
    },
    th: {
      loading: 'กำลังโหลด', signing_in: 'กำลังเข้าสู่ระบบด้วย LINE', title: 'ข้อมูลของคุณ',
      intro: 'เพื่อให้ {venue} ดูแลคุณได้ดียิ่งขึ้น จองได้เร็วขึ้น และจำสิ่งที่คุณชอบได้',
      name: 'ชื่อ', phone: 'เบอร์โทรศัพท์', email: 'อีเมล (ไม่บังคับ)', birthday: 'วันเกิด (ไม่บังคับ)', nationality: 'สัญชาติ (ไม่บังคับ)', choose: 'เลือก',
      prefs: 'สิ่งที่คุณชอบ (ไม่บังคับ)', prefs_ph: 'เครื่องดื่มและอาหารที่ชอบ ที่นั่งที่ชอบ โอกาสพิเศษ',
      consent: 'ฉันยินยอมให้ {venue} และร้านอื่นในเครือ 24 BLVD เก็บข้อมูลนี้ไว้ เพื่อดูแลการจองและการมาใช้บริการของฉัน',
      marketing: 'ส่งข่าวสารและข้อเสนอพิเศษจากร้านในเครือ 24 BLVD ให้ฉัน (ไม่บังคับ)',
      privacy: 'ประกาศความเป็นส่วนตัว',
      privacy_text: 'เราเก็บชื่อและรูปโปรไฟล์ LINE ของคุณ และข้อมูลด้านบน มีเพียงทีมงานของร้านในเครือ 24 BLVD ที่คุณติดต่อเท่านั้นที่เห็นข้อมูลนี้ เราใช้ข้อมูลเพื่อดูแลการจองและการมาใช้บริการของคุณเท่านั้น และจะส่งข่าวสารหรือข้อเสนอพิเศษให้เฉพาะเมื่อคุณเลือกช่องนั้น คุณแก้ไขข้อมูลได้ที่นี่ทุกเมื่อ หากต้องการให้ลบข้อมูล กรุณาส่งข้อความหาร้านทาง LINE',
      save: 'บันทึกข้อมูล', saving: 'กำลังบันทึก…', saved_h: 'ขอบคุณ', saved_p: '{venue} ได้รับข้อมูลของคุณแล้ว คุณแก้ไขได้ที่นี่ทุกเมื่อ',
      close: 'กลับไปที่แชท', edit: 'แก้ไขข้อมูล', required: 'จำเป็น',
      e_name: 'กรุณากรอกชื่อ', invalid_phone: 'กรุณาตรวจสอบเบอร์โทรศัพท์', invalid_email: 'กรุณาตรวจสอบอีเมล',
      invalid_birthday: 'กรุณาตรวจสอบวันเกิด', consent_required: 'กรุณาเลือกช่องยินยอม เพื่อให้เราเก็บข้อมูลของคุณได้',
      not_configured: 'แบบฟอร์มนี้ยังไม่เปิดใช้งาน กรุณาส่งข้อความหาเราทาง LINE',
      not_signed_in: 'การเข้าสู่ระบบ LINE หมดอายุ กรุณาปิดหน้านี้แล้วเปิดแบบฟอร์มอีกครั้ง',
      no_liff: 'กรุณาเปิดแบบฟอร์มนี้จากแชท LINE ของร้าน', e_network: 'การเชื่อมต่อมีปัญหา กรุณาลองอีกครั้ง'
    }
  };
  var lang = (function () {
    var s = null; try { s = localStorage.getItem('blvd_lang'); } catch (e) {}
    if (s === 'th' || s === 'en') return s;
    return /^th/i.test(navigator.language || '') ? 'th' : 'en';
  })();
  var S = { venue: null, venueId: null, view: 'loading', msg: 'loading', error: '', busy: false, idToken: null,
    form: { full_name: '', phone: '', email: '', birthday: '', nationality: '', preferences: '', consent: false, marketing: false } };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function t(k) {
    var s = (W[lang] && W[lang][k]) || W.en[k] || k;
    return s.replace('{venue}', (S.venue && S.venue.name) || '24 BLVD');
  }
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

  // ---------- render ----------
  function shell(inner) {
    return '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a>' +
      '<button class="pill lang" type="button" data-act="lang">' + (lang === 'th' ? 'EN' : 'ไทย') + '</button></div></header>' +
      '<main class="me">' + inner + '<footer class="foot"><span>24 BLVD · Sukhumvit 24, Bangkok</span></footer></main>';
  }
  function head() {
    return '<section class="me-head"><span class="label">' + esc((S.venue && S.venue.name) || '24 BLVD') + '</span>' + (S.view === 'done' ? '' : '<h1>' + esc(t('title')) + '</h1>') +
      (S.view === 'form' ? '<p>' + esc(t('intro')) + '</p>' : '') + '</section>';
  }
  function alertBox() { return S.error ? '<div class="alert" role="alert">' + esc(t(S.error)) + '</div>' : ''; }
  function render() {
    document.documentElement.lang = lang;
    var body;
    if (S.view === 'loading') body = '<p class="loading">' + esc(t(S.msg)) + '…</p>';
    else if (S.view === 'stop') body = alertBox();
    else if (S.view === 'done') body = viewDone();
    else body = viewForm();
    app.innerHTML = shell(head() + body);
  }
  function viewForm() {
    var f = S.form, natList = window.blvdCountries ? window.blvdCountries(lang) : [];
    var field = function (k, type, extra, label) {
      return '<label class="field"><span>' + (label || esc(t(k))) + '</span><input name="' + k + '" type="' + type + '" value="' + esc(f[k]) + '"' + (extra || '') + '></label>';
    };
    var req = ' <b class="req" aria-hidden="true">*</b>';
    return '<form id="me-form" novalidate><div class="fields">' +
      field('full_name', 'text', ' autocomplete="name" maxlength="100" required', esc(t('name')) + req) +
      field('phone', 'tel', ' autocomplete="tel" inputmode="tel" maxlength="30" required', esc(t('phone')) + req) +
      field('email', 'email', ' autocomplete="email" inputmode="email" maxlength="200"') +
      field('birthday', 'date', ' autocomplete="bday" min="1900-01-01" max="' + today() + '"') +
      '<label class="field"><span>' + esc(t('nationality')) + '</span><select name="nationality"><option value="">' + esc(t('choose')) + '</option>' +
        natList.map(function (c) { return '<option value="' + c.code + '"' + (c.code === f.nationality ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('prefs')) + '</span><textarea name="preferences" rows="3" maxlength="1000" placeholder="' + esc(t('prefs_ph')) + '">' + esc(f.preferences) + '</textarea></label>' +
      '</div><div class="fields" style="margin-top:20px">' +
      '<label class="check"><input type="checkbox" name="consent"' + (f.consent ? ' checked' : '') + ' required><span>' + esc(t('consent')) + req + '</span></label>' +
      '<label class="check"><input type="checkbox" name="marketing"' + (f.marketing ? ' checked' : '') + '><span>' + esc(t('marketing')) + '</span></label>' +
      '<details class="privacy"><summary>' + esc(t('privacy')) + '</summary><p>' + esc(t('privacy_text')) + '</p></details></div>' +
      alertBox() + '<button class="btn" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(t(S.busy ? 'saving' : 'save')) + '</button></form>';
  }
  function viewDone() {
    var inClient = window.liff && liff.isInClient && liff.isInClient();
    return '<section class="done"><h2>' + esc(t('saved_h')) + '</h2><p>' + esc(t('saved_p')) + '</p><div class="actions" style="margin-top:20px">' +
      (inClient ? '<button class="btn" type="button" data-act="close">' + esc(t('close')) + '</button>' : '') +
      '<button class="btn ghost" type="button" data-act="edit">' + esc(t('edit')) + '</button></div></section>';
  }

  // ---------- data ----------
  function readForm() {
    var el = document.getElementById('me-form'); if (!el) return;
    Array.prototype.forEach.call(el.elements, function (x) {
      if (!x.name) return;
      S.form[x.name] = x.type === 'checkbox' ? x.checked : x.value;
    });
  }
  function call(action, data) {
    return fetch(FN, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key },
      body: JSON.stringify({ action: action, id_token: S.idToken, venue: S.venueId, data: data })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.ok) { var e = new Error(j.error || 'e_network'); e.code = j.error || 'e_network'; throw e; }
        return j;
      });
    }, function () { var e = new Error('e_network'); e.code = 'e_network'; throw e; });
  }
  function known(code) { return !!W.en[code]; }
  function stop(code) { S.view = 'stop'; S.error = known(code) ? code : 'e_network'; render(); }
  function save() {
    if (S.busy) return;
    readForm();
    var f = S.form;
    S.error = '';
    if (!f.full_name.trim()) S.error = 'e_name';
    else if (f.phone.replace(/\D/g, '').length < 8) S.error = 'invalid_phone';
    else if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) S.error = 'invalid_email';
    else if (!f.consent) S.error = 'consent_required';
    if (S.error) return render();
    S.busy = true; render();
    call('save', {
      full_name: f.full_name.trim(), phone: f.phone.trim(), email: f.email.trim(), birthday: f.birthday || null,
      nationality: f.nationality || null, preferences: f.preferences.trim(), consent: true, marketing: !!f.marketing
    }).then(function () { S.busy = false; S.view = 'done'; render(); window.scrollTo(0, 0); },
      function (e) { S.busy = false; S.error = known(e.code) ? e.code : 'e_network'; render(); });
  }

  // ---------- start ----------
  function venueParam() {
    var p = new URLSearchParams(location.search), v = p.get('venue');
    // LIFF can hand the original query over in "liff.state" before it redirects
    if (!v && p.get('liff.state')) { try { v = new URLSearchParams(p.get('liff.state').replace(/^[^?]*\??/, '')).get('venue'); } catch (e) {} }
    return v ? v.slice(0, 40) : null;
  }
  function settings(venueId) {
    return fetch(CFG.url + '/rest/v1/rpc/guest_form_settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key }, body: JSON.stringify({ p_venue: venueId || '' })
    }).then(function (r) { if (!r.ok) throw new Error('e_network'); return r.json(); });
  }
  function start() {
    S.venueId = venueParam();
    settings(S.venueId).then(function (cfg) {
      S.venue = cfg && cfg.venue || null;
      if (!cfg || !cfg.liff_id) return stop('not_configured');
      if (!window.liff) return stop('no_liff');
      return liff.init({ liffId: cfg.liff_id }).then(function () {
        // the venue can arrive only after LIFF has finished its redirect
        if (!S.venueId && venueParam()) { S.venueId = venueParam(); return settings(S.venueId).then(function (c2) { S.venue = c2 && c2.venue || null; }); }
      }).then(function () {
        if (!liff.isLoggedIn()) { S.msg = 'signing_in'; render(); liff.login({ redirectUri: location.href }); return; }
        S.idToken = liff.getIDToken();
        if (!S.idToken) return stop('not_signed_in');
        if (!localStorageLang()) { var l = (liff.getLanguage && liff.getLanguage()) || ''; if (/^th/i.test(l)) lang = 'th'; else if (l) lang = 'en'; }
        return call('get').then(function (j) {
          var g = j.guest;
          if (g) {
            ['full_name', 'phone', 'email', 'birthday', 'nationality', 'preferences'].forEach(function (k) { if (g[k]) S.form[k] = g[k]; });
            S.form.consent = !!g.data_consent_at; S.form.marketing = !!g.marketing_consent;
          }
          S.view = 'form'; render();
        });
      });
    }).catch(function (e) { stop(e && e.code ? e.code : 'e_network'); });
  }
  function localStorageLang() { try { return localStorage.getItem('blvd_lang'); } catch (e) { return null; } }

  app.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.id === 'me-form') save(); });
  app.addEventListener('click', function (e) {
    var el = e.target.closest('button'); if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'lang') {
      readForm();
      lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {}
      return render();
    }
    if (act === 'close') { try { liff.closeWindow(); } catch (x) {} return; }
    if (act === 'edit') { S.view = 'form'; S.error = ''; return render(); }
  });
  start();
})();
