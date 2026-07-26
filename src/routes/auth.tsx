import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Sign in · Sanctum" },
      {
        name: "description",
        content: "Sign in to your Sanctum. Invitation only, no public signup.",
      },
      { property: "og:title", content: "Sign in · Sanctum" },
      {
        property: "og:description",
        content: "Sign in to your private room. Invitation only.",
      },

      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { user, loading } = useSession();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [loading, user, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);
    if (error) {
      toast.error("Sign-in failed", { description: error.message });
      return;
    }
    toast.success("Welcome back");
    navigate({ to: "/dashboard" });
  }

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
          ← back
        </Link>
      </nav>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-10 pb-24 md:grid-cols-2 md:px-10 md:pt-20">
        <div className="flex flex-col justify-center">
          <span className="pill-outline shadow-brutal-sm inline-flex w-fit items-center gap-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest">
            <Lock className="h-3 w-3" />
            invitation only
          </span>
          <h1 className="mt-6 text-5xl leading-[0.95] tracking-[-0.045em] md:text-7xl">
            Come <span className="marker">back</span>
            <br />
            inside.
          </h1>
          <p className="mt-6 max-w-md text-sm text-muted-foreground md:text-base">
            Sanctum has no signup form. Your account was handed to you. Use those credentials to
            open the door.
          </p>
        </div>

        <div className="card-brutal p-6 md:p-8">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              sign in
            </div>
            <div className="pill-ink px-3 py-1 text-[10px] font-bold tracking-widest">
              ROOM · READY
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Field label="email">
              <input
                type="email"
                required
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@somewhere.small"
                className="w-full rounded-2xl border-[1.5px] border-ink bg-card px-4 py-3 text-sm outline-none focus:bg-marker/20"
              />
            </Field>
            <Field label="password">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border-[1.5px] border-ink bg-card px-4 py-3 text-sm outline-none focus:bg-marker/20"
              />
            </Field>

            <button
              type="submit"
              disabled={submitting}
              className="shadow-brutal group flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-ink bg-lime py-3.5 text-sm font-bold text-ink transition hover:-translate-y-0.5 hover:shadow-brutal-lg disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Enter Sanctum
              <ArrowUpRight className="h-4 w-4 transition group-hover:rotate-12" />
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] text-muted-foreground">
            no public sign-ups · accounts arrive by invitation
          </p>
        </div>
      </section>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
