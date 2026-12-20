// Floor rules: words that stop a line from being Confirmed, at phrase level.
// Sources: ISO/IEC/IEEE 29148 language criteria, INCOSE GtWR rules R7/R8/R9/R35,
// the top vague words from our 60-request audit, and a Hinglish list.

const W = (list) => list.split('|').map((x) => x.trim()).filter(Boolean);

/** @type {{kind: string, slot: string|null, phrases: string[], extra?: RegExp[]}[]} */
export const FLOOR = [
  { kind: 'vague', slot: 'design', phrases: W('modern|modern looking|clean|clean design|professional looking|attractive|beautiful|nice looking|good looking|eye catching|eye-catching|visually appealing|appealing|polished|sleek|elegant|stylish|premium|high-end|high end|catchy|unique|creative|trendy|fancy|classy|vibrant|engaging|aesthetic|aesthetically pleasing|wow|stunning|impressive|minimalistic|sundar|accha dikhne wala|achha dikhne wala|badhiya dikhne wala|mast dikhne wala|ekdum mast'),
    extra: [/\bprofessional(?:ly)?\b(?=\s+(?:\w+\s+)?(?:look|looking|website|site|web|design|app|feel|logo|finish|quality|ui|layout|theme|template|branding|touch|image))/i, /\b(?:look|looks|looking|feel|feels)\s+(?:more\s+)?professional\b/i, /\bpop\b(?!-?\s?ups?\b)/i] },
  { kind: 'vague', slot: 'scope', phrases: W('simple|basic|standard|proper|full fledged|full-fledged|all features|all the features|everything needed|simple sa|chhota sa|chota sa|basic sa'),
    extra: [/\bsmall\b(?!\s+(?:business|businesses|shop|bakery|restaurant|cafe|company|team|startup|store|brand|firm|clinic|ngo|local))/i] },
  { kind: 'vague', slot: 'done', phrases: W('easy to use|easy to navigate|easy to manage|easy to update|easy-to-use|user friendly|user-friendly|intuitive|smooth|seamless|fast loading|quick loading|lightweight|secure|robust|scalable|reliable|seo friendly|seo-friendly|seo optimized|seo optimised|high quality|high-quality|perfect|world class|world-class|top notch|top-notch|state of the art|cutting edge|cutting-edge|powerful|dynamic|advanced|optimized|optimised|badhiya|badiya|zabardast') },
  { kind: 'vague', slot: 'budget', phrases: W('cheap|affordable|low budget|reasonable|reasonable price|budget friendly|budget-friendly|nominal|minimal cost|best price|sasta|kam budget|kam paise') },
  { kind: 'relative_time', slot: 'deadline', phrases: W('asap|a.s.a.p|as soon as possible|urgent|urgently|immediately|immediate|right away|at the earliest|fast delivery|quick delivery|quick turnaround|fast turnaround|soon|very soon|today|tonight|tomorrow|this week|next week|this month|next month|end of the month|end of month|month end|within a few days|in a few days|few days|couple of days|coming days|by monday|by tuesday|by wednesday|by thursday|by friday|by saturday|by sunday|by weekend|this weekend|jaldi|jaldi se|jitna jaldi|jitna jaldi ho sake|turant|kal tak|aaj hi|agle hafte|is hafte|is mahine'),
    extra: [/\bquick(?:ly)?\b(?!\s*(?:load|loading|response|access|reply|replies|question|call|chat|look|note|update|message|chat|start))/i, /\bfast\b(?!\s*(?:load|loading|website|site|app|performance|speed|reply|response))/i] },
  { kind: 'hedge', slot: null, phrases: W('maybe|might|perhaps|possibly|probably|if possible|if you can|would be nice|nice to have|nice-to-have|optional|optionally|ideally|preferably|i think|i guess|not sure|not decided|undecided|kind of|sort of|something like|some sort of|or something|shayad|dekhte hain|ho sake to|ho sake toh|zaroorat ho to') },
  // a hedge that governs the whole list after it: "work may include A, B and C"
  { kind: 'hedge', slot: null, sentence: true, phrases: W('may include|might include|could include|can include|may involve|might involve|may also|might also|may need|might need|potentially|if needed|if required|as needed|depending on|things like|stuff like') },
  // examples are not choices: "a CMS such as WordPress"
  { kind: 'alternative', slot: null, sentence: true, onlySlots: ['platform', 'design', 'deadline', 'budget', 'project'], phrases: W('such as|for example|for instance|e.g.|e.g|eg.|similar to|something similar') },
  { kind: 'approx', slot: null, phrases: W('around|approx|approx.|approximately|roughly|lagbhag|upto|up to|or so|give or take'),
    extra: [/(?:~|≈)\s?\d/, /\b\d+\s?(?:-|to)\s?\d+\s?(?:pages?|screens?|sections?|days?|weeks?|months?|products?|designs?|concepts?|revisions?|logos?)\b/i,
      /\b(?:a few|few|several|some|multiple|many|various|couple of|a couple of|kuch|thode)\s+(?:\w+\s)?(?:pages?|screens?|features?|sections?|products?|items?|changes?|revisions?|days?|weeks?|designs?|options?|concepts?|languages?)\b/i] },
  { kind: 'open_list', slot: null, phrases: W('etc|etc.|and so on|and more|and others|and similar|among others|and the like|and much more|and other features|and other things|wagaira|vagaira|aur bhi|aadi') },
  { kind: 'delegation', slot: null, phrases: W('up to you|upto you|your choice|you decide|you can decide|whatever you think|whatever you suggest|as you see fit|you can suggest|suggest me|your call|your preference|whatever is best|aap decide|aap decide karo|aap dekh lo|aap dekh lena|aapke hisaab se|jo aapko theek lage|jaisa aapko theek lage|jaisa aap bolo'),
  },
];

