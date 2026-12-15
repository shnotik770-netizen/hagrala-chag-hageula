/**
 * הגרלת חג הגאולה י"ט-כ' כסלו תשפ"ז — מרכז חב"ד עפולה
 * צד שרת: Google Apps Script שמחובר לגיליון Google Sheets.
 *
 * מה הקוד עושה:
 *  - שומר כל כרטיס הגרלה בשורה נפרדת בלשונית "כרטיסים".
 *  - פותח עסקה בנדרים פלוס בצד השרת (הסכום ננעל כאן, לא בדפדפן) ומקבל את
 *    אישור התשלום ב-CallBack (Webhook) שנדרים פלוס שולחים ישירות לכאן.
 *  - מנהל קודי קופון של מורשים (רישום ללא חיוב) בלשונית "מורשים".
 *  - שולח SMS דרך ימות המשיח ומייל עם הכרטיסים.
 *  - ממשק ניהול מוגן בסיסמה.
 *
 * הגדרות (Project Settings > Script properties) — אף סוד לא נשמר בקוד:
 *  NEDARIM_MOSAD      (אופציונלי) דורס את מספר המוסד שבקוד
 *  NEDARIM_API_VALID  (אופציונלי) דורס את ApiValid שבקוד
 *  ADMIN_PASSWORD     סיסמת כניסה לממשק הניהול
 *  YEMOT_TOKEN        (אופציונלי) טוקן API של ימות המשיח לשליחת SMS
 *  YEMOT_SMS_FROM     (אופציונלי) שם שולח מאושר, למשל: חבד עפולה
 *  WEB_APP_URL        כתובת ה-Web App (מסתיימת ב-/exec) — משמשת ככתובת CallBack
 */

var CONFIG = {
  TICKET_PRICE: 25,
  MAX_TICKETS_PER_ORDER: 30,
  FIRST_TICKET_NUMBER: 67706201,
  NEDARIM_MOSAD: '7005953',
  NEDARIM_API_VALID: 'iOofx+nKL/', // לא סודי (לפי מרכז חב"ד); אפשר לדרוס ב-Script property
  NEDARIM_GROUPE: 'הגרלה יט כסלו תשפז',
  NEDARIM_CREATE_URL: 'https://matara.pro/nedarimplus/V6/Files/WebServices/DebitIframe.aspx?Action=CreateTransaction',
  YEMOT_SMS_URL: 'https://www.call2all.co.il/ym/api/SendSms',
  EVENT_TITLE: 'הגרלת הענק • התוועדות חג הגאולה י"ט-כ\' כסלו',
  EVENT_LINE: 'יום שני כ\' כסלו (30.11) • 19:30 • אולמי פאר בראשית',
  ORG_NAME: 'מרכז חב"ד עפולה',
  EMAIL_FROM: 'chabadizrael@gmail.com',
  CLOSED_MESSAGE: 'כעת אין שירות להירשם להגרלה • ההרשמה תיפתח בזמן הקרוב'
};

var SHEETS = {
  TICKETS: 'כרטיסים',
  ORDERS: 'הזמנות',
  COUPONS: 'מורשים',
  GIFTS: 'מתנות',
  LOG: 'לוג'
};

var HEADERS = {};
HEADERS[SHEETS.TICKETS] = ['מס\' כרטיס', 'תאריך', 'שם על הכרטיס', 'שם המשלם', 'טלפון', 'אימייל', 'ת"ז', 'אופן רישום', 'אסמכתא', 'סכום', 'מס\' הזמנה'];
HEADERS[SHEETS.ORDERS] = ['מס\' הזמנה', 'מזהה לקוח', 'נוצר', 'סטטוס', 'כמות', 'סכום', 'שם המשלם', 'טלפון', 'אימייל', 'ת"ז', 'שמות (JSON)', 'קופון', 'מזהה עסקה בנדרים', 'שולם בתאריך', 'כרטיסים', 'הערה'];
HEADERS[SHEETS.COUPONS] = ['שם המורשה', 'קוד קופון', 'מגבלת כרטיסים', 'פעיל', 'נוצר'];
HEADERS[SHEETS.LOG] = ['זמן', 'סוג', 'פרטים'];
HEADERS[SHEETS.GIFTS] = ['מזהה', 'סדר', 'שם המתנה', 'פירוט', 'הגרלה נוספת', 'רשימת שמות (JSON)', 'מס\' כרטיס זוכה', 'שם הזוכה', 'זמן הזכייה', 'הודעה למסך', 'קישור להצטרפות'];

// עמודות בלשונית הזמנות (מבוסס 1)
var O = { ID: 1, CLIENT: 2, CREATED: 3, STATUS: 4, QTY: 5, AMOUNT: 6, NAME: 7, PHONE: 8, EMAIL: 9, ZEOUT: 10, NAMES: 11, COUPON: 12, TXID: 13, PAID_AT: 14, TICKETS: 15, NOTE: 16 };

/* ======================= HTTP ======================= */

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping';
  if (action === 'config') return json_(publicConfig_());
  return json_({ ok: true });
}

function doPost(e) {
  var body = parseBody_(e);

  // CallBack מנדרים פלוס: אין שדה action, יש Param2
  if (!body.action && (body.Param2 || body.TransactionId)) {
    return json_(handleNedarimCallback_(body));
  }

  try {
    switch (body.action) {
      case 'config': return json_(publicConfig_());
      case 'checkCoupon': return json_(checkCoupon_(body));
      case 'createOrder': return json_(createOrder_(body));
      case 'orderStatus': return json_(orderStatus_(body));
      case 'clientConfirm': return json_(clientConfirm_(body));
      case 'adminLogin': return json_(adminLogin_(body));
      case 'hOtpSend': return json_(hOtpSend_(body));
      case 'hOtpVerify': return json_(hOtpVerify_(body));
      case 'hRegister': return json_(hRegister_(body));
      case 'hMe': return json_(hMe_(body));
      case 'hInfo': return json_(hInfo_());
      case 'hSave': return json_(hSave_(body));
      case 'hPhoto': return json_(hPhoto_(body));
      case 'hAdmin': requireAdmin_(body); return json_(hAdmin_());
      case 'hApprove': requireAdmin_(body); return json_(hApprove_(body));
      case 'hPhotos': requireAdmin_(body); return json_(hPhotos_());
      case 'hDraw': return json_(hDraw_());
      case 'hDrawAdmin': requireAdmin_(body); return json_(hDrawAdmin_());
      case 'hDrawSetup': requireAdmin_(body); return json_(hDrawSetup_(body));
      case 'hDrawStart': requireAdmin_(body); return json_(hDrawStart_(body));
      case 'hDrawPreview': requireAdmin_(body); return json_(hDrawPreview_());
      case 'hDrawGo': requireAdmin_(body); return json_(hDrawGo_());
      case 'hDrawRedraw': requireAdmin_(body); return json_(hDrawRedraw_(body));
      case 'hDrawReset': requireAdmin_(body); return json_(hDrawReset_(body));
      case 'hDrawSms': requireAdmin_(body); return json_(hDrawSms_(body));
      case 'hDrawTake': requireAdmin_(body); return json_(hDrawTake_(body));
      case 'hDrawRemind': requireAdmin_(body); return json_(hDrawRemind_(body));
      case 'ticketEdit': return json_(ticketEdit_(body));
      case 'adminData': requireAdmin_(body); return json_(adminData_());
      case 'adminAddCoupon': requireAdmin_(body); return json_(adminAddCoupon_(body));
      case 'adminToggleCoupon': requireAdmin_(body); return json_(adminToggleCoupon_(body));
      case 'adminApproveOrder': requireAdmin_(body); return json_(adminApproveOrder_(body));
      case 'adminResendSms': requireAdmin_(body); return json_(adminResendSms_(body));
      case 'adminSetOpen': requireAdmin_(body); return json_(adminSetOpen_(body));
      case 'screenData': return json_(screenData_());   // מסך ההגרלה לקהל — בלי סיסמה, רק מה שמוצג ממילא
      case 'screenNames': return json_(screenNames_());
      case 'drawData': requireAdmin_(body); return json_(drawData_(body));
      case 'drawNames': requireAdmin_(body); return json_(drawNames_());
      case 'giftSave': requireAdmin_(body); return json_(giftSave_(body));
      case 'giftDelete': requireAdmin_(body); return json_(giftDelete_(body));
      case 'giftMove': requireAdmin_(body); return json_(giftMove_(body));
      case 'giftNumbers': requireAdmin_(body); return json_(giftNumbers_(body));
      case 'winSmsAll': requireAdmin_(body); return json_(winSmsAll_());
      case 'giftReset': requireAdmin_(body); return json_(giftReset_(body));
      case 'extraCreate': requireAdmin_(body); return json_(extraCreate_(body));
      case 'extraUpdate': requireAdmin_(body); return json_(extraUpdate_(body));
      case 'drawMode': requireAdmin_(body); return json_(drawMode_(body));
      case 'drawSettings': requireAdmin_(body); return json_(saveDrawSettings_(body));
      case 'drawStart': requireAdmin_(body); return json_(drawStart_(body));
      case 'drawStop': requireAdmin_(body); return json_(drawStop_(body));
      default: return json_({ ok: false, error: 'פעולה לא מוכרת.' });
    }
  } catch (err) {
    log_('error', (body.action || '') + ': ' + (err && err.message));
    return json_({ ok: false, error: (err && err.userMessage) || 'אירעה שגיאה. נסו שוב בעוד רגע.' });
  }
}

function parseBody_(e) {
  var out = {};
  if (e && e.parameter) Object.keys(e.parameter).forEach(function (k) { out[k] = e.parameter[k]; });
  if (e && e.postData && e.postData.contents) {
    try {
      var parsed = JSON.parse(e.postData.contents);
      if (parsed && typeof parsed === 'object') Object.keys(parsed).forEach(function (k) { out[k] = parsed[k]; });
    } catch (ignore) { /* form-encoded — כבר ב-e.parameter */ }
  }
  return out;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function userError_(msg) {
  var err = new Error(msg);
  err.userMessage = msg;
  return err;
}

function prop_(key) {
  return PropertiesService.getScriptProperties().getProperty(key) || '';
}

/* ======================= גיליונות ======================= */

function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sheet_(name) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(HEADERS[name]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold').setBackground('#7c0a18').setFontColor('#fbe3a3');
    sh.setRightToLeft(true);
  }
  return sh;
}

/** מריצים פעם אחת מהעורך: יוצר את כל הלשוניות + קופון לדוגמה. */
function setup() {
  Object.keys(SHEETS).forEach(function (k) { sheet_(SHEETS[k]); });
  var coupons = sheet_(SHEETS.COUPONS);
  if (coupons.getLastRow() < 2) {
    coupons.appendRow(['משרד מרכז חב"ד עפולה', 'CHABAD770', '', true, new Date()]);
  }
  var def = ss_().getSheetByName('Sheet1') || ss_().getSheetByName('גיליון1');
  if (def && def.getLastRow() === 0 && ss_().getSheets().length > 1) ss_().deleteSheet(def);
}

function rows_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, HEADERS[name].length).getValues();
}

function log_(type, details) {
  try {
    sheet_(SHEETS.LOG).appendRow([new Date(), type, String(details).slice(0, 45000)]);
  } catch (ignore) {}
}

/* ======================= עזרים ======================= */

function normalizePhone_(p) {
  var d = String(p || '').replace(/\D/g, '');
  if (d.indexOf('00972') === 0) d = '0' + d.slice(5);
  else if (d.indexOf('972') === 0) d = '0' + d.slice(3);
  return /^0\d{8,9}$/.test(d) ? d : null;
}

function clean_(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 80);
}

// מונע הזרקת נוסחאות לגיליון (שם שמתחיל ב-=,+,-,@)
function safeCell_(s) {
  s = String(s == null ? '' : s);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function uuid_() {
  return Utilities.getUuid().replace(/-/g, '');
}

function fmtDate_(d) {
  return Utilities.formatDate(d, 'Asia/Jerusalem', 'dd/MM/yyyy HH:mm');
}

function publicConfig_() {
  var open = isOpen_();
  var res = { ok: true, price: CONFIG.TICKET_PRICE, maxTickets: CONFIG.MAX_TICKETS_PER_ORDER, open: open, closedMessage: closedMessage_() };
  // כשההרשמה סגורה וכבר יש זוכים — מציגים בדף הרישום את תוצאות ההגרלה (שם + מס' כרטיס בלבד)
  if (!open) {
    try {
      var st = drawState_();
      var won = gifts_().filter(function (g) {
        return g.winnerName && !(st.mode === 'spinning' && st.giftId === g.id);
      }).map(function (g) { return { gift: g.name, details: g.details, extra: g.extra, name: g.winnerName, num: g.winnerNum }; });
      if (won.length) res.results = won;
    } catch (e) { /* בלי תוצאות */ }
  }
  return res;
}

/** האם ההרשמה פתוחה (נשלט מממשק הניהול). */
function isOpen_() {
  return prop_('REGISTRATION_OPEN') !== 'no';
}

function closedMessage_() {
  return prop_('CLOSED_MESSAGE') || CONFIG.CLOSED_MESSAGE;
}

function requireOpen_() {
  if (!isOpen_()) throw userError_(closedMessage_());
}

/* ======================= קופונים ======================= */

function findCoupon_(code) {
  code = String(code || '').trim().toUpperCase();
  if (!code) return null;
  var data = rows_(SHEETS.COUPONS);
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][1]).trim().toUpperCase() === code) {
      var limit = data[i][2] === '' || data[i][2] === null ? null : Number(data[i][2]);
      var active = data[i][3] === true || String(data[i][3]).toUpperCase() === 'TRUE' || data[i][3] === 'כן';
      return { row: i + 2, owner: String(data[i][0]), code: code, limit: isNaN(limit) ? null : limit, active: active };
    }
  }
  return null;
}

function couponUsage_(code) {
  var count = 0;
  rows_(SHEETS.TICKETS).forEach(function (r) {
    if (r[7] === 'קוד קופון' && String(r[8]).toUpperCase() === code) count++;
  });
  return count;
}

