/* דף ביצוע ההגרלה: שליטה במסך, רשימת המתנות, התחלה/עצירה, הגרלה נוספת */
(function () {
  'use strict';
  var $ = HG.$, esc = HG.esc;
  var state = { mode: 'idle', v: 0 }, gifts = [], participants = [], settings = { showNames: true, showCount: true, repeatWinners: false };
  var editingId = null, busy = false, pollTimer = null, rollTimer = null;
  var clockOff = 0, smsDue = {}, timingDirty = false;
  function sNow() { return Date.now() + clockOff; }
  function nextGift() { return gifts.filter(function (x) { return !x.winnerName; })[0] || null; }

  function toast(msg, err) {
    var t = $('toast');
    t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
    clearTimeout(toast.tm); toast.tm = setTimeout(function () { t.hidden = true; }, err ? 5000 : 2600);
  }
  function fail(e) { toast(e.message, true); }
  function findGift(id) { for (var i = 0; i < gifts.length; i++) if (gifts[i].id === id) return gifts[i]; return null; }

  function apply(res) {
    if (res.gifts) gifts = res.gifts;
    if (res.state) state = res.state;
    if (res.settings) settings = res.settings;
    if (res.serverNow) clockOff = res.serverNow - Date.now();
    if (res.smsDue) smsDue = res.smsDue;
    render();
  }

  function call(action, extra) {
    busy = true;
    return HG.api(action, extra).then(function (res) { apply(res); return res; }).finally(function () { busy = false; });
  }

  /* ---------------- תצוגה ---------------- */
  function render() {
    $('m-idle').classList.toggle('on', state.mode === 'idle');
    $('m-board').classList.toggle('on', state.mode !== 'idle');
    $('s-names-on').classList.toggle('on', settings.showNames !== false);
    $('s-names-off').classList.toggle('on', settings.showNames === false);
    $('s-count-on').classList.toggle('on', settings.showCount);
    $('s-count-off').classList.toggle('on', !settings.showCount);
    $('s-rep-on').classList.toggle('on', settings.repeatWinners);
    $('s-rep-off').classList.toggle('on', !settings.repeatWinners);
    $('s-auto-on').classList.toggle('on', !!settings.autoNext);
    $('s-auto-off').classList.toggle('on', !settings.autoNext);
    $('t-autonext-box').hidden = !settings.autoNext;
    if (!timingDirty) {
      $('t-spin').value = settings.spinSec; $('t-winner').value = settings.winnerSec;
      $('t-sms').value = settings.smsMin; $('t-autonext').value = settings.autoNextSec;
    }
    renderLive();
    if (!editingId) renderGroups();
  }

  function poolOf(g) {
    if (g && g.pool && g.pool.length) return g.pool;
    return participants.map(function (p) { return p.t; });
  }

  function renderLive() {
    var g = findGift(state.giftId);
    var live = (state.mode === 'spinning' || state.mode === 'result') && g;
    $('live').hidden = !live;
    if (!live) { stopRoll(); return; }
    $('live-k').textContent = g.extra ? 'הגרלה נוספת • ' + g.extra : 'מגרילים כעת';
    $('live-gift').textContent = g.name;
    if (state.mode === 'spinning') {
      $('stop-btn').hidden = false;
      $('live-win').hidden = true;
      startRoll(poolOf(g));
    } else {
      stopRoll();
      $('stop-btn').hidden = true;
      $('roller').textContent = '';
      $('live-win').hidden = false;
      var w = state.winner || { t: g.winnerName, n: g.winnerNum };
      $('lw-name').textContent = w.t || '';
      $('lw-num').textContent = w.n ? 'כרטיס #' + w.n : '';
      var nx = nextGift();
      $('lw-go').hidden = !nx;
      if (nx) $('lw-go').textContent = '▶ הגרלת "' + nx.name + '" עכשיו';
      $('lw-next').hidden = !nx;
    }
    liveTick();
  }

  /* ספירות לאחור בכרטיס ההגרלה הנוכחית (מתעדכן כל שנייה) */
  function mmss(sec) { sec = Math.max(0, Math.ceil(sec)); return sec >= 60 ? Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2) + ' דק\'' : sec + ' שנ\''; }
  function liveTick() {
    if ($('live').hidden) return;
    var now = sNow();
    if (state.mode === 'spinning') {
      $('live-timer').textContent = state.stopAt ? '⏱ נעצר לבד בעוד ' + mmss((state.stopAt - now) / 1000) + ' — או לחצו לעצור עכשיו' : 'עצירה ידנית';
      return;
    }
    $('live-timer').textContent = '';
    if (state.mode !== 'result' || !state.at) { $('live-info').textContent = ''; return; }
    var lines = [], nx = nextGift(), win = settings.winnerSec * 1000;
    if (nx) {
      if (now - state.at < win) lines.push('🏆 הזוכה מוצג במסך — ההגרלה הבאה ("' + nx.name + '") תעבור למרכז בעוד ' + mmss((state.at + win - now) / 1000));
      else lines.push('📺 במסך: ההגרלה הבאה — "' + nx.name + '"');
      if (settings.autoNext) lines.push('▶ תתחיל אוטומטית בעוד ' + mmss((state.at + win + settings.autoNextSec * 1000 - now) / 1000));
    } else lines.push('זו הייתה המתנה האחרונה 🎉');
    var due = smsDue[state.giftId];
    if (due) lines.push('📱 SMS לזוכה יישלח בעוד ' + mmss((due - now) / 1000));
    $('live-info').innerHTML = lines.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('');
  }
  setInterval(liveTick, 1000);

  function startRoll(names) {
    if (rollTimer) return;
    names = names.length ? names : ['…'];
    rollTimer = setInterval(function () { $('roller').textContent = names[Math.floor(Math.random() * names.length)]; }, 80);
  }
  function stopRoll() { clearInterval(rollTimer); rollTimer = null; }

  function poolLabel(items) {
    var keys = items.map(function (g) { return JSON.stringify(g.pool || null); });
    var same = keys.every(function (k) { return k === keys[0]; });
    if (!same) return 'רשימת שמות לכל מתנה';
    return items[0].pool ? 'מרשימה של ' + items[0].pool.length + ' שמות' : 'מכל כרטיסי ההגרלה';
  }

  function renderGroups() {
    var spinning = state.mode === 'spinning';
    $('groups').innerHTML = HG.groups(gifts).map(function (grp) {
      var head = grp.extra
        ? '<h4 class="xhead"><em>הגרלה נוספת</em>' + esc(grp.title) + '<span class="pool">' + poolLabel(grp.items) + '</span>' +
          '<span class="xtools"><button data-xedit="' + esc(grp.title) + '">✎ עריכה</button><button data-xadd="' + esc(grp.title) + '">+ מתנה</button></span></h4>' +
          (grp.items[0].note ? '<div class="xnote">📢 ' + esc(grp.items[0].note) + '</div>' : '') +
          (grp.items[0].link ? '<div class="xnote xlink">🔗 <a href="' + esc(grp.items[0].link) + '" target="_blank" rel="noopener" dir="ltr">' + esc(grp.items[0].link.replace(/^https?:\/\//, '')) + '</a> — ברקוד מוצג במסך</div>' : '') +
          '<div class="xedit" data-xform="' + esc(grp.title) + '" hidden></div>'
        : '<h4>ההגרלה הגדולה (לפי התוכנית)</h4>';
      return '<div class="grp">' + head + grp.items.map(function (g, i) {
        var cur = state.giftId === g.id && state.mode !== 'board' && state.mode !== 'idle';
        var tools = g.winnerName
          ? '<button data-reset="' + esc(g.id) + '">ביטול זכייה</button>'
          : '<button class="go" data-start="' + esc(g.id) + '"' + (spinning ? ' disabled' : '') + '>הגרל ▶</button>';
        tools += '<button data-up="' + esc(g.id) + '" title="למעלה"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button data-down="' + esc(g.id) + '" title="למטה"' + (i === grp.items.length - 1 ? ' disabled' : '') + '>▼</button>' +
          '<button data-edit="' + esc(g.id) + '" title="עריכה">✎</button>' +
          '<button data-del="' + esc(g.id) + '" title="מחיקה"' + (cur && spinning ? ' disabled' : '') + '>🗑</button>';
        return '<div class="gift' + (g.winnerName ? ' won' : '') + (cur ? ' cur' : '') + '" data-id="' + esc(g.id) + '"><div class="num" title="מספר בסדר ההגרלה">' + (g.winnerName ? '★' : '') + '<input class="ordn" type="number" min="1" max="999" inputmode="numeric" data-ord="' + esc(g.id) + '" value="' + esc(g.order) + '"></div>' +
          '<div class="info"><b>' + esc(g.name) + '</b>' + (g.details ? '<small>' + esc(g.details) + '</small>' : '') +
          (g.extra ? '<small class="gpool">' + (g.pool && g.pool.length ? '👥 ' + g.pool.length + ' שמות ברשימה' : '👥 מכל כרטיסי ההגרלה') + '</small>' : '') +
          (g.winnerName ? '<span class="w">🏆 ' + esc(g.winnerName) + (g.winnerNum ? ' • #' + esc(g.winnerNum) : '') + '</span>' : '') +
          '</div><div class="tools">' + tools + '</div></div>';
      }).join('') + '</div>';
    }).join('') || '<p class="lead">אין עדיין מתנות.</p>';
    var nx = gifts.filter(function (x) { return !x.winnerName; })[0];
    $('ord-bar').hidden = !gifts.length;
    $('ord-next').textContent = nx ? 'המתנה הבאה במסך: #' + nx.order + ' ' + nx.name + (nx.extra ? ' (' + nx.extra + ')' : '') : 'כל המתנות הוגרלו';
    $('ord-save').hidden = true; $('ord-cancel').hidden = true;
  }
  function saveNumbers() {
    var orders = [].map.call(document.querySelectorAll('input.ordn'), function (inp) { return { id: inp.dataset.ord, n: Number(inp.value) }; });
    var seen = {};
    for (var i = 0; i < orders.length; i++) {
      if (!(orders[i].n >= 1)) return fail(new Error('יש למלא מספר לכל מתנה.'));
      if (seen[orders[i].n]) return fail(new Error('המספר ' + orders[i].n + ' מופיע פעמיים.'));
      seen[orders[i].n] = 1;
    }
    $('ord-save').disabled = true;
    HG.api('giftNumbers', { orders: orders })
      .then(function (res) { editingId = null; apply(res); toast('המספור נשמר'); })
      .catch(fail).finally(function () { $('ord-save').disabled = false; });
  }
  document.addEventListener('input', function (e) {
    if (!e.target.classList || !e.target.classList.contains('ordn')) return;
    editingId = editingId || 'ord';
    $('ord-save').hidden = false; $('ord-cancel').hidden = false;
  });

  /* עורך רשימת שמות (משמש לעריכת מתנה בהגרלה נוספת ולהוספת מתנה אליה) */
  var poolSeq = 0;
  function poolEditorHtml(pool) {
    var k = 'pe' + (++poolSeq), has = pool && pool.length;
    return '<div class="pool-ed" data-k="' + k + '"><div class="src-choice">' +
      '<label class="src' + (has ? '' : ' on') + '"><input type="radio" name="' + k + '" value="all"' + (has ? '' : ' checked') + '><b>מכל כרטיסי ההגרלה</b><span>כל מי שקנה כרטיס</span></label>' +
      '<label class="src' + (has ? ' on' : '') + '"><input type="radio" name="' + k + '" value="list"' + (has ? ' checked' : '') + '><b>רשימת שמות למתנה הזאת</b><span>כל שם בשורה</span></label></div>' +
      '<div class="pe-box"' + (has ? '' : ' hidden') + '><textarea class="pe-names" rows="7" placeholder="שם בכל שורה">' + esc((pool || []).join('\n')) + '</textarea><small class="hint pe-count">' + ((pool || []).length) + ' שמות</small></div></div>';
  }
  function bindPoolEditor(root) {
    var ed = root.querySelector('.pool-ed');
    if (!ed) return;
    ed.querySelectorAll('input[type=radio]').forEach(function (r) {
      r.addEventListener('change', function () {
        var list = ed.querySelector('input[type=radio]:checked').value === 'list';
        ed.querySelector('.pe-box').hidden = !list;
        ed.querySelectorAll('.src').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); });
        if (list) ed.querySelector('.pe-names').focus();
      });
    });
    ed.querySelector('.pe-names').addEventListener('input', function () {
      ed.querySelector('.pe-count').textContent = this.value.split(/\r?\n/).filter(function (x) { return x.trim(); }).length + ' שמות';
    });
  }
  /** מחזיר מערך שמות ([] = כל הכרטיסים) או null אם יש שגיאה */
  function readPoolEditor(root) {
    var ed = root.querySelector('.pool-ed');
    if (!ed) return undefined;
    if (ed.querySelector('input[type=radio]:checked').value !== 'list') return [];
    var names = ed.querySelector('.pe-names').value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(String);
    if (names.length < 2) { toast('יש להזין לפחות 2 שמות (או לבחור "מכל כרטיסי ההגרלה").', true); return null; }
    return names;
  }

  function groupOf(title) { return gifts.filter(function (g) { return g.extra === title; }); }

  function startExtraEdit(title) {
    var items = groupOf(title);
    var box = document.querySelector('.xedit[data-xform="' + CSS.escape(title) + '"]');
    if (!items.length || !box) return;
    editingId = 'x:' + title;
    box.innerHTML = '<div class="field"><label>כותרת ההגרלה (מופיעה על המסך)</label><input class="xe-title" maxlength="60" value="' + esc(title) + '"></div>' +
      '<div class="field"><label>הודעה למסך <small class="hint">(מופיעה מתחת לכותרת ובפס השמות; ריק = בלי הודעה)</small></label><textarea class="xe-note" rows="2" maxlength="200" placeholder="למשל: עדיין אפשר להצטרף להגרלה — גשו לנציג בכניסה">' + esc(items[0].note || '') + '</textarea></div>' +
      '<div class="field"><label>קישור להצטרפות <small class="hint">(ייווצר ממנו ברקוד על המסך; ריק = בלי ברקוד)</small></label><input class="xe-link" dir="ltr" maxlength="200" placeholder="nedar.im/7008079" value="' + esc(items[0].link || '') + '"></div>' +
      '<p class="hint">לכל מתנה בהגרלה הזאת יכולה להיות רשימת שמות משלה — עורכים אותה ב-✎ שליד המתנה.</p>' +
      '<label class="xe-all"><input type="checkbox" class="xe-apply"> להחיל רשימת שמות אחת על כל המתנות בהגרלה הזאת</label>' +
      '<div class="xe-all-box" hidden>' + poolEditorHtml(items[0].pool) + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn maroon" data-xsave="' + esc(title) + '">שמירה</button><button class="btn light" data-cancel="1">ביטול</button></div>';
    box.hidden = false;
    bindPoolEditor(box);
    box.querySelector('.xe-apply').addEventListener('change', function () { box.querySelector('.xe-all-box').hidden = !this.checked; });
    box.querySelector('.xe-title').focus();
  }

  function saveExtraEdit(title, btn) {
    var box = document.querySelector('.xedit[data-xform="' + CSS.escape(title) + '"]');
    var payload = { oldTitle: title, title: box.querySelector('.xe-title').value, note: box.querySelector('.xe-note').value, link: box.querySelector('.xe-link').value };
    if (box.querySelector('.xe-apply').checked) {
      var pn = readPoolEditor(box);
      if (pn === null) return;
      payload.names = pn;
    }
    btn.disabled = true;
    call('extraUpdate', payload)
      .then(function () { editingId = null; renderGroups(); toast('ההגרלה הנוספת עודכנה'); })
      .catch(function (er) { btn.disabled = false; fail(er); });
  }

  function startEdit(id) {
    var g = findGift(id);
    var row = document.querySelector('.gift[data-id="' + id + '"]');
    if (!g || !row) return;
    editingId = id;
    row.innerHTML = '<div class="gift-edit"><input id="e-name" maxlength="80" value="' + esc(g.name) + '"><input id="e-details" maxlength="120" placeholder="פירוט" value="' + esc(g.details) + '">' +
      (g.extra ? poolEditorHtml(g.pool) : '') +
      '<div class="ge-btns"><button class="btn maroon" data-save="' + esc(id) + '">שמירה</button><button class="btn light" data-cancel="1">ביטול</button></div></div>';
    bindPoolEditor(row);
    $('e-name').focus();
  }

  /* ---------------- פעולות ---------------- */
  function startDraw(id) {
    if (state.mode === 'spinning') return toast('יש הגרלה פעילה — עצרו אותה קודם.', true);
    var ans = window.prompt('כמה שניות תימשך ההגרלה? (0 = עצירה ידנית)', String(settings.spinSec));
    if (ans === null) return;
    var sec = Number(String(ans).trim() || settings.spinSec);
    if (!(sec >= 0 && sec <= 600)) return toast('יש להזין מספר שניות בין 0 ל-600.', true);
    call('drawStart', { id: id, spinSec: Math.round(sec) }).then(function () { window.scrollTo({ top: 0, behavior: 'smooth' }); }).catch(fail);
  }

  function stopDraw() {
    var b = $('stop-btn');
    b.disabled = true;
    b.textContent = 'בוחר זוכה…';
    call('drawStop', { id: state.giftId }).catch(fail).finally(function () { b.disabled = false; b.textContent = '✋ עצור ובחר זוכה!'; });
  }

  $('ord-save').onclick = saveNumbers;
  $('win-sms-all').onclick = function () {
    var b = this;
    if (!window.confirm('לשלוח SMS לכל הזוכים (כרטיסים עם טלפון) שעוד לא קיבלו הודעה?')) return;
    b.disabled = true;
    HG.api('winSmsAll', {}).then(function (r) {
      if (!r.smsReady) return toast('שליחת SMS לא מוגדרת בשרת (חסר YEMOT_TOKEN).', true);
      toast(r.sent ? '✓ נשלחו ' + r.sent + ' הודעות לזוכים' + (r.failed ? ' • ' + r.failed + ' נכשלו' : '') : (r.failed ? r.failed + ' הודעות נכשלו' : 'כל הזוכים כבר קיבלו הודעה'), !r.sent && r.failed);
    }).catch(fail).finally(function () { b.disabled = false; });
  };
  $('ord-cancel').onclick = function () { editingId = null; renderGroups(); };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.mode) { call('drawMode', { mode: d.mode }).catch(fail); }
    else if (d.set) {
      var val = d.val === '1', upd = {};
      upd[d.set] = val;
      call('drawSettings', upd).then(function () {
        var msgs = {
          showNames: val ? 'רשימת המשתתפים מוצגת על המסך' : 'רשימת המשתתפים הוסתרה מהמסך',
          showCount: val ? 'מספר המשתתפים מוצג על המסך' : 'מספר המשתתפים הוסתר מהמסך',
          repeatWinners: val ? 'מעכשיו כרטיס שזכה נשאר בהגרלה' : 'מעכשיו כרטיס שזכה יוצא מההגרלה',
          autoNext: val ? 'ההגרלות יתחילו אוטומטית אחת אחרי השנייה' : 'כל הגרלה תתחיל רק כשתלחצו'
        };
        toast(msgs[d.set]);
      }).catch(fail);
    }
    else if (d.start) startDraw(d.start);
    else if (d.up || d.down) call('giftMove', { id: d.up || d.down, dir: d.up ? 'up' : 'down' }).catch(fail);
    else if (d.edit) startEdit(d.edit);
    else if (d.xedit) startExtraEdit(d.xedit);
    else if (d.xsave) saveExtraEdit(d.xsave, b);
    else if (d.xadd) {
      var box = document.querySelector('.xedit[data-xform="' + CSS.escape(d.xadd) + '"]');
      editingId = 'xa:' + d.xadd;
      box.innerHTML = '<div class="field"><label>שם המתנה</label><input class="xa-name" maxlength="80" placeholder="למשל: מטבע מהרבי"></div>' +
        '<div class="field"><label>פירוט (אופציונלי)</label><input class="xa-details" maxlength="120"></div>' +
        '<div class="field"><label>ממי מגרילים את המתנה הזאת?</label>' + poolEditorHtml(['']) + '</div>' +
        '<div style="display:flex;gap:8px"><button class="btn maroon" data-xaddsave="' + esc(d.xadd) + '">הוספה</button><button class="btn light" data-cancel="1">ביטול</button></div>';
      box.querySelector('.pe-names').value = '';
      box.querySelector('.pe-count').textContent = '0 שמות';
      box.hidden = false;
      bindPoolEditor(box);
      box.querySelector('.xa-name').focus();
    }
    else if (d.xaddsave) {
      var bx = b.closest('.xedit');
      var nm2 = bx.querySelector('.xa-name').value.trim();
      if (!nm2) return toast('יש להזין את שם המתנה.', true);
      var pn2 = readPoolEditor(bx);
      if (pn2 === null) return;
      b.disabled = true;
      call('giftSave', { name: nm2, details: bx.querySelector('.xa-details').value, extra: d.xaddsave, names: pn2 })
        .then(function () { editingId = null; renderGroups(); toast('המתנה נוספה'); }).catch(function (er) { b.disabled = false; fail(er); });
    }
    else if (d.cancel) { editingId = null; renderGroups(); }
    else if (d.save) {
      var row = b.closest('.gift');
      var payload = { id: d.save, name: $('e-name').value, details: $('e-details').value };
      var pn = readPoolEditor(row);
      if (pn === null) return;
      if (pn !== undefined) payload.names = pn;
      b.disabled = true;
      call('giftSave', payload)
        .then(function () { editingId = null; renderGroups(); toast('נשמר'); }).catch(function (er) { b.disabled = false; fail(er); });
    } else if (d.del) {
      var g = findGift(d.del);
      if (!g || !window.confirm('למחוק את "' + g.name + '"' + (g.winnerName ? ' (כולל הזוכה ' + g.winnerName + ')' : '') + '?')) return;
      call('giftDelete', { id: d.del }).catch(fail);
    } else if (d.reset) {
      var g2 = findGift(d.reset);
      if (!g2 || !window.confirm('לבטל את הזכייה של ' + g2.winnerName + ' ב"' + g2.name + '"? אחר כך אפשר להגריל אותה שוב.')) return;
      call('giftReset', { id: d.reset }).catch(fail);
    }
  });

  /* ---------------- סנכרון ---------------- */
  function poll() {
    clearTimeout(pollTimer);
    if (busy) { pollTimer = setTimeout(poll, 800); return; }
    HG.api('drawData').then(function (res) {
      if (!busy) apply(res);
      $('sync').className = 'sync ok';
    }).catch(function () { $('sync').className = 'sync'; })
      .finally(function () { pollTimer = setTimeout(poll, 2000); });
  }

  function loadNames() {
    HG.api('drawNames').then(function (res) {
      participants = res.participants || [];
      $('part-count').textContent = participants.length + ' כרטיסים משתתפים';
    }).catch(function () {});
  }

  function syncSrc() {
    var list = document.querySelector('input[name="x-src"]:checked').value === 'list';
    $('x-names-box').hidden = !list;
    document.querySelectorAll('.src').forEach(function (l) { l.classList.toggle('on', l.querySelector('input').checked); });
  }

  function lines(id) { return $(id).value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(String); }

  function start() {
    $('dash').hidden = false;
    loadNames();
    setInterval(loadNames, 60000);
    poll();
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('stop-btn').onclick = stopDraw;
    $('lw-go').onclick = function () { var nx = nextGift(); if (nx) startDraw(nx.id); };
    ['t-spin', 't-winner', 't-sms', 't-autonext'].forEach(function (id) {
      $(id).addEventListener('input', function () { timingDirty = true; $('t-save').hidden = false; });
    });
    $('t-save').onclick = function () {
      var b = this; b.disabled = true;
      call('drawSettings', { spinSec: $('t-spin').value, winnerSec: $('t-winner').value, smsMin: $('t-sms').value, autoNextSec: $('t-autonext').value })
        .then(function () { timingDirty = false; b.hidden = true; render(); toast('הזמנים נשמרו'); })
        .catch(fail).finally(function () { b.disabled = false; });
    };
    $('lw-next').onclick = function () { call('drawMode', { mode: 'board' }).catch(fail); };
    $('lw-redo').onclick = function () {
      var g = findGift(state.giftId);
      if (!g || !window.confirm('לבטל את הזכייה של ' + (g.winnerName || '') + ' ולהגריל שוב את "' + g.name + '"?')) return;
      call('giftReset', { id: g.id }).then(function () { return call('drawStart', { id: g.id }); }).catch(fail);
    };
    $('gift-add').addEventListener('submit', function (e) {
      e.preventDefault();
      call('giftSave', { name: $('g-name').value, details: $('g-details').value })
        .then(function () { $('gift-add').reset(); toast('המתנה נוספה'); }).catch(fail);
    });
    $('x-names').addEventListener('input', function () {
      var n = lines('x-names').length;
      $('x-count').textContent = n + ' שמות';
    });
    document.querySelectorAll('input[name="x-src"]').forEach(function (r) { r.addEventListener('change', syncSrc); });
    $('extra-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var useList = document.querySelector('input[name="x-src"]:checked').value === 'list';
      var names = useList ? lines('x-names') : [];
      if (useList && names.length < 2) return toast('יש להדביק לפחות 2 שמות (או לבחור "מכל כרטיסי ההגרלה").', true);
      var giftsList = lines('x-gifts');
      if (!giftsList.length) return toast('יש להזין לפחות מתנה אחת.', true);
      call('extraCreate', { title: $('x-title').value, gifts: giftsList, names: names, note: $('x-note').value, link: $('x-link').value })
        .then(function () { $('extra-form').reset(); syncSrc(); $('x-count').textContent = ''; $('extra-card').open = false; toast('ההגרלה הנוספת נוצרה — היא מופיעה ברשימה'); })
        .catch(fail);
    });
    HG.bindLogin(start);
  });
})();
