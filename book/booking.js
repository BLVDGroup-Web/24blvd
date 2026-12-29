/* 24 BLVD booking engine — guest pages (book + manage). Works for any venue switched on in the staff page.
   All rules (hours, free tables, cut-offs) live in the database; this page only asks and shows.
   Every date and time is venue time (Asia/Bangkok), whatever the guest's phone is set to. */
(function () {
  'use strict';
  var CFG = window.BOOKING_CONFIG || {};
  var TZ = CFG.timezone || 'Asia/Bangkok';
  var body = document.body;
  var app = document.getElementById('app');
  var q = new URLSearchParams(location.search);
  var MODE = body.getAttribute('data-mode') || 'book';
  var VENUE_ID = body.getAttribute('data-venue') || q.get('venue') || '';
  var PHOTO = body.getAttribute('data-photo') || (CFG.photos && CFG.photos[VENUE_ID]) || '';

  // ---------- words ----------
  var W = {
    en: {
      book: 'Book a table', loading: 'Loading', pick: 'Choose a venue', cat_restaurant: 'Restaurants', cat_club: 'Clubs', cat_bar: 'Bars', pick_go: 'Book', none_open: 'Online booking isn’t open yet.', test_tag: 'Test · staff only', test_note: 'Test mode: only staff signed in to the staff site can see this page. Guests can’t book here yet.', when: 'When', guests: 'Guests', other_date: 'Other date',
      time: 'Time', details: 'Your details', counter: 'Counter', table: 'Table', private: 'Private room',
      counter_note: 'Seats at the counter', table_note: 'Reserved tables',
      bkk_time: 'Times are Bangkok time.', closed_day: 'Closed on this date. Please pick another day.',
      full_day: 'Fully booked for {n} on this date. Try another date, or send a request.',
      name: 'Name', phone: 'Phone', email: 'Email', nationality: 'Nationality', choose: 'Choose', occasion: 'Occasion', notes: 'Special request (optional)', notes_ph: 'Allergies, seating, celebrations',
      join: 'Join 24 BLVD Friends & Family for promotions and events (optional).',
      pass: 'Create a password', pass_hint: 'At least 6 characters. This makes your account: you’re signed in when you book, and can see your bookings in My bookings.',
      e_pass: 'Your password needs at least 6 characters.', my_bookings: 'My bookings',
      profile: 'Profile', log_in: 'Log in', sign_up: 'Sign up', signup_note: 'You set your password when you book a table.',
      change_pass: 'Change password', signed_as: 'Signed in as {email}',
      acc_ready: 'Your account is ready. Sign in with {email} to see your bookings.',
      acc_signed: 'You’re signed in as {email}. This booking is in My bookings.',
      acc_exists: 'You already have an account with {email}. Sign in to My bookings to add this booking to it.',
      acc_failed: 'We couldn’t create your account just now, but your booking is confirmed.',
      acc_signed_in: 'You’re signed in as {email}. This booking will be saved to your account.',
      acc_saved: 'This booking is saved to your account ({email}).',
      occ_none: 'Optional', occ_birthday: 'Birthday', occ_anniversary: 'Anniversary', occ_business: 'Business',
      consent: 'I agree that {venue} and the other 24 BLVD venues may keep my name, phone, email and nationality to look after my bookings and visits.',
      privacy: 'Privacy note',
      privacy_text: 'We keep your details to hold and manage your bookings, contact you about them and look after your visits. Only the teams of the 24 BLVD venues can see them. We send promotions and events only if you join Friends & Family, and you can leave at any time. To have your details deleted, contact the venue.',
      confirm: 'Confirm booking', booking: 'Booking…', change: 'Change',
      booked: 'You’re booked', ref: 'Booking reference', date: 'Date', at: 'Time', party: 'Guests', seat: 'Seating',
      where: 'Where', g1: '1 guest', gn: '{n} guests',
      hold: 'We hold your table for {n} minutes after your booking time.',
      hold_until: 'We hold your table until {t}.',
      add_cal: 'Add to calendar', manage: 'Change or cancel', directions: 'Directions',
      save_link: 'Keep this page or the link above: it’s how you change or cancel your booking.',
      big_group: 'Private room or {n}+ guests? Send a request', or_call: 'or call',
      req_title: 'Send a request', req_intro: 'For groups of {n} or more and the private room, send a request and the team will call you to confirm.',
      req_party: 'Number of guests', req_time: 'Preferred time', req_private: 'I’d like the private room',
      send: 'Send request', sending: 'Sending…', req_sent: 'Request sent', req_sent_text: 'The team will call you to confirm. Your reference:',
      back: 'Back to booking', book_again: 'Make another booking',
      your_booking: 'Your booking', cancel: 'Cancel booking', cancel_again: 'Tap again to cancel', cancelling: 'Cancelling…',
      cancelled_ok: 'Your booking is cancelled.',
      change: 'Change booking', change_save: 'Save change', change_saving: 'Saving…', change_keep: 'Keep my booking as it is',
      changed_ok: 'Your booking has been changed.', new_time: 'New time', no_times: 'No times left on this day for this many guests.',
      contact_club: 'To change or cancel this booking, please contact {venue}:', view_booking: 'View booking',
      save_link_club: 'Keep this page or the link above to check your booking. To change or cancel, please contact the club.',
      e_contact_venue: 'Please contact the venue to change or cancel this booking.',
      club_title: 'Send a booking request', club_intro: 'Tell us your details and how you’d like to pay the deposit. The club will reply with your table, the deposit amount and a short time to pay.',
      arrive_by: 'Arrive by {time}', pay_how: 'How will you pay the deposit?', pay_qr: 'Thai QR (PromptPay)', pay_card: 'International credit card',
      conditions: 'Conditions', cond_arrive: 'Please arrive by {time}. After {time} the club reserves the right to cancel your booking without further notice.',
      agree: 'I have read and agree to the conditions.', e_terms: 'Please choose how you’ll pay the deposit and agree to the conditions.',
      send_club: 'Send request', club_sent: 'The club will reply with your table and deposit amount. Then open your booking link to pay.',
      deposit: 'Deposit', pay_within: 'Pay within', pay_scan: 'Scan with your banking app. The amount is filled in.', pay_to: 'Pays {name}.',
      slip: 'Payment slip', send_slip: 'Upload payment slip', uploading: 'Uploading…', e_slip: 'Choose the photo of your payment slip first.',
      e_slip_big: 'That file is too big (10 MB at most).', e_upload: 'The slip couldn’t be uploaded. Please try again.',
      pay_card_btn: 'Pay by card', paid_btn: 'I’ve paid', pay_submitted: 'Thank you. The club is checking your payment and will confirm your booking.',
      pay_expired: 'Payment time ran out, so the table was released. Please contact the club:', pay_wait: 'The club will reply with your table and deposit amount.',
      pay_details_later: 'The club will send you the payment details.', e_pay_closed: 'The time to pay has passed. Please contact the club.',
      e_pay_link_needed: 'The club still needs to add the card payment link.', msg_from: 'Message from {venue}',
      s_confirmed: 'Confirmed', s_requested: 'Request received — we’ll call you', s_cancelled: 'Cancelled', s_seated: 'Seated',
      s_finished: 'Finished', s_no_show: 'Missed', s_declined: 'Not available',
      cannot_cancel: 'This booking can’t be cancelled online any more.',
      unavailable: 'Online booking isn’t open for this venue yet.', no_link: 'This link isn’t complete. Please open the link from your confirmation.',
      e_slot_full: 'Someone just took that time. Please pick another.',
      e_duplicate: 'There’s already a booking for this phone number on this date.',
      e_too_late: 'That time is too soon to book online. Please pick a later time.',
      e_too_far: 'That date is too far ahead to book online.', e_party_size: 'Please choose the number of guests again.',
      e_consent_required: 'Please tick the box to agree, then confirm.', e_invalid_input: 'Please check your name, phone number, email and nationality.', e_missing: 'Please fill in your name, phone, email and nationality.',
      e_venue_closed: 'Closed on this date. Please pick another day.', e_not_found: 'We couldn’t find this booking.',
      e_cancel_closed: 'It’s too late to cancel online.', e_network: 'Connection problem. Please try again.'
    },
    th: {
      book: 'จองโต๊ะ', loading: 'กำลังโหลด', pick: 'เลือกร้าน', cat_restaurant: 'ร้านอาหาร', cat_club: 'คลับ', cat_bar: 'บาร์', pick_go: 'จอง', none_open: 'ยังไม่เปิดให้จองออนไลน์', test_tag: 'ทดสอบ · เฉพาะพนักงาน', test_note: 'โหมดทดสอบ: เห็นได้เฉพาะพนักงานที่ลงชื่อเข้าใช้หน้าพนักงาน ลูกค้ายังจองหน้านี้ไม่ได้', when: 'วันไหน', guests: 'จำนวนคน', other_date: 'วันอื่น',
      time: 'เวลา', details: 'ข้อมูลของคุณ', counter: 'เคาน์เตอร์', table: 'โต๊ะ', private: 'ห้องส่วนตัว',
      counter_note: 'ที่นั่งเคาน์เตอร์', table_note: 'โต๊ะที่จองไว้',
      bkk_time: 'เวลาตามเวลาประเทศไทย', closed_day: 'ร้านปิดในวันนี้ กรุณาเลือกวันอื่น',
      full_day: 'วันนี้เต็มสำหรับ {n} ท่าน ลองเลือกวันอื่น หรือส่งคำขอจอง',
      name: 'ชื่อ', phone: 'เบอร์โทร', email: 'อีเมล', nationality: 'สัญชาติ', choose: 'เลือก', occasion: 'โอกาสพิเศษ', notes: 'คำขอพิเศษ (ไม่บังคับ)', notes_ph: 'แพ้อาหาร ที่นั่ง หรือโอกาสพิเศษ',
      join: 'สมัคร 24 BLVD Friends & Family เพื่อรับโปรโมชันและข่าวกิจกรรม (ไม่บังคับ)',
      pass: 'ตั้งรหัสผ่าน', pass_hint: 'อย่างน้อย 6 ตัวอักษร ใช้สร้างบัญชีของคุณ เมื่อจองแล้วจะเข้าสู่ระบบให้อัตโนมัติ และดูการจองได้ที่ การจองของฉัน',
      e_pass: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', my_bookings: 'การจองของฉัน',
      profile: 'โปรไฟล์', log_in: 'เข้าสู่ระบบ', sign_up: 'สมัครสมาชิก', signup_note: 'ตั้งรหัสผ่านได้ตอนจองโต๊ะ',
      change_pass: 'เปลี่ยนรหัสผ่าน', signed_as: 'เข้าสู่ระบบด้วย {email}',
      acc_ready: 'บัญชีของคุณพร้อมแล้ว เข้าสู่ระบบด้วย {email} เพื่อดูการจองของคุณ',
      acc_signed: 'คุณเข้าสู่ระบบด้วย {email} แล้ว ดูการจองนี้ได้ที่ การจองของฉัน',
      acc_exists: 'คุณมีบัญชีที่ใช้ {email} อยู่แล้ว เข้าสู่ระบบที่ การจองของฉัน เพื่อเพิ่มการจองนี้ในบัญชี',
      acc_failed: 'ยังสร้างบัญชีไม่ได้ในตอนนี้ แต่การจองของคุณยืนยันแล้ว',
      acc_signed_in: 'คุณเข้าสู่ระบบด้วย {email} การจองนี้จะบันทึกในบัญชีของคุณ',
      acc_saved: 'การจองนี้บันทึกในบัญชีของคุณแล้ว ({email})',
      occ_none: 'ไม่บังคับ', occ_birthday: 'วันเกิด', occ_anniversary: 'วันครบรอบ', occ_business: 'ธุรกิจ',
      consent: 'ฉันยินยอมให้ {venue} และร้านในเครือ 24 BLVD เก็บชื่อ เบอร์โทร อีเมล และสัญชาติของฉัน เพื่อดูแลการจองและการมาใช้บริการของฉัน',
      privacy: 'ประกาศความเป็นส่วนตัว',
      privacy_text: 'เราเก็บข้อมูลของคุณเพื่อจัดการการจอง ติดต่อคุณเกี่ยวกับการจอง และดูแลการมาใช้บริการของคุณ มีเพียงทีมงานของร้านในเครือ 24 BLVD ที่เห็นข้อมูลนี้ เราจะส่งโปรโมชันและข่าวกิจกรรมให้เฉพาะเมื่อคุณสมัคร Friends & Family และยกเลิกได้ทุกเมื่อ หากต้องการให้ลบข้อมูล กรุณาติดต่อร้าน',
      confirm: 'ยืนยันการจอง', booking: 'กำลังจอง…', change: 'แก้ไข',
      booked: 'จองเรียบร้อย', ref: 'หมายเลขการจอง', date: 'วันที่', at: 'เวลา', party: 'จำนวนคน', seat: 'ที่นั่ง',
      where: 'สถานที่', g1: '1 ท่าน', gn: '{n} ท่าน',
      hold: 'เราจะเก็บโต๊ะไว้ให้ {n} นาทีหลังเวลาจอง',
      hold_until: 'เราจะเก็บโต๊ะไว้ให้ถึง {t} น.',
      add_cal: 'เพิ่มในปฏิทิน', manage: 'เปลี่ยนหรือยกเลิก', directions: 'เส้นทาง',
      save_link: 'เก็บหน้านี้หรือลิงก์ด้านบนไว้ ใช้สำหรับเปลี่ยนหรือยกเลิกการจอง',
      big_group: 'ห้องส่วนตัว หรือ {n} ท่านขึ้นไป? ส่งคำขอจอง', or_call: 'หรือโทร',
      req_title: 'ส่งคำขอจอง', req_intro: 'สำหรับกลุ่ม {n} ท่านขึ้นไปและห้องส่วนตัว ส่งคำขอแล้วทีมงานจะโทรหาคุณเพื่อยืนยัน',
      req_party: 'จำนวนคน', req_time: 'เวลาที่ต้องการ', req_private: 'ต้องการห้องส่วนตัว',
      send: 'ส่งคำขอ', sending: 'กำลังส่ง…', req_sent: 'ส่งคำขอแล้ว', req_sent_text: 'ทีมงานจะโทรหาคุณเพื่อยืนยัน หมายเลขอ้างอิง:',
      back: 'กลับไปหน้าจอง', book_again: 'จองอีกครั้ง',
      your_booking: 'การจองของคุณ', cancel: 'ยกเลิกการจอง', cancel_again: 'แตะอีกครั้งเพื่อยกเลิก', cancelling: 'กำลังยกเลิก…',
      cancelled_ok: 'ยกเลิกการจองแล้ว',
      change: 'เปลี่ยนการจอง', change_save: 'บันทึกการเปลี่ยนแปลง', change_saving: 'กำลังบันทึก…', change_keep: 'ไม่เปลี่ยน ใช้การจองเดิม',
      changed_ok: 'เปลี่ยนการจองเรียบร้อยแล้ว', new_time: 'เวลาใหม่', no_times: 'วันนี้ไม่มีเวลาว่างสำหรับจำนวนนี้แล้ว',
      contact_club: 'หากต้องการเปลี่ยนหรือยกเลิกการจองนี้ กรุณาติดต่อ {venue}:', view_booking: 'ดูการจอง',
      save_link_club: 'เก็บหน้านี้หรือลิงก์ด้านบนไว้เพื่อดูการจอง หากต้องการเปลี่ยนหรือยกเลิก กรุณาติดต่อคลับ',
      e_contact_venue: 'กรุณาติดต่อร้านเพื่อเปลี่ยนหรือยกเลิกการจองนี้',
      club_title: 'ส่งคำขอจอง', club_intro: 'กรอกข้อมูลและเลือกวิธีชำระมัดจำ คลับจะตอบกลับพร้อมโต๊ะ ยอดมัดจำ และเวลาที่ต้องชำระ',
      arrive_by: 'มาถึงภายใน {time} น.', pay_how: 'ชำระมัดจำด้วยวิธีใด', pay_qr: 'Thai QR (พร้อมเพย์)', pay_card: 'บัตรเครดิตต่างประเทศ',
      conditions: 'เงื่อนไข', cond_arrive: 'กรุณามาถึงภายในเวลา {time} น. หากมาหลังเวลา {time} น. คลับขอสงวนสิทธิ์ยกเลิกการจองโดยไม่แจ้งให้ทราบล่วงหน้า',
      agree: 'ฉันได้อ่านและยอมรับเงื่อนไขทั้งหมด', e_terms: 'กรุณาเลือกวิธีชำระมัดจำและยอมรับเงื่อนไข',
      send_club: 'ส่งคำขอ', club_sent: 'คลับจะตอบกลับพร้อมโต๊ะและยอดมัดจำ จากนั้นเปิดลิงก์การจองเพื่อชำระเงิน',
      deposit: 'มัดจำ', pay_within: 'ชำระภายใน', pay_scan: 'สแกนด้วยแอปธนาคาร ยอดเงินกรอกไว้ให้แล้ว', pay_to: 'ชำระให้ {name}',
      slip: 'สลิปการโอน', send_slip: 'อัปโหลดสลิป', uploading: 'กำลังอัปโหลด…', e_slip: 'กรุณาเลือกรูปสลิปก่อน',
      e_slip_big: 'ไฟล์ใหญ่เกินไป (ไม่เกิน 10 MB)', e_upload: 'อัปโหลดสลิปไม่สำเร็จ กรุณาลองอีกครั้ง',
      pay_card_btn: 'ชำระด้วยบัตร', paid_btn: 'ชำระแล้ว', pay_submitted: 'ขอบคุณ คลับกำลังตรวจสอบการชำระเงินและจะยืนยันการจองของคุณ',
      pay_expired: 'หมดเวลาชำระเงิน โต๊ะถูกปล่อยแล้ว กรุณาติดต่อคลับ:', pay_wait: 'คลับจะตอบกลับพร้อมโต๊ะและยอดมัดจำ',
      pay_details_later: 'คลับจะส่งรายละเอียดการชำระเงินให้คุณ', e_pay_closed: 'หมดเวลาชำระเงินแล้ว กรุณาติดต่อคลับ',
      e_pay_link_needed: 'คลับยังต้องเพิ่มลิงก์ชำระด้วยบัตร', msg_from: 'ข้อความจาก {venue}',
      s_confirmed: 'ยืนยันแล้ว', s_requested: 'ได้รับคำขอแล้ว — เราจะโทรหาคุณ', s_cancelled: 'ยกเลิกแล้ว', s_seated: 'เข้าร้านแล้ว',
      s_finished: 'เสร็จสิ้น', s_no_show: 'ไม่มาตามนัด', s_declined: 'ไม่สามารถรับจองได้',
      cannot_cancel: 'การจองนี้ไม่สามารถยกเลิกออนไลน์ได้แล้ว',
      unavailable: 'ร้านนี้ยังไม่เปิดให้จองออนไลน์', no_link: 'ลิงก์ไม่ครบ กรุณาเปิดลิงก์จากหน้ายืนยันการจอง',
      e_slot_full: 'เวลานี้เพิ่งมีคนจองไป กรุณาเลือกเวลาอื่น',
      e_duplicate: 'เบอร์นี้มีการจองในวันนี้แล้ว',
      e_too_late: 'เวลานี้ใกล้เกินไปสำหรับการจองออนไลน์ กรุณาเลือกเวลาถัดไป',
      e_too_far: 'วันที่นี้ไกลเกินไปสำหรับการจองออนไลน์', e_party_size: 'กรุณาเลือกจำนวนคนอีกครั้ง',
      e_consent_required: 'กรุณาติ๊กช่องยินยอม แล้วกดยืนยัน', e_invalid_input: 'กรุณาตรวจสอบชื่อ เบอร์โทร อีเมล และสัญชาติ', e_missing: 'กรุณากรอกชื่อ เบอร์โทร อีเมล และสัญชาติ',
      e_venue_closed: 'ร้านปิดในวันนี้ กรุณาเลือกวันอื่น', e_not_found: 'ไม่พบการจองนี้',
      e_cancel_closed: 'ไม่สามารถยกเลิกออนไลน์ได้แล้ว', e_network: 'การเชื่อมต่อมีปัญหา กรุณาลองอีกครั้ง'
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

  // ---------- dates (strings 'YYYY-MM-DD' in venue time) ----------
  function utcNoon(ymd) { var p = ymd.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)); }
  function addDays(ymd, n) { var d = utcNoon(ymd); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function loc() { return lang === 'th' ? 'th-TH' : 'en-GB'; }
  function fmtDay(ymd, opt) { return new Intl.DateTimeFormat(loc(), Object.assign({ timeZone: 'UTC' }, opt)).format(utcNoon(ymd)); }
  function longDate(ymd) { return fmtDay(ymd, { weekday: 'long', day: 'numeric', month: 'long' }); }
  function venueTime(iso) { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)); }
  function guests(n) { return n === 1 ? t('g1') : t('gn', { n: n }); }

  // ---------- API ----------
  // Staff signed in to the staff site in this browser send their sign-in, so venues in test mode open for them.
  // Guests have no sign-in: nothing extra loads for them.
  var AUTH = '', GUEST = false, TOK = { staff: '', guest: '' }, PROFILE = null;
  // Look for both sign-ins: staff (opens venues in test mode) and a Friends & Family guest account
  // (fills in the guest's details and saves the booking to their account).
  function signIns() {
    return Promise.all([sessionToken('blvd-bookings-auth'), sessionToken('blvd-guest-auth')]).then(function (r) {
      TOK.staff = r[0]; TOK.guest = r[1];
      if (!TOK.guest) return;
      return rpc('booking_my_profile', {}, TOK.guest).then(function (p) {
        PROFILE = p || {}; GUEST = true; fillFromProfile();
      }, function () { TOK.guest = ''; });
    });
  }
  // only fills boxes the guest hasn't typed in yet
  function fillFromProfile() {
    var f = S.form, p = PROFILE; if (!p) return;
    if (!f.name && p.full_name) f.name = p.full_name;
    if (!f.phone && p.phone) f.phone = p.phone;
    if (!f.email && p.email) f.email = p.email;
    if (!f.nationality && p.nationality) f.nationality = p.nationality;
    if (p.marketing_consent) f.join = true;
  }
  var LIB = null;
  function loadLib() {
    if (LIB) return LIB;
    LIB = new Promise(function (done) {
      if (window.supabase) return done(true);
      var el = document.createElement('script');
      el.src = '/book/vendor/supabase.js';
      el.onload = function () { done(true); };
      el.onerror = function () { done(false); };
      document.head.appendChild(el);
    });
    return LIB;
  }
  function sessionToken(storageKey) {
    var has = false;
    try { has = !!localStorage.getItem(storageKey); } catch (e) {}
    if (!has) return Promise.resolve('');
    return loadLib().then(function (ok) {
      if (!ok) return '';
      try {
        return window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: storageKey } })
          .auth.getSession().then(function (r) { return (r.data && r.data.session && r.data.session.access_token) || ''; }, function () { return ''; });
      } catch (e) { return ''; }
    });
  }
  function rpc(name, params, tok) {
    var h = { apikey: CFG.key, 'Content-Type': 'application/json', Accept: 'application/json' };
    tok = tok || AUTH;
    if (tok) h.Authorization = 'Bearer ' + tok;
    return fetch(CFG.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: h,
      body: JSON.stringify(params || {})
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) { var e = new Error((j && j.message) || 'network'); e.code = (j && j.message) || 'network'; throw e; }
        return j;
      });
    }, function () { var e = new Error('network'); e.code = 'network'; throw e; });
  }
  function errText(e) { var k = 'e_' + (e && e.code); return W.en[k] ? t(k) : t('e_network'); }

  function track(name, extra) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({ venue: S.venue ? S.venue.name : VENUE_ID }, extra || {})); } catch (e) {}
  }

  // ---------- state ----------
  var S = {
    venue: null, date: null, party: 2, time: null, area: null, avail: null, availFor: '',
    view: 'book', busy: false, error: '', result: null, showOther: false,
    form: { name: '', phone: '', email: '', nationality: '', occasion: '', notes: '', join: false, consent: false, rparty: '', rtime: '19:00', rprivate: false }
  };

  function shell(inner) {
    return '<header class="bar"><div class="in"><a class="mark" href="/" aria-label="24 BLVD home"><span class="logo"></span></a>' +
      '<div class="bar-r">' + profileMenu() +
      '<button class="pill lang" type="button" data-act="lang">' + (lang === 'th' ? 'EN' : 'ไทย') + '</button></div></div></header>' +
      '<main>' + inner + foot() + '</main>';
  }
  // Profile button: signed out → Log in / Sign up (the account is made when booking); signed in → My bookings / Change password
  function guestEmail() {
    try { var x = JSON.parse(localStorage.getItem('blvd-guest-auth') || 'null'); return (x && x.refresh_token && x.user && x.user.email) || ''; } catch (e) { return ''; }
  }
  function profileMenu() {
    var email = (PROFILE && GUEST && PROFILE.email) || guestEmail(), item = function (href, k) { return '<a role="menuitem" href="' + href + '">' + esc(t(k)) + '</a>'; };
    var signup = VENUE_ID ? '/book/?venue=' + encodeURIComponent(VENUE_ID) : '/book/';
    return '<div class="prof"><button class="pill" type="button" data-act="profile" aria-haspopup="menu" aria-expanded="false">' + esc(t('profile')) + '</button>' +
      '<div class="prof-menu" role="menu" hidden>' + (email
        ? '<span class="who">' + esc(t('signed_as', { email: email })) + '</span>' + item('/book/account/', 'my_bookings') + item('/book/account/?tab=profile', 'change_pass')
        : item('/book/account/', 'log_in') + '<a role="menuitem" href="' + signup + '" data-act="signup">' + esc(t('sign_up')) + '</a><span class="note">' + esc(t('signup_note')) + '</span>') +
      '</div></div>';
  }
  function setMenu(open) {
    var b = document.querySelector('.prof [data-act="profile"]'), m = document.querySelector('.prof-menu'); if (!b || !m) return;
    m.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  // a tap outside the menu, or Escape, closes it
  document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.prof')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var m = document.querySelector('.prof-menu'); if (m && !m.hidden) { setMenu(false); var b = document.querySelector('.prof [data-act="profile"]'); if (b) b.focus(); }
  });
  function foot() {
    var v = S.venue;
    return '<footer class="foot"><span>' + esc(v && v.location_note || '24 BLVD · Sukhumvit 24, Bangkok') + '</span>' +
      '<span>' + esc(t('bkk_time')) + '</span></footer>';
  }
  function hero() {
    var v = S.venue, tag = lang === 'th' && v.tagline_th ? v.tagline_th : v.tagline;
    return '<section class="hero"><div><span class="label">' + esc(t('book')) + '</span><h1>' + esc(v.name) + '</h1>' +
      (tag ? '<p class="tag">' + esc(tag) + '</p>' : '') + venueLinks(v) +
      (v.location_note ? '<p class="meta label">' + esc(v.location_note) + '</p>' : '') + '</div>' +
      (PHOTO ? '<figure><img src="' + esc(PHOTO) + '" alt="" width="800" height="856"></figure>' : '') + '</section>';
  }
  // Instagram and phone under the description, like the venue links on the home page
  function venueLinks(v) {
    var out = [];
    if (v.instagram) out.push('<a href="https://www.instagram.com/' + encodeURIComponent(v.instagram) + '/" target="_blank" rel="noopener">@' + esc(v.instagram) + '</a>');
    if (v.phone) out.push(phoneLink(v.phone));
    return out.length ? '<div class="v-links">' + out.join('') + '</div>' : '';
  }
  // 0822484864 → "082 248 4864", dialling +66822484864
  function phoneLink(phone) {
    var d = String(phone).replace(/[^\d+]/g, ''), tel = d.charAt(0) === '0' ? '+66' + d.slice(1) : d;
    var shown = /^0\d{9}$/.test(d) ? d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : /^0\d{8}$/.test(d) ? d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5) : phone;
    return '<a href="tel:' + esc(tel) + '">' + esc(shown) + '</a>';
  }
  function alertBox() { return S.error ? '<div class="alert" role="alert">' + S.error + '</div>' : ''; }

  // ---------- render: book ----------
  function render() {
    document.documentElement.lang = lang;
    if (MODE === 'manage') return renderManage();
    if (!VENUE_ID) return renderPicker();
    if (!S.venue) { app.innerHTML = shell(S.error ? alertBox() : '<p class="loading">' + esc(t('loading')) + '…</p>'); return; }
    if (S.view === 'done') return renderDone();
    if (S.view === 'reqdone') return renderReqDone();
    var html = (S.venue.testing ? '<p class="test-note" role="note">' + esc(t('test_note')) + '</p>' : '') + hero() + stepWhen();
    if (isClub()) html += stepClub();
    else if (S.view === 'request') html += stepRequest();
    else { html += stepTime(); if (S.time) html += stepDetails(); }
    app.innerHTML = shell(html);
  }

  function stepWhen() {
    var v = S.venue, closed = v.closed_dates || [], chips = '', inStrip = false;
    for (var i = 0; i < 14; i++) {
      var d = addDays(v.today, i);
      if (d > v.max_date) break;
      if (d === S.date) inStrip = true;
      chips += dateChip(d, closed.indexOf(d) >= 0);
    }
    if (S.date && !inStrip) chips += dateChip(S.date, false);
    chips += '<button class="chip more" type="button" data-act="other">' + esc(t('other_date')) + '</button>';
    var party = '';
    for (var n = 1; n <= v.max_online_party; n++) {
      party += '<button class="sq" type="button" data-party="' + n + '" aria-pressed="' + (S.view !== 'request' && S.party === n) + '">' + n + '</button>';
    }
    if (!isClub()) party += '<button class="sq" type="button" data-party="7+" aria-pressed="' + (S.view === 'request') + '">' + (v.max_online_party + 1) + '+</button>';
    return '<section class="step"><h2><span class="num">01</span>' + esc(t('when')) + '</h2>' +
      '<div class="dates" role="group" aria-label="' + esc(t('when')) + '">' + chips + '</div>' +
      (S.showOther ? '<div class="other-date"><input type="date" id="other-date" min="' + v.today + '" max="' + v.max_date + '" value="' + esc(S.date || '') + '"></div>' : '') +
      '<p class="label sub">' + esc(t('guests')) + '</p><div class="party" role="group" aria-label="' + esc(t('guests')) + '">' + party + '</div>' +
      '</section>';
  }
  function dateChip(d, closed) {
    return '<button class="chip" type="button" data-date="' + d + '" aria-pressed="' + (d === S.date) + '"' + (closed ? ' disabled' : '') +
      ' aria-label="' + esc(longDate(d)) + '"><span>' + esc(fmtDay(d, { weekday: 'short' })) + '</span><b>' + esc(fmtDay(d, { day: 'numeric' })) +
      '</b><span>' + esc(fmtDay(d, { month: 'short' })) + '</span></button>';
  }

  function stepTime() {
    var html = '<section class="step" id="step-time"><h2><span class="num">02</span>' + esc(t('time')) + '</h2>';
    var key = S.date + '|' + S.party, a = S.avail;
    if (!a || S.availFor !== key) return html + '<p class="loading">' + esc(t('loading')) + '…</p></section>';
    if (a.closed) {
      html += '<p class="note">' + esc(t('closed_day')) + '</p>';
    } else {
      var any = false, areas = ['counter', 'table'];
      areas.forEach(function (ar) {
        var list = a.slots && a.slots[ar]; if (!list || !list.length) return;
        var open = list.some(function (s) { return s.ok; }); any = any || open;
        html += '<div class="area" data-area="' + ar + '"><div class="area-head"><span class="label">' + esc(t(ar)) + '</span><span class="dim">' +
          esc(t(ar + '_note')) + '</span></div><div class="times">' +
          list.map(function (s) {
            var on = S.time === s.t && S.area === ar;
            return '<button type="button" data-time="' + s.t + '" data-area="' + ar + '"' + (s.ok ? '' : ' disabled') + ' aria-pressed="' + on + '">' + s.t + '</button>';
          }).join('') + '</div></div>';
      });
      if (!any) html += '<p class="note">' + esc(t('full_day', { n: S.party })) + '</p>';
    }
    html += (S.time ? '' : alertBox()) + '<p class="big-group"><button class="linkbtn" type="button" data-act="request">' + esc(t('big_group', { n: S.venue.max_online_party + 1 })) + '</button>' +
      (S.venue.phone ? ' <span>' + esc(t('or_call')) + ' ' + phoneLink(S.venue.phone) + '</span>' : '') + '</p>';
    return html + '</section>';
  }

  function guestFields() {
    var f = S.form, v = S.venue;
    return '<div class="fields two">' +
      field('f-name', t('name'), '<input id="f-name" name="name" autocomplete="name" required maxlength="100" value="' + esc(f.name) + '">') +
      field('f-phone', t('phone'), '<input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="30" placeholder="08x xxx xxxx" value="' + esc(f.phone) + '">') +
      '</div><div class="fields">' +
      field('f-email', t('email'), '<input id="f-email" name="email" type="email" autocomplete="email" required maxlength="200" value="' + esc(f.email) + '">') +
      (GUEST ? '' : field('f-pass', t('pass'), '<input id="f-pass" name="new-password" type="password" autocomplete="new-password" minlength="6" maxlength="72" value="' + esc(f.pass || '') + '">') +
        '<p class="note">' + esc(t('pass_hint')) + '</p>') +
      field('f-nationality', t('nationality'), '<select id="f-nationality" name="nationality" required><option value="">' + esc(t('choose')) + '</option>' +
        nationalities().map(function (c) { return '<option value="' + c.code + '"' + (c.code === f.nationality ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>') +
      (S.view === 'request' || isClub() ? '' : field('f-occasion', t('occasion'), '<select id="f-occasion" name="occasion">' +
        ['', 'birthday', 'anniversary', 'business'].map(function (o) {
          return '<option value="' + o + '"' + (f.occasion === o ? ' selected' : '') + '>' + esc(t('occ_' + (o || 'none'))) + '</option>';
        }).join('') + '</select>')) +
      field('f-notes', t('notes'), '<textarea id="f-notes" name="notes" maxlength="1000" placeholder="' + esc(t('notes_ph')) + '">' + esc(f.notes) + '</textarea>') +
      (CFG.friends_signup ? '<label class="check"><input type="checkbox" id="f-join" name="join"' + (f.join ? ' checked' : '') + '><span>' + esc(t('join')) + '</span></label>' : '') +
      (GUEST ? '<p class="note signed-in">' + esc(t('acc_signed_in', { email: PROFILE.email || '' })) + '</p>' : '') +
      '<label class="check"><input type="checkbox" id="f-consent" name="consent"' + (f.consent ? ' checked' : '') + '><span>' +
      esc(t('consent', { venue: v.name })) + '</span></label>' +
      '<details class="privacy"><summary>' + esc(t('privacy')) + '</summary><p>' + esc(t('privacy_text')) + '</p></details>' +
      '<div class="hp" aria-hidden="true"><label>Website <input id="f-hp" name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '</div>';
  }
  // Thailand first, then every country A–Z in the reader's language (list from /book/countries.js)
  function nationalities() {
    var all = window.blvdCountries ? window.blvdCountries(lang) : [];
    return all.filter(function (c) { return c.code === 'TH'; }).concat(all.filter(function (c) { return c.code !== 'TH'; }));
  }
  function field(id, label, control) { return '<label class="field" for="' + id + '"><span>' + esc(label) + '</span>' + control + '</label>'; }

  function stepDetails() {
    return '<section class="step" id="step-details"><h2><span class="num">03</span>' + esc(t('details')) + '</h2>' +
      '<div class="summary"><span>' + esc(longDate(S.date)) + '</span><span>' + esc(S.time) + '</span><span>' + esc(guests(S.party)) +
      '</span><span>' + esc(t(S.area)) + '</span></div>' +
      '<form id="book-form" novalidate>' + guestFields() + alertBox() +
      '<button class="btn" id="confirm" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(S.busy ? t('booking') : t('confirm')) + '</button></form></section>';
  }

  // ---------- clubs: request with a deposit ----------
  function isClub() { return !!(S.venue && S.venue.deposit_requests); }
  function stepClub() {
    var v = S.venue, f = S.form, by = String(v.hold_until || '').slice(0, 5);
    var conds = String((lang === 'th' && v.conditions_th) || v.conditions || '').split('\n').filter(function (x) { return x.trim(); });
    if (by) conds.unshift(t('cond_arrive', { time: by }));
    return '<section class="step" id="step-club"><h2><span class="num">02</span>' + esc(t('club_title')) + '</h2>' +
      '<p class="hint" style="margin:0 0 18px">' + esc(t('club_intro')) + '</p>' +
      '<div class="summary"><span>' + esc(longDate(S.date)) + '</span><span>' + esc(guests(S.party)) + '</span>' +
      (by ? '<span>' + esc(t('arrive_by', { time: by })) + '</span>' : '') + '</div>' +
      '<form id="club-form" novalidate>' + guestFields() +
      '<fieldset class="pay-how"><legend class="label">' + esc(t('pay_how')) + '</legend>' + ['qr', 'card'].map(function (m) {
        return '<label class="check"><input type="radio" name="pay" id="pay-' + m + '" value="' + m + '"' + (f.pay === m ? ' checked' : '') + '><span>' + esc(t('pay_' + m)) + '</span></label>';
      }).join('') + '</fieldset>' +
      (conds.length ? '<div class="conditions"><p class="label">' + esc(t('conditions')) + '</p><ol>' + conds.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol></div>' : '') +
      '<label class="check"><input type="checkbox" id="f-terms"' + (f.terms ? ' checked' : '') + '><span>' + esc(t('agree')) + '</span></label>' +
      alertBox() + '<button class="btn" id="send-club" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(S.busy ? t('sending') : t('send_club')) + '</button></form></section>';
  }
  function submitClub() {
    if (S.busy) return;
    var extra = readForm(), f = S.form;
    if (missingDetails()) return;
    if (!f.pay || !f.terms) { S.error = esc(t('e_terms')); return render(); }
    // clubs have no time slots: the request starts at opening time and the guest arrives by the hold time
    var a = S.avail && S.avail.slots, first = a && ((a.table && a.table[0]) || (a.counter && a.counter[0]));
    S.busy = true; S.error = ''; render();
    rpc('booking_request', {
      p_venue: VENUE_ID, p_date: S.date, p_time: first ? first.t : '22:00', p_party: S.party, p_private: false,
      p_name: f.name, p_phone: f.phone, p_email: f.email, p_notes: f.notes, p_lang: lang, p_consent: !!f.consent, p_hp: extra.hp,
      p_nationality: f.nationality || null, p_join: !!f.join, p_pay_method: f.pay, p_conditions: true
    }).then(makeAccount).then(function (r) {
      S.busy = false; S.result = r; S.view = 'reqdone'; track('club_request', { party_size: S.party, pay: f.pay }); render();
    }, function (e) { S.busy = false; S.error = esc(errText(e)); render(); });
  }
  function stepRequest() {
    var f = S.form, v = S.venue;
    return '<section class="step" id="step-request"><h2 class="req"><span class="num">02</span>' + esc(t('req_title')) + '</h2>' +
      '<p class="hint" style="margin:0 0 18px">' + esc(t('req_intro', { n: v.max_online_party + 1 })) + '</p>' +
      '<form id="req-form" novalidate><div class="fields two">' +
      field('r-party', t('req_party'), '<input id="r-party" type="number" inputmode="numeric" min="1" max="200" required value="' + esc(f.rparty || (v.max_online_party + 1)) + '">') +
      field('r-time', t('req_time'), '<input id="r-time" type="time" step="900" required value="' + esc(f.rtime) + '">') + '</div>' +
      (v.has_private ? '<label class="check" style="margin:14px 0 4px"><input type="checkbox" id="r-private"' + (f.rprivate ? ' checked' : '') + '><span>' + esc(t('req_private')) + '</span></label>' : '') +
      '<div class="summary"><span>' + esc(longDate(S.date)) + '</span></div>' +
      guestFields() + alertBox() +
      '<button class="btn" id="send-request" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(S.busy ? t('sending') : t('send')) + '</button>' +
      '<button class="linkbtn" type="button" data-act="back">' + esc(t('back')) + '</button></form></section>';
  }

  function icsHref(r) {
    var v = S.venue, manage = manageUrl(r.token);
    function z(iso) { return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
    function txt(s) { return String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//24 BLVD//Booking//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + r.ref + '@24blvd.com', 'DTSTAMP:' + z(new Date().toISOString()), 'DTSTART:' + z(r.starts_at), 'DTEND:' + z(r.ends_at || r.starts_at),
      'SUMMARY:' + txt(v.name + ' · ' + guests(r.party_size)), 'LOCATION:' + txt(v.location_note),
      'DESCRIPTION:' + txt(t('ref') + ' ' + r.ref + '\n' + t('manage') + ': ' + manage), 'END:VEVENT', 'END:VCALENDAR'];
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
  }
  function guestPage(id) { return (CFG.pages && CFG.pages[id]) || '/book/?venue=' + encodeURIComponent(id); }
  function manageUrl(token) { return location.origin + '/book/manage/?t=' + encodeURIComponent(token); }

  function renderDone() {
    var r = S.result, v = S.venue;
    app.innerHTML = shell('<section class="done"><span class="label">' + esc(v.name) + '</span><h2>' + esc(t('booked')) + '</h2>' +
      '<span class="label dim">' + esc(t('ref')) + '</span><div class="ref">' + esc(r.ref) + '</div>' +
      '<dl class="facts"><div><dt>' + esc(t('date')) + '</dt><dd>' + esc(longDate(S.date)) + '</dd></div>' +
      '<div><dt>' + esc(t('at')) + '</dt><dd>' + esc(venueTime(r.starts_at)) + '</dd></div>' +
      '<div><dt>' + esc(t('party')) + '</dt><dd>' + esc(guests(r.party_size)) + '</dd></div>' +
      '<div><dt>' + esc(t('seat')) + '</dt><dd>' + esc(t(r.area)) + '</dd></div>' +
      (v.location_note ? '<div><dt>' + esc(t('where')) + '</dt><dd>' + esc(v.location_note) + '</dd></div>' : '') + '</dl>' +
      '<p class="note">' + esc(v.hold_until ? t('hold_until', { t: v.hold_until }) : t('hold', { n: v.late_hold_minutes })) + '</p>' +
      '<div class="actions"><a class="btn ics" href="' + icsHref(r) + '" download="' + esc(r.ref) + '.ics">' + esc(t('add_cal')) + '</a>' +
      '<a class="btn ghost manage" href="' + esc(manageUrl(r.token)) + '">' + esc(t(guestChanges() ? 'manage' : 'view_booking')) + '</a>' +
      (v.map_url ? '<a class="btn ghost" href="' + esc(v.map_url) + '" target="_blank" rel="noopener">' + esc(t('directions')) + '</a>' : '') + '</div>' +
      '<p class="note">' + esc(t(guestChanges() ? 'save_link' : 'save_link_club')) + '</p>' + accountNote() +
      '<button class="linkbtn" type="button" data-act="again">' + esc(t('book_again')) + '</button></section>');
    window.scrollTo(0, 0);
  }
  function renderReqDone() {
    var r = S.result, v = S.venue;
    app.innerHTML = shell('<section class="done"><span class="label">' + esc(v.name) + '</span><h2>' + esc(t('req_sent')) + '</h2>' +
      '<p class="note">' + esc(t(isClub() ? 'club_sent' : 'req_sent_text')) + '</p><div class="ref">' + esc(r.ref) + '</div>' +
      '<div class="actions" style="margin-top:22px"><a class="btn ghost manage" href="' + esc(manageUrl(r.token)) + '">' + esc(t(guestChanges() ? 'manage' : 'view_booking')) + '</a></div>' +
      accountNote() +
      '<button class="linkbtn" type="button" data-act="again">' + esc(t('book_again')) + '</button></section>');
    window.scrollTo(0, 0);
  }

  // ---------- render: choose a restaurant (/book/ with no venue) ----------
  var P = { venues: null };
  // venues are shown under Restaurants, Clubs, Bars, from BOOKING_CONFIG.categories; a venue not listed there counts as a restaurant
  var CATS = ['restaurant', 'club', 'bar'];
  function catOf(id) { return (CFG.categories && CFG.categories[id]) || 'restaurant'; }
  function renderPicker() {
    var html = '<section class="hero"><div><span class="label">' + esc(t('book')) + '</span><h1>24 BLVD</h1><p class="tag">' + esc(t('pick')) + '</p></div></section>';
    if (S.error) html += alertBox();
    else if (!P.venues) html += '<p class="loading">' + esc(t('loading')) + '…</p>';
    else if (!P.venues.length) html += '<p class="note">' + esc(t('none_open')) + '</p>';
    else {
      html += CATS.map(function (c) {
        var list = P.venues.filter(function (v) { return catOf(v.id) === c; });
        return !list.length ? '' : '<section class="cat" data-cat="' + c + '"><h2 class="cat-head">' + esc(t('cat_' + c)) + '</h2><div class="venues">' + list.map(function (v) {
      var photo = CFG.photos && CFG.photos[v.id], tag = lang === 'th' && v.tagline_th ? v.tagline_th : v.tagline;
      return '<a class="venue-card" href="' + esc(guestPage(v.id)) + '">' + (photo ? '<img src="' + esc(photo) + '" alt="" width="800" height="500" loading="lazy">' : '') +
        '<div class="vc-body">' + (v.testing ? '<span class="test-tag label">' + esc(t('test_tag')) + '</span>' : '') + '<h3>' + esc(v.name) + '</h3>' + (tag ? '<p>' + esc(tag) + '</p>' : '') +
        (v.location_note ? '<span class="label dim">' + esc(v.location_note) + '</span>' : '') +
        '<span class="go label">' + esc(t('pick_go')) + ' →</span></div></a>';
        }).join('') + '</div></section>';
      }).join('');
    }
    app.innerHTML = shell(html);
  }

  // ---------- render: manage ----------
  var M = { booking: null, armed: false, busy: false, error: '', loaded: false, change: null, note: '' };
  function renderManage() {
    if (!M.loaded) { app.innerHTML = shell(M.error ? '<div class="alert" role="alert">' + M.error + '</div>' : '<p class="loading">' + esc(t('loading')) + '…</p>'); return; }
    var b = M.booking;
    var contact = b.contact_note ? (b.contact_url ? '<a href="' + esc(b.contact_url) + '" target="_blank" rel="noopener">' + esc(b.contact_note) + '</a>' : esc(b.contact_note)) : '';
    var html = '<section class="done manage-card"><span class="label">' + esc(b.venue_name) + '</span><h2>' + esc(t('your_booking')) + '</h2>' +
      '<span class="status label ' + esc(b.status) + '">' + esc(t('s_' + b.status)) + '</span>' +
      '<div class="ref" style="margin-top:10px">' + esc(b.ref) + '</div>' +
      '<dl class="facts"><div><dt>' + esc(t('date')) + '</dt><dd>' + esc(longDate(b.local_date)) + '</dd></div>' +
      '<div><dt>' + esc(t('at')) + '</dt><dd>' + esc(b.local_time) + '</dd></div>' +
      '<div><dt>' + esc(t('party')) + '</dt><dd>' + esc(guests(b.party_size)) + '</dd></div>' +
      (b.table_name ? '<div><dt>' + esc(t('table')) + '</dt><dd>' + esc(b.table_name) + '</dd></div>'
        : b.area ? '<div><dt>' + esc(t('seat')) + '</dt><dd>' + esc(t(b.area)) + '</dd></div>' : '') +
      (b.location_note ? '<div><dt>' + esc(t('where')) + '</dt><dd>' + esc(b.location_note) + '</dd></div>' : '') + '</dl>' +
      ((b.messages && b.messages.length ? b.messages : b.guest_message ? [{ body: b.guest_message }] : []).map(function (m) {
        return '<div class="guest-msg"><span class="label">' + esc(t('msg_from', { venue: b.venue_name })) + (m.created_at ? ' · ' + esc(shortWhen(m.created_at)) : '') +
          '</span><p>' + esc(m.body) + '</p></div>';
      }).join('')) +
      (M.error ? '<div class="alert" role="alert">' + M.error + '</div>' : '') +
      (M.note ? '<p class="note ok">' + esc(M.note) + '</p>' : '');
    if (M.change) return void (app.innerHTML = shell(html + changeForm() + '</section>'));
    if (b.deposit_requests && b.status === 'requested') {
      html += paySection(b, contact);
    } else if (b.guest_changes === false && (b.status === 'confirmed' || b.status === 'requested')) {
      html += '<p class="note">' + esc(t('contact_club', { venue: b.venue_name })) + ' ' + contact + '</p>';
    } else if (b.status === 'cancelled') {
      html += '<p class="note">' + esc(t('cancelled_ok')) + '</p>';
    } else if (b.can_cancel) {
      if (b.can_change) html += '<button class="btn" id="change" type="button"' + (M.busy ? ' disabled' : '') + '>' + esc(t('change')) + '</button>';
      html += '<button class="btn' + (b.can_change ? ' ghost' : '') + (M.armed ? ' armed' : '') + '" id="cancel" type="button"' + (M.busy ? ' disabled' : '') + '>' +
        esc(M.busy ? t('cancelling') : M.armed ? t('cancel_again') : t('cancel')) + '</button>';
    } else if (b.status === 'confirmed' || b.status === 'requested') {
      html += '<p class="note">' + esc(t('cannot_cancel')) + ' ' + contact + '</p>';
    }
    if (b.map_url) html += '<a class="btn ghost" href="' + esc(b.map_url) + '" target="_blank" rel="noopener">' + esc(t('directions')) + '</a>';
    if (b.venue_id) html += '<a class="linkbtn" href="' + esc(guestPage(b.venue_id)) + '" style="display:inline-block;margin-top:10px">' + esc(t('book_again')) + '</a>';
    app.innerHTML = shell(html + '</section>');
  }

  // ---------- data ----------
  function loadAvail() {
    var key = S.date + '|' + S.party;
    S.availFor = ''; S.avail = null; render();
    return rpc('booking_availability', { p_venue: VENUE_ID, p_date: S.date, p_party: S.party }).then(function (a) {
      if (key !== S.date + '|' + S.party) return;
      S.avail = a; S.availFor = key;
      if (S.time && !(a.slots && a.slots[S.area] || []).some(function (s) { return s.t === S.time && s.ok; })) { S.time = null; S.area = null; }
      render();
    }, function (e) { S.error = esc(errText(e)); S.avail = { closed: false, slots: {} }; S.availFor = key; render(); });
  }
  function firstOpen(v) {
    for (var i = 0; i <= 60; i++) { var d = addDays(v.today, i); if (d > v.max_date) break; if ((v.closed_dates || []).indexOf(d) < 0) return d; }
    return v.today;
  }

  function readForm() {
    var g = function (id) { var el = document.getElementById(id); return el ? el : null; };
    var f = S.form;
    if (g('f-name')) f.name = g('f-name').value;
    if (g('f-phone')) f.phone = g('f-phone').value;
    if (g('f-email')) f.email = g('f-email').value;
    if (g('f-nationality')) f.nationality = g('f-nationality').value;
    if (g('f-join')) f.join = g('f-join').checked;
    if (g('f-pass')) f.pass = g('f-pass').value;
    var pay = document.querySelector('input[name="pay"]:checked'); if (pay) f.pay = pay.value;
    if (g('f-terms')) f.terms = g('f-terms').checked;
    if (g('f-occasion')) f.occasion = g('f-occasion').value;
    if (g('f-notes')) f.notes = g('f-notes').value;
    if (g('f-consent')) f.consent = g('f-consent').checked;
    if (g('r-party')) f.rparty = g('r-party').value;
    if (g('r-time')) f.rtime = g('r-time').value;
    if (g('r-private')) f.rprivate = g('r-private').checked;
    return { hp: g('f-hp') ? g('f-hp').value : '' };
  }

  // name, phone, email and nationality must be filled in before we send anything
  function missingDetails() {
    var f = S.form, gone = ['name', 'phone', 'email', 'nationality'].filter(function (k) { return !String(f[k] || '').trim(); });
    if (!gone.length && !GUEST && String(f.pass || '').length < 6) gone = ['pass'];
    if (!gone.length) return false;
    S.error = esc(t(gone[0] === 'pass' ? 'e_pass' : 'e_missing')); render();
    var el = document.getElementById('f-' + gone[0]); if (el) el.focus();
    return true;
  }
  function submitBooking() {
    if (S.busy) return;
    var extra = readForm(), f = S.form;
    if (missingDetails()) return;
    S.busy = true; S.error = ''; render();
    rpc('booking_create', {
      p_venue: VENUE_ID, p_date: S.date, p_time: S.time, p_party: S.party, p_area: S.area,
      p_name: f.name, p_phone: f.phone, p_email: f.email, p_occasion: f.occasion, p_notes: f.notes,
      p_lang: lang, p_consent: !!f.consent, p_hp: extra.hp, p_nationality: f.nationality || null, p_join: !!f.join
    }).then(makeAccount).then(function (r) {
      S.busy = false; S.result = r; S.view = 'done'; track('booking_complete', { party_size: r.party_size }); render();
    }, function (e) {
      S.busy = false; S.error = esc(errText(e));
      if (e.code === 'slot_full' || e.code === 'too_late') { S.time = null; S.area = null; loadAvail().then(scrollToTimes); }
      else render();
    });
  }
  // Friends & Family: the new booking's private token lets the guest-account function make the sign-in.
  // An email that already has an account keeps the token, so "My bookings" adds this booking after sign-in.
  function makeAccount(r) {
    var f = S.form, pass = f.pass; f.pass = ''; S.account = null;
    if (GUEST) {
      // booked with the staff sign-in (club test pages): My bookings adds it at the next visit
      if (AUTH !== TOK.guest) { try { var c0 = JSON.parse(localStorage.getItem('blvd_claim') || '[]'); c0.push(r.token); localStorage.setItem('blvd_claim', JSON.stringify(c0.slice(-20))); } catch (e) {} }
      S.account = { state: 'saved', email: PROFILE.email || '' };
      return r;
    }
    if (!pass) return r;
    var email = String(f.email || '').trim().toLowerCase(), who = { full_name: f.name, phone: f.phone, nationality: f.nationality };
    var done = function (state) { S.account = { state: state, email: email }; return r; };
    return fetch(CFG.url + '/functions/v1/guest-account', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key },
      body: JSON.stringify({ token: r.token, password: pass }) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (x) {
        // new account: sign straight in
        if (x.ok) return signInGuest(email, pass, who).then(function (ok) { return done(ok ? 'signed' : 'ready'); });
        if (x.j.error !== 'exists') return done('failed');
        // the email has an account already: their password signs them in and adds the booking; otherwise it waits for their next sign-in
        return signInGuest(email, pass, who).then(function (ok) {
          if (!ok) { keepClaim(r.token); return done('exists'); }
          return rpc('booking_claim', { p_token: r.token }, TOK.guest).then(function () { return done('signed'); },
            function () { keepClaim(r.token); return done('signed'); });
        });
      }, function () { return done('failed'); });
  }
  function keepClaim(token) {
    try { var c = JSON.parse(localStorage.getItem('blvd_claim') || '[]'); c.push(token); localStorage.setItem('blvd_claim', JSON.stringify(c.slice(-20))); } catch (e) {}
  }
  // signs the guest in on this browser (the same sign-in My bookings uses), so they don't have to
  function signInGuest(email, pass, who) {
    return loadLib().then(function (ok) {
      if (!ok) return false;
      var client = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'blvd-guest-auth' } });
      return client.auth.signInWithPassword({ email: email, password: pass }).then(function (res) {
        var s = res && res.data && res.data.session;
        if (!s) return false;
        TOK.guest = s.access_token; GUEST = true;
        PROFILE = { email: email, full_name: who.full_name, phone: who.phone, nationality: who.nationality };
        if (!TOK.staff) AUTH = TOK.guest;
        return true;
      }, function () { return false; });
    }, function () { return false; });
  }
  // restaurants: guests change or cancel online; clubs: they contact the club
  function guestChanges() { return !(S.venue && S.venue.guest_changes === false); }
  function accountNote() {
    var a = S.account; if (!a) return '';
    return '<div class="acct"><p>' + esc(t('acc_' + a.state, { email: a.email || '' })) + '</p>' +
      (a.state === 'failed' ? '' : '<a class="btn mybk" href="/book/account/">' + esc(t('my_bookings')) + '</a>') + '</div>';
  }
  function submitRequest() {
    if (S.busy) return;
    var extra = readForm(), f = S.form;
    if (missingDetails()) return;
    S.busy = true; S.error = ''; render();
    rpc('booking_request', {
      p_venue: VENUE_ID, p_date: S.date, p_time: f.rtime, p_party: parseInt(f.rparty, 10) || 0, p_private: !!f.rprivate,
      p_name: f.name, p_phone: f.phone, p_email: f.email, p_notes: f.notes, p_lang: lang, p_consent: !!f.consent, p_hp: extra.hp,
      p_nationality: f.nationality || null, p_join: !!f.join
    }).then(makeAccount).then(function (r) {
      S.busy = false; S.result = r; S.view = 'reqdone'; track('request_submit', { party_size: parseInt(f.rparty, 10) || 0 }); render();
    }, function (e) { S.busy = false; S.error = esc(errText(e)); render(); });
  }
  function scrollToTimes() { var el = document.getElementById('step-time'); if (el) el.scrollIntoView({ block: 'start' }); }

  // ---------- events ----------
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button, a'); if (!b || !app.contains(b)) return;
    if (b.tagName === 'BUTTON' && b.disabled) return;
    var act = b.getAttribute('data-act');
    if (act === 'profile') { var mm = document.querySelector('.prof-menu'); return setMenu(!!(mm && mm.hidden)); }
    if (act === 'signup') {
      // already on that booking page: just close the menu and go back to the start of the booking
      var here = location.pathname + location.search, to = b.getAttribute('href');
      setMenu(false);
      if (to === here || (to === '/book/' && location.pathname === '/book/' && !VENUE_ID)) { e.preventDefault(); window.scrollTo(0, 0); }
      return;
    }
    if (act === 'lang') {
      if (MODE !== 'manage') readForm();
      lang = lang === 'th' ? 'en' : 'th'; try { localStorage.setItem('blvd_lang', lang); } catch (x) {}
      return render();
    }
    if (MODE === 'manage') {
      if (b.id === 'cancel') return manageCancel();
      if (b.id === 'change') return changeStart();
      if (b.id === 'send-slip') return sendSlip();
      if (b.id === 'paid') return payCard();
      if (b.id === 'c-save') return changeSave();
      if (b.id === 'c-back') { M.change = null; M.error = ''; return renderManage(); }
      if (b.classList.contains('c-slot') && M.change) { M.change.time = b.getAttribute('data-time'); return renderManage(); }
      return;
    }
    if (b.hasAttribute('data-date')) {
      readForm(); S.date = b.getAttribute('data-date'); S.time = null; S.area = null; S.error = '';
      if (S.view === 'request') return render();
      return loadAvail();
    }
    if (b.hasAttribute('data-party')) {
      readForm(); var p = b.getAttribute('data-party'); S.error = '';
      if (p === '7+') { S.view = 'request'; S.time = null; return render(); }
      S.view = 'book'; S.party = +p; S.time = null; S.area = null; return loadAvail();
    }
    if (b.hasAttribute('data-time')) {
      readForm(); var first = !S.time;
      S.time = b.getAttribute('data-time'); S.area = b.getAttribute('data-area'); S.error = '';
      if (first) track('booking_start');
      render();
      var d = document.getElementById('step-details'); if (d) d.scrollIntoView({ block: 'start' });
      return;
    }
    if (act === 'other') { S.showOther = !S.showOther; render(); var od = document.getElementById('other-date'); if (od) { od.focus(); try { od.showPicker(); } catch (x) {} } return; }
    if (act === 'request') { readForm(); S.view = 'request'; S.error = ''; S.time = null; render(); var r = document.getElementById('step-request'); if (r) r.scrollIntoView({ block: 'start' }); return; }
    if (act === 'back') { readForm(); S.view = 'book'; S.error = ''; return loadAvail(); }
    if (act === 'again') { S.view = 'book'; S.result = null; S.time = null; S.area = null; S.error = ''; return loadAvail(); }
  });
  app.addEventListener('change', function (e) {
    if (MODE === 'manage' && M.change) {
      if (e.target.id === 'c-date' && e.target.value) { M.change.date = e.target.value; M.change.time = null; return changeLoad(); }
      if (e.target.id === 'c-party') { M.change.party = +e.target.value; M.change.time = null; return changeLoad(); }
      return;
    }
    if (e.target.id === 'other-date' && e.target.value) {
      var d = e.target.value, v = S.venue;
      if (d < v.today || d > v.max_date) return;
      readForm(); S.date = d; S.time = null; S.area = null; S.showOther = false;
      if (S.view === 'request') return render();
      loadAvail();
    }
  });
  app.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'book-form') submitBooking();
    if (e.target.id === 'req-form') submitRequest();
    if (e.target.id === 'club-form') submitClub();
  });

  // ---------- club deposit: pay by Thai QR (slip upload) or card link, within the time the club gives ----------
  function payLeft() {
    var b = M.booking, ms = Date.parse(b.pay_due_at) - (Date.now() + (M.offset || 0));
    if (!(ms > 0)) return '0:00';
    var sec = Math.floor(ms / 1000);
    return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2);
  }
  function paySection(b, contact) {
    var st = b.pay_status;
    if (!st) return '<p class="note">' + esc(t('pay_wait')) + '</p>';
    if (st === 'submitted') return '<p class="note ok">' + esc(t('pay_submitted')) + '</p>';
    if (st === 'expired') return '<p class="note">' + esc(t('pay_expired')) + ' ' + contact + '</p>';
    if (st !== 'due') return '';
    var amt = '฿' + Number(b.deposit_amount).toLocaleString('en-US', { maximumFractionDigits: 2 });
    var h = '<div class="pay"><dl class="facts"><div><dt>' + esc(t('deposit')) + '</dt><dd>' + esc(amt) + '</dd></div>' +
      '<div><dt>' + esc(t('pay_within')) + '</dt><dd id="pay-left">' + payLeft() + '</dd></div></dl>';
    if (b.pay_method === 'card') {
      h += b.pay_link ? '<a class="btn" id="pay-card-link" href="' + esc(b.pay_link) + '" target="_blank" rel="noopener">' + esc(t('pay_card_btn')) + '</a>'
        : '<p class="note">' + esc(t('pay_details_later')) + '</p>';
      h += '<button class="btn ghost" id="paid" type="button"' + (M.busy ? ' disabled' : '') + '>' + esc(t('paid_btn')) + '</button>';
    } else {
      if (b.promptpay_id && window.qrcode && window.blvdPromptPay) {
        var qr = window.qrcode(0, 'M'); qr.addData(window.blvdPromptPay(b.promptpay_id, b.deposit_amount)); qr.make();
        h += '<div class="pp-qr">' + qr.createSvgTag(6, 4) + '</div><p class="note">' + esc(t('pay_scan')) +
          (b.promptpay_name ? ' ' + esc(t('pay_to', { name: b.promptpay_name })) : '') + '</p>';
      } else h += '<p class="note">' + esc(t('pay_details_later')) + '</p>';
      h += field('slip', t('slip'), '<input id="slip" type="file" accept="image/*,application/pdf">') +
        '<button class="btn" id="send-slip" type="button"' + (M.busy ? ' disabled' : '') + '>' + esc(M.busy ? t('uploading') : t('send_slip')) + '</button>';
    }
    return h + '</div>';
  }
  function sendSlip() {
    var el = document.getElementById('slip'), file = el && el.files && el.files[0];
    if (M.busy) return;
    if (!file) { M.error = esc(t('e_slip')); return renderManage(); }
    if (file.size > 10 * 1024 * 1024) { M.error = esc(t('e_slip_big')); return renderManage(); }
    var tok = q.get('t'), ext = ((file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)) || 'jpg';
    var path = tok + '/' + Date.now() + '-slip.' + ext;
    M.busy = true; M.error = ''; renderManage();
    // upload with Supabase's own client (it sends the keys the way Storage expects)
    M.sb = M.sb || window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    M.sb.storage.from('booking-payments').upload(path, file, { contentType: file.type || undefined, upsert: false }).then(function (x) {
      if (x.error) throw { code: 'upload' };
      return rpc('booking_pay_submit', { p_token: tok, p_path: path });
    }).then(function (b) { M.busy = false; M.booking = b; track('deposit_slip'); renderManage(); },
      function (e) { M.busy = false; M.error = esc(e && e.code === 'upload' ? t('e_upload') : errText(e)); renderManage(); });
  }
  function payCard() {
    if (M.busy) return;
    M.busy = true; M.error = ''; renderManage();
    rpc('booking_pay_submit', { p_token: q.get('t'), p_path: null }).then(function (b) { M.busy = false; M.booking = b; track('deposit_card'); renderManage(); },
      function (e) { M.busy = false; M.error = esc(errText(e)); renderManage(); });
  }
  // the countdown ticks without redrawing the page (a chosen slip file stays chosen); at zero the booking is reloaded
  setInterval(function () {
    var b = M.booking, el = document.getElementById('pay-left');
    if (!b || b.pay_status !== 'due' || !el) return;
    el.textContent = payLeft();
    if (el.textContent === '0:00' && !M.reloading) {
      M.reloading = true;
      rpc('booking_get', { p_token: q.get('t') }).then(function (nb) { M.reloading = false; M.booking = nb; renderManage(); }, function () { M.reloading = false; });
    }
  }, 1000);

  // ---------- change a booking (restaurants) ----------
  function shortWhen(iso) {
    var d = new Date(iso);
    return new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-GB', { timeZone: CFG.timezone || 'Asia/Bangkok', day: 'numeric', month: 'short' }).format(d) + ' ' +
      new Intl.DateTimeFormat('en-GB', { timeZone: CFG.timezone || 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  }
  function changeForm() {
    var c = M.change, b = M.booking, max = b.max_online_party || 6, opts = '';
    for (var n = 1; n <= max; n++) opts += '<option value="' + n + '"' + (n === c.party ? ' selected' : '') + '>' + esc(guests(n)) + '</option>';
    var v = c.venue || {}, times = '';
    if (!c.avail) times = '<p class="loading">' + esc(t('loading')) + '…</p>';
    else {
      var list = (c.avail.slots && c.avail.slots[b.area]) || [];
      var mine = c.date === b.local_date ? b.local_time : null;
      var ok = list.filter(function (s) { return s.ok || s.t === mine; });
      times = ok.length ? '<div class="times">' + ok.map(function (s) {
        return '<button type="button" class="c-slot" data-time="' + s.t + '" aria-pressed="' + (s.t === c.time) + '">' + s.t + '</button>'; }).join('') + '</div>'
        : '<p class="note">' + esc(t('no_times')) + '</p>';
    }
    return '<div class="change-form fields">' +
      field('c-date', t('date'), '<input id="c-date" type="date" value="' + esc(c.date) + '"' + (v.today ? ' min="' + v.today + '"' : '') + (v.max_date ? ' max="' + v.max_date + '"' : '') + '>') +
      field('c-party', t('party'), '<select id="c-party">' + opts + '</select>') +
      '<div class="field"><span>' + esc(t('new_time')) + '</span>' + times + '</div>' +
      '<button class="btn" id="c-save" type="button"' + (!c.time || M.busy ? ' disabled' : '') + '>' + esc(M.busy ? t('change_saving') : t('change_save')) + '</button>' +
      '<button class="linkbtn" id="c-back" type="button">' + esc(t('change_keep')) + '</button></div>';
  }
  function changeLoad() {
    var c = M.change, key = c.date + '|' + c.party; c.avail = null; renderManage();
    rpc('booking_availability', { p_venue: M.booking.venue_id, p_date: c.date, p_party: c.party }).then(function (a) {
      if (!M.change || key !== M.change.date + '|' + M.change.party) return;
      M.change.avail = a; renderManage();
    }, function (e) { if (M.change) { M.change.avail = { slots: {} }; M.error = esc(errText(e)); renderManage(); } });
  }
  function changeStart() {
    var b = M.booking; M.error = ''; M.note = '';
    M.change = { date: b.local_date, party: b.party_size, time: b.local_time, avail: null, venue: null };
    rpc('booking_public_venue', { p_venue: b.venue_id }).then(function (v) { if (M.change) { M.change.venue = v; renderManage(); } }, function () {});
    changeLoad();
  }
  function changeSave() {
    var c = M.change; if (!c || !c.time || M.busy) return;
    M.busy = true; M.error = ''; renderManage();
    rpc('booking_change', { p_token: q.get('t'), p_date: c.date, p_time: c.time, p_party: c.party }).then(function (b) {
      M.busy = false; M.change = null; M.booking = b; M.note = t('changed_ok'); track('booking_change'); renderManage();
    }, function (e) { M.busy = false; M.error = esc(errText(e)); if (e.code === 'slot_full') changeLoad(); else renderManage(); });
  }
  function manageCancel() {
    if (M.busy) return;
    if (!M.armed) { M.armed = true; M.error = ''; renderManage(); setTimeout(function () { if (M.armed && !M.busy) { M.armed = false; renderManage(); } }, 6000); return; }
    M.busy = true; renderManage();
    rpc('booking_cancel', { p_token: q.get('t') }).then(function (b) {
      M.busy = false; M.armed = false; M.booking = b; M.error = ''; track('booking_cancel'); renderManage();
    }, function (e) {
      M.busy = false; M.armed = false;
      var b = M.booking, contact = b.contact_note ? (b.contact_url ? ' <a href="' + esc(b.contact_url) + '" target="_blank" rel="noopener">' + esc(b.contact_note) + '</a>' : ' ' + esc(b.contact_note)) : '';
      M.error = esc(errText(e)) + (e.code === 'cancel_closed' ? contact : '');
      if (e.code === 'cancel_closed') b.can_cancel = false;
      renderManage();
    });
  }

  // ---------- start ----------
  if (!CFG.url || !CFG.key) { app.textContent = 'Booking is not configured.'; return; }
  if (MODE === 'manage') {
    render();
    var tok = q.get('t');
    if (!tok) { M.error = esc(t('no_link')); return renderManage(); }
    rpc('booking_get', { p_token: tok }).then(function (b) {
      M.booking = b; M.loaded = true; M.offset = b.server_now ? Date.parse(b.server_now) - Date.now() : 0;
      if (!q.get('lang') && b.lang && !(function () { try { return localStorage.getItem('blvd_lang'); } catch (e) { return null; } })()) lang = b.lang;
      renderManage();
    }, function (e) { M.error = esc(errText(e)); renderManage(); });
    return;
  }
  render();
  signIns().then(function () {
    if (GUEST) render();
    if (!VENUE_ID) {
      AUTH = TOK.staff || TOK.guest;
      rpc('booking_public_venues', {}).then(function (list) { P.venues = list || []; render(); },
        function (e) { S.error = esc(errText(e)); render(); });
      return;
    }
    // a signed-in guest books with their own sign-in, so the booking goes to their account;
    // a venue in test mode opens only with the staff sign-in
    AUTH = TOK.guest || TOK.staff;
    var venue = rpc('booking_public_venue', { p_venue: VENUE_ID });
    if (TOK.guest && TOK.staff) venue = venue.catch(function () { AUTH = TOK.staff; return rpc('booking_public_venue', { p_venue: VENUE_ID }); });
    venue.then(function (v) {
      S.venue = v; S.date = firstOpen(v); document.title = t('book') + ' · ' + v.name + ' · 24 BLVD';
      if (q.get('party') === '7+' || q.get('request') === '1') { S.view = 'request'; return render(); }
      loadAvail();
    }, function (e) { S.error = esc(e.code === 'not_found' ? t('unavailable') : errText(e)); render(); });
  });
})();