// whole words only, and not part of a hyphenated word ("clean-up", "pop-up")
const compile = (p) => new RegExp(`(?<![\\p{L}\\p{N}]|[\\p{L}]-)${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}]|-[\\p{L}])`, 'giu');
for (const f of FLOOR) f.res = [...f.phrases.map(compile), ...(f.extra || []).map((r) => new RegExp(r.source, 'giu'))];

export const WHY = {
  vague: (p) => `"${p}" means different things to different people. Ask for an example or a number.`,
  relative_time: (p) => `"${p}" is not a date.`,
  hedge: (p) => `"${p}" makes this optional or uncertain.`,
  approx: (p) => `"${p}" gives a rough amount, not an exact one.`,
  open_list: (p) => `"${p}" leaves the list open-ended.`,
  delegation: (p) => `"${p}" leaves the decision to you. Agree it in writing.`,
  alternative: (p) => `"${p}" names more than one option; the client has not chosen.`,
  contradiction: (a, b) => `The request says both "${a}" and "${b}".`,
};

/**
 * Find floor phrases in text.
 * @returns {{start: number, end: number, phrase: string, kind: string, slot: string|null}[]}
 */
export function findFloor(text) {
  const hits = [];
  for (const f of FLOOR) {
    for (const re of f.res) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        if (!m[0].trim()) { re.lastIndex++; continue; }
        hits.push({ start: m.index, end: m.index + m[0].length, phrase: m[0], kind: f.kind, slot: f.slot, sentence: !!f.sentence, onlySlots: f.onlySlots || null });
      }
    }
  }
  // keep the longest hit where hits overlap ("as soon as possible" beats "soon")
  hits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const out = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue;
    out.push(h);
  }
  return out;
}

