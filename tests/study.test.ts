import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAMPLES,
  buildStudyPack,
  daysUntilExam,
  extractKeywords,
  makeQuiz,
  revisionPlan,
  splitSentences,
  summarize,
  validateText,
  wordCount,
} from "../lib/study.ts";

// deterministic rng for tests
function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

test("validateText: empty and short text get friendly errors", () => {
  assert.ok(validateText("").error);
  assert.ok(validateText("Photosynthesis is good.").error);
  assert.equal(validateText(SAMPLES[0].text).error, undefined);
});

test("sample chapters are substantial", () => {
  for (const s of SAMPLES) {
    assert.ok(wordCount(s.text) >= 250, s.title);
    assert.ok(splitSentences(s.text).length >= 10, s.title);
  }
});

test("keywords find chapter concepts with context", () => {
  const kw = extractKeywords(SAMPLES[0].text);
  assert.ok(kw.length >= 8);
  assert.ok(kw.some((k) => k.key === "photosynthesis"));
  for (const k of kw) assert.ok(k.context.toLowerCase().includes(k.key));
});

test("summary picks fewer sentences, in original order, from the text", () => {
  const summary = summarize(SAMPLES[0].text, 5);
  assert.equal(summary.length, 5);
  const all = splitSentences(SAMPLES[0].text);
  const idx = summary.map((s) => all.indexOf(s));
  assert.ok(idx.every((i) => i >= 0));
  assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
});

test("quiz: at least 5 cloze questions, 4 options, correct answer present", () => {
  const quiz = makeQuiz(SAMPLES[0].text, 8, seeded());
  assert.ok(quiz.length >= 5, `got ${quiz.length}`);
  for (const q of quiz) {
    assert.ok(q.question.includes("______"));
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, 4);
    assert.equal(q.options[q.answerIndex], q.term);
    assert.ok(q.explanation.toLowerCase().includes(q.term.toLowerCase()));
    assert.ok(!q.question.toLowerCase().includes(q.term.toLowerCase()));
  }
});

test("quiz works for physics sample too", () => {
  const quiz = makeQuiz(SAMPLES[1].text, 8, seeded(7));
  assert.ok(quiz.length >= 5);
});

test("study pack bundles everything", () => {
  const pack = buildStudyPack(SAMPLES[1].text, seeded(3));
  assert.ok(pack.summary.length >= 3);
  assert.ok(pack.keywords.length >= 8);
  assert.ok(pack.flashcards.length >= 8);
  assert.ok(pack.quiz.length >= 5);
  assert.ok(pack.words >= 250);
});

test("daysUntilExam uses Asia/Karachi date", () => {
  // 2026-12-27T20:30Z is already 2026-12-28 in Karachi
  assert.equal(daysUntilExam("2026-12-28", new Date("2026-12-27T20:30:00Z")), 0);
  assert.equal(daysUntilExam("2027-01-18", new Date("2026-12-28T00:00:00Z")), 21);
  assert.equal(daysUntilExam("not-a-date"), null);
});

test("splitSentences keeps initials, titles and decimals whole", () => {
  const text =
    "The Lahore Resolution was presented by A. K. Fazlul Huq on 23 March 1940 in Lahore. Dr. Muhammad Iqbal had earlier given the Allahabad Address in 1930. The value of pi is approximately 3.14 in most school calculations today.";
  const s = splitSentences(text);
  assert.equal(s.length, 3, s.join(" | "));
  assert.ok(s[0].includes("A. K. Fazlul Huq"));
  assert.ok(s[1].startsWith("Dr. Muhammad Iqbal"));
  assert.ok(s[2].includes("3.14"));
});

