(function () {
  'use strict';
  var Core = globalThis.GoldStandardCore;
  var Api = globalThis.GoldStandardApi;
  var $ = function (id) { return document.getElementById(id); };

  var BOOL_FIELDS = [
    'enabled', 'showGold', 'showGrams', 'showTime', 'showPaycheck',
    'showYearly', 'detectBareLabels'
  ];
  var NUM_FIELDS = ['goldDecimals', 'minAmount', 'maxPerPage', 'hoursPerYear', 'hoursPerDay', 'refreshMinutes'];
  var SALARY_FIELDS = ['hourlyRate', 'paycheckAmount', 'yearlySalary'];

  function fillCurrencies() {
    var select = $('currency');
    Core.CURRENCIES.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.code + ' — ' + c.name;
      select.appendChild(opt);
    });
  }

  function setMode(mode) {
    var radios = document.querySelectorAll('input[name="displayMode"]');
    Array.prototype.forEach.call(radios, function (r) { r.checked = r.value === mode; });
    Array.prototype.forEach.call(document.querySelectorAll('.mode-card'), function (card) {
      card.classList.toggle('selected', card.dataset.mode === mode);
    });
  }

  function updateModeCards() {
    Array.prototype.forEach.call(document.querySelectorAll('.mode-card'), function (card) {
      var radio = card.querySelector('input');
      card.classList.toggle('selected', !!radio && radio.checked);
    });
  }

  function valueOrNull(id) {
    var raw = $(id).value.trim();
    if (!raw) return null;
    var n = parseFloat(raw);
    return isFinite(n) ? n : null;
  }

  function render(state) {
    var s = Core.normalizeSettings(state.settings);
    BOOL_FIELDS.forEach(function (id) { $(id).checked = !!s[id]; });
    NUM_FIELDS.forEach(function (id) { $(id).value = s[id]; });
    SALARY_FIELDS.forEach(function (id) { $(id).value = s[id] === null ? '' : s[id]; });
    setMode(s.displayMode);
    $('timeStyle').value = s.timeStyle;
    $('currency').value = s.currency;
    $('dollarAs').value = s.dollarAs;
    $('paycheckFrequency').value = s.paycheckFrequency;
    $('gp_goldApi').checked = !!s.goldProviders.goldApi;
    $('gp_currencyApi').checked = !!s.goldProviders.currencyApi;
    $('gp_manual').checked = !!s.goldProviders.manual;
    $('manualGoldPriceUsd').value = s.manualGoldPriceUsd === null ? '' : s.manualGoldPriceUsd;
    $('fxp_frankfurter').checked = !!s.fxProviders.frankfurter;
    $('fxp_erApi').checked = !!s.fxProviders.erApi;
    $('fxp_currencyApi').checked = !!s.fxProviders.currencyApi;
    $('deniedSites').value = (s.deniedSites || []).join('\n');

    var market = state.market;
    var status = $('marketStatus');
    status.textContent = Core.formatMoneyStatus(market, s) +
      (market && market.fetchedAt ? '  ·  updated ' + new Date(market.fetchedAt).toLocaleString() : '') +
      (market && market.stale ? '  ·  stale/fallback' : '');
    status.className = 'status' + (market && isFinite(market.goldPriceUsd) ? '' : ' error');
    status.title = market && market.errors ? market.errors.join('\n') : '';
    updatePreview(s);
  }

  function updatePreview(s) {
    var salary = Core.resolveSalary(s);
    var f = Core.trimNumber;
    $('salaryPreview').textContent =
      'Derived: ' + f(salary.hourly, 2) + ' ' + s.currency + '/hour  ·  ' +
      f(salary.paycheck, 2) + ' per paycheck (' + salary.paychecksPerYear + '/yr)  ·  ' +
      f(salary.yearly, 2) + ' per year';
  }

  function readForm(base) {
    var s = Core.normalizeSettings(base || {});
    BOOL_FIELDS.forEach(function (id) { s[id] = $(id).checked; });
    NUM_FIELDS.forEach(function (id) {
      var v = parseFloat($(id).value);
      s[id] = isFinite(v) ? v : Core.DEFAULT_SETTINGS[id];
    });
    SALARY_FIELDS.forEach(function (id) { s[id] = valueOrNull(id); });
    var mode = document.querySelector('input[name="displayMode"]:checked');
    s.displayMode = mode ? mode.value : 'inline';
    s.timeStyle = $('timeStyle').value;
    s.currency = $('currency').value;
    s.dollarAs = $('dollarAs').value;
    s.paycheckFrequency = $('paycheckFrequency').value;
    s.goldProviders = {
      goldApi: $('gp_goldApi').checked,
      currencyApi: $('gp_currencyApi').checked,
      manual: $('gp_manual').checked
    };
    s.fxProviders = {
      frankfurter: $('fxp_frankfurter').checked,
      erApi: $('fxp_erApi').checked,
      currencyApi: $('fxp_currencyApi').checked
    };
    s.manualGoldPriceUsd = valueOrNull('manualGoldPriceUsd');
    s.deniedSites = $('deniedSites').value.split(/\r?\n/)
      .map(function (x) { return x.trim(); }).filter(Boolean);
    return Core.normalizeSettings(s);
  }

  function load() {
    return Api.sendMessage({ type: 'get-market' }).then(function (response) {
      render(Api.unwrap(response));
    }).catch(function (err) {
      $('marketStatus').textContent = 'Could not load settings: ' + err.message;
      $('marketStatus').className = 'status error';
    });
  }

  function save() {
    return Api.sendMessage({ type: 'get-settings' }).then(function (response) {
      var next = readForm(Api.unwrap(response));
      return Api.sendMessage({ type: 'set-settings', settings: next });
    }).then(function (response) {
      var next = Api.unwrap(response);
      $('savedNote').textContent = 'Saved at ' + new Date().toLocaleTimeString();
      return Api.sendMessage({ type: 'get-market' }).then(function (r) {
        render({ settings: next, market: Api.unwrap(r).market });
      });
    }).then(function () {
      Api.sendMessage({ type: 'rescan' }).catch(function () {});
    }).catch(function (err) {
      $('savedNote').textContent = 'Save failed: ' + err.message;
    });
  }

  function init() {
    fillCurrencies();
    load();
    $('saveBtn').addEventListener('click', save);
    $('resetBtn').addEventListener('click', function () {
      Api.sendMessage({ type: 'set-settings', settings: Core.DEFAULT_SETTINGS }).then(function () {
        return load();
      });
    });
    $('refreshBtn').addEventListener('click', function () {
      $('marketStatus').textContent = 'Refreshing…';
      Api.sendMessage({ type: 'refresh' }).then(function () { return load(); });
    });
    document.querySelectorAll('input[name="displayMode"]').forEach(function (radio) {
      radio.addEventListener('change', updateModeCards);
    });
    SALARY_FIELDS.concat(['paycheckFrequency', 'hoursPerYear', 'hoursPerDay']).forEach(function (id) {
      $(id).addEventListener('input', function () {
        updatePreview(readForm(Core.DEFAULT_SETTINGS));
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
