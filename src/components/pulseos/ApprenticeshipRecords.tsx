import { useCallback, useEffect, useState, useRef, type FormEvent } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { apprenticeshipRequirements as catalog, currentRecords, missingReadiness, noticeState, type ApprenticeshipRecord } from '../../lib/pulseos-apprenticeship';
import type { OJTEnrollment, OJTProgram } from '../../lib/pulseos-ojt-types';

const sentLabel = 'Notified on (leave blank until sent)';

export function ApprenticeshipRecords({ programs, enrollments, onRefresh }: { programs: OJTProgram[]; enrollments: OJTEnrollment[]; onRefresh: () => Promise<void> }) {
  const [programId, setProgramId] = useState('');
  const [enrollmentId, setEnrollmentId] = useState('');
  const [records, setRecords] = useState<ApprenticeshipRecord[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const requestId = useRef(0);
  const program = programs.find(p => p.id === programId) ?? programs[0];
  const members = enrollments.filter(e => e.program_id === program?.id);
  const enrollment = members.find(e => e.id === enrollmentId) ?? members[0];
  const load = useCallback(async () => {
    if (!program?.id) return;
    const request = ++requestId.current;
    setLoading(true); setLoadError(false); setError('');
    // Explicit pagination: exports and readiness must not silently stop at the API row limit.
    const all: ApprenticeshipRecord[] = [];
    for (let from = 0; ; from += 500) {
      const result = await supabase.from('pulseos_apprenticeship_records').select('*').eq('program_id', program.id).order('recorded_at').order('id').range(from, from + 499);
      if (request !== requestId.current) return;
      if (result.error) { setLoadError(true); setError(`Apprenticeship records unavailable: ${result.error.message}. An administrator may need to apply the apprenticeship migration.`); setRecords([]); setLoading(false); return; }
      const page = result.data as ApprenticeshipRecord[];
      all.push(...page);
      if (page.length < 500) break;
    }
    setRecords(all); setLoading(false);
  }, [program?.id]);
  useEffect(() => { void load(); return () => { requestId.current += 1; }; }, [load]);
  const run = async (action: () => Promise<void>) => {
    setSaving(true); setError('');
    try { await action(); await load(); await onRefresh(); setVersion(v => v + 1); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const latest = currentRecords(records);
  const notices = latest.filter(r => catalog.find(q => q.key === r.requirement_key)?.notice);
  const gaps = enrollment && program ? missingReadiness(records, program.id, enrollment.id) : [];
  const exportRecords = async () => {
    if (!program) return;
    setSaving(true); setError('');
    try {
      const exportMembers: OJTEnrollment[] = [];
      for (let from = 0; ; from += 500) {
        const result = await supabase.from('pulseos_ojt_enrollments').select('*').eq('program_id', program.id).order('id').range(from, from + 499);
        if (result.error) throw new Error(`Export failed: ${result.error.message}`);
        exportMembers.push(...result.data as OJTEnrollment[]);
        if (result.data.length < 500) break;
      }
      const ledger: unknown[] = []; const evidence: unknown[] = [];
      // Bound URL/filter size while querying many apprentices per request.
      const enrollmentIds = exportMembers.map(member => member.id);
      for (const table of ['pulseos_ojt_hour_entries', 'pulseos_compliance_evidence']) {
        for (let start = 0; start < enrollmentIds.length; start += 100) {
          const batch = enrollmentIds.slice(start, start + 100);
          for (let from = 0; ; from += 500) {
            const result = await supabase.from(table).select('*').in('enrollment_id', batch).order('id').range(from, from + 499);
            if (result.error) throw new Error(`Export failed: ${result.error.message}`);
            (table === 'pulseos_ojt_hour_entries' ? ledger : evidence).push(...result.data);
            if (result.data.length < 500) break;
          }
        }
      }
      const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), program, enrollments: exportMembers, requirements: catalog, records, ojl_ledger: ledger, existing_compliance_evidence: evidence }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'apprenticeship-register-private.json'; link.click(); URL.revokeObjectURL(url);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  return <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="font-bold text-navy-900">5. Registered-apprenticeship recordkeeping</h2>
    <p className="text-sm text-slate-600">Sponsor records, not platform registration or a certification of compliance. This baseline implements your Part 29 checklist; confirm effective regulations, state requirements and Part 30 obligations with the agency. Current eCFR pages flag a November 2026 amendment; review its applicability before relying on this baseline.</p>
    <p className="text-sm text-slate-600">Retain signed documents; names entered here are not signatures. SSNs are voluntary: never put SSNs or demographic/disability responses in general fields. Record only evidence of the demographic request. All records use existing PulseOS administrator access, not separate sponsor-level isolation.</p>
    {program ? <>
      <label className="block text-sm font-bold">Program<select aria-label="Apprenticeship program" disabled={saving} className="field mt-1" value={program.id} onChange={e => { setProgramId(e.target.value); setEnrollmentId(''); setRecords([]); }}>{programs.map(p => <option key={p.id} value={p.id}>{p.title} — {p.sponsor_name}</option>)}</select></label>
      <form key={`${program.id}-${program.apprenticeship_approach}`} className="flex flex-wrap items-end gap-3" onSubmit={event => {
        event.preventDefault(); const values = new FormData(event.currentTarget);
        void run(async () => { const result = await supabase.from('pulseos_ojt_programs').update({ apprenticeship_approach: values.get('approach'), required_hours: Number(values.get('minimum')) }).eq('id', program.id); if (result.error) throw new Error(result.error.message); });
      }}>
        <label className="text-sm font-bold">Agency-approved approach<select required name="approach" className="field mt-1" defaultValue={program.apprenticeship_approach ?? ''}><option value="" disabled>Not enabled — ordinary OJT</option><option value="time_based">Time based (2,000+ OJL hours)</option><option value="competency_based">Competency based (OJL + assessments)</option><option value="hybrid">Hybrid (minimum OJL + assessments)</option></select></label>
        <label className="text-sm font-bold">Sponsor-approved minimum OJL hours<input required name="minimum" type="number" min="0.25" step="0.25" defaultValue={program.required_hours} className="field mt-1" /></label>
        <button disabled={saving} className="button">Save apprenticeship settings</button>
      </form>
      <p className="text-xs text-slate-600">For competency-based programs, enter the approved OJL component, not an automatic 2,000-hour individual requirement. Assessments remain required. 144 related-instruction hours/year is recommended; the approved program controls its target.</p>
      {program.apprenticeship_approach && <>
        <label className="block text-sm font-bold">Apprentice<select aria-label="Apprenticeship trainee" className="field mt-1" value={enrollment?.id ?? ''} onChange={e => setEnrollmentId(e.target.value)}><option value="" disabled>No enrollment selected</option>{members.map(e => <option key={e.id} value={e.id}>{e.trainee_name}</option>)}</select></label>
        {loading ? <p role="status">Loading apprenticeship register…</p> : !loadError && <>
          <p className="text-sm font-bold text-navy-900">{enrollment ? `${gaps.length} readiness items remain for ${enrollment.trainee_name}.` : 'Enroll an apprentice to record agreement and training evidence.'} Readiness is an evidence checklist, not a legal determination.</p>
          <details><summary className="cursor-pointer text-sm font-bold">View missing completion-readiness evidence</summary><ul className="list-disc pl-5 text-sm">{gaps.map(q => <li key={q.key}>{q.citation}: {q.title}</li>)}</ul></details>
          <RecordForm key={`${program.id}-${enrollment?.id}-${version}`} programId={program.id} enrollmentId={enrollment?.id} records={records} saving={saving} onSave={values => run(async () => { const result = await supabase.from('pulseos_apprenticeship_records').insert(values); if (result.error) throw new Error(result.error.message); })} />
          <section><h3 className="font-bold">45-day agency notices</h3><p className="text-xs text-slate-600">PulseOS tracks but does not send notices. Add probation (if not individually registered), transfer, suspension or cancellation events when they occur. Training completion creates an open completion notice. Overdue notices remain visible; entering a sent date is not proof of agency acceptance.</p><ul className="mt-2 space-y-2 text-sm">{notices.length === 0 && <li>No notice events recorded. This does not mean none are required.</li>}{notices.map(r => { const state = noticeState(r); return <li key={r.id}>{members.find(e => e.id === r.enrollment_id)?.trainee_name} · {catalog.find(q => q.key === r.requirement_key)?.title} · due {state?.due ?? 'invalid date'} · <strong>{state?.label}</strong></li>; })}</ul></section>
          <button type="button" className="button" disabled={saving} onClick={() => void exportRecords()}>Export private register + revision history (JSON)</button>
          <p className="text-xs text-slate-600">Export includes sensitive records and private file keys, the OJL hour ledger and existing compliance evidence metadata, but not file contents or signatures. Store securely; also retain the source agreements and agency documents for a complete sponsor packet.</p>
        </>}
      </>}
    </> : <p className="text-sm">Create a program to begin apprenticeship tracking.</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
  </article>;
}

function RecordForm({ programId, enrollmentId, records, saving, onSave }: { programId: string; enrollmentId?: string; records: ApprenticeshipRecord[]; saving: boolean; onSave: (values: Record<string, unknown>) => Promise<void> }) {
  const [key, setKey] = useState(catalog[0].key);
  const [revision, setRevision] = useState<ApprenticeshipRecord | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<ApprenticeshipRecord['status']>('recorded');
  const [notes, setNotes] = useState('');
  const [documentKey, setDocumentKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const requirement = catalog.find(q => q.key === key)!;
  const scoped = records.filter(r => r.requirement_key === key && r.enrollment_id === (requirement.scope === 'program' ? null : enrollmentId));
  const latest = currentRecords(scoped);
  const reset = (value: string) => { setKey(value); setRevision(null); setFields({}); setStatus('recorded'); setNotes(''); setDocumentKey(null); setError(''); };
  const upload = async (file: File) => {
    setUploading(true); setError('');
    try {
      const path = `${programId}/apprenticeship/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
      const result = await supabase.storage.from('pulseos-ojt-evidence').upload(path, file, { upsert: false });
      if (result.error) throw new Error(result.error.message);
      setDocumentKey(path);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setUploading(false); }
  };
  const open = async (path: string) => {
    const result = await supabase.storage.from('pulseos-ojt-evidence').createSignedUrl(path, 600);
    if (result.error) setError(result.error.message);
    else if (result.data?.signedUrl) window.open(result.data.signedUrl, '_blank', 'noopener,noreferrer');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onSave({ program_id: programId, enrollment_id: requirement.scope === 'program' ? null : enrollmentId, requirement_key: key, fields, status, notes, document_key: documentKey, supersedes: revision?.id ?? null });
  };
  return <section className="space-y-3 border-y border-slate-200 py-4">
    <label className="block text-sm font-bold">Requirement / event<select aria-label="Apprenticeship requirement" className="field mt-1" disabled={saving || uploading} value={key} onChange={e => reset(e.target.value)}>{catalog.map(q => <option key={q.key} value={q.key}>{q.scope === 'program' ? 'Program' : 'Apprentice'} · {q.citation} · {q.title}</option>)}</select></label>
    <p className="text-sm text-slate-600">{requirement.details}</p>
    {requirement.scope === 'apprentice' && !enrollmentId ? <p>Enroll/select an apprentice first.</p> : <>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm font-bold">{revision ? 'Append revision (original retained)' : 'Add record — repeat sessions, wage steps, reviews and events as needed'}</p>
        <div className="grid gap-3 sm:grid-cols-2">{requirement.fields.map(label => <label key={label} className="block text-sm">{label}<textarea className="field mt-1" rows={2} value={fields[label] ?? ''} placeholder={label === 'Event date' || label === sentLabel ? 'YYYY-MM-DD' : undefined} required={(status === 'verified') || (requirement.notice && label === 'Event date')} onChange={e => setFields({ ...fields, [label]: e.target.value })} /></label>)}</div>
        <label className="block text-sm">Notes / not-applicable rationale<textarea className="field mt-1" required={status === 'not_applicable'} value={notes} onChange={e => setNotes(e.target.value)} /></label>
        <label className="block text-sm">Supporting private document (signed agreement, standards, transcript, payroll or agency receipt)<input aria-label="Apprenticeship supporting document" type="file" disabled={uploading || saving} onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); }} className="mt-1 block text-sm" /></label>
        {documentKey && <button type="button" className="text-sm underline" onClick={() => void open(documentKey)}>Open retained evidence</button>}
        <label className="block text-sm">Review status<select className="field mt-1" value={status} onChange={e => setStatus(e.target.value as ApprenticeshipRecord['status'])}><option value="recorded">Recorded / pending review</option><option value="verified" disabled={!documentKey}>Administrator reviewed supporting evidence</option>{requirement.optional && <option value="not_applicable">Not applicable (reason required)</option>}</select></label>
        <p className="text-xs text-slate-600">Verified records need all fields and a private document. A revision supersedes that record's readiness status; history is never overwritten. Reviewers are identified by authenticated user ID and server time.</p>
        <button className="button" disabled={saving || uploading || (status === 'verified' && !documentKey)}>{uploading ? 'Uploading…' : saving ? 'Saving…' : 'Save record'}</button>
      </form>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <h3 className="text-sm font-bold">Current records ({latest.length}) · history ({scoped.length})</h3>
      {latest.map(r => <div key={r.id} className="rounded-lg bg-slate-50 p-3 text-sm"><p>{r.recorded_at.slice(0, 10)} · {r.status} · {Object.entries(r.fields).map(([label, value]) => `${label}: ${value}`).join(' · ')}</p><button type="button" className="font-bold underline" disabled={saving || uploading} onClick={() => { setRevision(r); setFields(r.fields); setNotes(r.notes); setDocumentKey(r.document_key); setStatus('recorded'); }}>Revise / record notice delivery</button>{r.document_key && <button type="button" className="ml-4 underline" onClick={() => void open(r.document_key!)}>Open document</button>}</div>)}
      {revision && <button type="button" className="text-sm underline" disabled={saving || uploading} onClick={() => reset(key)}>Cancel revision / add separate event</button>}
      <details><summary className="cursor-pointer text-sm">Read revision history</summary><pre className="max-h-80 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(scoped, null, 2)}</pre></details>
    </>}
  </section>;
}
