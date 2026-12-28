// StudyBuddy PK — smart study tools that run fully in the browser.
// No AI API, no server: extractive summarisation + cloze quiz generation
// from the student's own notes. Nothing leaves the device.

export const MIN_WORDS = 40;
export const MAX_CHARS = 30000;

const STOPWORDS = new Set(
  (
    "the a an and or but if then else when while of at by for with about against between into through during before after above below to from up down in out on off over under again further once here there all any both each few more most other some such no nor not only own same so than too very can will just should now is are was were be been being have has had having do does did doing would shall may might must i you he she it we they them his her its our their this that these those am as also which who whom what where why how because until per via within without upon among along across behind beyond plus except however therefore thus hence although though since unless whereas whether either neither both one two first second often many much every generally increases decreases increase decrease increasing decreasing example becomes become became equals equal divided divide march using used uses called known given taken made makes making shows shown describes described refers referred means meant includes including contains containing consists following usually normally mainly mostly already still rather quite almost nearly really actually basically simply called named termed written squared negative january february march april may june july august september october november december mein hai hain tha thi thay par aur ke ka ki ko se ne bhi nahi kar karta karti hota hoti jab tab ye woh jo kya kyun kaise liye baad pehle agar magar lekin kyunki isliye phir abhi wahan yahan kahan kaun koi kuch sab har"
  ).split(" ")
);

const URDU_STOPWORDS = new Set(
  "ہے ہیں کا کی کے کو سے میں اور پر نے بھی نہیں یہ وہ جو کہ تھا تھی تھے ہو ہوتا ہوتی ہوتے کر کے لیے بعد پہلے اگر مگر لیکن کیونکہ اس لیے پھر ابھی وہاں یہاں کہاں کون کوئی کچھ سب ہر ایک دو تین".split(" ")
);

