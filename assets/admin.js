(function () {
  'use strict';
  var CFG = window.HAGRALA_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var data = null;
  var KEY = 'hagrala_admin_token';

  function getToken() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setToken(t) { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) {} }

  function api(action, extra) {
    var body = Object.assign({ action: action, token: getToken() }, extra || {});
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || res.ok === false) {
          var msg = (res && res.error) || 'שגיאה';
          if (/כניסה מחדש/.test(msg)) logout();
          throw new Error(msg);
        }
        return res;
      });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function login(ev) {
    ev.preventDefault();
    $('login-err').hidden = true;
    $('login-btn').disabled = true;
    api('adminLogin', { password: $('pass').value })
      .then(function (res) { setToken(res.token); showDash(); })
      .catch(function (e) { $('login-err').textContent = e.message; $('login-err').hidden = false; })
      .finally(function () { $('login-btn').disabled = false; });
  }

  function logout() {
    setToken(null);
    $('dash').hidden = true;
    $('login').hidden = false;
    $('logout').hidden = true;
  }

  function showDash() {
    $('login').hidden = true;
    $('dash').hidden = false;
    $('logout').hidden = false;
    load();
  }

  function load() {
    $('refresh').disabled = true;
    return api('adminData').then(function (res) { data = res; render(); })
      .catch(function (e) { alertBox(e.message); })
      .finally(function () { $('refresh').disabled = false; });
  }

  function alertBox(msg) { console.warn(msg); window.setTimeout(function () { window.alert(msg); }, 0); }

  function render() {
    var t = data.tickets;
    $('st-tickets').textContent = t.length;
    $('st-revenue').textContent = t.reduce(function (s, x) { return s + (x.amount || 0); }, 0).toLocaleString('he-IL') + ' ₪';
    $('st-coupon').textContent = t.filter(function (x) { return x.method === 'קוד קופון'; }).length;
    $('st-pending').textContent = data.pending.length;
    $('sheet-link').href = data.sheetUrl;
    renderOpen(data.open !== false);
    if (document.activeElement !== $('closed-msg-input')) $('closed-msg-input').value = data.closedMessage || '';

    // pending
    $('pending-card').hidden = !data.pending.length;
    $('pending-body').innerHTML = data.pending.map(function (p) {
      return '<tr><td>' + esc(p.created) + '</td><td>' + esc(p.name) + '</td><td class="ltr">' + esc(p.phone) + '</td><td>' + esc(p.qty) +
        '</td><td>' + esc(p.amount) + ' ₪</td><td class="ltr">' + esc(p.txId) + '</td><td style="font-size:12px;color:#7a6656;max-width:260px">' + esc(p.note) +
        '</td><td><button class="btn light" data-approve="' + esc(p.orderId) + '">אשר ידנית</button></td></tr>';
    }).join('');

    // coupons
    $('coupons-body').innerHTML = data.coupons.map(function (c) {
      return '<tr><td><b>' + esc(c.owner) + '</b></td><td><span class="pill cp ltr">' + esc(c.code) + '</span></td><td><b>' + c.used + '</b></td><td>' +
        (c.limit ? esc(c.limit) : 'ללא הגבלה') + '</td><td><span class="pill ' + (c.active ? 'on">פעיל' : 'off">מושהה') + '</span></td>' +
        '<td><button class="btn light" data-toggle="' + esc(c.code) + '">' + (c.active ? 'השהה' : 'הפעל') + '</button></td></tr>';
    }).join('') || '<tr><td colspan="6">אין עדיין קודים.</td></tr>';

    renderSummary();
    renderLinks();
    renderTickets();
  }

  function renderSummary() {
    var by = {}, cc = { tickets: 0, orders: {}, amount: 0 };
    data.tickets.forEach(function (x) {
      if (x.method === 'קוד קופון') {
        var k = String(x.ref).toUpperCase();
        by[k] = by[k] || { tickets: 0, orders: {} };
        by[k].tickets++; by[k].orders[x.order] = 1;
      } else { cc.tickets++; cc.orders[x.order] = 1; cc.amount += x.amount || 0; }
    });
    var max = Math.max(1, cc.tickets);
    data.coupons.forEach(function (c) { max = Math.max(max, (by[c.code] || {}).tickets || 0); });
    function bar(n) { return '<div class="sum-bar"><i style="width:' + Math.round(n / max * 100) + '%"></i></div>'; }
    var rows = data.coupons.slice().sort(function (a, b) { return ((by[b.code] || {}).tickets || 0) - ((by[a.code] || {}).tickets || 0); }).map(function (c) {
      var s = by[c.code] || { tickets: 0, orders: {} };
      return '<tr><td><b>' + esc(c.owner) + '</b>' + (c.active ? '' : ' <span class="pill off">מושהה</span>') + '</td><td><b class="big-n">' + s.tickets + '</b></td><td>' + Object.keys(s.orders).length +
        '</td><td>' + (c.limit ? s.tickets + ' / ' + esc(c.limit) : '—') + '</td><td>' + bar(s.tickets) + '</td>' +
        '<td><a class="btn maroon quick-link" href="quick.html?c=' + encodeURIComponent(c.code) + '">⚡ רישום מהיר</a></td></tr>';
    });
    rows.push('<tr class="cc-row"><td><b>💳 אשראי</b> <span style="color:var(--muted);font-size:13px">' + cc.amount.toLocaleString('he-IL') + ' ₪</span></td><td><b class="big-n">' + cc.tickets +
      '</b></td><td>' + Object.keys(cc.orders).length + '</td><td>—</td><td>' + bar(cc.tickets) + '</td><td></td></tr>');
    rows.push('<tr class="tot-row"><td>סה"כ</td><td><b class="big-n">' + data.tickets.length + '</b></td><td colspan="4"></td></tr>');
    $('summary-body').innerHTML = rows.join('');
  }

  /* ---------------- דפים פנימיים: מעבר + העתקת כתובת ---------------- */
  function baseUrl() { return location.href.replace(/[^/]*([?#].*)?$/, ''); }
  function renderLinks() {
    var b = baseUrl();
    var pages = [
      ['🌐', 'אתר ההרשמה (לקהל)', b],
      ['🎁', 'ביצוע ההגרלה (שליטה מהטלפון)', b + 'draw.html'],
      ['📺', 'מסך ההגרלה (למקרן באולם — בלי סיסמה)', b + 'screen.html'],
      ['🔐', 'ממשק הניהול', b + 'admin.html'],
      ['🕯️', 'הגרלת חנוכה — אתר הדיווח (לקהל)', b + 'chanukah/'],
      ['🕯️', 'הגרלת חנוכה — ניהול', b + 'chanukah/admin.html']
    ];
    (data && data.coupons || []).forEach(function (c) { pages.push(['⚡', 'רישום מהיר • ' + c.owner, b + 'quick.html?c=' + encodeURIComponent(c.code)]); });
    $('links-body').innerHTML = pages.map(function (p) {
      return '<div class="link-row"><span class="ic">' + p[0] + '</span><div class="lt"><b>' + esc(p[1]) + '</b><span class="ltr">' + esc(p[2]) + '</span></div>' +
        '<a class="btn light" href="' + esc(p[2]) + '" target="_blank" rel="noopener">פתיחה ↗</a>' +
        '<button class="btn maroon" data-copy="' + esc(p[2]) + '">העתקת קישור</button></div>';
    }).join('');
  }

  function copyText(text, btn) {
    function done() { var t = btn.textContent; btn.textContent = '✓ הועתק'; setTimeout(function () { btn.textContent = t; }, 1500); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { window.prompt('העתיקו את הקישור:', text); }
      ta.remove();
    }
  }

  function renderOpen(open) {
    $('reg-state').textContent = open ? '● ההרשמה פתוחה' : '● ההרשמה סגורה';
    $('reg-state').className = 'state ' + (open ? 'on' : 'off');
    $('reg-btn').textContent = open ? 'עצירת ההרשמה' : 'פתיחת ההרשמה מחדש';
    $('reg-btn').className = 'btn ' + (open ? 'red' : 'green');
    $('reg-btn').dataset.open = open ? '1' : '0';
    $('reg-btn').disabled = false;
  }

  function toggleOpen() {
    var open = $('reg-btn').dataset.open === '1';
    if (open && !window.confirm('לעצור את ההרשמה להגרלה באתר? הטופס יוסתר מהגולשים.')) return;
    $('reg-btn').disabled = true;
    api('adminSetOpen', { open: !open, message: $('closed-msg-input').value }).then(function (res) { data.open = res.open; renderOpen(res.open); })
      .catch(function (e) { alertBox(e.message); $('reg-btn').disabled = false; });
  }

  function renderTickets() {
    var owners = {};
    (data.coupons || []).forEach(function (c) { owners[String(c.code).toUpperCase()] = c.owner; });
    var q = $('search').value.trim().toLowerCase();
    var list = data.tickets.filter(function (x) {
      return !q || String(x.ticketNum).indexOf(q) > -1 || x.ticketName.toLowerCase().indexOf(q) > -1 ||
        x.payerName.toLowerCase().indexOf(q) > -1 || x.phone.replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '§') > -1 ||
        x.ref.toLowerCase().indexOf(q) > -1;
    }).slice().reverse();
    var LIMIT = 300;
    $('tickets-more').hidden = list.length <= LIMIT;
    $('tickets-more').textContent = 'מוצגים ' + LIMIT + ' הכרטיסים האחרונים מתוך ' + list.length.toLocaleString('he-IL') + ' — לחיפוש כרטיס מסוים השתמשו בתיבת החיפוש (ייצוא CSV כולל את כולם).';
    $('tickets-body').innerHTML = list.slice(0, LIMIT).map(function (x) {
      var cp = x.method === 'קוד קופון';
      return '<tr><td><b style="color:var(--maroon)">#' + esc(x.ticketNum) + '</b></td><td style="white-space:nowrap">' + esc(x.date) + '</td><td><b>' + esc(x.ticketName) +
        '</b></td><td>' + esc(x.payerName) + '</td><td class="ltr">' + esc(x.phone) + '</td><td style="font-size:12px">' + esc(x.email || '-') +
        '</td><td>' + (cp ? '<a class="pill cp quick-pill" title="רישום מהיר בקוד הזה" href="quick.html?c=' + encodeURIComponent(String(x.ref).toUpperCase()) + '">' +
          esc(owners[String(x.ref).toUpperCase()] || 'קוד מורשה') + ' ⚡</a>' : '<span class="pill cc">אשראי</span>') + '</td><td>' + esc(x.amount) + ' ₪</td>' +
        '<td style="white-space:nowrap"><button class="btn light" style="padding:4px 8px;font-size:12px" data-sms="' + esc(x.order) + '" title="שליחת SMS חוזרת למזמין">SMS</button> ' +
        '<button class="btn light" style="padding:4px 8px;font-size:12px" data-tedit="' + esc(x.ticketNum) + '" data-tname="' + esc(x.ticketName) + '" title="תיקון השם על הכרטיס">✎</button> ' +
        '<button class="btn light" style="padding:4px 8px;font-size:12px;color:var(--err)" data-tdel="' + esc(x.ticketNum) + '" data-tname="' + esc(x.ticketName) + '" title="מחיקת הכרטיס">🗑</button></td></tr>';
    }).join('') || '<tr><td colspan="9">אין עדיין כרטיסים.</td></tr>';
  }

  function csv() {
    var head = ['מספר כרטיס', 'תאריך', 'שם על הכרטיס', 'שם המשלם', 'טלפון', 'אימייל', 'תעודת זהות', 'אופן רישום', 'אסמכתא', 'סכום'];
    var rows = data.tickets.map(function (x) { return [x.ticketNum, x.date, x.ticketName, x.payerName, x.phone, x.email, x.zeout, x.method, x.ref, x.amount]; });
    var text = '﻿' + [head].concat(rows).map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = 'הגרלת_יט_כסלו_חבד_עפולה.csv';
    a.click();
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.copy) { copyText(b.dataset.copy, b); return; }
    if (b.dataset.toggle) {
      b.disabled = true;
      api('adminToggleCoupon', { code: b.dataset.toggle }).then(load).catch(function (er) { alertBox(er.message); b.disabled = false; });
    } else if (b.dataset.approve) {
      var ref = window.prompt('אישור ידני: הזינו את מספר האסמכתא מנדרים פלוס (אחרי שבדקתם שהתשלום עבר):');
      if (ref === null) return;
      b.disabled = true;
      api('adminApproveOrder', { orderId: b.dataset.approve, reference: ref }).then(load).catch(function (er) { alertBox(er.message); b.disabled = false; });
    } else if (b.dataset.tedit) {
      var nn = window.prompt('תיקון השם על כרטיס #' + b.dataset.tedit + ':', b.dataset.tname || '');
      if (nn === null || !nn.trim() || nn.trim() === b.dataset.tname) return;
      b.disabled = true;
      api('ticketEdit', { ticketNum: b.dataset.tedit, name: nn.trim() }).then(load).catch(function (er) { alertBox(er.message); b.disabled = false; });
    } else if (b.dataset.tdel) {
      if (!window.confirm('למחוק את כרטיס #' + b.dataset.tdel + ' (' + (b.dataset.tname || '') + ')? הכרטיס ייצא מההגרלה ואי אפשר לשחזר.')) return;
      b.disabled = true;
      api('ticketEdit', { ticketNum: b.dataset.tdel, remove: true }).then(load).catch(function (er) { alertBox(er.message); b.disabled = false; });
    } else if (b.dataset.sms) {
      if (!window.confirm('לשלוח שוב SMS עם כל כרטיסי ההזמנה למזמין?')) return;
      b.disabled = true;
      api('adminResendSms', { order: b.dataset.sms }).then(function () { b.textContent = '✓'; })
        .catch(function (er) { alertBox(er.message); b.disabled = false; });
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    $('login').addEventListener('submit', login);
    $('logout').onclick = function (e) { e.preventDefault(); logout(); };
    $('refresh').onclick = load;
    $('reg-btn').onclick = toggleOpen;
    $('closed-msg-save').onclick = function () {
      var b = this; b.disabled = true;
      api('adminSetOpen', { open: $('reg-btn').dataset.open === '1', message: $('closed-msg-input').value })
        .then(function (res) { $('closed-msg-input').value = res.closedMessage; b.textContent = '✓ נשמר'; setTimeout(function () { b.textContent = 'שמירת ההודעה'; }, 1500); })
        .catch(function (e) { alertBox(e.message); }).finally(function () { b.disabled = false; });
    };
    $('csv').onclick = csv;
    $('search').addEventListener('input', renderTickets);
    $('add-coupon').addEventListener('submit', function (e) {
      e.preventDefault();
      api('adminAddCoupon', { owner: $('c-owner').value, code: $('c-code').value, limit: $('c-limit').value })
        .then(function () { $('add-coupon').reset(); load(); })
        .catch(function (er) { alertBox(er.message); });
    });
    if (getToken()) showDash();
  });
})();
