/*
 * Gold Standard background: market data fetching, caching, alarms, context menu.
 * Loaded as a Chrome MV3 service worker and as a Firefox MV3 background script.
 */
(function () {
  'use strict';

  // Chrome service worker needs explicit imports; Firefox loads these as
  // separate background scripts before this file.
  if (typeof importScripts === 'function' && typeof window === 'undefined') {
    importScripts('lib/core.js', 'lib/api.js');
  }

  var Core = globalThis.GoldStandardCore;
  var Api = globalThis.GoldStandardApi;
  var browserApi = Api.raw;
  var ALARM = 'gold-standard-refresh';
  var MENU = 'gold-standard-convert-selection';
  var CACHE_KEY = 'market';

  var GOLD_API = 'https://api.gold-api.com/price/XAU';
  var CURRENCY_API = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json';
  var FRANKFURTER = 'https://api.frankfurter.dev/v1/latest?base=USD';
  var ER_API = 'https://open.er-api.com/v6/latest/USD';

  function fetchJson(url, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 9000) : null;
    var opts = { cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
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

  function fetchGoldPrice(settings) {
    var errors = [];

    if (settings.goldProviders.goldApi) {
      return fetchJson(GOLD_API).then(function (data) {
        var price = Number(data && data.price);
        if (!validPrice(price)) throw new Error('Unusable gold-api.com response');
        return { priceUsd: price, source: 'gold-api.com', errors: errors };
      }).catch(function (err) {
        errors.push('gold-api.com: ' + err.message);
        return null;
      }).then(function (result) {
        return result || fetchGoldFallback(settings, errors);
      });
    }
    return fetchGoldFallback(settings, errors);
  }

  function fetchGoldFallback(settings, errors) {
    var chain = [];
    if (settings.goldProviders.currencyApi) chain.push('currencyApi');
    if (settings.goldProviders.manual) chain.push('manual');

    function next(i) {
      if (i >= chain.length) {
        return Promise.reject(new Error('No gold price source available (' + errors.join('; ') + ')'));
      }
      if (chain[i] === 'currencyApi') {
        return fetchJson(CURRENCY_API).then(function (data) {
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

  function fetchFxRates(settings) {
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
        return fetchJson(FRANKFURTER).then(function (data) {
          if (!data || !data.rates) throw new Error('Unusable Frankfurter response');
          return { rates: normalizeRates(data.rates, false), source: 'frankfurter.dev' };
        });
      }
      if (name === 'erApi') {
        return fetchJson(ER_API).then(function (data) {
          if (!data || data.result !== 'success' || !data.rates) throw new Error('Unusable exchange rate API response');
          return { rates: normalizeRates(data.rates, false), source: 'open.er-api.com' };
        });
      }
      return fetchJson(CURRENCY_API).then(function (data) {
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

  function readSettings() {
    return Api.storageGet('settings').then(function (data) {
      return Core.normalizeSettings(data && data.settings);
    });
  }

  function updateBadge(market, settings) {
    try {
      if (!browserApi.action || !browserApi.action.setBadgeText) return;
      var ok = market && isFinite(market.goldPriceUsd);
      browserApi.action.setBadgeText({ text: ok ? '' : '!' });
      browserApi.action.setBadgeBackgroundColor({ color: '#b8860b' });
      if (browserApi.action.setTitle) {
        browserApi.action.setTitle({
          title: ok ? 'Gold Standard — ' + Core.formatMoneyStatus(market, settings)
            : 'Gold Standard — gold price unavailable (click to refresh)'
        });
      }
    } catch (err) { /* badge is cosmetic */ }
  }

  function fetchMarket(force) {
    return readSettings().then(function (settings) {
      var maxAge = settings.refreshMinutes * 60 * 1000;
      return Api.storageGet(CACHE_KEY).then(function (data) {
        var cached = data && data[CACHE_KEY];
        if (!force && cached && isFinite(cached.goldPriceUsd) &&
            Date.now() - (cached.fetchedAt || 0) < maxAge) {
          updateBadge(cached, settings);
          return cached;
        }
        var goldPromise = fetchGoldPrice(settings);
        var fxPromise = fetchFxRates(settings);
        return Promise.all([
          goldPromise.catch(function (err) { return { error: err.message }; }),
          fxPromise.catch(function (err) { return { error: err.message }; })
        ]).then(function (results) {
          var gold = results[0];
          var fx = results[1];
          var errors = (gold.errors || []).concat(fx.errors || []);
          if (gold.error) errors.push(gold.error);
          if (fx.error) errors.push(fx.error);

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
            stale: priceUsd === null || errors.length > 0
          };
          return Api.storageSet({ market: market }).then(function () {
            updateBadge(market, settings);
            return market;
          });
        });
      });
    });
  }

  function ensureAlarm(settings) {
    return Api.clearAlarm(ALARM).then(function () {
      return Api.createAlarm(ALARM, { periodInMinutes: Math.max(5, settings.refreshMinutes || 30) });
    });
  }

  function ensureContextMenu(settings) {
    if (!browserApi.contextMenus || !browserApi.contextMenus.create) return;
    try {
      browserApi.contextMenus.remove(MENU, function () {
        var last = browserApi.runtime && browserApi.runtime.lastError;
        if (last) { /* menu did not exist */ }
        if (settings.displayMode === 'selection' || settings.enabled) {
          browserApi.contextMenus.create({
            id: MENU,
            title: 'Convert amount with Gold Standard',
            contexts: ['selection']
          });
        }
      });
    } catch (err) { /* Firefox may not need removal */ }
  }

  function convertText(text) {
    return readSettings().then(function (settings) {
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

  function handleMessage(message, sender) {
    if (!message || !message.type) return Promise.resolve(null);
    switch (message.type) {
      case 'get-market':
        return readSettings().then(function (settings) {
          return Api.storageGet(CACHE_KEY).then(function (data) {
            return {
              market: (data && data.market) || null,
              settings: settings,
              status: Core.formatMoneyStatus((data && data.market) || null, settings)
            };
          });
        });
      case 'refresh':
        return fetchMarket(true);
      case 'get-settings':
        return readSettings();
      case 'set-settings': {
        var next = Core.normalizeSettings(message.settings);
        return Api.storageSet({ settings: next }).then(function () {
          return ensureAlarm(next);
        }).then(function () {
          ensureContextMenu(next);
          return next;
        });
      }
      case 'convert':
        return convertText(message.text || '');
      case 'open-options':
        return Api.openOptions();
      case 'ping':
        return Promise.resolve({ ok: true });
      default:
        return Promise.resolve(null);
    }
  }

  browserApi.runtime.onMessage.addListener(function (message, sender, reply) {
    handleMessage(message, sender).then(function (data) {
      reply({ ok: true, data: data });
    }).catch(function (err) {
      reply({ ok: false, error: err && err.message ? err.message : String(err) });
    });
    return true;
  });

  browserApi.runtime.onInstalled.addListener(function () {
    readSettings().then(function (settings) {
      return Api.storageSet({ settings: settings }).then(function () {
        return ensureAlarm(settings);
      }).then(function () {
        ensureContextMenu(settings);
        return fetchMarket(true);
      });
    }).catch(function () { /* extension still usable with defaults */ });
  });

  browserApi.alarms.onAlarm.addListener(function (alarm) {
    if (alarm && alarm.name === ALARM) fetchMarket(true);
  });

  browserApi.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'sync' && area !== 'local') return;
    if (changes.settings) {
      var settings = Core.normalizeSettings(changes.settings.newValue);
      ensureAlarm(settings);
      ensureContextMenu(settings);
    }
  });

  if (browserApi.contextMenus && browserApi.contextMenus.onClicked) {
    browserApi.contextMenus.onClicked.addListener(function (info, tab) {
      if (info.menuItemId !== MENU || !info.selectionText || !tab || !tab.id) return;
      Api.tabSend(tab.id, { type: 'selection-convert', text: info.selectionText })
        .catch(function () { /* no content script on this page */ });
    });
  }

  // Warm the cache and re-arm the refresh alarm on every background start
  // (event page / service worker).
  readSettings().then(function (settings) {
    ensureContextMenu(settings);
    return ensureAlarm(settings);
  }).then(function () {
    return fetchMarket(false);
  }).catch(function () { /* handled by next refresh */ });
})();
