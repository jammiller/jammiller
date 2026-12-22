import assert from 'node:assert/strict';
import { loadConfigFromFile } from 'vite';

const names = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'POSTGRES_PASSWORD'];
const saved = Object.fromEntries(names.map(name => [name, process.env[name]]));
const config = () => loadConfigFromFile({ command: 'build', mode: 'config-test' }, 'vite.pulseos.config.ts').then(result => result.config);
try {
  for (const name of names) delete process.env[name];
  process.env.SUPABASE_URL = 'https://enrollment-test.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_placeholder';
  process.env.SUPABASE_SECRET_KEY = 'secret-test-must-not-be-exposed';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test-must-not-be-exposed';
  process.env.POSTGRES_PASSWORD = 'password-test-must-not-be-exposed';
  let resolved = await config();
  assert.equal(resolved.define['import.meta.env.VITE_SUPABASE_URL'], JSON.stringify(process.env.SUPABASE_URL));
  assert.equal(resolved.define['import.meta.env.VITE_SUPABASE_ANON_KEY'], JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY));
  assert.doesNotMatch(JSON.stringify(resolved.define), /must-not-be-exposed/);
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  process.env.SUPABASE_ANON_KEY = 'legacy-public-anon-test-placeholder';
  resolved = await config();
  assert.equal(resolved.define['import.meta.env.VITE_SUPABASE_ANON_KEY'], JSON.stringify(process.env.SUPABASE_ANON_KEY));
  process.env.VITE_SUPABASE_URL = 'https://explicit-test.supabase.co';
  process.env.VITE_SUPABASE_ANON_KEY = 'explicit-public-test-placeholder';
  resolved = await config();
  assert.equal(resolved.define['import.meta.env.VITE_SUPABASE_URL'], JSON.stringify(process.env.VITE_SUPABASE_URL));
  assert.equal(resolved.define['import.meta.env.VITE_SUPABASE_ANON_KEY'], JSON.stringify(process.env.VITE_SUPABASE_ANON_KEY));
  console.log('PulseOS Supabase config: connected public values mapped, explicit values respected, secrets not exposed.');
} finally {
  for (const name of names) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
}
