#!/usr/bin/env node
/*
 * Builds store-ready packages:
 *   dist/chrome/                  Chrome MV3 (service worker only)
 *   dist/firefox/                 Firefox MV3 (background scripts + service worker key)
 *   dist/gold-standard-<ver>-chrome.zip
 *   dist/gold-standard-<ver>-firefox.xpi
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = __dirname;
const dist = path.join(root, 'dist');

const FILES = [
  'manifest.json',
  'background.js',
  'content.js',
  'content.css',
  'popup.html',
  'popup.js',
  'options.html',
  'options.js',
  'ui.css',
  'LICENSE',
  'lib/core.js',
  'lib/api.js',
  'icons/icon-16.png',
  'icons/icon-32.png',
  'icons/icon-48.png',
  'icons/icon-64.png',
  'icons/icon-96.png',
  'icons/icon-128.png'
];

function clean(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function copy(srcRel, destDir) {
  const from = path.join(root, srcRel);
  const to = path.join(destDir, srcRel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function chromeManifest(source) {
  const m = JSON.parse(JSON.stringify(source));
  delete m.browser_specific_settings;
  delete m.background.scripts; // Chrome MV3 uses the service worker only.
  return m;
}

function main() {
  const source = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  const version = source.version;
  clean(dist);

  const chromeDir = path.join(dist, 'chrome');
  const firefoxDir = path.join(dist, 'firefox');
  clean(chromeDir);
  clean(firefoxDir);

  FILES.forEach((f) => {
    copy(f, chromeDir);
    copy(f, firefoxDir);
  });

  fs.writeFileSync(
    path.join(chromeDir, 'manifest.json'),
    JSON.stringify(chromeManifest(source), null, 2) + '\n'
  );
  fs.writeFileSync(
    path.join(firefoxDir, 'manifest.json'),
    JSON.stringify(source, null, 2) + '\n'
  );

  const chromeZip = path.join(dist, `gold-standard-${version}-chrome.zip`);
  const firefoxXpi = path.join(dist, `gold-standard-${version}-firefox.xpi`);
  execFileSync('zip', ['-r', '-q', chromeZip, '.'], { cwd: chromeDir });
  execFileSync('zip', ['-r', '-q', firefoxXpi, '.'], { cwd: firefoxDir });

  console.log(`Built Gold Standard ${version}`);
  console.log(`  Chrome: ${path.relative(root, chromeZip)}`);
  console.log(`  Firefox: ${path.relative(root, firefoxXpi)}`);
}

main();
