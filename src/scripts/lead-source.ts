// Remembers where a visitor first came from, so the Membrain enquiry form can record it.
// Does nothing until the field IDs below are filled in.

// IDs of the hidden contact fields in Membrain. Keep these the same as membrain_source_fields on the Arrow site.
const fields: Record<string, string> = {
  source: 'd5e8e4f2-fc91-43fb-b895-117e24374fa9',
  medium: '618bfd05-f6ff-4b16-8c70-21d13713b9e8',
  campaign: '8038db75-985f-442b-87e5-c4a9d711b60d',
  landing_page: '9eb5cb36-8578-4fba-92a8-da2ae0342167',
  analytics_id: '26c10731-e9f8-4a7c-b2ff-732a7477ca8e',
};

const enabled = Object.values(fields).some(Boolean);
const storeKey = 'lead_source';
const maxAge = 90 * 24 * 60 * 60 * 1000;
const clean = (value: string | null) => (value || '').slice(0, 150);
const bareHost = (host: string) => host.replace(/^www\./, '');

let source: Record<string, string | number> = {};

export function rememberSource() {
  if (!enabled) return;
  const now = Date.now();
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) || 'null');
    if (saved && now - saved.time < maxAge) {
      source = saved;
      return;
    }
  } catch {
    // Storage is blocked or unreadable, so work out the source again.
  }

  const query = new URLSearchParams(location.search);
  let referrer = '';
  try {
    referrer = document.referrer ? bareHost(new URL(document.referrer).hostname) : '';
  } catch {
    // Ignore a referrer that is not a web address.
  }
  if (referrer === bareHost(location.hostname)) referrer = '';
  const isSearch = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo)\./.test(referrer);
  const paid = query.get('gclid') ? 'google' : '';

  source = {
    time: now,
    source: clean(query.get('utm_source') || paid || referrer || 'direct'),
    medium: clean(query.get('utm_medium') || (paid ? 'cpc' : isSearch ? 'organic' : referrer ? 'referral' : 'none')),
    campaign: clean(query.get('utm_campaign')),
    landing_page: clean(location.pathname),
  };
  try {
    localStorage.setItem(storeKey, JSON.stringify(source));
  } catch {
    // Without storage the source still applies to this visit.
  }
}

// Google Analytics' anonymous visitor ID, so a won deal can later be matched to the first visit.
function analyticsId() {
  return document.cookie.match(/(?:^|; )_ga=GA\d+\.\d+\.(\d+\.\d+)/)?.[1] || '';
}

export function leadSourceFields() {
  const values: Record<string, string | number> = { ...source, analytics_id: analyticsId() };
  const result: Record<string, string> = {};
  for (const [key, id] of Object.entries(fields)) {
    if (id && values[key]) result[`Person.CustomField${id}`] = String(values[key]);
  }
  return result;
}

// The visitor ID appears once the Google tag has loaded, so wait for it, but never longer than 2 seconds.
export async function leadSourceReady() {
  for (let i = 0; i < 20 && fields.analytics_id && !analyticsId(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
