/*
 * Gold Standard standalone web app (mobile Firefox / Chrome, no extension).
 */
(function () {
  'use strict';

  var Core = globalThis.GoldStandardCore;
  var Standalone = globalThis.GoldStandalone;
  var Bundle = globalThis.GoldStandardMobileBundle;
  if (!Core || !Standalone) return;

  var $ = function (id) { return document.getElementById(id); };
  var webAppUrl = new URL('app.html', location.href).href;
  Standalone.install({ webAppUrl: webAppUrl });
  var Api = Standalone.Api;

  var BOOL_FIELDS = [
    'enabled', 'showGold', 'showGrams', 'showTime', 'showPaycheck',
    'showYearly', 'detectBareLabels'
  ];
  var NUM_FIELDS = ['goldDecimals', 'minAmount', 'maxPerPage', 'hoursPerYear', 'hoursPerDay', 'refreshMinutes'];
  var SALARY_FIELDS = ['hourlyRate', 'paycheckAmount', 'yearlySalary'];
  var PROVIDERS = {
    goldProviders: { goldApi: 'gp_goldApi', currencyApi: 'gp_currencyApi', manual: 'gp_manual' },
    fxProviders: { frankfurter: 'fxp_frankfurter', erApi: 'fxp_erApi', currencyApi: 'fxp_currencyApi' }
  };

  function fillCurrencies() {
    var select = $('currency');
    Core.CURRENCIES.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.code + ' — ' + c.name;
      select.appendChild(opt);
    });
  }

  function renderStatus(state) {
    var el = $('status');
    var s = state.settings || Standalone.getSettings();
    var market = state.market || Standalone.getMarket();
    var text = Core.formatMoneyStatus(market, s);
    if (market && market.fetchedAt) text += '  ·  ' + new Date(market.fetchedAt).toLocaleString();
    if (market && market.stale) text += '  ·  stale/fallback';
    el.textContent = text;
    el.className = 'status' + (market && isFinite(market.goldPriceUsd) ? '' : ' error');
    el.title = market && market.errors ? market.errors.join('\n') : '';
  }

  function fillForm(s) {
    BOOL_FIELDS.forEach(function (id) { if ($(id)) $(id).checked = !!s[id]; });
    NUM_FIELDS.forEach(function (id) { if ($(id)) $(id).value = s[id]; });
    SALARY_FIELDS.forEach(function (id) {
      if ($(id)) $(id).value = s[id] === null ? '' : s[id];
    });
    ['displayMode', 'timeStyle', 'currency', 'paycheckFrequency'].forEach(function (id) {
      if ($(id)) $(id).value = s[id];
    });
    $('manualGoldPriceUsd').value = s.manualGoldPriceUsd === null ? '' : s.manualGoldPriceUsd;
    Object.keys(PROVIDERS).forEach(function (group) {
      Object.keys(PROVIDERS[group]).forEach(function (key) {
        $(PROVIDERS[group][key]).checked = !!s[group][key];
      });
    });
    $('deniedSites').value = (s.deniedSites || []).join('\n');
  }

  function valueOrNull(id) {
    var raw = $(id).value.trim();
    if (!raw) return null;
    var n = parseFloat(raw);
    return isFinite(n) ? n : null;
  }

  function readForm(base) {
    var s = Core.normalizeSettings(base || {});
    BOOL_FIELDS.forEach(function (id) { s[id] = $(id).checked; });
    NUM_FIELDS.forEach(function (id) {
      var v = parseFloat($(id).value);
      s[id] = isFinite(v) ? v : Core.DEFAULT_SETTINGS[id];
    });
    SALARY_FIELDS.forEach(function (id) { s[id] = valueOrNull(id); });
    s.displayMode = $('displayMode').value;
    s.timeStyle = $('timeStyle').value;
    s.currency = $('currency').value;
    s.paycheckFrequency = $('paycheckFrequency').value;
    s.manualGoldPriceUsd = valueOrNull('manualGoldPriceUsd');
    Object.keys(PROVIDERS).forEach(function (group) {
      s[group] = {};
      Object.keys(PROVIDERS[group]).forEach(function (key) {
        s[group][key] = $(PROVIDERS[group][key]).checked;
      });
    });
    s.deniedSites = $('deniedSites').value.split(/\r?\n/)
      .map(function (x) { return x.trim(); }).filter(Boolean);
    return Core.normalizeSettings(s);
  }

  function loadState() {
    return Api.sendMessage({ type: 'get-market' }).then(function (response) {
      var state = Api.unwrap(response);
      renderStatus(state);
      fillForm(state.settings);
      return state;
    }).then(function (state) {
      if (!state.market || state.market.stale) {
        $('status').textContent = 'Refreshing market data…';
        return Standalone.refresh().then(function (market) {
          renderStatus({ market: market, settings: Standalone.getSettings() });
        });
      }
    }).catch(function (err) {
      $('status').textContent = 'Error: ' + err.message;
      $('status').className = 'status error';
    });
  }

  function convert() {
    var text = $('convertInput').value.trim();
    if (!text) return Promise.resolve();
    return Standalone.convert(text).then(function (result) {
      var out = $('convertResult');
      out.className = 'result';
      if (!result || !result.matches.length) {
        out.textContent = result && result.message ? result.message : 'No prices found.';
        return;
      }
      out.textContent = result.matches.map(function (m) {
        return m.raw + '  →  ' + (m.result.inline || 'No conversion enabled');
      }).join('\n');
    }).catch(function (err) {
      $('convertResult').textContent = 'Error: ' + err.message;
    });
  }

  function generateBookmarklet() {
    if (!Bundle || !Bundle.js) {
      $('bookmarkletOut').value = 'Bookmarklet bundle is missing (run node build.js).';
      return;
    }
    var config = {
      settings: Standalone.getSettings(),
      market: Standalone.getMarket(),
      webAppUrl: webAppUrl
    };
    var payload = '(function(){try{globalThis.__GS_MOBILE_CONFIG=' + JSON.stringify(config) +
      ';' + Bundle.js + '}catch(e){console.error("Gold Standard",e)}})();';
    $('bookmarkletOut').value = 'javascript:' + encodeURIComponent(payload);
    $('copyBookmarkletBtn').disabled = false;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    var tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.style.position = 'fixed';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(tmp);
    return ok ? Promise.resolve() : Promise.reject(new Error('Copy was blocked'));
  }

  function init() {
    fillCurrencies();

    // Web Share Target: text shared to this app is ready to convert.
    var params = new URLSearchParams(location.search);
    var shared = params.get('text') || params.get('title') || '';
    var sharedUrl = params.get('url');
    if (sharedUrl) shared = shared ? shared + '\n' + sharedUrl : sharedUrl;
    if (shared) {
      $('convertInput').value = shared.slice(0, 10000);
      if (history && history.replaceState) {
        history.replaceState(null, '', location.pathname);
      }
    }

    loadState().then(function () {
      if (shared) return convert();
    });

    $('convertBtn').addEventListener('click', convert);
    $('clearBtn').addEventListener('click', function () {
      $('convertInput').value = '';
      $('convertResult').textContent = 'No conversion yet.';
      $('convertResult').className = 'muted';
    });

    $('generateBtn').addEventListener('click', generateBookmarklet);
    $('copyBookmarkletBtn').addEventListener('click', function () {
      copyText($('bookmarkletOut').value).then(function () {
        $('copyBookmarkletBtn').textContent = 'Copied!';
        setTimeout(function () { $('copyBookmarkletBtn').textContent = 'Copy link'; }, 2000);
      }).catch(function () { $('copyBookmarkletBtn').textContent = 'Select and copy manually'; });
    });

    $('saveBtn').addEventListener('click', function () {
      var next = readForm(Standalone.getSettings());
      Api.sendMessage({ type: 'set-settings', settings: next }).then(function () {
        $('savedNote').textContent = 'Saved at ' + new Date().toLocaleTimeString();
        $('bookmarkletOut').value = '';
        $('copyBookmarkletBtn').disabled = true;
        renderStatus({ market: Standalone.getMarket(), settings: Standalone.getSettings() });
      }).catch(function (err) {
        $('savedNote').textContent = 'Save failed: ' + err.message;
      });
    });

    $('resetBtn').addEventListener('click', function () {
      fillForm(Core.DEFAULT_SETTINGS);
      $('savedNote').textContent = 'Defaults loaded — tap Save settings to keep them.';
    });

    $('refreshBtn').addEventListener('click', function () {
      $('status').textContent = 'Refreshing market data…';
      Standalone.refresh().then(function (market) {
        renderStatus({ market: market, settings: Standalone.getSettings() });
      }).catch(function (err) {
        $('status').textContent = 'Refresh failed: ' + err.message;
      });
    });

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is optional */ });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
