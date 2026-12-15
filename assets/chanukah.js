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
    if (!left) return;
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
        (st !== 'off' && rep(k, n).chesed ? '<text class="hrt" x="' + x + '" y="84">❤</text>' : '') +
        '<rect class="hit" x="' + (x - 19) + '" y="8" width="38" height="124"/></g>';
    }
    return '<svg class="menorah' + (mini ? ' mini' : '') + '" viewBox="0 0 360 244" role="img" aria-label="חנוכיה של ' + esc(k.name) + '">' + g + '</svg>';
  }

  function showDash(data) {
    D = data;
    if (D.drawAt) drawAt = new Date(D.drawAt).getTime();
    var first = $('dash').hidden;
    $('auth').hidden = true; $('dash').hidden = false;
    night = Math.max(1, D.openNights || 1); // ברירת מחדל: הלילה האחרון שנפתח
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
      .then(function (r) {
        D = r.data;
        // שינויים שנעשו בזמן שהשמירה רצה — לא לדרוס אותם בתשובה הישנה
        Object.keys(dirty).forEach(function (key) {
          var e = dirty[key], k = D.kids.filter(function (x) { return x.id === e.kidId; })[0];
          if (!k) return;
          k.reports = k.reports || {};
          k.reports[e.night] = { candle: e.candle, tzedaka: e.tzedaka, pesukim: e.pesukim, chesed: e.chesed, with: e.with };
        });
        render();
        $('save-st').textContent = Object.keys(dirty).length ? 'שומר…' : '✓ נשמר • ' + D.total + ' כרטיסים למשפחה';
      })
      .catch(function (er) { toast(er.message, true); $('save-st').textContent = ''; return api('hMe').then(function (r) { D = r.data; render(); }); })
      .finally(function () { saving = false; });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || !D) return;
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


  /* ---------- חדר ההגרלה ---------- */
  var lastStats = null, drOn = false, drTk = 0, drTkTimer = null, drInfoTimer = null;
  var DR_START = new Date('2026-12-04T17:00:00+02:00').getTime();
  var SHAPES = [
    '<svg viewBox="0 0 40 52"><path d="M20 2v8" stroke="#c8922a" stroke-width="4" stroke-linecap="round"/><path d="M6 12h28l-3 22-11 16-11-16z" fill="#f6c95c" stroke="#c8922a" stroke-width="2"/><text x="20" y="31" font-size="14" text-anchor="middle" fill="#8a5a00" font-weight="900">נ</text></svg>',
    '<svg viewBox="0 0 40 40"><path d="M20 2l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill="#ffe08a"/></svg>',
    '<svg viewBox="0 0 30 70"><path d="M15 2c6 8 7 13 0 20-7-7-6-12 0-20z" fill="#ffb238"/><path d="M15 9c3 5 3 8 0 11-3-3-3-6 0-11z" fill="#fff3b0"/><rect x="8" y="24" width="14" height="44" rx="3" fill="#cfe0ff" stroke="#9db6e8"/></svg>',
    '<svg viewBox="0 0 50 40"><ellipse cx="25" cy="22" rx="23" ry="16" fill="#e9b26b"/><ellipse cx="25" cy="17" rx="19" ry="10" fill="#fff" opacity=".95"/><circle cx="25" cy="14" r="5" fill="#e0475b"/></svg>',
    '<svg viewBox="0 0 40 50"><path d="M14 4h12v6l6 6v26a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V16l6-6z" fill="#f2d48a" stroke="#c8922a" stroke-width="2"/><rect x="12" y="24" width="16" height="10" rx="2" fill="#fffaf0"/></svg>',
    '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffd978" stroke="#d9962c" stroke-width="3"/><text x="20" y="26" font-size="16" text-anchor="middle" fill="#8a5a00" font-weight="900">₪</text></svg>'
  ];
  function drSpawn(el) {
    var sz = 26 + Math.random() * 46;
    el.innerHTML = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    el.style.width = sz + 'px';
    el.style.left = (Math.random() * 96) + '%';
    el.style.setProperty('--op', (.35 + Math.random() * .45).toFixed(2));
    el.style.setProperty('--rot', ((Math.random() * 120 - 60) | 0) + 'deg');
    el.style.animationDuration = (11 + Math.random() * 12).toFixed(1) + 's';
  }
  function drFloat() {
    var box = $('dr-float'); if (box.childNodes.length) return;
    for (var i = 0; i < 18; i++) {
      var el = document.createElement('span'); drSpawn(el);
      el.style.animationDelay = (-Math.random() * 20).toFixed(1) + 's';
      el.addEventListener('animationiteration', function () { drSpawn(this); });  // מתחלף בכל סיבוב
      box.appendChild(el);
    }
  }
  function drSlides() {
    var f = function (n) { return Number(n || 0).toLocaleString('he-IL'); }, st = lastStats || {}, out = [];
    if (st.total) out.push('<div class="k1">🎟 עד עכשיו נצברו</div><div class="k2">' + f(st.total) + '</div><div class="k3">כרטיסי הגרלה</div>');
    if (D && D.total) out.push('<div class="k1">🕎 למשפחה שלכם</div><div class="k2">' + f(D.total) + '</div><div class="k3">כרטיסים בהגרלה • בהצלחה!</div>');
    if (st.kids) out.push('<div class="k1">👧👦 משתתפים</div><div class="k2">' + f(st.kids) + '</div><div class="k3">ילדים מדליקים אור בעפולה</div>');
    if (st.total) out.push('<div class="k1">מכל סוג</div><div class="row"><div><b>' + f(st.candle) + '</b><small>🕯️ הדלקה</small></div><div><b>' + f(st.tzedaka) + '</b><small>🪙 צדקה</small></div><div><b>' + f(st.pesukim) + '</b><small>📜 פסוקים</small></div><div><b>' + f(st.bonus) + '</b><small>🎁 חסד</small></div></div>');
    out.push('<div class="k1">🏆 בין הפרסים</div><div class="row"><img src="../assets/ch-bike.jpg" alt=""><img src="../assets/ch-menorah.jpg" alt=""><img src="../assets/ch-books.jpg" alt=""></div><div class="k3">אופניים • חנוכיה יוקרתית • ספרי קודש ועוד</div>');
    out.push('<div class="k2" style="font-size:30px">"מוסיף והולך ואור"</div><div class="k3">כל נר שהודלק — עוד אור בעולם ✨</div>');
    return out;
  }
  function drTicker() {
    var sl = drSlides(), box = $('dr-ticker');
    if (box.childNodes.length !== sl.length) box.innerHTML = sl.map(function (h) { return '<div class="dr-tk">' + h + '</div>'; }).join('');
    else sl.forEach(function (h, i) { if (!box.childNodes[i].classList.contains('on')) box.childNodes[i].innerHTML = h; });
    drTk = drTk % sl.length;
    Array.prototype.forEach.call(box.childNodes, function (n, i) { n.classList.toggle('on', i === drTk); });
    drTk++;
  }
  /* ---- ההגרלה: "שידור חי" לפי השעון. כל הדפדפנים מקבלים את התוצאה פעם אחת ומריצים לפי startAt ---- */
  var DR = null, srvOff = 0, replayAt = null, drPoll = null, drRaf = 0, drLast = '', revealed = {}, reelT = 0, reelName = '';
  var DEMO = null; // { base, real, speed } — הדמיה למנהל
  function vnow() { return DEMO ? DEMO.base + (Date.now() - DEMO.real) * DEMO.speed : Date.now() + srvOff; }
  function drDec(w) { try { var b = atob(String(w).split('').reverse().join('')); return JSON.parse(decodeURIComponent(escape(b))); } catch (e) { return null; } }
  function drStartAt() { return replayAt != null ? replayAt : (DR && DR.startAt); }
  function drPlan() {
    var t = drStartAt(), hold = ((DR && DR.hold) || 10) * 1000;
    return DR.items.map(function (it) { var o = { it: it, a: t, b: t + it.sec * 1000, c: t + it.sec * 1000 + hold }; t = o.c; return o; });
  }
  function drPhase() {
    var now = vnow();
    if (!DR || !DR.started) return now < drawAt ? 'before' : 'waiting';
    var pl = drPlan(), s0 = drStartAt();
    if (!pl.length) return 'done';
    if (now < s0) return 'lead';
    if (now >= pl[pl.length - 1].c) return 'done';
    return 'live';
  }
  function drLoad(cb) {
    return api('hDraw').then(function (r) {
      var was = DR && DR.started;
      if (!DEMO) { srvOff = r.now - Date.now(); DR = r; if (r.drawAt) drawAt = new Date(r.drawAt).getTime(); }
      drBar();
      if (r.started && !was && !drOn && drPhase() !== 'done') drOpen();  // ההגרלה התחילה — פותחים לכולם
      if (cb) cb();
    }).catch(function () {});
  }
  function drSchedulePoll() {
    clearTimeout(drPoll);
    if (DEMO) return;
    var ph = DR ? drPhase() : 'before', ms;
    var autoAt = drawAt + 31000 + Math.random() * 4000;                    // התחלה אוטומטית: 30 שניות אחרי השעה
    if (ph === 'waiting') ms = DR && DR.auto ? Math.max(1500, autoAt - vnow()) + (vnow() > autoAt ? 5000 + Math.random() * 4000 : 0) : 12000 + Math.random() * 8000;
    else if (ph === 'before') ms = Math.max(DR && DR.auto && drawAt - vnow() < 60000 ? 1000 : 15000, Math.min(600000, (DR && DR.auto ? autoAt : drawAt - 5000 + Math.random() * 10000) - vnow()));
    else return;                                                         // התחילה — לא צריך עוד בקשות
    drPoll = setTimeout(function () { drLoad(drSchedulePoll); }, ms);
  }
  function drBar() {   // הפס האדום למעלה בדף
    var ph = drPhase(), lab = $('cd-bar').querySelector('.cd-label'), go = $('cd-bar').querySelector('.cd-go');
    var L = { before: ['⏳ ההגרלה בשידור חי • יום שני ד\' טבת (14.12) • ' + drHM(), 'לחדר ההגרלה ←'],
      waiting: ['🕯️ ' + drWaitMsg(), 'לחדר ההגרלה ←'],
      lead: ['🔴 ההגרלה מתחילה עכשיו בשידור חי!', 'לצפייה ←'], live: ['🔴 ההגרלה מתקיימת עכשיו בשידור חי!', 'לצפייה ←'],
      done: ['🏆 ההגרלה התקיימה — מזל טוב לזוכים!', 'רשימת הזוכים ושידור חוזר ←'] }[ph];
    if (lab.textContent !== L[0]) lab.textContent = L[0];
    if (go.textContent !== L[1]) go.textContent = L[1];
    $('cd-bar').classList.toggle('live', ph !== 'before');
  }
  function drHM() { try { return new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(drawAt)); } catch (e) { return '20:00'; } }
  function drWaitMsg() { return (DR && DR.waitMsg) || (DR && DR.auto ? 'ההגרלה מתחילה בעוד רגע!' : 'ההגרלה תתחיל בדקות הקרובות!'); }
  function f2(n) { return ('0' + n).slice(-2); }
  function drWaitView(ph) {
    var now = vnow(), left = Math.max(0, (ph === 'lead' ? drStartAt() : drawAt) - now), s = Math.ceil(left / 1000);
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    $('dr-d').textContent = d; $('dr-h').textContent = f2(h); $('dr-m').textContent = f2(m); $('dr-s').textContent = f2(sec);
    $('dr-cd').hidden = ph !== 'before';
    var wt = '📅 יום שני ד\' טבת תשפ"ז (14.12) • ' + drHM(); if (ph === 'before' && $('dr-when').textContent !== wt) $('dr-when').textContent = wt;
    $('dr-when').hidden = ph !== 'before';
    var big, lbl, frac;
    if (ph === 'waiting') { big = '✨'; lbl = DR && DR.auto ? 'בעוד רגע' : 'בדקות הקרובות'; frac = (now / 2000) % 1; }
    else if (ph === 'lead') { big = s; lbl = replayAt != null ? 'שידור חוזר בעוד' : 'מתחילים בעוד'; frac = 1 - left / ((replayAt != null ? 4 : 30) * 1000); }
    else if (d > 0) { big = d; lbl = 'עוד ' + (d === 1 ? 'יום' : 'ימים'); frac = 1 - left / Math.max(1, drawAt - DR_START); }
    else if (h > 0) { big = h; lbl = 'עוד ' + (h === 1 ? 'שעה' : 'שעות'); frac = 1 - left / 86400000; }
    else if (m > 0) { big = m; lbl = 'עוד ' + (m === 1 ? 'דקה' : 'דקות'); frac = 1 - left / 3600000; }
    else { big = sec; lbl = 'עוד שניות'; frac = 1 - left / 60000; }
    $('dr-big').textContent = big; $('dr-big-l').textContent = lbl;
    $('dr-arc').style.strokeDashoffset = (603.2 * (1 - Math.min(1, Math.max(0, frac)))).toFixed(1);
    $('droom').classList.toggle('live', ph !== 'before');
    $('dr-sub').innerHTML = ph === 'before' ? 'ממתינים להגרלה<span class="dots"><i>.</i><i>.</i><i>.</i></span> היא תתקיים כאן בשידור חי'
      : ph === 'waiting' ? '🕯️ ' + esc(drWaitMsg()) : replayAt != null ? '⏪ שידור חוזר של ההגרלה' : '🔴 ההגרלה מתחילה — בהצלחה לכולם!';
    var pl = DR && DR.items && DR.items.length ? DR.items : null;
    $('dr-plist').hidden = !pl;
    if (pl) { var html = '<h3>🏆 סדר ההגרלות</h3><ol>' + pl.map(function (it) { return '<li><b>' + it.n + '</b>' + esc(it.name) + '</li>'; }).join('') + '</ol>';
      if ($('dr-plist').innerHTML !== html) $('dr-plist').innerHTML = html; }
  }
  function drWinHtml(w, big) {
    if (!w) return '<div class="dw-none">אין זוכה</div>';
    return '<div class="dw-kid">' + esc(w.kid) + '</div><div class="dw-fam">' + (w.parent ? 'שם ההורה: ' + esc(w.parent) : '') + (w.tail ? ' • טל׳ ‎***' + esc(w.tail) : '') + '</div>' +
      (big ? '<div class="dw-t">🎟 עם ' + w.t + ' כרטיסים</div>' : '');
  }
  function drConfetti() {
    var box = $('dr-conf'), cols = ['#f2c14e', '#1b3275', '#e0475b', '#7cc4ff', '#ffd978', '#4caf7d'], h = '';
    for (var i = 0; i < 70; i++) h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + cols[i % cols.length] + ';animation-delay:' + (Math.random() * .6).toFixed(2) + 's;animation-duration:' + (2.2 + Math.random() * 1.6).toFixed(2) + 's;--dx:' + ((Math.random() * 160 - 80) | 0) + 'px"></i>';
    box.innerHTML = h; clearTimeout(drConfetti.t); drConfetti.t = setTimeout(function () { box.innerHTML = ''; }, 4200);
  }
  function drLiveView() {
    var now = vnow(), pl = drPlan(), cur = 0;
    for (var i = 0; i < pl.length; i++) if (now >= pl[i].a) cur = i;
    var P = pl[cur], spin = now < P.b, w = drDec(P.it.w), next = pl[cur + 1];
    var key = cur + (spin ? 's' : 'r') + (replayAt != null ? 'R' : '');
    var badge = replayAt != null ? '<span class="dr-badge rp">⏪ שידור חוזר</span>' : '<span class="dr-badge">🔴 שידור חי</span>';
    if (drLast !== key) {
      drLast = key;
      $('dr-stage').innerHTML = badge + '<div class="ds-n">הגרלה ' + P.it.n + ' מתוך ' + pl.length + '</div>' +
        '<div class="ds-prize">🎁 ' + esc(P.it.name) + '</div>' +
        '<div class="ds-reel' + (spin ? ' spin' : ' won') + '" id="ds-reel">' + (spin ? '<div class="ds-name" id="ds-name"></div>' : drWinHtml(w, true)) + '</div>' +
        '<div class="ds-bar"><i id="ds-bar"></i></div>' +
        (spin ? '<div class="ds-hint">' + (DR.tickets ? 'מגרילים מתוך ' + Number(DR.tickets).toLocaleString('he-IL') + ' כרטיסים…' : 'מגרילים…') + '</div>'
          : '<div class="ds-mazal">🎉 מזל טוב!</div>' + (next ? '<div class="ds-next">ההגרלה הבאה: <b>' + esc(next.it.name) + '</b></div>' : '<div class="ds-next">זו הייתה ההגרלה האחרונה ✨</div>')) +
        (replayAt != null ? '<button type="button" class="btn light ds-skip" id="ds-skip">⏭ דלג לסוף</button>' : '');
      if (!spin && !revealed[key]) { revealed[key] = 1; drConfetti(); }
      if ($('ds-skip')) $('ds-skip').onclick = function () { replayAt = null; drRender(); };
      drResList(pl, cur, spin);
    }
    var bar = $('ds-bar');
    if (bar) bar.style.width = (spin ? Math.min(100, (now - P.a) / (P.b - P.a) * 100) : Math.min(100, (now - P.b) / (P.c - P.b) * 100)).toFixed(1) + '%';
    if (spin) {
      var p = (now - P.a) / (P.b - P.a), delay = 45 + 650 * Math.pow(p, 3);
      if (Date.now() - reelT > delay) {
        reelT = Date.now();
        var pool = DR.pool && DR.pool.length ? DR.pool : ['✨'], nm;
        do { nm = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && nm === reelName);
        reelName = nm; var el = $('ds-name'); if (el) { el.textContent = nm; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      }
    }
  }
  function drResList(pl, upto, spinning) {
    var done = pl.filter(function (x, i) { return i < upto || (i === upto && !spinning); });
    $('dr-res').hidden = !done.length;
    $('dr-res').innerHTML = '<h3>🏆 הזוכים עד עכשיו</h3>' + drTable(done.map(function (x) { return x.it; }).reverse());
  }
  function drTable(items) {
    return '<ul class="dr-wl">' + items.map(function (it) { var w = drDec(it.w);
      return '<li><span class="wn">' + it.n + '</span><span class="wp">' + esc(it.name) + '</span><span class="ww">' + (w ? '<b>' + esc(w.kid) + '</b> <small>' + (w.parent ? 'שם ההורה: ' + esc(w.parent) : '') + (w.tail ? ' • ‎***' + esc(w.tail) : '') + '</small>' : '—') + '</span></li>'; }).join('') + '</ul>';
  }
  function drDoneView() {
    if (drLast === 'done') return; drLast = 'done';
    $('dr-stage').innerHTML = '<div class="ds-end">🎉 ההגרלה הסתיימה!</div><div class="ds-end2">מזל טוב לכל הזוכים • תודה לכל המשתתפים</div>' +
      '<div class="ds-btns"><button type="button" class="btn gold" id="ds-replay">▶ צפייה בשידור חוזר</button></div>';
    $('dr-res').hidden = false;
    $('dr-res').innerHTML = '<h3>🏆 רשימת הזוכים</h3>' + drTable(DR.items) + (DR.pickup ? '<p class="dr-pick">📍 ' + esc(DR.pickup) + (DR.claimBy ? '<br>⏳ ניתן לממש את הפרס עד ' + esc(DR.claimBy) : '') + '</p>' : '') + (DR.tickets ? '<p class="dr-stat">הוגרל מתוך ' + Number(DR.tickets).toLocaleString('he-IL') + ' כרטיסים של ' + Number(DR.entrants).toLocaleString('he-IL') + ' ילדים</p>' : '');
    $('ds-replay').onclick = function () { replayAt = vnow() + 4000; revealed = {}; drLast = ''; drRender(); $('droom').scrollTop = 0; };
  }
  function drRender() {
    drBar();
    if (!drOn) return;
    var ph = drPhase();
    if (ph === 'done' && replayAt != null) { replayAt = null; drLast = ''; }
    ph = drPhase();
    var stage = ph === 'live' || ph === 'done';
    $('dr-wait').hidden = stage; $('dr-stage').hidden = !stage;
    $('droom').classList.toggle('staged', stage);
    if (!stage) { if (drLast) { drLast = ''; $('dr-res').hidden = true; } drWaitView(ph); }
    else if (ph === 'live') drLiveView();
    else drDoneView();
  }
  function drLoop() { cancelAnimationFrame(drRaf); if (!drOn) return; drRender(); drRaf = requestAnimationFrame(drLoop); }
  function drOpen(push) {
    if (drOn) return; drOn = true; drLast = '';
    $('droom').hidden = false; document.body.classList.add('dr-open');
    drFloat(); drTicker(); drLoop();
    drTkTimer = setInterval(drTicker, 5000);
    drInfoTimer = setInterval(function () { api('hInfo').then(function (r) { showStats(r.stats); }).catch(function () {}); }, 60000);
    if (!DEMO && !DR) drLoad(drSchedulePoll);
    if (push !== false && !DEMO && location.hash !== '#draw') history.pushState({ dr: 1 }, '', '#draw');
  }
  function drClose(fromPop) {
    if (!drOn) return; drOn = false; cancelAnimationFrame(drRaf);
    $('droom').hidden = true; document.body.classList.remove('dr-open');
    clearInterval(drTkTimer); clearInterval(drInfoTimer);
    if (DEMO) { location.href = 'admin.html'; return; }
    if (!fromPop && location.hash === '#draw') history.back();
  }
  $('dr-x').onclick = function () { drClose(); };
  $('cd-bar').onclick = function () { drOpen(); };
  $('cd-bar').onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drOpen(); } };
  $('stats-top').onclick = function () { drOpen(); };
  window.addEventListener('popstate', function () { if (location.hash === '#draw') drOpen(false); else drClose(true); });
  setInterval(function () { if (!drOn) drBar(); }, 1000);

  /* ---- הדמיה למנהל: chanukah/#draw-demo (צריך להיות מחובר בדף הניהול) ---- */
  function drDemo() {
    var at = null; try { at = localStorage.getItem('hagrala_admin_token'); } catch (e) {}
    DEMO = { base: Date.now(), real: Date.now(), speed: 1 };
    var pub = null, pv = null, bar = $('dr-demo'); bar.hidden = false;
    bar.innerHTML = '<b>🎬 הדמיה למנהל</b> — רק אתה רואה, לא נשמר כלום<div class="dd-btns">' +
      '<button data-s="before">1. לפני 20:00</button><button data-s="waiting">2. אחרי 20:00 – ממתינים</button>' +
      '<button data-s="start">3. ▶ לחיצה על "התחלה"</button><button data-s="done">4. אחרי ההגרלה</button>' +
      '<label>מהירות <select id="dd-sp"><option value="1">רגילה</option><option value="3">×3</option><option value="8">×8</option></select></label></div>';
    function setNow(t) { DEMO.base = t; DEMO.real = Date.now(); }
    function go(s) {
      replayAt = null; drLast = ''; revealed = {}; $('dr-res').hidden = true;
      Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-s') === s); });
      if (s === 'before') { DR = pub; setNow(drawAt - (83 * 60 + 20) * 1000); }
      else if (s === 'waiting') { DR = pub; setNow(drawAt + 90 * 1000); }
      else { DR = Object.assign({}, pv); var total = drPlanLen(DR);
        if (s === 'start') { setNow(drawAt + 5 * 60000); DR.startAt = vnow() + 30000; }
        else { setNow(drawAt + 30 * 60000); DR.startAt = vnow() - total - 60000; } }
      drRender();
    }
    function drPlanLen(d) { return d.items.reduce(function (s, it) { return s + (it.sec + (d.hold || 10)) * 1000; }, 0); }
    bar.onclick = function (e) {
      var s = e.target.getAttribute && e.target.getAttribute('data-s'); if (!s) return;
      if (s === 'start') { e.target.disabled = true; api('hDrawPreview', { token: at }).then(function (r) { pv = r; go('start'); }).catch(function (er) { toast(er.message, true); }).then(function () { e.target.disabled = false; }); }
      else go(s);
    };
    $('dd-sp').onchange = function () { var n = vnow(); DEMO.speed = Number(this.value); setNow(n); };
    if (!at) { bar.innerHTML = '<b>🎬 הדמיה</b> — צריך להתחבר קודם בדף הניהול (admin.html) ואז לחזור לכאן.'; }
    drOpen(false);
    Promise.all([api('hDraw'), at ? api('hDrawPreview', { token: at }) : null]).then(function (rs) {
      pub = rs[0]; pv = rs[1]; if (pub.drawAt) drawAt = new Date(pub.drawAt).getTime();
      if (!pv) { DR = pub; return; }
      if (!pv.items.length) toast('אין עדיין פרסים ברשימה — מוסיפים בדף הניהול', true);
      go('before');
    }).catch(function (er) { toast(er.message, true); });
  }

  /* ---------- התחלה ---------- */
  tickCd(); setInterval(tickCd, 1000);
  function showStats(st) {
    if (!st || !st.total) return;
    lastStats = st;
    var f = function (n) { return Number(n).toLocaleString('he-IL'); };
    var it = function (i, t, n) { return '<div><i>' + i + '</i><b>' + f(n) + '</b><span>' + t + '</span></div>'; };
    $('stats-top').innerHTML = '<div class="ts-h">🎟 עד עכשיו נצברו <b>' + f(st.total) + '</b> כרטיסי הגרלה' + (st.kids ? ' • ' + f(st.kids) + ' ילדים משתתפים' : '') + '</div>' +
      '<div class="ts-row">' + it('🕯️', 'הדלקה', st.candle) + it('🪙', 'צדקה', st.tzedaka) + it('📜', '12 פסוקים', st.pesukim) + it('🎁', 'הדלקת חסד', st.bonus) + '</div><div class="ts-go">⏳ לחדר ההגרלה ←</div>';
    $('stats-top').hidden = false;
  }
  api('hInfo').then(function (r) { if (r.drawAt) { drawAt = new Date(r.drawAt).getTime(); tickCd(); } showStats(r.stats); })
    .catch(function (er) { if (er.message === SETUP_MSG) { $('setup-note').hidden = false; } });
  if (tok()) {
    api('hMe').then(function (r) { showDash(r.data); }).catch(function () { showAuth(); });
  }
  if (location.hash === '#draw-demo') drDemo();
  else { drLoad(drSchedulePoll); if (location.hash === '#draw') drOpen(false); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drOn && !openKid) drClose(); if (e.key === 'Escape' && openKid) { openKid = null; renderModal(); } });
  window.addEventListener('beforeunload', function (e) { if (Object.keys(dirty).length) { flush(); e.preventDefault(); } });
})();
