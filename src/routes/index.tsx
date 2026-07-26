import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useSession } from "@/hooks/useSession";
import { ArrowUpRight, Play, MessageSquare, Heart, Sparkles, Lock, Users, Zap } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Sanctum, the small internet for two" },
      {
        name: "description",
        content:
          "A private, invitation-only room for two. Watch YouTube in sync, chat live, react in real time.",
      },
      { property: "og:title", content: "Sanctum, the small internet for two" },
      {
        property: "og:description",
        content: "A private room for two. Watch, talk, react, together across any distance.",
      },

      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Landing() {
  const { user, loading } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [loading, user, navigate]);

  return (
    <main className="min-h-screen">
      {/* Nav */}
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
        <div className="pill-ink flex items-center gap-2 px-4 py-2 text-sm font-semibold">
          <span className="inline-block h-2 w-2 rounded-full bg-lime" />
          Sanctum
          <span className="ml-1 text-[10px] font-normal text-paper/60">.app</span>
        </div>
        <div className="hidden items-center gap-1 md:flex">
          {[
            { label: "Rooms", href: "#rooms" },
            { label: "How it works", href: "#how" },
            { label: "Manifesto", href: "#manifesto" },
          ].map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-paper"
            >
              {item.label}
            </a>
          ))}
        </div>
        <Link
          to="/auth"
          className="pill-outline flex items-center gap-1.5 px-4 py-2 text-sm font-semibold transition hover:bg-ink hover:text-paper"
        >
          Enter <ArrowUpRight className="h-4 w-4" />
        </Link>
      </nav>

      {/* Ticker */}
      <div className="wavy-ticker border-y-[1.5px] border-ink bg-ink text-paper">
        <div className="flex overflow-hidden py-4">
          <div className="marquee-track flex shrink-0 items-center gap-14 whitespace-nowrap pl-14 text-xs font-semibold uppercase tracking-[0.28em]">
            {Array.from({ length: 3 })
              .flatMap((_, i) => [
                { k: `${i}-1`, t: "invitation only" },
                { k: `${i}-2`, t: "two seats" },
                { k: `${i}-3`, t: "youtube in sync" },
                { k: `${i}-4`, t: "no algorithm" },
              ])
              .map((x) => (
                <span key={x.k} className="ticker-wave-item gap-14">
                  <span>{x.t}</span>
                  <span className="text-lime">◆</span>
                </span>
              ))}
          </div>
        </div>
      </div>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-5 pt-16 pb-24 md:px-10 md:pt-24">
        <div className="mb-6 flex flex-wrap gap-3">
          <span className="pill-outline shadow-brutal-sm inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-lime" />
            for two · not two hundred
          </span>
          <span className="pill-ink inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest">
            invitation only
          </span>
        </div>

        <h1 className="max-w-5xl text-[52px] leading-[0.95] tracking-[-0.045em] md:text-[104px]">
          The <span className="marker">small</span> internet.
          <br />
          Quietly <span className="marker">shared.</span>
        </h1>

        <p className="mt-8 max-w-xl text-base text-muted-foreground md:text-lg">
          Sanctum is a private room built for exactly two people. Watch YouTube together in sync,
          chat live, and throw reactions across the miles. No feeds, no followers, no third wheel.
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link
            to="/auth"
            className="shadow-brutal group inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-lime px-6 py-3.5 text-sm font-bold text-ink transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-brutal-lg active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            Enter your room
            <ArrowUpRight className="h-4 w-4 transition group-hover:rotate-12" />
          </Link>
          <a
            href="#how"
            className="pill-outline shadow-brutal-sm inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold transition hover:-translate-y-0.5"
          >
            How it works
          </a>
          <span className="ml-2 text-xs text-muted-foreground">
            No signup. Accounts are handed out, not opened.
          </span>
        </div>

        {/* Stat strip */}
        <div className="mt-16 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { n: "2", l: "seats per room, hard cap" },
            { n: "6", l: "digit pin, the whole lock" },
            { n: "0ms", l: "drift, youtube in sync" },
            { n: "24/7", l: "the candle stays lit" },
          ].map((s) => (
            <div key={s.l} className="card-brutal px-5 py-6">
              <div className="text-4xl font-black tracking-tight md:text-5xl">{s.n}</div>
              <div className="mt-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                {s.l}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Big product mock */}
      <section id="rooms" className="mx-auto max-w-7xl scroll-mt-8 px-5 pb-24 md:px-10">
        <div className="card-brutal overflow-hidden">
          <div className="flex items-center gap-2 border-b-[1.5px] border-ink bg-muted px-5 py-3">
            <span className="h-3 w-3 rounded-full border-[1.5px] border-ink bg-destructive" />
            <span className="h-3 w-3 rounded-full border-[1.5px] border-ink bg-marker" />
            <span className="h-3 w-3 rounded-full border-[1.5px] border-ink bg-lime" />
            <span className="ml-3 text-xs font-mono text-muted-foreground">
              sanctum.app/room/•••••
            </span>
          </div>
          <div className="grid gap-0 md:grid-cols-[1.6fr_1fr]">
            <div className="relative border-b-[1.5px] border-ink md:border-b-0 md:border-r-[1.5px]">
              <div className="aspect-video bg-ink">
                <div className="flex h-full items-center justify-center">
                  <div className="pill-outline flex items-center gap-2 border-paper bg-transparent px-5 py-2.5 text-sm font-semibold text-paper">
                    <Play className="h-4 w-4 fill-paper" /> Now playing · together
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-ink bg-card px-5 py-4">
                <div>
                  <div className="text-sm font-bold">Late night, one screen.</div>
                  <div className="text-xs text-muted-foreground">Queue · 3 up next</div>
                </div>
                <div className="flex items-center gap-2">
                  <button className="pill-outline h-9 w-9 grid place-items-center">
                    <Play className="h-4 w-4" />
                  </button>
                  <button className="pill-ink h-9 px-4 text-xs font-bold">SYNC</button>
                </div>
              </div>
            </div>
            <div className="flex flex-col bg-card">
              <div className="border-b-[1.5px] border-ink px-5 py-4">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  room · two seats
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-ink bg-lime text-xs font-bold">
                    A
                  </div>
                  <div className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-ink bg-marker text-xs font-bold">
                    M
                  </div>
                  <div className="ml-auto flex items-center gap-1 text-xs font-semibold">
                    <span className="pulse-ring inline-block h-2 w-2 rounded-full bg-lime" />
                    both here
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-3 px-5 py-4">
                <ChatBubble side="left" tone="marker">
                  saved this one for us
                </ChatBubble>
                <ChatBubble side="right" tone="lime">
                  pressing play in 3…
                </ChatBubble>
                <ChatBubble side="left" tone="marker">
                  🕯️
                </ChatBubble>
                <ChatBubble side="right" tone="lime">
                  okay we're synced
                </ChatBubble>
                <div className="text-[11px] italic text-muted-foreground">M is typing…</div>
              </div>
              <div className="flex items-center gap-2 border-t-[1.5px] border-ink px-4 py-3">
                <input
                  className="flex-1 rounded-full border-[1.5px] border-ink bg-background px-4 py-2 text-sm outline-none focus:bg-marker/30"
                  placeholder="say something small"
                  readOnly
                />
                <button className="pill-ink grid h-9 w-9 place-items-center">
                  <Heart className="h-4 w-4 fill-lime text-lime" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-8 px-5 pb-24 md:px-10">
        <div className="mb-10 flex items-end justify-between gap-4">
          <h2 className="text-4xl md:text-6xl">
            Three steps.
            <br />
            One <span className="marker">private</span> room.
          </h2>
          <div className="hidden text-right text-xs font-semibold uppercase tracking-widest text-muted-foreground md:block">
            ~ 45 seconds
            <br />
            start to sync
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Lock,
              n: "01",
              t: "Sign in",
              d: "No public signup. Use the credentials that came with your invitation.",
            },
            {
              icon: Users,
              n: "02",
              t: "Open a room",
              d: "Name it. Get a 6-digit PIN. Send it to exactly one person.",
            },
            {
              icon: Zap,
              n: "03",
              t: "Press play",
              d: "Drop a YouTube link. It plays in lockstep, pause, seek, next, together.",
            },
          ].map((s) => (
            <div key={s.n} className="card-brutal p-6">
              <div className="flex items-center justify-between">
                <div className="pill-ink px-3 py-1 text-[11px] font-bold tracking-widest">
                  {s.n}
                </div>
                <s.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-6 text-2xl">{s.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature grid */}
      <section id="manifesto" className="mx-auto max-w-7xl scroll-mt-8 px-5 pb-24 md:px-10">
        <div className="grid gap-5 md:grid-cols-6">
          <FeatureCard
            className="md:col-span-4 bg-lime"
            eyebrow="Perfectly in sync"
            icon={<Play className="h-5 w-5" />}
            title="YouTube, but the two of you press play at the same time."
            body="Play, pause, seek, next, playback speed, queue. Every action ripples to the other side instantly. No countdowns. No 'wait, are you there yet?'"
          />
          <FeatureCard
            className="md:col-span-2"
            eyebrow="Live chat"
            icon={<MessageSquare className="h-5 w-5" />}
            title="Read receipts. Typing dots. The tiny things."
            body="A single, quiet thread. Just for the two of you."
          />
          <FeatureCard
            className="md:col-span-2 bg-marker"
            eyebrow="Reactions"
            icon={<Heart className="h-5 w-5" />}
            title="Little fires. Floating hearts."
            body="Emoji that float up between you the moment you tap them."
          />
          <FeatureCard
            className="md:col-span-4"
            eyebrow="On the way"
            icon={<Sparkles className="h-5 w-5" />}
            title="Voice channel, coming next."
            body="WebRTC voice, always on, low latency. Video, group rooms, and the rest of the noisy internet stay firmly out."
          />
        </div>
      </section>

      {/* Manifesto CTA */}
      <section className="mx-auto max-w-7xl px-5 pb-24 md:px-10">
        <div className="card-brutal bg-ink p-8 text-paper md:p-14">
          <div className="grid items-center gap-8 md:grid-cols-[2fr_1fr]">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-lime">
                the manifesto
              </div>
              <h2 className="mt-4 text-4xl leading-[0.95] tracking-[-0.04em] md:text-6xl">
                The internet got loud.
                <br />
                <span className="marker text-ink">Yours doesn't have to.</span>
              </h2>
              <p className="mt-6 max-w-xl text-sm text-paper/70 md:text-base">
                Two seats. One 6-digit key. Everything else stays out: no algorithm, no followers,
                no "explore" tab pretending to know you. Just a small, lit room for the person on
                the other end of the line.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <Link
                to="/auth"
                className="shadow-brutal-lg group inline-flex items-center justify-between gap-3 rounded-full border-[1.5px] border-paper bg-lime px-6 py-4 text-sm font-bold text-ink transition hover:-translate-y-0.5"
              >
                Enter your room
                <ArrowUpRight className="h-5 w-5 transition group-hover:rotate-12" />
              </Link>
              <span className="text-center text-[11px] text-paper/60">
                invitation only, no signup form
              </span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t-[1.5px] border-ink">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-muted-foreground md:flex-row md:px-10">
          <div>© Sanctum. A small, quiet corner of the internet.</div>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-ink">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

function ChatBubble({
  side,
  tone,
  children,
}: {
  side: "left" | "right";
  tone: "lime" | "marker";
  children: React.ReactNode;
}) {
  const bg = tone === "lime" ? "bg-lime" : "bg-marker";
  return (
    <div className={`flex ${side === "right" ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl border-[1.5px] border-ink px-3 py-1.5 text-sm ${bg}`}
      >
        {children}
      </div>
    </div>
  );
}

function FeatureCard({
  className = "",
  eyebrow,
  icon,
  title,
  body,
}: {
  className?: string;
  eyebrow: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className={`card-brutal flex flex-col justify-between gap-6 p-6 md:p-8 ${className}`}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-widest">{eyebrow}</span>
        <span className="grid h-9 w-9 place-items-center rounded-full border-[1.5px] border-ink bg-card">
          {icon}
        </span>
      </div>
      <div>
        <h3 className="text-2xl leading-tight md:text-3xl">{title}</h3>
        <p className="mt-3 text-sm text-ink/70">{body}</p>
      </div>
    </div>
  );
}