function validateCoupon_(code, qty) {
  var c = findCoupon_(code);
  if (!c) throw userError_('קוד הקופון לא נמצא.');
  if (!c.active) throw userError_('קוד הקופון הושהה.');
  if (c.limit !== null) {
    var used = couponUsage_(c.code);
    if (used + qty > c.limit) throw userError_('חריגה ממכסת הכרטיסים של קוד זה (נותרו ' + Math.max(0, c.limit - used) + ').');
  }
  return c;
}

function checkCoupon_(body) {
  if (!isAdmin_(body)) requireOpen_();
  var qty = Math.max(1, Math.min(CONFIG.MAX_TICKETS_PER_ORDER, parseInt(body.qty, 10) || 1));
  var c = validateCoupon_(body.code, qty);
  var res = { ok: true, owner: c.owner, code: c.code };
  if (isAdmin_(body)) { res.used = couponUsage_(c.code); res.limit = c.limit; }
  return res;
}

/* ======================= הזמנות ======================= */

function readOrderInput_(body) {
  var name = clean_(body.payerName, 60);
  var phone = normalizePhone_(body.payerPhone);
  var email = clean_(body.payerEmail, 80);
  var zeout = String(body.payerId || '').replace(/\D/g, '').slice(0, 9);
  var names = Array.isArray(body.ticketNames) ? body.ticketNames : [];
  names = names.map(function (n) { return clean_(n, 60); });

  if (!name) throw userError_('חובה להזין את שם המשלם.');
  if (!phone) throw userError_('מספר הטלפון אינו תקין.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw userError_('כתובת המייל אינה תקינה.');
  if (zeout && zeout.length < 5) throw userError_('מספר תעודת הזהות אינו תקין.');
  if (!names.length || names.length > CONFIG.MAX_TICKETS_PER_ORDER) throw userError_('מספר הכרטיסים אינו תקין.');
  for (var i = 0; i < names.length; i++) {
    if (!names[i]) throw userError_('חובה להזין שם עבור כרטיס #' + (i + 1) + '.');
  }
  return { name: name, phone: phone, email: email, zeout: zeout, names: names };
}

function isAdmin_(body) {
  var exp = body && body.token ? Number(prop_('sess_' + body.token)) : 0;
  return !!exp && exp > Date.now();
}

function createOrder_(body) {
  if (!isAdmin_(body)) requireOpen_(); // רישום מהיר מממשק הניהול עובד גם כשההרשמה באתר סגורה
  var input = readOrderInput_(body);
  var qty = input.names.length;
  var orderId = uuid_();     // סודי — נשלח לנדרים כ-Param2 ולא נחשף לדפדפן
  var clientToken = uuid_(); // לדפדפן — לבדיקת סטטוס בלבד
  var couponCode = String(body.coupon || '').trim().toUpperCase();

  if (couponCode) {
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var c = validateCoupon_(couponCode, qty);
      sheet_(SHEETS.ORDERS).appendRow([orderId, clientToken, new Date(), 'paid', qty, 0, safeCell_(input.name), "'" + input.phone,
        input.email, input.zeout ? "'" + input.zeout : '', JSON.stringify(input.names), c.code, '', new Date(), '', 'קופון: ' + c.owner]);
      var tickets = issueTickets_(orderId, 'קוד קופון', c.code, 0);
    } finally {
      lock.releaseLock();
    }
    notify_(orderId);
    return { ok: true, status: 'paid', clientToken: clientToken, tickets: tickets };
  }

  var amount = qty * CONFIG.TICKET_PRICE;
  sheet_(SHEETS.ORDERS).appendRow([orderId, clientToken, new Date(), 'pending', qty, amount, safeCell_(input.name), "'" + input.phone,
    input.email, input.zeout ? "'" + input.zeout : '', JSON.stringify(input.names), '', '', '', '', '']);

  var tx = nedarimCreateTransaction_({ amount: amount, orderId: orderId, input: input, qty: qty });
  setOrderFields_(orderId, function (row) { row[O.TXID - 1] = tx.transactionId; });
  return { ok: true, status: 'pending', clientToken: clientToken, transactionId: tx.transactionId, key: tx.key, amount: amount };
}

function nedarimCreateTransaction_(o) {
  var mosad = prop_('NEDARIM_MOSAD') || CONFIG.NEDARIM_MOSAD;
  var apiValid = prop_('NEDARIM_API_VALID') || CONFIG.NEDARIM_API_VALID;
  var callback = prop_('WEB_APP_URL');
  if (!mosad || !apiValid) throw userError_('הסליקה עדיין לא הוגדרה. אנא פנו למרכז חב"ד.');

  var parts = o.input.name.split(' ');
  var payload = {
    Mosad: mosad,
    ApiValid: apiValid,
    PaymentType: 'Ragil',
    Amount: String(o.amount),
    Currency: '1',
    Tashlumim: '1',
    Param2: o.orderId, // לא Param1 — Param1 חוסם ביט/העברה בקליק
    Groupe: CONFIG.NEDARIM_GROUPE,
    Comment: o.qty + ' כרטיסי הגרלה',
    FirstName: parts[0] || '',
    LastName: parts.slice(1).join(' '),
    Phone: o.input.phone,
    Mail: o.input.email || '',
    Zeout: o.input.zeout || ''
  };
  if (callback) payload.CallBack = callback;

  var res = UrlFetchApp.fetch(CONFIG.NEDARIM_CREATE_URL, { method: 'post', payload: payload, muteHttpExceptions: true });
  var text = res.getContentText();
  var data;
  try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
  if (res.getResponseCode() !== 200 || data.Status !== 'OK') {
    log_('nedarim_create_error', text);
    setOrderFields_(o.orderId, function (row) { row[O.STATUS - 1] = 'failed'; row[O.NOTE - 1] = 'פתיחת עסקה נכשלה: ' + (data.Message || text).slice(0, 200); });
    throw userError_('לא ניתן לפתוח את דף התשלום כרגע' + (data.Message ? ' (' + data.Message + ')' : '') + '.');
  }
  return { transactionId: String(data.ID), key: String(data.Key) };
}

function findOrderRow_(col, value) {
  var sh = sheet_(SHEETS.ORDERS);
  var last = sh.getLastRow();
  if (last < 2 || !value) return null;
  var vals = sh.getRange(2, col, last - 1, 1).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][0]) === String(value)) return i + 2;
  }
  return null;
}

function getOrder_(rowNum) {
  var row = sheet_(SHEETS.ORDERS).getRange(rowNum, 1, 1, HEADERS[SHEETS.ORDERS].length).getValues()[0];
  return {
    rowNum: rowNum, row: row, id: String(row[O.ID - 1]), clientToken: String(row[O.CLIENT - 1]), status: String(row[O.STATUS - 1]),
    qty: Number(row[O.QTY - 1]), amount: Number(row[O.AMOUNT - 1]), name: String(row[O.NAME - 1]),
    phone: String(row[O.PHONE - 1]).replace(/^'/, ''), email: String(row[O.EMAIL - 1]), zeout: String(row[O.ZEOUT - 1]).replace(/^'/, ''),
    names: JSON.parse(row[O.NAMES - 1] || '[]'), coupon: String(row[O.COUPON - 1]), txId: String(row[O.TXID - 1])
  };
}

function setOrderFields_(orderId, fn) {
  var rowNum = findOrderRow_(O.ID, orderId);
  if (!rowNum) return;
  var sh = sheet_(SHEETS.ORDERS);
  var range = sh.getRange(rowNum, 1, 1, HEADERS[SHEETS.ORDERS].length);
  var row = range.getValues()[0];
  fn(row);
  range.setValues([row]);
}

/** יוצר שורה נפרדת לכל כרטיס. חייב לרוץ בתוך נעילה. */
function issueTickets_(orderId, method, ref, pricePerTicket) {
  var order = getOrder_(findOrderRow_(O.ID, orderId));
  var sh = sheet_(SHEETS.TICKETS);
  var last = sh.getLastRow();
  var lastNum = CONFIG.FIRST_TICKET_NUMBER - 1;
  if (last >= 2) {
    var nums = sh.getRange(2, 1, last - 1, 1).getValues();
    nums.forEach(function (n) { if (Number(n[0]) > lastNum) lastNum = Number(n[0]); });
  }
  var now = new Date();
  var out = [];
  var rows = order.names.map(function (tName) {
    lastNum++;
    out.push({ ticketNum: lastNum, ticketName: tName });
    return [lastNum, fmtDate_(now), safeCell_(tName), safeCell_(order.name), "'" + order.phone, order.email,
      order.zeout ? "'" + order.zeout : '', method, ref, pricePerTicket, orderId.slice(0, 8)];
  });
  sh.getRange(last + 1, 1, rows.length, rows[0].length).setValues(rows);
  var range = out.length === 1 ? '#' + out[0].ticketNum : '#' + out[0].ticketNum + '-' + out[out.length - 1].ticketNum;
  setOrderFields_(orderId, function (row) { row[O.TICKETS - 1] = range; });
  return out;
}

/** תיקון שם או מחיקה של כרטיס שנרשם בטעות.
 *  מנהל — תמיד. נציג ברישום המהיר — רק כרטיסים של הרישום שהוא עצמו ביצע (לפי clientToken), ועד דקה מסיום הרישום. */
var TICKET_EDIT_WINDOW_MS = 75 * 1000; // דקה + מרווח לזמן התקשורת
function ticketEdit_(body) {
  var num = String(body.ticketNum || '').replace(/\D/g, '');
  if (!num) throw userError_('חסר מספר כרטיס.');
  var del = body.remove === true || body.remove === 'true';
  var name = del ? '' : clean_(body.name, 60);
  if (!del && !name) throw userError_('נא להזין שם לכרטיס.');
  var admin = isAdmin_(body);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_(SHEETS.TICKETS);
    var last = sh.getLastRow();
    var r = 0;
    if (last >= 2) {
      var nums = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var i = nums.length - 1; i >= 0; i--) if (String(nums[i][0]) === num) { r = i + 2; break; }
    }
    if (!r) throw userError_('הכרטיס #' + num + ' לא נמצא (אולי כבר נמחק).');
    var row = sh.getRange(r, 1, 1, HEADERS[SHEETS.TICKETS].length).getValues()[0];
    var short = String(row[10]);
    if (!admin) {
      var orow = body.clientToken ? findOrderRow_(O.CLIENT, String(body.clientToken)) : null;
      var order = orow ? getOrder_(orow) : null;
      if (!order || order.id.slice(0, 8) !== short) throw userError_('אין הרשאה לשנות את הכרטיס הזה.');
      var t0 = Math.max(new Date(order.row[O.CREATED - 1]).getTime() || 0, new Date(order.row[O.PAID_AT - 1]).getTime() || 0);
      if (Date.now() - t0 > TICKET_EDIT_WINDOW_MS) throw userError_('עברה יותר מדקה מסיום הרישום — לתיקון יש לפנות למנהל.');
      if (del && Number(row[9]) > 0) throw userError_('כרטיס ששולם באשראי אפשר למחוק רק דרך מנהל.');
    }
    var won = gifts_().filter(function (g) { return g.winnerNum === num; });
    if (del && won.length) throw userError_('הכרטיס #' + num + ' זכה במתנה — אי אפשר למחוק אותו. קודם יש לבטל את הזכייה.');
    var oldName = String(row[2]).replace(/^'/, '');
    if (del) sh.deleteRow(r);
    else {
      sh.getRange(r, 3).setValue(safeCell_(name));
      if (won.length) {
        var gs = sheet_(SHEETS.GIFTS);
        won.forEach(function (g) { var gr = giftRow_(g.id); if (gr) gs.getRange(gr, G.WIN_NAME).setValue(safeCell_(name)); });
        giftsChanged_();
      }
    }
    // עדכון ההזמנה: שמות, כמות והערה
    var osh = sheet_(SHEETS.ORDERS), olast = osh.getLastRow();
    if (olast >= 2 && short) {
      var ids = osh.getRange(2, O.ID, olast - 1, 1).getValues();
      for (var j = ids.length - 1; j >= 0; j--) {
        if (String(ids[j][0]).slice(0, 8) !== short) continue;
        var left = ticketsForOrder_(String(ids[j][0]));
        setOrderFields_(String(ids[j][0]), function (orow2) {
          orow2[O.NAMES - 1] = JSON.stringify(left.map(function (t) { return t.ticketName; }));
          orow2[O.QTY - 1] = left.length;
          orow2[O.NOTE - 1] = String(orow2[O.NOTE - 1] || '') + ' | ' + fmtDate_(new Date()) + ' ' + (admin ? 'מנהל' : 'נציג') + ': ' +
            (del ? 'נמחק כרטיס #' + num + ' (' + oldName + ')' : 'תוקן #' + num + ' "' + oldName + '" ← "' + name + '"');
        });
        break;
      }
    }
    log_(del ? 'ticket_delete' : 'ticket_edit', (admin ? 'admin' : 'rep') + ' #' + num + ' ' + oldName + (del ? '' : ' -> ' + name));
  } finally {
    lock.releaseLock();
  }
  participantsChanged_();
  return { ok: true, ticketNum: num, removed: del, name: name };
}

