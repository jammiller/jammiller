import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import ts from 'typescript';

// Exercise the actual components/hooks with deferred network responses, no live data.
const require = createRequire(import.meta.url);
const catalog = require('../src/lib/pulseos-apprenticeship-catalog.json');
function load(file, mocks = {}, globals = {}) {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  runInNewContext(output, { module, exports: module.exports, require: id => mocks[id] ?? require(id), console, Blob, URL, crypto: globalThis.crypto, ...globals });
  return module.exports;
}
const helpers = load('src/lib/pulseos-apprenticeship.ts', { './pulseos-apprenticeship-catalog.json': catalog });
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const programs = ['p1', 'p2'].map(id => ({ id, title: id, sponsor_name: 'Sponsor', required_hours: 2000, apprenticeship_approach: 'time_based' }));
const members = [{ id: 'e1', program_id: 'p1', trainee_name: 'One' }, { id: 'e2', program_id: 'p2', trainee_name: 'Two' }, { id: 'e3', program_id: 'p2', trainee_name: 'Three' }];
const records = ['a', 'b'].map(id => ({ id, program_id: 'p1', enrollment_id: null, requirement_key: catalog[0].key, fields: {}, status: 'recorded', notes: '', document_key: null, recorded_at: '2026-12-03' }));
function database(tables) {
  const requests = [];
  const db = { requests, from(table) {
    const rows = tables[table] ?? []; let from = 0; let to = Infinity;
    const filters = [];
    const query = {
      select() { return query; }, order() { return query; },
      eq(key, value) { filters.push(row => row[key] === value); return query; },
      in(key, values) { assert.ok(values.length <= 100); filters.push(row => values.includes(row[key])); return query; },
      range(start, end) { from = start; to = end; return query; },
      insert(values) { (db.inserts ??= []).push({ table, values }); return Promise.resolve({ error: null }); },
      then(resolve, reject) {
        requests.push(table);
        const result = { data: rows.filter(row => filters.every(f => f(row))).slice(from, to + 1), error: null };
        return (db.wait && (!db.waitTable || db.waitTable === table) ? db.wait.then(() => result) : Promise.resolve(result)).then(resolve, reject);
      },
    };
    return query;
  } };
  return db;
}
function component(db, globals = {}) {
  return load('src/components/pulseos/ApprenticeshipRecords.tsx', { '../../lib/supabaseClient': { supabase: db }, '../../lib/pulseos-apprenticeship': helpers }, globals).ApprenticeshipRecords;
}
const button = (tree, label) => tree.root.findAllByType('button').find(node => node.children.join('') === label);
const select = (tree, label) => tree.root.findByProps({ 'aria-label': label });
async function mount(Component, props) {
  let tree;
  await act(async () => { tree = TestRenderer.create(React.createElement(Component, props)); });
  return tree;
}
const props = { programs, enrollments: members, onRefresh: async () => {} };

// Export scales by batches, preserves pages, never includes other-program rows.
for (const populated of [false, true]) {
  const enrollments = Array.from({ length: 1000 }, (_, i) => ({ id: `e${i}`, program_id: 'p1' }));
  const ledger = populated ? Array.from({ length: 1001 }, (_, i) => ({ id: `h${i}`, enrollment_id: 'e0' })) : [];
  const evidence = populated ? Array.from({ length: 501 }, (_, i) => ({ id: `v${i}`, enrollment_id: 'e999' })) : [];
  let exported;
  const db = database({ pulseos_ojt_enrollments: [...enrollments, { id: 'other', program_id: 'p2' }], pulseos_ojt_hour_entries: [...ledger, { id: 'private', enrollment_id: 'other' }], pulseos_compliance_evidence: evidence });
  const Component = component(db, { URL: { createObjectURL(blob) { exported = blob; return 'blob:test'; }, revokeObjectURL() {} }, document: { createElement: () => ({ click() {} }) } });
  const tree = await mount(Component, props);
  db.requests.length = 0;
  await act(async () => { await button(tree, 'Export private register + revision history (JSON)').props.onClick(); });
  const output = JSON.parse(await exported.text());
  assert.equal(output.enrollments.length, 1000);
  assert.deepEqual(output.ojl_ledger, ledger);
  assert.deepEqual(output.existing_compliance_evidence, evidence);
  assert.equal(db.requests.length, populated ? 26 : 23);
  await act(async () => tree.unmount());
}

