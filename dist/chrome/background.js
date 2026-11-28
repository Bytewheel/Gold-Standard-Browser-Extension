/*
 * Gold Standard background: market data fetching, caching, alarms, context menu.
 * Loaded as a Chrome MV3 service worker and as a Firefox MV3 background script.
 */
(function () {
  'use strict';

  // Chrome service worker needs explicit imports; Firefox loads these as
  // separate background scripts before this file.
  if (typeof importScripts === 'function' && typeof window === 'undefined') {
    importScripts('lib/core.js', 'lib/api.js', 'lib/market.js');
  }

  var Core = globalThis.GoldStandardCore;
  var Api = globalThis.GoldStandardApi;
  var Market = globalThis.GoldStandardMarket;
  var browserApi = Api.raw;
  var ALARM = 'gold-standard-refresh';
  var MENU = 'gold-standard-convert-selection';

  function readSettings() {
    return Market.readSettings(Api);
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
    return Market.fetchMarket(Api, force).then(function (market) {
      return readSettings().then(function (settings) {
        updateBadge(market, settings);
        return market;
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
    return Market.convertText(Api, text);
  }

  function handleMessage(message, sender) {
    if (!message || !message.type) return Promise.resolve(null);
    switch (message.type) {
      case 'get-market':
        return readSettings().then(function (settings) {
          return Api.storageGet(Market.CACHE_KEY).then(function (data) {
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
