import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({
    meta: [
      { title: "Privacy · Sanctum" },
      {
        name: "description",
        content: "A simple privacy note for Sanctum, the private room for two.",
      },
      { property: "og:title", content: "Privacy · Sanctum" },
      {
        property: "og:description",
        content: "A simple privacy note for Sanctum, the private room for two.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function PrivacyPage() {
  return (
    <main className="min-h-screen">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
        <Link to="/" className="pill-ink flex items-center gap-2 px-4 py-2 text-sm font-semibold">
          <span className="inline-block h-2 w-2 rounded-full bg-lime" />
          Sanctum
        </Link>
        <Link
          to="/"
          className="text-xs font-semibold uppercase tracking-widest text-muted-foreground hover:text-ink"
        >
          ← home
        </Link>
      </nav>

      <section className="mx-auto max-w-3xl px-5 pt-12 pb-24 md:px-10 md:pt-20">
        <span className="pill-outline shadow-brutal-sm inline-flex w-fit px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest">
          privacy
        </span>
        <h1 className="mt-6 text-5xl leading-[0.95] tracking-[-0.045em] md:text-7xl">
          Simple by <span className="marker">design.</span>
        </h1>
        <div className="card-brutal mt-10 space-y-6 p-6 text-sm leading-6 text-muted-foreground md:p-8">
          <p>
            Sanctum is a private system for invited users. We only keep what the room needs to work:
            your account identity, rooms, membership, queue items, messages, and realtime
            interaction state.
          </p>
          <p>
            Room content is protected by sign-in and room membership rules. A room is intended for
            exactly two people, and its data is not public.
          </p>
          <p>
            We do not run public profiles, social discovery, follower feeds, or advertising surfaces
            inside Sanctum.
          </p>
          <p>
            If access needs to change, the private project administrator can remove a member or
            account directly.
          </p>
        </div>
      </section>
    </main>
  );
}
