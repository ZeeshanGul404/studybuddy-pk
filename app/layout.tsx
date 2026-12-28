import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyBuddy PK — Summary, Flashcards & MCQ Quiz from Your Notes",
  description:
    "Paste your chapter notes and get a smart summary, key points, flashcards and an MCQ quiz. Built for Pakistani Intermediate and board students. Works in your browser — no data leaves your device.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
