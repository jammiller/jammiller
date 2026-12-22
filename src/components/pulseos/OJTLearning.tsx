import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { usePulseOSAuth } from './usePulseOSAuth';
import { roles } from '../../lib/competency-foundation';

type Course = { id: string; title: string; content: string; competency_codes: string[] };
type Assignment = { learner_id: string; learner_label: string; job_title: string | null; competency_codes: string[] };
type Access = { paid: boolean; foreman: boolean; catalog_ready: boolean };

async function checkoutErrorMessage(error: unknown): Promise<string | null> {
  if (typeof error !== 'object' || error === null || !('context' in error) || !(error.context instanceof Response)) return null;
  let body: unknown;
  try { body = await error.context.clone().json(); } catch { return null; }
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
    ? body.error
    : null;
}

export function OJTLearning() {
  const { user, loading, signIn, signUp, signOut, passwordRecovery, updatePassword } = usePulseOSAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [register, setRegister] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const requestVersion = useRef(0);
  const [access, setAccess] = useState<Access | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [requiredOnly, setRequiredOnly] = useState(false);
  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    setAccess(null); setCourses([]); setAssignments([]); setSelected(null);
    if (!user) return;
    const { data, error } = await supabase.rpc('pulseos_training_status');
    if (version !== requestVersion.current) return;
    if (error) { setMessage('OJT access is not configured yet. No payment is available.'); return; }
    setAccess(data as Access);
    const allAssignments: Assignment[] = [];
    for (let from = 0; ; from += 500) {
      const { data: assigned, error: assignmentError } = await supabase.from('pulseos_training_assignments').select('learner_id,learner_label,job_title,competency_codes').order('learner_id').range(from, from + 499);
      if (version !== requestVersion.current) return;
      if (assignmentError) { setMessage('Unable to load job assignments. Please refresh.'); return; }
      allAssignments.push(...(assigned ?? []));
      if (!assigned || assigned.length < 500) break;
    }
    setAssignments(allAssignments);
    if (data.paid) {
      const allCourses: Course[] = [];
      for (let from = 0; ; from += 500) {
        const { data: catalog, error: catalogError } = await supabase.from('pulseos_training_catalog').select('id,title,content,competency_codes').order('sort_order').order('id').range(from, from + 499);
        if (version !== requestVersion.current) return;
        if (catalogError) { setMessage('Unable to load your courses. Please refresh access.'); return; }
        allCourses.push(...(catalog ?? []));
        if (!catalog || catalog.length < 500) break;
      }
      setCourses(allCourses);
    }
  }, [user]);
  const invalidate = useCallback(() => { requestVersion.current++; }, []);
  useEffect(() => { void refresh(); return invalidate; }, [refresh, invalidate]);
  useEffect(() => {
    if (!user) return;
    const sessionId = new URLSearchParams(window.location.search).get('session_id');
    if (!sessionId) return;
    let cancelled = false;
    setMessage('Confirming payment securely. Course access opens only after payment is verified.');
    void supabase.functions.invoke('pulseos-ojt-checkout', { body: { action: 'verify', session_id: sessionId } }).then(async ({ data, error }) => {
      if (cancelled) return;
      setMessage(!error && data?.paid ? 'Payment verified. Your OJT library is unlocked.' : 'Payment is not confirmed yet. Refresh access shortly; do not pay again if charged.');
      await refresh();
    });
    return () => { cancelled = true; };
  }, [user, refresh]);
  const mine = assignments.find(a => a.learner_id === user?.id);
  const visible = requiredOnly ? courses.filter(c => c.competency_codes.some(code => mine?.competency_codes.includes(code))) : courses;
  const course = courses.find(c => c.id === selected);
  async function checkout() {
    if (busy) return;
    const version = requestVersion.current;
    setBusy(true); setMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('pulseos-ojt-checkout', { body: { action: 'checkout' } });
      if (version !== requestVersion.current) return;
      if (error) {
        const message = await checkoutErrorMessage(error);
        if (version !== requestVersion.current) return;
        throw new Error(message ?? 'Checkout is not available yet. No new payment has been taken. If previously charged, refresh access instead.');
      }
      if (!data?.url) throw new Error('Checkout is not available yet. No new payment has been taken. If previously charged, refresh access instead.');
      const url = new URL(data.url);
      if (url.origin !== window.location.origin && url.hostname !== 'checkout.stripe.com') throw new Error('Invalid checkout destination.');
      window.location.assign(url.href);
    } catch (error) {
      if (version !== requestVersion.current) return;
      setMessage(error instanceof Error ? error.message : 'Checkout unavailable.');
    }
    finally { setBusy(false); }
  }
  return <main className="mx-auto min-h-screen max-w-5xl space-y-6 px-5 py-10 text-navy-950">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><a href="/" className="font-bold underline">PulseOS home</a><h1 className="mt-4 text-3xl font-bold">OJT training</h1><p className="mt-2">$399 one-time fee · No subscription</p></div>{user && <button className="button" onClick={signOut}>Sign out</button>}</header>
    {message && <p role="status" className="rounded-xl border border-sky-200 bg-sky-50 p-4">{message}</p>}
    {loading ? <p>Checking your account…</p> : passwordRecovery ? <form className="space-y-4" onSubmit={async e => { e.preventDefault(); const result = await updatePassword(password); setMessage(result.error ?? 'Password updated.'); }}><label className="block">New password<input className="field" type="password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></label><button className="button">Update password</button></form> : !user ? <section className="rounded-2xl border bg-white p-6">
      <h2 className="text-xl font-bold">{register ? 'Create your learner account' : 'Sign in to OJT training'}</h2><p className="mt-3">Use your own account so your payment unlocks your courses. Purchasing never grants administrator or foreman permissions.</p>
      <form className="mt-5 space-y-4" onSubmit={async e => { e.preventDefault(); setBusy(true); try { const result = await (register ? signUp : signIn)(email, password); setMessage(result.error ?? (register ? 'Account created. Check your email if confirmation is required, then sign in.' : 'Signed in.')); } finally { setBusy(false); } }}>
        <label className="block">Email<input name="email" className="field" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="block">Password<input name="password" className="field" type="password" minLength={register ? 8 : undefined} required autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button disabled={busy} className="button">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      </form><button className="mt-4 underline" onClick={() => { setRegister(!register); setMessage(''); }}>{register ? 'Already have an account? Sign in' : 'New learner? Create account'}</button>
    </section> : <>
      <button className="button" onClick={() => void refresh()}>Refresh access</button>
      {!access ? <p>Access not confirmed. Refresh or contact PulseOS before making a payment.</p> : !access.paid ? <section className="rounded-2xl border bg-white p-6"><h2 className="text-xl font-bold">Unlock the OJT course library</h2><p className="mt-3">One payment of $399 unlocks all published OJT courses. Your assigned foreman selects your job title to define your required competency courses.</p>{!access.catalog_ready ? <p className="mt-4 font-semibold">Courses are being prepared. Checkout is closed; no payment will be taken.</p> : <button className="button mt-5" disabled={busy} onClick={() => void checkout()}>{busy ? 'Opening checkout…' : 'Pay $399 once — secure checkout'}</button>}</section> : <section className="space-y-4"><h2 className="text-2xl font-bold">Your OJT courses</h2><p>{mine?.job_title ? `Required job competencies: ${mine.job_title}` : 'Your foreman has not selected your job title yet. You can still access the full library.'}</p><label className="flex gap-2"><input type="checkbox" checked={requiredOnly} onChange={e => setRequiredOnly(e.target.checked)} />Show only my required job courses</label>{course ? <article className="rounded-2xl border bg-white p-6"><button className="underline" onClick={() => setSelected(null)}>Back to library</button><h3 className="mt-4 text-2xl font-bold">{course.title}</h3><div className="mt-5 whitespace-pre-wrap leading-7">{course.content}</div></article> : visible.length ? <div className="grid gap-4 sm:grid-cols-2">{visible.map(c => <button key={c.id} className="rounded-xl border bg-white p-5 text-left" onClick={() => setSelected(c.id)}><h3 className="font-bold">{c.title}</h3><p className="mt-2 text-sm">{c.competency_codes.join(', ')}</p></button>)}</div> : <p>No courses match this view yet. Contact PulseOS about course availability.</p>}</section>}
      {access?.foreman && <section className="space-y-4 rounded-2xl border bg-white p-6"><h2 className="text-2xl font-bold">Foreman job assignments</h2><p>Only learners assigned to you by the program owner appear here. A job title does not grant account permissions.</p>{assignments.filter(a => a.learner_id !== user.id).map(a => <label key={a.learner_id} className="block font-semibold">{a.learner_label}<select aria-label={`Job title for ${a.learner_label}`} className="field mt-2" value={a.job_title ?? ''} disabled={busy} onChange={async e => { setBusy(true); try { const { error } = await supabase.rpc('pulseos_assign_training_job', { learner: a.learner_id, job: e.target.value }); if (error) setMessage('Unable to save job title.'); else { setMessage('Job title and required competencies saved.'); await refresh(); } } finally { setBusy(false); } }}><option value="" disabled>Choose job title</option>{roles.map(r => <option key={r.id}>{r.title}</option>)}</select></label>)}</section>}
    </>}
    <p className="text-sm">Need help? <a className="underline" href="mailto:james@datapulsesocial.com">Contact PulseOS</a></p>
  </main>;
}
