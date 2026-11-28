/*
 * Gold Standard - tiny floating control for the bookmarklet/userscript build.
 * Injected after the content script so settings can be changed on a phone
 * without a browser-extension toolbar.
 */
(function (root) {
  'use strict';

  var Standalone = root.GoldStandalone;
  var Core = root.GoldStandardCore;
  if (!Standalone || !Core || !root.document || !root.document.body) return;
  if (root.document.getElementById('gs-mobile-control')) return;

  var doc = root.document;
  var host = doc.createElement('div');
  host.id = 'gs-mobile-control';
  host.setAttribute('data-pl-ignore', '');
  host.style.cssText =
    'position:fixed;z-index:2147483647;right:calc(10px + env(safe-area-inset-right,0px));' +
    'bottom:calc(10px + env(safe-area-inset-bottom,0px));font:13px/1.4 system-ui,sans-serif;' +
    'color:#2f2818;text-align:left;';

  var button = doc.createElement('button');
  button.type = 'button';
  button.textContent = 'GS';
  button.setAttribute('aria-label', 'Gold Standard options');
  button.style.cssText =
    'width:44px;height:44px;border-radius:50%;border:1px solid #a8781f;' +
    'background:#8a5a00;color:#fff;font:700 14px/1 system-ui,sans-serif;' +
    'box-shadow:0 3px 12px rgba(0,0,0,.3);cursor:pointer;';

  var card = doc.createElement('div');
  card.style.cssText =
    'display:none;position:absolute;right:0;bottom:52px;width:230px;max-width:calc(100vw - 24px);' +
    'padding:10px;border:1px solid #a8781f;border-radius:10px;background:#fffdf7;' +
    'box-shadow:0 8px 30px rgba(0,0,0,.28);';

  var status = doc.createElement('div');
  status.style.cssText = 'font-size:12px;margin-bottom:8px;color:#6d6456;';

  var toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.style.cssText = 'width:100%;margin:0 0 6px;';

  var refresh = doc.createElement('button');
  refresh.type = 'button';
  refresh.textContent = 'Refresh gold price';
  refresh.style.cssText = 'width:100%;margin:0 0 6px;';

  var settingsLink = doc.createElement('a');
  settingsLink.textContent = 'Full settings (web app)';
  settingsLink.style.cssText = 'display:block;font-size:12px;color:#8a5a00;margin-top:4px;';

  var close = doc.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.style.cssText =
    'display:block;width:100%;margin-top:8px;border-color:#e3d7bd;background:#fff;color:#6d6456;';

  function update() {
    var s = Standalone.getSettings();
    var market = Standalone.getMarket();
    toggle.textContent = s.enabled ? 'Pause annotations' : 'Resume annotations';
    status.textContent = Core.formatMoneyStatus(market, s) +
      (market && market.stale ? ' (stale)' : '');
    settingsLink.href = root.GoldStandaloneWebAppUrl || '';
    settingsLink.style.display = settingsLink.href ? 'block' : 'none';
  }

  button.addEventListener('click', function (event) {
    event.stopPropagation();
    var open = card.style.display !== 'none';
    card.style.display = open ? 'none' : 'block';
    if (!open) update();
  });

  toggle.addEventListener('click', function () {
    var s = Standalone.getSettings();
    Standalone.saveSettings({ enabled: !s.enabled });
    update();
  });

  refresh.addEventListener('click', function () {
    status.textContent = 'Refreshing…';
    Standalone.refresh().then(function () { update(); }).catch(function () { update(); });
  });

  close.addEventListener('click', function () { card.style.display = 'none'; });

  card.appendChild(status);
  card.appendChild(toggle);
  card.appendChild(refresh);
  card.appendChild(settingsLink);
  card.appendChild(close);
  host.appendChild(button);
  host.appendChild(card);
  (doc.body || doc.documentElement).appendChild(host);
  update();
})(typeof globalThis !== 'undefined' ? globalThis : this);
