// 24 BLVD — privacy notice for e-Tax invoice requests (Thailand's Personal Data Protection Act, section 23).
// The company names come from Settings → e-Tax, so this page always matches the form.
// If what is collected, who receives it or how long it is kept ever changes, change the words here too.
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {}, esc = window.ETAX.esc, app = document.getElementById('app'), q = new URLSearchParams(location.search), venues = [];
  var MAIL = '<a href="mailto:info@24blvd.com">info@24blvd.com</a>';

  var W = {
    en: {
      title: 'Privacy', label: 'e-Tax invoice request', a: 'Your', b: 'privacy.', updated: 'Updated 03/01/2027',
      intro: 'How we use the details you send when you request a tax invoice, under Thailand’s Personal Data Protection Act B.E. 2562 (2019).',
      h1: 'Who is responsible', who: 'The company that issued your bill is responsible for your details.', who_none: 'The company that issued your bill is responsible for your details. Its name is shown on the request form.',
      contact: 'Contact: {mail}, 88/2, 88/9 Sukhumvit 24 Alley, Khlong Toei, Bangkok 10110.',
      h2: 'What we collect', what: ['Your name, or your company’s name and branch', 'Tax ID or Thai ID number', 'Address, postcode, phone and email', 'The bill number, date and total, and your bill photo'],
      tech: 'We also keep a scrambled form of your internet address, usually for about a day, to stop misuse of the form.',
      h3: 'Why we use it', why: 'To check your bill, issue your tax invoice and send it to you, and to contact you if something must be corrected. The law requires tax invoices to have correct details, and requires us to keep tax records. Without these details, we cannot issue your tax invoice.',
      h4: 'Who can see it', see: ['Staff who handle tax invoices for the venue', 'Companies that run our systems for us: data storage (Supabase, kept in Singapore), email (Resend, based in the United States) and our e-Tax system', 'The Revenue Department, when the law requires it'],
      h5: 'How long we keep it', keep: ['Bill photo: deleted after 90 days', 'Request details: for as long as tax law requires us to keep records, which is 5 to 7 years'],
      h6: 'Your rights', rights: 'You may ask to see your details or receive a copy, correct them, delete them, limit or object to how we use them, or withdraw your consent. We may have to keep some details when the law requires it.',
      ask: 'Write to {mail}. You may also complain to Thailand’s Personal Data Protection Committee.'
    },
    th: {
      title: 'ความเป็นส่วนตัว', label: 'คำขอใบกำกับภาษี (e-Tax)', a: 'ความเป็น', b: 'ส่วนตัว', updated: 'ปรับปรุงเมื่อ 03/01/2027',
      intro: 'เราใช้ข้อมูลที่คุณส่งเมื่อขอใบกำกับภาษีอย่างไร ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',
      h1: 'ใครรับผิดชอบข้อมูล', who: 'บริษัทที่ออกบิลของคุณเป็นผู้รับผิดชอบข้อมูลของคุณ', who_none: 'บริษัทที่ออกบิลของคุณเป็นผู้รับผิดชอบข้อมูลของคุณ ชื่อบริษัทแสดงอยู่ในแบบฟอร์มคำขอ',
      contact: 'ติดต่อ: {mail} หรือ 88/2, 88/9 ซอยสุขุมวิท 24 เขตคลองเตย กรุงเทพฯ 10110',
      h2: 'ข้อมูลที่เราเก็บ', what: ['ชื่อของคุณ หรือชื่อบริษัทและสาขา', 'เลขประจำตัวผู้เสียภาษีหรือเลขบัตรประชาชน', 'ที่อยู่ รหัสไปรษณีย์ เบอร์โทร และอีเมล', 'เลขที่บิล วันที่ ยอดรวม และรูปบิล'],
      tech: 'เราเก็บที่อยู่อินเทอร์เน็ตของคุณในรูปแบบที่เข้ารหัสไว้โดยปกติประมาณ 1 วัน เพื่อป้องกันการใช้แบบฟอร์มในทางที่ผิด',
      h3: 'เราใช้ข้อมูลเพื่ออะไร', why: 'เพื่อตรวจสอบบิล ออกใบกำกับภาษีและส่งให้คุณ และติดต่อคุณหากต้องแก้ไขข้อมูล กฎหมายกำหนดให้ใบกำกับภาษีมีข้อมูลที่ถูกต้อง และให้เราเก็บหลักฐานทางภาษี หากไม่ได้รับข้อมูลเหล่านี้ เราจะออกใบกำกับภาษีให้ไม่ได้',
      h4: 'ใครเห็นข้อมูลได้บ้าง', see: ['พนักงานที่ดูแลใบกำกับภาษีของร้าน', 'บริษัทที่ดูแลระบบให้เรา ได้แก่ ระบบจัดเก็บข้อมูล (Supabase เก็บในสิงคโปร์) ระบบอีเมล (Resend ในสหรัฐอเมริกา) และระบบ e-Tax ของเรา', 'กรมสรรพากร เมื่อกฎหมายกำหนด'],
      h5: 'เราเก็บข้อมูลไว้นานเท่าไร', keep: ['รูปบิล: ลบหลัง 90 วัน', 'รายละเอียดคำขอ: ตามระยะเวลาที่กฎหมายภาษีกำหนดให้เก็บหลักฐาน คือ 5 ถึง 7 ปี'],
      h6: 'สิทธิของคุณ', rights: 'คุณขอดูหรือขอสำเนาข้อมูล แก้ไข ลบ จำกัดหรือคัดค้านการใช้ข้อมูล หรือถอนความยินยอมได้ แต่เราอาจต้องเก็บข้อมูลบางส่วนไว้เมื่อกฎหมายกำหนด',
      ask: 'เขียนถึงเราที่ {mail} และคุณร้องเรียนต่อคณะกรรมการคุ้มครองข้อมูลส่วนบุคคลได้'
    }
  };
  var lang = W[q.get('lang')] ? q.get('lang') : (function () { try { var s = localStorage.getItem('blvd_lang'); if (W[s]) return s; } catch (e) {} return /^en/i.test(navigator.language || '') ? 'en' : 'th'; })();

  function render() {
    var w = W[lang], list = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }, h = function (x) { return '<h2>' + esc(x) + '</h2>'; }, p = function (x) { return '<p>' + esc(x).replace('{mail}', MAIL) + '</p>'; };
    document.documentElement.lang = lang; document.title = w.title + ' · 24 BLVD';
    app.innerHTML = '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD"><span class="logo"></span></a>' +
      '<button class="pill" type="button" data-act="lang" lang="' + (lang === 'th' ? 'en' : 'th') + '">' + (lang === 'th' ? 'EN' : 'ไทย') + '</button></div></header><main>' +
      '<section class="et-hero"><span class="label">' + esc(w.label) + '</span><h1>' + esc(w.a) + (lang === 'th' ? '' : '<br>') + '<em>' + esc(w.b) + '</em></h1><p class="tag">' + esc(w.intro) + '</p></section>' +
      '<article class="et-doc">' + h(w.h1) + p(venues.length ? w.who : w.who_none) +
      (venues.length ? '<dl class="facts">' + venues.map(function (v) { return '<div><dt>' + esc(v.name) + '</dt><dd>' + esc(lang === 'th' ? v.seller_name_th || v.seller_name : v.seller_name) + '</dd></div>'; }).join('') + '</dl>' : '') + p(w.contact) +
      h(w.h2) + list(w.what) + p(w.tech) + h(w.h3) + p(w.why) + h(w.h4) + list(w.see) + h(w.h5) + list(w.keep) + h(w.h6) + p(w.rights) + p(w.ask) + '<p class="dim">' + esc(w.updated) + '</p></article></main>';
  }
  app.addEventListener('click', function (e) {
    if (!e.target.closest('[data-act="lang"]')) return;
    lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {} render();
  });
  render();
  fetch(CFG.url + '/rest/v1/rpc/etax_forms', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key }, body: '{}' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { venues = ((j && j.venues) || []).filter(function (v) { return v.mode !== 'off' && v.seller_name; }); if (venues.length) render(); }, function () {});
})();
