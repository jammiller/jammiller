import { useState } from 'react';
import {
  ArrowRight, BarChart3, Check, ChevronDown, Compass, LineChart,
  LockKeyhole, Menu, ShieldCheck, Target, Users, X,
} from 'lucide-react';

const contactEmail = 'info@datapulsesocial.com';
const contactHref = `mailto:${contactEmail}?subject=${encodeURIComponent('DataPulse Social | Marketing Performance Audit')}`;
const insiderCheckoutUrl = 'https://buy.stripe.com/fZu14oe699z41dj8dAe3e08';

const services = [
  {
    number: '01',
    icon: BarChart3,
    name: 'Marketing Performance Audit',
    price: '$297',
    cadence: 'one-time',
    intro: 'Find the gaps between your marketing activity and the business results you want.',
    includes: ['Review of up to two social platforms', 'Website messaging and conversion-path review', 'Five prioritized opportunities', 'A practical 30-day action roadmap', '30-minute strategy review'],
    note: 'Delivered within five business days after the required information is received.',
  },
  {
    number: '02',
    icon: Compass,
    name: 'Marketing Strategy Sprint',
    price: '$750',
    cadence: 'one-time',
    intro: 'Turn scattered marketing activity into a focused, measurable 90-day direction.',
    includes: ['Audience and positioning strategy', 'Channel priorities and content pillars', 'Customer journey and lead-generation strategy', '90-day roadmap and KPI framework', 'Strategy presentation and review'],
    note: 'A defined strategy engagement. Your team owns implementation.',
    featured: true,
  },
  {
    number: '03',
    icon: LineChart,
    name: 'Monthly Strategy Advisory',
    price: '$299',
    cadence: 'per month',
    intro: 'Keep decisions grounded in performance, not guesswork.',
    includes: ['Monthly marketing performance review', 'One strategy consultation each month', 'KPI and measurement review', 'Prioritized recommendations', 'Next-month action plan'],
    note: 'Ongoing strategic guidance. No daily account management.',
  },
];

const faqs = [
  ['Do you manage social media accounts?', 'No. DataPulse Social is strategy-only. We assess performance, clarify priorities, and provide a plan your team or implementation partner can execute.'],
  ['Do you guarantee leads or revenue?', 'No responsible strategy can guarantee a business outcome. We focus on clearer decisions, measurable activity, and practical improvements to your marketing system.'],
  ['What information do you use?', 'We work from information you choose to share and performance metrics available through your own channels. We do not rely on scraping, bought personal data, or invasive tracking.'],
  ['Who is a good fit?', 'Growing businesses that are active in marketing but want a clearer connection between audience attention, qualified inquiries, and measurable business outcomes.'],
];

