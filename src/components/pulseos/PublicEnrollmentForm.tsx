import { useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabaseClient';

export function PublicEnrollmentForm() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<{ id: string; details: string } | null>(null);
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    setError(null);
    const digits = phone.replace(/\D/g, '');
    // US numbers may omit +1; other countries must include their country code.
    const normalizedPhone = phone.trim().startsWith('+') ? `+${digits}`
      : digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith('1') ? `+${digits}` : '';
    if (/[^+\d\s().-]/.test(phone) || fullName.trim().length < 2 || !/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
      setError('Enter your full name and a valid phone number without an extension. Outside the US, include + and your country code.');
      return;
    }
    inFlight.current = true;
    setSaving(true);
    try {
      const details = JSON.stringify([fullName.trim(), normalizedPhone, email.trim() || null]);
      if (request.current?.details !== details) request.current = { id: crypto.randomUUID(), details };
      const { error: saveError } = await supabase.rpc('pulseos_submit_enrollment_request', {
        request_id: request.current.id,
        applicant_name: fullName.trim(),
        applicant_phone: normalizedPhone,
        applicant_email: email.trim() || null,
      });
      if (saveError) throw saveError;
      setSubmitted(true);
      setFullName(''); setPhone(''); setEmail('');
    } catch {
      setError('We could not confirm your enrollment request. Please try again, or contact james@datapulsesocial.com / 850-830-9910.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return <section id="enrollment-form" aria-labelledby="enrollment-form-heading" className="mt-8 scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
    <h3 id="enrollment-form-heading" className="text-2xl font-bold">Online enrollment form</h3>
    {submitted ? <div role="status" className="mt-5 rounded-xl bg-emerald-50 p-5 text-emerald-900">
      <p className="font-bold">Your enrollment request has been received.</p>
      <p className="mt-2 leading-7">PulseOS will contact you about next steps. This request does not confirm admission, payment, or course access.</p>
    </div> : <>
      <p id="enrollment-notice" className="mt-3 text-sm leading-6 text-slate-600">Request enrollment in the Construction Workforce Readiness Program. No account or payment is needed to submit. Your contact details are private and available to PulseOS administrators for enrollment follow-up. Submission does not grant course access.</p>
      <form onSubmit={submit} aria-describedby="enrollment-notice" className="mt-6 grid gap-5 sm:grid-cols-2">
        <label className="grid gap-2 font-semibold sm:col-span-2">Full name<input required maxLength={120} minLength={2} autoComplete="name" name="fullName" disabled={saving} value={fullName} onChange={event => setFullName(event.target.value)} className="field" /></label>
        <label className="grid gap-2 font-semibold">Phone number<input required type="tel" maxLength={30} autoComplete="tel" name="phone" disabled={saving} value={phone} onChange={event => setPhone(event.target.value)} aria-describedby="phone-help" className="field" /><span id="phone-help" className="text-xs font-normal text-slate-600">US number, or include + and your country code.</span></label>
        <label className="grid content-start gap-2 font-semibold">Email (optional)<input type="email" maxLength={254} autoComplete="email" name="email" disabled={saving} value={email} onChange={event => setEmail(event.target.value)} className="field" /></label>
        <label className="grid gap-2 font-semibold sm:col-span-2">Pathway<select name="pathway" className="field" defaultValue="construction-workforce-readiness"><option value="construction-workforce-readiness">Construction Workforce Readiness</option></select></label>
        {error && <p role="alert" className="text-sm leading-6 text-rose-800 sm:col-span-2">{error}</p>}
        <button disabled={saving} className="rounded-xl bg-gold-500 px-6 py-3 font-bold text-navy-950 hover:bg-gold-400 disabled:opacity-60 sm:col-span-2">{saving ? 'Submitting…' : 'Submit enrollment request'}</button>
      </form>
    </>}
  </section>;
}
