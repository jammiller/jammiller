import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const catalog = JSON.parse(await readFile(new URL('../src/lib/pulseos-apprenticeship-catalog.json', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../src/lib/pulseos-apprenticeship.ts', import.meta.url), 'utf8')).replace("import catalog from './pulseos-apprenticeship-catalog.json';", `const catalog = ${JSON.stringify(catalog)};`);
const { currentRecords, noticeState, missingReadiness } = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText).toString('base64')}`);
assert.equal(catalog.filter(q => q.key.startsWith('standard_')).length, 23);
assert.equal(catalog.filter(q => q.key.startsWith('agreement_')).length, 12);
assert.equal(new Set(catalog.map(q => q.key)).size, catalog.length);
assert.deepEqual(noticeState({ fields: { 'Event date': '2026-12-03' } }, '2027-01-18'), { due: '2027-01-17', label: 'OVERDUE — not sent' });
assert.equal(noticeState({ fields: { 'Event date': '2024-02-01' } }, '2024-03-17').label, 'Open — not sent');
assert.equal(noticeState({ fields: { 'Event date': '2026-12-03', 'Notified on (leave blank until sent)': '2027-01-18' } }).label, 'Sent late');
assert.equal(noticeState({ fields: { 'Event date': 'invalid' } }), null);
assert.deepEqual(currentRecords([{ id: 'a' }, { id: 'b', supersedes: 'a' }]).map(r => r.id), ['b']);
const readiness = catalog.filter(q => q.gate).map((q, i) => ({ id: String(i), program_id: 'p', enrollment_id: q.scope === 'program' ? null : 'e', requirement_key: q.key, status: 'verified' }));
assert.equal(missingReadiness(readiness, 'p', 'e').length, 0);
assert.equal(missingReadiness([...readiness, { ...readiness[0], id: 'new', supersedes: '0', status: 'recorded' }], 'p', 'e').length, 1);
assert.ok(missingReadiness(readiness, 'p', 'other-apprentice').length > 0);

const db = new PGlite();
const user = '00000000-0000-4000-a000-000000000001';
const program = '00000000-0000-4000-a000-000000000002';
const enrollment = '00000000-0000-4000-a000-000000000003';
const otherProgram = '00000000-0000-4000-a000-000000000004';
await db.exec(`
CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
INSERT INTO auth.users VALUES ('${user}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${user}'::uuid $$;
CREATE FUNCTION public.pulseos_is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.admin', true), '') = 'yes' $$;
SELECT set_config('test.admin', 'yes', false);
CREATE TABLE storage.objects(bucket_id text, name text);
CREATE TABLE public.pulseos_ojt_programs(id uuid PRIMARY KEY, required_hours numeric NOT NULL);
CREATE TABLE public.pulseos_ojt_enrollments(id uuid PRIMARY KEY, program_id uuid REFERENCES pulseos_ojt_programs(id), status text, end_date date);
CREATE TABLE public.pulseos_ojt_hour_entries(enrollment_id uuid, hours numeric, supervisor_approved_at timestamptz);
`);
await db.exec(await readFile(new URL('../supabase/migrations/20261203190000_pulseos_apprenticeship_records.sql', import.meta.url), 'utf8'));
assert.deepEqual((await db.query('SELECT definition FROM pulseos_apprenticeship_requirements ORDER BY key')).rows.map(r => r.definition), [...catalog].sort((a, b) => a.key.localeCompare(b.key)));
await db.query('INSERT INTO pulseos_ojt_programs VALUES ($1, 2000, $2), ($3, 100, NULL)', [program, 'time_based', otherProgram]);
await db.query("INSERT INTO pulseos_ojt_enrollments VALUES ($1, $2, 'active', NULL)", [enrollment, program]);
const insert = async (key, fields = {}, status = 'recorded', extra = {}) => (await db.query(`INSERT INTO pulseos_apprenticeship_records (program_id, enrollment_id, requirement_key, fields, status, document_key, supersedes, notes)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`, [extra.program_id ?? program, catalog.find(q => q.key === key).scope === 'program' ? null : enrollment, key, JSON.stringify(fields), status, extra.document_key ?? null, extra.supersedes ?? null, extra.notes ?? ''])).rows[0];
await assert.rejects(insert('standard_01', {}, 'verified'), /supporting evidence/);
await assert.rejects(insert('standard_01', {}, 'not_applicable', { notes: 'skip' }), /Only conditional/);
await assert.rejects(insert('standard_01', {}, 'recorded', { program_id: otherProgram }), /Enable registered/);
await assert.rejects(insert('completion_notice', { 'Event date': 'bad' }), /date/);
await assert.rejects(db.query('UPDATE pulseos_ojt_programs SET required_hours=100 WHERE id=$1', [program]), /apprenticeship_time_based_minimum/);
await assert.rejects(insert('completion_notice', { 'Event date': '2026-12-03', 'Notified on (leave blank until sent)': '2026-12-01' }), /precede/);
await db.query('INSERT INTO storage.objects VALUES ($1,$2)', ['pulseos-ojt-evidence', `${program}/apprenticeship/test.pdf`]);
const document = `${program}/apprenticeship/test.pdf`;
await assert.rejects(insert('standard_01', {}, 'verified', { document_key: document }), /Missing field/);
const first = await insert('standard_01', Object.fromEntries(catalog[0].fields.map(label => [label, 'approved'])), 'verified', { document_key: document });
await assert.rejects(db.query('UPDATE pulseos_apprenticeship_records SET notes = $1 WHERE id = $2', ['overwrite', first.id]), /cannot be overwritten/);
await assert.rejects(db.query('DELETE FROM pulseos_apprenticeship_records WHERE id = $1', [first.id]), /cannot be overwritten/);
await assert.rejects(insert('standard_02', {}, 'recorded', { supersedes: first.id }), /Revision scope/);
const revision = await insert('standard_01', Object.fromEntries(catalog[0].fields.map(label => [label, 'revised'])), 'verified', { document_key: document, supersedes: first.id });
await assert.rejects(insert('standard_01', {}, 'recorded', { supersedes: first.id }), /unique/);
await assert.rejects(db.query("UPDATE pulseos_ojt_enrollments SET status='completed' WHERE id=$1", [enrollment]), /Approved OJL/);
await db.query('INSERT INTO pulseos_ojt_hour_entries VALUES ($1, 2000, now())', [enrollment]);
await assert.rejects(db.query("UPDATE pulseos_ojt_enrollments SET status='completed' WHERE id=$1", [enrollment]), /Verify registered/);
for (const q of catalog.filter(q => q.gate && q.key !== 'standard_01')) {
  await insert(q.key, Object.fromEntries(q.fields.map(label => [label, 'Agency approved evidence'])), 'verified', { document_key: document });
}
await db.query("UPDATE pulseos_ojt_enrollments SET status='completed', end_date='2026-12-03' WHERE id=$1", [enrollment]);
let notices = (await db.query("SELECT * FROM pulseos_apprenticeship_records WHERE requirement_key='completion_notice'")).rows;
assert.equal(notices.length, 1);
assert.equal(notices[0].fields['Event date'], '2026-12-03');
assert.equal(noticeState(notices[0], '2026-12-04').due, '2027-01-17');
await db.query("UPDATE pulseos_ojt_enrollments SET status='completed' WHERE id=$1", [enrollment]);
assert.equal((await db.query("SELECT * FROM pulseos_apprenticeship_records WHERE requirement_key='completion_notice'")).rows.length, 1);
// OJT-only programs retain their existing behavior.
await db.query("INSERT INTO pulseos_ojt_enrollments VALUES (gen_random_uuid(), $1, 'completed', NULL)", [otherProgram]);
// RLS: signed-in non-administrators cannot read or insert register records.
await db.exec("GRANT USAGE ON SCHEMA public, auth TO authenticated; SET ROLE authenticated; SELECT set_config('test.admin', 'no', false);");
assert.equal((await db.query('SELECT * FROM pulseos_apprenticeship_records')).rows.length, 0);
await assert.rejects(insert('standard_01'), /Administrator access required/);
await db.exec("RESET ROLE; SELECT set_config('test.admin', 'yes', false);");
// Authenticated admin has the expected invoker access to base tables and storage,
// mirroring existing OJT/storage policies without SECURITY DEFINER escalation.
await db.exec('GRANT SELECT ON pulseos_ojt_programs, pulseos_ojt_enrollments TO authenticated; GRANT USAGE ON SCHEMA storage TO authenticated; GRANT SELECT ON storage.objects TO authenticated; SET ROLE authenticated;');
await insert('standard_01', Object.fromEntries(catalog[0].fields.map(label => [label, 'admin evidence'])), 'verified', { document_key: document });
await db.exec('RESET ROLE;');
assert.ok(revision.id);
await db.close();
console.log('Apprenticeship catalog, deadlines, revisions, completion gates, notice generation and RLS checks passed.');
