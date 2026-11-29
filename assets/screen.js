/* מסך ההגרלה: ברוכים הבאים + שמות רצים, ובזמן הגרלה — ענן שמות, עצירה וחשיפת הזוכה */
(function () {
  'use strict';
  var $ = HG.$, esc = HG.esc;
  var POLL_MS = 1500;

  var st = { mode: null, v: -1, giftId: null };
  var gifts = [], giftsKey = '';
  var participants = [], knownWinners = null;
  var sawSpin = {};          // giftId → המסך הזה ראה את הערבוב (כדי להציג האטה דרמטית)
  var revealing = false;
  var hideWin = null;        // מתנה שמגרילים/חושפים עכשיו — הזוכה שלה לא מוצג ברשימה עד סוף החשיפה

  /* ---------------- התאמת הבמה למסך ---------------- */
  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    $('stage').style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }

  /* ---------------- קרני אור: מצוירות פעם אחת לתמונה ומסתובבות (חסכוני במעבד) ---------------- */
  function rayImage(size, wedge, gap, color, fade) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d'), r = size / 2;
    x.translate(r, r);
    x.fillStyle = color;
    for (var a = 0; a < 360; a += wedge + gap) {
      x.beginPath(); x.moveTo(0, 0);
      x.arc(0, 0, r, a * Math.PI / 180, (a + wedge) * Math.PI / 180);
      x.closePath(); x.fill();
    }
    x.globalCompositeOperation = 'destination-in';
    var g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(fade, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(-r, -r, size, size);
    return 'url(' + c.toDataURL('image/png') + ')';
  }
  function initRays() {
    document.querySelector('.rays').style.backgroundImage = rayImage(800, 4, 11, 'rgba(246,221,153,.55)', .95);
    document.querySelector('.burst').style.backgroundImage = rayImage(900, 6, 12, 'rgba(255,228,140,.7)', .6);
  }

  /* ---------------- ניצוצות ברקע ---------------- */
  var spark = [];
  function initSparkles() {
    for (var i = 0; i < 70; i++) spark.push({ x: Math.random() * 1920, y: Math.random() * 1000, r: Math.random() * 2.2 + .6, p: Math.random() * 6.3, s: Math.random() * 1.5 + .5 });
  }
  function drawSparkles(t) {
    var c = $('sparkles').getContext('2d');
    c.clearRect(0, 0, 1920, 1080);
    spark.forEach(function (d) {
      var a = (Math.sin(t / 1000 * d.s + d.p) + 1) / 2;
      c.globalAlpha = a * .8;
      c.fillStyle = '#ffe8a8';
      c.beginPath(); c.arc(d.x, d.y, d.r * (0.6 + a * .6), 0, 6.283); c.fill();
    });
    c.globalAlpha = 1;
  }

  /* ---------------- שקופיות ברוכים הבאים ---------------- */
  var slideIdx = 0, slideTimer = null;
  function nextSlide() {
    var all = Array.prototype.slice.call(document.querySelectorAll('.slide'));
    var avail = all.filter(function (s) {
      var k = s.dataset.slide;
      if (k === 'winners') return gifts.some(function (g) { return g.winnerName; });
      if (k === 'notes') return gifts.some(function (g) { return g.extra && g.note; });
      if (k === 'gifts') return gifts.some(function (g) { return !g.extra; });
      return true;
    });
    slideIdx = (slideIdx + 1) % avail.length;
    all.forEach(function (s) { s.classList.toggle('on', s === avail[slideIdx]); });
  }
  function renderWelcomeLists() {
    var plan = gifts.filter(function (g) { return !g.extra; }).slice(0, 5);
    $('w-gifts').innerHTML = plan.map(function (g, i) {
      return '<li><i>' + (i + 1) + '</i><div>' + esc(g.name) + (g.details ? '<small>' + esc(g.details) + '</small>' : '') + '</div></li>';
    }).join('');
    var seenNote = {};
    $('w-notes').innerHTML = gifts.filter(function (g) { if (!g.extra || !g.note || seenNote[g.extra]) return false; seenNote[g.extra] = 1; return true; }).slice(0, 3).map(function (g) {
      return '<div class="note-card"><b>' + esc(g.extra) + '</b><span>' + esc(g.note) + '</span></div>';
    }).join('');
    var won = gifts.filter(function (g) { return g.winnerName && g.id !== hideWin; }).sort(function (a, b) { return b.wonAt - a.wonAt; }).slice(0, 7);
    $('w-winners').innerHTML = won.map(function (g) {
      return '<li><b>' + esc(g.winnerName) + '</b><span>' + esc(g.name) + (g.extra ? ' • ' + esc(g.extra) : '') + '</span></li>';
    }).join('');
  }

  /* ---------------- לוח המתנות והזוכים ---------------- */
  function renderPanel() {
    var fresh = [];
    var winnersNow = {};
    function won(g) { return g.winnerName && g.id !== hideWin; }
    gifts.forEach(function (g) { if (won(g)) winnersNow[g.id] = g.winnerName + '|' + g.winnerNum; });
    if (knownWinners) Object.keys(winnersNow).forEach(function (id) { if (knownWinners[id] !== winnersNow[id]) fresh.push(id); });
    knownWinners = winnersNow;

    $('panel').innerHTML = HG.groups(gifts).map(function (grp) {
      return '<div class="pgroup">' + (grp.extra ? '<h3><em>הגרלה נוספת</em>' + esc(grp.title) + '</h3>' + (grp.items[0].note ? '<div class="pnote">📢 ' + esc(grp.items[0].note) + '</div>' : '') : '<h3>ההגרלה הגדולה</h3>') +
        grp.items.map(function (g, i) {
          var w = won(g);
          var cls = 'pitem' + (w ? ' won' : '') + (st.giftId === g.id && st.mode !== 'board' ? ' cur' : '') + (fresh.indexOf(g.id) > -1 ? ' fresh' : '');
          return '<div class="' + cls + '" data-id="' + esc(g.id) + '"><div class="n">' + (w ? '★' : (i + 1)) + '</div><div class="g"><b>' + esc(g.name) + '</b>' +
            (g.details ? '<small>' + esc(g.details) + '</small>' : '') +
            (w ? '<span class="w">' + esc(g.winnerName) + (g.winnerNum ? '<i>כרטיס #' + esc(g.winnerNum) + '</i>' : '') + '</span>' :
              (st.giftId === g.id && (st.mode === 'spinning' || g.id === hideWin) ? '<span class="wait">מגרילים עכשיו…</span>' : '')) + '</div></div>';
        }).join('') + '</div>';
    }).join('');

    var focus = document.querySelector('.pitem.cur') || (fresh.length && document.querySelector('.pitem[data-id="' + fresh[0] + '"]'));
    if (!focus && st.mode === 'board') focus = document.querySelector('.pitem:not(.won)');
    if (focus) {
      var list = $('panel');
      list.scrollTo({ top: Math.max(0, focus.offsetTop - list.clientHeight / 2 + focus.offsetHeight / 2), behavior: 'smooth' });
    }
  }

  /* ---------------- ענן השמות ---------------- */
  var chips = [], omega = .12, omegaTarget = .12, cloudPoolKey = '';
  function poolFor(g) {
    if (g && g.pool && g.pool.length) return g.pool.slice();
    return participants.map(function (p) { return p.t; });
  }
  function buildCloud(names) {
    var key = names.length + ':' + names.slice(0, 5).join(',');
    if (key === cloudPoolKey && chips.length) return;
    cloudPoolKey = key;
    var cloud = $('cloud');
    cloud.innerHTML = '';
    chips = [];
    var pick = HG.shuffle(names).slice(0, 84);
    if (!pick.length) pick = ['חג הגאולה', 'י"ט כסלו', 'מרכז חב"ד עפולה'];
    while (pick.length < 24) pick = pick.concat(pick);
    pick.forEach(function (n, i) {
      var el = document.createElement('div');
      el.className = 'chip' + (i % 7 === 0 ? ' g' : '');
      el.textContent = n;
      cloud.appendChild(el);
      var ring = i % 4;
      chips.push({ el: el, a: (i / pick.length) * 6.283 * 3 + Math.random() * .6, rf: .42 + ring * .19 + Math.random() * .05, dy: (Math.random() - .5) * 150, w: 0 });
    });
    chips.forEach(function (c) { c.w = c.el.offsetWidth; });
  }
  function drawCloud(dt) {
    omega += (omegaTarget - omega) * Math.min(1, dt * 1.8);
    var cx = 620, cy = 330, RX = 560, RY = 230;
    chips.forEach(function (c) {
      c.a += omega * dt * (1.15 - c.rf * .3);
      var s = Math.sin(c.a), depth = (s + 1) / 2;
      var x = cx + Math.cos(c.a) * RX * c.rf - c.w / 2;
      var y = cy + s * RY * c.rf + c.dy * (.6 + depth * .4) - 22;
      var sc = .62 + depth * .55;
      c.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
      c.el.style.opacity = (.3 + depth * .7).toFixed(2);
      c.el.style.zIndex = (depth * 100) | 0;
    });
  }

  /* ---------------- תצוגת שם מתחלף (סלוט) ---------------- */
  var slotTimer = null, slotNames = [];
  function slotSpin(names) {
    slotNames = names.length ? names : ['…'];
    $('slot').hidden = false;
    clearTimeout(slotTimer);
    (function loop() {
      $('slot-name').textContent = slotNames[Math.floor(Math.random() * slotNames.length)];
      slotTimer = setTimeout(loop, 75);
    })();
  }
  function slotLand(winner, done) {
    clearTimeout(slotTimer);
    var delay = 75;
    (function step() {
      delay *= 1.13;
      if (delay > 560) { $('slot-name').textContent = winner; setTimeout(done, 650); return; }
      $('slot-name').textContent = slotNames[Math.floor(Math.random() * slotNames.length)];
      slotTimer = setTimeout(step, delay);
    })();
  }
  function slotHide() { clearTimeout(slotTimer); $('slot').hidden = true; }

  /* ---------------- חשיפת הזוכה ---------------- */
  function showReveal(g, w, withConfetti) {
    $('rv-gift').textContent = (g.extra ? g.extra + ' • ' : 'הזוכה ב') + g.name;
    $('rv-name').textContent = w.t;
    $('rv-num').textContent = w.n ? 'כרטיס #' + w.n : '';
    var b = $('rv-name');
    b.style.fontSize = '';
    $('reveal').hidden = false;
    // התאמת גודל לשם ארוך
    var size = 128;
    while (b.scrollWidth > 900 && size > 60) { size -= 6; b.style.fontSize = size + 'px'; }
    $('cloud').style.opacity = '.12';
    slotHide();
    $('pill').textContent = '';
    if (withConfetti) confetti();
  }
  function hideReveal() { $('reveal').hidden = true; $('cloud').style.opacity = ''; }

  /* ---------------- קונפטי ---------------- */
  var conf = [], confUntil = 0;
  function confetti() {
    var colors = ['#f6dd99', '#d4a64a', '#ffffff', '#9c1a2c', '#ffd34d', '#1d3d8f'];
    for (var i = 0; i < 260; i++) {
      conf.push({ x: 960 + (Math.random() - .5) * 400, y: 420 + (Math.random() - .5) * 120, vx: (Math.random() - .5) * 1500, vy: -Math.random() * 1300 - 300,
        r: Math.random() * 6.28, vr: (Math.random() - .5) * 12, w: Math.random() * 14 + 8, h: Math.random() * 8 + 6, c: colors[i % colors.length] });
    }
    confUntil = performance.now() + 7000;
  }
  function drawConfetti(dt, t) {
    var c = $('confetti').getContext('2d');
    c.clearRect(0, 0, 1920, 1080);
    if (!conf.length) return;
    conf.forEach(function (p) {
      p.vy += 1500 * dt; p.vx *= (1 - dt * .9); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      if (p.vy > 260) p.vy = 260 + Math.sin(t / 300 + p.r) * 40;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r))); c.restore();
    });
    conf = conf.filter(function (p) { return p.y < 1120; });
    if (t > confUntil && !conf.length) c.clearRect(0, 0, 1920, 1080);
  }

  /* ---------------- שמות רצים (שני פסים) ---------------- */
  // כל פס מציג "חלון" של עד 80 שמות בכל סיבוב ועובר לחלון הבא — קל גם עם אלפי משתתפים.
  // פס עליון: שמות של הגרלה נוספת עם רשימה משלה (אם יש). פס תחתון: כל משתתפי ההגרלה.
  var TK_WINDOW = 80;
  function makeTicker(moveEl, getSource) {
    var t = { x: 0, w: 0, pos: 0, ready: false, srcKey: '' };
    t.fill = function () {
      var src = getSource();
      if (!src) { t.ready = false; moveEl.innerHTML = ''; return; }
      if (src.key !== t.srcKey) { t.srcKey = src.key; t.pos = 0; }
      var names = src.names, chunk = [];
      if (names.length <= TK_WINDOW) chunk = names;
      else { for (var i = 0; i < TK_WINDOW; i++) chunk.push(names[(t.pos + i) % names.length]); t.pos = (t.pos + TK_WINDOW) % names.length; }
      var base = '<span><em>✦</em> ' + esc(src.head) + '</span>' + chunk.map(function (n) { return '<span>• ' + esc(n) + '</span>'; }).join('');
      var html = base, guard = 0;
      moveEl.innerHTML = html;
      var trackW = moveEl.parentNode.clientWidth || 1500;
      while (moveEl.scrollWidth < trackW && guard++ < 30) { html += base; moveEl.innerHTML = html; }
      t.w = moveEl.scrollWidth;
      moveEl.innerHTML = html + html;
      t.x = 0; t.ready = true;
    };
    t.step = function (dt) {
      if (!t.ready || !t.w) return;
      t.x += 95 * dt;
      if (t.x >= t.w) t.fill(); // הסיבוב הבא (חלון השמות הבא / הגרלה נוספת אחרת)
      moveEl.style.transform = 'translateX(' + t.x.toFixed(1) + 'px)';
    };
    return t;
  }

  function uniq(arr) { var seen = {}, out = []; arr.forEach(function (n) { if (n && !seen[n]) { seen[n] = 1; out.push(n); } }); return out; }

  var mainNames = [];
  var tkMain, tkExtra, extraTurn = 0;
  // מקורות לפס העליון: כל רשימת שמות של מתנה בהגרלה נוספת (מתנות עם אותה רשימה — מקור אחד).
  // פס אחד בלבד שמתחלף בין הרשימות בכל סיבוב; בזמן הגרלה — הרשימה של המתנה שמגרילים.
  function extraSources() {
    var map = {}, out = [];
    gifts.forEach(function (g) {
      if (!g.extra || !g.pool || !g.pool.length) return;
      var key = g.extra + '|' + JSON.stringify(g.pool) + '|' + (g.note || '');
      if (!map[key]) { map[key] = { key: key, title: g.extra, note: g.note || '', gifts: [], pool: g.pool, open: false, ids: [] }; out.push(map[key]); }
      map[key].gifts.push(g.name); map[key].ids.push(g.id);
      if (!g.winnerName) map[key].open = true;
    });
    var open = out.filter(function (x) { return x.open; });
    return open.length ? open : out;
  }
  function pickExtra() {
    var list = extraSources();
    if (!list.length) return null;
    var cur = findGift(st.giftId);
    var src = cur ? list.filter(function (x) { return x.ids.indexOf(cur.id) > -1; })[0] : null;
    if (!src) { src = list[extraTurn % list.length]; extraTurn++; }
    var label = src.title + ' • ' + src.gifts.join(' / ');
    return { key: src.key, head: src.note ? '📢 ' + src.note : label, names: uniq(src.pool), title: label, count: src.pool.length, srcKey: src.key };
  }
  var extraShown = null;
  function syncExtraTicker() {
    var has = extraSources().length > 0;
    document.body.classList.toggle('two-tk', has);
    $('tk2-bar').hidden = !has;
    if (has) {
      // אם רשימת השמות של ההגרלה המוצגת השתנתה (עריכה) — מרעננים את הפס מיד
      var cur = extraShown && extraSources().filter(function (x) { return x.key === extraShown.srcKey; })[0];
      if (!tkExtra.ready || !cur) tkExtra.fill();
    }
    if (!has) tkExtra.ready = false;
  }
  function buildTicker() {
    mainNames = uniq(participants.map(function (p) { return p.t; }));
    $('count').textContent = participants.length.toLocaleString('he-IL');
    if (!tkMain.ready) tkMain.fill();
  }
  function initTickers() {
    tkMain = makeTicker($('tk'), function () {
      return mainNames.length ? { key: 'main', head: 'חג הגאולה י"ט-כ\' כסלו', names: mainNames } : null;
    });
    tkExtra = makeTicker($('tk2'), function () {
      extraShown = pickExtra();
      if (extraShown) { $('tk2-title').textContent = extraShown.title; $('tk2-count').textContent = extraShown.count; }
      return extraShown;
    });
  }
  function drawTicker(dt) { tkMain.step(dt); tkExtra.step(dt); }

  /* ---------------- לולאת אנימציה ---------------- */
  var lastT = performance.now();
  var perf = { start: 0, frames: 0, done: false };
  function checkPerf(t) {
    // אחרי 5 שניות: אם הקצב נמוך מ-35 פריימים לשנייה — עוברים למצב חסכוני (רקע סטטי)
    if (perf.done) return;
    if (!perf.start) { perf.start = t; return; }
    perf.frames++;
    if (t - perf.start > 5000) {
      perf.done = true;
      var fps = perf.frames * 1000 / (t - perf.start);
      if (fps < 35 || /[?&]lite/.test(location.search)) document.body.classList.add('lite');
    }
  }
  function frame(t) {
    var dt = Math.min(.05, (t - lastT) / 1000);
    lastT = t;
    checkPerf(t);
    if (!document.body.classList.contains('lite')) drawSparkles(t);
    if (!$('board').hidden) drawCloud(dt);
    drawTicker(dt);
    drawConfetti(dt, t);
    requestAnimationFrame(frame);
  }

  /* ---------------- סנכרון מול השרת ---------------- */
  function findGift(id) { for (var i = 0; i < gifts.length; i++) if (gifts[i].id === id) return gifts[i]; return null; }

  function applyState(s) {
    var changed = s.v !== st.v;
    var prev = st;
    st = s;
    if (!changed) return;

    if (s.mode === 'idle') {
      hideWin = null;
      $('welcome').hidden = false; $('board').hidden = true;
      hideReveal(); slotHide();
      return;
    }
    $('welcome').hidden = true; $('board').hidden = false;
    var g = findGift(s.giftId);

    if (s.mode === 'board' || !g) {
      revealing = false;
      hideWin = null;
      hideReveal(); slotHide();
      var next = gifts.filter(function (x) { return !x.winnerName; })[0];
      $('now-k').textContent = next ? 'המתנה הבאה' : 'ההגרלה הסתיימה';
      $('now-gift').textContent = next ? next.name : 'מזל טוב לכל הזוכים!';
      $('now-d').textContent = next ? (next.extra ? 'הגרלה נוספת • ' + next.extra : next.details) : '';
      buildCloud(poolFor(next));
      omegaTarget = .12;
      $('cloud').classList.remove('spin');
      $('pill').textContent = '';
      return;
    }

    $('now-k').textContent = g.extra ? 'הגרלה נוספת • ' + g.extra : 'מגרילים כעת';
    $('now-gift').textContent = g.name;
    $('now-d').textContent = g.details || '';

    if (s.mode === 'spinning') {
      revealing = false;
      hideWin = g.id;
      hideReveal();
      sawSpin[g.id] = true;
      if (g.extra && g.pool && g.pool.length && (!extraShown || extraShown.srcKey !== g.extra + '|' + JSON.stringify(g.pool) + '|' + (g.note || ''))) tkExtra.fill();
      var names = poolFor(g);
      buildCloud(names);
      omegaTarget = 2.8;
      $('cloud').classList.add('spin');
      slotSpin(names);
      $('pill').textContent = 'מערבבים… מי יזכה?';
      $('pill').className = 'status-pill blink';
      return;
    }

    if (s.mode === 'result' && s.winner) {
      var w = s.winner;
      if (sawSpin[g.id] && prev.mode === 'spinning' && prev.giftId === g.id) {
        revealing = true;
        hideWin = g.id;
        $('pill').textContent = 'בוחרים…';
        omegaTarget = .5;
        slotLand(w.t, function () {
          revealing = false;
          if (st.v === s.v) {
            $('cloud').classList.remove('spin'); showReveal(g, w, true);
            hideWin = null; renderPanel(); renderWelcomeLists(); // רק עכשיו הזוכה נכנס לרשימה
          }
        });
      } else {
        hideWin = null;
        $('cloud').classList.remove('spin');
        showReveal(g, w, false);
      }
    }
  }

  function poll() {
    HG.api('screenData').then(function (res) {
      document.body.classList.toggle('hide-count', !!(res.settings && res.settings.showCount === false));
      var hideNames = !!(res.settings && res.settings.showNames === false);
      var wasHidden = document.body.classList.contains('hide-names');
      document.body.classList.toggle('hide-names', hideNames);
      if (wasHidden && !hideNames) { tkMain.fill(); if (extraSources().length) tkExtra.fill(); } // מדידה מחדש אחרי שהפסים חוזרים
      var key = JSON.stringify(res.gifts);
      var giftsChanged = key !== giftsKey;
      gifts = res.gifts;
      giftsKey = key;
      var before = st.v;
      applyState(res.state);
      // הזוכה החדש נכנס לרשימה רק אחרי החשיפה
      if (giftsChanged) syncExtraTicker();
      if (giftsChanged || before !== st.v) {
        renderPanel(); renderWelcomeLists();
      }
    }).catch(function () {}).finally(function () { setTimeout(poll, POLL_MS); });
  }

  function loadNames() {
    HG.api('screenNames').then(function (res) {
      participants = (res.names || []).map(function (t) { return { t: t }; });
      buildTicker();
      if (!$('board').hidden && st.mode === 'board') {
        var next = gifts.filter(function (x) { return !x.winnerName; })[0];
        buildCloud(poolFor(next));
      }
    }).catch(function () {}).finally(function () { setTimeout(loadNames, 60000); });
  }

  function keepAwake() {
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {}
  }

  function start() {
    keepAwake();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) keepAwake(); });
    loadNames();
    poll();
  }

  function toggleFs() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    fit();
    window.addEventListener('resize', fit);
    initRays();
    initTickers();
    initSparkles();
    slideTimer = setInterval(nextSlide, 9000);
    requestAnimationFrame(frame);
    $('fs').onclick = toggleFs;
    $('stage').addEventListener('dblclick', toggleFs);
    start(); // מסך לקהל — בלי סיסמה
  });
})();
