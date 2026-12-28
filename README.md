# StudyBuddy PK 📚

Turn your chapter notes into a **summary, key points, flashcards and an MCQ quiz** — built for Pakistani Intermediate and board students.

**Live demo:** TODO: add Vercel URL after deploying.

> Built for **Cosmo Hacks 2026** (theme: Tech for Student & Community Life).

## Features

- 📝 **Smart summary** — the most important sentences from your notes, picked by keyword scoring
- 🔑 **Key points** — the chapter's main keywords with the sentence that explains each one
- 🃏 **Flashcards** — tap to flip, keyword on the front, explanation on the back
- 🎯 **MCQ quiz** — fill-in-the-blank questions generated from your text, instant feedback, explanations and score
- 🗂️ **Saved notes library** — save chapters in your browser and reopen them for revision
- ⏳ **Exam countdown** — pick your exam date, see days left and a revision plan
- 🌐 **English / اردو** UI toggle
- 📖 Two built-in sample chapters (Photosynthesis, Newton's Laws) to try instantly

## How it works

StudyBuddy is **smart study tools that work right in your browser** — it is not a chatbot and uses no paid AI API. It reads your notes, scores sentences by keyword importance, extracts the chapter's key terms, and builds flashcards and cloze-style MCQs with distractors taken from other keywords in the same chapter.

**Privacy:** no data leaves your device. Notes are saved only in your browser's localStorage. No account, no env variables, no secrets.

## Tech stack

- Next.js (App Router) + TypeScript
- Tailwind CSS 4
- Pure TypeScript study engine in `lib/study.ts` with Node test-runner tests
- Security headers (CSP, frame denial, nosniff) in `next.config.ts`

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

```bash
npm test        # study-engine tests
npm run build   # production build
```

## Limits (honest)

- Extractive, not generative: the summary reuses your own sentences, so quality depends on the notes you paste (minimum 40 words).
- MCQ distractors come from the same chapter's keywords — good for revision, not a replacement for past papers.
- Saved notes live in one browser only (localStorage), max 30 notes.
- Urdu toggle covers main UI labels; generated study material stays in the language of your notes.
