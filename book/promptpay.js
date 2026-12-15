/* Thai PromptPay QR payload (EMVCo) with the amount filled in, for club deposits.
   id: phone number (10 digits), tax/citizen ID (13 digits) or e-wallet ID (15 digits). amount: baht. */
(function (root) {
  'use strict';
  function f(tag, value) { return tag + ('0' + value.length).slice(-2) + value; }
  function crc16(s) {
    var crc = 0xFFFF;
    for (var i = 0; i < s.length; i++) {
      crc ^= s.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return ('000' + crc.toString(16).toUpperCase()).slice(-4);
  }
  function payload(id, amount) {
    var acc = String(id || '').replace(/\D/g, ''), target;
    if (acc.length >= 15) target = f('03', acc);
    else if (acc.length >= 13) target = f('02', acc);
    else target = f('01', ('0000000000000' + acc.replace(/^0/, '66')).slice(-13));
    var hasAmount = amount != null && Number(amount) > 0;
    var p = f('00', '01') + f('01', hasAmount ? '12' : '11') + f('29', f('00', 'A000000677010111') + target) +
      f('58', 'TH') + f('53', '764') + (hasAmount ? f('54', Number(amount).toFixed(2)) : '') + '6304';
    return p + crc16(p);
  }
  root.blvdPromptPay = payload;
  if (typeof module !== 'undefined') module.exports = payload;
})(typeof window !== 'undefined' ? window : this);
