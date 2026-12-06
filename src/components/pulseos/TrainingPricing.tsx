export function TrainingPricing() {
  return <section id="cost" aria-labelledby="training-cost-heading" className="rounded-3xl border border-gold-200 bg-gold-50 p-6 text-navy-950 sm:p-8">
    <h2 id="training-cost-heading" className="text-3xl font-bold">Training fees</h2>
    <p className="mt-4 text-lg leading-7">Choose student enrollment or OJT training. Both are one-time fees, with no recurring subscription.</p>
    <dl className="mt-6 grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl bg-white p-5"><dt className="text-sm font-semibold text-slate-600">Student enrollment</dt><dd className="mt-2 text-2xl font-bold">$299 <span className="text-sm font-normal text-slate-600">one-time fee</span></dd></div>
      <div className="rounded-2xl bg-white p-5"><dt className="text-sm font-semibold text-slate-600">OJT training</dt><dd className="mt-2 text-2xl font-bold">$399 <span className="text-sm font-normal text-slate-600">one-time fee</span></dd></div>
    </dl>
    <p className="mt-5 text-sm leading-6 text-slate-600">Contact PulseOS to arrange enrollment and payment. An enrollment request is not a payment and does not grant course access.</p>
  </section>;
}
