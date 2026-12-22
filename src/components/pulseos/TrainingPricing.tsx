export function TrainingPricing() {
  return <section id="cost" aria-labelledby="training-cost-heading" className="rounded-3xl border border-gold-200 bg-gold-50 p-6 text-navy-950 sm:p-8">
    <h2 id="training-cost-heading" className="text-3xl font-bold">OJT training</h2>
    <p className="mt-4 text-lg leading-7">One price. No recurring subscription.</p>
    <dl className="mt-6"><dt className="text-sm font-semibold text-slate-600">OJT course library access</dt><dd className="mt-2 text-3xl font-bold">$399 <span className="text-base font-normal">one-time fee</span></dd></dl>
    <p className="mt-4 leading-7">Verified payment unlocks all published OJT courses. Your assigned foreman selects your job title to define your required competency courses.</p>
    <a href="/ojt-learning" className="mt-5 inline-flex rounded-xl bg-navy-950 px-5 py-3 font-bold text-white">OJT enrollment &amp; course access</a>
    <p className="mt-4 text-sm text-slate-600">Checkout stays closed until courses and payment setup are ready. An enrollment request is not a payment and does not grant course access.</p>
  </section>;
}
