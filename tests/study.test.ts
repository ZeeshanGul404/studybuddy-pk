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

test("revisionPlan adapts to days left", () => {
  assert.ok(revisionPlan(0)[0].includes("today"));
  assert.ok(revisionPlan(2).length >= 3);
  assert.ok(revisionPlan(30).length >= 3);
  assert.ok(revisionPlan(-1)[0].includes("passed"));
});
