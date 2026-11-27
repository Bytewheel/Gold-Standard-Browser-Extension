/*
 * Tiny promise wrapper around the chrome.* callback API.
 * Works in Chrome MV3 and Firefox MV3 (where chrome.* is callback based).
 */
(function (root) {
  'use strict';

  var api = root.chrome || root.browser;
  if (!api) throw new Error('Gold Standard: chrome/browser API unavailable');

  function call(fn, args) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var cb = function (result) {
        if (done) return;
        done = true;
        var lastError = api.runtime && api.runtime.lastError;
        if (lastError) reject(new Error(lastError.message));
        else resolve(result);
      };
      try {
        fn.apply(null, args.concat([cb]));
      } catch (err) {
        reject(err);
      }
    });
  }

  var Api = {
    raw: api,

    storageGet: function (keys) {
      return call(api.storage.local.get.bind(api.storage.local), [keys]);
    },

    storageSet: function (items) {
      return call(api.storage.local.set.bind(api.storage.local), [items]);
    },

    sendMessage: function (message) {
      return call(api.runtime.sendMessage.bind(api.runtime), [message]);
    },

    tabsQuery: function (query) {
      return call(api.tabs.query.bind(api.tabs), [query]);
    },

    tabSend: function (tabId, message) {
      return call(api.tabs.sendMessage.bind(api.tabs), [tabId, message]);
    },

    createAlarm: function (name, info) {
      return call(api.alarms.create.bind(api.alarms), [name, info]);
    },

    clearAlarm: function (name) {
      return call(api.alarms.clear.bind(api.alarms), [name]);
    },

    openOptions: function () {
      if (api.runtime.openOptionsPage) {
        return call(api.runtime.openOptionsPage.bind(api.runtime), []);
      }
      return api.tabs ? Api.tabsQuery({}).then(function (tabs) {
        if (tabs.length) return Api.tabSend(tabs[0].id, { type: 'open-options' });
      }) : Promise.resolve();
    },

    /** Unwrap a handler result produced by background.js. */
    unwrap: function (response) {
      if (!response) throw new Error('No response from extension background');
      if (!response.ok) throw new Error(response.error || 'Extension background error');
      return response.data;
    }
  };

  root.GoldStandardApi = Api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
