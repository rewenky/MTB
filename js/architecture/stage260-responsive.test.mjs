import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../css/layout.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8') + readFileSync(new URL('../../js/app.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');

test('Stage 2.6 has explicit compact phone, tablet, wide desktop and landscape layouts', () => {
  assert.match(css, /max-width:\s*520px/);
  assert.match(css, /min-width:\s*721px\) and \(max-width:\s*1100px/);
  assert.match(css, /min-width:\s*1200px/);
  assert.match(css, /max-height:\s*520px\) and \(orientation:\s*landscape/);
});

test('Stage 2.6 protects dialogs and form controls from viewport overflow', () => {
  assert.match(css, /max-width:calc\(100vw - 24px\)/);
  assert.match(css, /box-sizing:border-box/);
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test('Stage 2.6 keeps reduced-motion and safe-area behavior already present', () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /safe-area-inset-bottom/);
});

test('visible build marker and Service Worker cache are advanced together', () => {
  assert.match(html, /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/);
  assert.match(sw, /mtb-library-/);
  assert.doesNotMatch(sw, /mtb-library-stage2-5-0/);
});
