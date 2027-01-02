/* 24 BLVD — e-Tax requests, staff page. Staff check each request, issue the e-Tax in their own e-Tax system, then set the status here.
   Sign-in is on the booking staff page (/book/staff/): one account, one sign-in for both. Who sees what is decided by the database: owner, the venue's Admin, and people given e-Tax access.
   Everything a customer typed goes through esc() before it is shown. */
(function () {
  'use strict';
  // a browser still holding the old page (without the shared menu) fetches the new one, once
  if (!window.STAFFNAV && !/[?&]r=1/.test(location.search)) { location.replace(location.pathname + '?r=1' + location.search.replace('?', '&')); return; }
  var CFG = window.BOOKING_CONFIG || {}, X = window.ETAX, esc = X.esc, TZ = 'Asia/Bangkok';
  var sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'blvd-bookings-auth' } });
  var app = document.getElementById('app'), PAGE = 50, SIGNIN = '/book/staff/';

  var W = {
    en: {
      title: 'e-Tax requests', retry: 'Try again', load_fail: 'The page didn’t load', bookings: 'Bookings',
      no_access: 'No access yet', no_access_text: 'You’re signed in as {email}, but this account can’t see e-Tax requests. Ask the owner to add you under Settings → Staff accounts.',
      signout: 'Sign out', profile: 'Profile', close: 'Close', requests: 'Requests', settings: 'Settings', venue: 'Venue',
      new: 'New', need_info: 'Incorrect info', issued: 'Issued', rejected: 'Rejected', to_need_info: 'Reject: incorrect info', to_rejected: 'Reject: final', all: 'All', search: 'Bill no., name, tax ID, e-Tax no.', search_l: 'Search',
      none_new: 'No new requests. They appear here as soon as a customer sends the form.', none: 'Nothing here.', none_search: 'No request matches “{q}”.', more: 'Show more',
      h_sent: 'Sent', h_buyer: 'Buyer', h_bill: 'Bill', h_total: 'Total (THB)', h_status: 'Status', dup: 'Duplicate?', test: 'Test', mode_test: 'The form is in test mode. Requests are marked Test and no real customer should use it yet.', mode_off: 'The form is closed. Customers can’t send requests.',
      photo: 'Open the bill photo', photo_gone: 'The bill photo was deleted after 90 days.', photo_fail: 'The photo didn’t load. Close this and open it again.', copy: 'Copy', copied: 'Copied.', copy_all: 'Copy all details', copy_fail: 'Couldn’t copy. Select the text and copy it yourself.',
      d_name: 'Name', d_tax: 'Tax ID', d_id: 'Thai ID', d_branch: 'Branch', head: 'Head office', d_address: 'Address', d_post: 'Postcode', d_email: 'Email', d_phone: 'Phone', d_bill: 'Bill no.', d_date: 'Bill date', d_total: 'Total', d_type: 'Buyer', company: 'Company', person: 'Person',
      dup_warn: 'Same bill number and date as:', dup_issued: 'already issued as {no}', status_h: 'Set status', etax_no: 'e-Tax invoice number', etax_hint: 'From your e-Tax system, after it is issued.', note: 'Note', note_opt: 'Note (optional)', note_need: 'What’s incorrect? The customer sees this', note_rej: 'Why is it rejected? For staff only', will_email: 'The customer gets an email in {lang} with a link to correct their details within {n} days.', in_th: 'Thai', in_en: 'English', no_email: 'The customer is not told and can’t correct it. Use this for duplicates or bills that aren’t ours.',
      r1: 'Bill photo not clear', r2: 'Tax ID doesn’t match the name', r3: 'Total doesn’t match the bill', r4: 'Address not complete', r5: 'Duplicate request', r6: 'Not our bill', r7: 'Bill too old',
      save: 'Save status', saving: 'Saving…', saved: '{ref} is now: {status}.', history: 'History', ev_sent: 'Customer sent the request', ev_edit: 'Edited', customer_msg: 'Copy message for the customer', email_again: 'Send the email again', mailed: '{ref} rejected. Email sent to {to}.', mail_failed: '{ref} rejected, but the email didn’t go out. Copy the message and send it yourself.', mail_ok: 'Email sent to {to}.', mail_no: 'The email didn’t go out. Copy the message and send it yourself.', too_many_emails: 'This customer already got 5 emails today. Call them or copy the message instead.',
      waiting: 'Waiting for the customer until {until}.', waiting_mail: 'Email sent {at}.', waiting_none: 'No email sent yet.', late: 'Time passed', late_text: 'The customer didn’t correct this by {until}. No tax invoice will be issued.', corrected: 'Corrected', ev_corrected: 'Customer corrected', ev_nothing: 'nothing changed', ev_emailed: 'Email sent to {to}', ev_email_failed: 'Email to {to} failed', d_photo: 'Bill photo',
      msg_th: 'เรียนคุณลูกค้า เรื่องคำขอใบกำกับภาษีเลขที่ {ref} (บิล {bill})\nข้อมูลที่ต้องแก้ไข: {note}\nกรุณาแก้ไขภายในวันที่ {by} ที่ลิงก์นี้ (มีข้อมูลเดิมอยู่แล้ว) {link}\nหากไม่แก้ไขภายในกำหนด จะไม่สามารถออกใบกำกับภาษีได้', msg_en: 'Hello, about your tax invoice request {ref} (bill {bill}).\nWhat to correct: {note}\nPlease correct it by {by} here (your details are already filled in): {link}\nAfter that date we can’t issue the tax invoice.',
      e_changed: 'Someone else just changed this request. Here is the latest version.', e_already: 'This bill already has an e-Tax invoice under another request. Check the duplicate first.', e_used: 'That e-Tax number is already used on another request.', e_no: 'Enter the e-Tax invoice number.', e_note: 'Write a short note so the team knows why.', e_note_cust: 'Write what’s incorrect, so the customer knows what to correct.', e_any: 'Something went wrong. Please try again.', e_net: 'Connection problem. Please try again.',
      link_h: 'Customer link', link_text: 'Staff send this link in LINE or WhatsApp. The same link works as a printed QR.', copy_link: 'Copy link', open_form: 'Open form', qr_dl: 'Download QR (PNG)',
      form_h: 'Form', mode: 'Customers can send requests', off: 'Off', testm: 'Test', on: 'On', days: 'Accept bills up to this many days old (0 = same day only)', seller_en: 'Seller company name (English)', seller_th: 'Seller company name (Thai)', save_set: 'Save settings', set_saved: 'Settings saved.', e_days: 'Days must be between 0 and 60.',
      clear_h: 'Test requests', clear_text: 'Delete every request marked Test, with its photos. Real requests stay.', clear: 'Delete test requests', clear_sure: 'Tap again to delete', cleared: '{n} test requests deleted.',
      acc_h: 'Who can see requests', acc_text: 'The owner, this venue’s Admins and accounts staff can see and handle requests. Add each accounts staff member here. They see e-Tax requests only, not bookings or messages. Hosts can’t see requests.', acc_none: 'Nobody added yet.', acc_email: 'Email', acc_pass: 'Temporary password', acc_pass_ph: 'Only for a new account (8+ characters)', acc_add: 'Give access', acc_new: 'Account made. Send them the email, the temporary password and this page’s link.', acc_old: 'Access given. They sign in with the password they already have.',
      remove: 'Remove', restore: 'Restore', removed: 'removed', newpass: 'New password', setpass: 'Set password', cancel: 'Cancel', pass_set: 'New password set. Send it to them.',
      a_invalid_email: 'Check the email address.', a_password_needed: 'This email has no account yet. Add a temporary password (8+ characters).', a_weak_password: 'Use a stronger password of at least 8 characters.', a_guest_account: 'This email belongs to a guest account. Use a different email for staff.', a_other_account: 'This person also uses the booking page or BLVD Workspace. Change their password there.', a_forbidden: 'You don’t have access to do that.',
      change_pass: 'Change password', new_pass: 'New password (8+ characters)', again_pass: 'Type it again', save_pass: 'Save new password', pass_short: 'Use at least 8 characters.', pass_diff: 'The two passwords don’t match.', pass_saved: 'New password saved.'
    },
    th: {
      title: 'คำขอใบกำกับภาษี', retry: 'ลองอีกครั้ง', load_fail: 'เปิดหน้านี้ไม่ได้', bookings: 'การจอง',
      no_access: 'ยังไม่มีสิทธิ์', no_access_text: 'คุณเข้าสู่ระบบด้วย {email} แต่บัญชีนี้ยังดูคำขอใบกำกับภาษีไม่ได้ แจ้งเจ้าของระบบให้เพิ่มคุณที่ ตั้งค่า → บัญชีพนักงาน',
      signout: 'ออกจากระบบ', profile: 'โปรไฟล์', close: 'ปิด', requests: 'คำขอ', settings: 'ตั้งค่า', venue: 'ร้าน',
      new: 'ใหม่', need_info: 'ข้อมูลไม่ถูกต้อง', issued: 'ออกแล้ว', rejected: 'ปฏิเสธ', to_need_info: 'ปฏิเสธ: ข้อมูลไม่ถูกต้อง', to_rejected: 'ปฏิเสธ: ไม่ออกให้', all: 'ทั้งหมด', search: 'เลขที่บิล ชื่อ เลขผู้เสียภาษี เลข e-Tax', search_l: 'ค้นหา',
      none_new: 'ไม่มีคำขอใหม่ เมื่อลูกค้าส่งแบบฟอร์ม คำขอจะขึ้นที่นี่ทันที', none: 'ไม่มีรายการ', none_search: 'ไม่พบคำขอที่ตรงกับ “{q}”', more: 'แสดงเพิ่ม',
      h_sent: 'ส่งเมื่อ', h_buyer: 'ผู้ซื้อ', h_bill: 'บิล', h_total: 'ยอดรวม (บาท)', h_status: 'สถานะ', dup: 'บิลซ้ำ?', test: 'ทดสอบ', mode_test: 'แบบฟอร์มอยู่ในโหมดทดสอบ คำขอจะมีป้าย ทดสอบ และยังไม่ควรส่งให้ลูกค้าจริง', mode_off: 'แบบฟอร์มปิดอยู่ ลูกค้าส่งคำขอไม่ได้',
      photo: 'เปิดรูปบิล', photo_gone: 'รูปบิลถูกลบแล้วหลังครบ 90 วัน', photo_fail: 'โหลดรูปไม่ได้ ปิดแล้วเปิดใหม่อีกครั้ง', copy: 'คัดลอก', copied: 'คัดลอกแล้ว', copy_all: 'คัดลอกข้อมูลทั้งหมด', copy_fail: 'คัดลอกไม่ได้ กรุณาเลือกข้อความแล้วคัดลอกเอง',
      d_name: 'ชื่อ', d_tax: 'เลขผู้เสียภาษี', d_id: 'เลขบัตรประชาชน', d_branch: 'สาขา', head: 'สำนักงานใหญ่', d_address: 'ที่อยู่', d_post: 'รหัสไปรษณีย์', d_email: 'อีเมล', d_phone: 'โทร', d_bill: 'เลขที่บิล', d_date: 'วันที่ในบิล', d_total: 'ยอดรวม', d_type: 'ผู้ซื้อ', company: 'บริษัท', person: 'บุคคลธรรมดา',
      dup_warn: 'เลขที่บิลและวันที่ตรงกับ:', dup_issued: 'ออกแล้ว เลขที่ {no}', status_h: 'เปลี่ยนสถานะ', etax_no: 'เลขที่ใบกำกับภาษี e-Tax', etax_hint: 'เลขจากระบบ e-Tax หลังออกใบกำกับภาษีแล้ว', note: 'หมายเหตุ', note_opt: 'หมายเหตุ (ไม่บังคับ)', note_need: 'ข้อมูลใดไม่ถูกต้อง (ลูกค้าจะเห็นข้อความนี้)', note_rej: 'เหตุผลที่ปฏิเสธ (เห็นเฉพาะพนักงาน)', will_email: 'ลูกค้าจะได้รับอีเมล{lang}พร้อมลิงก์ให้แก้ไขข้อมูลภายใน {n} วัน', in_th: 'ภาษาไทย', in_en: 'ภาษาอังกฤษ', no_email: 'ลูกค้าจะไม่ได้รับแจ้งและแก้ไขไม่ได้ ใช้กับคำขอซ้ำหรือบิลที่ไม่ใช่ของร้าน',
      r1: 'รูปบิลไม่ชัด', r2: 'เลขผู้เสียภาษีไม่ตรงกับชื่อ', r3: 'ยอดรวมไม่ตรงกับบิล', r4: 'ที่อยู่ไม่ครบ', r5: 'คำขอซ้ำ', r6: 'ไม่ใช่บิลของร้าน', r7: 'บิลเกินกำหนด',
      save: 'บันทึกสถานะ', saving: 'กำลังบันทึก…', saved: '{ref} เปลี่ยนเป็น: {status}', history: 'ประวัติ', ev_sent: 'ลูกค้าส่งคำขอ', ev_edit: 'แก้ไข', customer_msg: 'คัดลอกข้อความส่งลูกค้า', email_again: 'ส่งอีเมลอีกครั้ง', mailed: 'ปฏิเสธ {ref} แล้ว ส่งอีเมลไปที่ {to}', mail_failed: 'ปฏิเสธ {ref} แล้ว แต่ส่งอีเมลไม่สำเร็จ กรุณาคัดลอกข้อความส่งลูกค้าเอง', mail_ok: 'ส่งอีเมลไปที่ {to} แล้ว', mail_no: 'ส่งอีเมลไม่สำเร็จ กรุณาคัดลอกข้อความส่งลูกค้าเอง', too_many_emails: 'วันนี้ส่งอีเมลถึงลูกค้ารายนี้ครบ 5 ครั้งแล้ว กรุณาโทรหรือคัดลอกข้อความแทน',
      waiting: 'รอลูกค้าแก้ไขถึงวันที่ {until}', waiting_mail: 'ส่งอีเมลเมื่อ {at}', waiting_none: 'ยังไม่ได้ส่งอีเมล', late: 'เกินกำหนด', late_text: 'ลูกค้าไม่ได้แก้ไขภายในวันที่ {until} จะไม่ออกใบกำกับภาษี', corrected: 'แก้ไขแล้ว', ev_corrected: 'ลูกค้าแก้ไข', ev_nothing: 'ไม่มีการเปลี่ยนแปลง', ev_emailed: 'ส่งอีเมลไปที่ {to}', ev_email_failed: 'ส่งอีเมลไปที่ {to} ไม่สำเร็จ', d_photo: 'รูปบิล',
      e_changed: 'มีคนเพิ่งเปลี่ยนคำขอนี้ นี่คือข้อมูลล่าสุด', e_already: 'บิลนี้ออก e-Tax ไปแล้วในคำขออื่น กรุณาตรวจสอบรายการซ้ำก่อน', e_used: 'เลข e-Tax นี้ใช้กับคำขออื่นแล้ว', e_no: 'กรอกเลขที่ใบกำกับภาษี e-Tax', e_note: 'เขียนหมายเหตุสั้น ๆ ให้ทีมทราบเหตุผล', e_note_cust: 'เขียนว่าข้อมูลใดไม่ถูกต้อง เพื่อให้ลูกค้าทราบว่าต้องแก้ไขอะไร', e_any: 'เกิดข้อผิดพลาด กรุณาลองอีกครั้ง', e_net: 'เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง',
      link_h: 'ลิงก์สำหรับลูกค้า', link_text: 'พนักงานส่งลิงก์นี้ทาง LINE หรือ WhatsApp ลิงก์เดียวกันใช้พิมพ์เป็น QR ได้', copy_link: 'คัดลอกลิงก์', open_form: 'เปิดแบบฟอร์ม', qr_dl: 'ดาวน์โหลด QR (PNG)',
      form_h: 'แบบฟอร์ม', mode: 'ลูกค้าส่งคำขอได้', off: 'ปิด', testm: 'ทดสอบ', on: 'เปิด', days: 'รับบิลย้อนหลังได้กี่วัน (0 = เฉพาะวันเดียวกัน)', seller_en: 'ชื่อบริษัทผู้ขาย (อังกฤษ)', seller_th: 'ชื่อบริษัทผู้ขาย (ไทย)', save_set: 'บันทึกการตั้งค่า', set_saved: 'บันทึกแล้ว', e_days: 'จำนวนวันต้องอยู่ระหว่าง 0 ถึง 60',
      clear_h: 'คำขอทดสอบ', clear_text: 'ลบคำขอที่มีป้าย ทดสอบ ทั้งหมดพร้อมรูป คำขอจริงไม่ถูกลบ', clear: 'ลบคำขอทดสอบ', clear_sure: 'กดอีกครั้งเพื่อลบ', cleared: 'ลบคำขอทดสอบแล้ว {n} รายการ',
      acc_h: 'ผู้ที่เห็นคำขอ', acc_text: 'เจ้าของระบบ แอดมินของร้านนี้ และพนักงานบัญชีเห็นและจัดการคำขอได้ เพิ่มพนักงานบัญชีแต่ละคนได้ที่นี่ โดยจะเห็นเฉพาะคำขอใบกำกับภาษี ไม่เห็นการจองหรือข้อความ พนักงานต้อนรับ (Host) ไม่เห็นคำขอ', acc_none: 'ยังไม่ได้เพิ่มใคร', acc_email: 'อีเมล', acc_pass: 'รหัสผ่านชั่วคราว', acc_pass_ph: 'เฉพาะบัญชีใหม่ (8 ตัวขึ้นไป)', acc_add: 'ให้สิทธิ์', acc_new: 'สร้างบัญชีแล้ว ส่งอีเมล รหัสผ่านชั่วคราว และลิงก์หน้านี้ให้พนักงาน', acc_old: 'ให้สิทธิ์แล้ว เข้าสู่ระบบด้วยรหัสผ่านเดิมได้เลย',
      remove: 'ยกเลิกสิทธิ์', restore: 'คืนสิทธิ์', removed: 'ยกเลิกแล้ว', newpass: 'รหัสผ่านใหม่', setpass: 'ตั้งรหัสผ่าน', cancel: 'ยกเลิก', pass_set: 'ตั้งรหัสผ่านใหม่แล้ว กรุณาส่งให้พนักงาน',
      a_invalid_email: 'ตรวจสอบอีเมลอีกครั้ง', a_password_needed: 'อีเมลนี้ยังไม่มีบัญชี กรุณาใส่รหัสผ่านชั่วคราว (8 ตัวขึ้นไป)', a_weak_password: 'ใช้รหัสผ่านที่เดายากขึ้น อย่างน้อย 8 ตัว', a_guest_account: 'อีเมลนี้เป็นบัญชีลูกค้า กรุณาใช้อีเมลอื่นสำหรับพนักงาน', a_other_account: 'คนนี้ใช้หน้าระบบจองหรือ BLVD Workspace ด้วย กรุณาเปลี่ยนรหัสผ่านที่นั่น', a_forbidden: 'คุณไม่มีสิทธิ์ทำรายการนี้',
      change_pass: 'เปลี่ยนรหัสผ่าน', new_pass: 'รหัสผ่านใหม่ (8 ตัวขึ้นไป)', again_pass: 'พิมพ์อีกครั้ง', save_pass: 'บันทึกรหัสผ่านใหม่', pass_short: 'ใช้อย่างน้อย 8 ตัว', pass_diff: 'รหัสผ่านสองช่องไม่ตรงกัน', pass_saved: 'บันทึกรหัสผ่านใหม่แล้ว'
    }
  };
  W.th.msg_th = W.en.msg_th; W.th.msg_en = W.en.msg_en;       // the customer's message follows the customer's language
  var lang = (function () { try { var s = localStorage.getItem('blvd_lang'); if (W[s]) return s; } catch (e) {} return /^th/i.test(navigator.language || '') ? 'th' : 'en'; })();
  function t(k, v) { var s = W[lang][k] || k; Object.keys(v || {}).forEach(function (n) { s = s.split('{' + n + '}').join(v[n] == null ? '' : v[n]); }); return s; }

  var STATUSES = ['new', 'need_info', 'issued', 'rejected'];
  var ST = { me: null, venue: null, tab: 'requests', filter: 'new', search: '', rows: [], more: false, limit: PAGE, counts: {}, dups: {}, open: null, busy: false, access: [], pwFor: null, panel: null, armed: false };

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function q(p) { return p.then(function (r) { if (r.error) throw r.error; return r; }); }
  function when(iso) {
    var d = new Date(iso), f = function (o) { return new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: TZ }, o)).format(d); };
    return f({ day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + f({ hour: '2-digit', minute: '2-digit', hour12: false });
  }
  function venue() { return ST.me && ST.me.venues.filter(function (v) { return v.id === ST.venue; })[0]; }
  function formLink() { return 'https://www.24blvd.com/etax/?venue=' + encodeURIComponent(ST.venue); }
  function branchText(r) { return r.branch === '00000' ? t('head') + ' (00000)' : r.branch; }
  function toast(msg, bad) {
    var el = $('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
    el.className = 'toast' + (bad ? ' err' : ''); el.setAttribute('role', bad ? 'alert' : 'status'); el.textContent = msg; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, bad ? 7000 : 4000);
  }
  function oops(e) { toast(e && /fetch|network/i.test(e.message || '') ? t('e_net') : t('e_any'), true); }
  function copy(text, el) {
    var ok = function () { toast(t('copied')); }, no = function () {
      var a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
      var done = false; try { done = document.execCommand('copy'); } catch (e) {} a.remove(); if (el) el.focus(); if (done) ok(); else toast(t('copy_fail'), true);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, no); else no();
  }
  function staffFn(body) {
    return sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      return fetch(CFG.url + '/functions/v1/etax-staff', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + (s ? s.access_token : '') }, body: JSON.stringify(body) });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'server_error'); return j; }); });
  }
  function staffErr(e) { var k = 'a_' + (e && e.message); if (W.en[k]) toast(t(k), true); else oops(e); }

  // ---------- page frame ----------
  function bar(inside) {
    var vs = ST.me ? ST.me.venues : [];
    return '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD"><span class="logo"></span></a><div class="grow' + (vs.length > 1 ? '' : ' solo') + '">' +
      (vs.length > 1 ? '<select id="venue" aria-label="' + esc(t('venue')) + '">' + vs.map(function (v) { return '<option value="' + esc(v.id) + '"' + (v.id === ST.venue ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') + '</select>'
        : '<span class="label">' + esc((venue() ? venue().name + ' · ' : '') + 'e-Tax') + '</span>') + '</div>' +
      '<div class="tools"><button class="pill" type="button" data-act="lang">' + (lang === 'th' ? 'EN' : 'ไทย') + '</button>' +
      '<button class="pill" type="button" data-act="' + (inside === 'none' ? 'signout">' + esc(t('signout')) : 'profile">' + esc(t('profile'))) + '</button>' + '</div></div></header>';
  }
  function frame(html) { document.documentElement.lang = lang; app.innerHTML = html; title(); }
  function title() { document.title = (ST.counts.new ? '(' + ST.counts.new + ') ' : '') + t('title') + ' · 24 BLVD'; }

  function renderFail() {
    ST.view = 'fail';
    frame(bar('none') + '<main><section class="authbox"><h1>' + esc(t('load_fail')) + '</h1><p>' + esc(t('e_net')) + '</p><button class="btn" type="button" data-act="retry">' + esc(t('retry')) + '</button></section></main>');
  }
  function renderNone() {
    ST.view = 'none';
    frame(bar('none') + '<main><section class="authbox"><h1>' + esc(t('no_access')) + '</h1><p>' + esc(t('no_access_text', { email: ST.me.email })) + '</p><button class="btn ghost" type="button" data-act="bookings">' + esc(t('bookings')) + '</button></section></main>');
  }
  function render() {
    ST.view = 'main'; var v = venue();
    // accounts staff have nothing else to open, so they get no menu
    frame(bar() + (v.manage || ST.booker ? STAFFNAV.html({ page: 'etax', tab: ST.tab, lang: lang, admin: ST.me.admin, venue: ST.booker, payments: ST.payments, etax: true, etaxManage: v.manage, n: { etax: ST.counts.new } }) : '') +
      '<main>' + (ST.tab === 'settings' ? settingsHtml() : listShell()) + '</main><div id="side"></div>');
    if (ST.tab === 'requests') drawList(); drawSide();
  }

  // ---------- list ----------
  function listShell() {
    var v = venue();
    return '<section class="panel"><h2>' + esc(t('title')) + '</h2>' + (v.mode === 'on' ? '' : '<p class="test-note" style="margin:0 0 16px">' + esc(t(v.mode === 'test' ? 'mode_test' : 'mode_off')) + '</p>') +
      '<div class="et-filters"><div class="seg" id="filters"></div><input type="search" id="search" aria-label="' + esc(t('search_l')) + '" placeholder="' + esc(t('search')) + '" value="' + esc(ST.search) + '" autocomplete="off" spellcheck="false"></div><div id="list" aria-live="polite"></div></section>';
  }
  function drawList() {
    title(); STAFFNAV.badge('etax', ST.counts.new);
    var f = $('filters'), l = $('list'); if (!f || !l) return;
    f.innerHTML = STATUSES.concat('all').map(function (s) {
      return '<button type="button" data-filter="' + s + '" aria-pressed="' + (ST.filter === s) + '">' + esc(t(s)) + (ST.counts[s] && (s === 'new' || s === 'need_info') ? ' <b>' + ST.counts[s] + '</b>' : '') + '</button>';
    }).join('');
    if (ST.loading) { l.innerHTML = '<p class="loading">…</p>'; return; }
    if (!ST.rows.length) { l.innerHTML = '<p class="note">' + esc(ST.search ? t('none_search', { q: ST.search }) : t(ST.filter === 'new' ? 'none_new' : 'none')) + '</p>'; return; }
    l.innerHTML = '<div class="rq-list"><div class="rq-head" aria-hidden="true"><span>' + [t('h_sent'), t('h_buyer'), t('h_bill')].map(esc).join('</span><span>') + '</span><span class="num">' + esc(t('h_total')) + '</span><span class="num">' + esc(t('h_status')) + '</span></div>' +
      ST.rows.map(function (r) {
        return '<button class="rq" type="button" data-open="' + esc(r.id) + '"><span><b class="mono">' + esc(r.ref) + '</b><small>' + esc(when(r.created_at)) + '</small></span>' +
          '<span class="r-buyer"><b>' + esc(r.buyer_name) + '</b><small>' + esc(X.taxIdShow(r.tax_id) || t('person')) + '</small></span>' +
          '<span><b class="mono">' + esc(r.receipt_no) + '</b><small>' + esc(X.day(r.receipt_date)) + '</small></span><span class="num"><b class="mono">' + esc(X.money(r.total)) + '</b></span><span class="tags">' + chips(r) + '</span></button>';
      }).join('') + '</div>' + (ST.more ? '<button class="btn ghost" type="button" data-act="more">' + esc(t('more')) + '</button>' : '');
  }
  function billKey(r) { return r.receipt_key + '|' + r.receipt_date + '|' + r.is_test; }
  function late(r) { return !!r.fix_until && new Date(r.fix_until) < new Date(); }
  function chips(r) {
    return '<span class="chipstatus s-' + esc(r.status) + '">' + esc(t(r.status)) + '</span>' + (r.status !== 'rejected' && ST.dups[billKey(r)] > 1 ? '<span class="chipstatus dup">' + esc(t('dup')) + '</span>' : '') +
      (r.status === 'need_info' && late(r) ? '<span class="chipstatus dup">' + esc(t('late')) + '</span>' : '') + (r.status === 'new' && r.corrected_at ? '<span class="chipstatus s-issued">' + esc(t('corrected')) + '</span>' : '') +
      (r.is_test ? '<span class="chipstatus test">' + esc(t('test')) + '</span>' : '');
  }
  var loadNo = 0;
  function load(quiet) {
    var no = ++loadNo, v = ST.venue, word = X.arabic(ST.search).replace(/[^0-9A-Za-z\u0E00-\u0E7F@._\- ]/g, ' ').trim();
    if (!quiet) { ST.loading = true; drawList(); }
    var rows = sb.from('etax_requests').select('*').eq('venue_id', v).order('created_at', { ascending: false }).limit(ST.limit + 1);
    if (ST.filter !== 'all') rows = rows.eq('status', ST.filter);
    if (word) {
      var like = '"*' + word + '*"', bare = word.replace(/[^0-9A-Za-z\u0E00-\u0E7F]/g, '');
      rows = rows.or(['ref', 'receipt_no', 'buyer_name', 'email', 'etax_no'].map(function (c) { return c + '.ilike.' + like; }).concat(bare ? ['receipt_key.ilike."*' + bare + '*"', 'tax_id.ilike."*' + bare + '*"'] : []).join(','));
    }
    var count = function (s) { return q(sb.from('etax_requests').select('id', { count: 'exact', head: true }).eq('venue_id', v).eq('status', s)).then(function (r) { return r.count || 0; }); };
    return Promise.all([q(rows), count('new'), count('need_info')]).then(function (r) {
      var list = r[0].data || [], keys = list.map(function (x) { return x.receipt_key; }).filter(function (k, i, a) { return a.indexOf(k) === i; }).slice(0, 100);
      return (keys.length ? q(sb.from('etax_requests').select('receipt_key,receipt_date,is_test').eq('venue_id', v).neq('status', 'rejected').in('receipt_key', keys)) : Promise.resolve({ data: [] })).then(function (d) {
        if (no !== loadNo) return;                                  // a newer search or filter has taken over
        ST.dups = {}; (d.data || []).forEach(function (x) { ST.dups[billKey(x)] = (ST.dups[billKey(x)] || 0) + 1; });
        ST.more = list.length > ST.limit; ST.rows = list.slice(0, ST.limit); ST.counts = { new: r[1], need_info: r[2] }; ST.loading = false; drawList();
      });
    }).catch(function (e) { if (no !== loadNo) return; ST.loading = false; if (!quiet) { drawList(); oops(e); } });
  }

  // ---------- one request ----------
  function openRequest(id) {
    var r = ST.rows.filter(function (x) { return x.id === id; })[0];
    ST.open = { id: id, r: r || null, photo: '', same: [], events: [], to: '', msg: '' }; ST.back = id; drawSide(); reloadOpen(true);
  }
  function reloadOpen(first) {
    var o = ST.open, id = o.id;
    return Promise.all([q(sb.from('etax_requests').select('*').eq('id', id).maybeSingle()), q(sb.from('etax_events').select('*').eq('request_id', id).order('at'))]).then(function (x) {
      if (ST.open !== o) return; if (!x[0].data) { closeSide(); return load(true); }
      o.r = x[0].data; o.events = x[1].data || [];
      if (!o.to) o.to = { new: 'issued', need_info: 'issued' }[o.r.status] || o.r.status;
      return q(sb.from('etax_requests').select('id,ref,status,etax_no').eq('venue_id', o.r.venue_id).eq('is_test', o.r.is_test).eq('receipt_key', o.r.receipt_key).eq('receipt_date', o.r.receipt_date).neq('id', id)).then(function (s) { o.same = s.data || []; });
    }).then(function () {
      if (ST.open !== o) return; drawSide();
      if (first && o.r.photo_path) return sb.storage.from('etax-bills').createSignedUrl(o.r.photo_path, 3600).then(function (p) {
        if (ST.open !== o) return; o.photo = p.data ? p.data.signedUrl : 'fail'; var b = $('bill'); if (b) b.innerHTML = photoHtml(o);
      });
    }).catch(oops);
  }
  function photoHtml(o) {
    if (!o.r.photo_path) return '<p class="note">' + esc(t('photo_gone')) + '</p>';
    if (o.photo === 'fail') return '<p class="note">' + esc(t('photo_fail')) + '</p>';
    return o.photo ? '<a class="bill" href="' + esc(o.photo) + '" target="_blank" rel="noopener" aria-label="' + esc(t('photo')) + '"><img src="' + esc(o.photo) + '" alt="' + esc(t('photo')) + '"></a>' : '<p class="loading">…</p>';
  }
  function facts(r) {
    return [['d_name', r.buyer_name], [r.buyer_type === 'company' ? 'd_tax' : 'd_id', r.tax_id, X.taxIdShow(r.tax_id)], ['d_branch', r.branch, r.branch && branchText(r)], ['d_address', r.address], ['d_post', r.postcode], ['d_email', r.email], ['d_phone', r.phone],
      ['d_bill', r.receipt_no], ['d_date', X.day(r.receipt_date)], ['d_total', Number(r.total).toFixed(2), X.money(r.total)]].filter(function (f) { return f[1]; });
  }
  function actionHtml(o) {
    var r = o.r, to = o.to, opts = [['issued', t('issued')], ['need_info', t('to_need_info')], ['rejected', t('to_rejected')], ['new', t('new')]];
    var reasons = to === 'need_info' ? ['r1', 'r2', 'r3', 'r4'] : to === 'rejected' ? ['r5', 'r6', 'r7'] : [];
    return '<form id="act-form" class="et-act" novalidate><fieldset class="choice"><legend>' + esc(t('status_h')) + '</legend>' + opts.map(function (x) {
      return '<label><input type="radio" name="to" value="' + x[0] + '"' + (to === x[0] ? ' checked' : '') + '><span>' + esc(x[1]) + '</span></label>'; }).join('') + '</fieldset>' +
      (to === 'issued' ? '<label class="field" for="x-no"><span>' + esc(t('etax_no')) + '</span><input id="x-no" maxlength="60" autocomplete="off" spellcheck="false" value="' + esc(o.no != null ? o.no : r.etax_no || '') + '"><small>' + esc(t('etax_hint')) + '</small></label>' : '') +
      (reasons.length ? '<div class="reasons">' + reasons.map(function (k) { return '<button class="mini" type="button" data-reason="' + k + '">' + esc(t(k)) + '</button>'; }).join('') + '</div>' : '') +
      '<label class="field" for="x-note"><span>' + esc(t(to === 'need_info' ? 'note_need' : to === 'rejected' ? 'note_rej' : 'note_opt')) + '</span><input id="x-note" maxlength="500" autocomplete="off" value="' + esc(o.note != null ? o.note : (to === r.status && r.staff_note) || '') + '">' + (to === 'need_info' || to === 'rejected' ? '<small>' + esc(t(to === 'need_info' ? 'will_email' : 'no_email', { n: venue().fix_days, lang: t(r.lang === 'en' ? 'in_en' : 'in_th') })) + '</small>' : '') + '</label>' +
      (o.msg ? '<div class="alert" role="alert" style="margin:0">' + esc(o.msg) + '</div>' : '') + '<button class="btn" type="submit"' + (ST.busy ? ' disabled' : '') + '>' + esc(t(ST.busy ? 'saving' : 'save')) + '</button></form>';
  }
  var BOX = { buyer_type: 'd_type', buyer_name: 'd_name', tax_id: 'd_tax', branch: 'd_branch', address: 'd_address', postcode: 'd_post', email: 'd_email', phone: 'd_phone', receipt_no: 'd_bill', receipt_date: 'd_date', total: 'd_total', photo: 'd_photo' };
  function historyHtml(o) {
    return '<div class="section"><span class="label">' + esc(t('history')) + '</span><div class="history">' + o.events.map(function (e) {
      var d = e.detail || {}; return '<span>' + esc(when(e.at)) + ' · ' + (e.action === 'sent' ? esc(t('ev_sent')) : e.action === 'corrected' ? esc(t('ev_corrected') + ': ' + ((d.changed || []).map(function (k) { return t(BOX[k] || k); }).join(', ') || t('ev_nothing'))) : /^email/.test(e.action) ? esc(t('ev_' + e.action, { to: d.to })) : esc((e.action === 'edited' ? t('ev_edit') + ': ' : '') + t(d.to)) + (d.to === 'issued' && d.etax_no ? ' ' + esc(d.etax_no) : '') + (d.note ? ' · “' + esc(d.note) + '”' : '') + ' · ' + esc(e.actor_email || '')) + '</span>';
    }).join('') + '</div></div>';
  }
  function drawSide() {
    var s = $('side'); if (!s) return;
    if (ST.panel === 'profile') { s.innerHTML = profileHtml(); return; }
    var o = ST.open; if (!o) { s.innerHTML = ''; return; }
    var r = o.r, old = s.querySelector('.drawer'), top = old ? old.scrollTop : 0, head = '<div class="scrim" data-act="close"></div><aside class="drawer et-drawer" role="dialog" aria-modal="true" aria-label="' + esc(t('requests')) + '"><div class="head"><span class="label">' + esc(r ? r.ref : '…') + '</span><button class="mini" id="x-close" type="button" data-act="close">' + esc(t('close')) + '</button></div>';
    if (!r) { s.innerHTML = head + '<p class="loading">…</p></aside>'; $('x-close').focus(); return; }
    s.innerHTML = head + '<h2>' + esc(r.buyer_name) + '</h2><div class="row">' + chips(r) + '<span class="dim">' + esc(t(r.buyer_type)) + '</span></div>' +
      (o.same.length ? '<div class="alert">' + esc(t('dup_warn')) + o.same.map(function (x) { return '<br><button class="linkbtn" type="button" data-open="' + esc(x.id) + '" style="color:inherit;padding:4px 0">' + esc(x.ref) + '</button> · ' + esc(x.status === 'issued' ? t('dup_issued', { no: x.etax_no }) : t(x.status)); }).join('') + '</div>' : '') +
      '<div id="bill">' + photoHtml(o) + '</div><dl class="copy-facts">' + facts(r).map(function (f) {
        return '<div><dt>' + esc(t(f[0])) + '</dt><dd>' + esc(f[2] || f[1]) + '</dd><button class="mini" type="button" data-copy="' + esc(f[1]) + '" aria-label="' + esc(t('copy') + ': ' + t(f[0])) + '">' + esc(t('copy')) + '</button></div>'; }).join('') + '</dl>' +
      '<button class="btn ghost" type="button" data-act="copyall" style="margin:0">' + esc(t('copy_all')) + '</button>' +
      (r.status === 'need_info' && r.fix_token ? '<div class="et-act"><p>' + esc(t(late(r) ? 'late_text' : 'waiting', { until: untilDay(r) })) + (late(r) ? '' : ' ' + esc(r.emailed_at ? t('waiting_mail', { at: when(r.emailed_at) }) : t('waiting_none'))) + '</p>' +
        (late(r) ? '' : '<button class="btn ghost" type="button" data-act="mailagain"' + (ST.busy ? ' disabled' : '') + '>' + esc(t('email_again')) + '</button><button class="btn ghost" type="button" data-act="custmsg">' + esc(t('customer_msg')) + '</button>') + '</div>' : '') + actionHtml(o) + historyHtml(o) + '</aside>';
    s.querySelector('.drawer').scrollTop = top; if (!old) $('x-close').focus();
  }
  function keep() { var o = ST.open; if (!o) return; if ($('x-no')) o.no = $('x-no').value; if ($('x-note')) o.note = $('x-note').value; }
  function closeSide() { var id = ST.open && ST.back; ST.open = null; ST.panel = null; drawSide(); var b = id && app.querySelector('.rq[data-open="' + id + '"]'); if (b) b.focus(); }
  function saveStatus() {
    var o = ST.open; if (!o || ST.busy) return; keep(); o.msg = '';
    if (o.to === 'issued' && !(o.no || '').trim()) o.msg = t('e_no');
    if ((o.to === 'need_info' || o.to === 'rejected') && !(o.note || '').trim()) o.msg = t(o.to === 'need_info' ? 'e_note_cust' : 'e_note');
    if (o.msg) { drawSide(); $(o.to === 'issued' ? 'x-no' : 'x-note').focus(); return; }
    ST.busy = true; drawSide();
    (o.to === 'need_info' ? staffFn({ action: 'ask_fix', id: o.id, note: o.note, seen: o.r.updated_at }).then(function (j) { return { data: j.row, email: j.email }; })
      : q(sb.rpc('etax_set_status', { p_id: o.id, p_status: o.to, p_etax_no: o.to === 'issued' ? o.no : null, p_note: o.note || null, p_seen: o.r.updated_at }))).then(function (x) {
      ST.busy = false; load(true);
      if (x.email) toast(t(x.email === 'sent' ? 'mailed' : 'mail_failed', { ref: x.data.ref, to: x.data.email }), x.email !== 'sent'); else toast(t('saved', { ref: x.data.ref, status: t(x.data.status) }));
      if (ST.open !== o) return;
      o.r = x.data; o.no = o.note = null; o.to = o.r.status;
      if (o.r.status === 'need_info') return reloadOpen();          // stay, so the message for the customer can be copied
      closeSide();
    }).catch(function (e) {
      ST.busy = false; var k = { changed: 'e_changed', already_issued: 'e_already', etax_no_used: 'e_used', etax_no_needed: 'e_no', note_needed: 'e_note' }[e.message];
      if (ST.open !== o) return oops(e);
      o.msg = t(k || (/fetch|network/i.test(e.message || '') ? 'e_net' : 'e_any'));
      if (k === 'e_changed') { o.to = ''; o.no = o.note = null; load(true); return reloadOpen(); }
      drawSide();
    });
  }
  function mailAgain() {
    var o = ST.open; if (!o || ST.busy) return; keep(); ST.busy = true; drawSide();
    staffFn({ action: 'email_again', id: o.id }).then(function (j) { ST.busy = false; toast(t(j.email === 'sent' ? 'mail_ok' : 'mail_no', { to: o.r.email }), j.email !== 'sent'); if (ST.open === o) reloadOpen(); },
      function (e) { ST.busy = false; if (ST.open === o) drawSide(); if (e.message === 'too_many_emails') toast(t('too_many_emails'), true); else if (e.message === 'changed') { toast(t('e_changed'), true); reloadOpen(); } else oops(e); });
  }
  function copyAll(r) { copy(facts(r).map(function (f) { return t(f[0]) + ': ' + (f[0] === 'd_branch' ? branchText(r) : f[1]); }).join('\n')); }
  function untilDay(r) { return when(r.fix_until).slice(0, 10); }
  function customerMsg(r) { copy(t(r.lang === 'en' ? 'msg_en' : 'msg_th', { ref: r.ref, bill: r.receipt_no, note: r.staff_note, by: untilDay(r), link: formLink() + '&fix=' + r.fix_token + '&lang=' + r.lang })); }

  // ---------- settings ----------
  function qr() { var c = window.qrcode(0, 'M'); c.addData(formLink()); c.make(); return c; }
  function settingsHtml() {
    var v = venue(), seg = [['off', t('off')], ['test', t('testm')], ['on', t('on')]];
    return '<section class="panel"><h2>' + esc(t('settings')) + '</h2><div class="et-set">' +
      '<div class="card"><h3>' + esc(t('link_h')) + '</h3><p class="dim">' + esc(t('link_text')) + '</p><p class="et-link">' + esc(formLink()) + '</p><div class="row"><button class="mini primary" type="button" data-copy="' + esc(formLink()) + '">' + esc(t('copy_link')) + '</button>' +
      '<a class="mini" style="display:inline-flex;align-items:center;text-decoration:none" href="/etax/?venue=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">' + esc(t('open_form')) + '</a></div><div class="et-qr">' + qr().createSvgTag({ cellSize: 4, margin: 0, scalable: true }) + '</div><button class="mini" type="button" data-act="qr" style="justify-self:start">' + esc(t('qr_dl')) + '</button></div>' +
      '<form class="card" id="set-form" novalidate><h3>' + esc(t('form_h')) + '</h3><fieldset class="choice" style="margin:0"><legend>' + esc(t('mode')) + '</legend>' + seg.map(function (x) {
        return '<label style="flex:1 1 80px"><input type="radio" name="mode" value="' + x[0] + '"' + (v.mode === x[0] ? ' checked' : '') + '><span>' + esc(x[1]) + '</span></label>'; }).join('') + '</fieldset>' +
      '<label class="field" for="s-days"><span>' + esc(t('days')) + '</span><input id="s-days" type="number" min="0" max="60" inputmode="numeric" value="' + esc(v.max_days) + '" style="width:120px"></label>' +
      '<label class="field" for="s-en"><span>' + esc(t('seller_en')) + '</span><input id="s-en" maxlength="200" value="' + esc(v.seller_name) + '"></label><label class="field" for="s-th"><span>' + esc(t('seller_th')) + '</span><input id="s-th" maxlength="200" value="' + esc(v.seller_name_th) + '"></label>' +
      '<button class="btn" type="submit" style="margin:0">' + esc(t('save_set')) + '</button></form>' +
      '<div class="card wide"><h3>' + esc(t('acc_h')) + '</h3><p class="dim">' + esc(t('acc_text')) + '</p><div>' + (ST.access.length ? ST.access.map(accRow).join('') : '<p class="note">' + esc(t('acc_none')) + '</p>') + '</div>' +
      '<form id="acc-form" novalidate><div class="fields two"><label class="field" for="c-email"><span>' + esc(t('acc_email')) + '</span><input id="c-email" type="email" autocomplete="off" autocapitalize="off" maxlength="200"></label>' +
      '<label class="field" for="c-pass"><span>' + esc(t('acc_pass')) + '</span><input id="c-pass" type="text" autocomplete="off" maxlength="72" placeholder="' + esc(t('acc_pass_ph')) + '"></label></div><button class="btn ghost" type="submit">' + esc(t('acc_add')) + '</button></form></div>' +
      '<div class="card wide"><h3>' + esc(t('clear_h')) + '</h3><p class="dim">' + esc(t('clear_text')) + '</p><button class="mini danger" type="button" data-act="clear" style="justify-self:start">' + esc(t(ST.armed ? 'clear_sure' : 'clear')) + '</button></div></div></section>';
  }
  function accRow(a) {
    return '<div class="acc-row' + (a.active ? '' : ' off') + '"><span class="who">' + esc(a.email) + '</span><span class="row"><button class="mini' + (a.active ? ' danger' : '') + '" type="button" data-acc="' + esc(a.id) + '" data-on="' + !a.active + '">' + esc(t(a.active ? 'remove' : 'restore')) + '</button>' +
      (ST.me.admin && a.active ? '<button class="mini" type="button" data-pwfor="' + esc(a.id) + '">' + esc(t('newpass')) + '</button>' : '') + '</span>' +
      (ST.pwFor === a.id ? '<form class="row" id="pw-for" style="flex-basis:100%"><input id="p-for" type="text" autocomplete="off" maxlength="72" aria-label="' + esc(t('acc_pass')) + '" placeholder="' + esc(t('new_pass')) + '" style="flex:1;width:auto;min-height:44px"><button class="mini primary" type="submit">' + esc(t('setpass')) + '</button><button class="mini" type="button" data-pwfor="">' + esc(t('cancel')) + '</button></form>' : '') + '</div>';
  }
  function loadAccess() { return q(sb.from('etax_access').select('*').eq('venue_id', ST.venue).order('email')).then(function (r) { ST.access = r.data || []; if (ST.tab === 'settings') render(); }).catch(oops); }
  function saveSettings() {
    var d = $('s-days').value.trim(), m = app.querySelector('input[name="mode"]:checked').value;
    if (!/^\d{1,2}$/.test(d) || +d > 60) return toast(t('e_days'), true);
    q(sb.from('etax_settings').update({ mode: m, max_days: +d, seller_name: $('s-en').value.trim() || null, seller_name_th: $('s-th').value.trim() || null, updated_at: new Date().toISOString() }).eq('venue_id', ST.venue).select().single())
      .then(function (r) { Object.assign(venue(), { mode: r.data.mode, max_days: r.data.max_days, seller_name: r.data.seller_name, seller_name_th: r.data.seller_name_th }); toast(t('set_saved')); render(); }).catch(oops);
  }
  function downloadQr() {
    var c = qr(), n = c.getModuleCount(), k = Math.ceil(1200 / (n + 8)), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = (n + 8) * k;
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (c.isDark(y, x)) g.fillRect((x + 4) * k, (y + 4) * k, k, k);
    var a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'etax-qr-' + ST.venue + '.png'; document.body.appendChild(a); a.click(); a.remove();
  }
  function clearTest() {
    if (!ST.armed) { ST.armed = true; render(); setTimeout(function () { if (ST.armed) { ST.armed = false; if (ST.tab === 'settings' && ST.view === 'main') { var b = app.querySelector('[data-act="clear"]'); if (b) b.textContent = t('clear'); } } }, 5000); return; }
    ST.armed = false; render(); staffFn({ action: 'clear_test', venue: ST.venue }).then(function (j) { toast(t('cleared', { n: j.deleted })); load(true); }).catch(staffErr);
  }

  // ---------- profile ----------
  function profileHtml() {
    return '<div class="scrim" data-act="close"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="' + esc(t('profile')) + '"><div class="head"><span class="label">' + esc(t('profile')) + '</span><button class="mini" id="x-close" type="button" data-act="close">' + esc(t('close')) + '</button></div>' +
      '<p style="overflow-wrap:anywhere">' + esc(ST.me.email) + '</p><form id="pw-form" class="fields" novalidate style="margin-top:22px"><span class="label">' + esc(t('change_pass')) + '</span><input type="text" autocomplete="username" value="' + esc(ST.me.email) + '" hidden>' +
      '<label class="field" for="p-new"><span>' + esc(t('new_pass')) + '</span><input id="p-new" type="password" autocomplete="new-password" maxlength="72"></label><label class="field" for="p-again"><span>' + esc(t('again_pass')) + '</span><input id="p-again" type="password" autocomplete="new-password" maxlength="72"></label>' +
      '<button class="btn" type="submit">' + esc(t('save_pass')) + '</button></form><button class="btn ghost" type="button" data-act="signout">' + esc(t('signout')) + '</button></aside>';
  }
  function savePass() {
    var a = $('p-new').value; if (a.length < 8) return toast(t('pass_short'), true); if (a !== $('p-again').value) return toast(t('pass_diff'), true);
    sb.auth.updateUser({ password: a }).then(function (r) { if (r.error) return toast(r.error.code === 'weak_password' ? t('a_weak_password') : r.error.message, true); closeSide(); toast(t('pass_saved')); }, oops);
  }

  // ---------- events ----------
  app.addEventListener('submit', function (e) {
    e.preventDefault(); var id = e.target.id;
    if (id === 'act-form') saveStatus();
    if (id === 'set-form') saveSettings();
    if (id === 'pw-form') savePass();
    if (id === 'acc-form') {
      var body = { action: 'access_add', venue: ST.venue, email: $('c-email').value.trim(), password: $('c-pass').value || undefined };
      staffFn(body).then(function (j) { toast(t(j.created ? 'acc_new' : 'acc_old')); loadAccess(); }).catch(staffErr);
    }
    if (id === 'pw-for') staffFn({ action: 'access_password', id: ST.pwFor, password: $('p-for').value }).then(function () { ST.pwFor = null; toast(t('pass_set')); render(); }).catch(staffErr);
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'venue') { ST.venue = e.target.value; ST.limit = PAGE; if (!venue().manage) ST.tab = 'requests'; try { localStorage.setItem('blvd_etax_venue', ST.venue); } catch (x) {} render(); load(); if (ST.tab === 'settings') loadAccess(); }
    if (e.target.name === 'to') { keep(); ST.open.to = e.target.value; ST.open.note = null; ST.open.msg = ''; drawSide(); var c = app.querySelector('input[name="to"]:checked'); if (c) c.focus(); }
  });
  app.addEventListener('input', function (e) {
    if (e.target.id !== 'search') return; ST.search = e.target.value.trim(); ST.limit = PAGE; clearTimeout(load.t);
    load.t = setTimeout(function () { if (ST.search && ST.filter !== 'all') ST.filter = 'all'; load(); }, 350);
  });
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button, [data-act]'); if (!b) return; var g = function (n) { return b.getAttribute(n); }, act = g('data-act');
    if (g('data-open')) return openRequest(g('data-open'));
    if (b.hasAttribute('data-copy')) return copy(g('data-copy'), b);
    if (g('data-filter')) { ST.filter = g('data-filter'); ST.limit = PAGE; load(); var f = app.querySelector('[data-filter="' + ST.filter + '"]'); if (f) f.focus(); return; }
    if (g('data-tab')) { ST.tab = g('data-tab'); ST.pwFor = null; ST.armed = false; render(); if (ST.tab === 'settings') loadAccess(); else load(true); return; }
    if (g('data-reason')) { var n = $('x-note'), s = ST.open.to === 'need_info' ? (W[ST.open.r.lang] || W.th)[g('data-reason')] : t(g('data-reason')), al = app.querySelector('#act-form .alert'); if (al) al.remove(); // the customer reads this one: their language
      n.value = n.value.trim() ? n.value.trim() + ', ' + s : s; n.focus(); return; }
    if (g('data-acc')) return staffFn({ action: 'access_set', id: g('data-acc'), active: g('data-on') === 'true' }).then(loadAccess).catch(staffErr);
    if (b.hasAttribute('data-pwfor')) { ST.pwFor = g('data-pwfor') || null; render(); if ($('p-for')) $('p-for').focus(); return; }
    if (act === 'close') closeSide();
    if (act === 'more') { ST.limit += PAGE; load(true); }
    if (act === 'copyall') copyAll(ST.open.r);
    if (act === 'custmsg') customerMsg(ST.open.r);
    if (act === 'mailagain') mailAgain();
    if (act === 'qr') downloadQr();
    if (act === 'clear') clearTest();
    if (act === 'profile') { ST.panel = 'profile'; drawSide(); $('x-close').focus(); }
    if (act === 'signout') sb.auth.signOut().then(signedOut, signedOut);
    if (act === 'bookings') location.href = SIGNIN;
    if (act === 'retry') start();
    if (act === 'lang') {
      lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {}
      if (ST.view === 'main') { keep(); render(); } else if (ST.view === 'none') renderNone(); else if (ST.view === 'fail') renderFail();
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (ST.open || ST.panel)) closeSide(); });
  function signedOut() { if (ST.out) return; ST.out = true; ST.me = null; app.innerHTML = ''; location.replace(SIGNIN); }      // nothing of a customer's stays on screen
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && ST.me) signedOut(); });
  // new requests show up by themselves while the page is open
  function tick() { if (ST.me && ST.view === 'main' && ST.tab === 'requests' && document.visibilityState === 'visible') load(true); }
  setInterval(tick, 30000); document.addEventListener('visibilitychange', tick);

  // ---------- start ----------
  function start() {
    // booking_me is only for the menu: which venue's bookings it leads to (the one last used there)
    Promise.all([q(sb.rpc('etax_me')), sb.rpc('booking_me').then(function (r) {
      var vs = r.error ? [] : r.data.venues, last = null; try { last = localStorage.getItem('blvd_bk_venue'); } catch (e) {}
      return vs.filter(function (v) { return v.id === last; })[0] || vs.filter(function (v) { return v.enabled; })[0] || vs[0] || null;
    }, function () { return null; })]).then(function (r) {
      ST.me = r[0].data; ST.booker = r[1];
      if (ST.booker && ST.booker.configured) sb.from('booking_settings').select('deposit_requests').eq('venue_id', ST.booker.id).maybeSingle().then(function (x) { if (x.data && x.data.deposit_requests) { ST.payments = true; if (ST.view === 'main' && ST.tab === 'requests' && !ST.open && !ST.panel) render(); } }, function () {});
      var ids = ST.me.venues.map(function (v) { return v.id; }), saved = null; try { saved = localStorage.getItem('blvd_etax_venue'); } catch (e) {}
      if (!ids.length) return renderNone();
      if (/[?&]pw=1\b/.test(location.search)) { ST.panel = 'profile'; history.replaceState(null, '', location.pathname); }   // from a "forgot password" email: straight to the new password
      ST.venue = ids.indexOf(saved) >= 0 ? saved : ids[0]; ST.filter = 'new';
      ST.tab = /[?&]tab=settings\b/.test(location.search) && venue().manage ? 'settings' : 'requests'; if (location.search) history.replaceState(null, '', location.pathname);
      render(); load(); if (ST.tab === 'settings') loadAccess();
    }).catch(renderFail);
  }
  function toSignIn() { location.replace(SIGNIN + '?next=etax'); }
  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) start(); else toSignIn(); }, toSignIn);
})();
