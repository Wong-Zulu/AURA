import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {OrgUnitAdminApp} from './components/OrgUnitAdminApp.tsx';
import './index.css';

// Demo Key Tier 1 Quota Defense: catch auth failures and OverQuotaMapError map tile limits
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
const isChwRoute = pathname === '/chw' || pathname.startsWith('/chw/');
const isFacilityRoute = pathname === '/facility' || pathname.startsWith('/facility/');

if (!isAdminRoute && (isChwRoute || isFacilityRoute)) {
  const manifestHref = isChwRoute
    ? '/manifest-chw.webmanifest'
    : '/manifest-facility.webmanifest';
  let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    document.head.appendChild(manifestLink);
  }
  manifestLink.href = manifestHref;
  document.title = isChwRoute
    ? 'AURA CHW — Field Mobile App'
    : 'AURA — Kasakula RHC Dashboard';
  const appleTitleMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-title"]'
  );
  if (appleTitleMeta) {
    appleTitleMeta.content = isChwRoute ? 'AURA CHW' : 'AURA RHC';
  }
}

createRoot(document.getElementById('root')!).render(
  isAdminRoute ? <OrgUnitAdminApp /> : <App />
);
