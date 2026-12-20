// Decision packs: the decisions a brief must settle for each project type,
// and the client question for each one.
// Question order comes from our dispute audit (60 first-hand stories, research/dispute_audit.md):
// weight = (2 x primary + secondary) / max, so revisions/approval = 1.00.

export const SLOT_LABEL = {
  project: 'Project', pages: 'Pages and sections', features: 'Features', deliverables: 'Deliverables',
  content: 'Content (text, photos)', design: 'Look and feel', platform: 'Platform and tech', deadline: 'Deadline',
  budget: 'Budget', payment: 'Payment terms', revisions: 'Revisions and sign-off', done: 'Definition of done',
  handover: 'Ownership and handover', support: 'Support after launch', constraints: 'Other constraints',
  bidder: 'Requirements for the freelancer', other: 'Other details', scope: 'Size of the job',
};

export const WEIGHT = {
  revisions: 1.00, handover: 0.75, budget: 0.71, payment: 0.71, pages: 0.62, scope: 0.62, deliverables: 0.62,
  content: 0.58, done: 0.58, deadline: 0.50, features: 0.46, support: 0.46, platform: 0.45, design: 0.42,
  constraints: 0.2, other: 0.1, project: 0.9,
};

// Share of the 60 dispute stories that involved each gap (primary or secondary).
export const DISPUTE_SHARE = {
  revisions: '25%', budget: '20%', payment: '20%', handover: '17%', pages: '17%', scope: '17%', deliverables: '17%',
  content: '17%', support: '15%', done: '13%', deadline: '12%', design: '12%', features: '10%',
};

export const PACKS = {
  website: ['pages', 'features', 'content', 'design', 'platform', 'deadline', 'budget', 'payment', 'revisions', 'done', 'handover', 'support'],
  web_app: ['features', 'platform', 'design', 'content', 'deadline', 'budget', 'payment', 'revisions', 'done', 'handover', 'support'],
  mobile_app: ['platform', 'features', 'design', 'content', 'deadline', 'budget', 'payment', 'revisions', 'done', 'handover', 'support'],
  logo_branding: ['deliverables', 'design', 'content', 'deadline', 'budget', 'payment', 'revisions', 'done', 'handover'],
  other: ['deliverables', 'deadline', 'budget', 'payment', 'revisions', 'done', 'handover', 'content'],
};
PACKS.app = PACKS.mobile_app;

export const TYPE_LABEL = {
  website: 'Website', web_app: 'Web app', mobile_app: 'Mobile app', app: 'App (mobile or web not stated)',
  logo_branding: 'Logo or design work', other: 'Project',
};

/**
 * Question templates. `q` is the question; `opts` are example answers the client can pick.
 * The freelancer edits all of this before sending.
 */
