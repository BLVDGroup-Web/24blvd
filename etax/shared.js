// e-Tax request pages: small helpers used by the customer form and the staff page.
(function (root) {
  'use strict';
  var X = {};
  // Thai digits → 0-9
  X.arabic = function (s) { return String(s == null ? '' : s).replace(/[๐-๙]/g, function (c) { return String(c.charCodeAt(0) - 0x0E50); }); };
  X.digits = function (s) { return X.arabic(s).replace(/\D/g, ''); };
  // Thai tax ID (company or person): 13 digits, the last one is a check digit
  X.taxIdOk = function (s) {
    var d = X.digits(s), sum = 0;
    if (d.length !== 13) return false;
    for (var i = 0; i < 12; i++) sum += +d[i] * (13 - i);
    return (11 - sum % 11) % 10 === +d[12];
  };
  // 0105555123450 → 0-1055-55123-45-0
  X.taxIdShow = function (s) { return /^\d{13}$/.test(s || '') ? s.replace(/^(\d)(\d{4})(\d{5})(\d\d)(\d)$/, '$1-$2-$3-$4-$5') : (s || ''); };
  // "1,234.5" → 1234.5, or null when it isn't an amount
  X.amount = function (s) { var v = X.arabic(s).replace(/[,\s฿]/g, ''); return /^\d{1,9}(\.\d{1,2})?$/.test(v) && +v > 0 ? +v : null; };
  X.money = function (n) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  // 2027-01-02 → 02/01/2027, the same in Thai and English so it can't be misread
  // a moment in Bangkok time, e.g. 05/01/2027 14:05
  X.when = function (iso) {
    var d = new Date(iso), f = function (o) { return new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: 'Asia/Bangkok' }, o)).format(d); };
    return f({ day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + f({ hour: '2-digit', minute: '2-digit', hour12: false });
  };
  X.day = function (ymd) { var p = String(ymd || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  X.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  X.uuid = function () {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    var b = root.crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return Array.prototype.map.call(b, function (x, i) { return (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + ('0' + x.toString(16)).slice(-2); }).join('');
  };
  root.ETAX = X;
  if (typeof module !== 'undefined') module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
