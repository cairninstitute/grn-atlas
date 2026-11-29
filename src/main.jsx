import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import GeneNetworkExplorer from './GeneNetworkExplorer.jsx'
import { IS_STATIC_DEPLOYMENT } from './services/staticFallback.js'
import './styles/theme.css'

const BACKEND_REQUIRED = 'Published AN2, LHY, and TP53 network snapshots plus two CloneLab demonstrations are available here. Other gene searches and live analyses require the Darwin backend.';

if (IS_STATIC_DEPLOYMENT) {
  const browserFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url && /(^|\/)api\//.test(url)) {
      return new Response(JSON.stringify({ detail: BACKEND_REQUIRED }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return browserFetch(input, init);
  };
}

function StaticDemoBanner() {
  if (!IS_STATIC_DEPLOYMENT) return null;
  return <div className="static-demo-banner" role="status"><strong>Static Darwin demonstration</strong><span>{BACKEND_REQUIRED}</span></div>;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StaticDemoBanner />
    <GeneNetworkExplorer />
  </StrictMode>,
)
