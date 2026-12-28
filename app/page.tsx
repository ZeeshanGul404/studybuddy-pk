"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  SAMPLES,
  buildStudyPack,
  daysUntilExam,
  revisionPlan,
  validateText,
  wordCount,
  type StudyPack,
} from "@/lib/study";

type Lang = "en" | "ur";
type Tab = "summary" | "keypoints" | "flashcards" | "quiz";

const T = {
  en: {
    tagline: "Paste your chapter notes — get a summary, key points, flashcards and an MCQ quiz in seconds.",
    honest: "Smart study tools that work right in your browser. No data leaves your device.",
    title: "Chapter title",
    subject: "Subject",
    notes: "Your chapter notes",
    placeholder: "Paste your chapter text here… (a few paragraphs is perfect)",
    sample: "Try a sample chapter",
    generate: "Make my study pack",
    words: "words",
    summary: "Summary",
    keypoints: "Key Points",
    flashcards: "Flashcards",
    quiz: "MCQ Quiz",
    library: "My Saved Notes",
    save: "Save to library",
    saved: "Saved ✓",
    open: "Open",
    del: "Delete",
    emptyLibrary: "Nothing saved yet. Make a study pack and save it here for revision.",
    exam: "Exam Countdown",
    examDate: "Pick your exam date",
    daysLeft: "days left",
    today: "Exam is today — good luck!",
    tapFlip: "Tap card to flip",
    score: "Your score",
    again: "New quiz (shuffle)",
    correct: "Correct!",
    wrong: "Not quite — correct answer:",
    how: "How it works",
    howText:
      "StudyBuddy reads your notes and finds the most important sentences and keywords, then builds flashcards and fill-in-the-blank MCQs from them. It is smart text analysis in your browser — not a chatbot — so it works offline and your notes stay private.",
  },
  ur: {
    tagline: "اپنے چیپٹر کے نوٹس پیسٹ کریں — خلاصہ، اہم نکات، فلیش کارڈز اور MCQ کوئز سیکنڈوں میں حاصل کریں۔",
    honest: "سمارٹ اسٹڈی ٹولز جو آپ کے براؤزر میں چلتے ہیں۔ آپ کا ڈیٹا ڈیوائس سے باہر نہیں جاتا۔",
    title: "چیپٹر کا عنوان",
    subject: "مضمون",
    notes: "آپ کے نوٹس",
    placeholder: "اپنے چیپٹر کا متن یہاں پیسٹ کریں…",
    sample: "نمونہ چیپٹر آزمائیں",
    generate: "اسٹڈی پیک بنائیں",
    words: "الفاظ",
    summary: "خلاصہ",
    keypoints: "اہم نکات",
    flashcards: "فلیش کارڈز",
    quiz: "MCQ کوئز",
    library: "میرے محفوظ نوٹس",
    save: "لائبریری میں محفوظ کریں",
    saved: "محفوظ ہو گیا ✓",
    open: "کھولیں",
    del: "حذف کریں",
    emptyLibrary: "ابھی کچھ محفوظ نہیں۔ اسٹڈی پیک بنائیں اور یہاں محفوظ کریں۔",
    exam: "امتحان کی الٹی گنتی",
    examDate: "امتحان کی تاریخ منتخب کریں",
    daysLeft: "دن باقی",
    today: "آج امتحان ہے — نیک خواہشات!",
    tapFlip: "کارڈ پلٹنے کے لیے ٹیپ کریں",
    score: "آپ کا اسکور",
    again: "نیا کوئز",
    correct: "درست!",
    wrong: "درست جواب:",
    how: "یہ کیسے کام کرتا ہے",
    howText:
      "StudyBuddy آپ کے نوٹس پڑھ کر اہم جملے اور کلیدی الفاظ نکالتا ہے، پھر ان سے فلیش کارڈز اور MCQ بناتا ہے۔ یہ آپ کے براؤزر میں چلتا ہے، اس لیے نوٹس پرائیویٹ رہتے ہیں۔",
  },
} as const;

interface SavedNote {
  id: string;
  title: string;
  subject: string;
  text: string;
  date: string;
}