function ticketsForOrder_(orderId) {
  var short = orderId.slice(0, 8);
  return rows_(SHEETS.TICKETS).filter(function (r) { return String(r[10]) === short; })
    .map(function (r) { return { ticketNum: r[0], ticketName: String(r[2]).replace(/^'/, '') }; });
}

function orderStatus_(body) {
  var rowNum = findOrderRow_(O.CLIENT, body.clientToken);
  if (!rowNum) throw userError_('ההזמנה לא נמצאה.');
  var order = getOrder_(rowNum);
  var res = { ok: true, status: order.status };
  if (order.status === 'paid') res.tickets = ticketsForOrder_(order.id);
  return res;
}

/** הדפדפן מדווח שנדרים החזיר OK — לתיעוד בלבד. האישור עצמו מגיע רק מה-CallBack. */
function clientConfirm_(body) {
  var rowNum = findOrderRow_(O.CLIENT, body.clientToken);
  if (!rowNum) return { ok: false };
  var order = getOrder_(rowNum);
  if (order.status === 'pending') {
    setOrderFields_(order.id, function (row) {
      row[O.NOTE - 1] = 'הדפדפן דיווח תשלום תקין (' + clean_(body.transactionId, 40) + ') ' + fmtDate_(new Date()) + ' — ממתין ל-CallBack';
    });
  }
  return { ok: true };
}

/* ======================= CallBack מנדרים פלוס ======================= */

function handleNedarimCallback_(p) {
  log_('nedarim_callback', JSON.stringify(p));
  var orderId = String(p.Param2 || '');
  var paid = Number(p.Amount);
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var rowNum = findOrderRow_(O.ID, orderId);
    if (!rowNum) return { ok: true, processed: false, reason: 'order_not_found' };
    var order = getOrder_(rowNum);
    if (order.status === 'paid') return { ok: true, processed: false, reason: 'already_paid' };

    var status = String(p.Status || p.status || 'OK').toUpperCase();
    if (status === 'ERROR' || status === 'FAILED') {
      setOrderFields_(orderId, function (row) { row[O.STATUS - 1] = 'failed'; row[O.NOTE - 1] = 'נדרים: ' + clean_(p.Message, 200); });
      return { ok: true, processed: false, reason: 'payment_failed' };
    }
    if (!(paid > 0) || Math.abs(paid - order.amount) > 0.01) {
      setOrderFields_(orderId, function (row) { row[O.NOTE - 1] = 'סכום לא תואם ב-CallBack: ' + p.Amount + ' (צפוי ' + order.amount + ') — לבדיקה ידנית'; });
      return { ok: true, processed: false, reason: 'amount_mismatch' };
    }

    var txId = String(p.TransactionId || p.Confirmation || order.txId || '');
    setOrderFields_(orderId, function (row) {
      row[O.STATUS - 1] = 'paid'; row[O.PAID_AT - 1] = new Date(); if (txId) row[O.TXID - 1] = txId;
    });
    issueTickets_(orderId, 'אשראי - נדרים פלוס', txId || 'NP', CONFIG.TICKET_PRICE);
  } finally {
    lock.releaseLock();
  }
  notify_(orderId);
  return { ok: true, processed: true };
}

/* ======================= הודעות: SMS + מייל ======================= */

function notify_(orderId) {
  var order = getOrder_(findOrderRow_(O.ID, orderId));
  var tickets = ticketsForOrder_(orderId);
  try { sendSms_(order, tickets); } catch (e) { log_('sms_error', e.message); }
  try { sendEmail_(order, tickets); } catch (e) { log_('mail_error', e.message); }
}

function smsText_(order, tickets) {
  var list = tickets.map(function (t) { return '#' + t.ticketNum + ' ' + t.ticketName; }).join(', ');
  return 'שלום ' + order.name + ', הרישום להגרלת הענק בהתוועדות חג הגאולה י"ט כסלו של ' + CONFIG.ORG_NAME +
    ' אושר! הכרטיסים שלך: ' + list + '. ההתוועדות: יום שני כ\' כסלו 19:30, אולמי פאר בראשית. בהצלחה!';
}

/* ---------- SMS לזוכים ----------
 * ההודעה נשלחת X דקות אחרי הזכייה (הגדרה smsMin, ברירת מחדל 5) — כך שאם מבטלים זכייה ומגרילים שוב
 * (הזוכה לא באולם), הוא לא מקבל הודעה בטעות. השליחה מתבצעת בבדיקה התקופתית (drawTick_). */
function sendSmsTo_(phone, message) {
  var token = prop_('YEMOT_TOKEN');
  if (!token || !phone) return false;
  var payload = { token: token, phones: phone, message: message };
  var from = prop_('YEMOT_SMS_FROM');
  if (from) payload.from = from;
  var res = UrlFetchApp.fetch(CONFIG.YEMOT_SMS_URL, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  var text = res.getContentText();
  var data; try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
  if (data.responseStatus !== 'OK' || (data.errors && Object.keys(data.errors).length)) { log_('sms_error', phone + ': ' + text); return false; }
  return true;
}

function winSmsSent_() { try { return JSON.parse(prop_('WIN_SMS_SENT') || '{}'); } catch (e) { return {}; } }

/** שולח SMS לזוכה במתנה (אם הזוכה הוא כרטיס עם טלפון ועוד לא נשלח לו). מחזיר 'sent' / 'skip' / 'fail'. */
function sendWinSms_(g) {
  if (!g || !g.winnerNum) return 'skip';
  var sent = winSmsSent_();
  if (sent[g.id] === g.winnerNum) return 'skip';
  var t = null;
  rows_(SHEETS.TICKETS).forEach(function (r) { if (String(r[0]) === g.winnerNum) t = r; });
  if (!t) return 'skip';
  var phone = String(t[4]).replace(/^'/, '').replace(/\D/g, '');
  if (!phone) return 'skip';
  var payer = String(t[3]).replace(/^'/, ''), tname = String(t[2]).replace(/^'/, '');
  var msg = 'מזל טוב ' + payer + '! 🎉 הכרטיס #' + g.winnerNum + ' על שם ' + tname + ' זכה ב' + g.name +
    (g.extra ? ' (' + g.extra + ')' : '') + ' בהגרלת חג הגאולה י"ט כסלו של ' + CONFIG.ORG_NAME + '. לקבלת המתנה פנו לצוות מרכז חב"ד עפולה. גוט יום טוב!';
  var ok = false;
  try { ok = sendSmsTo_(phone, msg); } catch (e) { log_('sms_error', 'win ' + g.winnerNum + ': ' + e.message); }
  if (ok) {
    sent = winSmsSent_(); sent[g.id] = g.winnerNum;
    PropertiesService.getScriptProperties().setProperty('WIN_SMS_SENT', JSON.stringify(sent));
    log_('win_sms', g.name + ' → #' + g.winnerNum + ' ' + phone);
  }
  return ok ? 'sent' : 'fail';
}

function winSmsDue_() { try { return JSON.parse(prop_('WIN_SMS_DUE') || '{}'); } catch (e) { return {}; } }
function setWinSmsDue_(m) {
  var props = PropertiesService.getScriptProperties();
  if (Object.keys(m).length) props.setProperty('WIN_SMS_DUE', JSON.stringify(m)); else props.deleteProperty('WIN_SMS_DUE');
}
function queueWinSms_(giftId) {
  var m = winSmsDue_();
  m[giftId] = Date.now() + drawSettings_().smsMin * 60000;
  setWinSmsDue_(m);
}
function unqueueWinSms_(giftId) {
  var m = winSmsDue_();
  if (m[giftId]) { delete m[giftId]; setWinSmsDue_(m); }
}

/** שליחת הודעות שהגיע זמנן (אם הזכייה לא בוטלה). */
function flushDueWinSms_(force) {
  var m = winSmsDue_(), now = Date.now();
  var ids = Object.keys(m).filter(function (id) { return force || m[id] <= now; });
  if (!ids.length) return [];
  ids.forEach(function (id) { delete m[id]; });
  setWinSmsDue_(m);
  giftsChanged_();
  return ids.map(function (id) {
    try { return sendWinSms_(findGift_(id)); } catch (e) { log_('sms_error', 'due: ' + e.message); return 'fail'; }
  });
}

/** כפתור בדף ההגרלה: SMS עכשיו לכל הזוכים שעוד לא קיבלו (כולל אלה שממתינים לזמן השליחה). */
function winSmsAll_() {
  var res = { sent: 0, fail: 0, skip: 0 };
  flushDueWinSms_(true).forEach(function (r) { res[r]++; });
  gifts_().forEach(function (g) { if (g.winnerNum) res[sendWinSms_(g)]++; });
  return { ok: true, sent: res.sent, failed: res.fail, smsReady: !!prop_('YEMOT_TOKEN') };
}

function sendSms_(order, tickets) {
  var token = prop_('YEMOT_TOKEN');
  if (!token || !order.phone) return false;
  var payload = { token: token, phones: order.phone, message: smsText_(order, tickets) };
  var from = prop_('YEMOT_SMS_FROM');
  if (from) payload.from = from;
  var res = UrlFetchApp.fetch(CONFIG.YEMOT_SMS_URL, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  var text = res.getContentText();
  var data; try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
  var failed = data.errors && Object.keys(data.errors).length;
  if (data.responseStatus !== 'OK' || failed) {
    log_('sms_error', order.phone + ': ' + text);
    return false;
  }
  return true;
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function sendEmail_(order, tickets) {
  if (!order.email) return;
  var cards = tickets.map(function (t) {
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;background:#7c0a18;border:2px solid #d4af37;border-radius:14px">' +
      '<tr><td style="padding:16px 18px;color:#fff;font-family:Arial,sans-serif;direction:rtl;text-align:right">' +
      '<div style="font-size:12px;color:#f3d27a;font-weight:bold">' + esc_(CONFIG.ORG_NAME) + ' • הגרלת חג הגאולה י"ט-כ\' כסלו</div>' +
      '<div style="font-size:22px;font-weight:bold;margin-top:4px">' + esc_(t.ticketName) + '</div>' +
      '<div style="font-size:12px;color:#fbe3c0;margin-top:4px">מזמין: ' + esc_(order.name) + '</div></td>' +
      '<td width="110" style="padding:12px;text-align:center"><div style="background:#f3d27a;border-radius:10px;padding:10px 6px;color:#4a0710;font-family:Arial,sans-serif">' +
      '<div style="font-size:11px;font-weight:bold">כרטיס מס\'</div><div style="font-size:26px;font-weight:900">#' + t.ticketNum + '</div></div></td></tr></table>';
  }).join('');

  var html = '<div style="background:#fdf8ee;padding:24px;direction:rtl;font-family:Arial,sans-serif;color:#2b1a12">' +
    '<div style="max-width:560px;margin:0 auto">' +
    '<h2 style="color:#7c0a18;margin:0 0 6px">הרישום להגרלה אושר! 🎉</h2>' +
    '<p style="margin:0 0 18px">שלום ' + esc_(order.name) + ', תודה על ההשתתפות בהגרלת הענק. אלו הכרטיסים שלך:</p>' + cards +
    '<p style="margin:18px 0 4px;font-weight:bold;color:#7c0a18">' + esc_(CONFIG.EVENT_TITLE) + '</p>' +
    '<p style="margin:0">' + esc_(CONFIG.EVENT_LINE) + '<br>סעודת הודיה כיד המלך • הכניסה חופשית • האירוע לגברים ונשים</p>' +
    '<p style="margin:18px 0 0;font-style:italic;color:#7c0a18">"מי ששמח בשמחתי אוציאנו מן המיצר למרחב בגשמיות וברוחניות"</p>' +
    '</div></div>';

  // נשלח מהחשבון שמריץ את הסקריפט; תשובות מגיעות לכתובת של מרכז חב"ד
  MailApp.sendEmail({
    to: order.email,
    subject: 'כרטיסי ההגרלה שלך • התוועדות חג הגאולה י"ט כסלו • ' + CONFIG.ORG_NAME,
    htmlBody: html,
    name: CONFIG.ORG_NAME,
    replyTo: CONFIG.EMAIL_FROM
  });
}

/* ======================= ניהול ======================= */

function adminLogin_(body) {
  var pass = prop_('ADMIN_PASSWORD');
  if (!pass) throw userError_('הכניסה אינה זמינה כרגע.');
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('admin_fails') || 0);
  if (fails >= 10) throw userError_('הכניסה נכשלה.');
  if (String(body.password || '') !== pass) {
    cache.put('admin_fails', String(fails + 1), 600);
    throw userError_('הכניסה נכשלה.');
  }
  var token = uuid_() + uuid_();
  var props = PropertiesService.getScriptProperties();
  var now = Date.now();
  // ניקוי כניסות שפג תוקפן
  var all = props.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('sess_') === 0 && Number(all[k]) < now) props.deleteProperty(k); });
  props.setProperty('sess_' + token, String(now + 24 * 3600 * 1000)); // 24 שעות
  return { ok: true, token: token };
}

function requireAdmin_(body) {
  var exp = body.token ? Number(prop_('sess_' + body.token)) : 0;
  if (!exp || exp < Date.now()) {
    throw userError_('נדרשת כניסה מחדש לממשק הניהול.');
  }
}

function adminData_() {
  var tickets = rows_(SHEETS.TICKETS).map(function (r) {
    return {
      ticketNum: r[0], date: r[1] instanceof Date ? fmtDate_(r[1]) : String(r[1]), ticketName: String(r[2]).replace(/^'/, ''), payerName: String(r[3]).replace(/^'/, ''),
      phone: String(r[4]).replace(/^'/, ''), email: String(r[5]), zeout: String(r[6]).replace(/^'/, ''), method: String(r[7]),
      ref: String(r[8]), amount: Number(r[9]) || 0, order: String(r[10])
    };
  });
  var usage = {};
  tickets.forEach(function (t) { if (t.method === 'קוד קופון') usage[t.ref.toUpperCase()] = (usage[t.ref.toUpperCase()] || 0) + 1; });
  var coupons = rows_(SHEETS.COUPONS).map(function (r) {
    var code = String(r[1]).toUpperCase();
    return { owner: String(r[0]), code: code, limit: r[2] === '' ? null : Number(r[2]),
      active: r[3] === true || String(r[3]).toUpperCase() === 'TRUE', used: usage[code] || 0 };
  });
  var pending = rows_(SHEETS.ORDERS).filter(function (r) { return String(r[O.STATUS - 1]) === 'pending'; }).map(function (r) {
    return { orderId: String(r[0]), created: fmtDate_(new Date(r[O.CREATED - 1])), qty: r[O.QTY - 1], amount: r[O.AMOUNT - 1],
      name: String(r[O.NAME - 1]), phone: String(r[O.PHONE - 1]).replace(/^'/, ''), txId: String(r[O.TXID - 1]), note: String(r[O.NOTE - 1]) };
  }).reverse();
  return { ok: true, tickets: tickets, coupons: coupons, pending: pending, sheetUrl: ss_().getUrl(), open: isOpen_(), closedMessage: closedMessage_() };
}

function adminSetOpen_(body) {
  var open = body.open === true || body.open === 'true';
  var props = PropertiesService.getScriptProperties();
  props.setProperty('REGISTRATION_OPEN', open ? 'yes' : 'no');
  if (body.message != null) {
    var msg = clean_(body.message, 200);
    if (msg) props.setProperty('CLOSED_MESSAGE', msg); else props.deleteProperty('CLOSED_MESSAGE');
  }
  log_('registration', open ? 'ההרשמה נפתחה' : 'ההרשמה נסגרה');
  return { ok: true, open: open, closedMessage: closedMessage_() };
}

function adminAddCoupon_(body) {
  var owner = clean_(body.owner, 60);
  var code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  var limit = body.limit === '' || body.limit == null ? '' : Math.max(1, parseInt(body.limit, 10) || 0);
  if (!owner || code.length < 3) throw userError_('יש להזין שם מורשה וקוד (3 תווים לפחות, אותיות לועזיות/ספרות).');
  if (findCoupon_(code)) throw userError_('קוד זה כבר קיים.');
  sheet_(SHEETS.COUPONS).appendRow([safeCell_(owner), code, limit, true, new Date()]);
  return { ok: true };
}

function adminToggleCoupon_(body) {
  var c = findCoupon_(body.code);
  if (!c) throw userError_('הקוד לא נמצא.');
  sheet_(SHEETS.COUPONS).getRange(c.row, 4).setValue(!c.active);
  return { ok: true };
}

/** אישור ידני של הזמנה שהתשלום עליה אומת בנדרים פלוס אבל ה-CallBack לא הגיע. */
function adminApproveOrder_(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var rowNum = findOrderRow_(O.ID, body.orderId);
    if (!rowNum) throw userError_('ההזמנה לא נמצאה.');
    var order = getOrder_(rowNum);
    if (order.status === 'paid') throw userError_('ההזמנה כבר אושרה.');
    var ref = clean_(body.reference, 40) || order.txId || 'אישור ידני';
    setOrderFields_(order.id, function (row) {
      row[O.STATUS - 1] = 'paid'; row[O.PAID_AT - 1] = new Date();
      row[O.NOTE - 1] = (row[O.NOTE - 1] ? row[O.NOTE - 1] + ' | ' : '') + 'אושר ידנית בממשק הניהול';
    });
    issueTickets_(order.id, 'אשראי - נדרים פלוס', ref, CONFIG.TICKET_PRICE);
  } finally {
    lock.releaseLock();
  }
  notify_(body.orderId);
  return { ok: true };
}

function adminResendSms_(body) {
  var short = String(body.order || '');
  var rowsAll = rows_(SHEETS.ORDERS);
  for (var i = 0; i < rowsAll.length; i++) {
    if (String(rowsAll[i][0]).slice(0, 8) === short) {
      var order = getOrder_(i + 2);
      var ok = sendSms_(order, ticketsForOrder_(order.id));
      if (!ok) throw userError_('שליחת ה-SMS נכשלה.');
      return { ok: true };
    }
  }
  throw userError_('ההזמנה לא נמצאה.');
}

/* ======================= ביצוע ההגרלה (מסך + שליטה) ======================= */
// מתנות בלשונית "מתנות". מצב ההגרלה החי ב-Script property בשם DRAW_STATE.
// מסך ההגרלה ודף הביצוע דוגמים את drawData כל כשנייה וחצי.

var G = { ID: 1, ORDER: 2, NAME: 3, DETAILS: 4, EXTRA: 5, POOL: 6, WIN_NUM: 7, WIN_NAME: 8, WON_AT: 9, NOTE: 10, LINK: 11 };

function seedGifts_() {
  var sh = sheet_(SHEETS.GIFTS);
  if (sh.getLastRow() >= 2 || prop_('GIFTS_SEEDED')) return;
  [['כרטיס טיסה לחצר הרבי בניו יורק', 'בשווי 770$'], ['שטר של דולר מהרבי', ''], ['ספרי בעל הגאולה', '']]
    .forEach(function (g, i) { sh.appendRow([uuid_().slice(0, 10), i + 1, g[0], g[1], '', '', '', '', '']); });
  PropertiesService.getScriptProperties().setProperty('GIFTS_SEEDED', 'yes');
}

function gifts_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('gifts_v1');
  if (hit) return JSON.parse(hit);
  seedGifts_();
  var list = rows_(SHEETS.GIFTS).filter(function (r) { return r[G.ID - 1]; }).map(function (r) {
    var pool = null;
    try { pool = r[G.POOL - 1] ? JSON.parse(r[G.POOL - 1]) : null; } catch (e) { pool = null; }
    return {
      id: String(r[G.ID - 1]), order: Number(r[G.ORDER - 1]) || 0, name: String(r[G.NAME - 1]).replace(/^'/, ''),
      details: String(r[G.DETAILS - 1]).replace(/^'/, ''), extra: String(r[G.EXTRA - 1]).replace(/^'/, ''), pool: pool,
      winnerNum: r[G.WIN_NUM - 1] === '' ? '' : String(r[G.WIN_NUM - 1]), winnerName: String(r[G.WIN_NAME - 1]).replace(/^'/, ''),
      note: String(r[G.NOTE - 1] == null ? '' : r[G.NOTE - 1]).replace(/^'/, ''),
      link: String(r[G.LINK - 1] == null ? '' : r[G.LINK - 1]).replace(/^'/, ''),
      wonAt: r[G.WON_AT - 1] instanceof Date ? r[G.WON_AT - 1].getTime() : (Number(r[G.WON_AT - 1]) || 0)
    };
  });
  list.sort(function (a, b) { return a.order - b.order; });
  cache.put('gifts_v1', JSON.stringify(list), 60);
  return list;
}

/** לשונית מתנות שנוצרה לפני שנוספו עמודות "הודעה למסך" / "קישור להצטרפות" — משלימים כותרות */
function ensureNoteHeader_(sh) {
  if (!sh.getRange(1, G.NOTE).getValue()) sh.getRange(1, G.NOTE).setValue('הודעה למסך').setFontWeight('bold');
  if (!sh.getRange(1, G.LINK).getValue()) sh.getRange(1, G.LINK).setValue('קישור להצטרפות').setFontWeight('bold');
}

/** קישור להצטרפות: מוסיפים https:// אם חסר, ובודקים שזו כתובת אתר תקינה. ריק = בלי קישור. */
function cleanLink_(v) {
  var s = String(v == null ? '' : v).trim().slice(0, 200);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  if (!/^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(s)) throw userError_('הקישור להצטרפות אינו תקין.');
  return s;
}

function giftsChanged_() {
  CacheService.getScriptCache().remove('gifts_v1');
}

function giftRow_(id) {
  var sh = sheet_(SHEETS.GIFTS);
  var last = sh.getLastRow();
  if (last < 2 || !id) return null;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return null;
}

function findGift_(id) {
  var list = gifts_();
  for (var i = 0; i < list.length; i++) if (list[i].id === String(id)) return list[i];
  return null;
}

function drawState_() {
  try { return JSON.parse(prop_('DRAW_STATE')) || { mode: 'idle', v: 0 }; } catch (e) { return { mode: 'idle', v: 0 }; }
}

function setDrawState_(st) {
  st.v = Date.now();
  PropertiesService.getScriptProperties().setProperty('DRAW_STATE', JSON.stringify(st));
  return st;
}

/** משתתפים: כל כרטיס = רשומה (מספר + שם). נשמר במטמון לדקה, מחולק לחלקים (מגבלת 100KB לערך). */
function participants_() {
  var cache = CacheService.getScriptCache();
  var meta = cache.get('participants_v2');
  if (meta) {
    var keys = [];
    for (var k = 0; k < Number(meta); k++) keys.push('participants_v2_' + k);
    var parts = cache.getAll(keys);
    if (keys.every(function (key) { return parts[key] != null; })) {
      try { return JSON.parse(keys.map(function (key) { return parts[key]; }).join('')); } catch (e) {}
    }
  }
  var list = rows_(SHEETS.TICKETS).filter(function (r) { return r[0]; }).map(function (r) {
    return { n: String(r[0]), t: String(r[2]).replace(/^'/, '') };
  });
  try {
    var str = JSON.stringify(list), size = 90000, obj = {}, count = Math.ceil(str.length / size) || 1;
    for (var i = 0; i < count; i++) obj['participants_v2_' + i] = str.slice(i * size, (i + 1) * size);
    cache.putAll(obj, 60);
    cache.put('participants_v2', String(count), 60);
  } catch (e) { /* בלי מטמון — נקרא מהגיליון */ }
  return list;
}

function participantsChanged_() {
  CacheService.getScriptCache().remove('participants_v2');
}

/** הגדרות ההגרלה: showNames — פסי שמות המשתתפים מוצגים במסך; showCount — מספר המשתתפים מוצג;
 *  repeatWinners — כרטיס שזכה נשאר בהגרלה. */
/*  spinSec — כמה שניות נמשכת הגרלה עד שהיא נעצרת לבד (0 = עצירה ידנית בלבד);
 *  winnerSec — כמה זמן הזוכה מוצג בגדול לפני שההגרלה הבאה עוברת למרכז;
 *  autoNext — ההגרלה הבאה מתחילה לבד; autoNextSec — כמה שניות ההגרלה הבאה מוצגת לפני שהיא מתחילה;
 *  smsMin — כמה דקות אחרי הזכייה נשלח SMS לזוכה. */
var DRAW_SETTING_KEYS = { showNames: true, showCount: true, repeatWinners: false, autoNext: false,
  spinSec: 15, winnerSec: 120, autoNextSec: 20, smsMin: 5 };
var DRAW_SETTING_RANGE = { spinSec: [0, 600], winnerSec: [5, 1800], autoNextSec: [3, 600], smsMin: [0, 240] };

function drawSettings_() {
  var d = {}, v = {};
  try { v = JSON.parse(prop_('DRAW_SETTINGS') || '{}'); } catch (e) {}
  Object.keys(DRAW_SETTING_KEYS).forEach(function (k) { d[k] = typeof v[k] === typeof DRAW_SETTING_KEYS[k] ? v[k] : DRAW_SETTING_KEYS[k]; });
  return d;
}

function saveDrawSettings_(body) {
  var d = drawSettings_();
  Object.keys(DRAW_SETTING_KEYS).forEach(function (k) {
    if (typeof DRAW_SETTING_KEYS[k] === 'boolean') { if (typeof body[k] === 'boolean') d[k] = body[k]; return; }
    if (body[k] === undefined || body[k] === null || body[k] === '') return;
    var n = Math.round(Number(body[k]));
    if (isNaN(n)) throw userError_('ערך לא תקין: ' + body[k]);
    var r = DRAW_SETTING_RANGE[k];
    d[k] = Math.min(r[1], Math.max(r[0], n));
  });
  PropertiesService.getScriptProperties().setProperty('DRAW_SETTINGS', JSON.stringify(d));
  log_('draw_settings', JSON.stringify(d));
  return { ok: true, settings: d };
}

function drawData_(body) {
  drawTick_();
  return { ok: true, state: drawState_(), gifts: gifts_(), settings: drawSettings_(), serverNow: Date.now(), smsDue: winSmsDue_() };
}

/** למסך הציבורי: מצב ההגרלה + המתנות והזוכים (שם ומספר כרטיס בלבד — בלי טלפון/מייל). */
function screenData_() {
  drawTick_();
  var ds = drawSettings_();
  return { ok: true, state: drawState_(), gifts: gifts_(), serverNow: Date.now(),
    settings: { showCount: ds.showCount, showNames: ds.showNames, winnerSec: ds.winnerSec, autoNext: ds.autoNext, autoNextSec: ds.autoNextSec } };
}

/** בדיקה תקופתית — רצה בכל קריאה של המסך / דף הניהול (כל שנייה וחצי):
 *  עצירה אוטומטית כשנגמר זמן ההגרלה, התחלה אוטומטית של ההגרלה הבאה, ושליחת SMS לזוכים שהגיע זמנם. */
function drawTick_() {
  try {
    var st = drawState_(), now = Date.now();
    if (st.mode === 'spinning' && st.stopAt && now >= st.stopAt) {
      drawStop_({ id: st.giftId, auto: true });
    } else if (st.mode === 'result' && st.at) {
      var ds = drawSettings_();
      if (ds.autoNext && now >= st.at + (ds.winnerSec + ds.autoNextSec) * 1000) {
        var lock = LockService.getScriptLock();
        if (lock.tryLock(3000)) {
          try {
            var cur = drawState_();
            if (cur.v === st.v) {
              giftsChanged_();
              var next = nextGift_();
              if (next && candidates_(next).length) { drawStart_({ id: next.id, auto: true }); log_('draw_auto_next', next.name); }
            }
          } finally { lock.releaseLock(); }
        }
      }
    }
    if (prop_('WIN_SMS_DUE')) {
      var l2 = LockService.getScriptLock();
      if (l2.tryLock(0)) { try { flushDueWinSms_(false); } finally { l2.releaseLock(); } }
    }
  } catch (e) { log_('draw_tick_error', e.message); }
}

/** המתנה הבאה בתור: המספר הנמוך ביותר שעוד לא זכו בה. */
function nextGift_() {
  return gifts_().filter(function (g) { return !g.winnerName; })[0] || null;
}

/** למסך הציבורי: רק השמות שעל הכרטיסים. */
function screenNames_() {
  return { ok: true, names: participants_().map(function (p) { return p.t; }) };
}

function drawNames_() {
  return { ok: true, participants: participants_() };
}

/** names: מערך שמות לרשימה של המתנה הזאת בלבד (בהגרלה נוספת). [] = כל כרטיסי ההגרלה. לא נשלח = בלי שינוי. */
function poolCell_(names) {
  var list = names.map(function (x) { return clean_(x, 60); }).filter(String).slice(0, 1000);
  if (list.length === 1) throw userError_('ברשימת השמות צריכים להיות לפחות 2 שמות (או להשאיר ריק = כל כרטיסי ההגרלה).');
  return list.length ? JSON.stringify(list) : '';
}

function giftSave_(body) {
  var name = clean_(body.name, 80);
  var details = clean_(body.details, 120);
  if (!name) throw userError_('יש להזין את שם המתנה.');
  var hasNames = Array.isArray(body.names);
  var sh = sheet_(SHEETS.GIFTS);
  if (body.id) {
    var row = giftRow_(body.id);
    if (!row) throw userError_('המתנה לא נמצאה.');
    var g = findGift_(body.id);
    var st = drawState_();
    if (hasNames && st.mode === 'spinning' && st.giftId === String(body.id)) throw userError_('אי אפשר לשנות את רשימת השמות בזמן שמגרילים אותה.');
    sh.getRange(row, G.NAME, 1, 2).setValues([[safeCell_(name), safeCell_(details)]]);
    if (hasNames && g && g.extra) sh.getRange(row, G.POOL).setValue(poolCell_(body.names));
  } else {
    var all = gifts_();
    var extra = clean_(body.extra, 60), pool = '', note = '', link = '';
    // מקום המתנה החדשה: מיד אחרי המתנה האחרונה של אותה קבוצה (ההגרלה הגדולה / אותה הגרלה נוספת),
    // והמתנות שאחריה זזות מקום אחד — כדי שמתנה להגרלה הגדולה לא תופיע אחרי ההגרלות הנוספות
    var same = all.filter(function (x) { return x.extra === extra; });
    var max = (same.length ? same : all).reduce(function (m, x) { return Math.max(m, x.order); }, 0);
    var after = all.filter(function (x) { return x.order > max; });
    if (after.length) {
      after.forEach(function (x) { var r = giftRow_(x.id); if (r) sh.getRange(r, G.ORDER).setValue(x.order + 1); });
    }
    if (extra) {
      var sib = all.filter(function (x) { return x.extra === extra; })[0];
      if (!sib) throw userError_('ההגרלה הנוספת לא נמצאה.');
      pool = hasNames ? poolCell_(body.names) : (sib.pool && sib.pool.length ? JSON.stringify(sib.pool) : '');
      note = sib.note || '';
      link = sib.link || '';
    }
    ensureNoteHeader_(sh);
    sh.appendRow([uuid_().slice(0, 10), max + 1, safeCell_(name), safeCell_(details), safeCell_(extra), pool, '', '', '', safeCell_(note), link]);
  }
  giftsChanged_();
  return { ok: true, gifts: gifts_() };
}

function giftDelete_(body) {
  var st = drawState_();
  if (st.giftId === String(body.id) && st.mode === 'spinning') throw userError_('אי אפשר למחוק מתנה שמוגרלת כרגע.');
  var row = giftRow_(body.id);
  if (!row) throw userError_('המתנה לא נמצאה.');
  sheet_(SHEETS.GIFTS).deleteRow(row);
  giftsChanged_();
  if (st.giftId === String(body.id)) setDrawState_({ mode: 'board' });
  return { ok: true, gifts: gifts_() };
}

/** הזזה למעלה/למטה בתוך אותה קבוצה (התוכנית או אותה הגרלה נוספת). */
function giftMove_(body) {
  var list = gifts_();
  var g = findGift_(body.id);
  if (!g) throw userError_('המתנה לא נמצאה.');
  var group = list.filter(function (x) { return x.extra === g.extra; });
  var idx = group.indexOf(group.filter(function (x) { return x.id === g.id; })[0]);
  var other = group[idx + (body.dir === 'up' ? -1 : 1)];
  if (!other) return { ok: true, gifts: list };
  var sh = sheet_(SHEETS.GIFTS);
  sh.getRange(giftRow_(g.id), G.ORDER).setValue(other.order);
  sh.getRange(giftRow_(other.id), G.ORDER).setValue(g.order);
  giftsChanged_();
  return { ok: true, gifts: gifts_() };
}

/** מספור ידני: מספר לכל מתנה, רציף על פני כל ההגרלות יחד. המתנה הבאה = המספר הנמוך ביותר שעוד לא זכו בה. */
function giftNumbers_(body) {
  var list = Array.isArray(body.orders) ? body.orders : [];
  var seen = {};
  list.forEach(function (x) {
    var n = Number(x && x.n);
    if (!(n >= 1 && n <= 999 && Math.floor(n) === n)) throw userError_('מספר לא תקין: ' + (x && x.n));
    if (seen[n]) throw userError_('המספר ' + n + ' מופיע פעמיים.');
    seen[n] = 1;
  });
  var sh = sheet_(SHEETS.GIFTS);
  list.forEach(function (x) { var r = giftRow_(String(x.id)); if (r) sh.getRange(r, G.ORDER).setValue(Number(x.n)); });
  giftsChanged_();
  return { ok: true, gifts: gifts_() };
}

/** ביטול זכייה (למשל הזוכה לא נמצא באולם) — אפשר להגריל שוב. */
function giftReset_(body) {
  var g = findGift_(body.id);
  if (!g) throw userError_('המתנה לא נמצאה.');
  log_('draw_reset', g.name + ' — בוטלה זכייה של ' + g.winnerName + ' ' + g.winnerNum);
  unqueueWinSms_(g.id);
  sheet_(SHEETS.GIFTS).getRange(giftRow_(g.id), G.WIN_NUM, 1, 3).setValues([['', '', '']]);
  giftsChanged_();
  var st = drawState_();
  if (st.giftId === g.id) setDrawState_({ mode: 'board' });
  return { ok: true, gifts: gifts_() };
}

/** הגרלה שלא לפי התוכנית: כותרת + מתנות + רשימת שמות משלה (ריק = כל המשתתפים). */
function extraCreate_(body) {
  var title = clean_(body.title, 60);
  var giftNames = (Array.isArray(body.gifts) ? body.gifts : []).map(function (x) { return clean_(x, 80); }).filter(String);
  var names = (Array.isArray(body.names) ? body.names : []).map(function (x) { return clean_(x, 60); }).filter(String).slice(0, 1000);
  if (!title) throw userError_('יש לתת שם להגרלה הנוספת.');
  if (!giftNames.length) throw userError_('יש להזין לפחות מתנה אחת.');
  if (names.length === 1) throw userError_('ברשימת השמות צריכים להיות לפחות 2 שמות (או להשאיר ריק = כל המשתתפים).');
  if (gifts_().some(function (g) { return g.extra === title; })) throw userError_('כבר קיימת הגרלה נוספת בשם הזה.');
  var max = gifts_().reduce(function (m, g) { return Math.max(m, g.order); }, 0);
  var pool = names.length ? JSON.stringify(names) : '';
  var note = clean_(body.note, 200);
  var link = cleanLink_(body.link);
  var rows = giftNames.map(function (n, i) { return [uuid_().slice(0, 10), max + 1 + i, safeCell_(n), '', safeCell_(title), pool, '', '', '', safeCell_(note), link]; });
  ensureNoteHeader_(sheet_(SHEETS.GIFTS));
  var sh = sheet_(SHEETS.GIFTS);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  giftsChanged_();
  return { ok: true, gifts: gifts_() };
}

/** עריכת הגרלה נוספת: שם, ורשימת השמות (ריק = כל כרטיסי ההגרלה). זוכים שכבר נבחרו נשארים. */
function extraUpdate_(body) {
  var oldTitle = clean_(body.oldTitle, 60);
  var title = clean_(body.title, 60);
  var setPool = Array.isArray(body.names);
  if (!oldTitle || !title) throw userError_('יש לתת שם להגרלה הנוספת.');
  var pool = setPool ? poolCell_(body.names) : null;
  var list = gifts_();
  var mine = list.filter(function (g) { return g.extra === oldTitle; });
  if (!mine.length) throw userError_('ההגרלה הנוספת לא נמצאה.');
  if (title !== oldTitle && list.some(function (g) { return g.extra === title; })) throw userError_('כבר קיימת הגרלה נוספת בשם הזה.');
  var st = drawState_();
  if (setPool && st.mode === 'spinning' && mine.some(function (g) { return g.id === st.giftId; })) throw userError_('אי אפשר לערוך בזמן שמגרילים בהגרלה הזאת.');
  var sh = sheet_(SHEETS.GIFTS);
  var setNote = typeof body.note === 'string', note = setNote ? clean_(body.note, 200) : '';
  var setLink = typeof body.link === 'string', link = setLink ? cleanLink_(body.link) : '';
  if (setNote || setLink) ensureNoteHeader_(sh);
  mine.forEach(function (g) {
    var r = giftRow_(g.id);
    sh.getRange(r, G.EXTRA).setValue(safeCell_(title));
    if (setPool) sh.getRange(r, G.POOL).setValue(pool);
    if (setNote) sh.getRange(r, G.NOTE).setValue(safeCell_(note));
    if (setLink) sh.getRange(r, G.LINK).setValue(link);
  });
  giftsChanged_();
  return { ok: true, gifts: gifts_() };
}

/** מצב המסך: idle = ברוכים הבאים, board = לוח ההגרלה והזוכים. */
function drawMode_(body) {
  var mode = body.mode === 'board' ? 'board' : 'idle';
  return { ok: true, state: setDrawState_({ mode: mode, at: Date.now() }) };
}

function drawStart_(body) {
  var g = findGift_(body.id);
  if (!g) throw userError_('המתנה לא נמצאה.');
  if (g.winnerName) throw userError_('במתנה הזאת כבר נבחר זוכה.');
  if (!candidates_(g).length) throw userError_('אין משתתפים שעוד לא זכו להגרלה הזאת.');
  var sec = drawSettings_().spinSec;
  if (body.spinSec !== undefined && body.spinSec !== null && body.spinSec !== '') {
    sec = Math.min(600, Math.max(0, Math.round(Number(body.spinSec)) || 0));
    if (sec !== drawSettings_().spinSec) saveDrawSettings_({ spinSec: sec }); // הערך האחרון נשמר כברירת מחדל
  }
  var now = Date.now();
  return { ok: true, state: setDrawState_({ mode: 'spinning', giftId: g.id, at: now, spinSec: sec, stopAt: sec ? now + sec * 1000 : 0 }) };
}

/** רשימת המועמדים למתנה. ברירת מחדל: כרטיס שזכה יוצא מההגרלה (ברשימה נוספת — שם שכבר זכה בה).
 *  כשבהגדרות נבחר "כרטיס שזכה נשאר בהגרלה" — כולם משתתפים תמיד. */
function candidates_(g) {
  var all = gifts_();
  var repeat = drawSettings_().repeatWinners;
  if (g.pool && g.pool.length) {
    if (repeat) return g.pool.map(function (n) { return { n: '', t: n }; });
    var won = {};
    all.forEach(function (x) { if (x.extra === g.extra && x.winnerName) won[x.winnerName] = (won[x.winnerName] || 0) + 1; });
    return g.pool.filter(function (n) {
      if (won[n]) { won[n]--; return false; }
      return true;
    }).map(function (n) { return { n: '', t: n }; });
  }
  var wonNums = {};
  if (!repeat) all.forEach(function (x) { if (x.winnerNum) wonNums[x.winnerNum] = true; });
  participantsChanged_();
  return participants_().filter(function (p) { return !wonNums[p.n]; });
}

function drawStop_(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    giftsChanged_();
    var g = findGift_(body.id);
    if (!g) throw userError_('המתנה לא נמצאה.');
    if (g.winnerName) return { ok: true, state: drawState_(), already: true };
    var cur = drawState_();
    if (body.auto && !(cur.mode === 'spinning' && cur.giftId === g.id)) return { ok: true, state: cur, already: true };
    var c = candidates_(g);
    if (!c.length) throw userError_('אין משתתפים שעוד לא זכו.');
    var pick = c[Math.floor(secureRandom_() * c.length)];
    var now = new Date(Date.now());
    sheet_(SHEETS.GIFTS).getRange(giftRow_(g.id), G.WIN_NUM, 1, 3).setValues([[pick.n, safeCell_(pick.t), now]]);
    giftsChanged_();
    log_('draw_win', g.name + ' (' + (g.extra || 'התוכנית') + '): ' + pick.t + ' ' + pick.n + ' מתוך ' + c.length);
    if (pick.n) queueWinSms_(g.id);
    var st = setDrawState_({ mode: 'result', giftId: g.id, winner: { n: pick.n, t: pick.t }, at: now.getTime() });
    return { ok: true, state: st, gifts: gifts_() };
  } finally {
    lock.releaseLock();
  }
}

/** מספר אקראי בטווח [0,1) מתוך UUID (אקראיות קריפטוגרפית של Java). */
function secureRandom_() {
  var hex = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  return parseInt(hex, 16) / Math.pow(16, 12);
}

/* =====================================================================
 *  הגרלת חנוכה — אתר דיווח יומי (chanukah/)
 *  נרשמים בטלפון, מוסיפים עד 8 ילדים (יותר — באישור מנהל), ומדווחים כל ערב:
 *  הדלקה, צדקה, 12 הפסוקים — כל משימה = כרטיס. בונוס "הדלקת חסד" = 5 כרטיסים לילד.
 *  כניסה חוזרת בקוד SMS. תמונות (רשות) נשמרות בלשונית "חנוכה תמונות" בגיליון.
 * ===================================================================== */
var H = {
  FIRST_NIGHT: '2026-12-04', // ערב נר ראשון — יום שישי, אור לכ"ה כסלו תשפ"ז (אפשר לדרוס ב-HANUKKAH_FIRST_NIGHT)
  NIGHTS: 8,
  MAX_KIDS: 8,
  BONUS_TICKETS: 5,
  DRAW_AT: '2026-12-14T20:00:00+02:00', // ההגרלה: יום שני ד' טבת (14.12) בשעה 20:00 בשידור חי — עד אז נרשמים ומדווחים (HANUKKAH_DRAW_AT)
  TASKS: ['candle', 'tzedaka', 'pesukim'],
  BONUS_KINDS: ['שכנים', 'ניצולי שואה', 'אנשים מבוגרים', 'מאושפזים במרכז הרפואי', 'אחר']
};
var HS = { FAM: 'חנוכה משפחות', KIDS: 'חנוכה ילדים', REP: 'חנוכה דיווחים', PHOTOS: 'חנוכה תמונות' };
HEADERS[HS.FAM] = ['טלפון', 'שם ההורה', 'נרשם', 'עודכן', 'מקסימום ילדים', 'בקשה למנהל', 'מאשר תמונת זוכה באתר', 'תושב/ת עפולה', 'מסכים/ה לקבל עדכונים'];
HEADERS[HS.KIDS] = ['מזהה', 'טלפון', 'שם הילד/ה', 'סטטוס', 'נוסף'];
HEADERS[HS.REP] = ['מפתח', 'מזהה ילד', 'טלפון', 'לילה', 'הדלקה', 'צדקה', '12 פסוקים', 'הדלקת חסד', 'עם מי', 'עודכן'];
HEADERS[HS.PHOTOS] = ['זמן', 'טלפון', 'סוג', 'מיקום', 'שם הקובץ', 'תמונה', 'תמונה מוקטנת (לדף הניהול)', 'ילדים בתמונה'];

function hFirstNight_() { return prop_('HANUKKAH_FIRST_NIGHT') || H.FIRST_NIGHT; }
function hTodayStr_() { return Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd'); }
/** כמה ערבים כבר נפתחו לדיווח (ערב N נפתח ביום של אותו ערב). */
function hOpenNights_() {
  var a = new Date(hFirstNight_() + 'T00:00:00Z'), b = new Date(hTodayStr_() + 'T00:00:00Z');
  var n = Math.floor((b - a) / 86400000) + 1;
  return Math.max(0, Math.min(H.NIGHTS, n));
}
function hDrawAt_() { return prop_('HANUKKAH_DRAW_AT') || H.DRAW_AT; }
/** ההרשמה והדיווח: auto = נסגר בשעת ההגרלה; open = פתוח ידנית עד שלוחצים "התחלה"; closed = סגור ידנית. */
function hRegMode_() { return prop_('HANUKKAH_REG') || 'auto'; }
function hClosed_() {
  if (prop_('HANUKKAH_LOCKED') === '1') return true;
  var m = hRegMode_();
  if (m === 'open') return false;
  if (m === 'closed') return true;
  return Date.now() >= new Date(hDrawAt_()).getTime() + 30000;   // 30 שניות חסד למי שבאמצע דיווח
}

/* ---- כניסה: קוד SMS + טוקן חתום (בלי לשמור סשנים) ---- */
function hSecret_() {
  var s = prop_('HANUKKAH_SECRET');
  if (!s) { s = uuid_() + uuid_(); PropertiesService.getScriptProperties().setProperty('HANUKKAH_SECRET', s); }
  return s;
}
function hSign_(phone, exp) {
  var raw = Utilities.computeHmacSha256Signature(phone + '|' + exp, hSecret_());
  return Utilities.base64EncodeWebSafe(raw).replace(/=+$/, '');
}
function hToken_(phone) { var exp = Date.now() + 30 * 86400000; return phone + '.' + exp + '.' + hSign_(phone, exp); }
function hAuth_(body) {
  var p = String(body.htoken || '').split('.');
  if (p.length === 3 && Number(p[1]) > Date.now() && hSign_(p[0], p[1]) === p[2]) return p[0];
  throw userError_('צריך להתחבר מחדש — הזינו את הטלפון ונשלח קוד.');
}

function hFamRow_(phone) {
  var sh = sheet_(HS.FAM), last = sh.getLastRow();
  if (last < 2) return 0;
  var v = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).replace(/^'/, '') === phone) return i + 2;
  return 0;
}

function hOtpSend_(body) {
  var phone = normalizePhone_(body.phone);
  if (!phone || !/^05/.test(phone)) throw userError_('נא להזין מספר טלפון נייד תקין.');
  if (!hFamRow_(phone)) return { ok: true, exists: false };
  var cache = CacheService.getScriptCache();
  var cnt = Number(cache.get('hotp_n_' + phone) || 0);
  if (cnt >= 4) throw userError_('נשלחו כבר כמה קודים. נסו שוב בעוד כמה דקות.');
  var code = String(Math.floor(100000 + secureRandom_() * 900000));
  cache.put('hotp_' + phone, code, 600);
  cache.put('hotp_n_' + phone, String(cnt + 1), 900);
  cache.remove('hotp_f_' + phone);
  var ok = false;
  try { ok = sendSmsTo_(phone, 'קוד הכניסה לאתר הדיווח של חנוכה: ' + code + '\nבית חב"ד עפולה • חנוכה שמח!'); } catch (e) { log_('sms_error', 'hotp ' + e.message); }
  if (!ok) throw userError_('לא הצלחנו לשלוח SMS כרגע. נסו שוב בעוד רגע.');
  return { ok: true, exists: true, sent: true };
}

function hOtpVerify_(body) {
  var phone = normalizePhone_(body.phone);
  if (!phone) throw userError_('מספר טלפון לא תקין.');
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('hotp_f_' + phone) || 0);
  if (fails >= 5) throw userError_('יותר מדי ניסיונות. בקשו קוד חדש.');
  var code = cache.get('hotp_' + phone);
  if (!code || String(body.code || '').replace(/\D/g, '') !== code) {
    cache.put('hotp_f_' + phone, String(fails + 1), 600);
    throw userError_('הקוד לא נכון או שפג תוקפו.');
  }
  cache.remove('hotp_' + phone);
  return { ok: true, htoken: hToken_(phone), data: hData_(phone) };
}

/* ---- רישום ראשון (בלי קוד) ---- */
function hRegister_(body) {
  if (hClosed_()) throw userError_('ההרשמה לאתר הדיווח הסתיימה.');
  var phone = normalizePhone_(body.phone);
  if (!phone || !/^05/.test(phone)) throw userError_('נא להזין מספר טלפון נייד תקין.');
  var parent = clean_(body.parentName, 60);
  if (!parent) throw userError_('נא להזין שם.');
  var kids = (Array.isArray(body.kids) ? body.kids : []).map(function (k) { return clean_(k && k.name != null ? k.name : k, 40); }).filter(Boolean);
  if (!kids.length) throw userError_('נא להזין לפחות שם של ילד/ה אחד/ת.');
  if (kids.length > 30) throw userError_('אפשר לרשום עד 30 ילדים.');
  if (!body.consent) throw userError_('יש לאשר את תנאי ההשתתפות.');
  if (!body.resident) throw userError_('ההגרלה מיועדת לתושבי עפולה — יש לאשר שאתם תושבי עפולה.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (hFamRow_(phone)) throw userError_('הטלפון הזה כבר רשום. להתחברות נשלח אליו קוד ב-SMS.');
    var now = new Date();
    sheet_(HS.FAM).appendRow(["'" + phone, safeCell_(parent), now, now, H.MAX_KIDS, kids.length > H.MAX_KIDS ? 'ביקש ' + kids.length + ' ילדים' : '', !!body.photoOk, true, !!body.updatesOk]);
    var ksh = sheet_(HS.KIDS);
    kids.forEach(function (n, i) { ksh.appendRow([uuid_().slice(0, 12), "'" + phone, safeCell_(n), i < H.MAX_KIDS ? 'פעיל' : 'ממתין לאישור', now]); });
    log_('hanukkah_register', phone + ' ' + parent + ' (' + kids.length + ')');
  } finally { lock.releaseLock(); }
  return { ok: true, htoken: hToken_(phone), data: hData_(phone) };
}

/* ---- נתוני משפחה ---- */
function hBool_(v) { return v === true || v === 'TRUE'; }
/** שורת דיווח → אובייקט. 'B' = דיווח בונוס ישן (פעם אחת לכל החג); בלילות: 3 משימות + הדלקת חסד של אותו לילה. */
function hParseRep_(r) {
  return String(r[3]) === 'B' ? { done: hBool_(r[7]), with: String(r[8] || '') }
    : { candle: hBool_(r[4]), tzedaka: hBool_(r[5]), pesukim: hBool_(r[6]), chesed: hBool_(r[7]), with: String(r[8] || '') };
}

function hData_(phone) {
  var fr = hFamRow_(phone);
  if (!fr) throw userError_('הטלפון לא רשום.');
  var f = sheet_(HS.FAM).getRange(fr, 1, 1, HEADERS[HS.FAM].length).getValues()[0];
  var kids = rows_(HS.KIDS).filter(function (r) { return String(r[1]).replace(/^'/, '') === phone && r[3] !== 'הוסר'; })
    .map(function (r) { return { id: String(r[0]), name: String(r[2]).replace(/^'/, ''), status: String(r[3]) }; });
  var reps = {};
  rows_(HS.REP).forEach(function (r) {
    if (String(r[2]).replace(/^'/, '') !== phone) return;
    var kid = String(r[1]), night = String(r[3]);
    (reps[kid] = reps[kid] || {})[night] = hParseRep_(r);
  });
  var photos = rows_(HS.PHOTOS).filter(function (r) { return String(r[1]).replace(/^'/, '') === phone; })
    .map(function (r) { return { kind: String(r[2]), at: r[0], kids: String(r[7] || '').split(',').filter(Boolean) }; });
  kids.forEach(function (k) { k.reports = reps[k.id] || {}; k.tickets = hKidTickets_(k); });
  return {
    phone: phone, parentName: String(f[1]).replace(/^'/, ''), maxKids: Number(f[4]) || H.MAX_KIDS, request: String(f[5] || ''),
    photoOk: f[6] === true || f[6] === 'TRUE', drawAt: hDrawAt_(),
    kids: kids, photos: photos, openNights: hOpenNights_(), closed: hClosed_(), firstNight: hFirstNight_(),
    total: kids.reduce(function (s, k) { return s + k.tickets; }, 0)
  };
}

function hKidTickets_(k) {
  if (k.status !== 'פעיל') return 0;
  var t = 0;
  var chesedNights = 0, legacy = false;
  Object.keys(k.reports || {}).forEach(function (n) {
    var r = k.reports[n];
    if (n === 'B') { legacy = !!r.done; return; }
    H.TASKS.forEach(function (x) { if (r[x]) t++; });
    if (r.chesed) chesedNights++;
  });
  if (!chesedNights && legacy) chesedNights = 1; // דיווח בונוס מהגרסה הקודמת
  t += chesedNights * H.BONUS_TICKETS;
  return t;
}

function hInfo_() { return { ok: true, drawAt: hDrawAt_(), openNights: hOpenNights_(), closed: hClosed_(), firstNight: hFirstNight_(), stats: hStats_() }; }

/** סיכום ציבורי: כמה כרטיסים נצברו מכל סוג דיווח (מתעדכן כל דקה). */
function hStats_() {
  var cache = CacheService.getScriptCache(), c = cache.get('h_stats');
  if (c) return JSON.parse(c);
  var active = {};
  rows_(HS.KIDS).forEach(function (r) { if (r[3] === 'פעיל') active[String(r[0])] = 1; });
  var st = { candle: 0, tzedaka: 0, pesukim: 0, bonus: 0, kids: Object.keys(active).length };
  rows_(HS.REP).forEach(function (r) {
    if (!active[String(r[1])]) return;
    var x = hParseRep_(r);
    if (String(r[3]) === 'B') { if (x.done) st.bonus += H.BONUS_TICKETS; return; }
    if (x.candle) st.candle++; if (x.tzedaka) st.tzedaka++; if (x.pesukim) st.pesukim++; if (x.chesed) st.bonus += H.BONUS_TICKETS;
  });
  st.total = st.candle + st.tzedaka + st.pesukim + st.bonus;
  cache.put('h_stats', JSON.stringify(st), 60);
  return st;
}
function hMe_(body) { return { ok: true, data: hData_(hAuth_(body)) }; }

/* ---- שמירת דיווחים / ילדים ---- */
function hSave_(body) {
  var phone = hAuth_(body);
  if (hClosed_()) throw userError_('הדיווח לחנוכה הסתיים — תודה לכל המשתתפים!');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var fr = hFamRow_(phone);
    if (!fr) throw userError_('הטלפון לא רשום.');
    var fsh = sheet_(HS.FAM), now = new Date();
    var maxKids = Number(fsh.getRange(fr, 5).getValue()) || H.MAX_KIDS;
    if (body.parentName != null && clean_(body.parentName, 60)) fsh.getRange(fr, 2).setValue(safeCell_(clean_(body.parentName, 60)));
    if (typeof body.photoOk === 'boolean') fsh.getRange(fr, 7).setValue(body.photoOk);
    fsh.getRange(fr, 4).setValue(now);

    // ילדים: הוספה / שינוי שם / הסרה
    var ksh = sheet_(HS.KIDS);
    var krows = rows_(HS.KIDS), mine = {};
    krows.forEach(function (r, i) { if (String(r[1]).replace(/^'/, '') === phone) mine[String(r[0])] = { row: i + 2, status: String(r[3]) }; });
    var activeCount = Object.keys(mine).filter(function (id) { return mine[id].status === 'פעיל'; }).length;
    (Array.isArray(body.kids) ? body.kids : []).forEach(function (k) {
      var name = clean_(k.name, 40);
      if (k.id && mine[k.id]) {
        if (k.remove) { if (mine[k.id].status === 'פעיל') activeCount--; ksh.getRange(mine[k.id].row, 4).setValue('הוסר'); mine[k.id].status = 'הוסר'; }
        else if (name) ksh.getRange(mine[k.id].row, 3).setValue(safeCell_(name));
      } else if (!k.id && name) {
        var st = activeCount < maxKids ? 'פעיל' : 'ממתין לאישור';
        if (st === 'פעיל') activeCount++;
        var id = uuid_().slice(0, 12);
        ksh.appendRow([id, "'" + phone, safeCell_(name), st, now]);
        mine[id] = { row: ksh.getLastRow(), status: st };
        if (st !== 'פעיל') fsh.getRange(fr, 6).setValue('ביקש להוסיף ילדים מעבר ל-' + maxKids + ' (' + fmtDate_(now) + ')');
      }
    });

    // דיווחים
    var open = hOpenNights_();
    var rsh = sheet_(HS.REP), last = rsh.getLastRow();
    var keys = last >= 2 ? rsh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var idx = {}; keys.forEach(function (k, i) { idx[k] = i + 2; });
    var appends = [];
    (Array.isArray(body.reports) ? body.reports : []).forEach(function (r) {
      var kid = String(r.kidId || '');
      if (!mine[kid] || mine[kid].status === 'הוסר') return;
      var night = String(r.night);
      var row;
      if (night === 'B') {
        row = [kid + ':B', kid, "'" + phone, 'B', '', '', '', !!r.done, safeCell_(clean_(r.with, 60)), now];
      } else {
        var n = Number(night);
        if (!(n >= 1 && n <= open)) return; // ערב שעוד לא הגיע
        row = [kid + ':' + n, kid, "'" + phone, n, !!r.candle, !!r.tzedaka, !!r.pesukim, !!r.chesed, r.chesed ? safeCell_(clean_(r.with, 60)) : '', now];
      }
      if (idx[row[0]]) rsh.getRange(idx[row[0]], 1, 1, row.length).setValues([row]);
      else { appends.push(row); idx[row[0]] = -1; }
    });
    if (appends.length) rsh.getRange(rsh.getLastRow() + 1, 1, appends.length, appends[0].length).setValues(appends);
  } finally { lock.releaseLock(); }
  return { ok: true, data: hData_(phone) };
}

/* ---- תמונה (רשות): נשמרת כתמונה בתוך לשונית "חנוכה תמונות" בגיליון (בלי הרשאת Drive נוספת) ---- */
function hPhoto_(body) {
  var phone = hAuth_(body);
  var kind = String(body.kind || '');
  if (!/^(night[1-8]|chesed[1-8]|bonus)$/.test(kind)) throw userError_('סוג תמונה לא תקין.');
  var myKids = {};
  rows_(HS.KIDS).forEach(function (r) { if (String(r[1]).replace(/^'/, '') === phone && r[3] !== 'הוסר') myKids[String(r[0])] = 1; });
  var kidIds = (Array.isArray(body.kids) ? body.kids : []).map(String).filter(function (id) { return myKids[id]; });
  var m = String(body.data || '').match(/^data:image\/(jpeg|png);base64,(.+)$/);
  if (!m) throw userError_('קובץ התמונה לא תקין.');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > 1900 * 1024) throw userError_('התמונה גדולה מדי.');
  var cache = CacheService.getScriptCache(), n = Number(cache.get('hph_' + phone) || 0);
  if (n >= 30) throw userError_('הועלו הרבה תמונות היום. נסו מחר.');
  cache.put('hph_' + phone, String(n + 1), 21600);
  var name = phone + '_' + kind + '_' + Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'MMdd-HHmmss') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = sheet_(HS.PHOTOS);
    var thumb = String(body.thumb || '');
    if (!/^data:image\/jpeg;base64,/.test(thumb) || thumb.length > 45000) thumb = '';
    sh.appendRow([new Date(), "'" + phone, kind, 'תמונה בעמודה F', name, '', thumb, kidIds.join(',')]);
    var row = sh.getLastRow();
    sh.setRowHeight(row, 160);
    var img = sh.insertImage(Utilities.newBlob(bytes, 'image/' + m[1], name), 6, row);
    var h = img.getHeight(), w = img.getWidth();
    if (h > 150) { img.setWidth(Math.round(w * 150 / h)).setHeight(150); }
  } finally { lock.releaseLock(); }
  return { ok: true, data: hData_(phone) };
}

/* ---- ניהול ---- */
function hAdmin_() {
  var kidsBy = {}, reps = {};
  rows_(HS.REP).forEach(function (r) {
    var kid = String(r[1]), night = String(r[3]);
    (reps[kid] = reps[kid] || {})[night] = hParseRep_(r);
  });
  rows_(HS.KIDS).forEach(function (r) {
    if (r[3] === 'הוסר') return;
    var k = { id: String(r[0]), name: String(r[2]).replace(/^'/, ''), status: String(r[3]) };
    k.reports = reps[k.id] || {}; k.tickets = hKidTickets_(k);
    k.nights = Object.keys(k.reports).filter(function (n) { return n !== 'B'; }).length;
    k.grid = [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { var x = k.reports[n] || {}; return (x.candle ? 'c' : '') + (x.tzedaka ? 't' : '') + (x.pesukim ? 'p' : '') + (x.chesed ? 'h' : ''); });
    k.bonus = k.grid.filter(function (g) { return g.indexOf('h') >= 0; }).length || (k.reports.B && k.reports.B.done ? 1 : 0);
    delete k.reports;
    (kidsBy[String(r[1]).replace(/^'/, '')] = kidsBy[String(r[1]).replace(/^'/, '')] || []).push(k);
  });
  var photos = {};
  rows_(HS.PHOTOS).forEach(function (r) { var p = String(r[1]).replace(/^'/, ''); (photos[p] = photos[p] || []).push({ kind: String(r[2]), url: String(r[3]), at: r[0] }); });
  var fams = rows_(HS.FAM).map(function (r) {
    var phone = String(r[0]).replace(/^'/, ''), kids = kidsBy[phone] || [];
    return { phone: phone, parentName: String(r[1]).replace(/^'/, ''), created: r[2], updated: r[3], maxKids: Number(r[4]) || H.MAX_KIDS,
      request: String(r[5] || ''), photoOk: r[6] === true || r[6] === 'TRUE', updatesOk: r[8] === true || r[8] === 'TRUE', kids: kids, photos: photos[phone] || [], total: kids.reduce(function (s, k) { return s + k.tickets; }, 0),
      pending: kids.filter(function (k) { return k.status !== 'פעיל'; }).length };
  });
  return { ok: true, families: fams, openNights: hOpenNights_(), closed: hClosed_(), firstNight: hFirstNight_(), drawAt: hDrawAt_() };
}

/** דף הניהול: כל התמונות (מוקטנות) עם שם המשפחה. */
function hPhotos_() {
  var names = {}, kidName = {};
  rows_(HS.FAM).forEach(function (r) { names[String(r[0]).replace(/^'/, '')] = String(r[1]).replace(/^'/, ''); });
  rows_(HS.KIDS).forEach(function (r) { kidName[String(r[0])] = String(r[2]).replace(/^'/, ''); });
  var list = rows_(HS.PHOTOS).map(function (r, i) {
    var phone = String(r[1]).replace(/^'/, '');
    return { row: i + 2, at: r[0], phone: phone, parent: names[phone] || '', kind: String(r[2]), thumb: String(r[6] || ''),
      kids: String(r[7] || '').split(',').filter(Boolean).map(function (id) { return kidName[id] || ''; }).filter(Boolean) };
  }).reverse();
  return { ok: true, photos: list, sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl() + '#gid=' + sheet_(HS.PHOTOS).getSheetId() };
}

/** אישור מנהל לילדים מעבר ל-8: מעלה את המקסימום ומפעיל את הממתינים. */
function hApprove_(body) {
  var phone = normalizePhone_(body.phone);
  var fr = phone && hFamRow_(phone);
  if (!fr) throw userError_('המשפחה לא נמצאה.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ksh = sheet_(HS.KIDS), rows = rows_(HS.KIDS), active = 0;
    rows.forEach(function (r, i) {
      if (String(r[1]).replace(/^'/, '') !== phone) return;
      if (r[3] === 'ממתין לאישור' && !body.reject) { ksh.getRange(i + 2, 4).setValue('פעיל'); active++; }
      else if (r[3] === 'ממתין לאישור' && body.reject) ksh.getRange(i + 2, 4).setValue('הוסר');
      else if (r[3] === 'פעיל') active++;
    });
    var fsh = sheet_(HS.FAM);
    fsh.getRange(fr, 5).setValue(Math.max(H.MAX_KIDS, active));
    fsh.getRange(fr, 6).setValue(body.reject ? 'נדחה ' + fmtDate_(new Date()) : 'אושר ' + fmtDate_(new Date()));
    log_('hanukkah_approve', phone + (body.reject ? ' rejected' : ' approved ' + active));
  } finally { lock.releaseLock(); }
  return hAdmin_();
}


/* =====================================================================
 *  הגרלת חנוכה — "שידור חי מדומה"
 *  המנהל קובע מראש את רשימת הפרסים לפי הסדר + כמה שניות כל הגרלה.
 *  אחרי שעת ההגרלה לוחצים "התחלה": השרת מגריל את כל הזוכים בבת אחת ושומר.
 *  כל הדפדפנים מקבלים את התוצאה פעם אחת ומריצים את ההגרלות לפי השעון (startAt),
 *  כך שכולם רואים אותו דבר באותו רגע, ומי שנכנס אחר כך רואה שידור חוזר / רשימת זוכים.
 *  שיטת ההגרלה: כל כרטיס = סיכוי אחד. לכל פרס נקבע מה קורה אחרי הזכייה בו:
 *  kid — רק הילד שזכה יוצא (ברירת מחדל) • family — כל ילדי המשפחה יוצאים • none — אף אחד לא יוצא.
 * ===================================================================== */
HS.WIN = 'חנוכה זוכים';
HEADERS[HS.WIN] = ['מס\' הגרלה', 'פרס', 'שם הילד/ה', 'שם ההורה', 'טלפון', 'כרטיסי הילד', 'הוגרל ב', 'SMS נשלח', 'נאסף'];
var HD = { LEAD_SEC: 30, HOLD_SEC: 10, DEF_SEC: 20, GRACE_SEC: 30 };  // GRACE: עוד 30 שניות לדיווח אחרי שעת ההגרלה

function hDrawCfg_() {
  var c; try { c = JSON.parse(prop_('HANUKKAH_DRAW_CFG') || '{}'); } catch (e) { c = {}; }
  c.prizes = c.prizes || [];
  c.prizes.forEach(function (p) { if (!p.out) p.out = c.onePerFamily ? 'family' : 'kid'; }); // מה קורה אחרי זכייה בפרס הזה
  if (c.claimBy == null) c.claimBy = 'יום חמישי כ"ח בטבת (7.1)';
  c.remind = c.remind || 'שלום {הורה}, תזכורת מבית חב"ד עפולה: {ילד} זכה/תה ב{פרס} בהגרלת חנוכה 🎉\nאת הפרס אוספים בבית חב"ד / יודאיקה, שדרות ארלוזורוב 26 עפולה, בין 17:00-19:00 — עד {עד}.';
  c.sms = c.sms || 'מזל טוב {ילד}! 🎉\nזכית ב{פרס} (הגרלה מס\' {מספר}) בהגרלת חנוכה של בית חב"ד עפולה.\nניצור קשר לתיאום קבלת הפרס. חנוכה שמח!';
  return c;
}
function hDrawState_() { try { return JSON.parse(prop_('HANUKKAH_DRAW') || 'null'); } catch (e) { return null; } }

function hDrawSetup_(body) {
  var c = hDrawCfg_();
  if (hDrawState_() && body.prizes) throw userError_('ההגרלה כבר התבצעה — אי אפשר לשנות את רשימת הפרסים.');
  if (body.prizes) c.prizes = [].concat(body.prizes).slice(0, 40).map(function (x) {
    return { name: clean_(x.name, 60), sec: Math.max(5, Math.min(120, Number(x.sec) || HD.DEF_SEC)), out: ['kid', 'family', 'none'].indexOf(x.out) >= 0 ? x.out : 'kid' };
  }).filter(function (x) { return x.name; });
  delete c.onePerFamily;
  if (body.sms != null) c.sms = String(body.sms).slice(0, 500);
  if (body.waitMsg != null) c.waitMsg = clean_(body.waitMsg, 120);
  if (body.pickup != null) c.pickup = clean_(body.pickup, 200);
  if (body.claimBy != null) c.claimBy = clean_(body.claimBy, 80);
  if (body.remind != null) c.remind = String(body.remind).slice(0, 500);
  if (body.auto != null) c.auto = !!body.auto;
  var P = PropertiesService.getScriptProperties();
  if (body.regMode != null) { if (['auto', 'open', 'closed'].indexOf(body.regMode) < 0) throw userError_('מצב הרשמה לא תקין.'); P.setProperty('HANUKKAH_REG', body.regMode); }
  if (body.drawAt) {
    var d = new Date(body.drawAt);
    if (isNaN(d.getTime())) throw userError_('שעת הגרלה לא תקינה.');
    P.setProperty('HANUKKAH_DRAW_AT', d.toISOString());
  }
  P.setProperty('HANUKKAH_DRAW_CFG', JSON.stringify(c));
  CacheService.getScriptCache().remove('h_stats');
  CacheService.getScriptCache().remove('h_draw');
  return hDrawAdmin_();
}

function hRnd_() { return parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) / 281474976710656; }

/** מגריל את כל הפרסים לפי כרטיסי הילדים. מחזיר { items, pool, entrants, tickets } */
/** כל הילדים שיש להם כרטיסים + שם ההורה (משפחה = טלפון). */
function hDrawKids_() {
  var fam = {};
  rows_(HS.FAM).forEach(function (r) { fam[String(r[0]).replace(/^'/, '')] = String(r[1]).replace(/^'/, ''); });
  var reps = {};
  rows_(HS.REP).forEach(function (r) { (reps[String(r[1])] = reps[String(r[1])] || {})[String(r[3])] = hParseRep_(r); });
  var kids = [];
  rows_(HS.KIDS).forEach(function (r) {
    var k = { id: String(r[0]), phone: String(r[1]).replace(/^'/, ''), name: String(r[2]).replace(/^'/, ''), status: String(r[3]) };
    k.reports = reps[k.id] || {}; k.tickets = hKidTickets_(k); delete k.reports;
    k.parent = fam[k.phone] || '';
    if (k.tickets > 0) kids.push(k);
  });
  return kids;
}
/** בחירה משוקללת: כל כרטיס = סיכוי אחד. */
function hPick_(kids) {
  var tot = kids.reduce(function (s, k) { return s + k.tickets; }, 0);
  if (!tot) return null;
  var x = hRnd_() * tot;
  for (var j = 0; j < kids.length; j++) { x -= kids[j].tickets; if (x < 0) return kids[j]; }
  return kids[kids.length - 1];
}
function hWin_(k) { return k ? { id: k.id, kid: k.name, parent: k.parent, phone: k.phone, t: k.tickets } : null; }

/** מגריל את כל הפרסים לפי כרטיסי הילדים. מחזיר { items, pool, entrants, tickets } */
function hDrawRun_(c) {
  var kids = hDrawKids_();
  var tickets = kids.reduce(function (s, k) { return s + k.tickets; }, 0), entrants = kids.length;
  var pool = kids.map(function (k) { return k.name; });
  var items = c.prizes.map(function (p, i) {
    var it = { n: i + 1, name: p.name, sec: p.sec, out: p.out || 'kid', w: null };
    var win = hPick_(kids);
    if (!win) return it;
    it.w = hWin_(win);
    if (p.out === 'family') kids = kids.filter(function (k) { return k.phone !== win.phone; });   // כל המשפחה יוצאת
    else if (p.out !== 'none') kids = kids.filter(function (k) { return k.id !== win.id; });     // רק הילד יוצא (ברירת מחדל)
    return it;
  });
  // ערבוב רשימת השמות לגלגל (בלי טלפונים) — עד ~350 שמות
  for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(hRnd_() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  return { items: items, pool: pool.slice(0, 350), entrants: entrants, tickets: tickets };
}

/** מה שהציבור מקבל: בלי טלפון מלא — רק 3 ספרות אחרונות. הזוכים "מוסתרים" (לא סוד, רק שלא יקפצו בעין). */
function hDrawPub_(st, c) {
  var items = (st ? st.items : c.prizes.map(function (p, i) { return { n: i + 1, name: p.name, sec: p.sec }; })).map(function (it) {
    var o = { n: it.n, name: it.name, sec: it.sec };
    if (it.w) o.w = Utilities.base64Encode(JSON.stringify({ kid: it.w.kid, parent: it.w.parent, tail: String(it.w.phone).slice(-3), t: it.w.t }), Utilities.Charset.UTF_8).split('').reverse().join('');
    return o;
  });
  return { ok: true, now: Date.now(), drawAt: hDrawAt_(), hold: HD.HOLD_SEC, items: items, waitMsg: c.waitMsg || '', pickup: c.pickup || '', claimBy: c.claimBy || '',
    started: !!st, startAt: st ? st.startAt : null, pool: st ? st.pool : [], entrants: st ? st.entrants : null, tickets: st ? st.tickets : null };
}

/** ציבורי — כל הדפדפנים. מטמון קצר כדי לעמוד בעומס. */
function hDraw_() {
  var cache = CacheService.getScriptCache(), c = cache.get('h_draw'), r;
  if (c) {
    r = JSON.parse(c);
    if (!(r.auto && !r.started && Date.now() >= new Date(r.drawAt).getTime() + HD.GRACE_SEC * 1000)) { r.now = Date.now(); return r; }
  }
  var cfg = hDrawCfg_(), st = hDrawState_();
  if (!st && hDrawAutoDue_(cfg)) { hDrawAutoStart_(); st = hDrawState_(); }
  r = hDrawPub_(st && !st.draft ? st : null, cfg);   // טיוטה — הציבור לא רואה כלום
  r.auto = cfg.auto !== false;
  try { cache.put('h_draw', JSON.stringify(r), 20); } catch (e) {}
  return r;
}

/** הדמיה למנהל: מגריל לפי הכרטיסים הנוכחיים — לא נשמר כלום. */
function hDrawPreview_() {
  var c = hDrawCfg_(), run = hDrawRun_(c);
  var st = { startAt: Date.now() + 8000, items: run.items, pool: run.pool, entrants: run.entrants, tickets: run.tickets };
  var r = hDrawPub_(st, c); r.demo = true; return r;
}

function hDrawStart_(body) {
  if (Date.now() < new Date(hDrawAt_()).getTime() && !body.early) throw userError_('אפשר להתחיל רק אחרי שעת ההגרלה.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (hDrawState_()) throw userError_('ההגרלה כבר התבצעה.');
    hDrawCreate_(!!body.draft);
  } finally { lock.releaseLock(); }
  return hDrawAdmin_();
}

/** מגריל ושומר (צריך להיות בתוך נעילה). draft=true — בלי לשדר. */
function hDrawCreate_(draft) {
  var c = hDrawCfg_();
  if (!c.prizes.length) throw userError_('אין פרסים ברשימה.');
  PropertiesService.getScriptProperties().setProperty('HANUKKAH_LOCKED', '1'); // סוגר דיווחים
  var run = hDrawRun_(c);
  if (!run.tickets) throw userError_('אין כרטיסים בהגרלה.');
  var st = { startAt: null, draft: true, items: run.items, pool: run.pool, entrants: run.entrants, tickets: run.tickets, at: Date.now() };
  hDrawSave_(st);
  log_('hanukkah_draw', run.entrants + ' kids, ' + run.tickets + ' tickets, ' + st.items.length + ' prizes' + (draft ? ' (draft)' : ''));
  if (!draft) hDrawBroadcast_(st);
  CacheService.getScriptCache().remove('h_draw'); CacheService.getScriptCache().remove('h_stats');
}

/** התחלה אוטומטית: הבקשה הראשונה מהאתר אחרי שעת ההגרלה + 30 שניות מגרילה ומשדרת. */
function hDrawAutoDue_(cfg) {
  return cfg.auto !== false && cfg.prizes.length && Date.now() >= new Date(hDrawAt_()).getTime() + HD.GRACE_SEC * 1000;
}
function hDrawAutoStart_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return;
  try { if (!hDrawState_()) hDrawCreate_(false); }
  catch (e) { log_('hanukkah_auto_error', String(e && e.message || e)); }
  finally { lock.releaseLock(); }
}

function hDrawSave_(st) {
  var json = JSON.stringify(st);
  while (json.length > 8500 && st.pool.length > 20) { st.pool = st.pool.slice(0, Math.floor(st.pool.length * .8)); json = JSON.stringify(st); }
  PropertiesService.getScriptProperties().setProperty('HANUKKAH_DRAW', json);
  CacheService.getScriptCache().remove('h_draw');
}
/** מתחיל לשדר: עוד 30 שניות כולם רואים. רק עכשיו הזוכים נרשמים בגיליון. */
function hDrawBroadcast_(st) {
  st.draft = false; st.startAt = Date.now() + HD.LEAD_SEC * 1000;
  hDrawSave_(st);
  var sh = sheet_(HS.WIN), now = new Date();
  st.items.forEach(function (it) {
    sh.appendRow([it.n, safeCell_(it.name), it.w ? safeCell_(it.w.kid) : '—', it.w ? safeCell_(it.w.parent) : '', it.w ? "'" + it.w.phone : '', it.w ? it.w.t : '', now, '']);
  });
  log_('hanukkah_draw_go', 'broadcast');
}
/** אישור הטיוטה — מתחילים לשדר. */
function hDrawGo_() {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var st = hDrawState_();
    if (!st) throw userError_('עוד לא הוגרל.');
    if (!st.draft) throw userError_('ההגרלה כבר משודרת.');
    hDrawBroadcast_(st);
  } finally { lock.releaseLock(); }
  return hDrawAdmin_();
}
/** הגרלה מחדש של פרס אחד בטיוטה. הזוכה הקודם בפרס הזה לא משתתף, ונשמרים הכללים מול שאר הפרסים:
 *  פרס קודם עם "רק הילד/כל המשפחה יוצאת" — מוציא את הזוכה שלו; והכלל של הפרס הזה — מול הזוכים בפרסים שאחריו. */
function hDrawRedraw_(body) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var st = hDrawState_();
    if (!st || !st.draft) throw userError_('אפשר להגריל מחדש רק לפני האישור והשידור.');
    var i = Number(body.n) - 1, it = st.items[i];
    if (!it) throw userError_('פרס לא נמצא.');
    var old = it.w, kids = hDrawKids_().filter(function (k) {
      if (old && k.id === old.id) return false;
      for (var j = 0; j < st.items.length; j++) {
        if (j === i || !st.items[j].w) continue;
        var w = st.items[j].w, rule = j < i ? st.items[j].out : it.out;
        if (rule === 'family' && k.phone === w.phone) return false;
        if (rule !== 'none' && rule !== 'family' && k.id === w.id) return false;
      }
      return true;
    });
    it.w = hWin_(hPick_(kids));
    it.redraws = (it.redraws || 0) + 1;
    hDrawSave_(st);
    log_('hanukkah_redraw', it.n + ' ' + it.name + ': ' + (old ? old.kid : '—') + ' -> ' + (it.w ? it.w.kid : '—'));
  } finally { lock.releaseLock(); }
  return hDrawAdmin_();
}

/** איפוס (רק אם חייבים): מוחק את התוצאה כדי להגריל מחדש. */
function hDrawReset_(body) {
  if (body.confirm !== 'איפוס') throw userError_('לאישור כתבו "איפוס".');
  var st = hDrawState_();
  PropertiesService.getScriptProperties().deleteProperty('HANUKKAH_DRAW');
  PropertiesService.getScriptProperties().deleteProperty('HANUKKAH_DRAW_SMS');
  if (st && !st.draft) { var sh = sheet_(HS.WIN); if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS[HS.WIN].length).setBackground('#eeeeee').setFontLine('line-through'); sh.appendRow(['— אופס —', '', '', '', '', '', new Date(), '']); }
  log_('hanukkah_draw_reset', st ? 'reset' : 'nothing');
  CacheService.getScriptCache().remove('h_draw');
  return hDrawAdmin_();
}

function hSmsText_(tpl, it) {
  return String(tpl).replace(/\{עד\}/g, hDrawCfg_().claimBy || '').replace(/\{ילד\}/g, it.w.kid).replace(/\{הורה\}/g, it.w.parent).replace(/\{פרס\}/g, it.name).replace(/\{מספר\}/g, it.n);
}

function hDrawAdmin_() {
  var c = hDrawCfg_(), st = hDrawState_(), sent = {}, taken = hTaken_(), rem = hRem_();
  try { sent = JSON.parse(prop_('HANUKKAH_DRAW_SMS') || '{}'); } catch (e) {}
  return { ok: true, now: Date.now(), drawAt: hDrawAt_(), cfg: c, hold: HD.HOLD_SEC, lead: HD.LEAD_SEC, regMode: hRegMode_(), closed: hClosed_(),
    started: !!st, draft: !!(st && st.draft), startAt: st ? st.startAt : null, entrants: st ? st.entrants : null, tickets: st ? st.tickets : null,
    winners: st ? st.items.map(function (it) { return { n: it.n, name: it.name, out: it.out, redraws: it.redraws || 0, w: it.w, sms: sent[it.n] || '', taken: taken[it.n] || '', rem: rem[it.n] || '' }; }) : [] };
}

/** שליחת SMS לכל הזוכים בבת אחת — בנוסח שהמנהל אישר. מי שכבר קיבל — מדולג. */
function hDrawSms_(body) {
  var st = hDrawState_();
  if (!st) throw userError_('ההגרלה עוד לא התבצעה.');
  if (st.draft) throw userError_('קודם מאשרים ומשדרים את ההגרלה.');
  var c = hDrawCfg_();
  if (body.sms) { c.sms = String(body.sms).slice(0, 500); PropertiesService.getScriptProperties().setProperty('HANUKKAH_DRAW_CFG', JSON.stringify(c)); }
  if (c.sms.indexOf('{פרס}') < 0) throw userError_('הנוסח חייב לכלול {פרס} — כדי שכל זוכה ידע מה זכה.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var ok = 0, fail = 0, skip = 0;
  try {
    var sent = {}; try { sent = JSON.parse(prop_('HANUKKAH_DRAW_SMS') || '{}'); } catch (e) {}
    var sh = sheet_(HS.WIN), rows = rows_(HS.WIN), last = 0;
    rows.forEach(function (r, i) { if (String(r[0]).indexOf('אופס') >= 0) last = i + 1; });
    st.items.forEach(function (it) {
      if (!it.w || sent[it.n]) { skip++; return; }
      if (sendSmsTo_(it.w.phone, hSmsText_(c.sms, it))) {
        ok++; sent[it.n] = fmtDate_(new Date());
        for (var i = last; i < rows.length; i++) if (Number(rows[i][0]) === it.n) sh.getRange(i + 2, 8).setValue(sent[it.n]);
      } else fail++;
    });
    PropertiesService.getScriptProperties().setProperty('HANUKKAH_DRAW_SMS', JSON.stringify(sent));
  } finally { lock.releaseLock(); }
  log_('hanukkah_draw_sms', ok + ' sent, ' + fail + ' failed');
  var r = hDrawAdmin_(); r.sent = ok; r.failed = fail; r.skipped = skip; return r;
}

/** מי כבר לקח את הפרס: { מספר הגרלה: תאריך } */
function hTaken_() { try { return JSON.parse(prop_('HANUKKAH_DRAW_TAKEN') || '{}'); } catch (e) { return {}; } }
function hDrawTake_(body) {
  var st = hDrawState_();
  if (!st || st.draft) throw userError_('ההגרלה עוד לא שודרה.');
  var n = Number(body.n), it = st.items[n - 1];
  if (!it || !it.w) throw userError_('זוכה לא נמצא.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = hTaken_();
    if (body.taken) t[n] = fmtDate_(new Date()); else delete t[n];
    PropertiesService.getScriptProperties().setProperty('HANUKKAH_DRAW_TAKEN', JSON.stringify(t));
    var sh = sheet_(HS.WIN), rows = rows_(HS.WIN), last = 0;
    if (!sh.getRange(1, 9).getValue()) sh.getRange(1, 9).setValue('נאסף');
    rows.forEach(function (r, i) { if (String(r[0]).indexOf('אופס') >= 0) last = i + 1; });
    for (var i = last; i < rows.length; i++) if (Number(rows[i][0]) === n) sh.getRange(i + 2, 9).setValue(t[n] || '');
    log_('hanukkah_taken', n + ' ' + it.w.kid + ': ' + (body.taken ? 'נאסף' : 'בוטל'));
  } finally { lock.releaseLock(); }
  return hDrawAdmin_();
}

/** תזכורת לכל הזוכים שעוד לא אספו את הפרס (בנוסח שהמנהל אישר). */
function hRem_() { try { return JSON.parse(prop_('HANUKKAH_DRAW_REM') || '{}'); } catch (e) { return {}; } }
function hDrawRemind_(body) {
  var st = hDrawState_();
  if (!st || st.draft) throw userError_('ההגרלה עוד לא שודרה.');
  var c = hDrawCfg_();
  if (body.remind) { c.remind = String(body.remind).slice(0, 500); PropertiesService.getScriptProperties().setProperty('HANUKKAH_DRAW_CFG', JSON.stringify(c)); }
  if (c.remind.indexOf('{פרס}') < 0) throw userError_('הנוסח חייב לכלול {פרס}.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var ok = 0, fail = 0, taken = hTaken_(), rem = hRem_();
  try {
    st.items.forEach(function (it) {
      if (!it.w || taken[it.n]) return;
      if (sendSmsTo_(it.w.phone, hSmsText_(c.remind, it))) { ok++; rem[it.n] = fmtDate_(new Date()); } else fail++;
    });
    PropertiesService.getScriptProperties().setProperty('HANUKKAH_DRAW_REM', JSON.stringify(rem));
  } finally { lock.releaseLock(); }
  log_('hanukkah_remind', ok + ' sent, ' + fail + ' failed');
  var r = hDrawAdmin_(); r.sent = ok; r.failed = fail; return r;
}
