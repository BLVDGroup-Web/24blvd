/* 24 BLVD — customer form to request an e-Tax invoice. Staff send the link (or print it as a QR): /etax/ lets the customer
   choose the venue on the bill, /etax/?venue=<id> has that venue chosen already.
   It only collects the details and a bill photo. Staff issue the e-Tax in their own system (see /etax/staff/).
   The rules are checked again by the server; this page checks first so people see mistakes straight away. */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {}, X = window.ETAX, esc = X.esc;
  var app = document.getElementById('app'), q = new URLSearchParams(location.search);
  var LINK = q.get('venue') || '', MAX_SIDE = 2000,
    FIX = q.get('fix') || '';                                       // correction link from the email: opens the customer's own request, once, for 7 days

  var W = {
    th: {
      title: 'ขอใบกำกับภาษี', title_a: 'ขอ', title_b: 'ใบกำกับภาษี', label: 'ใบกำกับภาษีอิเล็กทรอนิกส์ (e-Tax)', intro: 'กรอกข้อมูลและแนบรูปบิล พนักงานจะตรวจสอบและส่งใบกำกับภาษีให้ทางอีเมล',
      seller: 'สำหรับบิลของ {venue} ออกโดย {seller}', test: 'โหมดทดสอบ: คำขอที่ส่งตอนนี้ใช้ทดสอบเท่านั้น จะไม่มีการออกใบกำกับภาษี',
      s1: 'บิลของคุณ', venue: 'ร้านที่ออกบิล', any_venue: 'ร้าน', any_seller: 'บริษัทผู้ออกบิล', invalid_venue: 'เลือกร้านที่ออกบิล', s2: 'ข้อมูลลูกค้า', s3: 'ส่งคำขอ',
      take: 'ถ่ายรูปบิล', pick: 'เลือกรูปจากเครื่อง', retake: 'ถ่ายใหม่', photo_hint: 'ถ่ายให้เห็นทั้งใบ อ่านเลขที่บิล วันที่ และยอดรวมได้ชัด', photo_alt: 'รูปบิลที่แนบ', reading: 'กำลังเปิดรูป…',
      receipt_no: 'เลขที่บิล / ใบเสร็จ', receipt_date: 'วันที่ในบิล', date_hint: 'ย้อนหลังได้ไม่เกิน {n} วัน', date_today: 'เฉพาะบิลของวันนี้', total: 'ยอดรวมในบิล (บาท)',
      buyer_type: 'ออกใบกำกับภาษีในนาม', company: 'บริษัท / นิติบุคคลไทย', person: 'บุคคลธรรมดา',
      c_name: 'ชื่อบริษัท (ตามที่จดทะเบียน)', p_name: 'ชื่อ-นามสกุล', c_tax: 'เลขประจำตัวผู้เสียภาษี (13 หลัก)', p_tax: 'เลขบัตรประชาชน (13 หลัก)', photo: 'รูปบิล', need_all: 'กรุณากรอกทุกช่องที่มีเครื่องหมาย *', empty: 'กรุณากรอกช่องนี้',
      branch: 'สำนักงาน', head: 'สำนักงานใหญ่', branch_opt: 'สาขา', branch_no: 'เลขที่สาขา (ตัวเลขไม่เกิน 5 หลัก)',
      address: 'ที่อยู่ (ตามที่ต้องการให้แสดงในใบกำกับภาษี)', postcode: 'รหัสไปรษณีย์', email: 'อีเมลสำหรับรับใบกำกับภาษี', phone: 'เบอร์โทร',
      cond: 'เงื่อนไข', c1: 'ข้อมูลที่ลูกค้ากรอกต้องถูกต้อง หากเกิน {n} วันนับจากวันที่ในบิล จะไม่สามารถออกใบกำกับภาษีได้', c1_today: 'ข้อมูลที่ลูกค้ากรอกต้องถูกต้อง และออกใบกำกับภาษีได้เฉพาะบิลของวันนี้เท่านั้น',
      c2: 'หากคำขอถูกปฏิเสธเนื่องจากข้อมูลไม่ถูกต้อง และไม่ได้แก้ไขภายใน {fix} วัน จะไม่ดำเนินการออกใบกำกับภาษีให้',
      fix_a: 'แก้ไข', fix_b: 'ข้อมูล', fix_intro: 'นี่คือข้อมูลที่คุณส่งไว้ แก้ไขเฉพาะส่วนที่ไม่ถูกต้องแล้วกดส่ง', fix_what: 'ข้อมูลที่ต้องแก้ไข', fix_by: 'กรุณาส่งภายในวันที่ {until} · เลขอ้างอิง {ref}',
      fix_photo: 'เรามีรูปบิลของคุณแล้ว แนบรูปใหม่เฉพาะเมื่อรูปเดิมไม่ชัดหรือไม่ถูกต้อง', fix_send: 'ส่งข้อมูลที่แก้ไข', fix_done: 'ส่งการแก้ไขแล้ว',
      fix_gone: 'ลิงก์นี้ใช้ไม่ได้แล้ว', fix_gone_text: 'อาจส่งการแก้ไขไปแล้ว หรือเกิน {fix} วันที่กำหนด หากมีคำถามกรุณาติดต่อพนักงาน', fix_expired: 'ลิงก์นี้ใช้ไปแล้วหรือเกินกำหนดแล้ว กรุณาติดต่อพนักงาน',
      agree: 'ข้อมูลข้างต้นถูกต้อง ยอมรับเงื่อนไข และยินยอมให้ {seller} ใช้ข้อมูลและรูปบิลนี้เพื่อออกใบกำกับภาษี',
      privacy: 'เราใช้ข้อมูลของคุณอย่างไร', privacy_text: 'เฉพาะพนักงานที่ดูแลใบกำกับภาษีของ {venue} เท่านั้นที่เห็นข้อมูลนี้ รูปบิลจะถูกลบหลัง 90 วัน ส่วนรายละเอียดคำขอเก็บไว้เป็นหลักฐานทางภาษี หากต้องการสอบถามเรื่องข้อมูลของคุณ ติดต่อ info@24blvd.com',
      send: 'ส่งคำขอ', sending: 'กำลังส่ง…', done: 'ส่งคำขอแล้ว', ref: 'เลขอ้างอิง', done_text: 'พนักงานจะตรวจสอบบิล แล้วส่งใบกำกับภาษีไปที่ {email} หากข้อมูลไม่ชัดเจน เราจะติดต่อกลับ',
      keep: 'หากยังมีบิลกระดาษอยู่ กรุณาเก็บไว้จนกว่าจะได้รับใบกำกับภาษี', again: 'ส่งบิลอีกใบ', f_bill: 'บิล', f_total: 'ยอดรวม', f_name: 'ออกในนาม', baht: 'บาท',
      closed: 'ยังไม่เปิดรับคำขอ', closed_text: 'แบบฟอร์มนี้ยังไม่เปิดใช้งาน กรุณาสอบถามพนักงาน', load_fail: 'เปิดแบบฟอร์มไม่ได้', load_text: 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง', retry: 'ลองอีกครั้ง',
      e_fix: 'กรุณาแก้ไขช่องที่แจ้งไว้ แล้วส่งอีกครั้ง',
      invalid_photo: 'กรุณาแนบรูปบิล', photo_bad: 'เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่ หรือเลือกไฟล์ JPG หรือ PNG', invalid_receipt_no: 'กรอกเลขที่บิลตามที่พิมพ์ในบิล', invalid_receipt_date: 'เลือกวันที่ในบิล',
      bill_in_future: 'วันที่ในบิลเป็นวันในอนาคต กรุณาตรวจสอบ', bill_too_old: 'บิลนี้เกิน {n} วันแล้ว กรุณาติดต่อพนักงาน', invalid_total: 'กรอกยอดรวมเป็นตัวเลข เช่น 1,250.00',
      invalid_name: 'กรอกชื่อที่จะแสดงในใบกำกับภาษี', invalid_tax_id: 'เลข 13 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', invalid_person_id: 'เลขบัตรประชาชนไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', invalid_branch: 'กรอกเลขที่สาขา เช่น 00001',
      invalid_address: 'กรอกที่อยู่ให้ครบ', invalid_postcode: 'รหัสไปรษณีย์ไม่ถูกต้อง', invalid_email: 'อีเมลไม่ถูกต้อง', invalid_phone: 'กรอกเบอร์โทรที่ติดต่อได้', invalid_agree: 'กรุณายืนยันข้อมูลและยอมรับเงื่อนไข',
      form_closed: 'แบบฟอร์มปิดแล้ว กรุณาสอบถามพนักงาน', too_many: 'มีการส่งหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่ หรือแจ้งพนักงาน', photo_failed: 'ส่งรูปไม่สำเร็จ กรุณากดส่งอีกครั้ง',
      offline: 'เชื่อมต่อไม่ได้ ข้อมูลที่กรอกยังอยู่ กรุณากดส่งอีกครั้ง', server_error: 'ระบบขัดข้อง กรุณากดส่งอีกครั้ง หรือแจ้งพนักงาน'
    },
    en: {
      title: 'Tax invoice', title_a: 'Tax', title_b: 'invoice.', label: 'e-Tax invoice request', intro: 'Add your details and a photo of your bill. Our staff check it and email your tax invoice.',
      seller: 'For {venue} bills, issued by {seller}', test: 'Test mode: requests sent now are only for testing. No tax invoice will be issued.',
      s1: 'Your bill', venue: 'Venue on the bill', any_venue: 'the venue', any_seller: 'the company that issued my bill', invalid_venue: 'Choose the venue your bill is from.', s2: 'Guest Information', s3: 'Send',
      take: 'Take a photo of the bill', pick: 'Choose a photo', retake: 'Take it again', photo_hint: 'Show the whole bill. The bill number, date and total must be easy to read.', photo_alt: 'Your bill photo', reading: 'Opening the photo…',
      receipt_no: 'Bill / receipt number', receipt_date: 'Date on the bill', date_hint: 'Up to {n} days ago', date_today: 'Today’s bills only', total: 'Total on the bill (THB)',
      buyer_type: 'Issue the tax invoice to', company: 'Thai company', person: 'Person',
      c_name: 'Registered company name', p_name: 'Full name', c_tax: 'Tax ID (13 digits)', p_tax: 'Thai ID number (13 digits)', photo: 'Bill photo', need_all: 'Please fill in every box marked *.', empty: 'Please fill this in.',
      branch: 'Office', head: 'Head office', branch_opt: 'Branch', branch_no: 'Branch number (up to 5 digits)',
      address: 'Address (as it should appear on the invoice)', postcode: 'Postcode', email: 'Email for the tax invoice', phone: 'Phone',
      cond: 'Conditions', c1: 'All the information you enter must be correct. We can’t issue a tax invoice more than {n} days after the date on the bill.', c1_today: 'All the information you enter must be correct. We can only issue a tax invoice on the date of the bill.',
      c2: 'If your request is rejected because of incorrect information and you don’t correct it within {fix} days, we won’t process the tax invoice.',
      fix_a: 'Correct', fix_b: 'your details.', fix_intro: 'These are the details you sent. Change only what’s wrong, then send it.', fix_what: 'What to correct', fix_by: 'Please send it by {until}. Reference {ref}.',
      fix_photo: 'We already have your bill photo. Add a new one only if the first wasn’t clear or correct.', fix_send: 'Send correction', fix_done: 'Correction sent',
      fix_gone: 'This link no longer works', fix_gone_text: 'Your correction may already be in, or the {fix} days have passed. If you have a question, please ask our staff.', fix_expired: 'This link has been used or its time has passed. Please contact our staff.',
      agree: 'These details are correct, I accept the conditions, and {seller} may use them and the bill photo to issue my tax invoice.',
      privacy: 'How we use your details', privacy_text: 'Only the staff who handle tax invoices for {venue} can see your details. The bill photo is deleted after 90 days. We keep the request details for our tax records. Questions about your data: info@24blvd.com',
      send: 'Send request', sending: 'Sending…', done: 'Request sent', ref: 'Reference', done_text: 'Our staff will check your bill, then send the tax invoice to {email}. If anything isn’t clear, we’ll contact you.',
      keep: 'If you still have the paper bill, please keep it until your tax invoice arrives.', again: 'Send another bill', f_bill: 'Bill', f_total: 'Total', f_name: 'Issued to', baht: 'THB',
      closed: 'Not open yet', closed_text: 'This form isn’t open right now. Please ask our staff.', load_fail: 'The form didn’t load', load_text: 'Check your connection and try again.', retry: 'Try again',
      e_fix: 'Please fix the marked boxes, then send again.',
      invalid_photo: 'Add a photo of your bill.', photo_bad: 'We can’t open that photo. Take a new one, or choose a JPG or PNG.', invalid_receipt_no: 'Enter the number printed on the bill.', invalid_receipt_date: 'Choose the date on the bill.',
      bill_in_future: 'That date is in the future. Please check it.', bill_too_old: 'This bill is more than {n} days old. Please contact our staff.', invalid_total: 'Enter the total as a number, like 1,250.00.',
      invalid_name: 'Enter the name to show on the invoice.', invalid_tax_id: 'That 13-digit number isn’t valid. Please check it.', invalid_person_id: 'That ID number isn’t valid. Please check it.', invalid_branch: 'Enter the branch number, like 00001.',
      invalid_address: 'Enter the full address.', invalid_postcode: 'That postcode doesn’t look right.', invalid_email: 'That email doesn’t look right.', invalid_phone: 'Enter a phone number we can reach you on.', invalid_agree: 'Please confirm your details and accept the conditions.',
      form_closed: 'The form has just closed. Please ask our staff.', too_many: 'Too many requests from this connection. Wait a while and try again, or tell our staff.', photo_failed: 'The photo didn’t go through. Please press send again.',
      offline: 'No connection. Your details are still here: press send again.', server_error: 'Something went wrong. Press send again, or tell our staff.'
    }
  };
  var lang = (function () {
    if (W[q.get('lang')]) return q.get('lang');
    try { var s = localStorage.getItem('blvd_lang'); if (W[s]) return s; } catch (e) {}
    return /^th/i.test(navigator.language || '') ? 'th' : 'en';
  })();
  // {n}, {venue} … filled in
  function t(k, v) { var s = W[lang][k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; }

  var S = { form: null, list: [], today: '', view: 'load', photo: null, busy: false, errs: {}, alert: '', sent: null, lastSend: null,
    f: { venue: '', receipt_no: '', receipt_date: '', total: '', buyer_type: 'company', name: '', tax_id: '', office: 'head', branch: '', address: '', postcode: '', email: '', phone: '', agree: false, website: '' } };
  function setVenue(id) {
    S.f.venue = id;
    S.form = S.list.filter(function (v) { return v.venue === id; })[0] ||       // nothing chosen yet: the widest limit, so no date is refused too early
      { venue: '', name: '', mode: S.list.every(function (v) { return v.mode === 'test'; }) ? 'test' : 'on', max_days: Math.max.apply(null, S.list.map(function (v) { return v.max_days; })), fix_days: S.list[0].fix_days };
  }
  function seller() { return S.form.venue ? (lang === 'th' && S.form.seller_name_th) || S.form.seller_name || S.form.name : t('any_seller'); }
  function words() { return { venue: S.form.name || t('any_venue'), seller: seller(), n: S.form.max_days, fix: S.form.fix_days }; }
  // Bangkok date; the page may have been opened before midnight, so the phone's clock can move it forward (the server has the last word)
  function today() { var d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); return d > S.today ? d : S.today; }
  function daysBefore(ymd, n) { var d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); }

  // ---------- drawing ----------
  function shell(inner) {
    document.documentElement.lang = lang;
    document.title = t('title') + ' · 24 BLVD';
    app.innerHTML = '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD"><span class="logo"></span></a>' +
      '<button class="pill" type="button" data-act="lang" lang="' + (lang === 'th' ? 'en' : 'th') + '">' + (lang === 'th' ? 'EN' : 'ไทย') + '</button></div></header><main>' + inner + '</main>';
  }
  function toTop() { window.scrollTo({ top: 0, behavior: 'instant' }); }
  function hero(h, p) {                                            // h and p are HTML: escape what goes in
    return '<section class="et-hero"><span class="label">' + esc(t('label')) + '</span><h1>' + h + '</h1><p class="tag">' + p + '</p></section>'; }
  var STAR = '<b class="req" aria-hidden="true"> *</b>';            // every box is required
  // one box: label, input, hint, error
  function box(name, label, attrs, opt) {
    opt = opt || {};
    var id = 'f-' + name, v = S.f[name], tag = opt.area ? 'textarea' : 'input', err = S.errs[name];
    return '<div class="field' + (opt.wide ? ' wide' : '') + '"><span id="l-' + name + '"><label for="' + id + '">' + esc(label) + STAR + '</label></span>' +
      '<' + tag + ' id="' + id + '" data-f="' + name + '" aria-required="true" ' + attrs + ' aria-describedby="e-' + name + (opt.hint ? ' h-' + name : '') + '"' + (err ? ' aria-invalid="true"' : '') +
      (opt.area ? '>' + esc(v) + '</textarea>' : ' value="' + esc(v) + '">') +
      (opt.hint ? '<small id="h-' + name + '">' + esc(opt.hint) + '</small>' : '') + '<p class="f-err" id="e-' + name + '">' + esc(err || '') + '</p></div>';
  }
  function choice(name, legend, opts, cls, attrs) {
    return '<fieldset class="choice' + (cls ? ' ' + cls : '') + '"' + (attrs || '') + '><legend>' + esc(legend) + STAR + '</legend>' + opts.map(function (o) {
      return '<label><input type="radio" name="' + name + '" data-f="' + name + '" value="' + o[0] + '"' + (S.f[name] === o[0] ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>';
    }).join('') + '</fieldset>';
  }
  function venueBox() {
    if (FIX) return '<div class="venue-box"><p class="label dim">' + esc(t('venue')) + '</p><p class="venue-set">' + esc(S.form.name) + '</p></div>';
    return '<div class="venue-box">' + choice('venue', t('venue'), S.list.map(function (v) { return [v.venue, v.name]; }), 'venues', ' id="f-venue" tabindex="-1" aria-describedby="e-venue"' + (S.errs.venue ? ' aria-invalid="true"' : '')) +
      '<p class="f-err" id="e-venue">' + esc(S.errs.venue || '') + '</p></div>';
  }
  function photoBox() {
    return '<p class="label dim photo-label">' + esc(t('photo')) + (S.keepPhoto ? '' : STAR) + '</p>' + (S.photo ? '<div class="photo-prev"><img src="' + S.photo + '" alt="' + esc(t('photo_alt')) + '"></div>' : S.reading ? '<p class="loading">' + esc(t('reading')) + '</p>' : '') +
      '<div class="photo-btns"><label class="btn' + (S.photo || S.keepPhoto ? ' ghost' : '') + '">' + esc(t(S.photo ? 'retake' : 'take')) + '<input type="file" id="f-photo" data-photo accept="image/*" capture="environment" aria-describedby="e-photo"></label>' +
      '<label class="btn ghost">' + esc(t('pick')) + '<input type="file" data-photo accept="image/*" aria-describedby="e-photo"></label></div>' +
      '<p class="hint">' + esc(t(S.keepPhoto && !S.photo ? 'fix_photo' : 'photo_hint')) + '</p><p class="f-err" id="e-photo">' + esc(S.errs.photo || '') + '</p>';
  }
  function buyerBox() {
    var co = S.f.buyer_type === 'company';
    return '<div class="fields two">' +
      box('name', t(co ? 'c_name' : 'p_name'), 'autocomplete="' + (co ? 'organization' : 'name') + '" maxlength="200"', { wide: true }) +
      box('tax_id', t(co ? 'c_tax' : 'p_tax'), 'inputmode="numeric" maxlength="20" autocomplete="off" spellcheck="false"', { wide: true }) + '</div>' +
      (co ? '<div style="margin-top:14px">' + choice('office', t('branch'), [['head', t('head')], ['branch', t('branch_opt')]]) + '</div>' +
        (S.f.office === 'branch' ? '<div class="fields" style="margin-bottom:14px">' + box('branch', t('branch_no'), 'inputmode="numeric" maxlength="5" autocomplete="off" placeholder="00001"') + '</div>' : '') : '<div style="height:14px"></div>') +
      '<div class="fields two">' + box('address', t('address'), 'rows="3" maxlength="500" autocomplete="street-address"', { area: true, wide: true }) +
      box('postcode', t('postcode'), 'inputmode="numeric" maxlength="10" autocomplete="postal-code"') +
      box('phone', t('phone'), 'type="tel" maxlength="25" autocomplete="tel"') +
      box('email', t('email'), 'type="email" maxlength="200" autocomplete="email" autocapitalize="off" spellcheck="false"', { wide: true }) + '</div>';
  }
  function render() {
    if (S.view === 'load') return shell('<p class="loading">…</p>');
    if (S.view === 'fail') return shell(hero(esc(t('load_fail')), esc(t('load_text'))) + '<button class="btn" type="button" data-act="reload">' + esc(t('retry')) + '</button>');
    if (S.view === 'gone') return shell(hero(esc(t('fix_gone')), esc(t('fix_gone_text', { fix: S.form.fix_days }))));
    if (S.view === 'closed') return shell(hero(esc(t('closed')), esc(t('closed_text'))));
    var w = words(), test = S.form.mode === 'test' ? '<p class="test-note" role="note">' + esc(t('test')) + '</p>' : '';
    if (S.view === 'sent') {
      var r = S.sent, row = function (a, b) { return '<div><dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd></div>'; };
      shell('<section class="done" id="sent" tabindex="-1"><span class="label">' + esc(S.form.name) + '</span><h2>' + esc(t(FIX ? 'fix_done' : 'done')) + '</h2><span class="label dim">' + esc(t('ref')) + '</span><p class="ref">' + esc(r.ref) + '</p>' + test +
        '<dl class="facts sent-facts">' + row(t('venue'), S.form.name) + row(t('f_name'), r.name) + row(t('f_bill'), r.receipt_no + ' · ' + X.day(r.receipt_date)) + row(t('f_total'), X.money(r.total) + ' ' + t('baht')) + '</dl>' +
        '<p>' + esc(t('done_text', { email: r.email })) + '</p><p class="note">' + esc(t('keep')) + '</p>' +
        (FIX ? '' : '<button class="btn ghost" type="button" data-act="again">' + esc(t('again')) + '</button>') + '</section>');
      return;
    }
    shell(hero(esc(t(FIX ? 'fix_a' : 'title_a')) + (lang === 'th' ? '' : '<br>') + '<em>' + esc(t(FIX ? 'fix_b' : 'title_b')) + '</em>', esc(t(FIX ? 'fix_intro' : 'intro')) + (S.form.venue ? '<span class="seller">' + esc(t('seller', w)) + '</span>' : '')) + test + (FIX ? '<div class="conditions fix-box"><h3>' + esc(t('fix_what')) + '</h3><p class="what">' + esc(S.fix.note) + '</p><p>' + esc(t('fix_by', { until: X.day(S.fix.until), ref: S.fix.ref })) + '</p></div>' : '') +
      '<form id="form" novalidate style="margin-top:20px"><p class="need-all">' + esc(t('need_all')) + '</p><section class="step"><h2><span class="num">01</span>' + esc(t('s1')) + '</h2>' + venueBox() + '<div class="photo" id="photo">' + photoBox() + '</div>' +
      '<div class="fields two">' + box('receipt_no', t('receipt_no'), 'maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false"', { wide: true }) +
      box('receipt_date', t('receipt_date'), 'type="date" ' + (FIX ? '' : 'min="' + daysBefore(today(), S.form.max_days) + '" ') + 'max="' + today() + '"', { hint: FIX ? '' : S.form.max_days ? t('date_hint', w) : t('date_today') }) +
      box('total', t('total'), 'inputmode="decimal" maxlength="15" autocomplete="off" placeholder="0.00"') + '</div></section>' +
      '<section class="step"><h2><span class="num">02</span>' + esc(t('s2')) + '</h2>' + choice('buyer_type', t('buyer_type'), [['company', t('company')], ['person', t('person')]]) + '<div id="buyer">' + buyerBox() + '</div></section>' +
      '<section class="step"><h2><span class="num">03</span>' + esc(t('s3')) + '</h2>' +
      '<div class="conditions"><h3>' + esc(t('cond')) + '</h3><ol><li>' + esc(t(S.form.max_days ? 'c1' : 'c1_today', w)) + '</li><li>' + esc(t('c2', w)) + '</li></ol></div>' +
      '<label class="check"><input type="checkbox" id="f-agree" data-f="agree" aria-describedby="e-agree"' + (S.f.agree ? ' checked' : '') + '><span>' + esc(t('agree', w)) + STAR + '</span></label><p class="f-err" id="e-agree" style="margin-top:8px">' + esc(S.errs.agree || '') + '</p>' +
      '<details class="privacy"><summary>' + esc(t('privacy')) + '</summary><p>' + esc(t('privacy_text', w)) + '</p></details>' +
      '<div class="hp" aria-hidden="true"><label>Website<input data-f="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div id="alert" role="alert">' + alertHtml() + '</div><button class="btn" id="send" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(t(S.busy ? 'sending' : FIX ? 'fix_send' : 'send')) + '</button></section></form>');
  }
  function alertHtml() { return S.alert ? '<div class="alert">' + esc(S.alert) + '</div>' : ''; }
  function drawAlert() { var a = document.getElementById('alert'); if (a) a.innerHTML = alertHtml(); }
  function drawBusy() { var b = document.getElementById('send'); if (b) { b.disabled = S.busy; b.textContent = t(S.busy ? 'sending' : FIX ? 'fix_send' : 'send'); } }
  function drawErr(name) {
    var e = document.getElementById('e-' + name), i = document.getElementById('f-' + name); if (e) e.textContent = S.errs[name] || '';
    if (i && name !== 'photo') { if (S.errs[name]) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
  }

  // ---------- photo: made smaller on the phone (also drops the location stored inside the photo) ----------
  function readPhoto(file) {
    if (!file) return;
    S.reading = true; S.errs.photo = ''; var old = S.photo; S.photo = null; drawPhoto();
    var url = URL.createObjectURL(file), img = new Image();
    var bad = function () { URL.revokeObjectURL(url); S.reading = false; S.photo = old; S.errs.photo = t('photo_bad'); drawPhoto(); };
    img.onload = function () {
      try {
        var k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL('image/jpeg', 0.85);
        if (out.indexOf('data:image/jpeg') !== 0 || out.length < 200) return bad();
        URL.revokeObjectURL(url); S.photo = out; S.reading = false; drawPhoto();
      } catch (e) { bad(); }
    };
    img.onerror = bad; img.src = url;
  }
  function drawPhoto() { var p = document.getElementById('photo'); if (p) p.innerHTML = photoBox(); }

  // ---------- checks ----------
  function check(name) {
    var f = S.f, co = f.buyer_type === 'company', v = X.arabic(f[name]).trim();
    if (!v && ['tax_id', 'postcode', 'email'].indexOf(name) >= 0) return t('empty');
    switch (name) {
      case 'venue': return S.form.venue ? '' : t('invalid_venue');
      case 'photo': return S.photo || S.keepPhoto ? '' : t('invalid_photo');
      case 'receipt_no': return /[0-9A-Za-z\u0E00-\u0E7F]/.test(v) ? '' : t('invalid_receipt_no');
      case 'receipt_date': return !/^\d{4}-\d\d-\d\d$/.test(v) ? t('invalid_receipt_date') : v > today() ? t('bill_in_future') : !FIX && v < daysBefore(today(), S.form.max_days) ? t('bill_too_old', words()) : '';
      case 'total': return X.amount(v) ? '' : t('invalid_total');
      case 'name': return v.length >= 2 ? '' : t('invalid_name');
      case 'tax_id':
        return X.taxIdOk(v) ? '' : t(co ? 'invalid_tax_id' : 'invalid_person_id');
      case 'branch': return !co || f.office === 'head' || /^\d{1,5}$/.test(v) ? '' : t('invalid_branch');
      case 'address': return v.length >= 8 ? '' : t('invalid_address');
      case 'postcode': return /^\d{5}$/.test(v) ? '' : t('invalid_postcode');
      case 'email': return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? '' : t('invalid_email');
      case 'phone': return /^[0-9+() -]{6,25}$/.test(v) ? '' : t('invalid_phone');
      case 'agree': return f.agree ? '' : t('invalid_agree');
    }
    return '';
  }
  var ORDER = ['venue', 'photo', 'receipt_no', 'receipt_date', 'total', 'name', 'tax_id', 'branch', 'address', 'postcode', 'phone', 'email', 'agree'];
  function focusOn(name) {
    var el = document.getElementById('f-' + name); if (!el) return;
    el.focus({ preventScroll: true }); (el.closest('.field, .photo, .check, .venue-box') || el).scrollIntoView({ block: 'center' });
  }

  function send() {
    if (S.busy || S.reading) return;
    S.alert = ''; var first = '';
    ORDER.forEach(function (n) { S.errs[n] = check(n); drawErr(n); if (S.errs[n] && !first) first = n; });
    if (first) { S.alert = t('e_fix'); drawAlert(); return focusOn(first); }
    var f = S.f, co = f.buyer_type === 'company';
    var data = { venue: S.form.venue, lang: lang, buyer_type: f.buyer_type, name: f.name, tax_id: f.tax_id, branch: co ? (f.office === 'head' ? '00000' : f.branch) : '', address: f.address, postcode: f.postcode,
      email: f.email, phone: X.arabic(f.phone), receipt_no: f.receipt_no, receipt_date: f.receipt_date, total: String(X.amount(f.total)), agree: true, fix: FIX || undefined, website: f.website, photo: S.photo ? S.photo.slice(S.photo.indexOf(',') + 1) : undefined };
    // Same details sent again (lost connection) keep the same id, so the server answers with the same reference instead of a second request.
    var same = JSON.stringify(data);
    if (!S.lastSend || S.lastSend.same !== same) S.lastSend = { same: same, id: X.uuid() };
    data.id = S.lastSend.id;
    S.busy = true; drawBusy(); drawAlert();
    var stop = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (stop) stop.abort(); }, 60000);
    fetch(CFG.url + '/functions/v1/etax-submit', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key }, body: JSON.stringify(data), signal: stop ? stop.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        clearTimeout(timer); S.busy = false;
        if (j.ok && j.ref) {
          S.sent = { ref: j.ref, name: f.name.trim(), email: f.email.trim(), receipt_no: f.receipt_no.trim(), receipt_date: f.receipt_date, total: X.amount(f.total) };
          S.view = 'sent'; render(); toTop(); var s = document.getElementById('sent'); if (s) s.focus({ preventScroll: true }); return;
        }
        var code = j.error || 'server_error', field = { bill_too_old: 'receipt_date', bill_in_future: 'receipt_date' }[code] || (/^invalid_(.+)$/.exec(code) || [])[1];
        drawBusy();
        if (ORDER.indexOf(field) >= 0) {
          S.errs[field] = t(code === 'invalid_tax_id' && !co ? 'invalid_person_id' : code, words()); drawErr(field); S.alert = t('e_fix'); drawAlert(); return focusOn(field);
        }
        S.alert = t(W[lang][code] ? code : 'server_error'); drawAlert();
      }, function () { clearTimeout(timer); S.busy = false; S.alert = t('offline'); drawBusy(); drawAlert(); });
  }

  // ---------- events ----------
  app.addEventListener('input', function (e) {
    var n = e.target.getAttribute('data-f'); if (!n) return;
    S.f[n] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (n === 'venue') {                                           // another company, perhaps another day limit: draw again, everything typed stays
      setVenue(e.target.value); S.errs.venue = ''; if (S.errs.receipt_date || S.f.receipt_date) S.errs.receipt_date = S.f.receipt_date ? check('receipt_date') : S.errs.receipt_date;
      render(); var vr = document.querySelector('input[name="venue"]:checked'); if (vr) vr.focus({ preventScroll: true }); return;
    }
    if (n === 'buyer_type' || n === 'office') {
      ['name', 'tax_id', 'branch', 'postcode'].forEach(function (k) { S.errs[k] = ''; });
      document.getElementById('buyer').innerHTML = buyerBox();
      if (n === 'office') { var on = document.querySelector('input[name="office"]:checked'); if (on) on.focus(); }
      return;
    }
    if (S.errs[n]) { S.errs[n] = check(n); drawErr(n); }          // clears the message as soon as it is right
  });
  app.addEventListener('focusout', function (e) {
    var n = e.target.getAttribute && e.target.getAttribute('data-f');
    if (n && S.f[n] && ['tax_id', 'email', 'total', 'receipt_date', 'postcode', 'phone', 'branch'].indexOf(n) >= 0) { S.errs[n] = check(n); drawErr(n); }
  });
  app.addEventListener('change', function (e) { if (e.target.hasAttribute('data-photo')) readPhoto(e.target.files && e.target.files[0]); });
  app.addEventListener('submit', function (e) { e.preventDefault(); send(); });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return; var act = b.getAttribute('data-act');
    if (act === 'lang') {
      lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {}
      S.alert = ''; if (S.form) Object.keys(S.errs).forEach(function (k) { if (S.errs[k]) S.errs[k] = check(k); });
      render(); var l = document.querySelector('[data-act="lang"]'); if (l) l.focus();
    }
    if (act === 'reload') load();
    if (act === 'again') {                                          // next bill for the same buyer: keep who, clear the bill
      S.photo = null; S.errs = {}; S.alert = ''; S.lastSend = null; S.f.receipt_no = S.f.receipt_date = S.f.total = ''; S.f.agree = false;
      S.view = 'form'; render(); toTop();
    }
  });
  window.addEventListener('beforeunload', function (e) { if (S.view === 'form' && (S.busy || S.photo)) e.preventDefault(); });

  // ---------- start ----------
  function call(fn, args) {
    return fetch(CFG.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key }, body: JSON.stringify(args) })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); });
  }
  function load() {
    S.view = 'load'; render();
    Promise.all([call('etax_forms', {}), FIX ? call('etax_fix_form', { p_token: FIX }) : null]).then(function (r) {
      var all = r[0].venues, x = S.fix = r[1], only = function (f) { return all.filter(f); }, on = only(function (v) { return v.mode === 'on'; }), link = only(function (v) { return v.venue === (x ? x.venue : LINK); })[0];
      S.today = r[0].today;
      // customers see the venues that are On; those in Test only through their own link, or while none is On yet
      if (FIX || link && link.mode === 'off') S.list = link && link.mode !== 'off' ? [link] : [];
      else if (!on.length || link && link.mode === 'test') S.list = only(function (v) { return v.mode !== 'off'; });
      else S.list = on;
      S.view = FIX && !x ? 'gone' : S.list.length ? 'form' : 'closed';
      if (S.view === 'gone') S.form = { fix_days: all.length ? all[0].fix_days : 7 };
      if (S.view === 'form') setVenue(link ? link.venue : S.list.length === 1 ? S.list[0].venue : '');
      if (S.view === 'form' && FIX) {
        ['buyer_type', 'name', 'address', 'postcode', 'email', 'phone', 'receipt_no', 'receipt_date'].forEach(function (k) { S.f[k] = x[k] || ''; });
        S.f.tax_id = X.taxIdShow(x.tax_id); S.f.total = X.money(x.total); S.keepPhoto = x.has_photo;
        S.f.office = !x.branch || x.branch === '00000' ? 'head' : 'branch'; S.f.branch = S.f.office === 'branch' ? x.branch : '';
      }
      render();
    }).catch(function () { S.view = 'fail'; render(); });
  }
  load();
})();
