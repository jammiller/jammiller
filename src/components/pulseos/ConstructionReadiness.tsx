import { PublicEnrollmentForm } from './PublicEnrollmentForm';
import { TrainingPricing } from './TrainingPricing';
import { ArrowRight, Award, CheckCircle2, Clock3, HardHat } from 'lucide-react';

const programUrl = 'https://pulseosplatform.com/construction-workforce-readiness';
const navigation = [
  ['Program', 'program'],
  ["What You’ll Learn", 'learn'],
  ['Cost', 'cost'],
  ['Enroll', 'enroll'],
  ['Contact', 'contact'],
];
const subjects = [
  'Safe Work Practices', 'Hands-on Job Skills', 'Workmanship & Quality', 'Work Planning', 'Crew Leadership', 'Communication & Accountability',
];
const credentials = [
  'Access to all published OJT courses after verified payment',
  'Required learning based on your assigned job title',
  'Construction competency reference library',
  'Foreman-directed competency development',
];
const enrollmentSteps = [
  'Create or sign in to your OJT learner account.',
  'Pay the $399 one-time OJT fee when checkout opens.',
  'Verified payment unlocks the OJT library; your foreman assigns your job title.',
  'Complete your job-specific learning and supervised field practice.',
  'Have your supervisor review field evidence against program requirements.',
];
const primaryButton = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-6 py-3 font-bold text-navy-950 transition hover:bg-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-600';

export function ConstructionReadiness({ isHome = false }: { isHome?: boolean }) {
  return (
    <div className="min-h-screen bg-softgray text-navy-950 [&_a]:scroll-mt-6 [&_section]:scroll-mt-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:block focus:bg-gold-500 focus:p-4">Skip to content</a>
      <ProgramHeader />

      <main id="main">
        <section id="program" className="bg-navy-950 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.3fr_1fr] lg:items-center">
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-gold-300">On-the-job training</p>
              <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">OJT Training &amp; Job Competencies</h1>
              {isHome && <p className="mt-5 text-xl font-semibold text-gold-300">Readiness is proven by evidence, not course completion.</p>}
              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-200">Build construction job competencies through OJT learning and supervised field practice. Your assigned foreman selects your job title and required competency courses.</p>
              <p className="mt-5 flex items-start gap-3 text-sm leading-6 text-slate-200"><Award aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-gold-300" />One OJT library. Job-specific required learning. No subscription.</p>
              <div className="mt-7 flex flex-wrap items-center gap-5">
                <a href="#enrollment-form" className={primaryButton}>{isHome ? 'Enroll Now' : 'Start Your Training'}<ArrowRight aria-hidden="true" className="h-4 w-4" /></a>
                <span className="text-sm text-slate-200">OJT training $399 · One-time fee</span>
              </div>
            </div>
            <aside aria-labelledby="at-a-glance" className="rounded-3xl border border-white/20 bg-white/5 p-6 sm:p-8">
              <h2 id="at-a-glance" className="flex items-center gap-2 text-xl font-bold"><Clock3 aria-hidden="true" className="h-5 w-5 text-gold-300" />At a glance</h2>
              <dl className="mt-6 space-y-5 text-sm leading-6">
                {[
                  ['Format', 'Self-paced coursework alongside supervised on-the-job practice. Requirements depend on the assigned job and sponsoring program.'],
                  ['Course access', 'All published OJT courses after verified payment'],
                  ['Cost', 'OJT training $399 · One-time fee'],
                  ['For', 'Construction workers, apprentices, and learners developing job-specific competencies with their assigned foreman.'],
                  ['Enrollment', 'Checkout opens after course content and payment setup are ready'],
                ].map(([label, detail]) => <div key={label}><dt className="font-bold text-gold-300">{label}</dt><dd className="mt-1 text-slate-200">{detail}</dd></div>)}
              </dl>
              <a href="#enrollment-form" className={`${primaryButton} mt-7 w-full`}>Start Your Training</a>
            </aside>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-12 px-5 py-12 sm:space-y-16 sm:px-8 sm:py-16">
          <section id="learn" aria-labelledby="learn-heading">
            <p className="text-sm font-bold uppercase tracking-widest text-gold-800">Build your foundation</p>
            <h2 id="learn-heading" className="mt-2 text-3xl font-bold">What you’ll learn</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{subjects.map((subject, index) => <li key={subject} className="rounded-2xl border border-slate-200 bg-white p-6"><span className="text-sm font-bold text-gold-800">0{index + 1}</span><h3 className="mt-3 text-lg font-bold">{subject}</h3></li>)}</ul>
          </section>

          <section aria-labelledby="receive-heading" className="rounded-3xl bg-white p-6 sm:p-8">
            <h2 id="receive-heading" className="text-3xl font-bold">What you’ll receive</h2>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2">{credentials.map((credential) => <li key={credential} className="flex gap-3 text-base leading-7"><CheckCircle2 aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-gold-800" /><span>{credential}</span></li>)}</ul>
            <p className="mt-6 border-t border-slate-200 pt-5 text-sm leading-6 text-slate-600">Course access does not certify competence or issue an OSHA card. Practical competency and agency requirements still require authorized review.</p>
          </section>

          <section aria-labelledby="about-heading" className="max-w-4xl">
            <h2 id="about-heading" className="text-3xl font-bold">About the program</h2>
            <p className="mt-5 text-lg leading-8 text-slate-600">PulseOS organizes construction OJT around job competencies: safe work practices, hands-on job skills, quality, work planning, crew leadership, and professional conduct. Training requirements vary by job title and the work being performed. Course completion alone is not proof of competence; supervisors review actual field evidence and applicable requirements.</p>
          </section>

          <section aria-labelledby="ojt-practice-heading">
            <h2 id="ojt-practice-heading" className="text-3xl font-bold">How effective OJT works</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-3">{[
              ['Prepare for the task', 'Review the work steps, site hazards, required protective equipment, and limits of your authorization with your foreman before starting. Stop and ask when instructions or conditions are unclear.'],
              ['Watch, explain, then practice', 'Observe an authorized worker demonstrate the task. Explain the key steps and precautions back to your supervisor, then practice under the level of supervision the task requires.'],
              ['Review evidence and repeat', 'Ask for feedback on safety, accuracy, and work quality. Record what you practiced and what needs improvement. Repeat under supervision until the required performance can be demonstrated.'],
            ].map(([title, detail]) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 leading-7 text-slate-600">{detail}</p></article>)}</div>
          </section>
          <section aria-labelledby="ojt-evidence-heading" className="rounded-3xl bg-white p-6 sm:p-8">
            <h2 id="ojt-evidence-heading" className="text-3xl font-bold">What to record after supervised practice</h2>
            <ul className="mt-5 list-disc space-y-3 pl-6 leading-7 text-slate-600">
              <li>The date, job task, work conditions, and time spent practicing.</li>
              <li>The competency practiced and the precautions followed.</li>
              <li>What the foreman observed, feedback received, and the next practice goal.</li>
              <li>Any program-required evidence, retained only through approved reporting procedures.</li>
            </ul>
            <p className="mt-5 text-sm leading-6 text-slate-600">A training record is evidence of activity, not automatic qualification. Follow site rules, required authorizations, and the sponsoring program’s review requirements.</p>
          </section>

          <TrainingPricing />

          <section id="enroll" aria-labelledby="enroll-heading">
            <h2 id="enroll-heading" className="text-3xl font-bold">How to enroll</h2>
            <p className="mt-4 text-lg text-slate-600">Start with the enrollment request form below; no account or payment is needed. For paid course access, create an OJT learner account. Checkout remains closed until real courses and payment configuration are ready.</p>
            <p className="mt-4 text-base leading-7">For enrollment information, email <a href="mailto:james@datapulsesocial.com?subject=Construction%20Workforce%20Readiness%20enrollment" className="font-semibold underline underline-offset-4">james@datapulsesocial.com</a> or call <a href="tel:+18508309910" className="font-semibold underline underline-offset-4">850-830-9910</a>.</p>
            <p className="mt-6"><a className={primaryButton} href="#enrollment-form">Open enrollment form</a></p>
            <ol className="mt-7 space-y-5">{enrollmentSteps.map((step, index) => <li key={step} className="flex items-center gap-4"><span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-950 text-sm font-bold text-gold-300">{index + 1}</span><span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base leading-7">{step}{index === 0 && <a href="/ojt-learning" className="font-bold underline underline-offset-4">Open OJT enrollment</a>}</span></li>)}</ol>
            <p className="mt-6"><a className={primaryButton} href="/ojt-learning">Open OJT enrollment &amp; courses</a></p>
            <PublicEnrollmentForm />
          </section>
        </div>
      </main>

      <ProgramFooter />
    </div>
  );
}