const LS_KEY = "studybuddy-pk-notes";
const LS_EXAM = "studybuddy-pk-exam";
const LS_DRAFT = "studybuddy-pk-draft";
const MAX_TITLE = 80;

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const t = T[lang];
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Biology");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pack, setPack] = useState<StudyPack | null>(null);
  const [tab, setTab] = useState<Tab>("summary");
  const [library, setLibrary] = useState<SavedNote[]>([]);
  const [justSaved, setJustSaved] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const hydrated = useRef(false);
  const [examDate, setExamDate] = useState("");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) setLibrary(JSON.parse(raw) as SavedNote[]);
      const exam = localStorage.getItem(LS_EXAM);
      if (exam) setExamDate(exam);
      const draftRaw = localStorage.getItem(LS_DRAFT);
      if (draftRaw) {
        const d = JSON.parse(draftRaw) as {
          title?: string; subject?: string; text?: string; lang?: Lang;
        };
        if (d.title) setTitle(d.title.slice(0, MAX_TITLE));
        if (d.subject) setSubject(d.subject);
        if (d.text) setText(d.text);
        if (d.lang === "en" || d.lang === "ur") setLang(d.lang);
      }
    } catch {
      /* storage unavailable */
    }
    hydrated.current = true;
  }, []);

  // Persist draft + language so a reload does not lose work.
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(LS_DRAFT, JSON.stringify({ title, subject, text, lang }));
    } catch { /* ignore */ }
  }, [title, subject, text, lang]);

  const words = useMemo(() => wordCount(text), [text]);
  const daysLeft = examDate ? daysUntilExam(examDate) : null;
  const answered = Object.keys(answers).length;
  const score = pack
    ? pack.quiz.reduce((s, q, i) => s + (answers[i] === q.answerIndex ? 1 : 0), 0)
    : 0;

  function generate(source = text) {
    const v = validateText(source);
    if (v.error) {
      setError(v.error);
      setPack(null);
      return;
    }
    setError("");
    setPack(buildStudyPack(source));
    setAnswers({});
    setFlipped({});
    setTab("summary");
    setJustSaved(false);
    setSaveMsg("");
  }

  function loadSample(i: number) {
    const s = SAMPLES[i];
    setTitle(s.title);
    setSubject(s.subject);
    setText(s.text);
    generate(s.text);
  }

  function saveNote() {
    const cleanTitle = (title.trim() || "Untitled chapter").slice(0, MAX_TITLE);
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    if (library.some((n) => norm(n.title) === norm(cleanTitle) && norm(n.text) === norm(text))) {
      setSaveMsg(
        lang === "ur"
          ? "یہ نوٹس پہلے سے لائبریری میں محفوظ ہیں۔"
          : "Already in your library — this exact title and notes are saved."
      );
      setJustSaved(true);
      return;
    }
    setSaveMsg("");
    const note: SavedNote = {
      id: `${Date.now()}`,
      title: cleanTitle,
      subject,
      text,
      date: new Date().toISOString().slice(0, 10),
    };
    const next = [note, ...library].slice(0, 30);
    setLibrary(next);
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(next));
    } catch { /* ignore */ }
    setJustSaved(true);
  }

  function openNote(n: SavedNote) {
    setTitle(n.title);
    setSubject(n.subject);
    setText(n.text);
    generate(n.text);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteNote(id: string) {
    const next = library.filter((n) => n.id !== id);
    setLibrary(next);
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(next));
    } catch { /* ignore */ }
  }

  function pickExam(d: string) {
    setExamDate(d);
    try {
      localStorage.setItem(LS_EXAM, d);
    } catch { /* ignore */ }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-800 text-2xl shadow">📚</span>
            <h1 className="text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-4xl">
              StudyBuddy <span className="text-amber-600">PK</span>
            </h1>
          </div>
          <p className="mt-3 max-w-2xl text-base text-stone-700 sm:text-lg">{t.tagline}</p>
          <p className="mt-1 text-sm font-semibold text-emerald-800">🔒 {t.honest}</p>
        </div>
        <div className="flex overflow-hidden rounded-full border-2 border-emerald-800" role="group" aria-label="Language">
          {(["en", "ur"] as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              aria-pressed={lang === l}
              className={`px-4 py-2 text-sm font-bold cursor-pointer ${lang === l ? "bg-emerald-800 text-white" : "bg-white text-emerald-900"}`}
            >
              {l === "en" ? "English" : "اردو"}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Input */}
          <section className="card p-5 sm:p-6" aria-label={t.notes}>
            <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
              <label className="block">
                <span className="mb-1 flex items-center justify-between text-sm font-bold text-stone-700">
                  {t.title}
                  <span className={`text-xs font-semibold ${title.length >= MAX_TITLE ? "text-red-700" : "text-stone-400"}`}>
                    {title.length}/{MAX_TITLE}
                  </span>
                </span>
                <input
                  className="input"
                  value={title}
                  maxLength={MAX_TITLE}
                  onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE))}
                  placeholder="e.g. Photosynthesis"
                  aria-describedby="title-hint"
                />
                {title.length >= MAX_TITLE && (
                  <span id="title-hint" className="mt-1 block text-xs font-semibold text-red-700">
                    {lang === "ur" ? `عنوان زیادہ سے زیادہ ${MAX_TITLE} حروف کا ہو سکتا ہے۔` : `Title is at the ${MAX_TITLE}-character limit.`}
                  </span>
                )}
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-bold text-stone-700">{t.subject}</span>
                <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
                  {["Biology", "Physics", "Chemistry", "Mathematics", "Computer Science", "English", "Pakistan Studies", "Other"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-4 block">
              <span className="mb-1 flex items-center justify-between text-sm font-bold text-stone-700">
                {t.notes}
                <span className="chip">{words} {t.words}</span>
              </span>
              <textarea
                className="input notebook min-h-44 leading-8"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t.placeholder}
              />
            </label>
            {error && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 border border-red-200">
                {error}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button className="btn btn-primary" onClick={() => generate()}>
                ✨ {t.generate}
              </button>
              <span className="text-sm font-semibold text-stone-500">{t.sample}:</span>
              {SAMPLES.map((s, i) => (
                <button key={s.title} className="btn btn-soft" onClick={() => loadSample(i)}>
                  {s.subject}: {s.title}
                </button>
              ))}
              {pack && (
                <button className="btn btn-amber" onClick={saveNote} disabled={justSaved}>
                  {justSaved ? t.saved : `💾 ${t.save}`}
                </button>
              )}
            </div>
            {saveMsg && (
              <p role="status" className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 border border-amber-200">
                {saveMsg}
              </p>
            )}
          </section>

          {/* Results */}
          {pack && (
            <section className="card p-5 sm:p-6" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ["summary", `📝 ${t.summary}`],
                    ["keypoints", `🔑 ${t.keypoints}`],
                    ["flashcards", `🃏 ${t.flashcards}`],
                    ["quiz", `🎯 ${t.quiz} (${pack.quiz.length})`],
                  ] as [Tab, string][]
                ).map(([key, label]) => (
                  <button key={key} className={`tab ${tab === key ? "tab-active" : ""}`} onClick={() => setTab(key)} aria-pressed={tab === key}>
                    {label}
                  </button>
                ))}
                <span className="ml-auto chip">
                  {pack.words} {t.words} · ~{pack.readingMinutes} min
                </span>
              </div>

              {tab === "summary" && (
                <div className="mt-5 space-y-3">
                  {pack.summary.map((s, i) => (
                    <p key={i} className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 leading-relaxed">
                      {s}
                    </p>
                  ))}
                </div>
              )}

              {tab === "keypoints" && (
                <ul className="mt-5 space-y-3">
                  {pack.keywords.map((k) => (
                    <li key={k.key} className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
                      <span className="font-extrabold capitalize text-emerald-900">{k.term}</span>
                      <span className="chip ml-2">×{k.count}</span>
                      <p className="mt-1 text-sm leading-relaxed text-stone-700">{k.context}</p>
                    </li>
                  ))}
                </ul>
              )}

              {tab === "flashcards" && (
                <>
                  <p className="mt-4 text-sm font-semibold text-stone-500">{t.tapFlip}</p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    {pack.flashcards.map((c, i) => (
                      <button
                        key={i}
                        className={`flash text-left cursor-pointer ${flipped[i] ? "flash-flipped" : ""}`}
                        onClick={() => setFlipped((f) => ({ ...f, [i]: !f[i] }))}
                        aria-label={c.front}
                      >
                        <div className="flash-inner h-40">
                          <div className="flash-face absolute inset-0 grid place-items-center rounded-2xl bg-emerald-800 p-5 text-center font-bold text-white shadow">
                            {c.front}
                          </div>
                          <div className="flash-face flash-back grid place-items-center overflow-auto rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 text-sm leading-relaxed text-stone-800 shadow">
                            {c.back}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {tab === "quiz" && (
                <div className="mt-5 space-y-5">
                  {pack.quiz.length === 0 && (
                    <p className="font-semibold text-stone-600">
                      Not enough distinct keywords for a quiz yet — paste a longer chapter.
                    </p>
                  )}
                  {pack.quiz.map((q, qi) => {
                    const picked = answers[qi];
                    return (
                      <fieldset key={qi} className="rounded-2xl border border-stone-200 p-4">
                        <legend className="px-1 font-bold text-stone-800">
                          Q{qi + 1}. {q.question}
                        </legend>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, oi) => {
                            const isPicked = picked === oi;
                            const isAnswer = oi === q.answerIndex;
                            const cls =
                              picked === undefined
                                ? "border-stone-200 bg-white hover:border-emerald-400"
                                : isAnswer
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                                  : isPicked
                                    ? "border-red-400 bg-red-50 text-red-900"
                                    : "border-stone-200 bg-white opacity-70";
                            return (
                              <button
                                key={oi}
                                className={`rounded-xl border-2 px-4 py-2.5 text-left font-semibold cursor-pointer ${cls}`}
                                onClick={() => picked === undefined && setAnswers((a) => ({ ...a, [qi]: oi }))}
                                disabled={picked !== undefined}
                              >
                                {String.fromCharCode(65 + oi)}. {opt}
                              </button>
                            );
                          })}
                        </div>
                        {picked !== undefined && (
                          <p className={`mt-3 text-sm font-semibold ${picked === q.answerIndex ? "text-emerald-800" : "text-red-800"}`}>
                            {picked === q.answerIndex ? `✅ ${t.correct}` : `❌ ${t.wrong} ${q.term}.`} {q.explanation}
                          </p>
                        )}
                      </fieldset>
                    );
                  })}
                  {pack.quiz.length > 0 && (
                    <div className="flex flex-wrap items-center gap-4">
                      <p className="text-lg font-extrabold text-emerald-950">
                        {t.score}: {score}/{pack.quiz.length}
                        {answered === pack.quiz.length &&
                          (score === pack.quiz.length ? " 🏆 Perfect!" : score >= pack.quiz.length * 0.7 ? " 🌟 Great job!" : " 💪 Revise flashcards and try again!")}
                      </p>
                      <button
                        className="btn btn-soft"
                        onClick={() => {
                          setPack(buildStudyPack(text));
                          setAnswers({});
                        }}
                      >
                        🔀 {t.again}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          <section className="card p-5 sm:p-6">
            <h2 className="font-extrabold text-emerald-950">{t.how}</h2>
            <p className="mt-2 leading-relaxed text-stone-700">{t.howText}</p>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <section className="card p-5" aria-label={t.exam}>
            <h2 className="text-lg font-extrabold text-emerald-950">⏳ {t.exam}</h2>
            <label className="mt-3 block">
              <span className="mb-1 block text-sm font-bold text-stone-700">{t.examDate}</span>
              <input type="date" className="input" value={examDate} onChange={(e) => pickExam(e.target.value)} />
            </label>
            {daysLeft !== null && (
              <>
                <p className="mt-4 text-center">
                  {daysLeft === 0 ? (
                    <span className="text-xl font-extrabold text-emerald-800">{t.today}</span>
                  ) : daysLeft > 0 ? (
                    <>
                      <span className="block text-5xl font-extrabold text-emerald-800">{daysLeft}</span>
                      <span className="font-bold text-stone-600">{t.daysLeft}</span>
                    </>
                  ) : (
                    <span className="font-bold text-red-700">That date has passed.</span>
                  )}
                </p>
                <ul className="mt-4 space-y-2 text-sm leading-relaxed text-stone-700">
                  {revisionPlan(daysLeft).map((step, i) => (
                    <li key={i} className="rounded-lg bg-amber-50 border border-amber-100 px-3 py-2">{step}</li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card p-5" aria-label={t.library}>
            <h2 className="text-lg font-extrabold text-emerald-950">🗂️ {t.library}</h2>
            {library.length === 0 ? (
              <p className="mt-2 text-sm text-stone-600">{t.emptyLibrary}</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {library.map((n) => (
                  <li key={n.id} className="rounded-xl border border-stone-200 p-3">
                    <p className="font-bold text-stone-900">{n.title}</p>
                    <p className="text-xs font-semibold text-stone-500">
                      {n.subject} · {n.date} · {wordCount(n.text)} {t.words}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button className="btn btn-soft !px-3 !py-1.5 text-sm" onClick={() => openNote(n)}>{t.open}</button>
                      <button className="btn !px-3 !py-1.5 text-sm bg-red-50 text-red-700 border border-red-200" onClick={() => deleteNote(n.id)}>{t.del}</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <footer className="mt-10 border-t border-amber-200 pt-5 text-center text-sm font-semibold text-stone-600">
        StudyBuddy PK — built for Pakistani students 🇵🇰 · Summary · Flashcards · MCQ Quiz · Exam Countdown
      </footer>
    </main>
  );
}