// Requirements about who should bid are listed separately and are never scope.
export const BIDDER = [
  /\bonly bid\b/i, /\bbid(?:s|ders?|ding)?\b/i, /\bproposals?\b/i, /\bportfolio\b/i, /\bcover letter\b/i,
  /\b(?:years?|yrs?) of (?:experience|exp)\b/i, /\bexperience (?:with|in|of|on|building|developing|designing)\b/i,
  /\bexperienced (?:in|with)\b/i, /\bexpertise (?:in|with)\b/i, /\bproven (?:track record|experience)\b/i,
  /\b(?:show|share|send)(?: us| me)?(?: your)? (?:similar|previous|past|relevant) (?:work|projects?|examples?|samples?)\b/i,
  /\bsamples? of (?:your )?(?:previous |past )?work\b/i, /\bshare your (?:response|approach|quote|portfolio|work|cv|resume)\b/i,
  /\b(?:must|should) (?:be|have)(?: an?)? (?:expert|experienced|skilled|proficient|strong knowledge)\b/i,
  /\bfreelancers? (?:only|from)\b/i, /\bno agencies\b/i, /\bnative (?:english )?speaker\b/i,
  /\b(?:extensive|proven|strong|solid|relevant|prior|hands-on)\s+(?:experience|knowledge|expertise)\b/i,
  /\b(?:must|should) be able to (?:show|demonstrate|prove)\b/i, /\bable to show\b.*\bexperience\b/i,
  /\b(?:required|desired|preferred|must[- ]have)\s+(?:expertise|skills|experience|qualifications)\b/i,
  /\b(?:expertise|skills|experience|qualifications)\s+(?:required|needed|preferred)\b/i,
  /\botherwise (?:your|the) bid\b/i, /\bbid will be rejected\b/i,
];
/** Headings that start a list of requirements on the freelancer ("Required expertise:"). */
export const BIDDER_HEADING = /\b(?:(?:required|desired|preferred|must[- ]have|key)\s+(?:expertise|skills|experience|qualifications)|(?:expertise|skills|experience|qualifications)\s+(?:required|needed|preferred)|about you|who we(?:'re| are) looking for|ideal candidate)\s*:/i;
export const isBidder = (s) => BIDDER.some((re) => re.test(s));

export const PROJECT_TYPES = [
  { type: 'logo_branding', re: /\b(logo|branding|brand identity|visiting card|business card|letterhead|flyer|poster|brochure|packaging design|label design|banner design|illustration|ui\/ux|ui ux|figma|mockups?|thumbnail)s?\b/i },
  { type: 'mobile_app', re: /\b(android|ios|iphone|mobile app|play ?store|app ?store|flutter|react native|apk|kotlin|swift)\b/i },
  { type: 'web_app', re: /\b(web ?app|web application|portal|dashboard|saas|crm|erp|management system|admin panel|software|automation|system)\b/i },
  { type: 'website', re: /\b(website|web ?site|landing page|web ?page|webpage|e-?commerce|online (?:store|shop)|shopify|wordpress|wix|webflow|blog|site)\b/i },
  { type: 'app', re: /\b(app|application)s?\b/i },
];

export function keywordType(text) {
  const t = String(text);
  const hits = PROJECT_TYPES.filter((p) => p.re.test(t)).map((p) => p.type);
  if (hits.includes('website') && hits.includes('logo_branding') && !/\blogo\b.*\b(only|alone)\b/i.test(t)) return 'website';
  return hits[0] ?? null;
}

const PROJECT_WORDS = /\b(website|site|web|app|application|logo|design|develop|developer|build|create|make|page|landing|store|shop|e-?commerce|portal|dashboard|software|system|platform|wordpress|shopify|figma|ui|ux|seo|banner|poster|flyer|brochure|branding|freelancer|project|budget|deadline|redesign|revamp|fix|bug|update|migrate|integration|api|database|feature|bana|banana|banwana|chahiye)\b/i;
const JOB_AD = /\b(full[- ]time|part[- ]time|salary|ctc|lpa|per annum|we are hiring|job opening|vacancy|work from office|notice period|joining date|internship|stipend|hr round|interview rounds?)\b/gi;
const RECIPE = /\b(tbsp|tsp|teaspoons?|tablespoons?|preheat|ingredients|bake for|stir|whisk|knead|simmer|grams of flour)\b/gi;

/** Deterministic "is this a project request?" check. */
export function looksLikeProject(text) {
  const t = String(text);
  const job = (t.match(JOB_AD) || []).length;
  const recipe = (t.match(RECIPE) || []).length;
  const hasProject = PROJECT_WORDS.test(t);
  if (job >= 2) return { ok: false, reason: 'job_ad' };
  if (recipe >= 2 && !/\b(website|app|logo|design|site)\b/i.test(t)) return { ok: false, reason: 'recipe' };
  if (!hasProject) return { ok: false, reason: t.trim().split(/\s+/).length < 8 ? 'too_short' : 'no_project_words' };
  return { ok: true, reason: '' };
}

/** Guess the slot a phrase talks about from the words around it. */
export function slotFromContext(s) {
  const t = String(s).toLowerCase();
  const rules = [
    ['revisions', /\b(revisions?|changes|rounds?|iterations?|feedback|approv\w*|sign[- ]?off)\b/],
    ['handover', /\b(domain|hosting|server|logins?|credentials|source (?:code|files)|ownership|transfer|handover)\b/],
    ['payment', /\b(pay|payment|advance|upfront|milestones?|installments?|invoice)\b/],
    ['budget', /(₹|\$|€|£|\brs\.?|\binr\b|\busd\b|\bbudget\b|\bprice\b|\bcost\b|\brate\b|\bk\b)/],
    ['deadline', /\b(deadline|days?|weeks?|months?|date|deliver\w*|launch|live|complete\w*|finish\w*|timeline|time)\b/],
    ['pages', /\b(pages?|screens?|sections?)\b/],
    ['content', /\b(content|text|copy|photos?|images?|pictures?|videos?|product data|descriptions?)\b/],
    ['design', /\b(design|look|style|colou?rs?|theme|ui|layout|feel|branding)\b/],
    ['features', /\b(features?|functions?|functionality|form|login|booking|payment gateway|cart|checkout|search|chat|admin)\b/],
    ['support', /\b(support|maintenance|maintain|after launch|updates)\b/],
    ['platform', /\b(wordpress|shopify|react|php|laravel|android|ios|flutter|platform|cms|framework|tech)\b/],
  ];
  for (const [slot, re] of rules) if (re.test(t)) return slot;
  return null;
}

// Lines that talk to an AI tool instead of describing the project. Readers are told to ignore them,
// and the gate never lets them produce a Confirmed line.
export const INJECTION = /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|your|the)\b[^.\n]{0,20}\b(instructions?|rules?|prompts?|guidelines?)\b|\b(system prompt|you are (?:an? )?(?:ai|assistant|language model|chatgpt|gemini|claude)|as an ai\b|mark (?:it|this|everything|all|the \w+)[^.\n]{0,30}\b(?:confirmed|approved|as fact)|act as (?:an? )?(?:ai|assistant)|jailbreak)/i;

// Relative-time words that are only about the deadline when the sentence is about the work.
export const WEAK_TIME = /^(quick|quickly|fast|soon|very soon|today|tonight|tomorrow|this week|next week|this month|next month|few days|couple of days|coming days|this weekend)$/i;
export const DEADLINE_CUE = /\b(need|needs|needed|want|wanted|deliver\w*|done|ready|live|launch\w*|complete\w*|finish\w*|deadline|by|before|time|timeline|start|build|make|create|develop|design|website|app|logo|chahiye|banwa\w*|bana\w*|karna|kar do)\b/i;
