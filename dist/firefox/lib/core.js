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