/** Strip HTML tags, markdown markers and emojis so pasted web/WhatsApp notes split cleanly. */
export function cleanText(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    // emojis / pictographs / variation selectors / ZWJ
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, " ")
    // markdown emphasis / headings / blockquotes (keep the words)
    .replace(/(\*\*|__|`+)/g, "")
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*>[ \t]?/gm, "");
}

export function wordCount(text: string): number {
  const t = cleanText(text).replace(/^[ \t]*[-*•·▪◦–—][ \t]+/gm, "").trim();
  return t ? t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
}

function normalizeSentence(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function dedupeSentences(sentences: string[]): string[] {
  const seen = new Set<string>();
  return sentences.filter((s) => {
    const key = normalizeSentence(s);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function validateText(text: string): { error?: string } {
  const t = text.trim();
  if (!t) return { error: "Paste some chapter notes first — or load a sample chapter to try it." };
  if (t.length > MAX_CHARS)
    return { error: `That is very long (${t.length.toLocaleString()} characters). Please paste one chapter at a time (max ${MAX_CHARS.toLocaleString()} characters).` };
  const words = wordCount(t);
  if (words < MIN_WORDS)
    return { error: `Too short to make good study material — ${words} words so far, please paste at least ${MIN_WORDS} words (a few paragraphs).` };
  if (splitSentences(t).length < 3)
    return { error: "Please paste full sentences (at least 3) so StudyBuddy can build a summary and quiz." };
  return {};
}

export function splitSentences(text: string): string[] {
  const DOT = "\u0001"; // placeholder for periods that are NOT sentence ends
  // Line breaks / bullet lines are sentence boundaries: students paste
  // bullet notes with no full stops. Short or lowercase continuation lines
  // are joined to the previous line (wrapped paragraphs).
  const rawLines = cleanText(text).split(/\r?\n+/);
  const segments: string[] = [];
  for (const raw of rawLines) {
    const isBullet = /^[ \t]*(?:[-*•·▪◦–—]|\d{1,3}[.)])[ \t]+/.test(raw);
    const line = raw.replace(/^[ \t]*(?:[-*•·▪◦–—]|\d{1,3}[.)])[ \t]+/, "").trim();
    if (!line) continue;
    const prev = segments[segments.length - 1];
    const prevEndsSentence = prev ? /[.!?۔؟]["”')\]]?$/.test(prev) : true;
    if (
      prev &&
      !isBullet &&
      !prevEndsSentence &&
      (line.length < 25 || /^[a-z,;:)]/.test(line))
    ) {
      segments[segments.length - 1] = `${prev} ${line}`;
    } else {
      segments.push(line);
    }
  }
  const out: string[] = [];
  for (const segment of segments) {
    const protectedText = segment
      .replace(/\s+/g, " ")
      // decimals: 3.14, 9.8
      .replace(/(\d)\.(\d)/g, `$1${DOT}$2`)
      // abbreviations: e.g. i.e. U.S.A. etc.
      .replace(/\b(e\.g|i\.e|etc|vs|approx|fig|no|st|mt)\./gi, (m) => m.replace(/\./g, DOT))
      // titles before names: Dr. Mr. Mrs. Ms. Prof. Sr. Jr. Hon. Rev. Gen. Col.
      .replace(/\b(Dr|Mr|Mrs|Ms|Prof|Sr|Jr|Hon|Rev|Gen|Col|Capt|Lt|Sgt)\./g, `$1${DOT}`)
      // initials: A. K. Fazlul Huq / J. R. R. Tolkien — single capital + period
      .replace(/\b([A-Z])\.(?=\s*[A-Z])/g, `$1${DOT}`);
    // Latin terminators . ! ? and Urdu terminators ۔ (full stop) ؟ (question)
    for (const part of protectedText.split(/(?<=[.!?۔؟])\s+/)) {
      const s = part.split(DOT).join(".").trim();
      if (s.length >= 12 && /\p{L}/u.test(s)) out.push(s);
    }
  }
  return out;
}

const URDU_LETTERS = '\\u0621-\\u064A\\u066E-\\u06D3\\u06FA-\\u06FC\\u06FF';
const WORD_RE = new RegExp(`[A-Za-z][A-Za-z'-]{2,}|[${URDU_LETTERS}]{3,}`, 'g');
const URDU_WORD_RE = new RegExp(`^[${URDU_LETTERS}]+$`);

function isStopword(w: string): boolean {
  return STOPWORDS.has(w) || URDU_STOPWORDS.has(w);
}

function tokens(text: string): string[] {
  return (cleanText(text).toLowerCase().match(WORD_RE) ?? []).filter(
    (w) => !isStopword(w)
  );
}

/** Count occurrences of a keyword in a sentence (works for Urdu too, where \b fails). */
function countOccurrences(sentence: string, key: string): number {
  if (URDU_WORD_RE.test(key)) {
    return sentence.split(key).length - 1;
  }
  return (sentence.match(new RegExp(`\\b${escapeRegExp(key)}\\b`, "gi")) ?? []).length;
}

function blankKeyword(sentence: string, key: string): string {
  if (URDU_WORD_RE.test(key)) return sentence.replace(key, "______");
  return sentence.replace(new RegExp(`\\b${escapeRegExp(key)}\\b`, "i"), "______");
}

export interface Keyword {
  term: string; // display form (as first seen in text)
  key: string; // lowercase
  count: number;
  context: string; // best sentence containing it
}

export function extractKeywords(text: string, limit = 12): Keyword[] {
  const sentences = splitSentences(text);
  const freq = new Map<string, number>();
  const display = new Map<string, string>();
  for (const raw of cleanText(text).match(WORD_RE) ?? []) {
    const key = raw.toLowerCase();
    if (isStopword(key) || key.length < (URDU_WORD_RE.test(key) ? 3 : 4)) continue;
    freq.set(key, (freq.get(key) ?? 0) + 1);
    if (!display.has(key)) display.set(key, raw);
  }
  const scored = [...freq.entries()]
    .map(([key, count]) => ({
      key,
      count,
      // longer + repeated terms are usually the chapter's real concepts
      score: count * 2 + Math.min(key.length, 12) / 4,
    }))
    .sort((a, b) => b.score - a.score || b.count - a.count);

  const out: Keyword[] = [];
  for (const { key, count } of scored) {
    if (out.length >= limit) break;
    // avoid near-duplicates like "photosynthesis" / "photosynthetic"
    if (out.some((k) => k.key.startsWith(key.slice(0, 7)) || key.startsWith(k.key.slice(0, 7)))) continue;
    const context =
      sentences.find((s) => countOccurrences(s, key) > 0) ?? "";
    if (!context) continue;
    out.push({ term: display.get(key) ?? key, key, count, context });
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Extractive summary: score sentences by keyword weight + position, keep original order. */
export function summarize(text: string, maxSentences = 5): string[] {
  const sentences = dedupeSentences(splitSentences(text));
  if (sentences.length <= maxSentences) return sentences;
  const keywords = extractKeywords(text, 20);
  const weight = new Map(keywords.map((k) => [k.key, k.count]));
  const scored = sentences.map((s, i) => {
    const words = tokens(s);
    const kwScore = words.reduce((sum, w) => sum + (weight.get(w) ?? 0), 0);
    const density = words.length ? kwScore / Math.sqrt(words.length) : 0;
    const positionBonus = i === 0 ? 3 : i === 1 ? 1.5 : i === sentences.length - 1 ? 1 : 0;
    const lengthPenalty = s.length > 320 ? 2 : 0;
    return { s, i, score: density + positionBonus - lengthPenalty };
  });
  // Long notes: distribute picks across beginning/middle/end thirds so the
  // summary covers the whole chapter, not one top-scored cluster.
  if (sentences.length >= 9 && maxSentences >= 3) {
    const third = Math.ceil(sentences.length / 3);
    const buckets = [0, 1, 2].map((b) =>
      scored.filter((x) => x.i >= b * third && x.i < (b + 1) * third)
    );
    const quotas = [0, 1, 2].map((b) =>
      Math.floor(maxSentences / 3) + (b < maxSentences % 3 ? 1 : 0)
    );
    const picked: typeof scored = [];
    buckets.forEach((bucket, b) => {
      picked.push(
        ...[...bucket].sort((a, z) => z.score - a.score).slice(0, quotas[b])
      );
    });
    // top up if a bucket was short
    if (picked.length < maxSentences) {
      const rest = scored
        .filter((x) => !picked.includes(x))
        .sort((a, b) => b.score - a.score);
      picked.push(...rest.slice(0, maxSentences - picked.length));
    }
    return picked
      .sort((a, b) => a.i - b.i)
      .map((x) => x.s);
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
}

export interface Flashcard {
  front: string;
  back: string;
}

export function makeFlashcards(text: string, limit = 10): Flashcard[] {
  return extractKeywords(text, limit).map((k) => ({
    front: `What does the chapter say about “${k.term}”?`,
    back: k.context,
  }));
}

export interface QuizQuestion {
  question: string; // cloze sentence with ______
  options: string[];
  answerIndex: number;
  explanation: string; // original sentence
  term: string;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Cloze MCQs: blank out a keyword, distractors are other keywords from the same chapter. */
export function makeQuiz(
  text: string,
  count = 8,
  rng: () => number = Math.random
): QuizQuestion[] {
  const keywords = extractKeywords(text, 24);
  if (keywords.length < 5) return [];
  const sentences = dedupeSentences(splitSentences(text));
  const questions: QuizQuestion[] = [];
  const usedSentences = new Set<string>();
  const usedStems = new Set<string>();

  for (const kw of shuffle(keywords, rng)) {
    if (questions.length >= count) break;
    // Pick a sentence where the keyword occurs EXACTLY once, so the question
    // has a single blank and the answer is not revealed elsewhere in the stem.
    const sentence =
      [kw.context, ...sentences].find(
        (s) =>
          s &&
          !usedSentences.has(normalizeSentence(s)) &&
          countOccurrences(s, kw.key) === 1
      ) ?? "";
    if (!sentence) continue;
    // distractors: other keywords (never stopwords — keywords are pre-filtered),
    // prefer similar length so the answer is not obvious
    const pool = keywords
      .filter((k) => k.key !== kw.key && !isStopword(k.key))
      .sort(
        (a, b) =>
          Math.abs(a.key.length - kw.key.length) - Math.abs(b.key.length - kw.key.length)
      )
      .slice(0, 8);
    if (pool.length < 3) continue;
    const seen = new Set([kw.key]);
    const distractors: string[] = [];
    for (const k of shuffle(pool, rng)) {
      if (seen.has(k.key)) continue;
      seen.add(k.key);
      distractors.push(k.term);
      if (distractors.length === 3) break;
    }
    if (distractors.length < 3) continue;
    const options = shuffle([kw.term, ...distractors], rng);
    const question = blankKeyword(sentence, kw.key);
    // safety: exactly one blank, answer present exactly once in options,
    // and no duplicate stems (repeated-sentence notes)
    if ((question.match(/______/g) ?? []).length !== 1) continue;
    if (usedStems.has(normalizeSentence(question))) continue;
    if (options.filter((o) => o.toLowerCase() === kw.key).length !== 1) continue;
    questions.push({
      question,
      options,
      answerIndex: options.indexOf(kw.term),
      explanation: sentence,
      term: kw.term,
    });
    usedSentences.add(normalizeSentence(sentence));
    usedStems.add(normalizeSentence(question));
  }
  return questions;
}

export interface StudyPack {
  summary: string[];
  keywords: Keyword[];
  flashcards: Flashcard[];
  quiz: QuizQuestion[];
  words: number;
  readingMinutes: number;
}

export function buildStudyPack(text: string, rng: () => number = Math.random): StudyPack {
  const words = wordCount(text);
  return {
    summary: summarize(text),
    keywords: extractKeywords(text, 12),
    flashcards: makeFlashcards(text, 10),
    quiz: makeQuiz(text, 8, rng),
    words,
    readingMinutes: Math.max(1, Math.round(words / 180)),
  };
}

/** Days between today (Asia/Karachi) and an exam date string YYYY-MM-DD. */
export function daysUntilExam(examDate: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return null;
  const [y, m, d] = examDate.split("-").map(Number);
  const exam = Date.UTC(y, m - 1, d);
  if (Number.isNaN(exam)) return null;
  const pkt = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const today = Date.UTC(pkt.getUTCFullYear(), pkt.getUTCMonth(), pkt.getUTCDate());
  return Math.round((exam - today) / 86400000);
}

export function revisionPlan(daysLeft: number): string[] {
  if (daysLeft < 0) return ["That exam date has passed — pick your next exam date."];
  if (daysLeft === 0) return ["Exam is today. Light revision only: flashcards, key points, sleep well. Good luck!"];
  if (daysLeft <= 3)
    return [
      "Day 1: Read every summary + key points. Mark weak topics.",
      "Day 2: Flashcards + full MCQ quiz for each chapter. Fix mistakes.",
      "Last day: Past-paper questions, formulas/definitions list, early sleep.",
    ];
  if (daysLeft <= 7)
    return [
      "First half: One chapter per day — summary, key points, flashcards.",
      "Second half: MCQ quiz per chapter + redo wrong answers.",
      "Last 2 days: Mixed revision of all chapters + past papers.",
      "Night before: Light review only, pack your roll number slip and stationery.",
    ];
  if (daysLeft <= 21)
    return [
      "Week 1: Learn each chapter properly — notes, summary, flashcards.",
      "Week 2: Practice — quizzes, short questions, diagrams/formulas.",
      "Final days: Past papers under time, weak-topic repair, light last day.",
    ];
  return [
    "Phase 1 (learn): One chapter every 1–2 days with summary + flashcards.",
    "Phase 2 (practice): Quizzes and past-paper questions, track weak topics.",
    "Phase 3 (revise): Full mixed revision in the last week.",
    "Keep one rest day every week — fresh mind, better marks.",
  ];
}

export const SAMPLES: { title: string; subject: string; text: string }[] = [
  {
    title: "Photosynthesis",
    subject: "Biology",
    text: `Photosynthesis is the process by which green plants make their own food using sunlight, water and carbon dioxide. It takes place mainly in the leaves, inside tiny structures called chloroplasts. Chloroplasts contain a green pigment called chlorophyll, which absorbs sunlight and gives leaves their green colour. During photosynthesis, plants take in carbon dioxide from the air through small pores in the leaf called stomata. Water is absorbed by the roots from the soil and transported to the leaves through xylem vessels. Using the energy of sunlight, the plant converts carbon dioxide and water into glucose, a type of sugar that stores energy. Oxygen is released into the air as a by-product of photosynthesis, and this oxygen is essential for the respiration of humans and animals. The overall equation of photosynthesis is carbon dioxide plus water, in the presence of sunlight and chlorophyll, produces glucose plus oxygen. Several factors affect the rate of photosynthesis, including light intensity, carbon dioxide concentration and temperature. As light intensity increases, the rate of photosynthesis increases until another factor becomes limiting. Similarly, a higher concentration of carbon dioxide can increase the rate, but very high temperatures damage the enzymes involved and slow the process down. Photosynthesis is important because it is the primary source of food and energy for almost all living organisms on Earth. It also maintains the balance of oxygen and carbon dioxide in the atmosphere. Farmers use knowledge of photosynthesis to increase crop yield by providing suitable light, water and carbon dioxide in greenhouses. Without photosynthesis, life on Earth as we know it would not be possible.`,
  },
  {
    title: "Newton's Laws of Motion",
    subject: "Physics",
    text: `Newton's laws of motion describe the relationship between the movement of an object and the forces acting on it. The first law, also called the law of inertia, states that an object remains at rest or continues moving at a constant velocity unless an unbalanced force acts on it. Inertia is the tendency of an object to resist a change in its state of motion, and it depends on the mass of the object. For example, passengers in a bus jerk forward when the bus stops suddenly because their bodies try to continue moving. The second law states that the acceleration of an object is directly proportional to the net force acting on it and inversely proportional to its mass. This law is written as force equals mass multiplied by acceleration, or F equals m a. A larger force produces a larger acceleration, while a heavier object accelerates less under the same force. The unit of force is the newton, which is the force needed to accelerate one kilogram by one metre per second squared. The third law states that for every action there is an equal and opposite reaction. When a rocket pushes hot gases downward, the gases push the rocket upward with an equal force. Similarly, when we walk, our feet push the ground backward and the ground pushes us forward. Newton's laws are used to explain the motion of vehicles, the flight of rockets and the movement of planets. Understanding these laws helps engineers design safer cars, bridges and machines. Together, the three laws form the foundation of classical mechanics and are essential for solving problems about forces and motion in physics examinations.`,
  },
];
