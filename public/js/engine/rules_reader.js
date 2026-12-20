// Rules reader: a deterministic reading made only of exact patterns
// (numbers with units, money, dates, named platforms and features, "I will send the photos").
// Used for rules-only mode (nothing leaves the browser) and as a stand-in second reading
// when one AI reader is down.

import { isBidder } from './lexicon.js';

const PAGE_NAMES = 'home|homepage|about(?: us)?|contact(?: us)?|services?|gallery|menu|blog|shop|products?|portfolio|faq|testimonials|pricing|team|careers|booking|events|courses|reviews|privacy policy|terms';

const FEATURES = [
  'contact form', 'enquiry form', 'inquiry form', 'booking', 'appointment booking', 'online booking', 'table booking', 'reservations?',
  'payment gateway', 'online payments?', 'upi payments?', 'razorpay', 'paytm', 'stripe', 'paypal', 'cash on delivery',
  'online order(?:ing|s)?', 'add to cart', 'cart', 'checkout', 'order tracking', 'track (?:their |your )?orders?',
  'login', 'sign ?up', 'user accounts?', 'customer accounts?', 'admin panel', 'admin dashboard', 'dashboard',
  'blog', 'photo gallery', 'image gallery', 'live chat', 'chatbot', 'whatsapp (?:button|chat|integration)', 'google maps?', 'location map',
  'search', 'filters?', 'product catalog(?:ue)?', 'inventory', 'invoices?', 'invoice generation', 'newsletter', 'email notifications?',
  'push notifications?', 'sms notifications?', 'reviews and ratings', 'ratings', 'multi[- ]?language', 'multilingual', 'hindi version',
  'seo', 'google analytics', 'analytics', 'social media links', 'instagram feed', 'reports?', 'export to excel', 'pdf download',
  'otp login', 'coupons?', 'discount codes?', 'wishlist', 'subscriptions?', 'membership', 'video calls?', 'file upload', 'calendar',
];
const PLATFORMS = 'wordpress|woocommerce|shopify|wix|webflow|squarespace|magento|opencart|react|next\\.?js|angular|vue|laravel|php|django|node\\.?js|mern|flutter|react native|kotlin|swift|android|ios|iphone|firebase|supabase|figma|canva|framer|bubble|html|css';

const NEGATED = /\b(?:no|not|don'?t|doesn'?t|never|without|except|instead of|nahi|nahin|mat)\b[^.,;!?\n]{0,25}$/i;

