/* ============================================================
 * 인덕원 생활 대시보드 — app.js
 * ES2017 이하 문법만 사용합니다.
 *  - 옵셔널 체이닝(?.), null 병합(??), 객체 전개({...a}) 사용 금지
 *  - catch 블록은 반드시 변수 바인딩: catch (e)
 * ============================================================ */

var App = (function () {
  'use strict';

  /* ---------------------------------------------------------
   * 0. 상수
   * ------------------------------------------------------- */

  var VERSION = '1.0.0';

  var LOC = { name: '인덕원', lat: 37.3997, lon: 126.9766 };

  var LS_SETTINGS = 'pwa.settings.v1';
  var LS_NOTIFIED_PREFIX = 'pwa.notified.';
  var LS_NEWS_CACHE = 'pwa.newscache.v1';

  var DEFAULT_SETTINGS = {
    dataKey: '',
    openaiKey: '',
    model: 'gpt-4o-mini',
    thrPm25: 36,
    thrPm10: 81,
    thrDiff: 10,
    thrPop: 60,
    keywords: ['육아', '주거', '청년']
  };

  var OPEN_METEO_FORECAST = 'https://api.open-meteo.com/v1/forecast';
  var OPEN_METEO_AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
  var KMA_FORECAST = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';
  var AIRKOREA_STATION = 'https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getMsrstnAcctoRltmMesureDnsty';
  var AIRKOREA_STATION_LIST = 'https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getMsrstnList';
  var AIRKOREA_SIDO = 'https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getCtprvnRltmMesureDnsty';
  var GOV24_LIST = 'https://api.odcloud.kr/api/gov24/v3/serviceList';
  var RSS2JSON = 'https://api.rss2json.com/v1/api.json';
  var ALLORIGINS = 'https://api.allorigins.win/raw?url=';
  var CORSLOL = 'https://api.cors.lol/?url=';
  var OPENAI_CHAT = 'https://api.openai.com/v1/chat/completions';
  var OPENAI_MODELS = 'https://api.openai.com/v1/models';

  var NEWS_CATEGORIES = [
    { key: 'main', label: '주요', url: 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko' },
    { key: 'economy', label: '경제', url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ko&gl=KR&ceid=KR:ko' },
    { key: 'tech', label: '기술', url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=ko&gl=KR&ceid=KR:ko' },
    { key: 'world', label: '세계', url: 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=ko&gl=KR&ceid=KR:ko' },
    { key: 'sports', label: '스포츠', url: 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=ko&gl=KR&ceid=KR:ko' }
  ];

  var QUICK_QUESTIONS = [
    '오늘 옷차림 어떻게 할까?',
    '외출할 때 마스크 필요해?',
    '이번 주 날씨 요약해줘',
    '나한테 맞는 지원사업 알려줘',
    '주요 뉴스 3줄로 요약해줘'
  ];

  /* WMO weather code → 설명/아이콘 */
  var WMO = {
    0: ['맑음', '☀️'],
    1: ['대체로 맑음', '🌤️'],
    2: ['구름 조금', '⛅'],
    3: ['흐림', '☁️'],
    45: ['안개', '🌫️'],
    48: ['서리 안개', '🌫️'],
    51: ['약한 이슬비', '🌦️'],
    53: ['이슬비', '🌦️'],
    55: ['강한 이슬비', '🌧️'],
    56: ['어는 이슬비', '🌧️'],
    57: ['어는 이슬비', '🌧️'],
    61: ['약한 비', '🌧️'],
    63: ['비', '🌧️'],
    65: ['강한 비', '🌧️'],
    66: ['어는 비', '🌧️'],
    67: ['어는 비', '🌧️'],
    71: ['약한 눈', '🌨️'],
    73: ['눈', '🌨️'],
    75: ['강한 눈', '❄️'],
    77: ['눈알갱이', '🌨️'],
    80: ['약한 소나기', '🌦️'],
    81: ['소나기', '🌧️'],
    82: ['강한 소나기', '⛈️'],
    85: ['소낙눈', '🌨️'],
    86: ['강한 소낙눈', '🌨️'],
    95: ['뇌우', '⛈️'],
    96: ['뇌우·우박', '⛈️'],
    99: ['뇌우·우박', '⛈️']
  };

  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------------------------------------------------------
   * 1. 상태
   * ------------------------------------------------------- */

  var state = {
    settings: null,
    weather: null,
    air: null,
    alerts: [],
    news: {},
    newsCategory: 'main',
    benefitItems: [],
    benefitRaw: [],
    benefitPage: 1,
    benefitTotal: 0,
    benefitQuery: '',
    benefitField: '',
    benefitKeywords: [],
    benefitLoading: false,
    benefitServerSearch: false,
    chat: [],
    chatBusy: false,
    currentTab: 'home'
  };

  var ui = {
    toastTimer: null,
    saveTimer: null,
    searchTimer: null
  };

  /* ---------------------------------------------------------
   * 2. DOM 유틸
   * ------------------------------------------------------- */

  function $(id) {
    return document.getElementById(id);
  }

  function ce(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function clearNode(node) {
    if (!node) {
      return;
    }
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function setText(id, text) {
    var node = $(id);
    if (node) {
      node.textContent = text;
    }
  }

  function show(id, visible) {
    var node = $(id);
    if (node) {
      if (visible) {
        node.removeAttribute('hidden');
      } else {
        node.setAttribute('hidden', '');
      }
    }
  }

  function toast(message) {
    var node = $('toast');
    if (!node) {
      return;
    }
    node.textContent = message;
    node.removeAttribute('hidden');
    node.classList.add('is-visible');
    if (ui.toastTimer) {
      clearTimeout(ui.toastTimer);
    }
    ui.toastTimer = setTimeout(function () {
      node.classList.remove('is-visible');
      ui.toastTimer = setTimeout(function () {
        node.setAttribute('hidden', '');
      }, 240);
    }, 2200);
  }

  /* ---------------------------------------------------------
   * 3. 저장소
   * ------------------------------------------------------- */

  var memoryStore = {};

  function lsGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return memoryStore[key] === undefined ? null : memoryStore[key];
    }
  }

  function lsSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      memoryStore[key] = value;
    }
  }

  function lsRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (e) {
      delete memoryStore[key];
    }
  }

  function loadSettings() {
    var base = {
      dataKey: DEFAULT_SETTINGS.dataKey,
      openaiKey: DEFAULT_SETTINGS.openaiKey,
      model: DEFAULT_SETTINGS.model,
      thrPm25: DEFAULT_SETTINGS.thrPm25,
      thrPm10: DEFAULT_SETTINGS.thrPm10,
      thrDiff: DEFAULT_SETTINGS.thrDiff,
      thrPop: DEFAULT_SETTINGS.thrPop,
      keywords: DEFAULT_SETTINGS.keywords.slice()
    };
    var raw = lsGet(LS_SETTINGS);
    if (!raw) {
      return base;
    }
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      return base;
    }
    if (!parsed || typeof parsed !== 'object') {
      return base;
    }
    if (typeof parsed.dataKey === 'string') {
      base.dataKey = parsed.dataKey;
    }
    if (typeof parsed.openaiKey === 'string') {
      base.openaiKey = parsed.openaiKey;
    }
    if (typeof parsed.model === 'string' && parsed.model) {
      base.model = parsed.model;
    }
    if (isFinite(parsed.thrPm25)) {
      base.thrPm25 = Number(parsed.thrPm25);
    }
    if (isFinite(parsed.thrPm10)) {
      base.thrPm10 = Number(parsed.thrPm10);
    }
    if (isFinite(parsed.thrDiff)) {
      base.thrDiff = Number(parsed.thrDiff);
    }
    if (isFinite(parsed.thrPop)) {
      base.thrPop = Number(parsed.thrPop);
    }
    if (Array.isArray(parsed.keywords)) {
      base.keywords = parsed.keywords.filter(function (k) {
        return typeof k === 'string' && k.trim() !== '';
      });
    }
    return base;
  }

  function saveSettings() {
    lsSet(LS_SETTINGS, JSON.stringify(state.settings));
  }

  function saveSettingsSoon() {
    if (ui.saveTimer) {
      clearTimeout(ui.saveTimer);
    }
    ui.saveTimer = setTimeout(function () {
      saveSettings();
      flashSaved();
    }, 350);
  }

  function flashSaved() {
    setText('settingsSaved', '저장됨 · 이 기기에만 보관됩니다');
    setTimeout(function () {
      var node = $('settingsSaved');
      if (node && node.textContent.indexOf('저장됨') === 0) {
        node.textContent = '';
      }
    }, 1800);
  }

  function maskKey(key) {
    var k = String(key || '').trim();
    if (!k) {
      return '저장된 키 없음';
    }
    if (k.length <= 8) {
      return k.slice(0, 2) + '•••• (총 ' + k.length + '자)';
    }
    return k.slice(0, 4) + '••••••' + k.slice(k.length - 4) + ' (총 ' + k.length + '자)';
  }

  /* ---------------------------------------------------------
   * 4. 날짜/숫자 유틸
   * ------------------------------------------------------- */

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function ymd(date) {
    return String(date.getFullYear()) + pad2(date.getMonth() + 1) + pad2(date.getDate());
  }

  function ymdDash(date) {
    return String(date.getFullYear()) + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function parseKmaDateTime(dateStr, timeStr) {
    var y = parseInt(String(dateStr).slice(0, 4), 10);
    var m = parseInt(String(dateStr).slice(4, 6), 10);
    var d = parseInt(String(dateStr).slice(6, 8), 10);
    var h = parseInt(String(timeStr).slice(0, 2), 10);
    var mi = parseInt(String(timeStr).slice(2, 4), 10);
    if (isNaN(mi)) {
      mi = 0;
    }
    return new Date(y, m - 1, d, h, mi, 0, 0);
  }

  function parseDateLike(text) {
    var s = String(text || '').trim();
    if (!s) {
      return null;
    }
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
      return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
    }
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      return d;
    }
    return null;
  }

  function timeAgo(date, now) {
    if (!date) {
      return '';
    }
    var base = now ? now.getTime() : Date.now();
    var diff = Math.floor((base - date.getTime()) / 60000);
    if (diff < 1) {
      return '방금';
    }
    if (diff < 60) {
      return diff + '분 전';
    }
    if (diff < 60 * 24) {
      return Math.floor(diff / 60) + '시간 전';
    }
    if (diff < 60 * 24 * 7) {
      return Math.floor(diff / (60 * 24)) + '일 전';
    }
    return (date.getMonth() + 1) + '월 ' + date.getDate() + '일';
  }

  function num(value) {
    if (value === null || value === undefined) {
      return null;
    }
    if (typeof value === 'number') {
      return isFinite(value) ? value : null;
    }
    var s = String(value).trim();
    if (!s || s === '-' || s === '--') {
      return null;
    }
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function round1(value) {
    if (value === null || value === undefined || !isFinite(value)) {
      return '--';
    }
    return String(Math.round(Number(value) * 10) / 10);
  }

  function guessLabel(date, today) {
    var t = today ? today : new Date();
    var a = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    var b = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var diff = Math.round((b.getTime() - a.getTime()) / 86400000);
    if (diff === 0) {
      return '오늘';
    }
    if (diff === 1) {
      return '내일';
    }
    if (diff === 2) {
      return '모레';
    }
    return WEEKDAYS[date.getDay()] + '요일';
  }

  function hourLabel(hour) {
    return String(hour) + '시';
  }

  /* ---------------------------------------------------------
   * 5. 네트워크
   * ------------------------------------------------------- */

  function fetchTextWithTimeout(url, ms, headers) {
    var controller = null;
    var timer = null;
    var options = { method: 'GET', mode: 'cors', cache: 'no-store' };
    if (headers) {
      options.headers = headers;
    }
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      options.signal = controller.signal;
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      timer = setTimeout(function () {
        if (settled) {
          return;
        }
        settled = true;
        if (controller) {
          try {
            controller.abort();
          } catch (e) {
            /* noop */
          }
        }
        reject(new Error('시간 초과'));
      }, ms || 12000);

      fetch(url, options).then(function (res) {
        return res.text().then(function (text) {
          return { res: res, text: text };
        });
      }).then(function (result) {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (!result.res.ok) {
          var err = new Error('HTTP ' + result.res.status);
          err.status = result.res.status;
          err.body = result.text.slice(0, 400);
          reject(err);
          return;
        }
        resolve(result.text);
      }).catch(function (e) {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  function getJSON(url, ms) {
    return fetchTextWithTimeout(url, ms).then(function (text) {
      var data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('응답을 해석할 수 없습니다');
      }
      return data;
    });
  }

  function buildQuery(params) {
    var parts = [];
    Object.keys(params).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null) {
        return;
      }
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)));
    });
    return parts.join('&');
  }

  /* data.go.kr serviceKey: 이미 인코딩된 키(% 포함)는 그대로, 아니면 인코딩 */
  function serviceKeyParam(rawKey) {
    var key = String(rawKey || '').trim().replace(/\s+/g, '');
    if (!key) {
      return '';
    }
    if (key.indexOf('%') >= 0) {
      return key;
    }
    return encodeURIComponent(key);
  }

  function describeDataError(err) {
    if (!err) {
      return '알 수 없는 오류';
    }
    if (err.status === 403 || err.status === 401) {
      var body = err.body || '';
      if (body.indexOf('SERVICE_KEY_IS_NOT_REGISTERED') >= 0) {
        return '인증키가 등록되지 않았습니다 (활용신청 승인 여부를 확인하세요)';
      }
      if (body.indexOf('LIMITED_NUMBER_OF_SERVICE_REQUESTS') >= 0) {
        return '일일 호출 한도를 초과했습니다';
      }
      return '인증 실패 (HTTP ' + err.status + ') — 키를 확인하세요';
    }
    if (err.message === '시간 초과') {
      return '응답 시간 초과 — 잠시 후 다시 시도하세요';
    }
    if (err.message && err.message.indexOf('Failed to fetch') >= 0) {
      return '네트워크/차단 오류 — 키·주소를 확인하세요';
    }
    return err.message || '오류';
  }

  /* ---------------------------------------------------------
   * 6. 날씨 코드
   * ------------------------------------------------------- */

  function weatherFromWmo(code) {
    var c = num(code);
    if (c === null) {
      return { desc: '정보 없음', icon: '❓' };
    }
    var item = WMO[Math.round(c)];
    if (!item) {
      return { desc: '정보 없음', icon: '❓' };
    }
    return { desc: item[0], icon: item[1] };
  }

  /* KMA SKY(1~4)·PTY(0~7) → WMO 근사 코드 */
  function wmoFromKma(sky, pty) {
    var p = num(pty);
    var s = num(sky);
    if (p !== null && p !== 0) {
      if (p === 1 || p === 5) {
        return 61;
      }
      if (p === 2) {
        return 66;
      }
      if (p === 3) {
        return 71;
      }
      if (p === 4) {
        return 80;
      }
      if (p === 6 || p === 7) {
        return 51;
      }
      return 61;
    }
    if (s === null) {
      return 3;
    }
    if (s === 1) {
      return 0;
    }
    if (s === 2) {
      return 2;
    }
    if (s === 3) {
      return 2;
    }
    return 3;
  }

  /* 체감온도 근사 (기상청 식 단순화) — KMA에는 체감값이 없음 */
  function apparentTemp(temp, humidity, windKmh) {
    var t = num(temp);
    var h = num(humidity);
    var w = num(windKmh);
    if (t === null) {
      return null;
    }
    var hh = h === null ? 50 : h;
    var ww = w === null ? 0 : w;
    if (t <= 10) {
      var chill = 13.12 + 0.6215 * t - 11.37 * Math.pow(ww, 0.16) + 0.3965 * t * Math.pow(ww, 0.16);
      return Math.round(chill * 10) / 10;
    }
    if (t >= 27) {
      var tw =
        t * Math.atan(0.151977 * Math.sqrt(hh + 8.313659)) +
        Math.atan(t + hh) -
        Math.atan(hh - 1.676331) +
        0.00391838 * Math.pow(hh, 1.5) * Math.atan(0.023101 * hh) -
        4.686035;
      return Math.round(tw * 10) / 10;
    }
    return Math.round(t * 10) / 10;
  }

  /* ---------------------------------------------------------
   * 7. 미세먼지 등급 (한국 환경기준)
   * ------------------------------------------------------- */

  function pmGrade(kind, value) {
    var v = num(value);
    if (v === null) {
      return { key: 'unknown', label: '정보 없음' };
    }
    if (kind === 'pm10') {
      if (v <= 30) {
        return { key: 'good', label: '좋음' };
      }
      if (v <= 80) {
        return { key: 'normal', label: '보통' };
      }
      if (v <= 150) {
        return { key: 'bad', label: '나쁨' };
      }
      return { key: 'worst', label: '매우나쁨' };
    }
    if (v <= 15) {
      return { key: 'good', label: '좋음' };
    }
    if (v <= 35) {
      return { key: 'normal', label: '보통' };
    }
    if (v <= 75) {
      return { key: 'bad', label: '나쁨' };
    }
    return { key: 'worst', label: '매우나쁨' };
  }

  function gradeFromCode(code) {
    var c = num(code);
    if (c === 1) {
      return { key: 'good', label: '좋음' };
    }
    if (c === 2) {
      return { key: 'normal', label: '보통' };
    }
    if (c === 3) {
      return { key: 'bad', label: '나쁨' };
    }
    if (c === 4) {
      return { key: 'worst', label: '매우나쁨' };
    }
    return { key: 'unknown', label: '정보 없음' };
  }

  /* ---------------------------------------------------------
   * 8. Open-Meteo
   * ------------------------------------------------------- */

  function openMeteoUrl() {
    var params = {
      latitude: LOC.lat,
      longitude: LOC.lon,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m',
      hourly: 'temperature_2m,precipitation_probability,weather_code',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'Asia/Seoul',
      forecast_days: 7
    };
    return OPEN_METEO_FORECAST + '?' + buildQuery(params);
  }

  function openMeteoAirUrl() {
    var params = {
      latitude: LOC.lat,
      longitude: LOC.lon,
      current: 'pm10,pm2_5,us_aqi,european_aqi',
      hourly: 'pm10,pm2_5',
      timezone: 'Asia/Seoul',
      forecast_days: 2
    };
    return OPEN_METEO_AIR + '?' + buildQuery(params);
  }

  /* Open-Meteo 예보 JSON → 내부 모델 */
  function mapOpenMeteo(json, now) {
    if (!json || !json.current) {
      throw new Error('예보 응답 형식이 예상과 다릅니다');
    }
    var base = now || new Date();
    var cur = json.current;
    var code = num(cur.weather_code);
    var look = weatherFromWmo(code);

    var hourly = [];
    var hourlyRaw = json.hourly || {};
    var times = hourlyRaw.time || [];
    var temps = hourlyRaw.temperature_2m || [];
    var pops = hourlyRaw.precipitation_probability || [];
    var codes = hourlyRaw.weather_code || [];

    var startIndex = 0;
    var nowHour = new Date(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours(), 0, 0, 0);
    for (var i = 0; i < times.length; i++) {
      var t = parseDateLike(times[i]);
      if (t && t.getTime() >= nowHour.getTime()) {
        startIndex = i;
        break;
      }
    }
    for (var j = startIndex; j < times.length && hourly.length < 12; j++) {
      var ht = parseDateLike(times[j]);
      if (!ht) {
        continue;
      }
      var hc = num(codes[j]);
      var hw = weatherFromWmo(hc);
      hourly.push({
        time: ht,
        hour: ht.getHours(),
        temp: num(temps[j]),
        pop: num(pops[j]),
        code: hc,
        icon: hw.icon,
        desc: hw.desc
      });
    }

    var daily = [];
    var d = json.daily || {};
    var dTimes = d.time || [];
    var dMax = d.temperature_2m_max || [];
    var dMin = d.temperature_2m_min || [];
    var dPop = d.precipitation_probability_max || [];
    var dCode = d.weather_code || [];
    for (var k = 0; k < dTimes.length; k++) {
      var dd = parseDateLike(dTimes[k]);
      if (!dd) {
        continue;
      }
      var dw = weatherFromWmo(num(dCode[k]));
      daily.push({
        date: dd,
        key: dTimes[k],
        min: num(dMin[k]),
        max: num(dMax[k]),
        pop: num(dPop[k]),
        code: num(dCode[k]),
        icon: dw.icon,
        desc: dw.desc
      });
    }

    var diff = null;
    if (daily.length > 0 && daily[0].max !== null && daily[0].min !== null) {
      diff = Math.round((daily[0].max - daily[0].min) * 10) / 10;
    }

    return {
      source: 'open-meteo',
      sourceLabel: 'Open-Meteo',
      now: {
        time: parseDateLike(cur.time) || base,
        temp: num(cur.temperature_2m),
        feels: num(cur.apparent_temperature),
        humidity: num(cur.relative_humidity_2m),
        wind: num(cur.wind_speed_10m),
        precipitation: num(cur.precipitation),
        code: code,
        desc: look.desc,
        icon: look.icon
      },
      hourly: hourly,
      daily: daily,
      diff: diff,
      updated: base
    };
  }

  /* ---------------------------------------------------------
   * 9. 기상청 단기예보 (KMA)
   * ------------------------------------------------------- */

  /* 위경도 → 기상청 격자(nx, ny) LCC DFS 변환 */
  function latLonToGrid(lat, lon) {
    var RE = 6371.00877;
    var GRID = 5.0;
    var SLAT1 = 30.0;
    var SLAT2 = 60.0;
    var OLON = 126.0;
    var OLAT = 38.0;
    var XO = 43;
    var YO = 136;
    var DEGRAD = Math.PI / 180.0;

    var re = RE / GRID;
    var slat1 = SLAT1 * DEGRAD;
    var slat2 = SLAT2 * DEGRAD;
    var olonR = OLON * DEGRAD;
    var olatR = OLAT * DEGRAD;

    var sn = Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5);
    sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
    var sf = Math.tan(Math.PI * 0.25 + slat1 * 0.5);
    sf = Math.pow(sf, sn) * Math.cos(slat1) / sn;
    var ro = Math.tan(Math.PI * 0.25 + olatR * 0.5);
    ro = (re * sf) / Math.pow(ro, sn);

    var ra = Math.tan(Math.PI * 0.25 + lat * DEGRAD * 0.5);
    ra = (re * sf) / Math.pow(ra, sn);

    var theta = lon * DEGRAD - olonR;
    if (theta > Math.PI) {
      theta -= 2.0 * Math.PI;
    }
    if (theta < -Math.PI) {
      theta += 2.0 * Math.PI;
    }
    theta *= sn;

    var x = Math.floor(ra * Math.sin(theta) + XO + 0.5);
    var y = Math.floor(ro - ra * Math.cos(theta) + YO + 0.5);
    return { nx: x, ny: y };
  }

  /* 단기예보 발표시각: 02·05·08·11·14·17·20·23시 (발표 15분 후부터 조회) */
  function kmaBase(now) {
    var base = now || new Date();
    var target = new Date(base.getTime() - 15 * 60 * 1000);
    var bases = [23, 20, 17, 14, 11, 8, 5, 2];
    var hour = target.getHours();
    var picked = null;
    for (var i = 0; i < bases.length; i++) {
      if (hour >= bases[i]) {
        picked = bases[i];
        break;
      }
    }
    var date = target;
    if (picked === null) {
      date = new Date(target.getTime() - 86400000);
      picked = 23;
    }
    return { date: ymd(date), time: pad2(picked) + '00', hour: picked };
  }

  function kmaUrl(key, base) {
    var grid = latLonToGrid(LOC.lat, LOC.lon);
    var query =
      'serviceKey=' + serviceKeyParam(key) +
      '&pageNo=1&numOfRows=1000&dataType=JSON' +
      '&base_date=' + base.date + '&base_time=' + base.time +
      '&nx=' + grid.nx + '&ny=' + grid.ny;
    return KMA_FORECAST + '?' + query;
  }

  function pickKmaItem(list, dateKey, timeKey) {
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].fcstDate) === String(dateKey) && String(list[i].fcstTime) === String(timeKey)) {
        return list[i];
      }
    }
    return null;
  }

  /* KMA 예보 JSON → 내부 모델 (3일) */
  function mapKma(json, now) {
    var base = now || new Date();
    var resp = json ? json.response : null;
    if (!resp) {
      throw new Error('기상청 응답에 response가 없습니다');
    }
    var header = resp.header || {};
    if (String(header.resultCode) !== '00') {
      throw new Error('기상청 오류: ' + (header.resultMsg || header.resultCode));
    }
    var items = resp.body && resp.body.items ? resp.body.items.item : null;
    if (!items || !items.length) {
      throw new Error('기상청 예보 항목이 비었습니다');
    }

    var slots = [];
    var seen = {};
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var key = String(it.fcstDate) + String(it.fcstTime);
      if (!seen[key]) {
        seen[key] = { date: String(it.fcstDate), time: String(it.fcstTime), values: {} };
        slots.push(seen[key]);
      }
      seen[key].values[it.category] = it.fcstValue;
    }
    slots.sort(function (a, b) {
      return (a.date + a.time) < (b.date + b.time) ? -1 : 1;
    });

    function slotDate(slot) {
      return parseKmaDateTime(slot.date, slot.time);
    }

    var nowHour = new Date(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours(), 0, 0, 0);
    var startIndex = -1;
    for (var s = 0; s < slots.length; s++) {
      var sd = slotDate(slots[s]);
      if (sd.getTime() >= nowHour.getTime()) {
        startIndex = s;
        break;
      }
    }
    if (startIndex < 0) {
      startIndex = slots.length - 1;
    }

    var todayKey = ymd(base);
    var first = slots[startIndex];
    var firstDate = slotDate(first);
    var nowCode = wmoFromKma(first.values.SKY, first.values.PTY);
    var nowLook = weatherFromWmo(nowCode);

    var hourly = [];
    for (var h = startIndex; h < slots.length && hourly.length < 12; h++) {
      var hs = slots[h];
      var hd = slotDate(hs);
      if (hd.getTime() < nowHour.getTime()) {
        continue;
      }
      var hc = wmoFromKma(hs.values.SKY, hs.values.PTY);
      var hw = weatherFromWmo(hc);
      hourly.push({
        time: hd,
        hour: hd.getHours(),
        temp: num(hs.values.TMP),
        pop: num(hs.values.POP),
        code: hc,
        icon: hw.icon,
        desc: hw.desc
      });
    }
    hourly.sort(function (a, b) {
      return a.time.getTime() - b.time.getTime();
    });

    /* 일별: 날짜별 TMP 최저/최고, POP 최대, 12시 대표 코드 */
    var dayMap = {};
    var dayOrder = [];
    for (var d = 0; d < slots.length; d++) {
      var ds = slots[d];
      var dateObj = parseKmaDateTime(ds.date, '0000');
      var dkey = ds.date;
      if (!dayMap[dkey]) {
        dayMap[dkey] = { date: dateObj, key: dkey, temps: [], pops: [], codes: [] };
        dayOrder.push(dkey);
      }
      var t = num(ds.values.TMP);
      if (t !== null) {
        dayMap[dkey].temps.push(t);
      }
      var p = num(ds.values.POP);
      if (p !== null) {
        dayMap[dkey].pops.push(p);
      }
      if (ds.values.TMP !== undefined) {
        dayMap[dkey].codes.push({
          hour: parseInt(ds.time.slice(0, 2), 10),
          code: wmoFromKma(ds.values.SKY, ds.values.PTY)
        });
      }
    }

    var daily = [];
    dayOrder.forEach(function (dkey) {
      var day = dayMap[dkey];
      if (!day.temps.length) {
        return;
      }
      var min = Math.min.apply(null, day.temps);
      var max = Math.max.apply(null, day.temps);
      var pop = day.pops.length ? Math.max.apply(null, day.pops) : null;
      var chosen = null;
      for (var c = 0; c < day.codes.length; c++) {
        if (day.codes[c].hour === 12) {
          chosen = day.codes[c].code;
        }
      }
      if (chosen === null && day.codes.length) {
        chosen = day.codes[0].code;
      }
      var look = weatherFromWmo(chosen);
      daily.push({
        date: day.date,
        key: dkey,
        min: Math.round(min * 10) / 10,
        max: Math.round(max * 10) / 10,
        pop: pop,
        code: chosen,
        icon: look.icon,
        desc: look.desc
      });
    });

    /* 오늘 최저/최고는 TMN/TMX 값이 있으면 우선 사용 (TMN·TMX는 특정 시각 슬롯에만 존재) */
    var tmn = null;
    var tmx = null;
    for (var m = 0; m < items.length; m++) {
      if (String(items[m].fcstDate) !== todayKey) {
        continue;
      }
      if (items[m].category === 'TMN' && tmn === null) {
        tmn = num(items[m].fcstValue);
      }
      if (items[m].category === 'TMX' && tmx === null) {
        tmx = num(items[m].fcstValue);
      }
    }
    if (daily.length && daily[0].key === todayKey) {
      if (tmn !== null) {
        daily[0].min = tmn;
      }
      if (tmx !== null) {
        daily[0].max = tmx;
      }
    }

    var diff = null;
    if (daily.length && daily[0].max !== null && daily[0].min !== null) {
      diff = Math.round((daily[0].max - daily[0].min) * 10) / 10;
    }

    return {
      source: 'kma',
      sourceLabel: '기상청 단기예보',
      now: {
        time: firstDate,
        temp: num(first.values.TMP),
        feels: apparentTemp(first.values.TMP, first.values.REH, num(first.values.WSD)),
        humidity: num(first.values.REH),
        wind: num(first.values.WSD),
        precipitation: null,
        code: nowCode,
        desc: nowLook.desc,
        icon: nowLook.icon
      },
      hourly: hourly,
      daily: daily,
      diff: diff,
      updated: base
    };
  }

  /* Open-Meteo 결과에 KMA 결과를 합쳐 최종 모델 생성 */
  function mergeWeather(kmaModel, omModel) {
    if (!kmaModel) {
      return omModel;
    }
    if (!omModel) {
      return kmaModel;
    }
    var merged = {
      source: 'kma',
      sourceLabel: '기상청 단기예보',
      now: kmaModel.now,
      hourly: kmaModel.hourly.length ? kmaModel.hourly : omModel.hourly,
      daily: [],
      diff: kmaModel.diff,
      updated: kmaModel.updated,
      supplement: '7일 예보 중 4일 이후는 Open-Meteo'
    };

    var seenKy = {};
    kmaModel.daily.forEach(function (day) {
      merged.daily.push(day);
      seenKy[day.key] = true;
    });
    omModel.daily.forEach(function (day) {
      if (!seenKy[day.key] && merged.daily.length < 7) {
        merged.daily.push(day);
      }
    });
    if (merged.daily.length && merged.diff === null && merged.daily[0].max !== null && merged.daily[0].min !== null) {
      merged.diff = Math.round((merged.daily[0].max - merged.daily[0].min) * 10) / 10;
    }
    return merged;
  }

  /* ---------------------------------------------------------
   * 10. 에어코리아 (AirKorea)
   * ------------------------------------------------------- */

  function airKoreaStationUrl(key, stationName) {
    return AIRKOREA_STATION + '?serviceKey=' + serviceKeyParam(key) +
      '&returnType=json&numOfRows=24&pageNo=1' +
      '&stationName=' + encodeURIComponent(stationName) +
      '&dataTerm=DAILY&ver=1.3';
  }

  function airKoreaStationListUrl(key, addr) {
    return AIRKOREA_STATION_LIST + '?serviceKey=' + serviceKeyParam(key) +
      '&returnType=json&numOfRows=50&pageNo=1&addr=' + encodeURIComponent(addr);
  }

  function airKoreaSidoUrl(key) {
    return AIRKOREA_SIDO + '?serviceKey=' + serviceKeyParam(key) +
      '&returnType=json&numOfRows=100&pageNo=1&sidoName=' + encodeURIComponent('경기') + '&ver=1.3';
  }

  function checkAirKorea(json) {
    if (json && json.OpenAPI_ServiceResponse) {
      var head = json.OpenAPI_ServiceResponse.cmmMsgHeader || {};
      throw new Error('에어코리아 오류: ' + (head.returnAuthMsg || head.errMsg || '인증 실패'));
    }
    if (!json || !json.response) {
      throw new Error('에어코리아 응답 형식이 예상과 다릅니다');
    }
    if (String(json.response.header && json.response.header.resultCode) !== '00') {
      throw new Error('에어코리아 오류: ' + (json.response.header ? json.response.header.resultMsg : '알 수 없음'));
    }
    return json.response;
  }

  /* 측정소 실측 응답 → 내부 모델 */
  function mapAirKoreaStation(json, now) {
    var resp = checkAirKorea(json);
    var items = (resp.body && resp.body.items) || [];
    if (!items.length) {
      throw new Error('측정소 자료가 비었습니다');
    }
    var latest = items[0];
    var pm25 = num(latest.pm25Value);
    var pm10 = num(latest.pm10Value);
    var g25 = num(latest.pm25Grade) !== null ? gradeFromCode(num(latest.pm25Grade)) : pmGrade('pm2_5', pm25);
    var g10 = num(latest.pm10Grade) !== null ? gradeFromCode(num(latest.pm10Grade)) : pmGrade('pm10', pm10);

    var trend = [];
    var ordered = items.slice().sort(function (a, b) {
      return String(a.dataTime) < String(b.dataTime) ? -1 : 1;
    });
    var tail = ordered.slice(Math.max(0, ordered.length - 6));
    tail.forEach(function (it) {
      var t = parseDateLike(it.dataTime);
      trend.push({
        time: t,
        label: t ? pad2(t.getHours()) + '시' : String(it.dataTime).slice(11, 16),
        pm25: num(it.pm25Value),
        pm10: num(it.pm10Value)
      });
    });

    return {
      source: 'airkorea',
      sourceLabel: '에어코리아',
      station: latest.stationName || '측정소',
      pm25: pm25,
      pm10: pm10,
      pm25Grade: g25,
      pm10Grade: g10,
      khai: num(latest.khaiValue),
      time: parseDateLike(latest.dataTime) || now || new Date(),
      trend: trend
    };
  }

  /* 시도 평균 응답 → 내부 모델 (측정소 조회 실패 시 대체) */
  function mapAirKoreaSido(json, now) {
    var resp = checkAirKorea(json);
    var items = (resp.body && resp.body.items) || [];
    var sum25 = 0;
    var cnt25 = 0;
    var sum10 = 0;
    var cnt10 = 0;
    for (var i = 0; i < items.length; i++) {
      var v25 = num(items[i].pm25Value);
      var v10 = num(items[i].pm10Value);
      if (v25 !== null) {
        sum25 += v25;
        cnt25 += 1;
      }
      if (v10 !== null) {
        sum10 += v10;
        cnt10 += 1;
      }
    }
    if (!cnt10 && !cnt25) {
      throw new Error('시도 자료가 비었습니다');
    }
    var pm25 = cnt25 ? Math.round((sum25 / cnt25) * 10) / 10 : null;
    var pm10 = cnt10 ? Math.round((sum10 / cnt10) * 10) / 10 : null;
    return {
      source: 'airkorea-sido',
      sourceLabel: '에어코리아(경기 평균)',
      station: '경기 평균',
      pm25: pm25,
      pm10: pm10,
      pm25Grade: pmGrade('pm2_5', pm25),
      pm10Grade: pmGrade('pm10', pm10),
      khai: null,
      time: now || new Date(),
      trend: []
    };
  }

  /* Open-Meteo 대기질 JSON → 내부 모델 */
  function mapOpenMeteoAir(json, now) {
    if (!json || !json.current) {
      throw new Error('대기질 응답 형식이 예상과 다릅니다');
    }
    var base = now || new Date();
    var cur = json.current;
    var pm25 = num(cur.pm2_5);
    var pm10 = num(cur.pm10);

    var trend = [];
    var hourly = json.hourly || {};
    var times = hourly.time || [];
    var p25 = hourly.pm2_5 || [];
    var p10 = hourly.pm10 || [];
    var nowHour = new Date(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours(), 0, 0, 0);
    var idx = -1;
    for (var i = 0; i < times.length; i++) {
      var t = parseDateLike(times[i]);
      if (t && t.getTime() >= nowHour.getTime()) {
        idx = i;
        break;
      }
    }
    if (idx >= 0) {
      var from = Math.max(0, idx - 5);
      for (var j = from; j <= idx; j++) {
        var jt = parseDateLike(times[j]);
        trend.push({
          time: jt,
          label: jt ? pad2(jt.getHours()) + '시' : '',
          pm25: num(p25[j]),
          pm10: num(p10[j])
        });
      }
    }

    return {
      source: 'open-meteo',
      sourceLabel: 'Open-Meteo 대기질',
      station: '인덕원',
      pm25: pm25,
      pm10: pm10,
      pm25Grade: pmGrade('pm2_5', pm25),
      pm10Grade: pmGrade('pm10', pm10),
      khai: null,
      time: parseDateLike(cur.time) || base,
      trend: trend
    };
  }

  /* ---------------------------------------------------------
   * 11. 뉴스
   * ------------------------------------------------------- */

  function rss2jsonUrl(feedUrl) {
    return RSS2JSON + '?' + buildQuery({ rss_url: feedUrl, count: 20 });
  }

  function sourceFromTitle(title) {
    var t = String(title || '');
    var idx = t.lastIndexOf(' - ');
    if (idx > 0) {
      return { title: t.slice(0, idx).trim(), source: t.slice(idx + 3).trim() };
    }
    return { title: t.trim(), source: '' };
  }

  /* rss2json 응답 → 목록 */
  function parseRss2json(json) {
    if (!json || json.status !== 'ok') {
      throw new Error('RSS 변환 실패: ' + ((json && json.message) || '알 수 없음'));
    }
    var items = json.items || [];
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var split = sourceFromTitle(it.title);
      out.push({
        title: split.title,
        source: split.source || (json.feed ? json.feed.title : ''),
        link: it.link,
        published: parseDateLike(it.pubDate),
        pubDateRaw: it.pubDate
      });
    }
    return out;
  }

  function stripTags(html) {
    return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function textOfXml(node, tag) {
    var list = node.getElementsByTagName(tag);
    if (!list || !list.length) {
      return '';
    }
    return (list[0].textContent || '').trim();
  }

  /* RSS XML → 목록 (CORS 프록시로 원문을 받았을 때) */
  function parseRssXml(xmlText) {
    if (typeof DOMParser === 'undefined') {
      throw new Error('XML 파서를 사용할 수 없습니다');
    }
    var doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    var nodes = doc.getElementsByTagName('item');
    var out = [];
    for (var i = 0; i < nodes.length && i < 20; i++) {
      var node = nodes[i];
      var split = sourceFromTitle(textOfXml(node, 'title'));
      out.push({
        title: split.title,
        source: split.source || textOfXml(node, 'source'),
        link: textOfXml(node, 'link'),
        published: parseDateLike(textOfXml(node, 'pubDate')),
        pubDateRaw: textOfXml(node, 'pubDate')
      });
    }
    return out;
  }

  function fetchNewsFeed(category) {
    return getJSON(rss2jsonUrl(category.url), 14000).then(function (json) {
      return { items: parseRss2json(json), via: 'rss2json' };
    }).catch(function () {
      return fetchTextWithTimeout(ALLORIGINS + encodeURIComponent(category.url), 14000).then(function (text) {
        return { items: parseRssXml(text), via: 'allorigins' };
      });
    }).catch(function () {
      return fetchTextWithTimeout(CORSLOL + encodeURIComponent(category.url), 14000).then(function (text) {
        return { items: parseRssXml(text), via: 'cors.lol' };
      });
    }).then(function (result) {
      if (!result.items || !result.items.length) {
        throw new Error('뉴스 항목이 비었습니다');
      }
      return result;
    });
  }

  function cachedNews(key) {
    var raw = lsGet(LS_NEWS_CACHE);
    if (!raw) {
      return null;
    }
    var all;
    try {
      all = JSON.parse(raw);
    } catch (e) {
      return null;
    }
    var entry = all ? all[key] : null;
    if (!entry || !entry.savedAt) {
      return null;
    }
    if (Date.now() - entry.savedAt > 1000 * 60 * 30) {
      return null;
    }
    return entry.items || null;
  }

  function saveNewsCache(key, items) {
    var raw = lsGet(LS_NEWS_CACHE);
    var all = {};
    if (raw) {
      try {
        all = JSON.parse(raw) || {};
      } catch (e) {
        all = {};
      }
    }
    all[key] = { savedAt: Date.now(), items: items };
    try {
      lsSet(LS_NEWS_CACHE, JSON.stringify(all));
    } catch (e) {
      /* 저장 실패는 무시 */
    }
  }

  function loadNews(key, force) {
    var category = null;
    for (var i = 0; i < NEWS_CATEGORIES.length; i++) {
      if (NEWS_CATEGORIES[i].key === key) {
        category = NEWS_CATEGORIES[i];
      }
    }
    if (!category) {
      return Promise.resolve();
    }
    if (!force && state.news[key]) {
      return Promise.resolve();
    }
    if (!force) {
      var cached = cachedNews(key);
      if (cached) {
        state.news[key] = cached;
        if (key === 'main') {
          renderHomeNews();
        }
        renderNewsList();
        return Promise.resolve();
      }
    }
    setText('newsStatus', category.label + ' 뉴스를 불러오는 중…');
    return fetchNewsFeed(category).then(function (result) {
      state.news[key] = result.items;
      saveNewsCache(key, result.items);
      setText('newsStatus', '');
      if (key === 'main') {
        renderHomeNews();
      }
      renderNewsList();
    }).catch(function (err) {
      setText('newsStatus', '뉴스를 불러오지 못했습니다: ' + (err.message || '오류') + ' — 잠시 후 새로고침하세요');
    });
  }

  /* ---------------------------------------------------------
   * 12. 정부지원사업 (보조금24)
   * ------------------------------------------------------- */

  function gov24Url(key, page, perPage, query) {
    var url = GOV24_LIST + '?serviceKey=' + serviceKeyParam(key) +
      '&page=' + page + '&perPage=' + perPage + '&returnType=JSON';
    if (query) {
      url += '&cond[' + encodeURIComponent('서비스명::LIKE') + ']=' + encodeURIComponent(query);
    }
    return url;
  }

  function pickField(record, keys) {
    if (!record) {
      return '';
    }
    for (var i = 0; i < keys.length; i++) {
      var value = record[keys[i]];
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        return String(value).trim();
      }
    }
    return '';
  }

  /* 보조금24 응답 → 내부 모델 */
  function mapGov24(json) {
    if (!json) {
      throw new Error('보조금24 응답이 비었습니다');
    }
    if (!Array.isArray(json) && json.code !== undefined && json.code !== 0) {
      throw new Error('보조금24 오류(' + json.code + '): ' + (json.msg || '인증 실패'));
    }
    if (!Array.isArray(json) && !json.data) {
      throw new Error('보조금24 응답 형식이 예상과 다릅니다');
    }
    var rows = Array.isArray(json) ? json : json.data || [];
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var name = pickField(row, ['서비스명', '서비스명칭', 'SVC_NM']);
      if (!name) {
        continue;
      }
      out.push({
        id: pickField(row, ['서비스ID', 'SVC_ID', 'svcId', 'serviceId']),
        name: name,
        summary: pickField(row, ['서비스목적요약', '서비스목적']),
        field: pickField(row, ['서비스분야']),
        target: pickField(row, ['지원대상']),
        content: pickField(row, ['지원내용']),
        type: pickField(row, ['지원유형']),
        deadline: pickField(row, ['신청기한']),
        method: pickField(row, ['신청방법']),
        org: pickField(row, ['소관기관명']),
        dept: pickField(row, ['부서명']),
        tel: pickField(row, ['문의처전화번호', '전화문의']),
        url: pickField(row, ['상세조회URL', '온라인신청사이트URL']),
        userType: pickField(row, ['사용자구분'])
      });
    }
    return {
      items: out,
      total: Number(json.totalCount || out.length),
      page: Number(json.page || 1),
      perPage: Number(json.perPage || out.length)
    };
  }

  var EXAMPLE_BENEFITS = [
    {
      id: 'EX-1',
      name: '청년 월세 한시 특별지원 (예시)',
      field: '주거',
      summary: '무주택 청년에게 월 최대 20만원의 월세를 12개월간 지원하는 사업입니다. (예시 카드)',
      content: '월세 최대 20만원 × 12개월, 실제 납부액 범위 내',
      target: '만 19~34세 무주택 청년, 기준 중위소득 60% 이하',
      type: '현금',
      deadline: '상시 (예산 소진 시까지)',
      org: '국토교통부',
      tel: '1600-0000',
      url: 'https://www.gov.kr/',
      userType: '개인',
      example: true
    },
    {
      id: 'EX-2',
      name: '육아휴직 급여 (예시)',
      field: '보육·가족',
      summary: '육아휴직을 사용한 근로자에게 급여를 지원합니다. (예시 카드)',
      content: '통상임금의 80%(상한 월 150만원) 지급',
      target: '고용보험 가입 후 180일 이상, 만 8세 이하 자녀를 둔 근로자',
      type: '현금',
      deadline: '상시',
      org: '고용노동부',
      tel: '1350',
      url: 'https://www.gov.kr/',
      userType: '개인',
      example: true
    },
    {
      id: 'EX-3',
      name: '주거급여 (예시)',
      field: '주거',
      summary: '저소득 가구의 임차료와 수선비를 지원합니다. (예시 카드)',
      content: '임차급여 월 최대 40만원대, 수선유지비 별도',
      target: '기준 중위소득 48% 이하 가구',
      type: '현금',
      deadline: '상시',
      org: '국토교통부',
      tel: '1600-0000',
      url: 'https://www.gov.kr/',
      userType: '개인',
      example: true
    },
    {
      id: 'EX-4',
      name: '국민내일배움카드 (예시)',
      field: '일자리·창업',
      summary: '직업훈련 비용을 지원하는 카드를 발급합니다. (예시 카드)',
      content: '5년간 최대 500만원 훈련비 지원',
      target: '만 15세 이상 국민(공무원·대기업 재직자 등 제외)',
      type: '이용권',
      deadline: '상시',
      org: '고용노동부',
      tel: '1350',
      url: 'https://www.gov.kr/',
      userType: '개인',
      example: true
    },
    {
      id: 'EX-5',
      name: '청년도약계좌 (예시)',
      field: '금융·복지',
      summary: '청년의 중장기 자산 형성을 돕는 적립식 계좌입니다. (예시 카드)',
      content: '월 70만원 한도, 정부 기여금 및 이자소득 비과세',
      target: '만 19~34세, 개인소득 7,500만원 이하',
      type: '서비스',
      deadline: '상시 (은행 앱 신청)',
      org: '금융위원회',
      tel: '1397',
      url: 'https://www.gov.kr/',
      userType: '개인',
      example: true
    },
    {
      id: 'EX-6',
      name: '에너지바우처 (예시)',
      field: '환경·에너지',
      summary: '취약계층의 냉난방 에너지 비용을 지원합니다. (예시 카드)',
      content: '가구원 수에 따라 연간 20~40만원대 지원',
      target: '기준 중위소득 40% 이하 + 노인·장애인·영유아 등 포함 가구',
      type: '이용권',
      deadline: '매년 신청기간 별도',
      org: '산업통상자원부',
      tel: '1600-0000',
      url: 'https://www.gov.kr/',
      userType: '개인',
      example: true
    }
  ];

  function benefitText(item) {
    return [item.name, item.summary, item.target, item.content, item.field, item.type].join(' ').toLowerCase();
  }

  function benefitMatches(item, query, field, keywords) {
    if (field && item.field !== field) {
      return false;
    }
    if (keywords.length) {
      var text = benefitText(item);
      var hit = false;
      for (var i = 0; i < keywords.length; i++) {
        if (text.indexOf(String(keywords[i]).toLowerCase()) >= 0) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        return false;
      }
    }
    if (query) {
      var q = String(query).toLowerCase();
      if (benefitText(item).indexOf(q) < 0) {
        return false;
      }
    }
    return true;
  }

  function filterBenefits(items) {
    return items.filter(function (item) {
      return benefitMatches(item, state.benefitQuery, state.benefitField, state.benefitKeywords);
    });
  }

  function fillBenefitFields(items) {
    var select = $('benefitField');
    if (!select) {
      return;
    }
    var fields = [];
    items.forEach(function (item) {
      if (item.field && fields.indexOf(item.field) < 0) {
        fields.push(item.field);
      }
    });
    fields.sort();
    while (select.options.length > 1) {
      select.remove(1);
    }
    fields.forEach(function (field) {
      var opt = document.createElement('option');
      opt.value = field;
      opt.textContent = field;
      select.appendChild(opt);
    });
    if (state.benefitField && fields.indexOf(state.benefitField) >= 0) {
      select.value = state.benefitField;
    } else if (state.benefitField) {
      state.benefitField = '';
      select.value = '';
    }
  }

  function loadBenefits(force) {
    if (state.benefitLoading) {
      return Promise.resolve();
    }
    var key = String(state.settings.dataKey || '').trim();
    if (!key) {
      state.benefitRaw = EXAMPLE_BENEFITS.slice();
      state.benefitTotal = EXAMPLE_BENEFITS.length;
      state.benefitPage = 1;
      state.benefitServerSearch = false;
      show('benefitNotice', true);
      renderBenefitNotice('nokey');
      fillBenefitFields(state.benefitRaw);
      renderBenefits();
      setText('benefitStatus', '');
      return Promise.resolve();
    }

    state.benefitLoading = true;
    show('benefitNotice', false);
    setText('benefitStatus', '지원사업을 불러오는 중…');
    var query = state.benefitQuery.length >= 2 ? state.benefitQuery : '';
    state.benefitServerSearch = query !== '';
    var url = gov24Url(key, 1, 100, query);

    return getJSON(url, 15000).then(function (json) {
      var result = mapGov24(json);
      state.benefitRaw = result.items;
      state.benefitTotal = result.total;
      state.benefitPage = 1;
      fillBenefitFields(result.items);
      renderBenefits();
      setText('benefitStatus', result.items.length
        ? '전체 ' + result.total.toLocaleString() + '건 중 ' + result.items.length + '건 표시'
        : '조건에 맞는 항목이 없습니다. 검색어를 바꿔 보세요.');
    }).catch(function (err) {
      state.benefitRaw = [];
      state.benefitTotal = 0;
      renderBenefits();
      setText('benefitStatus', '지원사업을 불러오지 못했습니다: ' + describeDataError(err));
      show('benefitNotice', true);
      renderBenefitNotice('error', describeDataError(err));
    }).then(function () {
      state.benefitLoading = false;
    });
  }

  function loadMoreBenefits() {
    if (state.benefitLoading || !state.settings.dataKey) {
      return;
    }
    if (state.benefitRaw.length >= state.benefitTotal) {
      toast('더 불러올 항목이 없습니다');
      return;
    }
    state.benefitLoading = true;
    var nextPage = state.benefitPage + 1;
    var query = state.benefitServerSearch ? state.benefitQuery : '';
    setText('benefitStatus', '더 불러오는 중…');
    getJSON(gov24Url(state.settings.dataKey, nextPage, 100, query), 15000).then(function (json) {
      var result = mapGov24(json);
      state.benefitPage = nextPage;
      state.benefitTotal = result.total;
      var existing = {};
      state.benefitRaw.forEach(function (item) {
        existing[item.id] = true;
      });
      result.items.forEach(function (item) {
        if (!existing[item.id]) {
          state.benefitRaw.push(item);
        }
      });
      renderBenefits();
      setText('benefitStatus', '전체 ' + state.benefitTotal.toLocaleString() + '건 중 ' + state.benefitRaw.length + '건 표시');
    }).catch(function (err) {
      setText('benefitStatus', '더 불러오기 실패: ' + describeDataError(err));
    }).then(function () {
      state.benefitLoading = false;
    });
  }

  /* ---------------------------------------------------------
   * 13. 알림 기준 계산
   * ------------------------------------------------------- */

  function computeAlerts(weather, air, settings) {
    var alerts = [];
    var s = settings || DEFAULT_SETTINGS;

    if (air && air.pm25 !== null && air.pm25 !== undefined && Number(air.pm25) >= Number(s.thrPm25)) {
      alerts.push({
        type: 'pm25',
        label: '초미세먼지 주의',
        message: 'PM2.5 ' + round1(air.pm25) + '㎍/㎥ — 기준 ' + s.thrPm25 + '㎍/㎥ 초과 (' + (air.pm25Grade ? air.pm25Grade.label : '') + ')'
      });
    }
    if (air && air.pm10 !== null && air.pm10 !== undefined && Number(air.pm10) >= Number(s.thrPm10)) {
      alerts.push({
        type: 'pm10',
        label: '미세먼지 주의',
        message: 'PM10 ' + round1(air.pm10) + '㎍/㎥ — 기준 ' + s.thrPm10 + '㎍/㎥ 초과 (' + (air.pm10Grade ? air.pm10Grade.label : '') + ')'
      });
    }
    if (weather && weather.diff !== null && weather.diff !== undefined && Number(weather.diff) >= Number(s.thrDiff)) {
      alerts.push({
        type: 'diff',
        label: '일교차 큼',
        message: '오늘 일교차 ' + round1(weather.diff) + '℃ — 기준 ' + s.thrDiff + '℃ 이상, 겉옷을 챙기세요'
      });
    }
    if (weather && weather.hourly && weather.hourly.length) {
      var maxPop = 0;
      var maxPopHour = null;
      for (var i = 0; i < weather.hourly.length && i < 12; i++) {
        var pop = weather.hourly[i].pop;
        if (pop !== null && pop !== undefined && pop > maxPop) {
          maxPop = pop;
          maxPopHour = weather.hourly[i].hour;
        }
      }
      if (maxPop >= Number(s.thrPop)) {
        alerts.push({
          type: 'pop',
          label: '비 소식',
          message: '12시간 내 강수확률 최대 ' + Math.round(maxPop) + '%' +
            (maxPopHour !== null ? ' (' + hourLabel(maxPopHour) + ' 무렵)' : '') + ' — 우산을 챙기세요'
        });
      }
    }
    return alerts;
  }

  function notifiedKey(now) {
    var d = now || new Date();
    return LS_NOTIFIED_PREFIX + ymdDash(d);
  }

  function loadNotified(now) {
    var raw = lsGet(notifiedKey(now));
    if (!raw) {
      return [];
    }
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveNotified(list, now) {
    lsSet(notifiedKey(now), JSON.stringify(list));
  }

  function sendNotifications(alerts) {
    if (typeof Notification === 'undefined') {
      return;
    }
    if (Notification.permission !== 'granted') {
      return;
    }
    if (!navigator.serviceWorker || !navigator.serviceWorker.ready) {
      return;
    }
    navigator.serviceWorker.ready.then(function (registration) {
      var sent = loadNotified();
      alerts.forEach(function (alert) {
        if (sent.indexOf(alert.type) >= 0) {
          return;
        }
        try {
          registration.showNotification('생활 대시보드 · ' + alert.label, {
            body: alert.message,
            icon: './icon.svg',
            badge: './icon.svg',
            tag: 'alert-' + alert.type,
            lang: 'ko',
            data: { tab: 'home', type: alert.type }
          });
          sent.push(alert.type);
        } catch (e) {
          /* 알림 실패는 조용히 무시 */
        }
      });
      saveNotified(sent);
    }).catch(function () {
      /* noop */
    });
  }

  /* ---------------------------------------------------------
   * 14. AI 비서 (OpenAI)
   * ------------------------------------------------------- */

  function buildContext() {
    var lines = [];
    lines.push('[대시보드 요약 — ' + ymdDash(new Date()) + ' 기준, 위치 ' + LOC.name + ']');

    if (state.weather && state.weather.now) {
      var w = state.weather;
      lines.push('- 날씨(' + w.sourceLabel + '): ' + round1(w.now.temp) + '℃, ' + w.now.desc +
        ', 체감 ' + round1(w.now.feels) + '℃, 습도 ' + round1(w.now.humidity) + '%, 바람 ' + round1(w.now.wind) + 'km/h');
      if (w.daily && w.daily.length) {
        var today = w.daily[0];
        lines.push('- 오늘 최저/최고: ' + round1(today.min) + '℃ / ' + round1(today.max) + '℃, 일교차 ' + round1(w.diff) + '℃');
        var week = [];
        for (var i = 0; i < w.daily.length && i < 7; i++) {
          var d = w.daily[i];
          week.push(guessLabel(d.date) + ' ' + round1(d.min) + '~' + round1(d.max) + '℃ ' + d.desc +
            (d.pop !== null && d.pop !== undefined ? ' 강수 ' + Math.round(d.pop) + '%' : ''));
        }
        lines.push('- 주간: ' + week.join(' / '));
      }
      if (w.hourly && w.hourly.length) {
        var next = [];
        for (var h = 0; h < w.hourly.length && h < 6; h++) {
          var hh = w.hourly[h];
          next.push(hourLabel(hh.hour) + ' ' + round1(hh.temp) + '℃' +
            (hh.pop !== null && hh.pop !== undefined ? '·' + Math.round(hh.pop) + '%' : ''));
        }
        lines.push('- 6시간: ' + next.join(', '));
      }
    } else {
      lines.push('- 날씨: 아직 불러오지 못함');
    }

    if (state.air) {
      lines.push('- 미세먼지(' + state.air.sourceLabel + ', ' + state.air.station + '): PM2.5 ' +
        round1(state.air.pm25) + '㎍/㎥ ' + state.air.pm25Grade.label + ', PM10 ' +
        round1(state.air.pm10) + '㎍/㎥ ' + state.air.pm10Grade.label);
    } else {
      lines.push('- 미세먼지: 아직 불러오지 못함');
    }

    if (state.alerts.length) {
      lines.push('- 알림: ' + state.alerts.map(function (a) {
        return a.label + '(' + a.message + ')';
      }).join('; '));
    } else {
      lines.push('- 알림: 기준 초과 없음');
    }

    var news = state.news[state.newsCategory] || state.news.main || [];
    if (news.length) {
      var titles = [];
      for (var n = 0; n < news.length && n < 5; n++) {
        titles.push((n + 1) + ') ' + news[n].title + (news[n].source ? ' (' + news[n].source + ')' : ''));
      }
      lines.push('- 뉴스: ' + titles.join(' | '));
    }

    var benefits = filterBenefits(state.benefitRaw).slice(0, 4);
    if (benefits.length) {
      lines.push('- 관심 지원사업(' + state.settings.keywords.join(', ') + '): ' +
        benefits.map(function (b) {
          return b.name + (b.org ? ' [' + b.org + ']' : '') + (b.deadline ? ' 신청:' + b.deadline : '');
        }).join(' | '));
    }

    lines.push('- 사용자 알림 기준: PM2.5 ' + state.settings.thrPm25 + '㎍/㎥, PM10 ' + state.settings.thrPm10 +
      '㎍/㎥, 일교차 ' + state.settings.thrDiff + '℃, 강수확률 ' + state.settings.thrPop + '%');
    lines.push('위 데이터를 근거로 한국어로 짧고 실용적으로 답하세요. 데이터에 없는 내용은 추정이라고 밝히세요.');
    return lines.join('\n');
  }

  function callOpenAI(messages) {
    var key = String(state.settings.openaiKey || '').trim();
    if (!key) {
      return Promise.reject(new Error('OpenAI API 키가 없습니다. 설정에서 키를 넣어 주세요.'));
    }
    var model = state.settings.model || 'gpt-4o-mini';
    var payload = {
      model: model,
      messages: messages
    };
    /* o 시리즈(추론 모델)는 temperature·max_tokens를 받지 않는다 */
    if (/^o[0-9]/.test(model)) {
      payload.max_completion_tokens = 900;
    } else {
      payload.temperature = 0.5;
      payload.max_tokens = 700;
    }
    var controller = null;
    var timer = null;
    var options = {
      method: 'POST',
      mode: 'cors',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key
      },
      body: JSON.stringify(payload)
    };
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      options.signal = controller.signal;
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      timer = setTimeout(function () {
        if (settled) {
          return;
        }
        settled = true;
        if (controller) {
          try {
            controller.abort();
          } catch (e) {
            /* noop */
          }
        }
        reject(new Error('응답 시간이 초과되었습니다 (45초)'));
      }, 45000);

      fetch(OPENAI_CHAT, options).then(function (res) {
        return res.text().then(function (text) {
          return { res: res, text: text };
        });
      }).then(function (result) {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        var data = null;
        try {
          data = JSON.parse(result.text);
        } catch (e) {
          data = null;
        }
        if (!result.res.ok) {
          var msg = result.res.status === 401 ? '키가 올바르지 않습니다 (401)' :
            result.res.status === 429 ? '호출 한도/결제 한도를 초과했습니다 (429)' :
              result.res.status === 404 ? '모델을 찾을 수 없습니다 (404)' :
                '요청 실패 (HTTP ' + result.res.status + ')';
          if (data && data.error && data.error.message) {
            msg += ' — ' + data.error.message;
          }
          reject(new Error(msg));
          return;
        }
        var content = data && data.choices && data.choices[0] && data.choices[0].message
          ? data.choices[0].message.content : '';
        if (!content) {
          reject(new Error('빈 응답을 받았습니다'));
          return;
        }
        resolve(String(content).trim());
      }).catch(function (e) {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  function testOpenAIConnection() {
    var key = String(state.settings.openaiKey || '').trim();
    var out = $('openaiTestResult');
    if (!key) {
      if (out) {
        out.textContent = '키를 먼저 입력하세요.';
      }
      return;
    }
    if (out) {
      out.textContent = '연결 확인 중…';
    }
    var controller = null;
    var options = { method: 'GET', mode: 'cors', cache: 'no-store', headers: { Authorization: 'Bearer ' + key } };
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      options.signal = controller.signal;
    }
    fetch(OPENAI_MODELS, options).then(function (res) {
      return res.text().then(function (text) {
        return { res: res, text: text };
      });
    }).then(function (result) {
      var data = null;
      try {
        data = JSON.parse(result.text);
      } catch (e) {
        data = null;
      }
      if (!result.res.ok) {
        throw new Error(result.res.status === 401 ? '키가 올바르지 않습니다 (401)' : 'HTTP ' + result.res.status);
      }
      var list = data && data.data ? data.data : [];
      var hasModel = false;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === state.settings.model) {
          hasModel = true;
        }
      }
      if (out) {
        out.textContent = '연결 성공 · 사용 가능한 모델 ' + list.length + '개' +
          (hasModel ? ' · ' + state.settings.model + ' 사용 가능' : ' · ' + state.settings.model + ' 확인 필요');
      }
    }).catch(function (err) {
      if (out) {
        out.textContent = '연결 실패: ' + (err.message || '오류');
      }
    });
  }

  function addChat(role, text, extraClass) {
    var log = $('chatLog');
    if (!log) {
      return null;
    }
    var node = ce('div', 'msg ' + (role === 'user' ? 'msg-user' : role === 'error' ? 'msg-error' : 'msg-ai') + (extraClass ? ' ' + extraClass : ''), text);
    log.appendChild(node);
    log.scrollTop = log.scrollHeight;
    var main = $('appMain');
    if (main) {
      window.scrollTo(0, document.body.scrollHeight);
    }
    return node;
  }

  function askAssistant(question) {
    var text = String(question || '').trim();
    if (!text || state.chatBusy) {
      return;
    }
    if (!String(state.settings.openaiKey || '').trim()) {
      addChat('user', text);
      addChat('error', 'OpenAI API 키가 없습니다. [설정] 탭에서 키를 저장한 뒤 다시 시도해 주세요.');
      setText('assistantStatus', '설정에서 OpenAI 키를 넣으면 바로 답할 수 있습니다.');
      return;
    }

    addChat('user', text);
    state.chat.push({ role: 'user', content: text });
    state.chatBusy = true;
    var sendBtn = $('chatSend');
    if (sendBtn) {
      sendBtn.disabled = true;
    }
    var typing = addChat('ai', '답변 작성 중', 'msg-typing');
    setText('assistantStatus', '답변을 만들고 있습니다…');

    var history = state.chat.slice(-8);
    var messages = [{ role: 'system', content: buildContext() }].concat(history);

    callOpenAI(messages).then(function (answer) {
      if (typing && typing.parentNode) {
        typing.parentNode.removeChild(typing);
      }
      addChat('ai', answer);
      state.chat.push({ role: 'assistant', content: answer });
      setText('assistantStatus', '현재 대시보드 데이터를 함께 보내 답합니다.');
    }).catch(function (err) {
      if (typing && typing.parentNode) {
        typing.parentNode.removeChild(typing);
      }
      addChat('error', '답변을 받지 못했습니다: ' + (err.message || '오류'));
      setText('assistantStatus', '오류가 발생했습니다. 키·모델·네트워크를 확인하세요.');
      state.chat.pop();
    }).then(function () {
      state.chatBusy = false;
      if (sendBtn) {
        sendBtn.disabled = false;
      }
    });
  }

  /* ---------------------------------------------------------
   * 15. 렌더링
   * ------------------------------------------------------- */

  function renderWeather() {
    var w = state.weather;
    if (!w) {
      return;
    }
    setText('weatherTemp', round1(w.now.temp));
    setText('weatherDesc', w.now.desc);
    setText('weatherApparent', round1(w.now.feels) + '°');
    setText('weatherHumidity', round1(w.now.humidity) + '%');
    setText('weatherWind', round1(w.now.wind) + 'km/h');
    setText('weatherDiff', w.diff === null || w.diff === undefined ? '--' : round1(w.diff) + '℃');
    setText('weatherSource', w.sourceLabel + (w.supplement ? ' + 보조' : ''));
    setText('homeUpdated', '업데이트 ' + pad2(w.updated.getHours()) + ':' + pad2(w.updated.getMinutes()) +
      ' · ' + LOC.name);
    var iconNode = $('weatherIcon');
    if (iconNode) {
      iconNode.textContent = w.now.icon;
      iconNode.setAttribute('aria-label', w.now.desc);
    }

    var strip = $('hourlyStrip');
    if (strip) {
      clearNode(strip);
      if (!w.hourly.length) {
        strip.appendChild(ce('p', 'news-empty', '시간별 예보가 없습니다'));
      }
      w.hourly.forEach(function (item, index) {
        var box = ce('div', 'hourly-item' + (index === 0 ? ' is-now' : ''));
        box.appendChild(ce('span', 'hourly-time', index === 0 ? '지금' : hourLabel(item.hour)));
        box.appendChild(ce('span', 'hourly-icon', item.icon));
        box.appendChild(ce('span', 'hourly-temp', round1(item.temp) + '°'));
        box.appendChild(ce('span', 'hourly-pop', item.pop !== null && item.pop !== undefined ? '☂ ' + Math.round(item.pop) + '%' : ''));
        strip.appendChild(box);
      });
    }

    var list = $('dailyList');
    if (list) {
      clearNode(list);
      var weekMin = null;
      var weekMax = null;
      w.daily.forEach(function (day) {
        if (day.min !== null && (weekMin === null || day.min < weekMin)) {
          weekMin = day.min;
        }
        if (day.max !== null && (weekMax === null || day.max > weekMax)) {
          weekMax = day.max;
        }
      });
      w.daily.forEach(function (day) {
        var li = ce('li');
        li.appendChild(ce('span', 'daily-day', guessLabel(day.date)));
        li.appendChild(ce('span', 'daily-icon', day.icon));
        var barWrap = ce('div', 'daily-bar-wrap');
        var bar = ce('div', 'daily-bar');
        var fill = ce('span');
        var range = weekMax !== null && weekMin !== null ? weekMax - weekMin : 0;
        if (range > 0 && day.min !== null && day.max !== null) {
          var left = ((day.min - weekMin) / range) * 100;
          var width = Math.max(6, ((day.max - day.min) / range) * 100);
          fill.style.left = Math.round(left) + '%';
          fill.style.width = Math.round(width) + '%';
        }
        bar.appendChild(fill);
        barWrap.appendChild(bar);
        barWrap.appendChild(ce('span', 'daily-temp', round1(day.max) + '°'));
        li.appendChild(barWrap);
        var popText = day.pop !== null && day.pop !== undefined ? Math.round(day.pop) + '%' : '';
        li.appendChild(ce('span', 'daily-pop', popText));
        list.appendChild(li);
      });
      if (!w.daily.length) {
        list.appendChild(ce('li', 'news-empty', '주간 예보가 없습니다'));
      }
    }
  }

  function gradeClass(grade) {
    if (!grade) {
      return 'grade grade-unknown';
    }
    return 'grade grade-' + grade.key;
  }

  function renderDust() {
    var air = state.air;
    if (!air) {
      return;
    }
    setText('dustPm25Value', round1(air.pm25));
    setText('dustPm10Value', round1(air.pm10));
    setText('dustStation', air.station + ' · ' + air.sourceLabel);
    var g25 = $('dustPm25Grade');
    if (g25) {
      g25.textContent = air.pm25Grade.label;
      g25.className = gradeClass(air.pm25Grade);
    }
    var g10 = $('dustPm10Grade');
    if (g10) {
      g10.textContent = air.pm10Grade.label;
      g10.className = gradeClass(air.pm10Grade);
    }

    var chart = $('dustTrend');
    if (chart) {
      clearNode(chart);
      var trend = air.trend || [];
      if (!trend.length) {
        chart.appendChild(ce('p', 'news-empty', '추세 자료가 없습니다'));
      } else {
        var max = 1;
        trend.forEach(function (point) {
          if (point.pm25 !== null && point.pm25 > max) {
            max = point.pm25;
          }
        });
        trend.forEach(function (point) {
          var bar = ce('div', 'trend-bar');
          var value = point.pm25;
          var height = value === null ? 3 : Math.max(3, Math.round((value / max) * 46));
          bar.appendChild(ce('span', 'trend-bar-num', value === null ? '-' : Math.round(value)));
          var fill = ce('div', 'trend-bar-fill');
          fill.style.height = height + 'px';
          bar.appendChild(fill);
          bar.appendChild(ce('span', 'trend-bar-time', point.label));
          chart.appendChild(bar);
        });
      }
    }
  }

  function renderAlerts() {
    var banner = $('alertBanner');
    var listNode = $('alertList');
    var badge = $('alertBadge');
    var alerts = state.alerts;
    if (listNode) {
      clearNode(listNode);
      alerts.forEach(function (alert) {
        listNode.appendChild(ce('li', '', alert.message));
      });
    }
    if (banner) {
      if (alerts.length) {
        banner.removeAttribute('hidden');
      } else {
        banner.setAttribute('hidden', '');
      }
    }
    if (badge) {
      if (alerts.length) {
        badge.textContent = String(alerts.length);
        badge.removeAttribute('hidden');
      } else {
        badge.setAttribute('hidden', '');
      }
    }
  }

  function renderHomeNews() {
    var list = $('homeNewsList');
    if (!list) {
      return;
    }
    var items = state.news.main || [];
    clearNode(list);
    if (!items.length) {
      list.appendChild(ce('li', 'news-empty', '뉴스를 불러오는 중이거나 표시할 항목이 없습니다.'));
    }
    items.slice(0, 3).forEach(function (item) {
      var li = ce('li');
      var a = ce('a', 'news-item');
      a.href = item.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.appendChild(ce('span', 'news-title', item.title));
      var meta = ce('div', 'news-meta');
      if (item.source) {
        meta.appendChild(ce('span', 'news-source', item.source));
      }
      if (item.published) {
        meta.appendChild(ce('span', '', timeAgo(item.published)));
      }
      a.appendChild(meta);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function renderNewsCategories() {
    var wrap = $('newsCategories');
    if (!wrap) {
      return;
    }
    clearNode(wrap);
    NEWS_CATEGORIES.forEach(function (category) {
      var btn = ce('button', 'chip' + (category.key === state.newsCategory ? ' is-active' : ''), category.label);
      btn.type = 'button';
      btn.setAttribute('data-category', category.key);
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', category.key === state.newsCategory ? 'true' : 'false');
      btn.addEventListener('click', function () {
        state.newsCategory = category.key;
        renderNewsCategories();
        renderNewsList();
        loadNews(category.key, false);
        setText('assistantStatus', '현재 대시보드 데이터를 함께 보내 답합니다.');
      });
      wrap.appendChild(btn);
    });
  }

  function renderNewsList() {
    var list = $('newsList');
    if (!list) {
      return;
    }
    var items = state.news[state.newsCategory] || [];
    clearNode(list);
    if (!items.length) {
      list.appendChild(ce('li', 'news-empty', '뉴스를 불러오는 중이거나 표시할 항목이 없습니다.'));
      return;
    }
    items.forEach(function (item) {
      var li = ce('li');
      var a = ce('a', 'news-item');
      a.href = item.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.appendChild(ce('span', 'news-title', item.title));
      var meta = ce('div', 'news-meta');
      if (item.source) {
        meta.appendChild(ce('span', 'news-source', item.source));
      }
      if (item.published) {
        meta.appendChild(ce('span', '', timeAgo(item.published)));
      }
      a.appendChild(meta);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function renderBenefitNotice(kind, detail) {
    var box = $('benefitNotice');
    if (!box) {
      return;
    }
    clearNode(box);
    if (kind === 'nokey') {
      box.appendChild(ce('strong', '', '예시 카드로 보고 있습니다'));
      box.appendChild(ce('p', '', '실제 지원사업 목록을 보려면 공공데이터포털 인증키(무료·자동승인)를 발급해 설정에 넣어 주세요.'));
      var steps = ce('ol');
      steps.appendChild(ce('li', '', 'data.go.kr 접속 → 로그인'));
      steps.appendChild(ce('li', '', '"대한민국 공공서비스(혜택) 정보" 검색 후 활용신청 (자동승인)'));
      steps.appendChild(ce('li', '', '마이페이지 → 일반 인증키(Decoding) 복사'));
      steps.appendChild(ce('li', '', '이 앱 [설정] → 공공데이터포털 인증키에 붙여넣기'));
      box.appendChild(steps);
      var link = ce('a', '', 'data.go.kr에서 발급받기');
      link.href = 'https://www.data.go.kr/data/15113968/openapi.do';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      box.appendChild(link);
    } else if (kind === 'error') {
      box.appendChild(ce('strong', '', '지원사업을 불러오지 못했습니다'));
      box.appendChild(ce('p', '', detail || '키와 네트워크를 확인한 뒤 다시 시도해 주세요.'));
      var retry = ce('button', 'ghost-btn', '다시 시도');
      retry.type = 'button';
      retry.addEventListener('click', function () {
        loadBenefits(true);
      });
      box.appendChild(retry);
    } else {
      box.appendChild(ce('strong', '', detail || ''));
    }
  }

  function benefitCard(item) {
    var card = ce('article', 'benefit-card');
    var top = ce('div', 'benefit-top');
    top.appendChild(ce('h3', 'benefit-title', item.name));
    if (item.field) {
      top.appendChild(ce('span', 'benefit-badge' + (item.example ? ' is-example' : ''), item.field));
    }
    card.appendChild(top);

    var summary = item.summary || item.content || '';
    if (summary) {
      card.appendChild(ce('p', 'benefit-summary', summary));
    }

    var tags = ce('div', 'benefit-tags');
    if (item.type) {
      String(item.type).split('||').forEach(function (part) {
        var t = part.trim();
        if (t) {
          tags.appendChild(ce('span', 'tag', t));
        }
      });
    }
    if (item.userType) {
      tags.appendChild(ce('span', 'tag', item.userType));
    }
    if (item.deadline) {
      tags.appendChild(ce('span', 'tag', item.deadline));
    }
    if (tags.childNodes.length) {
      card.appendChild(tags);
    }

    var foot = ce('div', 'benefit-foot');
    foot.appendChild(ce('span', '', item.org || '기관 정보 없음'));
    if (item.url && /^https?:\/\//i.test(item.url)) {
      var link = ce('a', '', '자세히 보기');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      foot.appendChild(link);
    }
    card.appendChild(foot);
    return card;
  }

  function renderBenefits() {
    var list = $('benefitList');
    if (!list) {
      return;
    }
    var filtered = filterBenefits(state.benefitRaw);
    clearNode(list);
    setText('benefitCount', '표시 ' + filtered.length.toLocaleString() + '건');

    if (!filtered.length) {
      var empty = ce('div', 'benefit-card');
      var emptyText = '조건에 맞는 지원사업이 없습니다. 검색어나 분야·키워드를 바꿔 보세요.';
      if (state.settings.dataKey && state.benefitRaw.length < state.benefitTotal) {
        emptyText = '지금 불러온 ' + state.benefitRaw.length + '건 중에는 조건에 맞는 사업이 없습니다. 아래에서 범위를 넓혀 보세요.';
      }
      empty.appendChild(ce('p', 'news-empty', emptyText));
      list.appendChild(empty);
    }
    filtered.slice(0, 40).forEach(function (item) {
      list.appendChild(benefitCard(item));
    });

    if (state.settings.dataKey && filtered.length > 40) {
      list.appendChild(ce('p', 'list-count', '상위 40건만 표시합니다. 검색어로 좁혀 보세요.'));
    }
    if (state.settings.dataKey && state.benefitRaw.length < state.benefitTotal && !state.benefitServerSearch) {
      var more = ce('button', 'ghost-btn', '더 불러오기 (' + state.benefitRaw.length.toLocaleString() + '/' + state.benefitTotal.toLocaleString() + ')');
      more.type = 'button';
      more.addEventListener('click', function () {
        loadMoreBenefits();
      });
      list.appendChild(more);
    }
  }

  function renderHomeBenefits() {
    var wrap = $('homeBenefitsList');
    if (!wrap) {
      return;
    }
    clearNode(wrap);
    var filtered = filterBenefits(state.benefitRaw).slice(0, 3);
    if (!filtered.length) {
      wrap.appendChild(ce('p', 'news-empty', '관심 키워드에 맞는 지원사업이 아직 없습니다. [설정]에서 키워드를 바꿔 보세요.'));
      return;
    }
    filtered.forEach(function (item) {
      wrap.appendChild(benefitCard(item));
    });
  }

  function renderBenefitKeywords() {
    var wrap = $('benefitKeywords');
    if (!wrap) {
      return;
    }
    clearNode(wrap);
    var keywords = state.settings.keywords;
    var all = ce('button', 'chip' + (state.benefitKeywords.length === 0 ? ' is-active' : ''), '전체');
    all.type = 'button';
    all.addEventListener('click', function () {
      state.benefitKeywords = [];
      renderBenefitKeywords();
      renderBenefits();
      renderHomeBenefits();
    });
    wrap.appendChild(all);
    keywords.forEach(function (keyword) {
      var active = state.benefitKeywords.indexOf(keyword) >= 0;
      var btn = ce('button', 'chip' + (active ? ' is-active' : ''), keyword);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        var idx = state.benefitKeywords.indexOf(keyword);
        if (idx >= 0) {
          state.benefitKeywords.splice(idx, 1);
        } else {
          state.benefitKeywords.push(keyword);
        }
        renderBenefitKeywords();
        renderBenefits();
        renderHomeBenefits();
      });
      wrap.appendChild(btn);
    });
  }

  function renderQuickQuestions() {
    var wrap = $('chatQuick');
    if (!wrap) {
      return;
    }
    clearNode(wrap);
    QUICK_QUESTIONS.forEach(function (question) {
      var btn = ce('button', 'chip', question);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        askAssistant(question);
      });
      wrap.appendChild(btn);
    });
  }

  function renderSettings() {
    var s = state.settings;
    var dataInput = $('keyDataGoKr');
    if (dataInput) {
      dataInput.value = s.dataKey;
    }
    var aiInput = $('keyOpenAI');
    if (aiInput) {
      aiInput.value = s.openaiKey;
    }
    setText('keyDataGoKrMasked', s.dataKey ? maskKey(s.dataKey) : '저장된 키 없음');
    setText('keyOpenAIMasked', s.openaiKey ? maskKey(s.openaiKey) : '저장된 키 없음');
    setText('keyDataGoKrStatus', s.dataKey
      ? '기상청 단기예보·에어코리아를 사용합니다.'
      : '키를 넣으면 기상청 단기예보와 에어코리아 실측값을 사용합니다. (없으면 Open-Meteo)');
    var modelSelect = $('openaiModel');
    if (modelSelect) {
      modelSelect.value = s.model;
    }
    var thrPm25 = $('thrPm25');
    if (thrPm25) {
      thrPm25.value = String(s.thrPm25);
    }
    var thrPm10 = $('thrPm10');
    if (thrPm10) {
      thrPm10.value = String(s.thrPm10);
    }
    var thrDiff = $('thrDiff');
    if (thrDiff) {
      thrDiff.value = String(s.thrDiff);
    }
    var thrPop = $('thrPop');
    if (thrPop) {
      thrPop.value = String(s.thrPop);
    }
    var kw = $('keywordInput');
    if (kw) {
      kw.value = s.keywords.join(', ');
    }
    setText('assistantModel', s.model);
    setText('appVersion', '버전 ' + VERSION + ' · ES2017 · 정적 PWA');
    updateNotifyStatus();
  }

  function updateNotifyStatus() {
    var out = $('notifyStatus');
    if (!out) {
      return;
    }
    if (typeof Notification === 'undefined') {
      out.textContent = '이 브라우저는 알림을 지원하지 않습니다.';
      return;
    }
    if (Notification.permission === 'granted') {
      out.textContent = '알림 허용됨 · 기준 초과 시 하루 한 번 알려드립니다.';
    } else if (Notification.permission === 'denied') {
      out.textContent = '알림이 차단되어 있습니다. 브라우저 사이트 설정에서 허용으로 바꿔 주세요.';
    } else {
      out.textContent = '아직 알림을 켜지 않았습니다. 위 버튼을 눌러 허용해 주세요.';
    }
  }

  /* ---------------------------------------------------------
   * 16. 데이터 로딩
   * ------------------------------------------------------- */

  function setHomeStatus(text) {
    setText('homeStatus', text || '');
  }

  function loadWeather() {
    var btn = $('homeRefreshBtn');
    if (btn) {
      btn.classList.add('is-spinning');
    }
    setHomeStatus('날씨를 불러오는 중…');
    var omPromise = getJSON(openMeteoUrl(), 14000).then(function (json) {
      return mapOpenMeteo(json);
    });
    var key = String(state.settings.dataKey || '').trim();
    if (!key) {
      return omPromise.then(function (model) {
        state.weather = model;
        renderWeather();
        setHomeStatus('');
        refreshAlerts();
      }).catch(function (err) {
        setHomeStatus('날씨를 불러오지 못했습니다: ' + (err.message || '오류'));
      }).then(function () {
        if (btn) {
          btn.classList.remove('is-spinning');
        }
      });
    }

    var base = kmaBase();
    var kmaPromise = getJSON(kmaUrl(key, base), 15000).then(function (json) {
      return mapKma(json);
    });

    return Promise.all([omPromise.catch(function () {
      return null;
    }), kmaPromise.catch(function () {
      return null;
    })]).then(function (results) {
      var om = results[0];
      var kma = results[1];
      var model = mergeWeather(kma, om);
      if (!model) {
        throw new Error('모든 예보 소스 실패');
      }
      state.weather = model;
      renderWeather();
      setHomeStatus(kma ? '' : '기상청 조회 실패 — Open-Meteo로 표시합니다');
      refreshAlerts();
    }).catch(function (err) {
      setHomeStatus('날씨를 불러오지 못했습니다: ' + describeDataError(err));
    }).then(function () {
      if (btn) {
        btn.classList.remove('is-spinning');
      }
    });
  }

  function loadAir() {
    var key = String(state.settings.dataKey || '').trim();
    if (!key) {
      return getJSON(openMeteoAirUrl(), 14000).then(function (json) {
        state.air = mapOpenMeteoAir(json);
        renderDust();
        refreshAlerts();
      }).catch(function (err) {
        setText('dustStation', '불러오기 실패');
        setHomeStatus('대기질을 불러오지 못했습니다: ' + (err.message || '오류'));
      });
    }

    var tried = ['인덕원', '평촌', '안양', '관악'];
    var index = 0;

    function attemptStation() {
      if (index >= tried.length) {
        return Promise.reject(new Error('측정소 자료 없음'));
      }
      var station = tried[index];
      index += 1;
      return getJSON(airKoreaStationUrl(key, station), 15000).then(function (json) {
        return mapAirKoreaStation(json);
      }).catch(function (err) {
        if (err && (err.status === 401 || err.status === 403)) {
          throw err; /* 인증 실패는 측정소를 바꿔도 같으므로 즉시 중단 */
        }
        return attemptStation();
      });
    }

    return Promise.all([
      attemptStation().catch(function () {
        return getJSON(airKoreaSidoUrl(key), 15000).then(function (json) {
          return mapAirKoreaSido(json);
        });
      }).catch(function () {
        return getJSON(openMeteoAirUrl(), 14000).then(function (json) {
          return mapOpenMeteoAir(json);
        });
      })
    ]).then(function (results) {
      var air = results[0];
      state.air = air;
      renderDust();
      refreshAlerts();
      if (air.source === 'open-meteo') {
        setHomeStatus('에어코리아 조회 실패 — Open-Meteo 대기질로 표시합니다');
      }
    }).catch(function (err) {
      setText('dustStation', '불러오기 실패');
      setHomeStatus('대기질을 불러오지 못했습니다: ' + describeDataError(err));
    });
  }

  function refreshAlerts() {
    state.alerts = computeAlerts(state.weather, state.air, state.settings);
    renderAlerts();
    if (state.alerts.length) {
      sendNotifications(state.alerts);
    }
    return state.alerts;
  }

  function loadAll(force) {
    if (force) {
      state.news = {};
    }
    loadWeather();
    loadAir();
    loadNews('main', force);
    loadBenefits(force);
    renderHomeBenefits();
  }

  /* ---------------------------------------------------------
   * 17. 탭 · 이벤트
   * ------------------------------------------------------- */

  function setTab(name) {
    state.currentTab = name;
    var tabs = ['home', 'news', 'benefits', 'assistant', 'settings'];
    tabs.forEach(function (tab) {
      var btn = $('tab-' + tab);
      var view = $('view-' + tab);
      var active = tab === name;
      if (btn) {
        if (active) {
          btn.classList.add('is-active');
          btn.setAttribute('aria-selected', 'true');
        } else {
          btn.classList.remove('is-active');
          btn.setAttribute('aria-selected', 'false');
        }
      }
      if (view) {
        if (active) {
          view.removeAttribute('hidden');
        } else {
          view.setAttribute('hidden', '');
        }
      }
    });
    if (name === 'news') {
      loadNews(state.newsCategory, false);
    }
    if (name === 'benefits') {
      renderBenefitKeywords();
      renderBenefits();
    }
    if (name === 'assistant') {
      var log = $('chatLog');
      if (log && !log.childNodes.length) {
        addChat('ai', '안녕하세요. 지금 화면의 날씨·미세먼지·뉴스·지원사업을 함께 보고 답합니다. 아래 빠른 질문을 눌러도 됩니다.');
      }
      var input = $('chatInput');
      if (input) {
        input.blur();
      }
    }
    window.scrollTo(0, 0);
  }

  function bindTabs() {
    var tabs = ['home', 'news', 'benefits', 'assistant', 'settings'];
    tabs.forEach(function (tab) {
      var btn = $('tab-' + tab);
      if (btn) {
        btn.addEventListener('click', function () {
          setTab(tab);
        });
      }
    });
    var more = $('homeNewsMore');
    if (more) {
      more.addEventListener('click', function () {
        setTab('news');
      });
    }
    var benefitMore = $('homeBenefitMore');
    if (benefitMore) {
      benefitMore.addEventListener('click', function () {
        setTab('benefits');
      });
    }
    var refresh = $('homeRefreshBtn');
    if (refresh) {
      refresh.addEventListener('click', function () {
        toast('새로고침 중…');
        loadAll(true);
      });
    }
  }

  function bindSettings() {
    var dataInput = $('keyDataGoKr');
    if (dataInput) {
      dataInput.addEventListener('input', function () {
        state.settings.dataKey = dataInput.value.trim();
        setText('keyDataGoKrMasked', state.settings.dataKey ? maskKey(state.settings.dataKey) : '저장된 키 없음');
        saveSettingsSoon();
      });
      dataInput.addEventListener('change', function () {
        saveSettings();
        toast('공공데이터 키를 저장했습니다');
        loadWeather();
        loadAir();
        loadBenefits(true);
      });
    }

    var aiInput = $('keyOpenAI');
    if (aiInput) {
      aiInput.addEventListener('input', function () {
        state.settings.openaiKey = aiInput.value.trim();
        setText('keyOpenAIMasked', state.settings.openaiKey ? maskKey(state.settings.openaiKey) : '저장된 키 없음');
        saveSettingsSoon();
      });
      aiInput.addEventListener('change', function () {
        saveSettings();
        toast('OpenAI 키를 저장했습니다');
      });
    }

    var toggleData = $('keyDataGoKrToggle');
    if (toggleData && dataInput) {
      toggleData.addEventListener('click', function () {
        var isPassword = dataInput.type === 'password';
        dataInput.type = isPassword ? 'text' : 'password';
        toggleData.textContent = isPassword ? '숨기기' : '보기';
      });
    }

    var toggleAi = $('keyOpenAIToggle');
    if (toggleAi && aiInput) {
      toggleAi.addEventListener('click', function () {
        var isPassword = aiInput.type === 'password';
        aiInput.type = isPassword ? 'text' : 'password';
        toggleAi.textContent = isPassword ? '숨기기' : '보기';
      });
    }

    var modelSelect = $('openaiModel');
    if (modelSelect) {
      modelSelect.addEventListener('change', function () {
        state.settings.model = modelSelect.value;
        saveSettings();
        setText('assistantModel', state.settings.model);
        toast('모델: ' + state.settings.model);
      });
    }

    var testBtn = $('testOpenAIBtn');
    if (testBtn) {
      testBtn.addEventListener('click', function () {
        testOpenAIConnection();
      });
    }

    [['thrPm25', 'thrPm25'], ['thrPm10', 'thrPm10'], ['thrDiff', 'thrDiff'], ['thrPop', 'thrPop']].forEach(function (pair) {
      var input = $(pair[0]);
      if (!input) {
        return;
      }
      input.addEventListener('change', function () {
        var value = parseFloat(input.value);
        if (isFinite(value)) {
          state.settings[pair[1]] = value;
        } else {
          input.value = String(state.settings[pair[1]]);
        }
        saveSettings();
        refreshAlerts();
      });
    });

    var keywordInput = $('keywordInput');
    if (keywordInput) {
      keywordInput.addEventListener('change', function () {
        var parts = String(keywordInput.value || '').split(',');
        var cleaned = parts.map(function (part) {
          return part.trim();
        }).filter(function (part) {
          return part !== '';
        });
        state.settings.keywords = cleaned;
        state.benefitKeywords = cleaned.slice();
        saveSettings();
        renderBenefitKeywords();
        renderBenefits();
        renderHomeBenefits();
        toast('관심 키워드를 저장했습니다');
      });
    }

    var notifyBtn = $('notifyBtn');
    if (notifyBtn) {
      notifyBtn.addEventListener('click', function () {
        if (typeof Notification === 'undefined') {
          toast('이 브라우저는 알림을 지원하지 않습니다');
          return;
        }
        Notification.requestPermission().then(function (permission) {
          updateNotifyStatus();
          if (permission === 'granted') {
            toast('알림을 켰습니다');
            refreshAlerts();
          } else {
            toast('알림이 허용되지 않았습니다');
          }
        }).catch(function () {
          updateNotifyStatus();
        });
      });
    }

    var notifyTest = $('notifyTestBtn');
    if (notifyTest) {
      notifyTest.addEventListener('click', function () {
        if (typeof Notification === 'undefined') {
          toast('이 브라우저는 알림을 지원하지 않습니다');
          return;
        }
        if (Notification.permission !== 'granted') {
          toast('먼저 알림을 켜 주세요');
          return;
        }
        if (!navigator.serviceWorker || !navigator.serviceWorker.ready) {
          toast('서비스 워커가 아직 준비되지 않았습니다');
          return;
        }
        navigator.serviceWorker.ready.then(function (registration) {
          registration.showNotification('생활 대시보드 · 테스트', {
            body: '알림이 정상 동작합니다. 기준 초과 시 이렇게 알려드립니다.',
            icon: './icon.svg',
            badge: './icon.svg',
            tag: 'test',
            lang: 'ko'
          });
          toast('테스트 알림을 보냈습니다');
        }).catch(function () {
          toast('알림 전송에 실패했습니다');
        });
      });
    }

    var clearBtn = $('clearKeysBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        var ok = window.confirm('저장된 키와 설정을 이 기기에서 삭제할까요? 되돌릴 수 없습니다.');
        if (!ok) {
          return;
        }
        lsRemove(LS_SETTINGS);
        lsRemove(LS_NEWS_CACHE);
        state.settings = loadSettings();
        state.benefitKeywords = state.settings.keywords.slice();
        renderSettings();
        renderBenefitKeywords();
        toast('키와 설정을 삭제했습니다');
        loadAll(true);
      });
    }

    var reloadBtn = $('reloadBtn');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        window.location.reload();
      });
    }

    var search = $('benefitSearch');
    if (search) {
      search.addEventListener('input', function () {
        state.benefitQuery = search.value.trim();
        renderBenefits();
        if (ui.searchTimer) {
          clearTimeout(ui.searchTimer);
        }
        if (state.settings.dataKey) {
          var needReload = state.benefitQuery.length >= 2 || state.benefitServerSearch;
          if (needReload) {
            ui.searchTimer = setTimeout(function () {
              loadBenefits(true);
            }, 450);
          }
        }
      });
    }

    var fieldSelect = $('benefitField');
    if (fieldSelect) {
      fieldSelect.addEventListener('change', function () {
        state.benefitField = fieldSelect.value;
        renderBenefits();
      });
    }

    var chatForm = $('chatForm');
    if (chatForm) {
      chatForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = $('chatInput');
        if (!input) {
          return;
        }
        var text = input.value;
        input.value = '';
        askAssistant(text);
      });
    }

    window.addEventListener('scroll', function () {
      var header = $('appHeader');
      if (!header) {
        return;
      }
      if (window.scrollY > 4) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
    }, { passive: true });

    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', function (event) {
        var data = event.data || {};
        if (data.type === 'navigate' && typeof data.tab === 'string') {
          setTab(data.tab);
        }
      });
    }
  }

  /* ---------------------------------------------------------
   * 18. 서비스 워커
   * ------------------------------------------------------- */

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker.register('./sw.js').then(function () {
      updateNotifyStatus();
    }).catch(function (err) {
      if (window.console && console.warn) {
        console.warn('서비스 워커 등록 실패', err);
      }
    });
  }

  /* ---------------------------------------------------------
   * 19. 초기화
   * ------------------------------------------------------- */

  function init() {
    state.settings = loadSettings();
    state.benefitKeywords = state.settings.keywords.slice();
    bindTabs();
    bindSettings();
    renderSettings();
    renderNewsCategories();
    renderBenefitKeywords();
    renderQuickQuestions();
    addChat('ai', '안녕하세요. 지금 화면의 날씨·미세먼지·뉴스·지원사업을 함께 보고 답합니다. 아래 빠른 질문을 눌러도 됩니다.');

    /* 알림 클릭으로 열린 경우(?tab=home 등) 해당 탭으로 이동 */
    try {
      var params = String(window.location.search || '').replace(/^\?/, '').split('&');
      for (var p = 0; p < params.length; p++) {
        var pair = params[p].split('=');
        if (pair[0] === 'tab') {
          var wanted = decodeURIComponent(pair[1] || '');
          if (['home', 'news', 'benefits', 'assistant', 'settings'].indexOf(wanted) >= 0) {
            setTab(wanted);
          }
        }
      }
    } catch (e) {
      /* 쿼리 해석 실패는 무시 */
    }

    loadAll(false);

    if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      window.requestAnimationFrame(function () {
        document.body.classList.add('is-ready');
      });
    }
  }

  /* ---------------------------------------------------------
   * 20. 공개 API (테스트 훅 포함)
   * ------------------------------------------------------- */

  return {
    init: init,
    state: state,
    setTab: setTab,
    loadAll: loadAll,
    internal: {
      latLonToGrid: latLonToGrid,
      kmaBase: kmaBase,
      pmGrade: pmGrade,
      gradeFromCode: gradeFromCode,
      weatherFromWmo: weatherFromWmo,
      wmoFromKma: wmoFromKma,
      apparentTemp: apparentTemp,
      mapOpenMeteo: mapOpenMeteo,
      mapOpenMeteoAir: mapOpenMeteoAir,
      mapKma: mapKma,
      mapAirKoreaStation: mapAirKoreaStation,
      mapAirKoreaSido: mapAirKoreaSido,
      mergeWeather: mergeWeather,
      serviceKeyParam: serviceKeyParam,
      parseRss2json: parseRss2json,
      parseRssXml: parseRssXml,
      sourceFromTitle: sourceFromTitle,
      mapGov24: mapGov24,
      computeAlerts: computeAlerts,
      filterBenefits: filterBenefits,
      benefitMatches: benefitMatches,
      maskKey: maskKey,
      buildContext: buildContext,
      parseDateLike: parseDateLike,
      timeAgo: timeAgo,
      renderWeather: renderWeather,
      renderDust: renderDust,
      renderAlerts: renderAlerts,
      renderHomeNews: renderHomeNews,
      renderNewsList: renderNewsList,
      renderBenefits: renderBenefits,
      refreshView: function () {
        renderWeather();
        renderDust();
        renderAlerts();
        renderHomeNews();
        renderNewsList();
        renderBenefits();
      },
      openMeteoUrl: openMeteoUrl,
      openMeteoAirUrl: openMeteoAirUrl,
      gov24Url: gov24Url,
      kmaUrl: kmaUrl,
      describeDataError: describeDataError
    }
  };
})();

if (typeof window !== 'undefined') {
  window.App = App;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      App.init();
    });
  } else {
    App.init();
  }
}