test("quiz: single blank, answer always among options, no stopword options", () => {
  const text =
    "The Lahore Resolution was presented by A. K. Fazlul Huq on 23 March 1940 in Lahore city. Muslims of the subcontinent demanded separate homelands where they could live according to Islam. The Muslim League passed this resolution at Minto Park during its annual session. Quaid-e-Azam Muhammad Ali Jinnah presided over the session and explained the two-nation theory clearly. The resolution became the foundation of the Pakistan Movement and united Muslims politically. Provincial autonomy was an important demand for Muslim majority regions in the northwest and east. Generally the demand increases across provinces and becomes stronger with every passing year. Hindus and Muslims were described as two separate nations with different cultures and religions. The British government eventually accepted partition as the only practical solution for India.";
  for (let seed = 1; seed <= 5; seed++) {
    const quiz = makeQuiz(text, 8, seeded(seed));
    assert.ok(quiz.length >= 3, `seed ${seed} got ${quiz.length}`);
    for (const q of quiz) {
      assert.equal((q.question.match(/______/g) ?? []).length, 1, q.question);
      assert.ok(q.options.includes(q.term), `${q.term} not in ${q.options}`);
      assert.equal(q.options[q.answerIndex], q.term);
      for (const o of q.options)
        assert.ok(!["generally", "increases", "across", "becomes", "march", "using", "called"].includes(o.toLowerCase()), o);
    }
  }
});

test("stopwords excluded from keywords incl Roman Urdu", () => {
  const text =
    "Photosynthesis generally increases across leaves and becomes faster using sunlight. Ye process mein hai aur plants ke liye par depend karta hai. Chlorophyll absorbs sunlight and glucose is produced inside chloroplasts of green leaves. Oxygen is released from leaves during photosynthesis in bright sunlight every day. Carbon dioxide enters leaves through stomata for photosynthesis and glucose production. Temperature affects photosynthesis rate and enzyme activity inside plant leaves strongly.";
  const keys = extractKeywords(text).map((k) => k.key);
  for (const w of ["generally", "increases", "across", "becomes", "using", "mein", "hai", "aur", "par"])
    assert.ok(!keys.includes(w), w);
  assert.ok(keys.includes("photosynthesis"));
});

test("long notes summary covers beginning, middle and end thirds", () => {
  const mk = (topic: string, n: number) =>
    Array.from({ length: n }, (_, i) =>
      `The ${topic} concept number ${i + 1} explains ${topic} principles with detailed ${topic} examples for students.`
    ).join(" ");
  const text = [mk("algebra", 6), mk("geometry", 6), mk("trigonometry", 6)].join(" ");
  const all = splitSentences(text);
  assert.equal(all.length, 18);
  const summary = summarize(text, 5);
  assert.equal(summary.length, 5);
  const idx = summary.map((s) => all.indexOf(s));
  assert.ok(idx.some((i) => i < 6), `beginning missing: ${idx}`);
  assert.ok(idx.some((i) => i >= 6 && i < 12), `middle missing: ${idx}`);
  assert.ok(idx.some((i) => i >= 12), `end missing: ${idx}`);
  assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
});

test("bullet-list notes without full stops are accepted", () => {
  const bullets = [
    "- Photosynthesis makes food in green leaves using sunlight and water",
    "- Chlorophyll pigment absorbs sunlight inside chloroplasts of leaves",
    "- Carbon dioxide enters leaves through tiny pores called stomata",
    "- Roots absorb water from soil and xylem carries water upward",
    "- Glucose sugar stores energy produced during photosynthesis process",
    "- Oxygen gas is released into air as a useful by product",
    "- Light intensity affects the rate of photosynthesis in plants",
    "- Temperature changes enzyme activity and photosynthesis speed greatly",
    "- Farmers use greenhouses to increase crop yield and growth",
    "- Photosynthesis maintains oxygen balance in the atmosphere always",
  ].join("\n");
  assert.ok(wordCount(bullets) >= 70, `${wordCount(bullets)}`);
  assert.equal(validateText(bullets).error, undefined);
  const s = splitSentences(bullets);
  assert.equal(s.length, 10, s.join(" | "));
  assert.ok(s.every((x) => !x.startsWith("-")));
  const pack = buildStudyPack(bullets, seeded(11));
  assert.ok(pack.summary.length >= 3);
  assert.ok(pack.quiz.length >= 3, `quiz ${pack.quiz.length}`);
});

