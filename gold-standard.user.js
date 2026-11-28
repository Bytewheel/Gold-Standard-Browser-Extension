// ==UserScript==
// @name         Gold Standard - price annotator (mobile / any browser)
// @namespace    https://github.com/Bytewheel
// @version      1.0.3
// @description  Annotate prices with gold ounces and work time. No extension required.
// @match        *://*/*
// @exclude      *://chrome.google.com/webstore/*
// @grant        none
// @run-at       document_idle
// ==/UserScript==

(function () {
  var r = typeof globalThis !== "undefined" ? globalThis : window;
  if (!r.__GS_MOBILE_CONFIG) r.__GS_MOBILE_CONFIG = { webAppUrl: "" };
(function () {
  var __root = typeof globalThis !== "undefined" ? globalThis : window;
  var __cfg = __root.__GS_MOBILE_CONFIG || {};
  var __style = document.createElement("style");
  __style.setAttribute("data-gold-standard", "");
  __style.textContent = "/* Gold Standard - injected into web pages */\n.pl-price {\n  --pl-accent: #8a5a00;\n  --pl-ink: #2e240c;\n  --pl-bg: #fff2cf;\n  --pl-border: #a8781f;\n  display: inline;\n  font: inherit;\n  color: inherit;\n}\n\n.pl-original { display: inline; }\n\n.pl-conv {\n  display: inline;\n  margin-left: 0.35em;\n  padding: 0 0.35em;\n  border: 1px solid var(--pl-border);\n  border-radius: 0.35em;\n  background: var(--pl-bg);\n  color: var(--pl-ink);\n  font: 650 0.86em/1.35 system-ui, -apple-system, \"Segoe UI\", sans-serif;\n  letter-spacing: 0;\n  white-space: nowrap;\n  text-decoration: none;\n  text-shadow: none;\n  box-decoration-break: clone;\n  -webkit-box-decoration-break: clone;\n}\n\n.pl-mode-tooltip {\n  position: relative;\n  border-bottom: 1px dotted var(--pl-accent);\n  cursor: help;\n}\n\n.pl-mode-tooltip .pl-tooltip-content {\n  display: none;\n  position: absolute;\n  z-index: 2147483646;\n  left: 0;\n  top: 1.5em;\n  min-width: 14em;\n  max-width: 26em;\n  padding: 0.5em 0.65em;\n  white-space: pre-line;\n  border: 1px solid var(--pl-border);\n  border-radius: 0.4em;\n  background: #fffaf0;\n  color: #3d3118;\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);\n}\n.pl-mode-tooltip:hover .pl-tooltip-content,\n.pl-mode-tooltip:focus .pl-tooltip-content,\n.pl-mode-tooltip:focus-within .pl-tooltip-content,\n.pl-mode-tooltip.pl-expanded .pl-tooltip-content { display: block; }\n\n.pl-mode-chip .pl-chip {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 1.15em;\n  height: 1.15em;\n  margin-left: 0.25em;\n  padding: 0;\n  border: 1px solid var(--pl-border);\n  border-radius: 50%;\n  background: var(--pl-accent);\n  color: #fff;\n  font: 700 0.72em/1 system-ui, sans-serif;\n  text-transform: lowercase;\n  cursor: pointer;\n  vertical-align: baseline;\n}\n.pl-mode-chip .pl-conv { display: none; }\n.pl-mode-chip.pl-expanded .pl-conv { display: inline; }\n\n.pl-panel {\n  position: fixed;\n  z-index: 2147483647;\n  right: 16px;\n  bottom: 16px;\n  width: min(360px, calc(100vw - 32px));\n  max-height: min(60vh, 520px);\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  border: 1px solid rgba(168, 107, 0, 0.45);\n  border-radius: 10px;\n  background: #fffdf7;\n  color: #2f2818;\n  font: 13px/1.45 system-ui, -apple-system, \"Segoe UI\", sans-serif;\n  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.22);\n}\n.pl-panel-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 8px 12px;\n  background: #f4e4bd;\n  border-bottom: 1px solid rgba(168, 107, 0, 0.25);\n}\n.pl-panel-close {\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font-size: 20px;\n  line-height: 1;\n  cursor: pointer;\n}\n.pl-panel-body { overflow: auto; padding: 6px 12px 10px; }\n.pl-panel-row {\n  display: flex;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 6px 0;\n  border-bottom: 1px dotted rgba(0, 0, 0, 0.12);\n}\n.pl-panel-price { font-weight: 700; white-space: nowrap; }\n.pl-panel-conv { color: #7a5a12; text-align: right; }\n\n.pl-toast {\n  position: fixed;\n  z-index: 2147483647;\n  top: 16px;\n  left: 50%;\n  transform: translateX(-50%);\n  max-width: min(560px, calc(100vw - 32px));\n  padding: 10px 14px;\n  border: 1px solid rgba(168, 107, 0, 0.45);\n  border-radius: 8px;\n  background: #fffdf7;\n  color: #2f2818;\n  font: 13px/1.5 system-ui, -apple-system, \"Segoe UI\", sans-serif;\n  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.22);\n}\n\n@media (prefers-color-scheme: dark) {\n  .pl-price {\n    --pl-ink: #fff0c2;\n    --pl-bg: #3a2f18;\n    --pl-border: #d9a93e;\n  }\n  .pl-mode-tooltip .pl-tooltip-content,\n  .pl-panel, .pl-toast {\n    background: #23201a;\n    color: #f3ead6;\n    border-color: rgba(220, 175, 80, 0.45);\n  }\n  .pl-panel-head { background: #3a311f; }\n  .pl-panel-conv { color: #e2bf6a; }\n}\n\n/* ---------------------------------------------------------------- *\n * Touch / small-screen adjustments (mobile Firefox and Chrome)\n * ---------------------------------------------------------------- */\n@media (hover: none) {\n  /* Sticky :hover on touch is confusing; tapping toggles .pl-expanded. */\n  .pl-mode-tooltip:hover .pl-tooltip-content { display: none; }\n  .pl-mode-tooltip.pl-expanded .pl-tooltip-content,\n  .pl-mode-tooltip:focus-within .pl-tooltip-content { display: block; }\n  .pl-mode-tooltip.pl-expanded .pl-tooltip-content {\n    position: fixed;\n    left: 50%;\n    top: auto;\n    bottom: calc(16px + env(safe-area-inset-bottom, 0px));\n    transform: translateX(-50%);\n    max-width: calc(100vw - 32px);\n  }\n  .pl-chip { min-width: 1.6em; min-height: 1.6em; }\n}\n\n@media (max-width: 600px) {\n  .pl-conv { font-size: 0.8em; white-space: normal; }\n  .pl-panel {\n    right: calc(8px + env(safe-area-inset-right, 0px));\n    left: calc(8px + env(safe-area-inset-left, 0px));\n    bottom: calc(8px + env(safe-area-inset-bottom, 0px));\n    width: auto;\n    max-height: 72vh;\n  }\n  .pl-panel-row { flex-wrap: wrap; }\n  .pl-panel-conv { text-align: left; }\n  .pl-toast {\n    top: calc(8px + env(safe-area-inset-top, 0px));\n    font-size: 12px;\n  }\n}\n";
  (document.head || document.documentElement).appendChild(__style);
/*
 * Gold Standard - shared, dependency-free core.
 * Loaded in: background (classic script / service worker), content scripts,
 * popup, options page, and Node tests.
 */
(function (root) {
  'use strict';

  var PL = {};

  /* ------------------------------------------------------------------ *
   * Constants
   * ------------------------------------------------------------------ */

  PL.CURRENCIES = [
    { code: 'USD', name: 'US Dollar', symbol: '$' },
    { code: 'EUR', name: 'Euro', symbol: '€' },
    { code: 'GBP', name: 'British Pound', symbol: '£' },
    { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
    { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
    { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$' },
    { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
    { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
    { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
    { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
    { code: 'DKK', name: 'Danish Krone', symbol: 'kr' },
    { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
    { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč' },
    { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft' },
    { code: 'RON', name: 'Romanian Leu', symbol: 'lei' },
    { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
    { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
    { code: 'RUB', name: 'Russian Ruble', symbol: '₽' },
    { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴' },
    { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
    { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
    { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$' },
    { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
    { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
    { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
    { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
    { code: 'ILS', name: 'Israeli Shekel', symbol: '₪' },
    { code: 'THB', name: 'Thai Baht', symbol: '฿' },
    { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
    { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
    { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
    { code: 'VND', name: 'Vietnamese Dong', symbol: '₫' },
    { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
    { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£' },
    { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨' },
    { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
    { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
    { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
    { code: 'ARS', name: 'Argentine Peso', symbol: 'AR$' },
    { code: 'CLP', name: 'Chilean Peso', symbol: 'CL$' },
    { code: 'COP', name: 'Colombian Peso', symbol: 'COL$' },
    { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/' },
    { code: 'TWD', name: 'New Taiwan Dollar', symbol: 'NT$' }
  ];

  PL.FREQUENCIES = {
    weekly: 52,
    biweekly: 26,
    semimonthly: 24,
    monthly: 12,
    bimonthly: 6,
    quarterly: 4,
    yearly: 1
  };

  PL.DEFAULT_SETTINGS = {
    enabled: true,
    displayMode: 'inline', // inline | tooltip | chip | panel | selection
    showGold: true,
    showTime: true,
    showPaycheck: false,
    showYearly: false,
    showGrams: false,
    currency: 'USD',
    dollarAs: 'user', // 'user' | 'USD'
    detectBareLabels: false,
    minAmount: 0,
    maxPerPage: 400,
    goldDecimals: 4,
    timeStyle: 'smart', // smart | hms | decimal | workdays
    hourlyRate: 30,
    paycheckAmount: 1200,
    paycheckFrequency: 'biweekly',
    yearlySalary: 62400,
    hoursPerYear: 2080,
    hoursPerDay: 8,
    refreshMinutes: 30,
    goldProviders: { goldApi: true, currencyApi: true, manual: true },
    fxProviders: { frankfurter: true, erApi: true, currencyApi: true },
    manualGoldPriceUsd: null,
    deniedSites: []
  };

  var NUMBER = String.raw`(?:\d{1,3}(?:[.,\u00A0\u202F\s]\d{3})+|\d+)(?:[.,]\d{1,2})?`;

  // Longest tokens first so US$ is not swallowed by $.
  var SYMBOL = [
    'US\\$', 'CA\\$', 'A\\$', 'R\\$', 'HK\\$', 'NT\\$', 'NZ\\$', 'MX\\$',
    'AR\\$', 'CL\\$', 'COL\\$', 'S\\$', 'C\\$', 'M\\$',
    'CHF', 'kr', 'zł', 'Kč', 'lei', 'Ft', 'Rp', 'RM', 'S/', 'E£', 'د\\.إ', '﷼', '৳',
    'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK',
    'PLN', 'CZK', 'HUF', 'RON', 'INR', 'KRW', 'RUB', 'UAH', 'TRY', 'BRL',
    'MXN', 'ZAR', 'HKD', 'SGD', 'ILS', 'THB', 'PHP', 'IDR', 'MYR', 'VND',
    'NGN', 'EGP', 'PKR', 'BDT', 'AED', 'SAR', 'ARS', 'CLP', 'COP', 'PEN', 'TWD',
    '\\$', '€', '£', '¥', '₹', '₩', '₽', '₴', '₺', '₪', '฿', '₱', '₫', '₦', '₨'
  ].join('|');

  var BEFORE_RE = new RegExp(
    '(' + SYMBOL + ')(?![A-Za-z])\\s*(' + NUMBER + ')(?!\\d|[.,]\\d)' +
    '(?!\\s*%|\\s*(?:x|×)\\s*\\d)',
    'g'
  );
  var AFTER_RE = new RegExp(
    '\\b(' + NUMBER + ')(?!\\d|[.,]\\d)\\s*(' + SYMBOL + ')(?![A-Za-z])' +
    '(?!\\s*%|\\s*(?:x|×)\\s*\\d)',
    'g'
  );
  var BARE_RE = new RegExp(
    '\\b(?:price|cost|total|amount|fee|pay)\\s*[:\\-]\\s*(' + NUMBER + ')(?!\\d|[.,]\\d)',
    'gi'
  );

  var TROY_OZ_GRAMS = 31.1034768;

  /* ------------------------------------------------------------------ *
   * Helpers
   * ------------------------------------------------------------------ */

  function isPositiveNumber(value) {
    return typeof value === 'number' && isFinite(value) && value > 0;
  }

  function num(value, fallback) {
    var n = typeof value === 'string' ? parseFloat(value.replace(/,/g, '')) : value;
    return isPositiveNumber(n) ? n : fallback;
  }

  PL.normalizeSettings = function (raw) {
    var s = {};
    var d = PL.DEFAULT_SETTINGS;
    raw = raw || {};
    Object.keys(d).forEach(function (key) {
      s[key] = raw[key] === undefined ? d[key] : raw[key];
    });

    s.enabled = !!s.enabled;
    if (['inline', 'tooltip', 'chip', 'panel', 'selection'].indexOf(s.displayMode) < 0) {
      s.displayMode = d.displayMode;
    }
    ['showGold', 'showTime', 'showPaycheck', 'showYearly', 'showGrams', 'detectBareLabels']
      .forEach(function (k) { s[k] = !!s[k]; });
    if (!/^[A-Z]{3}$/.test(s.currency)) s.currency = d.currency;
    s.currency = s.currency.toUpperCase();
    if (s.dollarAs !== 'USD' && s.dollarAs !== 'user') s.dollarAs = d.dollarAs;
    if (['smart', 'hms', 'decimal', 'workdays'].indexOf(s.timeStyle) < 0) s.timeStyle = d.timeStyle;
    if (!PL.FREQUENCIES[s.paycheckFrequency]) s.paycheckFrequency = d.paycheckFrequency;

    s.minAmount = Math.max(0, num(s.minAmount, 0));
    s.maxPerPage = Math.min(5000, Math.max(1, Math.round(num(s.maxPerPage, 400))));
    s.goldDecimals = Math.min(8, Math.max(0, Math.round(num(s.goldDecimals, 4))));
    // Salary fields may be intentionally blank: resolveSalary() derives them.
    ['hourlyRate', 'paycheckAmount', 'yearlySalary'].forEach(function (k) {
      var given = raw[k];
      s[k] = given === undefined ? d[k] : num(given, null);
    });
    s.hoursPerYear = Math.min(8760, Math.max(1, num(s.hoursPerYear, d.hoursPerYear)));
    s.hoursPerDay = Math.min(24, Math.max(1, num(s.hoursPerDay, d.hoursPerDay)));
    s.refreshMinutes = Math.min(1440, Math.max(5, Math.round(num(s.refreshMinutes, 30))));
    s.manualGoldPriceUsd = isPositiveNumber(num(s.manualGoldPriceUsd, null))
      ? num(s.manualGoldPriceUsd, null) : null;

    ['goldProviders', 'fxProviders'].forEach(function (group) {
      var defaults = d[group];
      var given = raw[group] || {};
      s[group] = {};
      Object.keys(defaults).forEach(function (p) {
        s[group][p] = given[p] === undefined ? defaults[p] : !!given[p];
      });
    });

    s.deniedSites = Array.isArray(s.deniedSites)
      ? s.deniedSites.map(function (x) { return String(x).trim().toLowerCase(); }).filter(Boolean)
      : [];
    return s;
  };

  PL.siteAllowed = function (hostname, settings) {
    if (!hostname) return true;
    var host = hostname.toLowerCase();
    return !(settings.deniedSites || []).some(function (site) {
      site = site.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
      return host === site || host.slice(-(site.length + 1)) === '.' + site;
    });
  };

  /* ------------------------------------------------------------------ *
   * Number / price parsing
   * ------------------------------------------------------------------ */

  PL.parseAmount = function (raw) {
    if (!raw) return null;
    var s = String(raw).replace(/[\u00A0\u202F\s]/g, '');
    var lastDot = s.lastIndexOf('.');
    var lastComma = s.lastIndexOf(',');
    if (lastDot >= 0 && lastComma >= 0) {
      var dec = lastDot > lastComma ? '.' : ',';
      var thou = dec === '.' ? ',' : '.';
      s = s.split(thou).join('').replace(dec, '.');
    } else if (lastDot >= 0 || lastComma >= 0) {
      var sep = lastDot >= 0 ? '.' : ',';
      var parts = s.split(sep);
      var tail = parts[parts.length - 1];
      if (parts.length > 2 || (tail.length === 3 && parts[0] !== '0')) {
        s = parts.join('');
      } else if (tail.length <= 2 || tail.length > 3) {
        s = parts.join('.');
      } else {
        s = parts.join('.');
      }
    }
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  };

  function mapSymbol(token, settings) {
    var t = token.replace(/\\/g, '');
    var direct = {
      'US$': 'USD', 'CA$': 'CAD', 'A$': 'AUD', 'R$': 'BRL', 'HK$': 'HKD',
      'NT$': 'TWD', 'NZ$': 'NZD', 'MX$': 'MXN', 'AR$': 'ARS', 'CL$': 'CLP',
      'COL$': 'COP', 'S$': 'SGD', 'C$': 'CAD', 'M$': 'MXN', 'CHF': 'CHF',
      'kr': 'SEK', 'zł': 'PLN', 'Kč': 'CZK', 'lei': 'RON', 'Ft': 'HUF',
      'Rp': 'IDR', 'RM': 'MYR', 'S/': 'PEN', 'E£': 'EGP', 'د.إ': 'AED',
      '﷼': 'SAR', '৳': 'BDT', '€': 'EUR', '£': 'GBP', '¥': 'JPY',
      '₹': 'INR', '₩': 'KRW', '₽': 'RUB', '₴': 'UAH', '₺': 'TRY',
      '₪': 'ILS', '฿': 'THB', '₱': 'PHP', '₫': 'VND', '₦': 'NGN', '₨': 'PKR'
    };
    if (direct[t]) return direct[t];
    if (t === '$') return settings.dollarAs === 'USD' ? 'USD' : settings.currency;
    if (/^[A-Z]{3}$/.test(t)) return t;
    return settings.currency;
  }

  function collect(re, text, make) {
    var out = [];
    var m;
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      var entry = make(m);
      if (entry) out.push(entry);
      if (m[0].length === 0) re.lastIndex++;
      if (out.length > 200) break;
    }
    return out;
  }

  function dedupe(matches) {
    matches.sort(function (a, b) {
      return a.start - b.start || (b.end - b.start) - (a.end - a.start);
    });
    var out = [];
    matches.forEach(function (m) {
      if (!out.some(function (o) { return m.start < o.end && m.end > o.start; })) out.push(m);
    });
    return out;
  }

  PL.detectPrices = function (text, settings) {
    settings = PL.normalizeSettings(settings);
    if (!text || typeof text !== 'string') return [];
    if (text.length > 50000) text = text.slice(0, 50000);

    var found = collect(BEFORE_RE, text, function (m) {
      var amount = PL.parseAmount(m[2]);
      if (amount === null || amount < settings.minAmount) return null;
      return {
        start: m.index, end: m.index + m[0].length, raw: m[0], amount: amount,
        currency: mapSymbol(m[1], settings), source: 'symbol-before'
      };
    });
    found = found.concat(collect(AFTER_RE, text, function (m) {
      var amount = PL.parseAmount(m[1]);
      if (amount === null || amount < settings.minAmount) return null;
      return {
        start: m.index, end: m.index + m[0].length, raw: m[0], amount: amount,
        currency: mapSymbol(m[2], settings), source: 'symbol-after'
      };
    }));
    if (settings.detectBareLabels) {
      found = found.concat(collect(BARE_RE, text, function (m) {
        var amount = PL.parseAmount(m[1]);
        if (amount === null || amount < settings.minAmount) return null;
        return {
          start: m.index + m[0].lastIndexOf(m[1]),
          end: m.index + m[0].lastIndexOf(m[1]) + m[1].length,
          raw: m[1], amount: amount, currency: settings.currency, source: 'bare-label'
        };
      }));
    }
    return dedupe(found).filter(function (m) {
      // Skip multiplication expressions such as "3 x $5" / "3 × €10".
      var before = text.slice(Math.max(0, m.start - 10), m.start);
      return !/\d\s*[x×]\s*$/.test(before);
    });
  };

  /* ------------------------------------------------------------------ *
   * Salary + conversion math
   * ------------------------------------------------------------------ */

  PL.resolveSalary = function (settings) {
    settings = PL.normalizeSettings(settings);
    var ppy = PL.FREQUENCIES[settings.paycheckFrequency] || 26;
    var hpy = settings.hoursPerYear;
    var hourly = isPositiveNumber(settings.hourlyRate) ? settings.hourlyRate : null;
    var paycheck = isPositiveNumber(settings.paycheckAmount) ? settings.paycheckAmount : null;
    var yearly = isPositiveNumber(settings.yearlySalary) ? settings.yearlySalary : null;

    if (hourly === null) hourly = yearly !== null ? yearly / hpy
      : (paycheck !== null ? paycheck * ppy / hpy : 25);
    if (paycheck === null) paycheck = yearly !== null ? yearly / ppy : hourly * hpy / ppy;
    if (yearly === null) yearly = hourly * hpy;

    return {
      hourly: hourly, paycheck: paycheck, yearly: yearly,
      paychecksPerYear: ppy, hoursPerYear: hpy, hoursPerDay: settings.hoursPerDay
    };
  };

  /**
   * market: { goldPriceUsd, fx: { USD: 1, EUR: 0.91, ... }, fetchedAt }
   * FX rates are "units of currency per 1 USD".
   */
  PL.convertPrice = function (amount, fromCurrency, settings, market) {
    settings = PL.normalizeSettings(settings);
    market = market || {};
    var fx = market.fx && typeof market.fx === 'object' ? market.fx : { USD: 1 };
    if (!isPositiveNumber(fx.USD)) fx.USD = 1;
    var from = String(fromCurrency || settings.currency).toUpperCase();
    var to = settings.currency;
    var fromRate = isPositiveNumber(fx[from]) ? fx[from] : (from === 'USD' ? 1 : null);
    var toRate = isPositiveNumber(fx[to]) ? fx[to] : (to === 'USD' ? 1 : null);

    var inUserCurrency = amount;
    if (fromRate && toRate) inUserCurrency = amount * toRate / fromRate;
    else if (from !== to) inUserCurrency = amount; // best effort when FX is missing

    var salary = PL.resolveSalary(settings);
    var goldUsd = isPositiveNumber(market.goldPriceUsd) ? market.goldPriceUsd : null;
    var goldInFrom = goldUsd && fromRate ? goldUsd * fromRate : null;
    var goldInUser = goldUsd && toRate ? goldUsd * toRate : null;
    var ounces = goldInFrom ? amount / goldInFrom : null;

    return {
      amount: amount,
      currency: from,
      inUserCurrency: inUserCurrency,
      userCurrency: to,
      salary: salary,
      ounces: ounces,
      grams: ounces === null ? null : ounces * TROY_OZ_GRAMS,
      goldPricePerOz: goldInFrom,
      goldPricePerOzUser: goldInUser,
      hours: inUserCurrency / salary.hourly,
      paychecks: inUserCurrency / salary.paycheck,
      yearlyFraction: inUserCurrency / salary.yearly
    };
  };

  /* ------------------------------------------------------------------ *
   * Formatting
   * ------------------------------------------------------------------ */

  PL.trimNumber = function (n, decimals) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    if (Math.abs(n) >= 1e9) return n.toExponential(2);
    var s = n.toFixed(Math.min(8, Math.max(0, decimals || 0)));
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  };

  PL.formatDuration = function (hours, settings) {
    settings = PL.normalizeSettings(settings);
    if (!isFinite(hours) || hours < 0) return '—';
    var hpd = settings.hoursPerDay;
    var totalMinutes = Math.round(hours * 60);
    var style = settings.timeStyle;

    function hms(totalMin) {
      var h = Math.floor(totalMin / 60);
      var m = totalMin % 60;
      var s = h ? h + 'h' : '';
      if (m || !h) s += (s ? ' ' : '') + m + 'm';
      return s || '0m';
    }
    function withSeconds() {
      var totalSeconds = Math.round(hours * 3600);
      var m = Math.floor(totalSeconds / 60);
      var s = totalSeconds % 60;
      return m ? m + 'm ' + s + 's' : s + 's';
    }
    function days(totalMin) {
      var totalHours = totalMin / 60;
      var d = Math.floor(totalHours / hpd);
      var rem = totalHours - d * hpd;
      var h = Math.floor(rem);
      var m = Math.round((rem - h) * 60);
      var out = d ? d + 'd' : '';
      if (h) out += (out ? ' ' : '') + h + 'h';
      if (m) out += (out ? ' ' : '') + m + 'm';
      return out || '0m';
    }

    if (style === 'decimal') return PL.trimNumber(hours, 2) + ' h';
    if (style === 'workdays') return days(totalMinutes);
    if (style === 'hms') return totalMinutes >= 60 ? hms(totalMinutes) : withSeconds();
    // smart
    if (totalMinutes >= hpd * 60 * 2) return days(totalMinutes);
    if (totalMinutes >= 60) return hms(totalMinutes);
    return withSeconds();
  };

  PL.buildResult = function (conversion, settings) {
    settings = PL.normalizeSettings(settings);
    var parts = [];
    var lines = [];

    if (settings.showGold && conversion.ounces !== null) {
      var oz = PL.trimNumber(conversion.ounces, settings.goldDecimals) + ' oz';
      var gramText = (settings.showGrams && conversion.grams !== null)
        ? ' (' + PL.trimNumber(conversion.grams, 2) + ' g)' : '';
      parts.push(oz + gramText);
      lines.push('Gold: ' + oz + gramText);
    } else if (settings.showGrams && conversion.grams !== null) {
      parts.push(PL.trimNumber(conversion.grams, 2) + ' g');
      lines.push('Gold: ' + PL.trimNumber(conversion.grams, 2) + ' g');
    }
    if (settings.showTime) {
      var dur = PL.formatDuration(conversion.hours, settings);
      parts.push(dur);
      lines.push('Work time: ' + dur);
    }
    if (settings.showPaycheck) {
      var pc = PL.trimNumber(conversion.paychecks, 3) + ' paychecks';
      parts.push(pc);
      lines.push('Paychecks: ' + pc);
    }
    if (settings.showYearly) {
      var pct = PL.trimNumber(conversion.yearlyFraction * 100, 3) + '% of yr';
      parts.push(pct);
      lines.push('Yearly salary: ' + pct);
    }

    var header = PL.trimNumber(conversion.amount, 4) + ' ' + conversion.currency;
    if (conversion.currency !== conversion.userCurrency && isFinite(conversion.inUserCurrency)) {
      header += ' ≈ ' + PL.trimNumber(conversion.inUserCurrency, 2) + ' ' + conversion.userCurrency;
    }
    return {
      inline: parts.join(' · '),
      lines: lines,
      tooltip: [header].concat(lines).join('\n'),
      parts: parts
    };
  };

  PL.formatMoneyStatus = function (market, settings) {
    settings = PL.normalizeSettings(settings);
    if (!market || !isPositiveNumber(market.goldPriceUsd)) return 'Gold price unavailable';
    var hasRate = market.fx && isPositiveNumber(market.fx[settings.currency]);
    var rate = hasRate ? market.fx[settings.currency] : 1;
    var price = market.goldPriceUsd * rate;
    var symbol = (PL.CURRENCIES.filter(function (c) { return c.code === settings.currency; })[0] || {}).symbol || '';
    var suffix = (!hasRate && settings.currency !== 'USD') ? ' USD (FX unavailable)' : '';
    return symbol + PL.trimNumber(price, 2) + ' / oz' + suffix +
      '  ·  ' + (market.goldSource || 'unknown source');
  };

  root.GoldStandardCore = PL;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/*
 * Gold Standard - market data fetching and caching.
 *
 * Shared by:
 *   - the extension background (service worker / background script)
 *   - the standalone bookmarklet/userscript runtime
 *   - the standalone web app
 *
 * It only needs the small promise-based storage interface exposed by
 * GoldStandardApi, so the same code works with chrome.storage or localStorage.
 */
(function (root) {
  'use strict';

  var Core = root.GoldStandardCore;
  if (!Core) throw new Error('GoldStandardCore must load before GoldStandardMarket');

  var GOLD_API = 'https://api.gold-api.com/price/XAU';
  var CURRENCY_API = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json';
  var FRANKFURTER = 'https://api.frankfurter.dev/v1/latest?base=USD';
  var ER_API = 'https://open.er-api.com/v6/latest/USD';
  var CACHE_KEY = 'market';

  function fetchJson(url, timeoutMs, fetchImpl) {
    var fetcher = fetchImpl || root.fetch;
    if (typeof fetcher !== 'function') {
      return Promise.reject(new Error('fetch is unavailable in this context'));
    }
    var ctrl = typeof root.AbortController !== 'undefined' ? new root.AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 9000) : null;
    var opts = { cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetcher(url, opts).then(function (res) {
      if (!res.ok) throw new Error(url + ' returned HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (timer) clearTimeout(timer);
      return data;
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function validPrice(n) {
    return typeof n === 'number' && isFinite(n) && n > 100 && n < 100000;
  }

  function fetchGoldPrice(settings, fetchImpl) {
    var errors = [];
    if (settings.goldProviders.goldApi) {
      return fetchJson(GOLD_API, undefined, fetchImpl).then(function (data) {
        var price = Number(data && data.price);
        if (!validPrice(price)) throw new Error('Unusable gold-api.com response');
        return { priceUsd: price, source: 'gold-api.com', errors: errors };
      }).catch(function (err) {
        errors.push('gold-api.com: ' + err.message);
        return null;
      }).then(function (result) {
        return result || fetchGoldFallback(settings, errors, fetchImpl);
      });
    }
    return fetchGoldFallback(settings, errors, fetchImpl);
  }

  function fetchGoldFallback(settings, errors, fetchImpl) {
    var chain = [];
    if (settings.goldProviders.currencyApi) chain.push('currencyApi');
    if (settings.goldProviders.manual) chain.push('manual');

    function next(i) {
      if (i >= chain.length) {
        return Promise.reject(new Error('No gold price source available (' + errors.join('; ') + ')'));
      }
      if (chain[i] === 'currencyApi') {
        return fetchJson(CURRENCY_API, undefined, fetchImpl).then(function (data) {
          var xau = data && data.usd && Number(data.usd.xau);
          var price = xau > 0 ? 1 / xau : NaN;
          if (!validPrice(price)) throw new Error('Unusable currency-api XAU rate');
          return { priceUsd: price, source: 'currency-api (jsDelivr)', errors: errors };
        }).catch(function (err) {
          errors.push('currency-api: ' + err.message);
          return next(i + 1);
        });
      }
      var manual = Number(settings.manualGoldPriceUsd);
      if (validPrice(manual)) {
        errors.push('Using manual gold price fallback');
        return Promise.resolve({ priceUsd: manual, source: 'manual entry', errors: errors });
      }
      return next(i + 1);
    }
    return next(0);
  }

  function fetchFxRates(settings, fetchImpl) {
    var errors = [];
    var providers = [];
    if (settings.fxProviders.frankfurter) providers.push('frankfurter');
    if (settings.fxProviders.erApi) providers.push('erApi');
    if (settings.fxProviders.currencyApi) providers.push('currencyApi');

    function normalizeRates(raw, lowercase) {
      var rates = { USD: 1 };
      Object.keys(raw || {}).forEach(function (key) {
        var code = lowercase ? key.toUpperCase() : key;
        var rate = Number(raw[key]);
        if (/^[A-Z]{3}$/.test(code) && isFinite(rate) && rate > 0) rates[code] = rate;
      });
      return rates;
    }

    function load(name) {
      if (name === 'frankfurter') {
        return fetchJson(FRANKFURTER, undefined, fetchImpl).then(function (data) {
          if (!data || !data.rates) throw new Error('Unusable Frankfurter response');
          return { rates: normalizeRates(data.rates, false), source: 'frankfurter.dev' };
        });
      }
      if (name === 'erApi') {
        return fetchJson(ER_API, undefined, fetchImpl).then(function (data) {
          if (!data || data.result !== 'success' || !data.rates) throw new Error('Unusable exchange rate API response');
          return { rates: normalizeRates(data.rates, false), source: 'open.er-api.com' };
        });
      }
      return fetchJson(CURRENCY_API, undefined, fetchImpl).then(function (data) {
        if (!data || !data.usd) throw new Error('Unusable currency-api response');
        return { rates: normalizeRates(data.usd, true), source: 'currency-api (jsDelivr)' };
      });
    }

    return Promise.all(providers.map(function (name) {
      return load(name).catch(function (err) {
        errors.push(name + ': ' + err.message);
        return null;
      });
    })).then(function (results) {
      var rates = { USD: 1 };
      var sources = [];
      results.forEach(function (res) {
        if (!res) return;
        sources.push(res.source);
        Object.keys(res.rates).forEach(function (code) {
          if (!isFinite(rates[code])) rates[code] = res.rates[code];
        });
      });
      if (sources.length < 1 && !providers.length) {
        rates.EUR = 0.92; rates.GBP = 0.78; rates.JPY = 155;
      }
      return { rates: rates, source: sources.join(' + ') || 'none', errors: errors };
    });
  }

  function readSettings(Api) {
    return Api.storageGet('settings').then(function (data) {
      return Core.normalizeSettings(data && data.settings);
    });
  }

  /**
   * Fetch (or reuse) the cached market snapshot.
   * Api is the promise-based storage wrapper; fetchImpl optionally overrides fetch.
   */
  function fetchMarket(Api, force, fetchImpl) {
    return readSettings(Api).then(function (settings) {
      var maxAge = settings.refreshMinutes * 60 * 1000;
      return Api.storageGet(CACHE_KEY).then(function (data) {
        var cached = data && data[CACHE_KEY];
        if (!force && cached && isFinite(cached.goldPriceUsd) &&
            Date.now() - (cached.fetchedAt || 0) < maxAge) {
          return cached;
        }
        var goldPromise = fetchGoldPrice(settings, fetchImpl);
        var fxPromise = fetchFxRates(settings, fetchImpl);
        return Promise.all([
          goldPromise.catch(function (err) { return { error: err.message }; }),
          fxPromise.catch(function (err) { return { error: err.message }; })
        ]).then(function (results) {
          var gold = results[0];
          var fx = results[1];
          var errors = (gold.errors || []).concat(fx.errors || []);
          if (gold.error) errors.push(gold.error);
          if (fx.error) errors.push(fx.error);

          var goldUnavailable = !isFinite(gold.priceUsd) &&
            !(cached && isFinite(cached.goldPriceUsd));
          var priceUsd = isFinite(gold.priceUsd) ? gold.priceUsd
            : (cached && isFinite(cached.goldPriceUsd) ? cached.goldPriceUsd : null);
          var rates = fx.rates || (cached && cached.fx) || { USD: 1 };
          var market = {
            goldPriceUsd: priceUsd,
            goldSource: gold.source || (cached && cached.goldSource) || (priceUsd ? 'cached' : null),
            fx: rates,
            fxSource: fx.source || (cached && cached.fxSource) || null,
            fetchedAt: Date.now(),
            errors: errors,
            stale: goldUnavailable || errors.length > 0
          };
          return Api.storageSet({ market: market }).then(function () {
            return market;
          });
        });
      });
    });
  }

  function convertText(Api, text) {
    return readSettings(Api).then(function (settings) {
      return Api.storageGet(CACHE_KEY).then(function (data) {
        var market = (data && data.market) || {};
        var matches = Core.detectPrices(text, settings);
        if (!matches.length) return { matches: [], message: 'No prices found in selection.' };
        return {
          matches: matches.map(function (m) {
            var conversion = Core.convertPrice(m.amount, m.currency, settings, market);
            return {
              raw: m.raw,
              currency: m.currency,
              amount: m.amount,
              result: Core.buildResult(conversion, settings)
            };
          })
        };
      });
    });
  }

  root.GoldStandardMarket = {
    fetchJson: fetchJson,
    fetchGoldPrice: fetchGoldPrice,
    fetchFxRates: fetchFxRates,
    fetchMarket: fetchMarket,
    convertText: convertText,
    readSettings: readSettings,
    validPrice: validPrice,
    CACHE_KEY: CACHE_KEY,
    ENDPOINTS: {
      gold: GOLD_API,
      currency: CURRENCY_API,
      frankfurter: FRANKFURTER,
      erApi: ER_API
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/*
 * Gold Standard - standalone browser-API shim.
 *
 * Provides the same small promise-based interface as lib/api.js, but backed by
 * localStorage (with an in-memory fallback). This lets the existing content
 * script run unchanged as a bookmarklet, userscript or on the standalone web
 * app page, where no chrome.* / browser.* extension API exists.
 */
(function (root) {
  'use strict';

  var Core = root.GoldStandardCore;
  var Market = root.GoldStandardMarket;
  if (!Core || !Market) {
    throw new Error('GoldStandardCore and GoldStandardMarket must load first');
  }

  var PREFIX = 'gold-standard:';
  var memory = {};
  var config = { webAppUrl: null, fetchImpl: null };
  var changedListeners = [];
  var messageListeners = [];
  var storageWorks = (function () {
    try {
      var probe = PREFIX + 'probe';
      root.localStorage.setItem(probe, '1');
      root.localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  })();

  function read(key) {
    if (storageWorks) {
      try {
        var raw = root.localStorage.getItem(PREFIX + key);
        return raw === null ? undefined : JSON.parse(raw);
      } catch (err) { /* fall through to memory */ }
    }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : undefined;
  }

  function write(key, value) {
    memory[key] = value;
    if (storageWorks) {
      try { root.localStorage.setItem(PREFIX + key, JSON.stringify(value)); }
      catch (err) { /* memory copy still works */ }
    }
    var changes = {};
    changes[key] = { newValue: value };
    changedListeners.slice().forEach(function (fn) {
      try { fn(changes, 'local'); } catch (err) { /* listener is cosmetic */ }
    });
  }

  function getSettings() {
    return Core.normalizeSettings(read('settings'));
  }

  function saveSettings(patch) {
    var next = Core.normalizeSettings(Object.assign({}, getSettings(), patch || {}));
    write('settings', next);
    return next;
  }

  function getMarket() {
    var m = read('market');
    return m && isFinite(m.goldPriceUsd) ? m : null;
  }

  function setMarket(market) {
    write('market', market);
    return market;
  }

  function dispatch(message) {
    messageListeners.slice().forEach(function (fn) {
      try { fn(message, { url: root.location ? root.location.href : '' }, function () {}); }
      catch (err) { /* one bad listener must not break the rest */ }
    });
  }

  function handleMessage(message) {
    if (!message || !message.type) return Promise.resolve({ ok: true, data: null });

    switch (message.type) {
      case 'get-settings':
        return Promise.resolve(getSettings());

      case 'set-settings': {
        var next = Core.normalizeSettings(message.settings);
        write('settings', next);
        return Promise.resolve(next);
      }

      case 'get-market': {
        var settings = getSettings();
        var market = getMarket();
        return Promise.resolve({
          market: market,
          settings: settings,
          status: Core.formatMoneyStatus(market, settings)
        });
      }

      case 'convert':
        return Market.convertText(Api, message.text || '');

      case 'refresh':
        return Market.fetchMarket(Api, true, config.fetchImpl).catch(function (err) {
          var cached = getMarket();
          if (cached) {
            cached.errors = (cached.errors || []).concat('Refresh failed: ' + err.message);
            cached.stale = true;
            write('market', cached);
            return cached;
          }
          return { goldPriceUsd: null, fx: { USD: 1 }, errors: [err.message], stale: true };
        });

      case 'open-options':
        if (config.webAppUrl && root.open) {
          try { root.open(config.webAppUrl, '_blank', 'noopener,noreferrer'); }
          catch (err) { root.location.href = config.webAppUrl; }
        }
        return Promise.resolve(true);

      // Messages the content script also understands are delivered locally so
      // the floating mobile control can drive it without a background page.
      case 'rescan':
      case 'toggle-panel':
      case 'selection-convert':
        dispatch(message);
        return Promise.resolve(true);

      case 'ping':
        return Promise.resolve(true);

      default:
        return Promise.resolve(null);
    }
  }

  var Api = {
    raw: {
      storage: {
        local: {
          get: function (keys, cb) { getFromStorage(keys).then(function (v) { cb(v); }); },
          set: function (items, cb) { setToStorage(items).then(function () { if (cb) cb(); }); }
        },
        onChanged: {
          addListener: function (fn) { changedListeners.push(fn); },
          removeListener: function (fn) {
            changedListeners = changedListeners.filter(function (x) { return x !== fn; });
          }
        }
      },
      runtime: {
        lastError: null,
        sendMessage: function (message, cb) {
          handleMessage(message).then(function (data) {
            if (cb) cb({ ok: true, data: data });
          }).catch(function (err) {
            if (cb) cb({ ok: false, error: err.message });
          });
        },
        onMessage: {
          addListener: function (fn) { messageListeners.push(fn); },
          removeListener: function (fn) {
            messageListeners = messageListeners.filter(function (x) { return x !== fn; });
          }
        },
        openOptionsPage: function (cb) {
          handleMessage({ type: 'open-options' }).then(function (v) { if (cb) cb(v); });
        }
      },
      // These are extension-only; no-ops keep shared code from breaking.
      alarms: {
        create: function (name, info, cb) { if (cb) cb(true); },
        clear: function (name, cb) { if (cb) cb(true); }
      },
      tabs: {
        query: function (query, cb) { if (cb) cb([]); },
        sendMessage: function (tabId, message, cb) { if (cb) cb(); }
      },
      action: null,
      browserAction: null
    },

    storageGet: getFromStorage,
    storageSet: setToStorage,

    sendMessage: function (message) {
      return handleMessage(message).then(function (data) {
        return { ok: true, data: data };
      }).catch(function (err) {
        return { ok: false, error: err.message };
      });
    },

    unwrap: function (response) {
      if (!response) throw new Error('No response from standalone runtime');
      if (!response.ok) throw new Error(response.error || 'Standalone runtime error');
      return response.data;
    },

    tabsQuery: function () { return Promise.resolve([]); },
    tabSend: function () { return Promise.resolve(); },
    createAlarm: function () { return Promise.resolve(true); },
    clearAlarm: function () { return Promise.resolve(true); },
    openOptions: function () { return handleMessage({ type: 'open-options' }); }
  };

  function getFromStorage(keys) {
    var list = typeof keys === 'string' ? [keys] : (Array.isArray(keys) ? keys : []);
    var out = {};
    list.forEach(function (key) {
      var value = read(key);
      if (value !== undefined) out[key] = value;
    });
    return Promise.resolve(out);
  }

  function setToStorage(items) {
    Object.keys(items || {}).forEach(function (key) { write(key, items[key]); });
    return Promise.resolve();
  }

  root.GoldStandalone = {
    Api: Api,

    /** Install the shim and seed it with the bookmarklet/web-app config. */
    install: function (options) {
      options = options || {};
      config.webAppUrl = options.webAppUrl || config.webAppUrl || null;
      config.fetchImpl = options.fetchImpl || null;
      if (options.settings) {
        write('settings', Core.normalizeSettings(options.settings));
      } else if (read('settings') === undefined) {
        write('settings', Core.DEFAULT_SETTINGS);
      }
      if (options.market && isFinite(options.market.goldPriceUsd)) {
        write('market', options.market);
      }
      root.GoldStandardApi = Api;
      return Api;
    },

    getSettings: getSettings,
    saveSettings: saveSettings,
    getMarket: getMarket,
    setMarket: setMarket,
    sendMessage: Api.sendMessage,
    refresh: function () { return handleMessage({ type: 'refresh' }); },
    convert: function (text) { return handleMessage({ type: 'convert', text: text }); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

  __root.GoldStandalone.install(__cfg);
  __root.GoldStandaloneWebAppUrl = __cfg.webAppUrl || "";
/*
 * Gold Standard content script: finds displayed prices and annotates them.
 */
(function () {
  'use strict';

  var Core = globalThis.GoldStandardCore;
  var Api = globalThis.GoldStandardApi;
  if (!Core || !Api) return;

  var settings = Core.DEFAULT_SETTINGS;
  var market = null;
  var observer = null;
  var scanTimer = null;
  var mutating = false;
  var wrappers = 0;
  var panel = null;
  var panelEntries = [];
  var panelRenderedCount = 0;
  var SKIP_SELECTOR = 'script,style,noscript,template,textarea,input,select,option,' +
    'code,pre,kbd,samp,svg,math,iframe,object,embed,' +
    '.gold-standard,.pl-price,.pl-conv,.pl-panel,.pl-toast,[contenteditable="true"],[data-pl-ignore]';

  function log() { /* silent by design */ }

  function loadState() {
    return Api.storageGet(['settings', 'market']).then(function (data) {
      settings = Core.normalizeSettings(data && data.settings);
      market = (data && data.market) || null;
      if (market && !isFinite(market.goldPriceUsd)) market = null;
      if (!market) {
        Api.sendMessage({ type: 'refresh' }).then(function (response) {
          var result = Api.unwrap(response);
          if (result && result.goldPriceUsd) market = result;
        }).catch(log);
      }
      applySiteState();
    }).catch(log);
  }

  function siteAllowed() {
    return Core.siteAllowed(location.hostname, settings);
  }

  function active() {
    return !!settings.enabled && siteAllowed() && settings.displayMode !== 'selection';
  }

  function applySiteState() {
    if (!active()) {
      unwrapAll();
      removePanel();
    }
  }

  /* ---------------------------------------------------------------- *
   * DOM annotation
   * ---------------------------------------------------------------- */

  function makeConversion(match) {
    var conv = Core.convertPrice(match.amount, match.currency, settings, market || {});
    return {
      conv: conv,
      result: Core.buildResult(conv, settings)
    };
  }

  function makeElement(match) {
    var data = makeConversion(match);
    var wrapper = document.createElement('span');
    wrapper.className = 'pl-price pl-mode-' + settings.displayMode;
    wrapper.dataset.plOriginal = match.raw;
    wrapper.dataset.plAmount = String(match.amount);
    wrapper.dataset.plCurrency = match.currency;
    wrapper.title = data.result.tooltip;

    var original = document.createElement('span');
    original.className = 'pl-original';
    original.textContent = match.raw;
    wrapper.appendChild(original);

    if (settings.displayMode === 'panel') {
      panelEntries.push({ id: 'pl-entry-' + (panelEntries.length + 1), match: match, data: data });
      wrapper.dataset.plEntry = panelEntries[panelEntries.length - 1].id;
      return wrapper;
    }

    if (settings.displayMode === 'chip') {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pl-chip';
      chip.textContent = 'i';
      chip.setAttribute('aria-label', 'Show price conversion');
      wrapper.appendChild(chip);
    }

    var convEl = document.createElement('span');
    convEl.className = 'pl-conv';
    convEl.textContent = data.result.inline;
    if (settings.displayMode === 'tooltip') {
      convEl.className += ' pl-tooltip-content';
      wrapper.tabIndex = 0;
    }
    wrapper.appendChild(convEl);
    return wrapper;
  }

  function scan() {
    if (!active() || !document.body) return;
    if (wrappers >= settings.maxPerPage) return;
    mutating = true;
    try {
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          if (!node.nodeValue || node.nodeValue.length < 3) return NodeFilter.FILTER_REJECT;
          var parent = node.parentElement;
          if (!parent || parent.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
          if (parent.closest('.pl-price')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      var nodes = [];
      var node;
      while ((node = walker.nextNode()) && nodes.length < 15000) nodes.push(node);

      nodes.forEach(function (textNode) {
        if (wrappers >= settings.maxPerPage) return;
        if (!textNode.parentNode) return;
        var text = textNode.nodeValue;
        if (!/[0-9]/.test(text)) return;
        var matches = Core.detectPrices(text, settings);
        if (!matches.length) return;

        var frag = document.createDocumentFragment();
        var last = 0;
        matches.forEach(function (m) {
          if (m.start > last) frag.appendChild(document.createTextNode(text.slice(last, m.start)));
          var el = makeElement(m);
          frag.appendChild(el);
          wrappers++;
          last = m.end;
        });
        if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
        textNode.parentNode.replaceChild(frag, textNode);
      });
      if (settings.displayMode === 'panel' && panelEntries.length) renderPanel();
    } finally {
      mutating = false;
    }
  }

  function scheduleScan() {
    if (!active()) return;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 180);
  }

  function setupObserver() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(function () {
      if (mutating) return;
      scheduleScan();
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true
    });
  }

  function unwrapAll() {
    mutating = true;
    try {
      var all = document.querySelectorAll('.pl-price');
      Array.prototype.forEach.call(all, function (el) {
        var text = document.createTextNode(el.dataset.plOriginal || el.textContent || '');
        if (el.parentNode) el.parentNode.replaceChild(text, el);
      });
      wrappers = 0;
      panelEntries = [];
      panelRenderedCount = 0;
    } finally {
      mutating = false;
    }
  }

  /* ---------------------------------------------------------------- *
   * Panel / toast UI
   * ---------------------------------------------------------------- */

  function removePanel() {
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    panel = null;
  }

  function renderPanel() {
    if (settings.displayMode !== 'panel' || !active()) return;
    if (panel && panelEntries.length === panelRenderedCount) return;
    panelRenderedCount = panelEntries.length;
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'pl-panel';
      panel.setAttribute('data-pl-ignore', '');
      panel.innerHTML =
        '<div class="pl-panel-head"><strong>Gold Standard</strong>' +
        '<button type="button" class="pl-panel-close" aria-label="Close">×</button></div>' +
        '<div class="pl-panel-body"></div>';
      panel.querySelector('.pl-panel-close').addEventListener('click', removePanel);
      (document.body || document.documentElement).appendChild(panel);
    }
    var body = panel.querySelector('.pl-panel-body');
    body.textContent = '';
    var seen = {};
    panelEntries.forEach(function (entry) {
      var key = entry.match.raw + '|' + entry.match.currency;
      if (seen[key]) return;
      seen[key] = true;
      var row = document.createElement('div');
      row.className = 'pl-panel-row';
      var price = document.createElement('div');
      price.className = 'pl-panel-price';
      price.textContent = entry.match.raw;
      var conv = document.createElement('div');
      conv.className = 'pl-panel-conv';
      conv.textContent = entry.data.result.inline || 'No conversion enabled';
      row.appendChild(price);
      row.appendChild(conv);
      body.appendChild(row);
    });
  }

  function showToast(htmlLines) {
    var toast = document.createElement('div');
    toast.className = 'pl-toast';
    toast.setAttribute('data-pl-ignore', '');
    htmlLines.forEach(function (text) {
      var line = document.createElement('div');
      line.textContent = text;
      toast.appendChild(line);
    });
    (document.body || document.documentElement).appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 7000);
  }

  function showSelectionResult(text) {
    Api.sendMessage({ type: 'convert', text: text }).then(function (response) {
      var result = Api.unwrap(response);
      if (!result || !result.matches.length) {
        showToast([result ? result.message : 'Could not convert selection.']);
        return;
      }
      var lines = [];
      result.matches.slice(0, 8).forEach(function (m) {
        lines.push(m.raw + '  →  ' + (m.result.inline || 'No conversion enabled'));
      });
      showToast(lines);
    }).catch(function (err) {
      showToast(['Gold Standard: ' + err.message]);
    });
  }

  /* ---------------------------------------------------------------- *
   * Events
   * ---------------------------------------------------------------- */

  function setupListeners() {
    document.addEventListener('click', function (event) {
      var target = event.target;
      var chip = target && target.closest ? target.closest('.pl-chip') : null;
      if (chip) {
        event.preventDefault();
        event.stopPropagation();
        var wrap = chip.closest('.pl-price');
        if (wrap) wrap.classList.toggle('pl-expanded');
        return;
      }
      // Touch screens have no hover: tap an annotated price to reveal the
      // tooltip. Ignore taps on links/form controls that may be inside it.
      if (settings.displayMode === 'tooltip' && target && target.closest) {
        var price = target.closest('.pl-mode-tooltip');
        if (price && !target.closest('a,button,input,select,textarea,label')) {
          var wasExpanded = price.classList.contains('pl-expanded');
          Array.prototype.forEach.call(document.querySelectorAll('.pl-mode-tooltip.pl-expanded'), function (el) {
            el.classList.remove('pl-expanded');
          });
          if (!wasExpanded) price.classList.add('pl-expanded');
        }
      }
    }, true);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        removePanel();
        Array.prototype.forEach.call(document.querySelectorAll('.pl-expanded'), function (el) {
          el.classList.remove('pl-expanded');
        });
      }
    });

    Api.raw.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync' && area !== 'local') return;
      if (changes.settings) {
        var next = Core.normalizeSettings(changes.settings.newValue);
        var modeChanged = next.displayMode !== settings.displayMode;
        settings = next;
        if (modeChanged || !active()) {
          unwrapAll();
          removePanel();
        }
        applySiteState();
        scheduleScan();
      }
      if (changes.market) {
        market = changes.market.newValue;
        if (!market || !isFinite(market.goldPriceUsd)) market = null;
        unwrapAll();
        scheduleScan();
      }
    });

    Api.raw.runtime.onMessage.addListener(function (message, sender, reply) {
      if (!message) return;
      if (message.type === 'selection-convert') {
        showSelectionResult(message.text || '');
      } else if (message.type === 'toggle-panel') {
        if (panel) removePanel();
        else {
          if (settings.displayMode !== 'panel') settings.displayMode = 'panel';
          unwrapAll();
          scan();
          renderPanel();
        }
      } else if (message.type === 'rescan') {
        unwrapAll();
        scan();
      }
      if (reply) reply({ ok: true });
    });
  }

  function init() {
    loadState().then(function () {
      setupObserver();
      setupListeners();
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { setTimeout(scan, 120); }, { once: true });
      } else {
        setTimeout(scan, 120);
      }
    });
  }

  init();
})();

/*
 * Gold Standard - tiny floating control for the bookmarklet/userscript build.
 * Injected after the content script so settings can be changed on a phone
 * without a browser-extension toolbar.
 */
(function (root) {
  'use strict';

  var Standalone = root.GoldStandalone;
  var Core = root.GoldStandardCore;
  if (!Standalone || !Core || !root.document || !root.document.body) return;
  if (root.document.getElementById('gs-mobile-control')) return;

  var doc = root.document;
  var host = doc.createElement('div');
  host.id = 'gs-mobile-control';
  host.setAttribute('data-pl-ignore', '');
  host.style.cssText =
    'position:fixed;z-index:2147483647;right:calc(10px + env(safe-area-inset-right,0px));' +
    'bottom:calc(10px + env(safe-area-inset-bottom,0px));font:13px/1.4 system-ui,sans-serif;' +
    'color:#2f2818;text-align:left;';

  var button = doc.createElement('button');
  button.type = 'button';
  button.textContent = 'GS';
  button.setAttribute('aria-label', 'Gold Standard options');
  button.style.cssText =
    'width:44px;height:44px;border-radius:50%;border:1px solid #a8781f;' +
    'background:#8a5a00;color:#fff;font:700 14px/1 system-ui,sans-serif;' +
    'box-shadow:0 3px 12px rgba(0,0,0,.3);cursor:pointer;';

  var card = doc.createElement('div');
  card.style.cssText =
    'display:none;position:absolute;right:0;bottom:52px;width:230px;max-width:calc(100vw - 24px);' +
    'padding:10px;border:1px solid #a8781f;border-radius:10px;background:#fffdf7;' +
    'box-shadow:0 8px 30px rgba(0,0,0,.28);';

  var status = doc.createElement('div');
  status.style.cssText = 'font-size:12px;margin-bottom:8px;color:#6d6456;';

  var toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.style.cssText = 'width:100%;margin:0 0 6px;';

  var refresh = doc.createElement('button');
  refresh.type = 'button';
  refresh.textContent = 'Refresh gold price';
  refresh.style.cssText = 'width:100%;margin:0 0 6px;';

  var settingsLink = doc.createElement('a');
  settingsLink.textContent = 'Full settings (web app)';
  settingsLink.style.cssText = 'display:block;font-size:12px;color:#8a5a00;margin-top:4px;';

  var close = doc.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.style.cssText =
    'display:block;width:100%;margin-top:8px;border-color:#e3d7bd;background:#fff;color:#6d6456;';

  function update() {
    var s = Standalone.getSettings();
    var market = Standalone.getMarket();
    toggle.textContent = s.enabled ? 'Pause annotations' : 'Resume annotations';
    status.textContent = Core.formatMoneyStatus(market, s) +
      (market && market.stale ? ' (stale)' : '');
    settingsLink.href = root.GoldStandaloneWebAppUrl || '';
    settingsLink.style.display = settingsLink.href ? 'block' : 'none';
  }

  button.addEventListener('click', function (event) {
    event.stopPropagation();
    var open = card.style.display !== 'none';
    card.style.display = open ? 'none' : 'block';
    if (!open) update();
  });

  toggle.addEventListener('click', function () {
    var s = Standalone.getSettings();
    Standalone.saveSettings({ enabled: !s.enabled });
    update();
  });

  refresh.addEventListener('click', function () {
    status.textContent = 'Refreshing…';
    Standalone.refresh().then(function () { update(); }).catch(function () { update(); });
  });

  close.addEventListener('click', function () { card.style.display = 'none'; });

  card.appendChild(status);
  card.appendChild(toggle);
  card.appendChild(refresh);
  card.appendChild(settingsLink);
  card.appendChild(close);
  host.appendChild(button);
  host.appendChild(card);
  (doc.body || doc.documentElement).appendChild(host);
  update();
})(typeof globalThis !== 'undefined' ? globalThis : this);

})();
})();
