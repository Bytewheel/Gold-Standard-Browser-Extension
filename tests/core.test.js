const test = require('node:test');
const assert = require('node:assert/strict');
require('../lib/core.js');
const Core = globalThis.GoldStandardCore;

const S = (patch) => Core.normalizeSettings(Object.assign({
  currency: 'USD', hourlyRate: 30, paycheckAmount: 1200,
  paycheckFrequency: 'biweekly', yearlySalary: 62400,
  hoursPerYear: 2080, hoursPerDay: 8
}, patch || {}));

test('parseAmount handles US and EU grouping', () => {
  assert.equal(Core.parseAmount('1,234.56'), 1234.56);
  assert.equal(Core.parseAmount('1.234,56'), 1234.56);
  assert.equal(Core.parseAmount('1 234,50'), 1234.5);
  assert.equal(Core.parseAmount('0.125'), 0.125);
  assert.equal(Core.parseAmount('19.99'), 19.99);
});

test('detectPrices finds common currency formats', () => {
  const found = Core.detectPrices('Shirt $19.99, shoes €120.50, item USD 1,234.56, GBP 45', S());
  assert.deepEqual(found.map(m => [m.raw, m.currency, m.amount]), [
    ['$19.99', 'USD', 19.99],
    ['€120.50', 'EUR', 120.5],
    ['USD 1,234.56', 'USD', 1234.56],
    ['GBP 45', 'GBP', 45]
  ]);
});

test('detectPrices supports amount-before-symbol and bare labels', () => {
  const plain = S({ detectBareLabels: false });
  const withBare = S({ detectBareLabels: true });
  assert.deepEqual(Core.detectPrices('Total: 42.00 USD', plain).map(m => m.raw), ['42.00 USD']);
  const bare = Core.detectPrices('Price: 42.00', withBare);
  assert.equal(bare.length, 1);
  assert.equal(bare[0].amount, 42);
  assert.equal(bare[0].currency, 'USD');
});

test('detectPrices ignores percentages, products and bare years', () => {
  const found = Core.detectPrices('Discount 20%, 3 x $5, item 2024', S());
  assert.equal(found.length, 0);
  const normal = Core.detectPrices('Discount 20%, item $5, year 2024', S());
  assert.equal(normal.length, 1);
  assert.equal(normal[0].raw, '$5');
});

test('dollarAs controls ambiguous $', () => {
  assert.equal(Core.detectPrices('$10', S({ dollarAs: 'user', currency: 'CAD' }))[0].currency, 'CAD');
  assert.equal(Core.detectPrices('$10', S({ dollarAs: 'USD', currency: 'CAD' }))[0].currency, 'USD');
});

test('salary fields derive when blank', () => {
  const s = S({ hourlyRate: null, paycheckAmount: null });
  const r = Core.resolveSalary(s);
  assert.equal(r.hourly, 62400 / 2080);
  assert.equal(r.paycheck, 2400);

  const explicit = Core.resolveSalary(S({ hourlyRate: null, paycheckAmount: 1200 }));
  assert.equal(explicit.paycheck, 1200);

  const s2 = S({ yearlySalary: null, paycheckAmount: null, hourlyRate: 25 });
  const r2 = Core.resolveSalary(s2);
  assert.equal(r2.yearly, 25 * 2080);
  assert.equal(r2.paycheck, 25 * 2080 / 26);
});

test('conversion uses FX and gold price', () => {
  const market = { goldPriceUsd: 2000, fx: { USD: 1, EUR: 0.5 } };
  const c = Core.convertPrice(100, 'USD', S({ currency: 'USD' }), market);
  assert.equal(c.ounces, 0.05);
  assert.equal(c.hours, 100 / 30);
  assert.equal(c.paychecks, 100 / 1200);

  const eur = Core.convertPrice(100, 'EUR', S({ currency: 'USD' }), market);
  assert.equal(eur.inUserCurrency, 200);
  assert.equal(eur.ounces, 0.1);
});

test('formatting and result assembly', () => {
  const settings = S({ showGold: true, showTime: true, showPaycheck: true, showYearly: true });
  const c = Core.convertPrice(120, 'USD', settings, { goldPriceUsd: 2400, fx: { USD: 1 } });
  const result = Core.buildResult(c, settings);
  assert.match(result.inline, /0\.05 oz/);
  assert.match(result.inline, /4h/);
  assert.match(result.inline, /0\.1 paychecks/);
  assert.match(result.inline, /0\.192% of yr/);
  assert.match(result.tooltip, /Gold: 0\.05 oz/);
});

test('grams show inline alongside ounces when enabled', () => {
  const market = { goldPriceUsd: 2400, fx: { USD: 1 } };
  const withGrams = S({ showGold: true, showGrams: true, showTime: false });
  const c = Core.convertPrice(120, 'USD', withGrams, market);
  const result = Core.buildResult(c, withGrams);
  assert.match(result.inline, /0\.05 oz \(1\.56 g\)/);
  assert.match(result.tooltip, /Gold: 0\.05 oz \(1\.56 g\)/);

  const gramsOnly = S({ showGold: false, showGrams: true, showTime: false });
  assert.match(Core.buildResult(c, gramsOnly).inline, /1\.56 g/);
});

test('site denylist matches hosts and subdomains', () => {
  const s = S({ deniedSites: ['bank.example.com', 'example.org'] });
  assert.equal(Core.siteAllowed('bank.example.com', s), false);
  assert.equal(Core.siteAllowed('www.bank.example.com', s), false);
  assert.equal(Core.siteAllowed('shop.example.com', s), true);
  assert.equal(Core.siteAllowed('example.org', s), false);
  assert.equal(Core.siteAllowed('example.com', s), true);
});