const RULES = [
  // pages
  { slot: 'pages', re: /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*(?:-|to)\s*(\d{1,2}))?\s*(pages?|screens?|sections?)\b/gi, value: (m) => `${m[1]}${m[2] ? '-' + m[2] : ''} ${m[3].toLowerCase()}` },
  { slot: 'pages', re: new RegExp(`\\b(${PAGE_NAMES})(?:\\s+page)?\\s*(?:,|and|&)\\s*(${PAGE_NAMES})(?:(?:\\s*(?:,|and|&)\\s*(?:${PAGE_NAMES}))*)(?:\\s+pages?)?`, 'gi'), value: (m) => m[0].replace(/\s+/g, ' ') },
  // money
  { slot: 'budget', re: /(?:₹|rs\.?|inr|\$|usd)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|lakh|lakhs|l|lac)?(?:\s?(?:-|to)\s?(?:₹|rs\.?|inr|\$)?\s?\d[\d,]*(?:\.\d+)?\s?(?:k|lakh|lakhs|l|lac)?)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:k|lakh|lakhs|lac)?\s?(?:rupees|rs|inr|usd|dollars)\b|\bbudget\s*(?:is|of|:|-)?\s*(?:around\s)?\d[\d,]*(?:\.\d+)?\s?(?:k|lakh|lakhs|l|lac)?\b/gi, value: (m) => m[0] },
  // dates and durations
  { slot: 'deadline', re: /\b(?:by|before|on|till|until|deadline(?:\s*(?:is|:|-))?)\s+(\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?|\d{1,2}[\/.]\d{1,2}(?:[\/.]\d{2,4})?)/gi, value: (m) => m[0] },
  { slot: 'deadline', re: /\b(?:within|in|under|less than)\s+(\d{1,2}|one|two|three|four|a)\s+(days?|weeks?|months?)\b/gi, value: (m) => m[0] },
  // revisions
  { slot: 'revisions', re: /\b(\d{1,2}|one|two|three|four|five|unlimited)\s+(?:rounds? of\s+)?(?:revisions?|changes|iterations?|corrections?)\b/gi, value: (m) => m[0] },
  // payment
  { slot: 'payment', re: /\b\d{1,3}\s?%\s?(?:advance|upfront|up front|before|after|on delivery|on completion|at start|now)[^.,;\n]{0,30}|\b(?:advance payment|milestone[- ]based|in milestones|per milestone|after (?:completion|delivery)|on delivery)\b/gi, value: (m) => m[0] },
  // content: who supplies it
  { slot: 'content', re: /\b(?:i|we)(?:'ll| will| can| shall)?\s+(?:send|provide|give|share|supply)\s+(?:you\s+)?(?:all\s+)?(?:the\s+)?(?:content|text|photos?|images?|pictures?|logo|product (?:details|data|photos)|details|menu)(?:\s+(?:and|&)\s+(?:the\s+)?(?:content|text|photos?|images?|pictures?|logo))?\b/gi, value: (m) => `client provides ${m[0].replace(/^.*?(?:send|provide|give|share|supply)\s+(?:you\s+)?(?:all\s+)?(?:the\s+)?/i, '')}` },
  { slot: 'content', re: /\byou\s+(?:will\s+|have to\s+|need to\s+|should\s+)?(?:write|create|arrange|source|provide)\s+(?:the\s+)?(?:all\s+)?(?:content|text|copy|photos?|images?)\b/gi, value: (m) => `freelancer provides ${m[0].replace(/^.*?(?:write|create|arrange|source|provide)\s+(?:the\s+)?(?:all\s+)?/i, '')}` },
  // handover
  { slot: 'handover', re: /\b(?:i|we)\s+(?:already\s+)?(?:have|own|bought|purchased)\s+(?:a\s+|the\s+)?(?:domain|hosting)(?:\s+(?:and|&)\s+(?:hosting|domain))?\b|\b(?:domain|hosting)\s+(?:is\s+)?(?:already\s+)?(?:bought|purchased|ready|available|taken)\b/gi, value: (m) => `client has ${/hosting/i.test(m[0]) && /domain/i.test(m[0]) ? 'domain and hosting' : /hosting/i.test(m[0]) ? 'hosting' : 'domain'}` },
  // support
  { slot: 'support', re: /\b(?:\d{1,2}|one|two|three|six|twelve)\s+months?\s+(?:of\s+)?(?:free\s+)?(?:support|maintenance)\b|\b(?:support|maintenance)\s+for\s+(?:\d{1,2}|one|two|three|six|twelve)\s+months?\b/gi, value: (m) => m[0] },
  // platform
  { slot: 'platform', re: new RegExp(`\\b(?:${PLATFORMS})\\b`, 'gi'), value: (m) => m[0], skipIf: /\b(?:existing|old|current|previous|migrat\w*|from|move from|switch from)\s+(?:\w+\s+){0,2}$/i },
  // features
  { slot: 'features', re: new RegExp(`\\b(?:${FEATURES.join('|')})\\b`, 'gi'), value: (m) => m[0].toLowerCase() },
];

/**
 * @param {string} text masked text
 * @param {(s: number, e: number) => boolean} accept client-line filter
 * @returns {{is_project_request: boolean, project_type: string, points: {slot: string, value: string, quote: string, start: number, end: number}[]}}
 */
export function rulesRead(text, accept = () => true) {
  const points = [];
  const taken = []; // avoid two rules claiming the same span
  for (const r of RULES) {
    r.re.lastIndex = 0;
    let m;
    while ((m = r.re.exec(text))) {
      if (!m[0].trim()) { r.re.lastIndex++; continue; }
      const s = m.index, e = m.index + m[0].length;
      if (!accept(s, e)) continue;
      if (r.skipIf && r.skipIf.test(text.slice(Math.max(0, s - 40), s))) continue;
      // "no login", "do not use WordPress", "we will not pay": a negated pattern is never a requirement
      if (NEGATED.test(text.slice(Math.max(0, s - 30), s))) continue;
      if (taken.some(([a, b, slot]) => slot === r.slot && s < b && e > a)) continue;
      // sentence around the match: bidder requirements are not scope
      const sentStart = Math.max(text.lastIndexOf('.', s), text.lastIndexOf('\n', s)) + 1;
      let sentEnd = text.slice(e).search(/[.\n]/);
      sentEnd = sentEnd === -1 ? text.length : e + sentEnd;
      const sentence = text.slice(sentStart, sentEnd);
      const slot = isBidder(sentence) && r.slot !== 'budget' ? 'bidder' : r.slot;
      taken.push([s, e, r.slot]);
      points.push({ slot, value: r.value(m), quote: m[0], start: s, end: e });
    }
  }
  return { is_project_request: true, project_type: 'other', points };
}
