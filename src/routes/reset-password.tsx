import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Account sign in — Aestholic" },
      { name: "description", content: "Aestholic sign-in uses Google authentication." },
      { property: "og:title", content: "Account sign in — Aestholic" },
      { property: "og:description", content: "Aestholic sign-in uses Google authentication." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-3xl border bg-card p-6 shadow-card sm:p-8">
        <h1 className="text-2xl font-bold">Password reset isn't needed</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Aestholic uses Google sign-in through Firebase Authentication. Return to the sign-in
          page to continue with your Google account.
        </p>
        <Link
          to="/auth"
          className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full border border-border bg-brand-gradient text-sm font-semibold text-on-brand shadow-glow hover:brightness-[0.98]"
        >
          Go to sign in
        </Link>
      </div>
    </div>
  );
}
