/* רישום מהיר ברצף בקוד מורשה (מתוך ממשק הניהול). הזמנה מסומנת — בתשלום אשראי דרך נדרים פלוס. */
(function () {
  'use strict';
  var $ = HG.$, esc = HG.esc;
  var CFG = window.HAGRALA_CONFIG || {};
  var PRICE = CFG.TICKET_PRICE || 25, MAX = CFG.MAX_TICKETS || 30;
  var NEDARIM_SRC = 'https://www.matara.pro/nedarimplus/iframe/v3/?language=he';
  var code = (new URLSearchParams(location.search).get('c') || '').trim().toUpperCase();
  if (!code) { try { code = (sessionStorage.getItem('hagrala_quick_code') || '').toUpperCase(); } catch (e) {} }
  var isAdmin = !!HG.token();
  var qty = 1, sending = false, couponOk = false;
  var used = 0, limit = null, sCount = 0, sPaid = 0;

  function toast(msg, err) {
    var t = $('toast');
    t.textContent = msg; t.className = 'toast top' + (err ? ' err' : ''); t.hidden = false;
    clearTimeout(toast.tm); toast.tm = setTimeout(function () { t.hidden = true; }, err ? 5000 : 3000);
  }

  /* ---------------- כמות ושמות ---------------- */
  function setQty(n) {
    qty = Math.max(1, Math.min(MAX, n));
    $('qty').textContent = qty;
    renderNames();
    updateButton();
  }

  function renderNames() {
    var box = $('names');
    var current = Array.prototype.map.call(box.querySelectorAll('input'), function (i) { return i.value; });
    var firstEdited = box.querySelector('input') && box.querySelector('input').dataset.edited;
    if (!current[0]) current[0] = $('payer-name').value.trim();
    box.innerHTML = '';
    for (var i = 0; i < qty; i++) {
      var row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = '<span class="badge">#' + (i + 1) + '</span>';
      var inp = document.createElement('input');
      inp.className = 'ticket-name';
      inp.placeholder = 'שם לכרטיס #' + (i + 1);
      inp.maxLength = 60;
      inp.value = current[i] || '';
      if (i === 0) { if (firstEdited) inp.dataset.edited = '1'; inp.addEventListener('input', function () { this.dataset.edited = '1'; }); }
      row.appendChild(inp);
      box.appendChild(row);
    }
  }

  function payMode() { return $('pay-cc').checked; }

  function shekel(n) { return Number(n).toLocaleString('he-IL') + ' ₪'; }
  function updateButton() {
    $('pay-toggle').classList.toggle('on', payMode());
    $('submit-text').textContent = payMode()
      ? 'המשך לתשלום באשראי • ' + shekel(qty * PRICE)
      : 'רישום ' + qty + (qty === 1 ? ' כרטיס' : ' כרטיסים') + ' בקוד • ' + shekel(qty * PRICE);
    $('qsum').innerHTML = 'סה״כ: <b>' + qty + '</b> ' + (qty === 1 ? 'כרטיס' : 'כרטיסים') + ' × ' + PRICE + ' ₪ = <b class="amt">' + shekel(qty * PRICE) + '</b>' +
      (payMode() ? ' <span>• חיוב באשראי</span>' : ' <span>• בקוד מורשה, ללא חיוב באשראי</span>');
  }

  function renderUsage() {
    $('owner-usage').textContent = 'נרשמו בקוד עד כה: ' + used + (limit ? ' מתוך ' + limit : '') + ' כרטיסים • ' + shekel(used * PRICE);
  }

  /* ---------------- ולידציה ---------------- */
  function showError(msg, el) {
    $('form-error').textContent = msg; $('form-error').hidden = false;
    if (el) { el.classList.add('invalid'); el.focus(); }
    return null;
  }
  function collect() {
    $('form-error').hidden = true;
    document.querySelectorAll('.invalid').forEach(function (e) { e.classList.remove('invalid'); });
    var name = $('payer-name').value.trim();
    var digits = $('payer-phone').value.replace(/\D/g, '').replace(/^972/, '0');
    var email = $('payer-email').value.trim();
    if (name.length < 2) return showError('נא להזין שם מזמין.', $('payer-name'));
    if (!/^0\d{8,9}$/.test(digits)) return showError('נא להזין מספר טלפון תקין.', $('payer-phone'));
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError('כתובת המייל אינה תקינה.', $('payer-email'));
    var names = [];
    var inputs = document.querySelectorAll('.ticket-name');
    for (var i = 0; i < inputs.length; i++) {
      var v = inputs[i].value.trim();
      if (!v) return showError('נא להזין שם עבור כרטיס #' + (i + 1) + '.', inputs[i]);
      names.push(v);
    }
    return { payerName: name, payerPhone: digits, payerEmail: email, ticketNames: names };
  }

  /* ---------------- רישום ---------------- */
  function setBusy(b, text) {
    sending = b;
    $('submit').disabled = b;
    if (text) $('submit-text').textContent = text; else updateButton();
  }

  function submit(e) {
    e.preventDefault();
    if (sending) return;
    var data = collect();
    if (!data) return;
    if (payMode()) {
      setBusy(true, 'פותח דף תשלום…');
      HG.api('createOrder', data).then(function (res) { openPayment(res, data); })
        .catch(function (er) { setBusy(false); showError(er.message); });
      return;
    }
    if (!couponOk) return showError('הקוד אינו פעיל — אי אפשר לרשום בו.');
    data.coupon = code;
    setBusy(true, 'רושם…');
    HG.api('createOrder', data).then(function (res) {
      used += res.tickets.length; sCount += res.tickets.length;
      addLog(data, res.tickets, false, res.clientToken);
      toast('✓ נרשמו ' + res.tickets.length + ' כרטיסים ל' + data.payerName + ' • ' + shekel(res.tickets.length * PRICE));
      resetForm();
    }).catch(function (er) { showError(er.message); }).finally(function () { setBusy(false); });
  }

  var EDIT_MS = 60 * 1000;
  function ticketRow(t) {
    return '<div class="lt" data-num="' + esc(t.ticketNum) + '"><span class="ln">#' + esc(t.ticketNum) + '</span><span class="lname">' + esc(t.ticketName) + '</span>' +
      '<span class="lact"><button type="button" class="tbtn" data-tedit title="תיקון השם">✎</button><button type="button" class="tbtn del" data-tdel title="מחיקת הכרטיס">🗑</button></span></div>';
  }
  function addLog(data, tickets, paid, token) {
    var n = data.ticketNames.length;
    var div = document.createElement('div');
    div.className = 'log-item flash' + (paid ? ' paid' : '');
    div.dataset.token = token || '';
    div.dataset.paid = paid ? '1' : '';
    div.innerHTML = '<b>' + esc(data.payerName) + '</b> • ' + n + ' כרט\' • ' + shekel(n * PRICE) + ' ' + (paid ? '💳 אשראי' : '') +
      (tickets && tickets.length ? '<div class="ltickets">' + tickets.map(ticketRow).join('') + '</div><div class="ltimer"></div>'
        : '<div class="nums">ממתין לאישור — יישלח ב-SMS</div>');
    $('log').insertBefore(div, $('log').firstChild);
    if (tickets && tickets.length) startEditWindow(div);
    $('s-count').textContent = sCount;
    $('s-paid').textContent = sPaid;
    $('s-sum').textContent = shekel((sCount + sPaid) * PRICE);
    renderUsage();
  }
  // מנהל — אפשר לתקן תמיד. נציג — דקה מסיום הרישום.
  function startEditWindow(div) {
    if (isAdmin) { div.querySelector('.ltimer').textContent = '✎ אפשר לתקן או למחוק כרטיס (מנהל)'; return; }
    var end = Date.now() + EDIT_MS;
    (function tick() {
      var left = Math.ceil((end - Date.now()) / 1000);
      var tm = div.querySelector('.ltimer');
      if (left <= 0) { div.classList.add('locked'); if (tm) tm.textContent = 'לתיקון נוסף יש לפנות למנהל'; return; }
      if (tm && !div.querySelector('.lt.editing')) tm.textContent = '⏱ אפשר לתקן או למחוק עוד ' + left + ' שניות';
      setTimeout(tick, 1000);
    })();
  }
  function ticketAction(btn) {
    var row = btn.closest('.lt'), item = btn.closest('.log-item');
    if (!row || !item || item.classList.contains('locked')) return;
    var num = row.dataset.num, nameEl = row.querySelector('.lname');
    if (btn.hasAttribute('data-tedit')) {
      if (row.classList.contains('editing')) return;
      row.classList.add('editing');
      var old = nameEl.textContent;
      nameEl.innerHTML = '<input class="lin" maxlength="60" value="' + esc(old) + '">';
      row.querySelector('.lact').innerHTML = '<button type="button" class="tbtn ok" data-tsave>✓</button><button type="button" class="tbtn" data-tcancel>✕</button>';
      row.dataset.old = old;
      var inp = nameEl.querySelector('input'); inp.focus(); inp.select();
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); row.querySelector('[data-tsave]').click(); } if (e.key === 'Escape') row.querySelector('[data-tcancel]').click(); });
    } else if (btn.hasAttribute('data-tcancel')) {
      restore(row, row.dataset.old);
    } else if (btn.hasAttribute('data-tsave')) {
      var v = nameEl.querySelector('input').value.trim();
      if (!v) return toast('נא להזין שם', true);
      btn.disabled = true;
      HG.api('ticketEdit', { ticketNum: num, name: v, clientToken: item.dataset.token })
        .then(function (res) { restore(row, res.name); toast('✓ כרטיס #' + num + ' תוקן'); })
        .catch(function (er) { btn.disabled = false; toast(er.message, true); });
    } else if (btn.hasAttribute('data-tdel')) {
      if (row.classList.contains('confirm')) return;
      row.classList.add('confirm');
      row.dataset.act = row.querySelector('.lact').innerHTML;
      row.querySelector('.lact').innerHTML = '<span class="ask">למחוק?</span><button type="button" class="tbtn del" data-tdelyes>כן</button><button type="button" class="tbtn" data-tdelno>לא</button>';
    } else if (btn.hasAttribute('data-tdelno')) {
      row.classList.remove('confirm'); row.querySelector('.lact').innerHTML = row.dataset.act;
    } else if (btn.hasAttribute('data-tdelyes')) {
      btn.disabled = true;
      HG.api('ticketEdit', { ticketNum: num, remove: true, clientToken: item.dataset.token })
        .then(function () {
          row.classList.add('gone'); row.querySelector('.lact').innerHTML = '<span class="ask">נמחק</span>';
          if (item.dataset.paid) sPaid--; else { sCount--; used--; }
          $('s-count').textContent = sCount; $('s-paid').textContent = sPaid; $('s-sum').textContent = shekel((sCount + sPaid) * PRICE);
          renderUsage();
          toast('✓ כרטיס #' + num + ' נמחק');
        })
        .catch(function (er) { btn.disabled = false; toast(er.message, true); });
    }
  }
  function restore(row, name) {
    row.classList.remove('editing');
    row.querySelector('.lname').textContent = name;
    row.querySelector('.lact').innerHTML = '<button type="button" class="tbtn" data-tedit title="תיקון השם">✎</button><button type="button" class="tbtn del" data-tdel title="מחיקת הכרטיס">🗑</button>';
  }

  function resetForm() {
    ['payer-name', 'payer-phone', 'payer-email'].forEach(function (id) { $(id).value = ''; });
    $('pay-cc').checked = false;
    $('names').innerHTML = '';
    setQty(1);
    $('payer-name').focus();
  }

  /* ---------------- נדרים פלוס ---------------- */
  var frame, pendingStart = null, clientToken = null, lastData = null;

  function initFrame() {
    frame = $('NedarimFrame');
    window.addEventListener('message', function (event) {
      var host = '';
      try { host = new URL(event.origin).hostname; } catch (er) { return; }
      if (!/(^|\.)matara\.pro$/.test(host)) return;
      var msg = event.data || {};
      if (msg.Name === 'Ready') { if (pendingStart) { frame.contentWindow.postMessage(pendingStart, '*'); pendingStart = null; } }
      else if (msg.Name === 'Height') { frame.style.height = (parseInt(msg.Value, 10) + 15) + 'px'; $('pay-loading').hidden = true; }
      else if (msg.Name === 'TransactionResponse') onTx(msg.Value || {});
    });
  }

  function openPayment(res, data) {
    clientToken = res.clientToken;
    lastData = data;
    $('pay-for').textContent = data.ticketNames.length + ' כרטיסים • ' + data.payerName;
    $('pay-amount').textContent = res.amount + ' ₪';
    $('pay-error').hidden = true;
    $('pay-loading').hidden = false;
    $('pay-loading').innerHTML = '<div class="spinner"></div>טוען את דף התשלום המאובטח…';
    $('pay-modal').classList.add('open');
    pendingStart = { Name: 'StartPayment', Value: { TransactionId: res.transactionId, Key: res.key } };
    frame.style.height = '0px';
    frame.src = NEDARIM_SRC + '&t=' + Date.now();
  }

  function closePayment() {
    $('pay-modal').classList.remove('open');
    frame.src = 'about:blank';
    setBusy(false);
  }

  function onTx(v) {
    if (v.Status === 'OK') {
      frame.style.height = '0px';
      $('pay-loading').hidden = false;
      $('pay-loading').innerHTML = '<div class="spinner"></div>התשלום התקבל! מנפיק כרטיסים…';
      HG.api('clientConfirm', { clientToken: clientToken, transactionId: v.TransactionId || '' }).catch(function () {});
      waitTickets(0);
    } else {
      $('pay-error').textContent = (v.Message || 'התשלום לא הושלם.') + ' אפשר לנסות שוב או לסגור.';
      $('pay-error').hidden = false;
    }
  }

  function waitTickets(n) {
    HG.api('orderStatus', { clientToken: clientToken }).then(function (res) {
      if (res.status === 'paid') return donePaid(res.tickets);
      if (n < 25) setTimeout(function () { waitTickets(n + 1); }, 2500); else donePaid(null);
    }).catch(function () { if (n < 25) setTimeout(function () { waitTickets(n + 1); }, 2500); else donePaid(null); });
  }

  function donePaid(tickets) {
    $('pay-modal').classList.remove('open');
    frame.src = 'about:blank';
    sPaid += lastData.ticketNames.length;
    addLog(lastData, tickets, true, clientToken);
    toast('✓ התשלום התקבל — ממשיכים ברישום המהיר');
    setBusy(false);
    resetForm();
  }

  /* ---------------- אתחול ---------------- */
  function start() {
    $('dash').hidden = false;
    if (!code) { $('owner').textContent = '—'; showError('חסר קוד מורשה. היכנסו דרך אתר ההרשמה (הזנת הקוד) או מממשק הניהול.'); $('submit').disabled = true; return; }
    HG.api('checkCoupon', { code: code, qty: 1 }).then(function (res) {
      couponOk = true;
      $('owner').textContent = res.owner;
      if (res.used != null) { used = res.used; limit = res.limit; renderUsage(); }
      document.title = 'רישום מהיר • ' + res.owner;
    }).catch(function (e) { $('owner').textContent = '—'; couponOk = false; showError(e.message); });
    $('payer-name').focus();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initFrame();
    renderNames();
    updateButton();
    $('qty-minus').onclick = function () { setQty(qty - 1); };
    $('qty-plus').onclick = function () { setQty(qty + 1); };
    $('payer-name').addEventListener('input', function () {
      var first = document.querySelector('.ticket-name');
      if (first && !first.dataset.edited) first.value = this.value;
    });
    $('fill-all').onclick = function () {
      var n = $('payer-name').value.trim();
      if (!n) return showError('נא להזין קודם את שם המזמין.', $('payer-name'));
      document.querySelectorAll('.ticket-name').forEach(function (i) { i.value = n; });
    };
    $('pay-cc').addEventListener('change', updateButton);
    $('qform').addEventListener('submit', submit);
    // Enter עובר לשדה הבא; בשדה האחרון — שולח
    $('qform').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.target.type === 'checkbox') return;
      var fields = Array.prototype.slice.call(document.querySelectorAll('#payer-name, #payer-phone, #payer-email, .ticket-name'));
      var i = fields.indexOf(e.target);
      if (i > -1 && i < fields.length - 1) { e.preventDefault(); fields[i + 1].focus(); }
    });
    $('pay-close').onclick = closePayment;
    $('log').addEventListener('click', function (e) { var b = e.target.closest('.tbtn'); if (b) ticketAction(b); });
    if (isAdmin) {
      HG.bindLogin(start);
    } else {
      // כניסה עם קוד מורשה בלבד (מאתר ההרשמה) — בלי סיסמת ניהול
      $('login').hidden = true;
      $('back-link').href = './';
      $('back-link').textContent = 'חזרה לאתר ההרשמה';
      document.querySelector('.site-header .logo').href = './';
      start();
    }
  });
})();
