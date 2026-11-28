/* עזרים משותפים לדף ביצוע ההגרלה, למסך ההגרלה ולרישום המהיר (אותה כניסה כמו בממשק הניהול) */
(function () {
  'use strict';
  var CFG = window.HAGRALA_CONFIG || {};
  var KEY = 'hagrala_admin_token';

  var H = window.HG = {};
  H.$ = function (id) { return document.getElementById(id); };
  H.token = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  H.setToken = function (t) { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) {} };

  H.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  H.onLogout = function () {};

  H.api = function (action, extra) {
    var body = Object.assign({ action: action, token: H.token() }, extra || {});
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }, function () { throw new Error('בעיית תקשורת. בדקו את החיבור.'); })
      .then(function (res) {
        if (!res || res.ok === false) {
          var msg = (res && res.error) || 'שגיאה';
          if (/כניסה מחדש/.test(msg)) { H.setToken(null); H.onLogout(); }
          throw new Error(msg);
        }
        return res;
      });
  };

  /** טופס כניסה: form#login, input#pass, .login-err; onIn נקרא אחרי כניסה מוצלחת */
  H.bindLogin = function (onIn) {
    var form = H.$('login');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var err = form.querySelector('.login-err');
      var btn = form.querySelector('button');
      err.hidden = true; btn.disabled = true;
      H.api('adminLogin', { password: H.$('pass').value })
        .then(function (res) { H.setToken(res.token); H.$('pass').value = ''; form.hidden = true; onIn(); })
        .catch(function (e) { err.textContent = e.message; err.hidden = false; })
        .finally(function () { btn.disabled = false; });
    });
    H.onLogout = function () { form.hidden = false; var d = H.$('dash'); if (d) d.hidden = true; };
    if (H.token()) { form.hidden = true; onIn(); } else { form.hidden = false; }
  };

  /** קיבוץ מתנות: קודם התוכנית, אחר כך כל הגרלה נוספת לפי סדר הופעתה */
  H.groups = function (gifts) {
    var out = [], map = {};
    gifts.forEach(function (g) {
      var key = g.extra || '';
      if (!map[key]) { map[key] = { title: key, extra: !!key, items: [] }; out.push(map[key]); }
      map[key].items.push(g);
    });
    out.sort(function (a, b) { return (a.extra ? 1 : 0) - (b.extra ? 1 : 0); });
    return out;
  };

  H.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
})();