// A pending upload cannot change revision targets or cancel its selected revision.
{
  const pending = deferred();
  const db = database({ pulseos_apprenticeship_records: records });
  db.storage = { from: () => ({ upload: () => pending.promise }) };
  const tree = await mount(component(db, { URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, document: { createElement: () => ({ click() {} }) } }), props);
  const revisions = () => tree.root.findAllByType('button').filter(node => node.children.join('') === 'Revise / record notice delivery');
  await act(async () => revisions()[0].props.onClick());
  await act(async () => select(tree, 'Apprenticeship supporting document').props.onChange({ target: { files: [{ name: 'a.pdf' }] } }));
  assert.ok(revisions().every(node => node.props.disabled));
  assert.equal(button(tree, 'Cancel revision / add separate event').props.disabled, true);
  await act(async () => pending.resolve({ error: null }));
  assert.ok(revisions().every(node => !node.props.disabled));
  assert.equal(button(tree, 'Cancel revision / add separate event').props.disabled, false);
  const exporting = deferred(); db.wait = exporting.promise;
  await act(async () => button(tree, 'Export private register + revision history (JSON)').props.onClick());
  assert.ok(revisions().every(node => node.props.disabled));
  assert.equal(button(tree, 'Cancel revision / add separate event').props.disabled, true);
  await act(async () => exporting.resolve());
  await act(async () => button(tree, 'Save record').parent.props.onSubmit({ preventDefault() {} }));
  assert.equal(db.inserts[0].values.supersedes, 'a');
  assert.ok(db.inserts[0].values.document_key.endsWith('/a.pdf'));
  await act(async () => tree.unmount());
}

// Integrate the actual parent, data hook and register: a delayed save refresh
// must keep a non-first program/apprentice selected throughout the request.
{
  const db = database({ pulseos_ojt_programs: programs, pulseos_ojt_enrollments: members });
  const { useOJTData } = load('src/components/pulseos/useOJTData.ts', { '../../lib/supabaseClient': { supabase: db } });
  const { OJTCompliance } = load('src/components/pulseos/OJTCompliance.tsx', {
    '../../lib/supabaseClient': { supabase: db },
    './usePulseOSAuth': { usePulseOSAuth: () => ({ user: { id: 'admin' }, role: 'admin' }) },
    './EnrollmentRequests': { EnrollmentRequests: () => null },
    './useOJTData': { useOJTData }, './ApprenticeshipRecords': { ApprenticeshipRecords: component(db) },
  });
  const tree = await mount(OJTCompliance);
  await act(async () => select(tree, 'Apprenticeship program').props.onChange({ target: { value: 'p2' } }));
  await act(async () => select(tree, 'Apprenticeship trainee').props.onChange({ target: { value: 'e3' } }));
  const pending = deferred(); db.wait = pending.promise; db.waitTable = 'pulseos_ojt_programs';
  const form = button(tree, 'Save record').parent;
  await act(async () => form.props.onSubmit({ preventDefault() {} }));
  assert.equal(select(tree, 'Apprenticeship program').props.value, 'p2');
  assert.equal(select(tree, 'Apprenticeship trainee').props.value, 'e3');
  await act(async () => pending.resolve());
  assert.equal(select(tree, 'Apprenticeship program').props.value, 'p2');
  assert.equal(select(tree, 'Apprenticeship trainee').props.value, 'e3');
  await act(async () => tree.unmount());
}
console.log('Apprenticeship UI checks passed: batched/paginated exports, upload revision locks, and save-refresh selection.');
