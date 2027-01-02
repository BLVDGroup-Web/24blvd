/* 24 BLVD — customer form to request an e-Tax invoice. Staff send the link (or print it as a QR); one link per venue: /etax/?venue=<id>
   It only collects the details and a bill photo. Staff issue the e-Tax in their own system (see /etax/staff/).
   The rules are checked again by the server; this page checks first so people see mistakes straight away. */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {}, X = window.ETAX, esc = X.esc;
  var app = document.getElementById('app'), q = new URLSearchParams(location.search);
  var VENUE = q.get('venue') || '24-blvd', MAX_SIDE = 2000,
    FIX = q.get('fix') || '';                                       // id of the request being corrected: staff send this link, the server checks it is still in time

  var W = {
    th: {
      title: 'ขอใบกำกับภาษี', title_a: 'ขอ', title_b: 'ใบกำกับภาษี', label: 'ใบกำกับภาษีอิเล็กทรอนิกส์ (e-Tax)', intro: 'กรอกข้อมูลและแนบรูปบิล พนักงานจะตรวจสอบและส่งใบกำกับภาษีให้ทางอีเมล',
      seller: 'สำหรับบิลของ {venue} ออกโดย {seller}', test: 'โหมดทดสอบ: คำขอที่ส่งตอนนี้ใช้ทดสอบเท่านั้น จะไม่มีการออกใบกำกับภาษี',
      s1: 'บิลของคุณ', s2: 'ข้อมูลลูกค้า', s3: 'ส่งคำขอ',
      take: 'ถ่ายรูปบิล', pick: 'เลือกรูปจากเครื่อง', retake: 'ถ่ายใหม่', photo_hint: 'ถ่ายให้เห็นทั้งใบ อ่านเลขที่บิล วันที่ และยอดรวมได้ชัด', photo_alt: 'รูปบิลที่แนบ', reading: 'กำลังเปิดรูป…',
      receipt_no: 'เลขที่บิล / ใบเสร็จ', receipt_date: 'วันที่ในบิล', date_hint: 'ย้อนหลังได้ไม่เกิน {n} วัน', date_today: 'เฉพาะบิลของวันนี้', total: 'ยอดรวมในบิล (บาท)',
      buyer_type: 'ออกใบกำกับภาษีในนาม', company: 'บริษัท / นิติบุคคลไทย', person: 'บุคคลธรรมดา',
      c_name: 'ชื่อบริษัท (ตามที่จดทะเบียน)', p_name: 'ชื่อ-นามสกุล', c_tax: 'เลขประจำตัวผู้เสียภาษี (13 หลัก)', p_tax: 'เลขบัตรประชาชน 13 หลัก (ไม่บังคับ)', p_tax_hint: 'กรอกหากต้องการให้แสดงในใบกำกับภาษี',
      branch: 'สำนักงาน', head: 'สำนักงานใหญ่', branch_opt: 'สาขา', branch_no: 'เลขที่สาขา (ตัวเลขไม่เกิน 5 หลัก)',
      address: 'ที่อยู่ (ตามที่ต้องการให้แสดงในใบกำกับภาษี)', postcode: 'รหัสไปรษณีย์', email: 'อีเมลสำหรับรับใบกำกับภาษี', phone: 'เบอร์โทร (ไม่บังคับ)',
      cond: 'เงื่อนไข', c1: 'ข้อมูลที่ลูกค้ากรอกต้องถูกต้อง หากเกิน {n} วันนับจากวันที่ในบิล จะไม่สามารถออกใบกำกับภาษีได้', c1_today: 'ข้อมูลที่ลูกค้ากรอกต้องถูกต้อง และออกใบกำกับภาษีได้เฉพาะบิลของวันนี้เท่านั้น',
      c2: 'หากคำขอถูกปฏิเสธเนื่องจากข้อมูลไม่ถูกต้อง และไม่ได้แก้ไขภายใน {fix} วัน จะไม่ดำเนินการออกใบกำกับภาษีให้',
      fix_note: 'แก้ไขคำขอเดิม: กรุณากรอกข้อมูลที่ถูกต้องและแนบรูปบิลอีกครั้ง', fix_late: 'เกิน {fix} วันสำหรับการแก้ไขคำขอแล้ว จึงไม่สามารถออกใบกำกับภาษีได้ กรุณาติดต่อพนักงาน',
      agree: 'ข้อมูลข้างต้นถูกต้อง ยอมรับเงื่อนไข และยินยอมให้ {seller} ใช้ข้อมูลและรูปบิลนี้เพื่อออกใบกำกับภาษี',
      privacy: 'เราใช้ข้อมูลของคุณอย่างไร', privacy_text: 'เฉพาะพนักงานที่ดูแลใบกำกับภาษีของ {venue} เท่านั้นที่เห็นข้อมูลนี้ รูปบิลจะถูกลบหลัง 90 วัน ส่วนรายละเอียดคำขอเก็บไว้เป็นหลักฐานทางภาษี หากต้องการสอบถามเรื่องข้อมูลของคุณ ติดต่อ info@24blvd.com',
      send: 'ส่งคำขอ', sending: 'กำลังส่ง…', done: 'ส่งคำขอแล้ว', ref: 'เลขอ้างอิง', done_text: 'พนักงานจะตรวจสอบบิล แล้วส่งใบกำกับภาษีไปที่ {email} หากข้อมูลไม่ชัดเจน เราจะติดต่อกลับ',
      keep: 'หากยังมีบิลกระดาษอยู่ กรุณาเก็บไว้จนกว่าจะได้รับใบกำกับภาษี', again: 'ส่งบิลอีกใบ', f_bill: 'บิล', f_total: 'ยอดรวม', f_name: 'ออกในนาม', baht: 'บาท',
      closed: 'ยังไม่เปิดรับคำขอ', closed_text: 'แบบฟอร์มนี้ยังไม่เปิดใช้งาน กรุณาสอบถามพนักงาน', load_fail: 'เปิดแบบฟอร์มไม่ได้', load_text: 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง', retry: 'ลองอีกครั้ง',
      e_fix: 'กรุณาแก้ไขช่องที่แจ้งไว้ แล้วส่งอีกครั้ง',
      invalid_photo: 'กรุณาแนบรูปบิล', photo_bad: 'เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่ หรือเลือกไฟล์ JPG หรือ PNG', invalid_receipt_no: 'กรอกเลขที่บิลตามที่พิมพ์ในบิล', invalid_receipt_date: 'เลือกวันที่ในบิล',
      bill_in_future: 'วันที่ในบิลเป็นวันในอนาคต กรุณาตรวจสอบ', bill_too_old: 'บิลนี้เกิน {n} วันแล้ว กรุณาติดต่อพนักงาน', invalid_total: 'กรอกยอดรวมเป็นตัวเลข เช่น 1,250.00',
      invalid_name: 'กรอกชื่อที่จะแสดงในใบกำกับภาษี', invalid_tax_id: 'เลข 13 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', invalid_person_id: 'เลขไม่ถูกต้อง กรุณาตรวจสอบ หรือเว้นว่างไว้', invalid_branch: 'กรอกเลขที่สาขา เช่น 00001',
      invalid_address: 'กรอกที่อยู่ให้ครบ', invalid_postcode: 'รหัสไปรษณีย์ไม่ถูกต้อง', invalid_email: 'อีเมลไม่ถูกต้อง', invalid_phone: 'เบอร์โทรไม่ถูกต้อง หรือเว้นว่างไว้', invalid_agree: 'กรุณายืนยันข้อมูลและยอมรับเงื่อนไข',
      form_closed: 'แบบฟอร์มปิดแล้ว กรุณาสอบถามพนักงาน', too_many: 'มีการส่งหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่ หรือแจ้งพนักงาน', photo_failed: 'ส่งรูปไม่สำเร็จ กรุณากดส่งอีกครั้ง',
      offline: 'เชื่อมต่อไม่ได้ ข้อมูลที่กรอกยังอยู่ กรุณากดส่งอีกครั้ง', server_error: 'ระบบขัดข้อง กรุณากดส่งอีกครั้ง หรือแจ้งพนักงาน'
    },
    en: {
      title: 'Tax invoice', title_a: 'Tax', title_b: 'invoice.', label: 'e-Tax invoice request', intro: 'Add your details and a photo of your bill. Our staff check it and email your tax invoice.',
      seller: 'For {venue} bills, issued by {seller}', test: 'Test mode: requests sent now are only for testing. No tax invoice will be issued.',
      s1: 'Your bill', s2: 'Guest Information', s3: 'Send',
      take: 'Take a photo of the bill', pick: 'Choose a photo', retake: 'Take it again', photo_hint: 'Show the whole bill. The bill number, date and total must be easy to read.', photo_alt: 'Your bill photo', reading: 'Opening the photo…',
      receipt_no: 'Bill / receipt number', receipt_date: 'Date on the bill', date_hint: 'Up to {n} days ago', date_today: 'Today’s bills only', total: 'Total on the bill (THB)',
      buyer_type: 'Issue the tax invoice to', company: 'Thai company', person: 'Person',
      c_name: 'Registered company name', p_name: 'Full name', c_tax: 'Tax ID (13 digits)', p_tax: 'Thai ID number (13 digits, optional)', p_tax_hint: 'Add it if you want it shown on the tax invoice.',
      branch: 'Office', head: 'Head office', branch_opt: 'Branch', branch_no: 'Branch number (up to 5 digits)',
      address: 'Address (as it should appear on the invoice)', postcode: 'Postcode', email: 'Email for the tax invoice', phone: 'Phone (optional)',
      cond: 'Conditions', c1: 'All the information you enter must be correct. We can’t issue a tax invoice more than {n} days after the date on the bill.', c1_today: 'All the information you enter must be correct. We can only issue a tax invoice on the date of the bill.',
      c2: 'If your request is rejected because of incorrect information and you don’t correct it within {fix} days, we won’t process the tax invoice.',
      fix_note: 'Correcting an earlier request: enter the correct details and add the bill photo again.', fix_late: 'The {fix} days for correcting this request have passed, so we can’t issue the tax invoice. Please contact our staff.',
      agree: 'These details are correct, I accept the conditions, and {seller} may use them and the bill photo to issue my tax invoice.',
      privacy: 'How we use your details', privacy_text: 'Only the staff who handle tax invoices for {venue} can see your details. The bill photo is deleted after 90 days. We keep the request details for our tax records. Questions about your data: info@24blvd.com',
      send: 'Send request', sending: 'Sending…', done: 'Request sent', ref: 'Reference', done_text: 'Our staff will check your bill, then send the tax invoice to {email}. If anything isn’t clear, we’ll contact you.',
      keep: 'If you still have the paper bill, please keep it until your tax invoice arrives.', again: 'Send another bill', f_bill: 'Bill', f_total: 'Total', f_name: 'Issued to', baht: 'THB',
      closed: 'Not open yet', closed_text: 'This form isn’t open right now. Please ask our staff.', load_fail: 'The form didn’t load', load_text: 'Check your connection and try again.', retry: 'Try again',
      e_fix: 'Please fix the marked boxes, then send again.',
      invalid_photo: 'Add a photo of your bill.', photo_bad: 'We can’t open that photo. Take a new one, or choose a JPG or PNG.', invalid_receipt_no: 'Enter the number printed on the bill.', invalid_receipt_date: 'Choose the date on the bill.',
      bill_in_future: 'That date is in the future. Please check it.', bill_too_old: 'This bill is more than {n} days old. Please contact our staff.', invalid_total: 'Enter the total as a number, like 1,250.00.',
      invalid_name: 'Enter the name to show on the invoice.', invalid_tax_id: 'That 13-digit number isn’t valid. Please check it.', invalid_person_id: 'That number doesn’t look right. Check it, or leave it empty.', invalid_branch: 'Enter the branch number, like 00001.',
      invalid_address: 'Enter the full address.', invalid_postcode: 'That postcode doesn’t look right.', invalid_email: 'That email doesn’t look right.', invalid_phone: 'That phone number doesn’t look right. Check it, or leave it empty.', invalid_agree: 'Please confirm your details and accept the conditions.',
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

  var S = { form: null, view: 'load', photo: null, busy: false, errs: {}, alert: '', sent: null, lastSend: null,
    f: { receipt_no: '', receipt_date: '', total: '', buyer_type: 'company', name: '', tax_id: '', office: 'head', branch: '', address: '', postcode: '', email: '', phone: '', agree: false, website: '' } };
  function seller() { return (lang === 'th' && S.form.seller_name_th) || S.form.seller_name || S.form.name; }
  function words() { return { venue: S.form.name, seller: seller(), n: S.form.max_days, fix: S.form.fix_days }; }
  // Bangkok date; the page may have been opened before midnight, so the phone's clock can move it forward (the server has the last word)
  function today() { var d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); return d > S.form.today ? d : S.form.today; }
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
  // one box: label, input, hint, error
  function box(name, label, attrs, opt) {
    opt = opt || {};
    var id = 'f-' + name, v = S.f[name], tag = opt.area ? 'textarea' : 'input', err = S.errs[name];
    return '<div class="field' + (opt.wide ? ' wide' : '') + '"><span id="l-' + name + '"><label for="' + id + '">' + esc(label) + '</label></span>' +
      '<' + tag + ' id="' + id + '" data-f="' + name + '" ' + attrs + ' aria-describedby="e-' + name + (opt.hint ? ' h-' + name : '') + '"' + (err ? ' aria-invalid="true"' : '') +
      (opt.area ? '>' + esc(v) + '</textarea>' : ' value="' + esc(v) + '">') +
      (opt.hint ? '<small id="h-' + name + '">' + esc(opt.hint) + '</small>' : '') + '<p class="f-err" id="e-' + name + '">' + esc(err || '') + '</p></div>';
  }
  function choice(name, legend, opts) {
    return '<fieldset class="choice"><legend>' + esc(legend) + '</legend>' + opts.map(function (o) {
      return '<label><input type="radio" name="' + name + '" data-f="' + name + '" value="' + o[0] + '"' + (S.f[name] === o[0] ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>';
    }).join('') + '</fieldset>';
  }
  function photoBox() {
    return (S.photo ? '<div class="photo-prev"><img src="' + S.photo + '" alt="' + esc(t('photo_alt')) + '"></div>' : S.reading ? '<p class="loading">' + esc(t('reading')) + '</p>' : '') +
      '<div class="photo-btns"><label class="btn' + (S.photo ? ' ghost' : '') + '">' + esc(t(S.photo ? 'retake' : 'take')) + '<input type="file" id="f-photo" data-photo accept="image/*" capture="environment" aria-describedby="e-photo"></label>' +
      '<label class="btn ghost">' + esc(t('pick')) + '<input type="file" data-photo accept="image/*" aria-describedby="e-photo"></label></div>' +
      '<p class="hint">' + esc(t('photo_hint')) + '</p><p class="f-err" id="e-photo">' + esc(S.errs.photo || '') + '</p>';
  }
  function buyerBox() {
    var co = S.f.buyer_type === 'company';
    return '<div class="fields two">' +
      box('name', t(co ? 'c_name' : 'p_name'), 'autocomplete="' + (co ? 'organization' : 'name') + '" maxlength="200"', { wide: true }) +
      box('tax_id', t(co ? 'c_tax' : 'p_tax'), 'inputmode="numeric" maxlength="20" autocomplete="off" spellcheck="false"', { wide: true, hint: co ? '' : t('p_tax_hint') }) + '</div>' +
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
    if (S.view === 'closed') return shell(hero(esc(t('closed')), esc(t('closed_text'))));
    var w = words(), test = S.form.mode === 'test' ? '<p class="test-note" role="note">' + esc(t('test')) + '</p>' : '';
    if (S.view === 'sent') {
      var r = S.sent, row = function (a, b) { return '<div><dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd></div>'; };
      shell('<section class="done" id="sent" tabindex="-1"><span class="label">' + esc(S.form.name) + '</span><h2>' + esc(t('done')) + '</h2><span class="label dim">' + esc(t('ref')) + '</span><p class="ref">' + esc(r.ref) + '</p>' + test +
        '<dl class="facts sent-facts">' + row(t('f_name'), r.name) + row(t('f_bill'), r.receipt_no + ' · ' + X.day(r.receipt_date)) + row(t('f_total'), X.money(r.total) + ' ' + t('baht')) + '</dl>' +
        '<p>' + esc(t('done_text', { email: r.email })) + '</p><p class="note">' + esc(t('keep')) + '</p>' +
        '<button class="btn ghost" type="button" data-act="again">' + esc(t('again')) + '</button></section>');
      return;
    }
    shell(hero(esc(t('title_a')) + (lang === 'th' ? '' : '<br>') + '<em>' + esc(t('title_b')) + '</em>', esc(t('intro')) + '<span class="seller">' + esc(t('seller', w)) + '</span>') + test + (FIX ? '<p class="test-note" role="note">' + esc(t('fix_note')) + '</p>' : '') +
      '<form id="form" novalidate style="margin-top:20px"><section class="step"><h2><span class="num">01</span>' + esc(t('s1')) + '</h2><div class="photo" id="photo">' + photoBox() + '</div>' +
      '<div class="fields two">' + box('receipt_no', t('receipt_no'), 'maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false"', { wide: true }) +
      box('receipt_date', t('receipt_date'), 'type="date" ' + (FIX ? '' : 'min="' + daysBefore(today(), S.form.max_days) + '" ') + 'max="' + today() + '"', { hint: FIX ? '' : S.form.max_days ? t('date_hint', w) : t('date_today') }) +
      box('total', t('total'), 'inputmode="decimal" maxlength="15" autocomplete="off" placeholder="0.00"') + '</div></section>' +
      '<section class="step"><h2><span class="num">02</span>' + esc(t('s2')) + '</h2>' + choice('buyer_type', t('buyer_type'), [['company', t('company')], ['person', t('person')]]) + '<div id="buyer">' + buyerBox() + '</div></section>' +
      '<section class="step"><h2><span class="num">03</span>' + esc(t('s3')) + '</h2>' +
      '<div class="conditions"><h3>' + esc(t('cond')) + '</h3><ol><li>' + esc(t(S.form.max_days ? 'c1' : 'c1_today', w)) + '</li><li>' + esc(t('c2', w)) + '</li></ol></div>' +
      '<label class="check"><input type="checkbox" id="f-agree" data-f="agree" aria-describedby="e-agree"' + (S.f.agree ? ' checked' : '') + '><span>' + esc(t('agree', w)) + '</span></label><p class="f-err" id="e-agree" style="margin-top:8px">' + esc(S.errs.agree || '') + '</p>' +
      '<details class="privacy"><summary>' + esc(t('privacy')) + '</summary><p>' + esc(t('privacy_text', w)) + '</p></details>' +
      '<div class="hp" aria-hidden="true"><label>Website<input data-f="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div id="alert" role="alert">' + alertHtml() + '</div><button class="btn" id="send" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(t(S.busy ? 'sending' : 'send')) + '</button></section></form>');
  }
  function alertHtml() { return S.alert ? '<div class="alert">' + esc(S.alert) + '</div>' : ''; }
  function drawAlert() { var a = document.getElementById('alert'); if (a) a.innerHTML = alertHtml(); }
  function drawBusy() { var b = document.getElementById('send'); if (b) { b.disabled = S.busy; b.textContent = t(S.busy ? 'sending' : 'send'); } }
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
    switch (name) {
      case 'photo': return S.photo ? '' : t('invalid_photo');
      case 'receipt_no': return /[0-9A-Za-z\u0E00-\u0E7F]/.test(v) ? '' : t('invalid_receipt_no');
      case 'receipt_date': return !/^\d{4}-\d\d-\d\d$/.test(v) ? t('invalid_receipt_date') : v > today() ? t('bill_in_future') : !FIX && v < daysBefore(today(), S.form.max_days) ? t('bill_too_old', words()) : '';
      case 'total': return X.amount(v) ? '' : t('invalid_total');
      case 'name': return v.length >= 2 ? '' : t('invalid_name');
      case 'tax_id':
        return X.taxIdOk(v) || (!co && !v) ? '' : t(co ? 'invalid_tax_id' : 'invalid_person_id');
      case 'branch': return !co || f.office === 'head' || /^\d{1,5}$/.test(v) ? '' : t('invalid_branch');
      case 'address': return v.length >= 8 ? '' : t('invalid_address');
      case 'postcode': return /^\d{5}$/.test(v) ? '' : t('invalid_postcode');
      case 'email': return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? '' : t('invalid_email');
      case 'phone': return !v || /^[0-9+() -]{6,25}$/.test(v) ? '' : t('invalid_phone');
      case 'agree': return f.agree ? '' : t('invalid_agree');
    }
    return '';
  }
  var ORDER = ['photo', 'receipt_no', 'receipt_date', 'total', 'name', 'tax_id', 'branch', 'address', 'postcode', 'phone', 'email', 'agree'];
  function focusOn(name) {
    var el = document.getElementById('f-' + name); if (!el) return;
    el.focus({ preventScroll: true }); (el.closest('.field, .photo, .check') || el).scrollIntoView({ block: 'center' });
  }

  function send() {
    if (S.busy || S.reading) return;
    S.alert = ''; var first = '';
    ORDER.forEach(function (n) { S.errs[n] = check(n); drawErr(n); if (S.errs[n] && !first) first = n; });
    if (first) { S.alert = t('e_fix'); drawAlert(); return focusOn(first); }
    var f = S.f, co = f.buyer_type === 'company';
    var data = { venue: VENUE, lang: lang, buyer_type: f.buyer_type, name: f.name, tax_id: f.tax_id, branch: co ? (f.office === 'head' ? '00000' : f.branch) : '', address: f.address, postcode: f.postcode,
      email: f.email, phone: X.arabic(f.phone), receipt_no: f.receipt_no, receipt_date: f.receipt_date, total: String(X.amount(f.total)), agree: true, fix: FIX || undefined, website: f.website, photo: S.photo.slice(S.photo.indexOf(',') + 1) };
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
          S.errs[field] = t(code === 'invalid_tax_id' && !co ? 'invalid_person_id' : code === 'bill_too_old' && FIX ? 'fix_late' : code, words()); drawErr(field); S.alert = t('e_fix'); drawAlert(); return focusOn(field);
        }
        S.alert = t(W[lang][code] ? code : 'server_error'); drawAlert();
      }, function () { clearTimeout(timer); S.busy = false; S.alert = t('offline'); drawBusy(); drawAlert(); });
  }

  // ---------- events ----------
  app.addEventListener('input', function (e) {
    var n = e.target.getAttribute('data-f'); if (!n) return;
    S.f[n] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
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
  function load() {
    S.view = 'load'; render();
    fetch(CFG.url + '/rest/v1/rpc/etax_form', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key }, body: JSON.stringify({ p_venue: VENUE }) })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (f) { S.form = f; S.view = f && f.mode !== 'off' ? 'form' : 'closed'; render(); })
      .catch(function () { S.view = 'fail'; render(); });
  }
  load();
})();