const Q = {
  revisions: {
    any: { q: 'How many rounds of changes are included, and who gives the final OK?', opts: ['2 rounds of changes, and you approve each stage', '3 rounds of changes, and one person on your side signs off', 'Something else (please say)'] },
  },
  handover: {
    website: { q: 'At the end, whose name should the domain, hosting and logins be in?', opts: ['Yours: I set them up in your account and hand over all logins', 'I host it for you and you pay a yearly fee', 'You already have a domain and hosting (please share access)'] },
    web_app: { q: 'At the end, who owns the source code, the server and the admin logins?', opts: ['You own everything; I hand over code and logins', 'I host it and you pay a monthly fee', 'Something else (please say)'] },
    mobile_app: { q: 'Whose Play Store / App Store account will the app be published under, and who gets the source code?', opts: ['Your account, and you get the full source code', 'My account for now, transferred to you later', 'Something else (please say)'] },
    logo_branding: { q: 'Which files do you need at the end, and do you need the source files?', opts: ['PNG + SVG + PDF, plus the editable source file', 'PNG and PDF only', 'Something else (please say)'] },
    other: { q: 'What exactly do I hand over at the end (files, logins, source)?', opts: ['All final files and logins', 'Final files only', 'Something else (please say)'] },
  },
  budget: {
    any: { q: 'What budget have you set aside for this?', opts: ['Under ₹10,000', '₹10,000 to ₹25,000', 'More than ₹25,000'] },
  },
  payment: {
    any: { q: 'How would you like to pay?', opts: ['50% before I start, 50% at delivery', '30% / 40% / 30% at agreed milestones', 'Something else (please say)'] },
  },
  budget_payment: {
    any: { q: 'What budget have you set aside, and how would you like to pay?', opts: ['Under ₹10,000, 50% before I start and 50% at delivery', '₹10,000 to ₹25,000, paid in milestones', 'Something else (please say)'] },
  },
  pages: {
    website: { q: 'Which pages do you need?', opts: ['Home, About, Services, Contact (4 pages)', 'Those 4 plus a Gallery and a Blog', 'Your own list (please send it)'] },
    other: { q: 'How many screens or sections do you need, and which ones?', opts: ['Up to 5', '6 to 10', 'Your own list (please send it)'] },
  },
  scope: {
    any: { q: 'How big is the job? Please list what must be included.', opts: ['A small first version with only the essentials', 'The full list you have in mind (please send it)', 'Not sure yet; let us decide together on a call'] },
  },
  deliverables: {
    logo_branding: { q: 'What exactly do you need designed?', opts: ['A logo only', 'A logo plus visiting card and letterhead', 'A full brand kit (logo, colours, fonts, social media templates)'] },
    other: { q: 'What exactly should I deliver at the end?', opts: ['Only the main item', 'The main item plus supporting files', 'Your own list (please send it)'] },
  },
  content: {
    website: { q: 'Who will provide the text and photos, and by when?', opts: ['You send all text and photos before I start', 'I write the text, you send the photos', 'I arrange both (extra cost)'] },
    logo_branding: { q: 'What name and tagline should the design use, exactly as written?', opts: ['Just the business name (please send it)', 'Name plus a tagline (please send both)', 'Not decided yet'] },
    other: { q: 'Who will provide the content and data the project needs, and by when?', opts: ['You send everything before I start', 'I create it (extra cost)', 'We share it (please say who does what)'] },
  },
  done: {
    any: { q: 'When should we call the project finished?', opts: ['When you approve it and it is live', 'After a 7-day testing period with fixes', 'When a checklist we agree now is complete'] },
  },
  deadline: {
    any: { q: 'By what date do you need it ready?', opts: ['Within 2 weeks', 'Within a month', 'A specific date (please say)'] },
  },
  features: {
    website: { q: 'What must the site do besides showing information?', opts: ['A contact form or WhatsApp button only', 'Online orders or bookings', 'Online orders with payments'] },
    web_app: { q: 'Which features must be in the first version?', opts: ['Only the core feature (please name it)', 'Your full list (please send it)', 'Let us pick 3 to 5 together'] },
    mobile_app: { q: 'Which features must be in the first version?', opts: ['Only the core feature (please name it)', 'Your full list (please send it)', 'Let us pick 3 to 5 together'] },
    other: { q: 'What must it do?', opts: ['Please list the must-haves', 'Please list nice-to-haves separately', 'Let us decide together'] },
  },
  support: {
    any: { q: 'Do you need help after launch?', opts: ['No, just the handover', '1 month of free bug fixes', 'A monthly maintenance plan (paid)'] },
  },
  platform: {
    website: { q: 'Do you have a preference for how the site is built?', opts: ['WordPress, so you can edit it yourself', 'Shopify (for an online store)', 'No preference, you choose'] },
    mobile_app: { q: 'Which phones should the app run on?', opts: ['Android only', 'Android and iPhone', 'A web app that works in the phone browser'] },
    app: { q: 'Do you need a phone app or a web app?', opts: ['Android phone app', 'Android and iPhone', 'A web app that opens in the browser'] },
    web_app: { q: 'Any technology or hosting you must use?', opts: ['No preference, you choose', 'We already use a system (please name it)', 'It must run on our own server'] },
    other: { q: 'Any tools or technology you must use?', opts: ['No preference', 'Yes (please name them)', 'Not sure'] },
  },
  design: {
    any: { q: 'Can you share 2 or 3 examples of designs you like?', opts: ['I will send links or screenshots', 'Use my brand colours and logo', 'Show me 2 sample styles first'] },
  },
  project: {
    any: { q: 'What exactly are we building?', opts: ['A website', 'A mobile app', 'Something else (please describe)'] },
  },
  constraints: { any: { q: 'Anything else I must know before quoting?', opts: ['No', 'Yes (please say)', 'Let us talk on a call'] } },
  other: { any: { q: 'Anything else I must know before quoting?', opts: ['No', 'Yes (please say)', 'Let us talk on a call'] } },
};

export function questionFor(slot, type) {
  const bank = Q[slot];
  if (!bank) return Q.other.any;
  return bank[type] || (type === 'app' && bank.mobile_app) || bank.any || bank.other || Object.values(bank)[0];
}

/** Lead-in when the client used a vague word for this decision. */
export function unclearLead(phrase) {
  return `You wrote "${phrase}".`;
}
