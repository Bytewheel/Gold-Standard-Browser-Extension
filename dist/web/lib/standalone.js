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
