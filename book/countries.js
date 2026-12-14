/* Nationality lists for the staff page and the LINE guest form.
   Codes are ISO 3166-1 (two letters); names come from the browser, in the reader's language. */
(function () {
  'use strict';
  var CODES = ('AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ ' +
    'DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP ' +
    'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ ' +
    'OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ ' +
    'UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ');
  var cache = {};
  function names(lang) {
    try { return new Intl.DisplayNames([lang], { type: 'region' }); } catch (e) { return null; }
  }
  window.blvdCountryName = function (code, lang) {
    var dn = names(lang || 'en');
    try { return (dn && dn.of(code)) || code; } catch (e) { return code; }
  };
  // Sorted by name in that language; Thailand first.
  window.blvdCountries = function (lang) {
    lang = lang || 'en';
    if (cache[lang]) return cache[lang];
    var dn = names(lang), list = CODES.map(function (c) {
      var n = c; try { n = (dn && dn.of(c)) || c; } catch (e) {}
      return { code: c, name: n };
    });
    list.sort(function (a, b) { return a.code === 'TH' ? -1 : b.code === 'TH' ? 1 : a.name.localeCompare(b.name, lang); });
    return (cache[lang] = list);
  };
})();
