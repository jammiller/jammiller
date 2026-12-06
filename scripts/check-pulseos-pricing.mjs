import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function load(file, mocks = {}) {
  const output = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  runInNewContext(output, { module, exports: module.exports, require: id => mocks[id] ?? require(id) });
  return module.exports;
}
const pricing = load('src/components/pulseos/TrainingPricing.tsx');
const program = load('src/components/pulseos/ConstructionReadiness.tsx', {
  './TrainingPricing': pricing,
  './PublicEnrollmentForm': { PublicEnrollmentForm: () => null },
});
const ojt = load('src/components/pulseos/OJTPublicPage.tsx', {
  './TrainingPricing': pricing,
  './ConstructionReadiness': program,
});
for (const [name, component, props] of [
  ['shared pricing', pricing.TrainingPricing, {}],
  ['home', program.ConstructionReadiness, { isHome: true }],
  ['program', program.ConstructionReadiness, {}],
  ['OJT', ojt.OJTPublicPage, {}],
]) {
  const html = renderToStaticMarkup(React.createElement(component, props));
  assert.match(html, /Student enrollment<\/dt><dd[^>]*>\$299 .*?one-time fee/s, name);
  assert.match(html, /OJT training<\/dt><dd[^>]*>\$399 .*?one-time fee/s, name);
  assert.equal((html.match(/<dd[^>]*>\$(?:299|399) /g) ?? []).length, 2, name);
  assert.doesNotMatch(html, /\$149|\/month|custom pricing|individual enrollment|discounts|up to (15|75) active workers/i, name);
  assert.match(html, /An enrollment request is not a payment and does not grant course access/, name);
}
const dashboard = readFileSync('src/components/PulseOS.tsx', 'utf8');
assert.match(dashboard, /<TrainingPricing\s*\/>/);
assert.doesNotMatch(dashboard, /PricingCard|\$149|\/month|price="Custom"|name="Pilot"|name="Operations"|name="Enterprise"/);
for (const path of ['pulseos/index.html', 'pulseos/construction-workforce-readiness/index.html', 'pulseos/public/llms.txt']) {
  const text = readFileSync(path, 'utf8');
  assert.match(text, /\$299 one-time/);
  assert.match(text, /\$399 one-time/);
  assert.doesNotMatch(text, /starting at|individual enrollment|custom pricing|discounts|\$149|\/month/i);
}
console.log('PulseOS pricing passed: home, program, OJT, shared cards, dashboard wiring, and public metadata advertise only $299 student / $399 OJT one-time fees.');
