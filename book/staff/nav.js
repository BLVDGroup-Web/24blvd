/* The menu on both staff pages (/book/staff/ and /etax/staff/): Bookings ▾, Messages, e-Tax, Settings ▾.
   Each page passes what this person may see; the database decides what they can really open. */
(function () {
  'use strict';
  var W = {
    en: { nav: 'Sections', bookings: 'Bookings', today: 'Day', all: 'All bookings', requests: 'Requests', add: 'Add booking', blocks: 'Blocked tables', payments: 'Payments', guests: 'Booking list', guests_hint: 'Guest details',
      messages: 'Messages', etax: 'e-Tax', settings: 'Settings', staff: 'Staff accounts', venues: 'Venues', set_bookings: 'Bookings', set_messages: 'Messages (LINE bot)', set_etax: 'e-Tax' },
    th: { nav: 'เมนู', bookings: 'การจอง', today: 'รายวัน', all: 'การจองทั้งหมด', requests: 'คำขอจอง', add: 'เพิ่มการจอง', blocks: 'โต๊ะที่ปิดไว้', payments: 'การชำระเงิน', guests: 'รายชื่อผู้จอง', guests_hint: 'ข้อมูลลูกค้า',
      messages: 'ข้อความ', etax: 'e-Tax', settings: 'ตั้งค่า', staff: 'บัญชีพนักงาน', venues: 'ร้าน', set_bookings: 'การจอง', set_messages: 'ข้อความ (LINE bot)', set_etax: 'e-Tax' }
  };
  var open = null;                                                 // the menu that is open now; kept when the page redraws itself
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function badge(n) { return '<span class="badge"' + (n ? '' : ' hidden') + '>' + (n || '') + '</span>'; }

  /* o: { page: 'book' | 'etax', tab, lang, admin, venue: {configured, role, sections} or null, payments, etax, etaxManage, n: {requests, messages, etax} } */
  function html(o) {
    var t = W[o.lang] || W.en, v = o.venue, cfg = !!(v && v.configured), manage = o.admin || (v && v.role === 'manager'), n = o.n || {};
    function can(x) { return manage || !!v && (v.sections || []).indexOf(x) >= 0; }
    function item(page, tab, label, key, count, hint) {
      var on = o.page === page && o.tab === tab, a = ' data-k="' + key + '"' + (on ? ' aria-current="page"' : '');
      var inner = '<span>' + esc(label) + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span>' + badge(count);
      return { on: on, html: o.page === page ? '<button type="button" data-tab="' + tab + '"' + a + '>' + inner + '</button>'
        : '<a href="' + (page === 'book' ? '/book/staff/?tab=' + tab : '/etax/staff/' + (tab === 'settings' ? '?tab=settings' : '')) + '"' + a + '>' + inner + '</a>' };
    }
    function group(key, items, count) {
      if (!items.length) return '';
      var on = items.some(function (x) { return x.on; }), up = open === key;
      return '<div class="nav-g"><button type="button" data-nav="' + key + '" data-k="' + key + '" aria-expanded="' + up + '"' + (on ? ' aria-current="true"' : '') + '><span>' + esc(t[key]) + '</span>' + badge(count) + '<i class="caret" aria-hidden="true"></i></button>' +
        '<div class="nav-menu"' + (up ? '' : ' hidden') + '>' + items.map(function (x) { return x.html; }).join('') + '</div></div>';
    }
    var bk = [], set = [];
    if (cfg) bk.push(item('book', 'today', t.today, 'today'), item('book', 'bookings', t.all, 'all'), item('book', 'requests', t.requests, 'requests', n.requests), item('book', 'add', t.add, 'add'), item('book', 'blocks', t.blocks, 'blocks'));
    if (cfg && o.payments) bk.push(item('book', 'payments', t.payments, 'payments'));
    if (v && can('bookings')) bk.push(item('book', 'guests', t.guests, 'guests', 0, t.guests_hint));
    if (manage) set.push(item('book', 'staff', t.staff, 'staff'));
    if (o.admin) set.push(item('book', 'venues', t.venues, 'venues'));
    if (manage && cfg) set.push(item('book', 'settings', t.set_bookings, 'set_bookings'));
    if (manage) set.push(item('book', 'bot', t.set_messages, 'set_messages'));
    if (o.etaxManage) set.push(item('etax', 'settings', t.set_etax, 'set_etax'));
    return '<nav class="tabs" aria-label="' + esc(t.nav) + '"><div class="in">' + group('bookings', bk, n.requests) +
      (v && can('messages') ? item('book', 'messages', t.messages, 'messages', n.messages).html : '') + (o.etax ? item('etax', 'requests', t.etax, 'etax', n.etax).html : '') + group('settings', set) + '</div></nav>';
  }
  function setBadge(key, n) {
    document.querySelectorAll('.tabs [data-k="' + key + '"] > .badge').forEach(function (b) { b.textContent = n || ''; b.hidden = !n; });
  }
  function show(key) {
    open = key;
    document.querySelectorAll('.tabs [data-nav]').forEach(function (b) {
      var up = b.getAttribute('data-nav') === key; b.setAttribute('aria-expanded', up); b.nextElementSibling.hidden = !up;
    });
  }
  // runs before the page's own click handling, so choosing an item closes the menu first
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.tabs [data-nav]');
    if (b) { var k = b.getAttribute('data-nav'); show(open === k ? null : k); } else if (open) show(null);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!open) return;
    var b = document.querySelector('.tabs [data-nav="' + open + '"]'), items = b ? [].slice.call(b.nextElementSibling.children) : [], i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { show(null); if (b) b.focus(); e.stopPropagation(); }
    else if (items.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + items.length) % items.length].focus(); }
  }, true);
  window.STAFFNAV = { html: html, badge: setBadge };
})();
