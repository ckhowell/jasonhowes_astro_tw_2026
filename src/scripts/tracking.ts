// Site-wide event tracking for Google Analytics 4.
// The GA4 tag itself (G-6KTY18J9KM) is loaded in Layout.astro; this file only sends events.
// Listeners are attached once to `document`, so they keep working across Astro view transitions.

type Params = Record<string, string | number | undefined>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

// GA4 event name -> Meta Pixel standard event.
const metaEvents: Record<string, string> = {
  generate_lead: 'Lead',
  contact_click: 'Contact',
  booking_click: 'Schedule',
};

function send(eventName: string, params: Params = {}) {
  window.gtag?.('event', eventName, { ...params, page_path: location.pathname });
  const meta = metaEvents[eventName];
  if (meta) window.fbq?.('track', meta, { content_name: params.form_name ?? params.method ?? params.platform });
}

// Outbound destinations we care about, matched against the link's hostname and path.
const destinations: Array<{ test: (url: URL) => boolean; event: string; platform: string }> = [
  { test: (u) => /(^|\.)amazon\.|(^|\.)amzn\./.test(u.hostname), event: 'book_purchase_click', platform: 'Amazon' },
  { test: (u) => u.hostname === 'books.apple.com', event: 'audiobook_click', platform: 'Apple Books' },
  { test: (u) => u.hostname === 'play.google.com' && u.pathname.includes('/audiobooks/'), event: 'audiobook_click', platform: 'Google Play Books' },
  { test: (u) => u.hostname === 'open.spotify.com' && u.pathname.startsWith('/audiobook/'), event: 'audiobook_click', platform: 'Spotify' },
  { test: (u) => u.hostname === 'podcasts.apple.com', event: 'podcast_click', platform: 'Apple Podcasts' },
  { test: (u) => u.hostname === 'open.spotify.com', event: 'podcast_click', platform: 'Spotify' },
  { test: (u) => u.hostname.endsWith('buzzsprout.com'), event: 'podcast_click', platform: 'Buzzsprout' },
  { test: (u) => u.hostname.endsWith('membrain.com') && /\/meet\//i.test(u.pathname), event: 'booking_click', platform: 'Membrain' },
];

// Internal pages whose links count as key calls to action.
const ctaPaths = ['/engage-jason', '/work-with-jason', '/contact'];

function linkText(a: HTMLAnchorElement) {
  return (a.textContent || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 100);
}

function onClick(e: MouseEvent) {
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a) return;
  const href = a.getAttribute('href') || '';

  if (a.hasAttribute('download') || /\.pdf($|\?)/i.test(href)) {
    const fileName = decodeURIComponent(a.getAttribute('download') || href.split('/').pop() || 'unknown');
    send('download', { file_name: fileName, file_extension: fileName.split('.').pop()?.toLowerCase(), link_text: linkText(a) });
    return;
  }

  if (href.startsWith('mailto:')) return send('contact_click', { method: 'email', link_text: linkText(a) });
  if (href.startsWith('tel:')) return send('contact_click', { method: 'phone', link_text: linkText(a) });

  let url: URL;
  try {
    url = new URL(href, location.href);
  } catch {
    return;
  }

  if (url.origin !== location.origin) {
    const match = destinations.find((d) => d.test(url));
    if (match) send(match.event, { platform: match.platform, link_url: url.href, link_text: linkText(a) });
    return;
  }

  const path = url.pathname.replace(/\/$/, '');
  if (ctaPaths.includes(path) && path !== location.pathname.replace(/\/$/, '')) {
    send('cta_click', { destination: path, from_query: url.search || undefined, link_text: linkText(a) });
  }
}

// The forms redirect to these pages only after a successful submission,
// so a page view here is a reliable signal. Only the contact form counts as a lead;
// free resource requests get their own event (same name as on the Arrow site).
const successPages: Record<string, { event: string; form: string }> = {
  '/contact-success': { event: 'generate_lead', form: 'contact' },
  '/resources-success': { event: 'resource_request', form: 'resource-download' },
};

// The contact form is a Membrain iframe, which reports its height so the page can fit it.
function onMembrainMessage(e: MessageEvent) {
  if (e.origin !== 'https://arrowexec.membrain.com' || !e.data) return;
  const frame = document.querySelector<HTMLIFrameElement>('[data-membrain-form] iframe');
  if (!frame || frame.contentWindow !== e.source) return;
  if (e.data.command === 'FormSize' && e.data.height > 0) frame.style.height = `${e.data.height}px`;
}

function onPageLoad() {
  // Meta Pixel page view, sent here so view-transition navigations are counted too.
  window.fbq?.('track', 'PageView');
  const page = successPages[location.pathname.replace(/\/$/, '')];
  if (page) send(page.event, { form_name: page.form });
}

let initialised = false;
export function initTracking() {
  if (initialised) return;
  initialised = true;
  document.addEventListener('click', onClick, { capture: true });
  window.addEventListener('message', onMembrainMessage);
  // Fires on the first load and after every view-transition navigation.
  document.addEventListener('astro:page-load', onPageLoad);
}
