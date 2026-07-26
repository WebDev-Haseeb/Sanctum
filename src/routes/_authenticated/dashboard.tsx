import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  KeyRound,
  LogOut,
  Users,
  Copy,
  ArrowUpRight,
  DoorOpen,
  Trash2,
  Lock,
} from "lucide-react";

import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

type DirRoom = {
  id: string;
  room_name: string;
  owner_id: string;
  created_at: string;
  member_count: number;
};

function generatePin() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function Dashboard() {
  const { user } = useSession();
  const [rooms, setRooms] = useState<DirRoom[]>([]);
  const [myMemberships, setMyMemberships] = useState<Set<string>>(new Set());
  const [myPins, setMyPins] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [joinTarget, setJoinTarget] = useState<{ roomName?: string } | null>(null);
  const navigate = useNavigate();

  const loadRooms = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: dir, error: dErr }, { data: mems }, { data: owned }] = await Promise.all([
      supabase
        .from("rooms_directory")
        .select("id, room_name, owner_id, created_at, member_count")
        .order("created_at", { ascending: false }),
      supabase.from("room_members").select("room_id").eq("user_id", user.id),
      supabase.from("rooms").select("id, room_pin"),
    ]);
    if (dErr) toast.error(dErr.message);
    setRooms((dir ?? []) as DirRoom[]);
    setMyMemberships(new Set((mems ?? []).map((m) => m.room_id)));
    const pinMap: Record<string, string> = {};
    (owned ?? []).forEach((r) => (pinMap[r.id] = r.room_pin));
    setMyPins(pinMap);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const mine = useMemo(() => rooms.filter((r) => myMemberships.has(r.id)), [rooms, myMemberships]);
  const others = useMemo(
    () => rooms.filter((r) => !myMemberships.has(r.id)),
    [rooms, myMemberships],
  );

  return (
    <main className="min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
        <Link to="/" className="pill-ink flex items-center gap-2 px-4 py-2 text-sm font-semibold">
          <span className="inline-block h-2 w-2 rounded-full bg-lime" />
          Sanctum
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full border-[1.5px] border-ink bg-card px-3 py-1.5 text-xs font-mono sm:inline">
            {user?.email}
          </span>
          <button
            onClick={handleSignOut}
            className="pill-outline flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-widest transition hover:bg-ink hover:text-paper"
          >
            <LogOut className="h-3.5 w-3.5" /> leave
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 pb-24 md:px-10">
        <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
          <div className="card-brutal p-6 md:p-10">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              your rooms
            </div>
            <h1 className="mt-3 text-5xl leading-[0.95] tracking-[-0.045em] md:text-7xl">
              Small rooms.
              <br />
              <span className="marker">Big evenings.</span>
            </h1>
            <p className="mt-5 max-w-md text-sm text-muted-foreground md:text-base">
              Every room is out in the open. Only the PIN opens the door.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => setShowCreate(true)}
                className="shadow-brutal group inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-lime px-5 py-3 text-sm font-bold text-ink transition hover:-translate-y-0.5"
              >
                <Plus className="h-4 w-4" /> new room
                <ArrowUpRight className="h-4 w-4 transition group-hover:rotate-12" />
              </button>
              <button
                onClick={() => setJoinTarget({})}
                className="pill-outline shadow-brutal-sm inline-flex items-center gap-2 px-5 py-3 text-sm font-bold transition hover:-translate-y-0.5"
              >
                <KeyRound className="h-4 w-4" /> enter a PIN
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { n: rooms.length.toString(), l: "rooms lit" },
              { n: mine.length.toString(), l: "you are in" },
              { n: "2", l: "seats each" },
              { n: "6", l: "digit key" },
            ].map((s) => (
              <div key={s.l} className="card-brutal flex flex-col justify-between p-4">
                <div className="text-3xl font-black tracking-tight md:text-4xl">{s.n}</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {s.l}
                </div>
              </div>
            ))}
          </div>
        </div>

        <RoomSection
          title="Yours"
          caption="rooms you are already inside"
          rooms={mine}
          loading={loading}
          userId={user?.id}
          pins={myPins}
          onDeleted={loadRooms}
          onEnter={(r) => navigate({ to: "/room/$id", params: { id: r.id } })}
          empty="You are not inside any room yet. Create one, or ask for a PIN."
        />

        <RoomSection
          title="All rooms"
          caption="tap a card, then enter its PIN"
          rooms={others}
          loading={loading}
          userId={user?.id}
          pins={{}}
          onDeleted={loadRooms}
          onEnter={(r) => setJoinTarget({ roomName: r.room_name })}
          locked
          empty="No other rooms yet. Yours will show up here for anyone who has the PIN."
        />
      </section>

      {showCreate && (
        <CreateRoomDialog onClose={() => setShowCreate(false)} onCreated={loadRooms} />
      )}
      {joinTarget && (
        <JoinRoomDialog
          hintName={joinTarget.roomName}
          onClose={() => setJoinTarget(null)}
          onJoined={(id) => {
            setJoinTarget(null);
            navigate({ to: "/room/$id", params: { id } });
          }}
        />
      )}
    </main>
  );
}

