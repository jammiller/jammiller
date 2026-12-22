import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
  // Only public browser configuration is exposed. Never expose database passwords,
  // service-role keys, or SUPABASE_SECRET_KEY from the Marketplace integration.
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('PulseOS requires its connected Supabase URL and public publishable/anon key. No fallback database is allowed.');
  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key),
    },
    root: fileURLToPath(new URL('./pulseos', import.meta.url)),
    plugins: [
      react(),
      {
        name: 'pulseos-entry',
        resolveId(id) {
          if (id === '/src/main-pulseos.tsx') {
            return fileURLToPath(new URL('./src/main-pulseos.tsx', import.meta.url));
          }
        },
      },
    ],
    build: {
      outDir: fileURLToPath(new URL('./dist', import.meta.url)),
      emptyOutDir: true,
      rollupOptions: {
        input: {
          home: fileURLToPath(new URL('./pulseos/index.html', import.meta.url)),
          'course-builder': fileURLToPath(new URL('./pulseos/course-builder/index.html', import.meta.url)),
          'competency-library': fileURLToPath(new URL('./pulseos/competency-library/index.html', import.meta.url)),
          'role-builder': fileURLToPath(new URL('./pulseos/role-builder/index.html', import.meta.url)),
          'ojt-compliance': fileURLToPath(new URL('./pulseos/ojt-compliance/index.html', import.meta.url)),
          program: fileURLToPath(new URL('./pulseos/construction-workforce-readiness/index.html', import.meta.url)),
        },
      },
    },
  };
});
