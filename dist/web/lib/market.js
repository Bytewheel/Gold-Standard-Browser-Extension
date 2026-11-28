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