test("Urdu script notes with Urdu full stop are accepted", () => {
  const urdu =
    "ضیائی تالیف وہ عمل ہے جس میں سبز پودے سورج کی روشنی سے خوراک بناتے ہیں۔ کلوروفل سبز رنگ کا مادہ ہے جو پتوں میں پایا جاتا ہے۔ کاربن ڈائی آکسائیڈ ہوا سے پتوں کے چھوٹے سوراخوں کے ذریعے داخل ہوتی ہے۔ جڑیں مٹی سے پانی جذب کرتی ہیں اور تنا پانی کو پتوں تک پہنچاتا ہے۔ گلوکوز توانائی ذخیرہ کرنے والی شکر ہے جو پودے کی نشوونما میں مدد دیتی ہے۔ آکسیجن اس عمل کے نتیجے میں ہوا میں خارج ہوتی ہے؟ جی ہاں آکسیجن انسانوں اور جانوروں کی سانس کے لیے ضروری ہے۔";
  assert.ok(wordCount(urdu) >= 40, `${wordCount(urdu)}`);
  assert.equal(validateText(urdu).error, undefined, validateText(urdu).error);
  const s = splitSentences(urdu);
  assert.ok(s.length >= 6, s.join(" | "));
  const pack = buildStudyPack(urdu, seeded(5));
  assert.ok(pack.summary.length >= 3);
  assert.ok(pack.summary.every((x) => /[\u0600-\u06FF]/.test(x)));
  // quiz from Urdu words if feasible; must not crash and answers must be valid
  for (const q of pack.quiz) {
    assert.equal((q.question.match(/______/g) ?? []).length, 1, q.question);
    assert.equal(q.options[q.answerIndex], q.term);
  }
});

test("repeated sentence is deduped in summary and quiz stems", () => {
  const sentence =
    "Photosynthesis converts sunlight water and carbon dioxide into glucose and oxygen inside green leaves.";
  const text = Array(20).fill(sentence).join(" ");
  const summary = summarize(text, 5);
  assert.equal(summary.length, 1, summary.join(" | "));
  const quiz = makeQuiz(text, 8, seeded(9));
  const stems = quiz.map((q) => q.question.toLowerCase());
  assert.equal(new Set(stems).size, stems.length);
  assert.ok(quiz.length <= 1, `quiz ${quiz.length}`);
});

test("emoji and HTML paste splits into single sentences", () => {
  const messy =
    "🌿 <p><b>Photosynthesis</b> makes food in green leaves using sunlight.</p> 😀 Chlorophyll absorbs sunlight inside chloroplasts &amp; gives leaves green colour. <div>Carbon dioxide enters through stomata in the leaf surface.</div> 🌱 Roots absorb water from soil for the plant. Oxygen is released into the air during photosynthesis. Glucose stores energy for plant growth and development.";
  const s = splitSentences(messy);
  assert.ok(s.length >= 5, s.join(" | "));
  for (const x of s) {
    assert.ok(!/<[^>]+>/.test(x), x);
    assert.ok(!/🌿|😀|🌱/.test(x), x);
    // single sentence: no internal sentence terminator followed by capital
    assert.ok(!/[.!?]\s+[A-Z]/.test(x), x);
  }
  assert.equal(validateText(messy).error, undefined, validateText(messy).error);
  const pack = buildStudyPack(messy, seeded(13));
  assert.ok(pack.summary.length >= 3);
});

test("revisionPlan adapts to days left", () => {
  assert.ok(revisionPlan(0)[0].includes("today"));
  assert.ok(revisionPlan(2).length >= 3);
  assert.ok(revisionPlan(30).length >= 3);
  assert.ok(revisionPlan(-1)[0].includes("passed"));
});
