import { createFileRoute } from "@tanstack/react-router";
import StudentSignup from "../signup/StudentSignup";

export const Route = createFileRoute("/student/signup")({
  head: () => ({
    meta: [
      { title: "Student Learning Portal — Jaago Portal" },
      {
        name: "description",
        content: "Jaago Student Learning Portal: enrollment, 14-day attendance calendar, verified homework, curriculum materials, and XP leaderboard.",
      },
      { property: "og:title", content: "Student Learning Portal — Jaago Portal" },
      {
        property: "og:description",
        content: "Jaago Student Learning Portal: enrollment, 14-day attendance calendar, verified homework, curriculum materials, and XP leaderboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StudentSignup,
});
