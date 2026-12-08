/* אתר הדיווח של חנוכה — בית חב"ד עפולה */
(function () {
  'use strict';
  var CFG = window.HAGRALA_CONFIG || {};
  var KEY = 'hanukkah_token';
  var SETUP_MSG = '🛠️ האתר עדיין בהקמה — ההרשמה והדיווח יעבדו בשעות הקרובות. נסו שוב מאוחר יותר!';
  var DRAW_AT_DEFAULT = '2026-12-14T20:00:00+02:00';
  var FIRST_NIGHT_DEFAULT = '2026-12-04';
  var TASKS = [
    { k: 'candle', i: '🕯️', t: 'הדלקתי' },
    { k: 'tzedaka', i: '🪙', t: 'צדקה' },
    { k: 'pesukim', i: '📜', t: '12 פסוקים' }
  ];
  var BONUS_WITH = ['שכנים', 'ניצולי שואה', 'אנשים מבוגרים', 'מאושפזים במרכז הרפואי', 'אחר'];
  var NIGHT_NAMES = ['', 'נר ראשון', 'נר שני', 'נר שלישי', 'נר רביעי', 'נר חמישי', 'נר שישי', 'נר שביעי', 'נר שמיני'];
  var PESUKIM = [
    ['תּוֹרָה צִוָּה לָנוּ מֹשֶׁה, מוֹרָשָׁה קְהִלַּת יַעֲקֹב.', 'דברים לג, ד'],
    ['שְׁמַע יִשְׂרָאֵל, ה\' אֱלֹקֵינוּ, ה\' אֶחָד.', 'דברים ו, ד'],
    ['בְּכָל דּוֹר וָדוֹר חַיָּב אָדָם לִרְאוֹת אֶת עַצְמוֹ כְּאִלּוּ הוּא יָצָא מִמִּצְרָיִם.', 'פסחים קטז, ב'],
    ['כָּל יִשְׂרָאֵל יֵשׁ לָהֶם חֵלֶק לָעוֹלָם הַבָּא, שֶׁנֶּאֱמַר: וְעַמֵּךְ כֻּלָּם צַדִּיקִים, לְעוֹלָם יִירְשׁוּ אָרֶץ, נֵצֶר מַטָּעַי מַעֲשֵׂה יָדַי לְהִתְפָּאֵר.', 'סנהדרין צ, א; ישעיה ס, כא'],
    ['כִּי קָרוֹב אֵלֶיךָ הַדָּבָר מְאֹד, בְּפִיךָ וּבִלְבָבְךָ לַעֲשׂוֹתוֹ.', 'דברים ל, יד'],
    ['וְהִנֵּה ה\' נִצָּב עָלָיו, וּמְלֹא כָל הָאָרֶץ כְּבוֹדוֹ, וּמַבִּיט עָלָיו, וּבוֹחֵן כְּלָיוֹת וָלֵב, אִם עוֹבְדוֹ כָּרָאוּי.', 'תניא פרק מא'],
    ['בְּרֵאשִׁית בָּרָא אֱלֹקִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ.', 'בראשית א, א'],
    ['וְשִׁנַּנְתָּם לְבָנֶיךָ וְדִבַּרְתָּ בָּם, בְּשִׁבְתְּךָ בְּבֵיתֶךָ וּבְלֶכְתְּךָ בַדֶּרֶךְ, וּבְשָׁכְבְּךָ וּבְקוּמֶךָ.', 'דברים ו, ז'],
    ['יָגַעְתִּי וְלֹא מָצָאתִי — אַל תַּאֲמִין; לֹא יָגַעְתִּי וּמָצָאתִי — אַל תַּאֲמִין; יָגַעְתִּי וּמָצָאתִי — תַּאֲמִין.', 'מגילה ו, ב'],
    ['וְאָהַבְתָּ לְרֵעֲךָ כָּמוֹךָ. רַבִּי עֲקִיבָא אוֹמֵר: זֶה כְּלָל גָּדוֹל בַּתּוֹרָה.', 'ויקרא יט, יח; ירושלמי נדרים ט, ד'],
    ['וְזֶה כָּל הָאָדָם וְתַכְלִית בְּרִיאָתוֹ, וּבְרִיאַת כָּל הָעוֹלָמוֹת עֶלְיוֹנִים וְתַחְתּוֹנִים — לִהְיוֹת לוֹ דִּירָה זוֹ בַּתַּחְתּוֹנִים.', 'תניא פרק לג'],
    ['יִשְׂמַח יִשְׂרָאֵל בְּעוֹשָׂיו — פֵּירוּשׁ, שֶׁכָּל מִי שֶׁהוּא מִזֶּרַע יִשְׂרָאֵל יֵשׁ לוֹ לִשְׂמוֹחַ בְּשִׂמְחַת ה\', אֲשֶׁר שָׂשׂ וְשָׂמֵחַ בְּדִירָתוֹ בַּתַּחְתּוֹנִים.', 'תניא פרק לג']
  ];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tok() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setTok(t) { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) {} }
  function toast(msg, err) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
    clearTimeout(toast.tm); toast.tm = setTimeout(function () { t.hidden = true; }, err ? 5000 : 2500);
  }
  function api(action, extra) {
    var body = Object.assign({ action: action, htoken: tok() }, extra || {});
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }, function () { throw new Error('בעיית תקשורת. בדקו את החיבור לאינטרנט.'); })
      .then(function (res) {
        if (!res || res.ok === false) {
          var msg = (res && res.error) || 'שגיאה';
          if (/פעולה לא מוכרת/.test(msg)) msg = SETUP_MSG;
          if (/להתחבר מחדש/.test(msg)) { setTok(null); showAuth(); }
          throw new Error(msg);
        }
        return res;
      });
  }

  /* ---------- שעון עצר ---------- */
  var drawAt = new Date(DRAW_AT_DEFAULT).getTime();
  function tickCd() {
    var left = Math.max(0, drawAt - Date.now());
    if (!left) { $('cd-bar').classList.add('live'); $('cd-bar').querySelector('.cd-label').textContent = '🔴 ההגרלה מתקיימת עכשיו בשידור חי!'; return; }
    var s = Math.floor(left / 1000);
    $('cd-d').textContent = Math.floor(s / 86400);
    $('cd-h').textContent = ('0' + Math.floor(s % 86400 / 3600)).slice(-2);
    $('cd-m').textContent = ('0' + Math.floor(s % 3600 / 60)).slice(-2);
    $('cd-s').textContent = ('0' + s % 60).slice(-2);
  }

  /* ---------- 12 הפסוקים ---------- */
  $('psk').innerHTML = PESUKIM.map(function (p) { return '<li>' + esc(p[0]) + '<small>' + esc(p[1]) + '</small></li>'; }).join('');

  /* ---------- כניסה / הרשמה ---------- */
  var curPhone = '';
  function step(id) {
    ['step-phone', 'step-code', 'step-reg'].forEach(function (s) { $(s).hidden = s !== id; });
    $('auth-err').hidden = true;
  }
  function authErr(m) { $('auth-err').textContent = m; $('auth-err').hidden = false; }
  function showAuth() { $('auth').hidden = false; $('dash').hidden = true; step('step-phone'); }

  $('f-phone').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = this.querySelector('button'); b.disabled = true;
    curPhone = $('phone').value.trim();
    api('hOtpSend', { phone: curPhone }).then(function (r) {
      if (r.exists) { $('code-phone').textContent = curPhone; step('step-code'); $('code').value = ''; $('code').focus(); }
      else { $('reg-phone').textContent = curPhone; step('step-reg'); if (!$('reg-kids').children.length) { addRegKid(); addRegKid(); } $('reg-parent').focus(); }
    }).catch(function (er) { authErr(er.message); }).finally(function () { b.disabled = false; });
  });
  $('f-code').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = this.querySelector('button'); b.disabled = true;
    api('hOtpVerify', { phone: curPhone, code: $('code').value }).then(function (r) { setTok(r.htoken); showDash(r.data); })
      .catch(function (er) { authErr(er.message); }).finally(function () { b.disabled = false; });
  });
  $('code-resend').onclick = function (e) {
    e.preventDefault();
    api('hOtpSend', { phone: curPhone }).then(function () { toast('נשלח קוד חדש'); }).catch(function (er) { authErr(er.message); });
  };
  $('code-back').onclick = $('reg-back').onclick = function (e) { e.preventDefault(); step('step-phone'); };

  function addRegKid() {
    var box = $('reg-kids');
    var inp = document.createElement('input');
    inp.maxLength = 40; inp.placeholder = 'שם ילד/ה ' + (box.children.length + 1);
    box.appendChild(inp);
    $('reg-over').hidden = box.children.length <= 8;
    return inp;
  }
  $('reg-add').onclick = function () { addRegKid().focus(); };
  $('step-reg').addEventListener('submit', function (e) {
    e.preventDefault();
    var kids = [].map.call($('reg-kids').querySelectorAll('input'), function (i) { return i.value.trim(); }).filter(Boolean);
    if (!kids.length) return authErr('נא להזין לפחות שם של ילד/ה אחד/ת.');
    var b = this.querySelector('button[type=submit]'); b.disabled = true;
    api('hRegister', { phone: curPhone, parentName: $('reg-parent').value, kids: kids, consent: $('reg-consent').checked, resident: $('reg-resident').checked,
      updatesOk: $('reg-updates').checked, photoOk: $('reg-photo').checked })
      .then(function (r) { setTok(r.htoken); showDash(r.data); toast('נרשמתם בהצלחה! עכשיו מדווחים 🕯️'); })
      .catch(function (er) { authErr(er.message); }).finally(function () { b.disabled = false; });
  });

  /* ---------- אזור אישי ---------- */
  var D = null, night = 1, dirty = {}, saveTimer = null, saving = false;

  function nightDate(n) {
    var d = new Date((D && D.firstNight || FIRST_NIGHT_DEFAULT) + 'T12:00:00');
    d.setDate(d.getDate() + n - 1);
    return d.getDate() + '.' + (d.getMonth() + 1);
  }
  function rep(kid, n) { return (kid.reports && kid.reports[n]) || {}; }
  function nightEntry(k, n) {
    var r = Object.assign({ candle: false, tzedaka: false, pesukim: false, chesed: false, with: '' }, rep(k, n));
    k.reports = k.reports || {}; k.reports[n] = r;
    return r;
  }
  function queueNight(k, n) {
    var r = nightEntry(k, n);
    queue({ kidId: k.id, night: n, candle: r.candle, tzedaka: r.tzedaka, pesukim: r.pesukim, chesed: r.chesed, with: r.with });
  }

  /* ---------- חנוכיה לכל ילד: נר לכל ערב — דולק אם דווח, חלש אם לא ---------- */
  var CANDLE_X = [0, 332, 292, 252, 212, 148, 108, 68, 28]; // נר ראשון מימין
  var selNight = {}; // הערב שנבחר לכל ילד
  function nightState(k, n) {
    if (n > D.openNights) return 'off';
    var r = rep(k, n), c = (r.candle ? 1 : 0) + (r.tzedaka ? 1 : 0) + (r.pesukim ? 1 : 0);
    return c === 3 ? 'full' : (c || r.chesed) ? 'lit' : 'dim';
  }
  function flame(x, y, cls) {
    return '<g class="fl ' + cls + '" transform="translate(' + x + ' ' + y + ')"><circle class="glow" r="17" cy="-12"/>' +
      '<path class="f1" d="M0 -30 C 7 -20 9 -12 6 -5 C 4 0 -4 0 -6 -5 C -9 -12 -7 -20 0 -30Z"/><path class="f2" d="M0 -19 C 3 -14 4 -9 2.5 -5 C 1 -2 -1 -2 -2.5 -5 C -4 -9 -3 -14 0 -19Z"/></g>';
  }
  function menorahSvg(k, mini) {
    var sel = mini ? 0 : selNight[k.id], g = '';
    // זרועות אלכסוניות (כמו בחנוכיה של הרבי) אל הגבעול
    for (var n = 1; n <= 8; n++) {
      var x = CANDLE_X[n], dx = Math.abs(x - 180);
      g += '<path class="arm" d="M' + x + ' 104 L180 ' + (104 + dx * 0.62) + '"/>';
    }
    g += '<rect class="stem" x="173" y="72" width="14" height="150" rx="4"/><rect class="stem" x="164" y="96" width="32" height="8" rx="3"/>' +
      '<rect class="stem" x="166" y="140" width="28" height="7" rx="3"/><rect class="stem" x="166" y="180" width="28" height="7" rx="3"/>' +
      '<path class="base" d="M132 238 L228 238 L212 218 L148 218Z"/>';
    // שמש
    g += '<rect class="cup" x="166" y="62" width="28" height="12" rx="4"/><rect class="cnd" x="174" y="34" width="12" height="28" rx="2"/>' + flame(180, 34, 'shamash');
    for (n = 1; n <= 8; n++) {
      x = CANDLE_X[n];
      var st = nightState(k, n);
      g += '<g class="cand ' + st + (n === sel ? ' sel' : '') + '" data-mk="' + esc(k.id) + '" data-mn="' + n + '">' +
        (n === sel ? '<ellipse class="ring" cx="' + x + '" cy="104" rx="20" ry="7"/>' : '') +
        '<rect class="cup" x="' + (x - 13) + '" y="92" width="26" height="12" rx="4"/>' +
        '<rect class="cnd" x="' + (x - 5) + '" y="64" width="10" height="28" rx="2"/>' +
        (st === 'off' ? '' : flame(x, 64, st)) +
        '<text class="num" x="' + x + '" y="26">' + n + '</text>' +
        (st !== 'off' && rep(k, n).chesed ? '<text class="hrt" x="' + x + '" y="122">❤</text>' : '') +
        '<rect class="hit" x="' + (x - 19) + '" y="8" width="38" height="124"/></g>';
    }
    return '<svg class="menorah' + (mini ? ' mini' : '') + '" viewBox="0 0 360 244" role="img" aria-label="חנוכיה של ' + esc(k.name) + '">' + g + '</svg>';
  }

  function showDash(data) {
    D = data;
    if (D.drawAt) drawAt = new Date(D.drawAt).getTime();
    var first = $('dash').hidden;
    $('auth').hidden = true; $('dash').hidden = false;
    night = Math.max(1, Math.min(D.openNights || 1, night === 1 ? (D.openNights || 1) : night));
    render();
    if (first) setTimeout(function () {
      var y = $('dash').getBoundingClientRect().top + window.scrollY - $('cd-bar').offsetHeight - 8;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }, 60);
  }

  function render() {
    $('d-parent').textContent = D.parentName;
    $('d-phone').textContent = D.phone;
    $('d-total').textContent = D.total;
    $('d-closed').hidden = !D.closed;
    $('m-photo').checked = !!D.photoOk;
    var active = D.kids.filter(function (k) { return k.status === 'פעיל'; });

    $('nights').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) {
      var done = active.length && active.some(function (k) { var r = rep(k, n); return r.candle || r.tzedaka || r.pesukim; });
      return '<button type="button" data-n="' + n + '" class="' + (n === night ? 'on ' : '') + (done ? 'done' : '') + '"' + (n > D.openNights ? ' disabled' : '') + '><b>' + n + '</b><span>' + nightDate(n) + '</span></button>';
    }).join('');
    $('nh-title').textContent = NIGHT_NAMES[night] + ' • ' + nightDate(night);

    // רשת חנוכיות — חנוכיה לכל ילד (עד 3 בשורה); לחיצה פותחת את הדיווח של אותו ילד
    $('kids').innerHTML = D.kids.map(function (k) {
      var pend = k.status !== 'פעיל';
      var litN = 0; for (var n = 1; n <= 8; n++) if (/lit|full/.test(nightState(k, n))) litN++;
      return '<button type="button" class="ktile' + (pend ? ' pending' : '') + '"' + (pend ? ' disabled' : ' data-open="' + esc(k.id) + '"') + '>' +
        '<b class="kt-name">' + esc(k.name) + '</b>' + (pend ? '<span class="kt-pend">ממתין לאישור מנהל</span>' : menorahSvg(k, true)) +
        '<span class="kt-sum">' + (pend ? '' : '🎟 ' + k.tickets + ' • 🕯️ ' + litN + '/8') + '</span></button>';
    }).join('');
    renderModal();

    $('m-kids').innerHTML = D.kids.map(function (k) {
      return '<div class="mk"><input data-mid="' + esc(k.id) + '" value="' + esc(k.name) + '" maxlength="40">' + (k.status !== 'פעיל' ? '<em>ממתין לאישור</em>' : '') +
        '<button type="button" class="btn light small" data-mdel="' + esc(k.id) + '" title="הסרה">🗑</button></div>';
    }).join('');
    var pendN = D.kids.filter(function (k) { return k.status !== 'פעיל'; }).length;
    $('m-limit').textContent = pendN ? pendN + ' ילדים ממתינים לאישור מנהל.' : '';
  }

  /* ---------- תמונה: משויכת לילד אחד או כמה ילדים שבתמונה ---------- */
  var phOpen = false, phKind = 'night';
  function photoPanel(k, sn) {
    var mine = (D.photos || []).filter(function (p) { return (p.kids || []).indexOf(k.id) >= 0 && (p.kind === 'night' + sn || p.kind === 'chesed' + sn); }).length;
    var active = D.kids.filter(function (x) { return x.status === 'פעיל'; });
    if (!phOpen) return '<div class="km-photo"><button type="button" class="km-phbtn" data-phopen="1">📷 הוספת תמונה מ' + NIGHT_NAMES[sn] + ' (רשות)</button>' +
      (mine ? '<span class="km-phst">✓ ' + mine + ' תמונות של ' + esc(k.name) + ' בלילה הזה</span>' : '') + '</div>';
    return '<div class="km-photo open"><b>📷 תמונה מ' + NIGHT_NAMES[sn] + '</b>' +
      '<div class="ph-kind"><button type="button" data-phk="night" class="' + (phKind === 'night' ? 'on' : '') + '">🕯️ הדלקה</button><button type="button" data-phk="chesed" class="' + (phKind === 'chesed' ? 'on' : '') + '">🎁 הדלקת חסד</button></div>' +
      '<div class="ph-who"><span>מי בתמונה?</span>' + active.map(function (x) {
        return '<label><input type="checkbox" class="ph-kid" value="' + esc(x.id) + '"' + (x.id === k.id ? ' checked' : '') + '> ' + esc(x.name) + '</label>';
      }).join('') + '</div>' +
      '<label class="btn gold small file">בחירת תמונה והעלאה<input type="file" accept="image/*" id="ph-file" data-sn="' + sn + '" hidden></label> <button type="button" class="km-phcancel" data-phopen="0">ביטול</button>' +
      '<div class="km-phst" id="ph-st"></div></div>';
  }

  /* ---------- חלון הדיווח של ילד ---------- */
  var openKid = null;
  function renderModal() {
    var m = $('kid-modal');
    var k = openKid && D && D.kids.filter(function (x) { return x.id === openKid && x.status === 'פעיל'; })[0];
    if (!k) { m.hidden = true; document.body.classList.remove('modal-open'); return; }
    if (!selNight[k.id] || selNight[k.id] > D.openNights) selNight[k.id] = night;
    var sn = selNight[k.id], r = rep(k, sn);
    var litN = 0; for (var n = 1; n <= 8; n++) if (/lit|full/.test(nightState(k, n))) litN++;
    $('km-body').innerHTML =
      '<div class="kid-h"><b>' + esc(k.name) + '</b><span>🎟 ' + k.tickets + ' כרטיסים • 🕯️ ' + litN + ' נרות דולקים</span></div>' +
      '<p class="km-hint">👆 לוחצים על נר כדי לבחור לילה</p>' + menorahSvg(k) +
      '<div class="mk-night">' + NIGHT_NAMES[sn] + ' • ' + nightDate(sn) + '</div>' +
      '<div class="tg">' + TASKS.map(function (t) {
        return '<button type="button" data-kid="' + esc(k.id) + '" data-sn="' + sn + '" data-t="' + t.k + '" class="' + (r[t.k] ? 'on' : '') + '"' + (D.closed ? ' disabled' : '') + '><i>' + t.i + '</i>' + t.t + '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="km-all" data-allk="' + esc(k.id) + '" data-sn="' + sn + '"' + (D.closed ? ' disabled' : '') + '>✔ סמן את שלוש המשימות ל' + NIGHT_NAMES[sn] + '</button>' +
      '<div class="km-bonus' + (r.chesed ? ' on' : '') + '"><div><b>🎁 הדלקת חסד ב' + NIGHT_NAMES[sn] + '</b><span>+5 כרטיסים • הדלקה עם שכנים, ניצולי שואה, מבוגרים או מאושפזים</span></div>' +
        '<button type="button" class="tgb' + (r.chesed ? ' on' : '') + '" data-ckid="' + esc(k.id) + '" data-sn="' + sn + '"' + (D.closed ? ' disabled' : '') + '>' + (r.chesed ? '✓ הדלקנו' : 'הדלקנו הלילה') + '</button>' +
        (r.chesed ? '<select data-wkid="' + esc(k.id) + '" data-sn="' + sn + '"' + (D.closed ? ' disabled' : '') + '><option value="">עם מי הדלקנו?</option>' + BONUS_WITH.map(function (w) { return '<option' + (r.with === w ? ' selected' : '') + '>' + w + '</option>'; }).join('') + '</select>' : '') + '</div>' +
      photoPanel(k, sn) +
      '<button type="button" class="btn gold big km-done" data-close="1">סיום ✓</button>';
    if (m.hidden) { m.hidden = false; document.body.classList.add('modal-open'); }
  }

  function queue(entry) {
    dirty[entry.kidId + ':' + entry.night] = entry;
    clearTimeout(saveTimer);
    $('save-st').textContent = '…';
    saveTimer = setTimeout(flush, 700);
  }
  function flush(extra) {
    if (saving) { saveTimer = setTimeout(function () { flush(extra); }, 500); return Promise.resolve(); }
    var reports = Object.keys(dirty).map(function (k) { return dirty[k]; });
    if (!reports.length && !extra) return Promise.resolve();
    dirty = {}; saving = true;
    $('save-st').textContent = 'שומר…';
    return api('hSave', Object.assign({ reports: reports }, extra || {}))
      .then(function (r) { D = r.data; render(); $('save-st').textContent = '✓ נשמר • ' + D.total + ' כרטיסים למשפחה'; })
      .catch(function (er) { toast(er.message, true); $('save-st').textContent = ''; return api('hMe').then(function (r) { D = r.data; render(); }); })
      .finally(function () { saving = false; });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || !D) return;
    if (b.dataset.n) { night = Number(b.dataset.n); selNight = {}; render(); return; }
    if (b.dataset.open) { openKid = b.dataset.open; selNight[openKid] = night; phOpen = false; renderModal(); return; }
    if (b.dataset.close) { openKid = null; renderModal(); return; }
    if (b.dataset.allk) {
      var ka = D.kids.filter(function (k) { return k.id === b.dataset.allk; })[0], sna = Number(b.dataset.sn);
      var ra = nightEntry(ka, sna); ra.candle = ra.tzedaka = ra.pesukim = true;
      queueNight(ka, sna);
      render(); return;
    }
    if (b.dataset.t) {
      var kid = D.kids.filter(function (k) { return k.id === b.dataset.kid; })[0];
      var sn = Number(b.dataset.sn) || night;
      var r = nightEntry(kid, sn);
      r[b.dataset.t] = !r[b.dataset.t];
      queueNight(kid, sn);
      render();
      return;
    }
    if (b.dataset.ckid) {
      var k2 = D.kids.filter(function (k) { return k.id === b.dataset.ckid; })[0], snc = Number(b.dataset.sn);
      var rc = nightEntry(k2, snc); rc.chesed = !rc.chesed; if (!rc.chesed) rc.with = '';
      queueNight(k2, snc);
      render();
      return;
    }
    if (b.dataset.phopen) { phOpen = b.dataset.phopen === '1'; renderModal(); return; }
    if (b.dataset.phk) { phKind = b.dataset.phk; renderModal(); return; }
    if (b.dataset.mdel) {
      var k3 = D.kids.filter(function (k) { return k.id === b.dataset.mdel; })[0];
      if (!window.confirm('להסיר את ' + k3.name + '? הדיווחים שלו/ה לא ייספרו.')) return;
      flush({ kids: [{ id: k3.id, remove: true }] }).then(function () { toast('הוסר'); });
    }
  });
  $('kid-modal').addEventListener('click', function (e) {
    if (e.target === $('kid-modal')) { openKid = null; renderModal(); return; }
    var c = e.target.closest && e.target.closest('.cand');
    if (!c || !D) return;
    var n = Number(c.getAttribute('data-mn'));
    if (n > D.openNights) return toast('נר ' + n + ' עוד לא הגיע — אפשר לדווח עליו ביום ' + nightDate(n));
    selNight[c.getAttribute('data-mk')] = n;
    render();
  });
  $('all-on').onclick = function () {
    if (!D || D.closed) return;
    D.kids.forEach(function (k) {
      if (k.status !== 'פעיל') return;
      var r = nightEntry(k, night); r.candle = r.tzedaka = r.pesukim = true;
      queueNight(k, night);
    });
    selNight = {};
    render();
  };
  document.addEventListener('change', function (e) {
    var s = e.target;
    if (s.dataset && s.dataset.wkid) {
      var k = D.kids.filter(function (x) { return x.id === s.dataset.wkid; })[0], snw = Number(s.dataset.sn);
      var rw = nightEntry(k, snw); rw.with = s.value; rw.chesed = true;
      queueNight(k, snw);
      render();
    } else if (s.dataset && s.dataset.mid) {
      var v = s.value.trim();
      if (v) flush({ kids: [{ id: s.dataset.mid, name: v }] });
    } else if (s.id === 'm-photo') {
      flush({ photoOk: s.checked }).then(function () { toast(s.checked ? 'תודה! אישרתם הצגת תמונה אם תזכו' : 'עודכן'); });
    } else if (s.id === 'ph-file') {
      var kids = [].map.call(document.querySelectorAll('.ph-kid:checked'), function (c) { return c.value; });
      if (!kids.length) { s.value = ''; return toast('סמנו מי בתמונה', true); }
      upload(s, phKind + s.dataset.sn, kids);
    }
  });
  $('m-add').onclick = function () {
    var v = $('m-new').value.trim();
    if (!v) return;
    flush({ kids: [{ name: v }] }).then(function () { $('m-new').value = ''; toast('נוסף'); });
  };
  $('d-logout').onclick = function (e) { e.preventDefault(); setTok(null); D = null; showAuth(); $('phone').value = ''; };

  /* ---------- העלאת תמונה (מוקטנת בדפדפן) ---------- */
  function upload(input, kind, kids) {
    var f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    var st = $('ph-st');
    st.textContent = 'מעלה…';
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var w = img.naturalWidth, h = img.naturalHeight, sc = Math.min(1, 1000 / Math.max(w, h), Math.sqrt(900000 / (w * h)));
      var c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      var tc = document.createElement('canvas'), ts = Math.min(1, 320 / Math.max(c.width, c.height));
      tc.width = Math.round(c.width * ts); tc.height = Math.round(c.height * ts);
      tc.getContext('2d').drawImage(c, 0, 0, tc.width, tc.height);
      api('hPhoto', { kind: kind, kids: kids, data: c.toDataURL('image/jpeg', 0.82), thumb: tc.toDataURL('image/jpeg', 0.7) })
        .then(function (r) { D = r.data; phOpen = false; render(); toast('📷 התמונה הועלתה, תודה!'); })
        .catch(function (er) { st.textContent = ''; toast(er.message, true); });
    };
    img.onerror = function () { st.textContent = ''; toast('לא הצלחנו לקרוא את התמונה.', true); };
    img.src = url;
  }

  /* ---------- התחלה ---------- */
  tickCd(); setInterval(tickCd, 1000);
  function showStats(st) {
    if (!st || !st.total) return;
    var f = function (n) { return Number(n).toLocaleString('he-IL'); };
    var it = function (i, t, n) { return '<span class="si">' + i + ' ' + t + ': <b>' + f(n) + '</b></span>'; };
    $('stats-foot').innerHTML = '<div>🎟 עד עכשיו נצברו <b>' + f(st.total) + '</b> כרטיסי הגרלה</div>' +
      it('🕯️', 'הדלקה', st.candle) + it('🪙', 'צדקה', st.tzedaka) + it('📜', '12 פסוקים', st.pesukim) + it('🎁', 'הדלקת חסד', st.bonus);
    $('stats-foot').hidden = false;
  }
  api('hInfo').then(function (r) { if (r.drawAt) { drawAt = new Date(r.drawAt).getTime(); tickCd(); } showStats(r.stats); })
    .catch(function (er) { if (er.message === SETUP_MSG) { $('setup-note').hidden = false; } });
  if (tok()) {
    api('hMe').then(function (r) { showDash(r.data); }).catch(function () { showAuth(); });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openKid) { openKid = null; renderModal(); } });
  window.addEventListener('beforeunload', function (e) { if (Object.keys(dirty).length) { flush(); e.preventDefault(); } });
})();
