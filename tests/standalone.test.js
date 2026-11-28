const test = require('node:test');
const assert = require('node:assert/strict');

function freshRuntime() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };

  ['core', 'market', 'standalone'].forEach((name) => {
    delete require.cache[require.resolve('../lib/' + name + '.js')];
  });
  delete globalThis.GoldStandardCore;
  delete globalThis.GoldStandardMarket;
  delete globalThis.GoldStandalone;
  delete globalThis.GoldStandardApi;

  require('../lib/core.js');
  require('../lib/market.js');
  require('../lib/standalone.js');

  return {
    store,
    Core: globalThis.GoldStandardCore,
    Market: globalThis.GoldStandardMarket,
    Standalone: globalThis.GoldStandalone
  };
}

test('standalone install seeds defaults and persists settings locally', async () => {
  const { Standalone, Core, store } = freshRuntime();
  Standalone.install({ webAppUrl: 'https://example.test/app.html' });

  assert.equal(Standalone.getSettings().currency, 'USD');
  assert.equal(store.get('gold-standard:settings') !== undefined, true);

  await Standalone.Api.sendMessage({
    type: 'set-settings',
    settings: { currency: 'EUR', displayMode: 'chip' }
  });
  assert.equal(Standalone.getSettings().currency, 'EUR');
  assert.equal(Standalone.getSettings().displayMode, 'chip');
  assert.equal(JSON.parse(store.get('gold-standard:settings')).currency, 'EUR');
  assert.equal(Core.normalizeSettings(Standalone.getSettings()).currency, 'EUR');
});

test('standalone convert uses the embedded market snapshot', async () => {
  const { Standalone } = freshRuntime();
  const market = {
    goldPriceUsd: 3600,
    fx: { USD: 1, EUR: 0.92 },
    fetchedAt: Date.now(),
    errors: [],
    stale: false
  };
  Standalone.install({
    settings: { currency: 'USD', hourlyRate: 30, showGold: true, showTime: true },
    market: market
  });

  const result = await Standalone.convert('Shirt $180');
  assert.equal(result.matches.length, 1);
  assert.match(result.matches[0].result.inline, /oz/);
  assert.match(result.matches[0].result.inline, /h|m|s/);
});

test('standalone refresh fetches gold and FX, caches result and notifies listeners', async () => {
  const { Standalone } = freshRuntime();
  Standalone.install({
    settings: {
      currency: 'EUR',
      goldProviders: { goldApi: true, currencyApi: false, manual: false },
      fxProviders: { frankfurter: true, erApi: false, currencyApi: false }
    },
    fetchImpl: (url) => {
      if (url.indexOf('gold-api.com') >= 0) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ price: 3500 }) });
      }
      if (url.indexOf('frankfurter') >= 0) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ rates: { EUR: 0.9 } }) });
      }
      return Promise.reject(new Error('unexpected URL ' + url));
    }
  });

  let changed = null;
  Standalone.Api.raw.storage.onChanged.addListener((changes, area) => {
    changed = { changes, area };
  });

  const market = await Standalone.refresh();
  assert.equal(market.goldPriceUsd, 3500);
  assert.equal(market.fx.EUR, 0.9);
  assert.equal(market.stale, false);
  assert.equal(Standalone.getMarket().goldPriceUsd, 3500);
  assert.equal(changed && changed.area, 'local');
  assert.equal(changed && !!changed.changes.market, true);

  const state = await Standalone.Api.sendMessage({ type: 'get-market' });
  assert.equal(state.data.market.goldPriceUsd, 3500);
  assert.match(state.data.status, /oz/);
});

test('standalone keeps cached market when refresh is blocked by CORS', async () => {
  const { Standalone } = freshRuntime();
  Standalone.install({
    settings: {},
    market: { goldPriceUsd: 3300, fx: { USD: 1 }, fetchedAt: Date.now() },
    fetchImpl: () => Promise.reject(new Error('NetworkError: CORS'))
  });

  const market = await Standalone.refresh();
  assert.equal(market.goldPriceUsd, 3300);
  assert.equal(market.stale, true);
  assert.match(market.errors.join(' '), /CORS/);
});
