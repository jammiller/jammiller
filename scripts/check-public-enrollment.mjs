import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const require = createRequire(import.meta.url);
function load(file, mocks) {
  const output = ts.transpileModule(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  runInNewContext(output, { module, exports: module.exports, require: id => mocks[id] ?? require(id), crypto: globalThis.crypto });
  return module.exports;
}
const attempts = [];
let result = { error: { message: 'missing migration' } };
let release;
const { PublicEnrollmentForm } = load('src/components/pulseos/PublicEnrollmentForm.tsx', {
  '../../lib/supabaseClient': { supabase: { rpc: async (name, values) => { attempts.push({ name, values }); return release ? new Promise(resolve => { release.resolve = () => resolve(result); }) : result; } } },
});
let tree;
await act(async () => { tree = TestRenderer.create(React.createElement(PublicEnrollmentForm)); });
const change = async (name, value) => act(async () => tree.root.findByProps({ name }).props.onChange({ target: { value } }));
const submit = () => tree.root.findByType('form').props.onSubmit({ preventDefault() {} });
await change('fullName', ' Example Learner ');
await change('phone', '123');
await act(submit);
assert.equal(attempts.length, 0);
await change('phone', '(202) 555-0100');
await act(submit);
assert.equal(attempts[0].name, 'pulseos_submit_enrollment_request');
assert.equal(attempts[0].values.applicant_phone, '+12025550100');
assert.equal(attempts[0].values.applicant_email, null);
assert.equal(attempts[0].values.applicant_name, 'Example Learner');
assert.equal(tree.root.findAllByProps({ role: 'alert' }).length, 1);
assert.equal(tree.root.findAllByProps({ role: 'status' }).length, 0);
result = { error: null };
release = {};
let pending;
await act(async () => { pending = submit(); });
assert.equal(tree.root.findByType('button').props.disabled, true);
await act(async () => { await submit(); });
assert.equal(attempts.length, 2, 'in-flight double submit is ignored');
assert.equal(attempts[0].values.request_id, attempts[1].values.request_id, 'retry retains idempotency key');
await act(async () => { release.resolve(); await pending; });
assert.match(tree.root.findByProps({ role: 'status' }).findAllByType('p')[0].children.join(''), /received/);
assert.equal(tree.root.findAllByType('form').length, 0);
await act(async () => tree.unmount());

// Execute the real migration, checking privileges/RLS for anonymous,
// authenticated nonadmin, and administrator callers.
const db = new PGlite();
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
CREATE FUNCTION public.pulseos_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.admin', true), '') = 'yes' $$;`);
await db.exec(readFileSync(new URL('../supabase/migrations/20261203213000_pulseos_public_enrollment.sql', import.meta.url), 'utf8'));
const id = '00000000-0000-4000-a000-000000000001';
const call = (phone = '+12025550100', name = 'Example Learner', email = null, requestId = id) => db.query('SELECT public.pulseos_submit_enrollment_request($1, $2, $3, $4)', [requestId, name, phone, email]);
await db.exec('SET ROLE anon');
await assert.rejects(db.query('SELECT * FROM pulseos_enrollment_requests'), /permission denied/);
await assert.rejects(db.query("INSERT INTO pulseos_enrollment_requests(id, full_name, phone) VALUES (gen_random_uuid(), 'Example Learner', '+12025550100')"), /permission denied/);
await assert.rejects(call('bad'), /check constraint/);
await assert.rejects(call('+12025550100', ' '), /check constraint/);
await assert.rejects(call('+12025550100', 'Example Learner', 'not-email'), /check constraint/);
await call();
await call('+12025550199', 'Overwrite attempt');
await assert.rejects(db.query("UPDATE pulseos_enrollment_requests SET status='closed'"), /permission denied/);
await assert.rejects(db.query('DELETE FROM pulseos_enrollment_requests'), /permission denied/);
await db.exec('RESET ROLE');
let rows = (await db.query('SELECT * FROM pulseos_enrollment_requests')).rows;
assert.equal(rows.length, 1);
assert.equal(rows[0].full_name, 'Example Learner');
assert.equal(rows[0].status, 'new');
assert.equal(rows[0].email, null);
assert.equal(rows[0].pathway, 'construction-workforce-readiness');
await db.exec('SET ROLE authenticated');
assert.equal((await db.query('SELECT * FROM pulseos_enrollment_requests')).rows.length, 0);
assert.equal((await db.query("UPDATE pulseos_enrollment_requests SET status='contacted' RETURNING id")).rows.length, 0);
await call('+442079460000', 'Another Learner', 'TEST@example.com', '00000000-0000-4000-a000-000000000002');
await db.exec("SELECT set_config('test.admin', 'yes', false)");
assert.equal((await db.query('SELECT * FROM pulseos_enrollment_requests')).rows.length, 2);
assert.equal((await db.query("UPDATE pulseos_enrollment_requests SET status='contacted' RETURNING id")).rows.length, 2);
await assert.rejects(db.query("UPDATE pulseos_enrollment_requests SET full_name='Altered'"), /permission denied/);
await assert.rejects(db.query("UPDATE pulseos_enrollment_requests SET status='active'"), /check constraint/);
await db.close();
console.log('Public enrollment validation, retry, double-submit, success/error UI, migration, and private RLS tests passed.');