export function DataPulseSite() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const closeMenu = () => setMenuOpen(false);
  const nav = [['Approach', '#approach'], ['Services', '#services'], ['Privacy', '#intelligence'], ['About', '#about'], ['FAQs', '#faqs']];

  return (
    <div className="min-h-screen bg-white text-navy-900">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-navy-950/95 text-white backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-3" aria-label="DataPulse Social home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/40 bg-gold-500 text-navy-950"><LineChart className="h-5 w-5" /></span>
            <span><span className="block text-sm font-extrabold tracking-[0.12em]">DATAPULSE SOCIAL</span><span className="mt-0.5 block text-[9px] font-semibold tracking-[0.2em] text-slate-400">INTELLIGENCE. STRATEGY. GROWTH.</span></span>
          </a>
          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
            {nav.map(([label, href]) => <a key={href} href={href} className="text-sm text-slate-300 transition hover:text-gold-300">{label}</a>)}
            <a href="#services" className="rounded-lg bg-gold-500 px-4 py-2.5 text-sm font-bold text-navy-950 transition hover:bg-gold-400">Explore Services</a>
          </nav>
          <button onClick={() => setMenuOpen(!menuOpen)} className="rounded-lg p-2 text-slate-200 hover:bg-white/10 md:hidden" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && <nav className="border-t border-white/10 px-4 py-3 md:hidden" aria-label="Mobile navigation"><div className="mx-auto flex max-w-7xl flex-col gap-1">{nav.map(([label, href]) => <a key={href} href={href} onClick={closeMenu} className="rounded-lg px-3 py-3 text-sm text-slate-200 hover:bg-white/10">{label}</a>)}<a href="#services" onClick={closeMenu} className="mt-2 rounded-lg bg-gold-500 px-3 py-3 text-center text-sm font-bold text-navy-950">Explore Services</a></div></nav>}
      </header>

      <main id="top">
        <section className="blueprint-overlay relative overflow-hidden bg-navy-950 text-white">
          <div className="pointer-events-none absolute -right-24 -top-28 h-[520px] w-[520px] rounded-full border border-cyan-300/10" />
          <div className="pointer-events-none absolute -right-8 -top-12 h-[360px] w-[360px] rounded-full border border-gold-400/15" />
          <div className="relative z-10 mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:px-8">
            <div>
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> Precision-driven social strategy</p>
              <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">Stop guessing.<br /><span className="text-gold-400">Start measuring</span> what drives growth.</h1>
              <p className="mt-7 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">DataPulse Social helps growing businesses identify marketing performance gaps, strengthen customer acquisition, and make better decisions through privacy-conscious audience intelligence.</p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <a href="#services" className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-6 py-3.5 text-sm font-bold text-navy-950 transition hover:-translate-y-0.5 hover:bg-gold-400">Get Your Marketing Performance Audit <ArrowRight className="h-4 w-4" /></a>
                <a href="#approach" className="inline-flex items-center justify-center rounded-xl border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-cyan-200 hover:text-cyan-100">See How It Works</a>
              </div>
              <p className="mt-5 text-xs text-slate-400">Independent strategy and measurement guidance. No long-term contract required.</p>
            </div>
            <div className="relative rounded-3xl border border-white/15 bg-white/[0.06] p-6 shadow-2xl backdrop-blur sm:p-8">
              <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-300">The performance picture</p><span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">Clarity over noise</span></div>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {[
                  ['01', 'Reach', 'Are the right people seeing you?'],
                  ['02', 'Engagement', 'Is your message resonating?'],
                  ['03', 'Leads', 'Are interactions becoming inquiries?'],
                  ['04', 'Conversions', 'What is moving business forward?'],
                ].map(([n, title, desc]) => <div key={n} className="rounded-2xl border border-white/10 bg-navy-900/70 p-4"><span className="text-xs font-bold text-cyan-300">{n}</span><p className="mt-3 text-lg font-bold">{title}</p><p className="mt-1 text-xs leading-relaxed text-slate-400">{desc}</p></div>)}
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-gold-500/10 p-4"><ShieldCheck className="h-6 w-6 shrink-0 text-gold-300" /><p className="text-sm leading-relaxed text-slate-200">Measure the signals your own channels provide. Make the next decision with purpose.</p></div>
            </div>
          </div>
        </section>

        <section className="border-b border-slate-100 bg-white py-7"><div className="mx-auto grid max-w-6xl gap-5 px-4 text-center sm:grid-cols-3 sm:px-6 lg:px-8">{[['Clarity', 'Know what is working'], ['Focus', 'Prioritize what matters'], ['Measurement', 'Connect activity to outcomes']].map(([head, sub]) => <div key={head}><p className="text-sm font-extrabold tracking-wide text-navy-900">{head}</p><p className="mt-1 text-xs text-slate-500">{sub}</p></div>)}</div></section>

        <section id="approach" className="bg-softgray py-20 sm:py-24"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-700">A clearer way forward</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Turn marketing activity into better business decisions.</h2><p className="mt-5 leading-relaxed text-slate-600">More content is not automatically more growth. We help you understand the audience, message, channels, and conversion path behind your results.</p></div>
          <div className="mt-12 grid gap-5 md:grid-cols-4">{[
            { icon: Compass, title: 'Assess', copy: 'Review your current presence, positioning, and performance signals.' },
            { icon: Users, title: 'Identify', copy: 'Clarify the audience you want to reach and the needs you can serve.' },
            { icon: Target, title: 'Prioritize', copy: 'Choose the highest-value strategic moves for your next stage.' },
            { icon: LineChart, title: 'Measure', copy: 'Define meaningful KPIs and a practical review rhythm.' },
          ].map(({ icon: StepIcon, title, copy }, i) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><span className="text-xs font-bold text-gold-700">0{i + 1}</span><StepIcon className="mt-5 h-7 w-7 text-navy-800" /><h3 className="mt-5 text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{copy}</p></article>)}</div>
        </div></section>

        <section id="services" className="bg-white py-20 sm:py-24"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-700">Focused services</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Strategy that gives your next move a reason.</h2><p className="mt-4 leading-relaxed text-slate-600">Start with a focused audit, build a complete plan, or keep your strategy sharp month after month.</p></div>
          <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">{services.map((service) => <article key={service.name} className={`relative flex flex-col rounded-3xl border p-7 shadow-sm sm:p-8 ${service.featured ? 'border-gold-400 bg-navy-950 text-white shadow-xl lg:-translate-y-2' : 'border-slate-200 bg-white'}`}>
            {service.featured && <span className="absolute -top-3 left-7 rounded-full bg-gold-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-navy-950">Best next step</span>}
            <div className="flex items-center justify-between"><service.icon className={`h-7 w-7 ${service.featured ? 'text-gold-300' : 'text-gold-700'}`} /><span className={`text-xs font-bold ${service.featured ? 'text-slate-400' : 'text-slate-500'}`}>{service.number}</span></div>
            <h3 className="mt-6 text-xl font-extrabold">{service.name}</h3><p className={`mt-3 min-h-[72px] text-sm leading-relaxed ${service.featured ? 'text-slate-300' : 'text-slate-600'}`}>{service.intro}</p>
            <p className="mt-6 text-4xl font-extrabold tracking-tight">{service.price}<span className={`ml-2 text-xs font-semibold tracking-normal ${service.featured ? 'text-slate-400' : 'text-slate-500'}`}>{service.cadence}</span></p>
            <div className={`my-6 h-px ${service.featured ? 'bg-white/15' : 'bg-slate-100'}`} />
            <ul className="flex-1 space-y-3">{service.includes.map((item) => <li key={item} className="flex gap-2.5 text-sm"><Check className={`mt-0.5 h-4 w-4 shrink-0 ${service.featured ? 'text-gold-300' : 'text-emerald-600'}`} /><span className={service.featured ? 'text-slate-200' : 'text-slate-700'}>{item}</span></li>)}</ul>
            <p className={`mt-6 text-xs leading-relaxed ${service.featured ? 'text-slate-400' : 'text-slate-500'}`}>{service.note}</p>
            <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(`DataPulse Social | ${service.name}`)}`} className={`mt-7 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${service.featured ? 'bg-gold-500 text-navy-950 hover:bg-gold-400' : 'bg-navy-950 text-white hover:bg-navy-800'}`}>Ask about this service <ArrowRight className="h-4 w-4" /></a>
          </article>)}</div>
          <p className="mt-7 text-center text-xs text-slate-500">Introductory pricing while the service offers are being validated. All engagements are strategy-only; implementation is not included.</p>
        </div></section>

        <section id="intelligence" className="blueprint-overlay bg-navy-950 py-20 text-white sm:py-24"><div className="relative z-10 mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-200">Trust is a competitive advantage</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Audience intelligence without the surveillance playbook.</h2><p className="mt-5 leading-relaxed text-slate-300">Useful marketing insight does not require invasive tracking. DataPulse Social emphasizes consent-first practices, first-party information, and honest measurement from the channels and systems your business controls.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">{[
            { icon: LockKeyhole, title: 'Privacy-conscious', copy: 'Respectful insight built around consent and appropriate data use.' },
            { icon: ShieldCheck, title: 'First-party focused', copy: 'Use information your business collects directly and responsibly.' },
            { icon: LineChart, title: 'Measurable', copy: 'Track reach, engagement, leads, and conversions with clear definitions.' },
            { icon: Users, title: 'Human-centered', copy: 'Understand audience needs without scraping or buying personal data.' },
          ].map(({ icon: ValueIcon, title, copy }) => <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5"><ValueIcon className="h-6 w-6 text-cyan-200" /><h3 className="mt-4 font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-400">{copy}</p></div>)}</div>
        </div></section>

        <section id="about" className="bg-softgray py-20 sm:py-24"><div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-700">About DataPulse Social</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Precision-driven social strategy for modern brands.</h2><p className="mx-auto mt-5 max-w-3xl text-lg leading-relaxed text-slate-600">We believe strong marketing starts with better questions, useful evidence, and a clear plan. Our role is to help business owners see what their marketing is telling them, decide what deserves attention, and measure progress with integrity.</p><div className="mt-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Strategy and insight, not outsourced account management</div></div></section>

        <section id="faqs" className="bg-white py-20 sm:py-24"><div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8"><div className="text-center"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-700">Good to know</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Frequently asked questions.</h2></div><div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">{faqs.map(([question, answer], i) => <div key={question} className="py-5"><button className="flex w-full items-center justify-between gap-4 text-left font-bold text-navy-900" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>{question}<ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} /></button>{openFaq === i && <p className="max-w-2xl pt-4 text-sm leading-relaxed text-slate-600">{answer}</p>}</div>)}</div></div></section>

        <section id="contact" className="blueprint-overlay bg-navy-950 py-20 text-white sm:py-24"><div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-300">Make your next move count</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">Ready to see what your marketing is really doing?</h2><p className="mx-auto mt-5 max-w-2xl leading-relaxed text-slate-300">Start with a focused conversation about your goals, current channels, and the decisions you need to make.</p><a href={contactHref} className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-7 py-4 text-sm font-extrabold text-navy-950 transition hover:-translate-y-0.5 hover:bg-gold-400">Start a Conversation <ArrowRight className="h-4 w-4" /></a><p className="mt-4 text-xs text-slate-400">{contactEmail}</p></div></section>
      </main>

      <footer className="bg-[#050b16] px-4 py-9 text-slate-400 sm:px-6 lg:px-8"><div className="mx-auto flex max-w-7xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-extrabold tracking-[0.12em] text-white">DATAPULSE SOCIAL</p><p className="mt-1 text-xs">Precision-Driven Social Strategy for Modern Brands.</p></div><div className="flex flex-wrap gap-x-5 gap-y-2 text-xs"><a href="#services" className="hover:text-white">Services</a><a href="#intelligence" className="hover:text-white">Privacy</a><a href="#faqs" className="hover:text-white">FAQs</a><a href={`mailto:${contactEmail}`} className="hover:text-white">Contact</a><a href={insiderCheckoutUrl} target="_blank" rel="noopener noreferrer" className="hover:text-gold-300">Insider Membership</a></div><p className="text-xs">© {new Date().getFullYear()} DataPulse Social.</p></div></footer>
    </div>
  );
}
