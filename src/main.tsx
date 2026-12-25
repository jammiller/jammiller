import { StrictMode } from 'react';
import { PulseOSAuthProvider } from './components/pulseos/usePulseOSAuth';
import { createRoot } from 'react-dom/client';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { WorkforceMode } from './components/pulseos/WorkforceMode';
import { PulseOS } from './components/PulseOS';
import { LearningIntelligence } from './components/pulseos/LearningIntelligence';
import { PulseOSLanding } from './components/pulseos/PulseOSLanding';
import { ForemanPortal } from './components/pulseos/ForemanPortal';
import { ProspectIntelligence } from './components/pis/ProspectIntelligence';
import { VoltEcho } from './components/VoltEcho';
import App from './App.tsx';
import { DataPulseSite } from './components/DataPulseSite';
import './index.css';

const hostname = window.location.hostname.toLowerCase();
const isPulseOS = document.documentElement.dataset.app === 'pulseos' || hostname === 'pulseosplatform.com' || hostname === 'www.pulseosplatform.com' || hostname.startsWith('pulse-os-') || hostname === 'pulse-os-datapulse-social.vercel.app';
const isDataPulseSocial = hostname === 'datapulsesocial.com' || hostname === 'www.datapulsesocial.com' || new URLSearchParams(window.location.search).get('app') === 'datapulse';
const isPasswordRecovery = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
  || new URLSearchParams(window.location.search).get('type') === 'recovery';
const pathname = window.location.pathname.replace(/\/$/, '') || '/';
const isForemanRoute = pathname === '/foreman';
const isWorkforceRoute = pathname === '/workforce';
const isPulseOSLanding = isPulseOS && pathname === '/' && !isPasswordRecovery;
const courseBuilderView = pathname === '/course-builder/assessments' ? 'assessments'
  : pathname === '/course-builder/analytics' ? 'analytics'
    : pathname === '/course-builder' ? 'workforce'
      : null;
const isVoltEchoHost = hostname === 'voltecho.app' || hostname === 'www.voltecho.app';
const isPISPreview = pathname === '/pis' && (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.vercel.app'));
const isTremonixHost = hostname === 'tremonix.com' || hostname === 'www.tremonix.com';
const isPISRoute = (isTremonixHost && pathname === '/pis') || isPISPreview;
const isLearningIntelligenceRoute = pathname === '/learning-intelligence' || pathname.startsWith('/learning-intelligence/');
const learningTool = pathname === '/learning-intelligence/lvi' ? 'lvi' : 'overview';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPulseOS ? <WorkforceMode /> : isDataPulseSocial ? <DataPulseSite /> : <App />}
    <SpeedInsights />
  </StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    if (isPulseOS) {
      void (async () => {
        const registrations = await navigator.serviceWorker.getRegistrations();
        const wasControlled = Boolean(navigator.serviceWorker.controller);
        await Promise.all(registrations.map((registration) => registration.unregister()));
        await Promise.all((await caches.keys()).map((key) => caches.delete(key)));

        if (wasControlled || registrations.length > 0) window.location.reload();
      })();
      return;
    }

    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