function RoomSection({
  title,
  caption,
  rooms,
  loading,
  userId,
  pins,
  onDeleted,
  onEnter,
  locked,
  empty,
}: {
  title: string;
  caption: string;
  rooms: DirRoom[];
  loading: boolean;
  userId?: string;
  pins: Record<string, string>;
  onDeleted: () => void;
  onEnter: (r: DirRoom) => void;
  locked?: boolean;
  empty: string;
}) {
  return (
    <>
      <div className="mt-12 mb-4 flex items-end justify-between">
        <h2 className="text-2xl md:text-3xl">{title}</h2>
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {caption}
        </span>
      </div>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card-brutal h-44 animate-pulse bg-muted" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="card-brutal grid place-items-center px-8 py-16 text-center">
          <Users className="mb-4 h-8 w-8" />
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">{empty}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r, i) => (
            <RoomCard
              key={r.id}
              room={r}
              pin={pins[r.id]}
              isOwner={r.owner_id === userId}
              locked={locked}
              index={i}
              onDeleted={onDeleted}
              onEnter={() => onEnter(r)}
            />
          ))}
        </div>
      )}
    </>
  );
}

function RoomCard({
  room,
  pin,
  isOwner,
  locked,
  index,
  onDeleted,
  onEnter,
}: {
  room: DirRoom;
  pin?: string;
  isOwner: boolean;
  locked?: boolean;
  index: number;
  onDeleted: () => void;
  onEnter: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const tone = index % 3 === 0 ? "bg-lime" : index % 3 === 1 ? "bg-marker" : "bg-card";

  function copyPin(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!pin) return;
    navigator.clipboard.writeText(pin);
    setCopied(true);
    toast.success("PIN copied");
    setTimeout(() => setCopied(false), 1500);
  }

  async function deleteRoom(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 3000);
      return;
    }
    setDeleting(true);
    const { error } = await supabase.from("rooms").delete().eq("id", room.id);
    setDeleting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Room closed");
    onDeleted();
  }

  const created = new Date(room.created_at).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  return (
    <button
      onClick={onEnter}
      className={`card-brutal group flex flex-col justify-between p-6 text-left transition hover:-translate-x-1 hover:-translate-y-1 hover:shadow-brutal-lg ${tone}`}
    >
      <div>
        <div className="flex items-center justify-between">
          <span className="pill-ink px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
            {isOwner ? "yours" : locked ? "locked" : "shared"}
          </span>
          {locked ? (
            <Lock className="h-4 w-4 opacity-70" />
          ) : (
            <ArrowUpRight className="h-5 w-5 transition group-hover:rotate-12" />
          )}
        </div>
        <h3 className="mt-6 text-2xl leading-tight md:text-3xl">{room.room_name}</h3>
        <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-ink/60">
          opened {created} · {room.member_count}/2 seats
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between gap-2">
        {pin ? (
          <button
            onClick={copyPin}
            className="pill-outline flex items-center gap-1.5 bg-background px-3 py-1.5 font-mono text-xs tracking-widest hover:bg-ink hover:text-paper"
            title="Copy PIN"
          >
            {pin}
            <Copy className="h-3 w-3 opacity-60" />
            {copied && <span className="ml-1 text-[10px]">copied</span>}
          </button>
        ) : (
          <span className="pill-outline flex items-center gap-1.5 bg-background/60 px-3 py-1.5 font-mono text-xs tracking-widest text-muted-foreground">
            ••••••
          </span>
        )}
        <div className="flex items-center gap-2">
          {isOwner && (
            <span
              role="button"
              tabIndex={0}
              onClick={deleteRoom}
              aria-disabled={deleting}
              title={confirming ? "Tap again to confirm" : "Delete room"}
              className={`pill-outline flex h-8 cursor-pointer items-center gap-1 bg-background px-2.5 text-[10px] font-bold uppercase tracking-widest transition hover:bg-destructive hover:text-destructive-foreground ${
                confirming ? "bg-destructive text-destructive-foreground" : ""
              }`}
            >
              <Trash2 className="h-3 w-3" />
              {confirming ? "sure?" : ""}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-widest">
            {locked ? "enter PIN" : "enter"} <DoorOpen className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </button>
  );
}

function CreateRoomDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { user } = useSession();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || busy || !name.trim()) return;
    setBusy(true);
    for (let attempt = 0; attempt < 3; attempt++) {
      const pin = generatePin();
      const { error } = await supabase
        .from("rooms")
        .insert({ room_name: name.trim(), owner_id: user.id, room_pin: pin })
        .select("id")
        .single();
      if (!error) {
        toast.success("Room created");
        onCreated();
        onClose();
        setBusy(false);
        return;
      }
      if (!error.message.toLowerCase().includes("room_pin")) {
        toast.error(error.message);
        setBusy(false);
        return;
      }
    }
    toast.error("Couldn't generate a unique PIN. Try again.");
    setBusy(false);
  }

  return (
    <Modal onClose={onClose} title="New room" accent="lime">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            room name
          </span>
          <input
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="our little corner"
            className="w-full rounded-2xl border-[1.5px] border-ink bg-card px-4 py-3 text-sm outline-none focus:bg-marker/20"
          />
        </label>
        <p className="text-xs text-muted-foreground">
          A 6-digit PIN will be generated for you. Share it with one person, that's it.
        </p>
        <button
          disabled={busy}
          className="shadow-brutal w-full rounded-full border-[1.5px] border-ink bg-lime py-3 text-sm font-bold text-ink transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          Light the candle
        </button>
      </form>
    </Modal>
  );
}

