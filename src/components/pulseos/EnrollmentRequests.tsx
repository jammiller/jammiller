import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';

type RequestStatus = 'new' | 'contacted' | 'closed';
type EnrollmentRequest = { id: string; full_name: string; phone: string; email: string | null; created_at: string; status: RequestStatus };

// Rendered only inside the provisioned-administrator gate. RLS enforces this too.
export function EnrollmentRequests() {
  const [requests, setRequests] = useState<EnrollmentRequest[]>([]);
  const [status, setStatus] = useState<RequestStatus>('new');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError(null); setRequests([]);
    try {
      const { data, error: loadError } = await supabase.from('pulseos_enrollment_requests')
        .select('id,full_name,phone,email,created_at,status').eq('status', status)
        .order('created_at', { ascending: true }).limit(100);
      if (loadError) throw loadError;
      setRequests(data ?? []);
    } catch { setError('Unable to load enrollment requests. Confirm both enrollment migrations are applied and your account is explicitly authorized by the database owner, then retry.'); }
    finally { setLoading(false); }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  async function update(id: string, next: RequestStatus) {
    setSaving(true); setError(null);
    try {
      const { data, error: updateError } = await supabase.from('pulseos_enrollment_requests').update({ status: next }).eq('id', id).select('id');
      if (updateError || !data?.length) throw updateError ?? new Error('Request not updated');
      await load();
    } catch { setError('Unable to update the request. Refresh and try again.'); }
    finally { setSaving(false); }
  }

  return <section aria-labelledby="requests-heading" className="rounded-2xl border border-slate-200 bg-white p-6">
    <h2 id="requests-heading" className="text-xl font-bold">Public enrollment requests</h2>
    <p className="mt-2 text-sm leading-6 text-slate-600">Contact applicants to confirm details, eligibility, payment, and access. These requests do not create OJT trainee records or learner accounts.</p>
    <div className="mt-4 flex flex-wrap gap-3"><label className="text-sm font-semibold">Request status<select disabled={loading || saving} value={status} onChange={event => setStatus(event.target.value as RequestStatus)} className="field ml-2">{(['new', 'contacted', 'closed'] as const).map(value => <option key={value} value={value}>{value}</option>)}</select></label><button disabled={loading || saving} onClick={() => void load()} className="text-sm font-bold underline">Refresh requests</button></div>
    {error && <p role="alert" className="mt-4 text-sm text-rose-800">{error}</p>}
    {loading ? <p role="status" className="mt-4">Loading requests…</p> : <>
      <p className="mt-4 text-xs text-slate-600">Showing the oldest {requests.length} requests in this status (up to 100). Move reviewed requests to another status to work through the queue.</p>
      {!error && !requests.length && <p className="mt-3 text-sm">No requests in this status.</p>}
      <ul className="mt-4 space-y-3">{requests.map(request => <li key={request.id} className="rounded-xl border border-slate-200 p-4">
        <h3 className="font-bold">{request.full_name}</h3>
        <p className="mt-1 text-sm">Construction Workforce Readiness · {new Date(request.created_at).toLocaleDateString()}</p>
        <div className="mt-2 flex flex-wrap gap-4 text-sm"><a className="underline" href={`tel:${request.phone}`}>{request.phone}</a>{request.email && <a className="break-all underline" href={`mailto:${encodeURIComponent(request.email)}`}>{request.email}</a>}</div>
        <div className="mt-3 flex flex-wrap gap-4">{(['new', 'contacted', 'closed'] as const).filter(value => value !== request.status).map(value => <button key={value} disabled={saving} onClick={() => void update(request.id, value)} className="text-sm font-semibold underline disabled:opacity-50">Mark {value}</button>)}</div>
      </li>)}</ul>
    </>}
  </section>;
}