export function ProgramHeader({ sectionBase = '' }: { sectionBase?: string }) {
  return (
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-5 sm:px-8">
          <a href="/" aria-label="PulseOS home" className="flex items-center gap-3 text-xl font-extrabold tracking-tight">
            <span className="rounded-xl bg-navy-950 p-2 text-gold-400"><HardHat aria-hidden="true" className="h-6 w-6" /></span>
            PulseOS
          </a>
          <nav aria-label="Main navigation" className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
            {navigation.map(([label, id]) => <a key={id} href={`${sectionBase}#${id}`} className="underline-offset-4 hover:underline">{label}</a>)}
          </nav>
        </div>
      </header>
  );
}

export function ProgramFooter({ sectionBase = '' }: { sectionBase?: string }) {
  return (
      <footer id="contact" className="bg-navy-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">Contact PulseOS</h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-slate-200">Questions about OJT enrollment, supervised practice, job competencies, or foreman review? Get in touch.</p>
            <address className="mt-5 space-y-3 text-sm not-italic leading-6 text-slate-200">
              <p><a href="tel:+18508309910" className="underline underline-offset-4">850-830-9910</a></p>
              <p><a href="mailto:james@datapulsesocial.com" className="break-words underline underline-offset-4">james@datapulsesocial.com</a></p>
              <p>28839 Midnight Star Loop<br />Wesley Chapel, FL 33543</p>
            </address>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap content-start gap-x-6 gap-y-4 text-sm">
            <a href="/" className="underline underline-offset-4">Home</a>
            {navigation.map(([label, id]) => <a key={id} href={`${sectionBase}#${id}`} className="underline underline-offset-4">{label}</a>)}
            <a href={programUrl} className="basis-full underline underline-offset-4">OJT Training</a>
            <a href="/ojt-learning" className="underline underline-offset-4">OJT courses &amp; enrollment</a>
            <a href="/role-builder" className="underline underline-offset-4">Job Competencies</a>
            <a href="/ojt-compliance" className="underline underline-offset-4">OJT &amp; Compliance</a>
            <a href="/competency-library" className="underline underline-offset-4">Competency Library</a>
          </nav>
        </div>
      </footer>
  );
}
