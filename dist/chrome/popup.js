(function () {
  'use strict';
  var Core = globalThis.GoldStandardCore;
  var Api = globalThis.GoldStandardApi;
  var $ = function (id) { return document.getElementById(id); };

  var fields = ['enabled', 'showGold', 'showTime', 'showPaycheck', 'showYearly'];

  function fillCurrencies() {
    var select = $('currency');
    Core.CURRENCIES.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.code + ' — ' + c.name;
      select.appendChild(opt);
    });
  }

  function showStatus(market, settings) {
    var el = $('status');
    var text = Core.formatMoneyStatus(market, settings);
    var bad = !market || !isFinite(market.goldPriceUsd);
    el.textContent = text + (market && market.fetchedAt
      ? '  ·  ' + new Date(market.fetchedAt).toLocaleTimeString() : '');
    el.className = 'status' + (bad ? ' error' : '');
    if (market && market.errors && market.errors.length) el.title = market.errors.join('\n');
  }

  function render(state) {
    var s = Core.normalizeSettings(state.settings);
    fields.forEach(function (id) { $(id).checked = !!s[id]; });
    $('displayMode').value = s.displayMode;
    $('currency').value = s.currency;
    showStatus(state.market, s);
  }

  function load() {
    Api.sendMessage({ type: 'get-market' }).then(function (response) {
      render(Api.unwrap(response));
    }).catch(function (err) {
      $('status').textContent = 'Error: ' + err.message;
      $('status').className = 'status error';
    });
  }

  function save(patch) {
    Api.sendMessage({ type: 'get-settings' }).then(function (response) {
      var current = Api.unwrap(response);
      var next = Core.normalizeSettings(Object.assign({}, current, patch));
      return Api.sendMessage({ type: 'set-settings', settings: next });
    }).then(function () {
      return load();
    }).catch(function () { load(); });
  }

  function init() {
    fillCurrencies();
    load();

    fields.forEach(function (id) {
      $(id).addEventListener('change', function () {
        var patch = {};
        patch[id] = $(id).checked;
        save(patch);
      });
    });
    $('displayMode').addEventListener('change', function () {
      save({ displayMode: $('displayMode').value });
    });
    $('currency').addEventListener('change', function () {
      save({ currency: $('currency').value });
    });
    $('refreshBtn').addEventListener('click', function () {
      $('status').textContent = 'Refreshing…';
      Api.sendMessage({ type: 'refresh' }).then(function (response) {
        var market = Api.unwrap(response);
        Api.sendMessage({ type: 'get-settings' }).then(function (r) {
          showStatus(market, Api.unwrap(r));
        });
      }).catch(function (err) {
        $('status').textContent = 'Refresh failed: ' + err.message;
        $('status').className = 'status error';
      });
    });
    $('optionsBtn').addEventListener('click', function () {
      Api.sendMessage({ type: 'open-options' });
      window.close();
    });
    $('convertBtn').addEventListener('click', function () {
      var text = $('convertInput').value.trim();
      if (!text) return;
      Api.sendMessage({ type: 'convert', text: text }).then(function (response) {
        var result = Api.unwrap(response);
        if (!result.matches.length) {
          $('convertResult').textContent = result.message;
          return;
        }
        $('convertResult').textContent = result.matches.map(function (m) {
          return m.raw + '  →  ' + m.result.inline;
        }).join('\n');
      }).catch(function (err) {
        $('convertResult').textContent = 'Error: ' + err.message;
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
