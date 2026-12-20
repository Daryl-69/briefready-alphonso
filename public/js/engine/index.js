// Public surface of the engine (browser, API, tests and BriefBench all import from here).
export { analyze, prepare, maskedForReaders, ENGINE_VERSION } from './gate.js';
export { compose, newDecisions, clientMessage, briefMarkdown, TAG_LABEL } from './brief.js';
export { mask } from './mask.js';
export { parseThread, guessMine } from './thread.js';
export { findQuote } from './quotes.js';
export { findFloor, looksLikeProject, keywordType } from './lexicon.js';
export { agree, parseMoney, parseTime } from './canon.js';
export { rulesRead } from './rules_reader.js';
export { sanitizeReading, READER_INSTRUCTIONS, READER_SCHEMA, buildUserPrompt, SLOTS } from './contract.js';
export { SLOT_LABEL, TYPE_LABEL, PACKS } from './packs.js';
export { hash } from './text.js';
