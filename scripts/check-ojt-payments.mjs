import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';
const compile = path => ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
runInNewContext(compile('supabase/functions/_shared/ojt-payment.ts'), { exports: mod.exports });
const valid = { mode: 'payment', payment_status: 'paid', amount_total: 39900, currency: 'usd', client_reference_id: 'u', metadata: { product: 'pulseos_ojt' } };
assert.equal(mod.exports.validateOjtPayment(valid, 'u'), true);
for (const invalid of [{ mode: 'subscription' }, { payment_status: 'unpaid' }, { amount_total: 29900 }, { currency: 'eur' }, { client_reference_id: 'other' }, { metadata: { product: 'datapulse' } }]) assert.equal(mod.exports.validateOjtPayment({ ...valid, ...invalid }, 'u'), false);

const db = new PGlite();
const a = '00000000-0000-4000-a000-000000000001';
const b = '00000000-0000-4000-a000-000000000002';
const foreman = '00000000-0000-4000-a000-000000000003';
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
INSERT INTO auth.users VALUES ('${a}'),('${b}'),('${foreman}');`);
await db.exec(readFileSync('supabase/migrations/20261206190000_pulseos_ojt_purchases.sql','utf8'));
await db.exec(`INSERT INTO pulseos_training_catalog(title,content,published,competency_codes) VALUES ('Published OJT lesson','Real test content',true,ARRAY['COMP-001']),('Draft','Not public',false,'{}');
INSERT INTO pulseos_training_purchases(session_id,user_id) VALUES ('cs_a','${a}'),('cs_b','${b}');
INSERT INTO pulseos_training_foremen VALUES ('${foreman}');
INSERT INTO pulseos_training_assignments(learner_id,foreman_id,learner_label) VALUES ('${a}','${foreman}','Synthetic learner');`);
await db.exec(`SET ROLE anon`);
await assert.rejects(db.query('SELECT * FROM pulseos_training_catalog'),/permission denied/);
await assert.rejects(db.query('SELECT pulseos_training_status()'),/permission denied/);
await db.exec(`RESET ROLE; SET ROLE authenticated; SELECT set_config('test.uid','${a}',false)`);
assert.equal((await db.query('SELECT * FROM pulseos_training_catalog')).rows.length,0);
await assert.rejects(db.query(`UPDATE pulseos_training_purchases SET status='paid'`),/permission denied/);
await assert.rejects(db.query(`SELECT pulseos_settle_training_payment('cs_a','pi_a',false)`),/permission denied/);
await assert.rejects(db.query(`SELECT pulseos_assign_training_job('${a}','Foreman')`),/Foreman access/);
assert.equal((await db.query('SELECT * FROM pulseos_training_purchases')).rows.length,1);
await db.exec(`RESET ROLE; SET ROLE service_role; SELECT pulseos_settle_training_payment('cs_a','pi_a',false); SELECT pulseos_settle_training_payment('cs_a','pi_a',false); RESET ROLE; SET ROLE authenticated;`);
assert.equal((await db.query('SELECT * FROM pulseos_training_catalog')).rows.length,1,'paid user sees published courses only');
await db.exec(`SELECT set_config('test.uid','${b}',false)`);
assert.equal((await db.query('SELECT * FROM pulseos_training_catalog')).rows.length,0,'other learner cannot borrow payment');
await db.exec(`SELECT set_config('test.uid','${foreman}',false)`);
await db.query(`SELECT pulseos_assign_training_job('${a}','Electrician')`);
assert.equal((await db.query('SELECT job_title FROM pulseos_training_assignments')).rows[0].job_title,'Electrician');
await assert.rejects(db.query(`SELECT pulseos_assign_training_job('${b}','Electrician')`),/not assigned/);
await assert.rejects(db.query(`SELECT pulseos_assign_training_job('${a}','Made up')`),/Unknown job/);
await assert.rejects(db.query(`INSERT INTO pulseos_training_foremen VALUES ('${b}')`),/permission denied/);
await db.exec(`RESET ROLE; SET ROLE service_role; SELECT pulseos_settle_training_payment('','pi_a',true); SELECT pulseos_settle_training_payment('cs_a','pi_a',false); SELECT pulseos_settle_training_payment('','pi_b',true); SELECT pulseos_settle_training_payment('cs_b','pi_b',false); RESET ROLE;`);
assert.deepEqual((await db.query('SELECT status FROM pulseos_training_purchases ORDER BY session_id')).rows.map(r=>r.status),['revoked','revoked'],'revocation wins before and after completion/retries');
// Ensure SQL job competencies exactly match the existing eight job definitions.
const catalogModule = { exports: {} };
runInNewContext(compile('src/lib/competency-foundation.ts'), { exports: catalogModule.exports });
for (const role of catalogModule.exports.roles) {
 await db.exec(`SET ROLE authenticated; SELECT set_config('test.uid','${foreman}',false)`);
 await db.query('SELECT pulseos_assign_training_job($1,$2)',[a,role.title]);
 const codes = (await db.query('SELECT competency_codes FROM pulseos_training_assignments')).rows[0].competency_codes;
 assert.deepEqual(codes,Array.from(role.requirements.map(r=>r.competencyId)),role.title);
 await db.exec('RESET ROLE');
}
await db.close();

// Execute the real webhook with mocked Stripe and persistence, including failures.
let handler, signatureValid = true, settlementFails = false, fulfilled = 0;
let event = { type: 'checkout.session.completed', data: { object: { metadata: { product:'pulseos_ojt' }, payment_status:'paid' } } };
runInNewContext(compile('supabase/functions/pulseos-ojt-webhook/index.ts'), {
 exports: {}, Deno: { serve: fn => { handler=fn; }, env: { get: ()=>'configured' } }, Response,
 require: () => ({ stripe: { webhooks: { constructEventAsync: async () => { if (!signatureValid) throw Error(); return event; } } }, db: { rpc: async()=>({error: null}) }, fulfillOjt: async()=>{ if(settlementFails) throw Error(); fulfilled++; } }),
});
const request = () => new Request('https://example.test/webhook',{method:'POST',headers:{'stripe-signature':'test'},body:'{}'});
assert.equal((await handler(request())).status,200);assert.equal(fulfilled,1);
signatureValid=false;assert.equal((await handler(request())).status,400);assert.equal(fulfilled,1);
signatureValid=true;settlementFails=true;assert.equal((await handler(request())).status,500);
settlementFails=false;event.data.object.payment_status='unpaid';assert.equal((await handler(request())).status,200);assert.equal(fulfilled,1);
console.log('OJT payment validation, RLS, entitlement isolation, foreman scoping, eight job mappings, duplicate/reordered refund safety, and signed webhook retry checks passed.');

let checkoutHandler, enabled = false, catalogCount = 0, authenticated = true, stripeCreates = 0;
let requestOptions, createdData;
const rows = [];
const checkoutDb = {
 auth: { getUser: async()=>({data:{user:authenticated ? {id:a,email:'learner@example.test'}:null},error:null}) },
 from(table) {
  let head=false;
  const query = {
   select(_columns, options) {head=options?.head;return query;},eq(){return query;},order(){return query;},limit(){return query;},
   async maybeSingle(){return {data:null,error:null};},
   async upsert(row){rows.push(row);return {error:null};},
   then(resolve,reject){return Promise.resolve({count:table==='pulseos_training_catalog' ? catalogCount : 0,data:head?null:[],error:null}).then(resolve,reject);},
  };return query;
 },
};
runInNewContext(compile('supabase/functions/pulseos-ojt-checkout/index.ts'), {
 exports:{},Response,URL,
 Deno:{serve:fn=>{checkoutHandler=fn;},env:{get:key=>key==='PULSEOS_SITE_URL'?'https://pulseos.example':key==='PULSEOS_OJT_CHECKOUT_ENABLED'?String(enabled):undefined}},
 require:id=>id.includes('ojt-payment')?mod.exports:{db:checkoutDb,fulfillOjt:async()=>{},stripe:{checkout:{sessions:{create:async(data,options)=>{stripeCreates++;createdData=data;requestOptions=options;return {id:'cs_test',url:'https://checkout.stripe.com/test'};}}}}},
});
const checkoutRequest = (body={},auth=true)=>new Request('https://example.test/checkout',{method:'POST',headers:{'content-type':'application/json',...(auth?{authorization:'Bearer test'}:{})},body:JSON.stringify(body)});
assert.equal((await checkoutHandler(checkoutRequest({},false))).status,401);
assert.equal((await checkoutHandler(checkoutRequest())).status,503,'default closed');
enabled=true;
assert.equal((await checkoutHandler(checkoutRequest())).status,503,'empty catalog blocks charges');
assert.equal(stripeCreates,0);
catalogCount=1;authenticated=false;
assert.equal((await checkoutHandler(checkoutRequest())).status,401);authenticated=true;
assert.equal((await checkoutHandler(checkoutRequest({amount:1,price_id:'wrong',success_url:'https://evil.test',mode:'subscription'}))).status,200);
assert.equal(stripeCreates,1);assert.equal(createdData.mode,'payment');
assert.equal(createdData.line_items[0].price_data.unit_amount,39900);
assert.equal(createdData.client_reference_id,a);
assert.equal(createdData.success_url,'https://pulseos.example/ojt-learning?session_id={CHECKOUT_SESSION_ID}');
assert.match(requestOptions.idempotencyKey,/pulseos-ojt/);
assert.equal(rows[0].user_id,a);
console.log('Checkout handler passed: auth required, default closed, empty-catalog rejection, server-fixed amount/mode/account/redirect, durable purchase record.');