function JoinRoomDialog({
  onClose,
  onJoined,
  hintName,
}: {
  onClose: () => void;
  onJoined: (id: string) => void;
  hintName?: string;
}) {
  const { user } = useSession();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    if (!/^\d{6}$/.test(pin)) {
      toast.error("PIN must be 6 digits");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc("join_room_by_pin", { _pin: pin });
    setBusy(false);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("full")) toast.error("This room is already full");
      else if (msg.includes("no room")) toast.error("Wrong PIN");
      else toast.error(error.message);
      return;
    }
    onJoined(data as string);
  }

  return (
    <Modal
      onClose={onClose}
      title={hintName ? `Enter "${hintName}"` : "Enter a room"}
      accent="marker"
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            6-digit PIN
          </span>
          <input
            required
            autoFocus
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            className="w-full rounded-2xl border-[1.5px] border-ink bg-card px-4 py-3 text-center font-mono text-2xl tracking-[0.6em] outline-none focus:bg-marker/20"
          />
        </label>
        <button
          disabled={busy}
          className="shadow-brutal w-full rounded-full border-[1.5px] border-ink bg-lime py-3 text-sm font-bold text-ink transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          Step inside
        </button>
      </form>
    </Modal>
  );
}

function Modal({
  onClose,
  title,
  accent,
  children,
}: {
  onClose: () => void;
  title: string;
  accent: "lime" | "marker";
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="card-brutal w-full max-w-md p-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-3xl">{title}</h2>
          <span
            className={`pill-ink px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${accent === "lime" ? "!bg-lime !text-ink" : "!bg-marker !text-ink"}`}
          >
            {accent === "lime" ? "create" : "join"}
          </span>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
