/*
 * Gold Standard content script: finds displayed prices and annotates them.
 */
(function () {
  'use strict';

  var Core = globalThis.GoldStandardCore;
  var Api = globalThis.GoldStandardApi;
  if (!Core || !Api) return;

  var settings = Core.DEFAULT_SETTINGS;
  var market = null;
  var observer = null;
  var scanTimer = null;
  var mutating = false;
  var wrappers = 0;
  var panel = null;
  var panelEntries = [];
  var panelRenderedCount = 0;
  var SKIP_SELECTOR = 'script,style,noscript,template,textarea,input,select,option,' +
    'code,pre,kbd,samp,svg,math,iframe,object,embed,' +
    '.gold-standard,.pl-price,.pl-conv,.pl-panel,.pl-toast,[contenteditable="true"],[data-pl-ignore]';

  function log() { /* silent by design */ }

  function loadState() {
    return Api.storageGet(['settings', 'market']).then(function (data) {
      settings = Core.normalizeSettings(data && data.settings);
      market = (data && data.market) || null;
      if (market && !isFinite(market.goldPriceUsd)) market = null;
      if (!market) {
        Api.sendMessage({ type: 'refresh' }).then(function (response) {
          var result = Api.unwrap(response);
          if (result && result.goldPriceUsd) market = result;
        }).catch(log);
      }
      applySiteState();
    }).catch(log);
  }

  function siteAllowed() {
    return Core.siteAllowed(location.hostname, settings);
  }

  function active() {
    return !!settings.enabled && siteAllowed() && settings.displayMode !== 'selection';
  }

  function applySiteState() {
    if (!active()) {
      unwrapAll();
      removePanel();
    }
  }

  /* ---------------------------------------------------------------- *
   * DOM annotation
   * ---------------------------------------------------------------- */

  function makeConversion(match) {
    var conv = Core.convertPrice(match.amount, match.currency, settings, market || {});
    return {
      conv: conv,
      result: Core.buildResult(conv, settings)
    };
  }

  function makeElement(match) {
    var data = makeConversion(match);
    var wrapper = document.createElement('span');
    wrapper.className = 'pl-price pl-mode-' + settings.displayMode;
    wrapper.dataset.plOriginal = match.raw;
    wrapper.dataset.plAmount = String(match.amount);
    wrapper.dataset.plCurrency = match.currency;
    wrapper.title = data.result.tooltip;

    var original = document.createElement('span');
    original.className = 'pl-original';
    original.textContent = match.raw;
    wrapper.appendChild(original);

    if (settings.displayMode === 'panel') {
      panelEntries.push({ id: 'pl-entry-' + (panelEntries.length + 1), match: match, data: data });
      wrapper.dataset.plEntry = panelEntries[panelEntries.length - 1].id;
      return wrapper;
    }

    if (settings.displayMode === 'chip') {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pl-chip';
      chip.textContent = 'i';
      chip.setAttribute('aria-label', 'Show price conversion');
      wrapper.appendChild(chip);
    }

    var convEl = document.createElement('span');
    convEl.className = 'pl-conv';
    convEl.textContent = data.result.inline;
    if (settings.displayMode === 'tooltip') {
      convEl.className += ' pl-tooltip-content';
      wrapper.tabIndex = 0;
    }
    wrapper.appendChild(convEl);
    return wrapper;
  }

  function scan() {
    if (!active() || !document.body) return;
    if (wrappers >= settings.maxPerPage) return;
    mutating = true;
    try {
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          if (!node.nodeValue || node.nodeValue.length < 3) return NodeFilter.FILTER_REJECT;
          var parent = node.parentElement;
          if (!parent || parent.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
          if (parent.closest('.pl-price')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      var nodes = [];
      var node;
      while ((node = walker.nextNode()) && nodes.length < 15000) nodes.push(node);

      nodes.forEach(function (textNode) {
        if (wrappers >= settings.maxPerPage) return;
        if (!textNode.parentNode) return;
        var text = textNode.nodeValue;
        if (!/[0-9]/.test(text)) return;
        var matches = Core.detectPrices(text, settings);
        if (!matches.length) return;

        var frag = document.createDocumentFragment();
        var last = 0;
        matches.forEach(function (m) {
          if (m.start > last) frag.appendChild(document.createTextNode(text.slice(last, m.start)));
          var el = makeElement(m);
          frag.appendChild(el);
          wrappers++;
          last = m.end;
        });
        if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
        textNode.parentNode.replaceChild(frag, textNode);
      });
      if (settings.displayMode === 'panel' && panelEntries.length) renderPanel();
    } finally {
      mutating = false;
    }
  }

  function scheduleScan() {
    if (!active()) return;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 180);
  }

  function setupObserver() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(function () {
      if (mutating) return;
      scheduleScan();
    });
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true
    });
  }

  function unwrapAll() {
    mutating = true;
    try {
      var all = document.querySelectorAll('.pl-price');
      Array.prototype.forEach.call(all, function (el) {
        var text = document.createTextNode(el.dataset.plOriginal || el.textContent || '');
        if (el.parentNode) el.parentNode.replaceChild(text, el);
      });
      wrappers = 0;
      panelEntries = [];
      panelRenderedCount = 0;
    } finally {
      mutating = false;
    }
  }

  /* ---------------------------------------------------------------- *
   * Panel / toast UI
   * ---------------------------------------------------------------- */

  function removePanel() {
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    panel = null;
  }

  function renderPanel() {
    if (settings.displayMode !== 'panel' || !active()) return;
    if (panel && panelEntries.length === panelRenderedCount) return;
    panelRenderedCount = panelEntries.length;
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'pl-panel';
      panel.setAttribute('data-pl-ignore', '');
      panel.innerHTML =
        '<div class="pl-panel-head"><strong>Gold Standard</strong>' +
        '<button type="button" class="pl-panel-close" aria-label="Close">×</button></div>' +
        '<div class="pl-panel-body"></div>';
      panel.querySelector('.pl-panel-close').addEventListener('click', removePanel);
      (document.body || document.documentElement).appendChild(panel);
    }
    var body = panel.querySelector('.pl-panel-body');
    body.textContent = '';
    var seen = {};
    panelEntries.forEach(function (entry) {
      var key = entry.match.raw + '|' + entry.match.currency;
      if (seen[key]) return;
      seen[key] = true;
      var row = document.createElement('div');
      row.className = 'pl-panel-row';
      var price = document.createElement('div');
      price.className = 'pl-panel-price';
      price.textContent = entry.match.raw;
      var conv = document.createElement('div');
      conv.className = 'pl-panel-conv';
      conv.textContent = entry.data.result.inline || 'No conversion enabled';
      row.appendChild(price);
      row.appendChild(conv);
      body.appendChild(row);
    });
  }

  function showToast(htmlLines) {
    var toast = document.createElement('div');
    toast.className = 'pl-toast';
    toast.setAttribute('data-pl-ignore', '');
    htmlLines.forEach(function (text) {
      var line = document.createElement('div');
      line.textContent = text;
      toast.appendChild(line);
    });
    (document.body || document.documentElement).appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 7000);
  }

  function showSelectionResult(text) {
    Api.sendMessage({ type: 'convert', text: text }).then(function (response) {
      var result = Api.unwrap(response);
      if (!result || !result.matches.length) {
        showToast([result ? result.message : 'Could not convert selection.']);
        return;
      }
      var lines = [];
      result.matches.slice(0, 8).forEach(function (m) {
        lines.push(m.raw + '  →  ' + (m.result.inline || 'No conversion enabled'));
      });
      showToast(lines);
    }).catch(function (err) {
      showToast(['Gold Standard: ' + err.message]);
    });
  }

  /* ---------------------------------------------------------------- *
   * Events
   * ---------------------------------------------------------------- */

  function setupListeners() {
    document.addEventListener('click', function (event) {
      var target = event.target;
      var chip = target && target.closest ? target.closest('.pl-chip') : null;
      if (chip) {
        event.preventDefault();
        event.stopPropagation();
        var wrap = chip.closest('.pl-price');
        if (wrap) wrap.classList.toggle('pl-expanded');
        return;
      }
      // Touch screens have no hover: tap an annotated price to reveal the
      // tooltip. Ignore taps on links/form controls that may be inside it.
      if (settings.displayMode === 'tooltip' && target && target.closest) {
        var price = target.closest('.pl-mode-tooltip');
        if (price && !target.closest('a,button,input,select,textarea,label')) {
          var wasExpanded = price.classList.contains('pl-expanded');
          Array.prototype.forEach.call(document.querySelectorAll('.pl-mode-tooltip.pl-expanded'), function (el) {
            el.classList.remove('pl-expanded');
          });
          if (!wasExpanded) price.classList.add('pl-expanded');
        }
      }
    }, true);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        removePanel();
        Array.prototype.forEach.call(document.querySelectorAll('.pl-expanded'), function (el) {
          el.classList.remove('pl-expanded');
        });
      }
    });

    Api.raw.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync' && area !== 'local') return;
      if (changes.settings) {
        var next = Core.normalizeSettings(changes.settings.newValue);
        var modeChanged = next.displayMode !== settings.displayMode;
        settings = next;
        if (modeChanged || !active()) {
          unwrapAll();
          removePanel();
        }
        applySiteState();
        scheduleScan();
      }
      if (changes.market) {
        market = changes.market.newValue;
        if (!market || !isFinite(market.goldPriceUsd)) market = null;
        unwrapAll();
        scheduleScan();
      }
    });

    Api.raw.runtime.onMessage.addListener(function (message, sender, reply) {
      if (!message) return;
      if (message.type === 'selection-convert') {
        showSelectionResult(message.text || '');
      } else if (message.type === 'toggle-panel') {
        if (panel) removePanel();
        else {
          if (settings.displayMode !== 'panel') settings.displayMode = 'panel';
          unwrapAll();
          scan();
          renderPanel();
        }
      } else if (message.type === 'rescan') {
        unwrapAll();
        scan();
      }
      if (reply) reply({ ok: true });
    });
  }

  function init() {
    loadState().then(function () {
      setupObserver();
      setupListeners();
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { setTimeout(scan, 120); }, { once: true });
      } else {
        setTimeout(scan, 120);
      }
    });
  }

  init();
})();
