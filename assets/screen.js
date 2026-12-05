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
  var hideWin = null;
  var clockOff = 0, scfg = { winnerSec: 120, autoNext: false, autoNextSec: 20 }, phase = '';
  function sNow() { return Date.now() + clockOff; }
  function nextGift() { return gifts.filter(function (x) { return !x.winnerName; })[0] || null; }
  function lastWon() {
    return gifts.filter(function (x) { return x.winnerName && x.id !== hideWin; })
      .sort(function (a, b) { return (b.wonAt || 0) - (a.wonAt || 0); })[0] || null;
  }
  /* פס קטן בתחתית: "ההגרלה הבאה" (כשהזוכה מוצג) או "ההגרלה הקודמת" (כשההגרלה הבאה במרכז) */
  function setMini(kind, g, winner) {
    var on = !!g;
    $('mini').hidden = !on;
    $('board').classList.toggle('has-mini', on);
    if (!on) return;
    $('mini-k').textContent = kind === 'next' ? 'ההגרלה הבאה' : 'ההגרלה הקודמת';
    $('mini-t').textContent = (g.extra ? g.extra + ' • ' : '') + g.name;
    $('mini-w').textContent = kind === 'prev' && winner ? '🏆 ' + winner : '';
  }
  /* ההגרלה הבאה בגדול, הכרטיסים לא זזים עד שההגרלה מתחילה בפועל */
  function showNext(next) {
    hideReveal(); slotHide();
    $('board').classList.add('waiting');
    $('now-k').textContent = next ? (next.extra ? 'ההגרלה הבאה • ' + next.extra : 'ההגרלה הבאה') : 'ההגרלה הסתיימה';
    $('now-gift').textContent = next ? next.name : 'מזל טוב לכל הזוכים!';
    $('now-d').textContent = next ? (next.details || '') : '';
    buildCloud(poolFor(next));
    omega = 0; omegaTarget = 0;
    $('cloud').classList.remove('spin');
    $('pill').textContent = ''; $('pill').className = 'status-pill';
    var prev = lastWon();
    setMini('prev', prev, prev && prev.winnerName);
  }
  /* בדיקה כל חצי שנייה: ספירה לאחור, ומעבר מהזוכה להגרלה הבאה אחרי X שניות */
  function phaseTick() {
    if ($('board').hidden || finalOn) return;
    var now = sNow();
    if (st.mode === 'spinning' && st.stopAt && !revealing) {
      var left = Math.ceil((st.stopAt - now) / 1000);
      $('pill').textContent = left > 0 ? 'מערבבים… ' + left : 'בוחרים…';
      return;
    }
    if (st.mode === 'result' && st.winner && !revealing && st.at) {
      var next = nextGift();
      if (now - st.at >= scfg.winnerSec * 1000 && next) {
        if (phase !== 'next') { phase = 'next'; showNext(next); }
      } else if (phase !== 'win') {
        phase = 'win';
        setMini('next', next);
      }
      if (phase === 'next' && scfg.autoNext && next) {
        var l2 = Math.ceil((st.at + (scfg.winnerSec + scfg.autoNextSec) * 1000 - now) / 1000);
        $('pill').textContent = l2 > 0 ? 'ההגרלה מתחילה בעוד ' + l2 + ' שניות' : 'מתחילים…';
        $('pill').className = 'status-pill';
      }
    }
  }        // מתנה שמגרילים/חושפים עכשיו — הזוכה שלה לא מוצג ברשימה עד סוף החשיפה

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
      if (k === 'about') return gifts.some(function (g) { return g.extra; });
      if (k === 'event') return gifts.some(function (g) { return !g.extra; });
      return true;
    });
    slideIdx = (slideIdx + 1) % avail.length;
    var cur = avail[slideIdx];
    all.forEach(function (s) { s.classList.toggle('on', s === cur); });
    // בשקופיות רחבות — מסתירים את התמונות בצדדים כדי לתת מקום
    var k = cur && cur.dataset.slide;
    $('welcome').classList.toggle('wide', k === 'event' || k === 'about');
    clearTimeout(slideTimer);
    slideTimer = setTimeout(nextSlide, (Number(cur && cur.dataset.dur) || 9) * 1000);
  }

  function renderWelcomeLists() {
    renderPromos();
    var won = gifts.filter(function (g) { return g.winnerName && g.id !== hideWin; }).sort(function (a, b) { return b.wonAt - a.wonAt; }).slice(0, 7);
    $('w-winners').innerHTML = won.map(function (g) {
      return '<li><b>' + esc(g.winnerName) + '</b><span>' + esc(g.name) + (g.extra ? ' • ' + esc(g.extra) : '') + '</span></li>';
    }).join('');
  }

  /* ---------------- ברקוד מקישור ---------------- */
  function qrSvg(text) {
    try { var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { return ''; }
  }
  // קישור נדרים פלוס ארוך (matara.pro/...mosad=1234) → nedar.im/1234; אחרת מקצרים לתצוגה
  function nedarimId(l) { var m = String(l || '').match(/matara\.pro\/nedarimplus\/[^?]*\?(?:[^#]*&)?mosad=(\d+)/i); return m ? m[1] : ''; }
  function qrLink(l) { var id = nedarimId(l); return id ? 'https://nedar.im/' + id : l; }
  function shortLink(l) {
    var id = nedarimId(l);
    if (id) return 'nedar.im/' + id;
    var s = String(l || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
    return s.length > 30 ? s.slice(0, 28) + '…' : s;
  }

  /* ---------------- פרסומונים: ריבוע לכל קבוצת הגרלות (עד 3 בכל שקופית) ---------------- */
  var promoKey = '';
  function promoCard(grp) {
    var items = grp.items.slice(0, 5).map(function (g) {
      var w = g.winnerName && g.id !== hideWin;
      return '<li' + (w ? ' class="done"' : '') + '><i>' + (w ? '★' : '🎁') + '</i><div>' + esc(g.name) +
        (w ? '<small>זכה/תה: ' + esc(g.winnerName) + '</small>' : (g.details ? '<small>' + esc(g.details) + '</small>' : '')) + '</div></li>';
    }).join('') + (grp.items.length > 5 ? '<li><i>…</i><div>ועוד ' + (grp.items.length - 5) + ' מתנות</div></li>' : '');
    if (!grp.extra) {
      return '<div class="promo-card main"><span class="pc-k">ההגרלה הגדולה</span><h3>הגרלת הענק</h3><ul>' + items + '</ul>' +
        '<div class="pc-note"><div>🎟️ כרטיס הגרלה 25 ₪ — באתר ובכניסה לאולם</div></div></div>';
    }
    var note = grp.items[0].note, link = grp.items[0].link;
    return '<div class="promo-card"><span class="pc-k">הגרלה נוספת</span><h3>' + esc(grp.title) + '</h3><ul>' + items + '</ul>' +
      ((note || link) ? '<div class="pc-note">' + (note ? '<div>📢 ' + esc(note) + '</div>' : '') +
        (link ? '<div class="pc-qr"><span class="q">' + qrSvg(qrLink(link)) + '</span><span class="t"><b>סרקו להצטרפות</b><i dir="ltr">' + esc(shortLink(link)) + '</i></span></div>' : '') + '</div>' : '') + '</div>';
  }
  function renderPromos() {
    var groups = HG.groups(gifts);
    var key = JSON.stringify(groups.map(function (g) { return [g.title, g.items.map(function (x) { return [x.name, x.details, x.note, x.link, x.id === hideWin ? '' : x.winnerName]; })]; }));
    if (key === promoKey) return;
    promoKey = key;
    var main = groups.filter(function (g) { return !g.extra; })[0];
    $('event-card').innerHTML = main ? promoCard(main).replace(/^<div class="promo-card main">|<\/div>$/g, '') : '';
    // פירוט ההגרלות של המוסדות (שמאל השקופית)
    $('about-draws').innerHTML = groups.filter(function (g) { return g.extra; }).map(function (g) {
      var note = g.items[0].note, link = g.items[0].link;
      return '<div class="ad-card"><span class="pc-k">הגרלה נוספת</span><h3>' + esc(g.title) + '</h3><ul>' +
        g.items.map(function (x) {
          var w = x.winnerName && x.id !== hideWin;
          return '<li' + (w ? ' class="done"' : '') + '><i>' + (w ? '★' : '🎁') + '</i><div>' + esc(x.name) +
            (w ? '<small>זכה/תה: ' + esc(x.winnerName) + '</small>' : (x.details ? '<small>' + esc(x.details) + '</small>' : '')) + '</div></li>';
        }).join('') + '</ul>' +
        (note ? '<div class="ad-note">📢 ' + esc(note) + '</div>' : '') +
        (link ? '<div class="pc-qr"><span class="q">' + qrSvg(qrLink(link)) + '</span><span class="t"><b>סרקו להצטרפות</b><i dir="ltr">' + esc(shortLink(link)) + '</i></span></div>' : '') +
        '</div>';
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
      return '<div class="pgroup">' + (grp.extra ? '<h3><em>הגרלה נוספת</em>' + esc(grp.title) + '</h3>' + (grp.items[0].note ? '<div class="pnote">📢 ' + esc(grp.items[0].note) + '</div>' : '') +
        (grp.items[0].link ? '<div class="plink"><span class="q">' + qrSvg(qrLink(grp.items[0].link)) + '</span><span><b>סרקו להצטרפות</b><i dir="ltr">' + esc(shortLink(grp.items[0].link)) + '</i></span></div>' : '') : '<h3>ההגרלה הגדולה</h3>') +
        grp.items.map(function (g, i) {
          var w = won(g);
          var cls = 'pitem' + (w ? ' won' : '') + (st.giftId === g.id && st.mode !== 'board' ? ' cur' : '') + (fresh.indexOf(g.id) > -1 ? ' fresh' : '');
          return '<div class="' + cls + '" data-id="' + esc(g.id) + '"><div class="n">' + (w ? '★' : (g.order || i + 1)) + '</div><div class="g"><b>' + esc(g.name) + '</b>' +
            (g.details ? '<small>' + esc(g.details) + '</small>' : '') +
            (w ? '<span class="w">' + esc(g.winnerName) + (g.winnerNum ? '<i>כרטיס #' + esc(g.winnerNum) + '</i>' : '') + '</span>' :
              (st.giftId === g.id && (st.mode === 'spinning' || g.id === hideWin) ? '<span class="wait">מגרילים עכשיו…</span>' : '')) + '</div></div>';
        }).join('') + '</div>';
    }).join('');

    panelFocusUntil = 0;
    var focus = document.querySelector('.pitem.cur') || (fresh.length && document.querySelector('.pitem[data-id="' + fresh[0] + '"]'));
    if (!focus && st.mode === 'board') focus = document.querySelector('.pitem:not(.won)');
    if (focus) {
      var list = $('panel');
      list.scrollTo({ top: Math.max(0, focus.offsetTop - list.clientHeight / 2 + focus.offsetHeight / 2), behavior: 'smooth' });
      panelFocusUntil = performance.now() + (document.querySelector('.pitem.cur') ? 1e9 : 8000);
    }
  }

  /* גלילה אוטומטית של רשימת המתנות כשהיא ארוכה מהמסגרת: יורדת לאט, נחה, וחוזרת למעלה */
  var panelFocusUntil = 0, pscroll = { y: 0, dir: 1, pause: 3 };
  function drawPanelScroll(dt, t) {
    var list = $('panel');
    if (!list || $('board').hidden) return;
    if (document.querySelector('.pitem.cur') || t < panelFocusUntil) { pscroll.y = list.scrollTop; pscroll.pause = 2; return; }
    var max = list.scrollHeight - list.clientHeight;
    if (max <= 4) return;
    if (pscroll.pause > 0) { pscroll.pause -= dt; return; }
    pscroll.y += pscroll.dir * 40 * dt;
    if (pscroll.y >= max) { pscroll.y = max; pscroll.dir = -1; pscroll.pause = 3; }
    if (pscroll.y <= 0) { pscroll.y = 0; pscroll.dir = 1; pscroll.pause = 4; }
    list.scrollTop = pscroll.y;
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
    var colors = ['#f1cf7e', '#c9952e', '#fffaf0', '#7a4f12', '#e9b85a', '#a5741f'];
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

  /* ---------------- שמות רצים ---------------- */
  // פס עליון: כל משתתפי ההגרלה הגדולה. פס אמצעי ופס תחתון: רשימות של הגרלות נוספות —
  // כל פס מתחלף בין הרשימות בכל סיבוב (בלי להציג את אותה רשימה בשני הפסים). בזמן הגרלה — הפס האמצעי מראה את הרשימה שמגרילים.
  // כל פס מציג "חלון" של עד 80 שמות בכל סיבוב ועובר לחלון הבא — קל גם עם אלפי משתתפים.
  var TK_WINDOW = 80;
  function makeTicker(moveEl, getSource) {
    var t = { x: 0, w: 0, pos: 0, ready: false, srcKey: '', src: null };
    t.fill = function () {
      var src = getSource(t);
      t.src = src;
      if (!src) { t.ready = false; t.srcKey = ''; moveEl.innerHTML = ''; return; }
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
      if (t.ready && !t.w && moveEl.offsetParent && !(t.retry > 0)) { t.retry = 60; t.fill(); return; } // נמדד כשהיה מוסתר — מודדים מחדש
      if (t.retry > 0) t.retry--;
      if (!t.ready || !t.w) return;
      t.x += 95 * dt;
      if (t.x >= t.w) t.fill(); // הסיבוב הבא (חלון השמות הבא / רשימה אחרת)
      moveEl.style.transform = 'translateX(' + t.x.toFixed(1) + 'px)';
    };
    return t;
  }

  function uniq(arr) { var seen = {}, out = []; arr.forEach(function (n) { if (n && !seen[n]) { seen[n] = 1; out.push(n); } }); return out; }

  var mainNames = [];
  var tkMain, tkA, tkB, extraTurn = 0;

  // מקורות לפסים התחתונים: כל רשימת שמות של מתנה בהגרלה נוספת (מתנות עם אותה רשימה — מקור אחד)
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
  function asTickerSrc(src) {
    var label = src.title + ' • ' + src.gifts.join(' / ');
    return { key: src.key, head: label, names: uniq(src.pool), title: label, count: src.pool.length };
  }
  function pickFor(bar) {
    var list = extraSources();
    if (!list.length) return null;
    var other = bar === tkA ? tkB : tkA;
    var otherKey = other && other.ready ? other.srcKey : '';
    if (bar === tkA) {
      var cur = findGift(st.giftId);
      var curSrc = cur && (st.mode === 'spinning' || st.mode === 'result') ? list.filter(function (x) { return x.ids.indexOf(cur.id) > -1; })[0] : null;
      if (curSrc) return asTickerSrc(curSrc);
    }
    if (bar === tkB) return null; // פס אחד בלבד להגרלות הנוספות (מתחלף בין הרשימות)
    for (var i = 0; i < list.length; i++) {
      var cand = list[(extraTurn + i) % list.length];
      if (list.length === 1 || cand.key !== otherKey) { extraTurn = (extraTurn + i + 1) % list.length; return asTickerSrc(cand); }
    }
    return asTickerSrc(list[0]);
  }
  function labelBar(barEl, titleEl, countEl, t) {
    barEl.hidden = !t.ready;
    if (t.src) { titleEl.textContent = t.src.title; countEl.textContent = t.src.count; }
  }
  function updateTkh() {
    var h = document.body.classList.contains('hide-names') ? 20 : ($('tickers').offsetHeight || 96);
    $('stage').style.setProperty('--tkh', h + 'px');
  }
  function syncExtraTicker() {
    var list = extraSources(), keys = list.map(function (x) { return x.key; });
    tkB.ready = false;
    if (!list.length) { tkA.ready = false; }
    else {
      $('tk2-bar').hidden = false; // מציגים לפני המדידה — פס מוסתר נמדד ברוחב 0 ולא זז
      if (!tkA.ready || !tkA.w || keys.indexOf(tkA.srcKey) < 0) tkA.fill();
    }
    labelBar($('tk2-bar'), $('tk2-title'), $('tk2-count'), tkA);
    labelBar($('tk3-bar'), $('tk3-title'), $('tk3-count'), tkB);
    updateTkh();
  }
  function buildTicker() {
    mainNames = uniq(participants.map(function (p) { return p.t; }));
    $('count').textContent = participants.length.toLocaleString('he-IL');
    if (!tkMain.ready) tkMain.fill();
    updateTkh();
  }
  function initTickers() {
    tkMain = makeTicker($('tk'), function () {
      return mainNames.length ? { key: 'main', head: 'ההגרלה הגדולה • חג הגאולה י"ט-כ\' כסלו', names: mainNames } : null;
    });
    tkA = makeTicker($('tk2'), function (t) { var r = pickFor(t); setTimeout(function () { labelBar($('tk2-bar'), $('tk2-title'), $('tk2-count'), tkA); updateTkh(); }); return r; });
    tkB = makeTicker($('tk3'), function (t) { var r = pickFor(t); setTimeout(function () { labelBar($('tk3-bar'), $('tk3-title'), $('tk3-count'), tkB); updateTkh(); }); return r; });
  }
  function drawTicker(dt) { tkMain.step(dt); tkA.step(dt); tkB.step(dt); }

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
    if (!$('board').hidden) { drawCloud(dt); drawPanelScroll(dt, t); }
    if (finalOn) drawFinalScroll(dt);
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
    if (finalOn && s.mode !== 'spinning') return;
    if (finalOn) setFinal(false);
    phase = '';
    $('board').classList.remove('waiting');
    setMini(null);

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
      showNext(nextGift());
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
      if (g.extra && g.pool && g.pool.length && tkA.srcKey !== g.extra + '|' + JSON.stringify(g.pool) + '|' + (g.note || '')) { $('tk2-bar').hidden = false; tkA.fill(); syncExtraTicker(); }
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
            phaseTick();
          }
        });
      } else {
        hideWin = null;
        $('cloud').classList.remove('spin');
        showReveal(g, w, false);
        phaseTick();
      }
    }
  }

  /* ---------- סיכום הזוכים: 2 דקות אחרי שכל המתנות הוגרלו ---------- */
  var FINAL_DELAY = 120000, allDoneSince = 0, finalOn = false, fscroll = { y: 0, dir: 1, pause: 5 };
  function checkFinal() {
    var done = gifts.length > 0 && gifts.every(function (g) { return g.winnerName; }) && st.mode !== 'spinning';
    if (!done) { allDoneSince = 0; if (finalOn) setFinal(false); return; }
    if (!allDoneSince) allDoneSince = Date.now();
    var lastWin = gifts.reduce(function (m, g) { return Math.max(m, g.wonAt || 0); }, 0);
    var since = Math.max(Date.now() - allDoneSince, lastWin ? Date.now() - lastWin : 0);
    if (since >= FINAL_DELAY && !finalOn) setFinal(true);
    else if (finalOn && renderFinal.key !== giftsKey) renderFinal();
  }
  function renderFinal() {
    renderFinal.key = giftsKey;
    $('fin-list').innerHTML = HG.groups(gifts).map(function (grp) {
      return '<div class="pgroup fin-group"><h3>' + (grp.extra ? '<em>הגרלה נוספת</em>' + esc(grp.title) : 'ההגרלה הגדולה') + '</h3>' +
        grp.items.map(function (g) {
          return '<div class="pitem won"><div class="n">' + esc(g.order) + '</div><div class="g"><b>' + esc(g.name) + '</b>' +
            '<span class="w">' + esc(g.winnerName) + (g.winnerNum ? '<i>כרטיס #' + esc(g.winnerNum) + '</i>' : '') + '</span></div></div>';
        }).join('') + '</div>';
    }).join('');
    fscroll = { y: 0, dir: 1, pause: 6 };
    $('fin-list').scrollTop = 0;
  }
  function setFinal(on) {
    finalOn = on;
    document.body.classList.toggle('final', on);
    $('final').hidden = !on;
    if (on) { renderFinal(); hideReveal(); $('welcome').hidden = true; $('board').hidden = true; }
    else applyState(Object.assign({}, st, { v: -1 }));
    updateTkh();
  }
  function drawFinalScroll(dt) {
    var list = $('fin-list'), max = list.scrollHeight - list.clientHeight;
    if (max <= 4) return;
    if (fscroll.pause > 0) { fscroll.pause -= dt; return; }
    fscroll.y += fscroll.dir * 45 * dt;
    if (fscroll.y >= max) { fscroll.y = max; fscroll.dir = -1; fscroll.pause = 6; }
    if (fscroll.y <= 0) { fscroll.y = 0; fscroll.dir = 1; fscroll.pause = 6; }
    list.scrollTop = fscroll.y;
  }

  /* ---------- מבזק: מתנה / הגרלה שנוספה תוך כדי ---------- */
  var knownIds = null, flashQ = [], flashBusy = false;
  function detectNewGifts() {
    var ids = {};
    gifts.forEach(function (g) { ids[g.id] = 1; });
    if (knownIds) {
      var fresh = gifts.filter(function (g) { return !knownIds[g.id]; });
      if (fresh.length) {
        var byGroup = {};
        fresh.forEach(function (g) { var k = g.extra || ''; (byGroup[k] = byGroup[k] || []).push(g); });
        Object.keys(byGroup).forEach(function (k) {
          var list = byGroup[k], isNewDraw = k && !gifts.some(function (g) { return g.extra === k && knownIds[g.id]; });
          flashQ.push({
            k: isNewDraw ? 'נוספה הגרלה חדשה!' : (list.length > 1 ? 'נוספו מתנות חדשות להגרלה!' : 'נוספה מתנה חדשה להגרלה!'),
            t: isNewDraw ? k : list.map(function (g) { return g.name; }).join(' • '),
            d: isNewDraw ? list.map(function (g) { return g.name; }).join(' • ') : (k ? k : 'ההגרלה הגדולה')
          });
        });
        showFlash();
      }
    }
    knownIds = ids;
  }
  function showFlash() {
    if (flashBusy || !flashQ.length) return;
    flashBusy = true;
    var f = flashQ.shift();
    $('fl-k').textContent = f.k; $('fl-t').textContent = f.t; $('fl-d').textContent = f.d;
    var el = $('flash');
    el.hidden = false; el.classList.remove('out'); void el.offsetWidth; el.classList.add('in');
    setTimeout(function () {
      el.classList.remove('in'); el.classList.add('out');
      setTimeout(function () { el.hidden = true; el.classList.remove('out'); flashBusy = false; showFlash(); }, 700);
    }, 12000);
  }

  function poll() {
    HG.api('screenData').then(function (res) {
      if (res.serverNow) clockOff = res.serverNow - Date.now();
      if (res.settings && res.settings.winnerSec) scfg = { winnerSec: res.settings.winnerSec, autoNext: !!res.settings.autoNext, autoNextSec: res.settings.autoNextSec || 20 };
      document.body.classList.toggle('hide-count', !!(res.settings && res.settings.showCount === false));
      var hideNames = !!(res.settings && res.settings.showNames === false);
      var wasHidden = document.body.classList.contains('hide-names');
      document.body.classList.toggle('hide-names', hideNames);
      if (wasHidden && !hideNames) { tkMain.fill(); tkA.ready = false; syncExtraTicker(); } // מדידה מחדש אחרי שהפסים חוזרים
      if (wasHidden !== hideNames) updateTkh();
      var key = JSON.stringify(res.gifts);
      var giftsChanged = key !== giftsKey;
      gifts = res.gifts;
      giftsKey = key;
      if (giftsChanged) detectNewGifts();
      var before = st.v;
      applyState(res.state);
      // הזוכה החדש נכנס לרשימה רק אחרי החשיפה
      if (giftsChanged) syncExtraTicker();
      if (giftsChanged || before !== st.v) {
        renderPanel(); renderWelcomeLists();
      }
      checkFinal();
      phaseTick();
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
    setInterval(phaseTick, 500);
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
    slideTimer = setTimeout(nextSlide, 9000);
    requestAnimationFrame(frame);
    $('fs').onclick = toggleFs;
    $('stage').addEventListener('dblclick', toggleFs);
    start(); // מסך לקהל — בלי סיסמה
  });
})();
