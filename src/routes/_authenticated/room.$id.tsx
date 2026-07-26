import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { toast } from "sonner";
import EmojiPicker, { EmojiStyle, Theme } from "emoji-picker-react";
import {
  ArrowLeft,
  Flame,
  Send,
  Plus,
  Play,
  Pause,
  SkipForward,
  Trash2,
  Users,
  Check,
  CheckCheck,
  Smile,
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  KeyRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { extractYouTubeId, fetchYouTubeMeta } from "@/lib/youtube";

export const Route = createFileRoute("/_authenticated/room/$id")({
  component: RoomPage,
});

type RoomRow = { id: string; room_name: string; owner_id: string; room_pin?: string };
type QueueRow = {
  id: string;
  room_id: string;
  youtube_video_id: string;
  title: string;
  thumbnail: string | null;
  added_by: string;
  position: number;
  created_at: string;
};
type MessageRow = {
  id: string;
  room_id: string;
  sender_id: string;
  message: string;
  read_by: string[] | unknown;
  created_at: string;
};
type ProfileRow = { id: string; display_name: string; avatar_url: string | null };

type SyncEvent =
  | { type: "play"; t: number; at: number; from: string }
  | { type: "pause"; t: number; at: number; from: string }
  | { type: "seek"; t: number; at: number; from: string }
  | { type: "rate"; rate: number; at: number; from: string };

type ReactionEvent = { emoji: string; from: string };
type TypingEvent = { from: string; typing: boolean };
type ActivityEvent = {
  kind: "play" | "pause" | "seek" | "joined" | "left" | "queued" | "skipped";
  from: string;
  at: number;
  label?: string;
};

type ActivityItem = { kind: "activity"; id: string; at: string; event: ActivityEvent };
type ChatItem = { kind: "message"; id: string; at: string; msg: MessageRow };
type TimelineItem = ChatItem | ActivityItem;

function RoomPage() {
  const { id: roomId } = Route.useParams();
  const { user } = useSession();
  const navigate = useNavigate();

  const [room, setRoom] = useState<RoomRow | null>(null);
  const [access, setAccess] = useState<"loading" | "member" | "locked" | "missing">("loading");
  const [members, setMembers] = useState<ProfileRow[]>([]);
  const [queue, setQueue] = useState<QueueRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [presence, setPresence] = useState<Record<string, { online_at: string; voice?: boolean }>>(
    {},
  );
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const [floatingReactions, setFloatingReactions] = useState<{ id: string; emoji: string }[]>([]);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const suppressRef = useRef(false);

  const currentVideo = queue[0];
  const otherMember = useMemo(() => members.find((m) => m.id !== user?.id), [members, user]);
  const otherPresent = otherMember ? Boolean(presence[otherMember.id]) : false;

  const pushActivity = useCallback((event: ActivityEvent) => {
    setActivities((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        last.event.kind === event.kind &&
        last.event.from === event.from &&
        event.at - last.event.at < 1500
      ) {
        return prev;
      }
      const item: ActivityItem = {
        kind: "activity",
        id: crypto.randomUUID(),
        at: new Date(event.at).toISOString(),
        event,
      };
      return [...prev, item].slice(-80);
    });
  }, []);

  const reloadQueue = useCallback(async () => {
    const { data } = await supabase
      .from("queue")
      .select("*")
      .eq("room_id", roomId)
      .order("position", { ascending: true });
    setQueue((data ?? []) as QueueRow[]);
  }, [roomId]);

  /* ---------- access + initial load ---------- */
  const loadRoom = useCallback(async () => {
    if (!user) return;
    const { data: r, error } = await supabase
      .from("rooms_directory")
      .select("id, room_name, owner_id")
      .eq("id", roomId)
      .maybeSingle();
    if (error || !r) {
      setAccess("missing");
      return;
    }
    setRoom(r as RoomRow);

    const { data: mems } = await supabase
      .from("room_members")
      .select("user_id")
      .eq("room_id", roomId);
    const ids = (mems ?? []).map((m) => m.user_id);
    const isMember = ids.includes(user.id);
    if (!isMember) {
      setAccess("locked");
      return;
    }
    setAccess("member");

    if (ids.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", ids);
      setMembers(profs ?? []);
    }

    const { data: q } = await supabase
      .from("queue")
      .select("*")
      .eq("room_id", roomId)
      .order("position", { ascending: true });
    setQueue((q ?? []) as QueueRow[]);

    const { data: msgs } = await supabase
      .from("messages")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true })
      .limit(200);
    setMessages((msgs ?? []) as MessageRow[]);

    // fetch pin if owner
    if ((r as RoomRow).owner_id === user.id) {
      const { data: full } = await supabase
        .from("rooms")
        .select("room_pin")
        .eq("id", roomId)
        .maybeSingle();
      if (full) setRoom((prev) => (prev ? { ...prev, room_pin: full.room_pin } : prev));
    }
  }, [roomId, user]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  /* ---------- realtime ---------- */
  useEffect(() => {
    if (!user || access !== "member" || !room) return;
    const ch = supabase.channel(`room:${roomId}`, {
      config: { presence: { key: user.id } },
    });
    channelRef.current = ch;

    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState() as unknown as Record<
        string,
        { online_at: string; voice?: boolean }
      >;
      setPresence((prev) => {
        const prevIds = new Set(Object.keys(prev));
        const nextIds = new Set(Object.keys(state));
        nextIds.forEach((id) => {
          if (id !== user.id && !prevIds.has(id)) {
            pushActivity({ kind: "joined", from: id, at: Date.now() });
            // If newcomer joined, sync our current player state to them
            if (playerRef.current) {
              const t = playerRef.current.getCurrentTime?.() ?? 0;
              const state = playerRef.current.getPlayerState?.();
              broadcast({
                type: state === 1 ? "play" : "pause",
                t,
                at: Date.now(),
                from: user.id,
              });
            }
          }
        });
        prevIds.forEach((id) => {
          if (id !== user.id && !nextIds.has(id)) {
            pushActivity({ kind: "left", from: id, at: Date.now() });
          }
        });
        return state;
      });
    });

    ch.on("broadcast", { event: "sync" }, ({ payload }) => {
      applyRemoteSync(payload as SyncEvent);
      const ev = payload as SyncEvent;
      if (ev.from !== user.id && ev.type !== "rate")
        pushActivity({ kind: ev.type, from: ev.from, at: Date.now() });
    });

    ch.on("broadcast", { event: "reaction" }, ({ payload }) => {
      const p = payload as ReactionEvent;
      const id = crypto.randomUUID();
      setFloatingReactions((prev) => [...prev, { id, emoji: p.emoji }]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2500);
    });

    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      const p = payload as TypingEvent;
      if (p.from === user.id) return;
      setTyping((prev) => ({ ...prev, [p.from]: p.typing }));
    });

    ch.on("broadcast", { event: "activity" }, ({ payload }) => {
      const p = payload as ActivityEvent;
      if (p.from === user.id) return;
      pushActivity(p);
      if (p.kind === "skipped") {
        suppressRef.current = true;
        try {
          (playerRef.current as unknown as { stopVideo?: () => void })?.stopVideo?.();
        } catch {
          /* ignore */
        }
        reloadQueue();
        setTimeout(() => (suppressRef.current = false), 800);
      }
    });

    ch.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
      (payload) => {
        if (payload.eventType === "INSERT") {
          setMessages((prev) =>
            prev.some((m) => m.id === (payload.new as MessageRow).id)
              ? prev
              : [...prev, payload.new as MessageRow],
          );
        } else if (payload.eventType === "UPDATE") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === (payload.new as MessageRow).id ? (payload.new as MessageRow) : m,
            ),
          );
        }
      },
    );

    ch.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "queue", filter: `room_id=eq.${roomId}` },
      async () => {
        reloadQueue();
      },
    );

    ch.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` },
      async () => {
        const { data: mems } = await supabase
          .from("room_members")
          .select("user_id")
          .eq("room_id", roomId);
        const ids = (mems ?? []).map((m) => m.user_id);
        if (ids.length) {
          const { data: profs } = await supabase
            .from("profiles")
            .select("id, display_name, avatar_url")
            .in("id", ids);
          setMembers(profs ?? []);
        }
      },
    );

    ch.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await ch.track({ online_at: new Date().toISOString(), voice: false });
      }
    });

    return () => {
      supabase.removeChannel(ch);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, user, access, room?.id, reloadQueue]);

  /* ---------- YouTube IFrame API ---------- */
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ((window as unknown as { YT?: { Player?: unknown } }).YT?.Player) return;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }, []);

  useEffect(() => {
    if (!currentVideo || !playerContainerRef.current) {
      if (playerRef.current) {
        playerRef.current.destroy?.();
        playerRef.current = null;
      }
      return;
    }
    let cancelled = false;

    function mount() {
      if (cancelled || !playerContainerRef.current || !currentVideo) return;
      if (playerRef.current) {
        try {
          playerRef.current.loadVideoById?.(currentVideo.youtube_video_id);
        } catch {
          /* ignore */
        }
        return;
      }
      const w = window as unknown as {
        YT: { Player: new (el: Element, opts: unknown) => YT.Player };
      };
      playerRef.current = new w.YT.Player(playerContainerRef.current, {
        videoId: currentVideo.youtube_video_id,
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onStateChange: (e: { data: number }) => {
            if (!playerRef.current || !user) return;
            if (e.data === 1) setIsPlaying(true);
            else if (e.data === 2 || e.data === 0) setIsPlaying(false);
            if (suppressRef.current) return;
            const t = playerRef.current.getCurrentTime?.() ?? 0;
            if (e.data === 1) broadcast({ type: "play", t, at: Date.now(), from: user.id });
            else if (e.data === 2) broadcast({ type: "pause", t, at: Date.now(), from: user.id });
            else if (e.data === 0) advanceQueue();
          },
          onPlaybackRateChange: (e: { data: number }) => {
            if (!user || suppressRef.current) return;
            broadcast({ type: "rate", rate: e.data, at: Date.now(), from: user.id });
          },
        },
      });
    }

    function wait() {
      if ((window as unknown as { YT?: { Player?: unknown } }).YT?.Player) mount();
      else setTimeout(wait, 200);
    }
    wait();

    return () => {
      cancelled = true;
      if (playerRef.current) {
        try {
          playerRef.current.destroy?.();
        } catch {
          /* ignore */
        }
        playerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVideo?.youtube_video_id]);

  function broadcast(ev: SyncEvent) {
    channelRef.current?.send({ type: "broadcast", event: "sync", payload: ev });
  }

  function applyRemoteSync(ev: SyncEvent) {
    if (ev.from === user?.id) return;
    const p = playerRef.current;
    if (!p) return;
    suppressRef.current = true;
    try {
      const now = Date.now();
      if (ev.type === "play") {
        const targetT = ev.t + (now - ev.at) / 1000;
        p.seekTo?.(targetT, true);
        p.playVideo?.();
      } else if (ev.type === "pause") {
        p.seekTo?.(ev.t, true);
        p.pauseVideo?.();
      } else if (ev.type === "seek") {
        p.seekTo?.(ev.t, true);
      } else if (ev.type === "rate") {
        (p as unknown as { setPlaybackRate?: (r: number) => void }).setPlaybackRate?.(ev.rate);
      }
    } finally {
      setTimeout(() => (suppressRef.current = false), 1500);
    }
  }

  async function advanceQueue() {
    if (!currentVideo || !user) return;
    channelRef.current?.send({
      type: "broadcast",
      event: "activity",
      payload: { kind: "skipped", from: user.id, at: Date.now(), label: currentVideo.title },
    });
    pushActivity({ kind: "skipped", from: user.id, at: Date.now(), label: currentVideo.title });
    await supabase.from("queue").delete().eq("id", currentVideo.id);
  }

  /* ---------- actions ---------- */
  async function addToQueue(input: string) {
    const vid = extractYouTubeId(input);
    if (!vid) {
      toast.error("Couldn't parse that as a YouTube link");
      return;
    }
    if (!user) return;
    const isAlreadyQueued = queue.some((q) => q.youtube_video_id === vid);
    if (isAlreadyQueued) {
      toast.error("This video is already in the queue");
      return;
    }
    const meta = await fetchYouTubeMeta(vid);
    const maxPos = queue.reduce((m, q) => Math.max(m, q.position), 0);
    const { error } = await supabase.from("queue").insert({
      room_id: roomId,
      youtube_video_id: meta.videoId,
      title: meta.title,
      thumbnail: meta.thumbnail,
      added_by: user.id,
      position: maxPos + 1,
    });
    if (error) toast.error(error.message);
    else {
      channelRef.current?.send({
        type: "broadcast",
        event: "activity",
        payload: { kind: "queued", from: user.id, at: Date.now(), label: meta.title },
      });
      pushActivity({ kind: "queued", from: user.id, at: Date.now(), label: meta.title });
    }
  }

  async function removeFromQueue(id: string) {
    await supabase.from("queue").delete().eq("id", id);
  }

  async function skipCurrent() {
    if (!currentVideo) return;
    // Stop the current player immediately so it can't restart while we swap.
    suppressRef.current = true;
    try {
      (playerRef.current as unknown as { stopVideo?: () => void })?.stopVideo?.();
    } catch {
      /* ignore */
    }

    const nextVideo = queue[1];
    await advanceQueue();
    await reloadQueue();

    // If there's no next video, tear down the player so nothing loops.
    if (!nextVideo && playerRef.current) {
      try {
        playerRef.current.destroy?.();
      } catch {
        /* ignore */
      }
      playerRef.current = null;
      setIsPlaying(false);
    }
    setTimeout(() => (suppressRef.current = false), 800);
  }

  const [isPlaying, setIsPlaying] = useState(false);
  function togglePlay() {
    const p = playerRef.current;
    if (!p) return;
    const state = p.getPlayerState?.();
    if (state === 1) p.pauseVideo?.();
    else p.playVideo?.();
  }

  function sendReaction(emoji: string) {
    channelRef.current?.send({
      type: "broadcast",
      event: "reaction",
      payload: { emoji, from: user?.id },
    });
    const id = crypto.randomUUID();
    setFloatingReactions((prev) => [...prev, { id, emoji }]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2500);
  }

  async function sendMessage(text: string) {
    if (!user || !text.trim()) return;
    const { error } = await supabase.from("messages").insert({
      room_id: roomId,
      sender_id: user.id,
      message: text.trim(),
    });
    if (error) toast.error(error.message);
  }

  function sendTyping(t: boolean) {
    channelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { from: user?.id, typing: t },
    });
  }

  /* ---------- read receipts (only when tab visible) ---------- */
  useEffect(() => {
    if (!user || access !== "member") return;
    if (typeof document === "undefined") return;

    async function markRead() {
      if (document.visibilityState !== "visible") return;
      const toMark = messages.filter((m) => {
        if (m.sender_id === user!.id) return false;
        const arr = Array.isArray(m.read_by) ? (m.read_by as string[]) : [];
        return !arr.includes(user!.id);
      });
      if (!toMark.length) return;
      for (const m of toMark) {
        const arr = Array.isArray(m.read_by) ? (m.read_by as string[]) : [];
        await supabase
          .from("messages")
          .update({ read_by: [...arr, user!.id] })
          .eq("id", m.id);
      }
    }
    markRead();
    const onVis = () => markRead();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
    };
  }, [messages, user, access]);

  /* ---------- WebRTC voice ---------- */
  const voice = useVoiceCall({
    channelRef,
    userId: user?.id,
    otherId: otherMember?.id,
    otherPresent,
  });

  /* ---------- gated states ---------- */
  if (access === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-pulse rounded-full bg-lime" />
      </main>
    );
  }
  if (access === "missing") return <NotHere reason="This room doesn't exist." />;
  if (access === "locked") return <LockedRoom roomName={room?.room_name} onJoined={loadRoom} />;
  if (!room) return null;

  /* ---------- timeline (chat + activity, chronological) ---------- */
  const timeline: TimelineItem[] = [
    ...messages.map<ChatItem>((m) => ({ kind: "message", id: m.id, at: m.created_at, msg: m })),
    ...activities,
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));

  return (
    <main className="relative min-h-screen">
      <header className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/dashboard" })}
            className="pill-outline flex h-9 w-9 items-center justify-center"
            title="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl leading-none md:text-3xl">{room.room_name}</h1>
            <div className="mt-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              {room.room_pin ? (
                <span className="font-mono tracking-widest text-ink">PIN {room.room_pin}</span>
              ) : null}
              {room.room_pin ? <span>·</span> : null}
              <PresenceBadge otherName={otherMember?.display_name} otherPresent={otherPresent} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <VoiceControls voice={voice} otherPresent={otherPresent} />
          <MemberDots members={members} presence={presence} me={user?.id} />
        </div>
      </header>

      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-4 px-4 pb-10 md:px-8 md:pb-14 lg:grid-cols-[1fr_400px]">
        <section className="space-y-4">
          <div className="card-brutal relative overflow-hidden !p-0">
            <div className="aspect-video w-full bg-ink">
              {currentVideo ? (
                <div ref={playerContainerRef} className="h-full w-full" />
              ) : (
                <div className="flex h-full items-center justify-center text-paper">
                  <div className="text-center">
                    <Flame className="mx-auto h-8 w-8 text-lime" />
                    <p className="mt-3 text-2xl">Queue is quiet</p>
                    <p className="mt-1 text-sm opacity-70">
                      Paste a YouTube link to start something together.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {floatingReactions.map((r, i) => (
                <span
                  key={r.id}
                  className="reaction-float absolute bottom-6 text-4xl"
                  style={{ left: `${15 + ((i * 17) % 70)}%` }}
                >
                  {r.emoji}
                </span>
              ))}
            </div>

            {currentVideo && (
              <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-ink bg-card px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{currentVideo.title}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={togglePlay}
                    className="pill-ink flex h-9 w-9 items-center justify-center !bg-lime !text-ink"
                    title={isPlaying ? "Pause" : "Play"}
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={skipCurrent}
                    className="pill-outline flex h-9 w-9 items-center justify-center"
                    title="Skip"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <ReactionBar onReact={sendReaction} />

          <QueuePanel
            queue={queue}
            currentId={currentVideo?.id}
            onAdd={addToQueue}
            onRemove={removeFromQueue}
          />
        </section>

        <ChatPanel
          timeline={timeline}
          members={members}
          me={user?.id ?? ""}
          onSend={sendMessage}
          onTyping={sendTyping}
          otherTyping={otherMember ? Boolean(typing[otherMember.id]) : false}
          otherName={otherMember?.display_name}
        />
      </div>
    </main>
  );
}

/* ---------- subcomponents ---------- */

function NotHere({ reason }: { reason: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 text-center">
      <div>
        <Flame className="mx-auto mb-4 h-8 w-8 text-lime" />
        <h1 className="text-4xl">{reason}</h1>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex rounded-full border-[1.5px] border-ink bg-lime px-5 py-2.5 text-sm font-bold text-ink shadow-brutal-sm"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}

function LockedRoom({ roomName, onJoined }: { roomName?: string; onJoined: () => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  async function tryEnter(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(pin)) {
      toast.error("PIN must be 6 digits");
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("join_room_by_pin", { _pin: pin });
    setBusy(false);
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("full")) toast.error("This room is already full");
      else if (m.includes("no room")) toast.error("Wrong PIN for this room");
      else toast.error(error.message);
      return;
    }
    onJoined();
  }
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="card-brutal w-full max-w-md p-8 text-center">
        <span className="pill-ink inline-flex items-center gap-2 px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          <KeyRound className="h-3 w-3" /> locked
        </span>
        <h1 className="mt-4 text-3xl">{roomName ?? "This room"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Enter the 6-digit PIN to step inside.</p>
        <form onSubmit={tryEnter} className="mt-6 space-y-4">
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
          <button
            disabled={busy}
            className="shadow-brutal w-full rounded-full border-[1.5px] border-ink bg-lime py-3 text-sm font-bold text-ink transition hover:-translate-y-0.5 disabled:opacity-60"
          >
            Step inside
          </button>
        </form>
        <Link
          to="/dashboard"
          className="mt-4 inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-ink"
        >
          ← back
        </Link>
      </div>
    </main>
  );
}

function PresenceBadge({ otherName, otherPresent }: { otherName?: string; otherPresent: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${otherPresent ? "bg-lime" : "bg-muted-foreground/50"}`}
      />
      {otherName
        ? otherPresent
          ? `${otherName} is here`
          : `${otherName} · away`
        : "waiting for someone"}
    </span>
  );
}

function MemberDots({
  members,
  presence,
  me,
}: {
  members: ProfileRow[];
  presence: Record<string, { online_at: string; voice?: boolean }>;
  me?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      {members.length < 2 && (
        <span className="pill-outline flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest">
          <Users className="h-3.5 w-3.5" /> 1 seat open
        </span>
      )}
      <div className="flex -space-x-2">
        {members.map((m) => (
          <div
            key={m.id}
            title={m.display_name + (m.id === me ? " (you)" : "")}
            className={`relative flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-ink bg-card text-xs font-bold uppercase ${
              presence[m.id] ? "!bg-lime" : ""
            }`}
          >
            {m.display_name?.slice(0, 1) || "?"}
          </div>
        ))}
      </div>
    </div>
  );
}

const QUICK_EMOJIS = ["❤️", "😂", "😭", "🔥", "👏", "🥺", "😘", "💀"];

function ReactionBar({ onReact }: { onReact: (e: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={wrapRef} className="card-brutal relative flex items-center justify-center gap-2 !p-2">
      {QUICK_EMOJIS.map((e) => (
        <button
          key={e}
          onClick={() => onReact(e)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-xl transition hover:-translate-y-0.5 hover:bg-muted"
        >
          {e}
        </button>
      ))}
      <button
        onClick={() => setOpen((v) => !v)}
        title="More"
        className="pill-outline flex h-10 w-10 items-center justify-center"
      >
        <Smile className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 bottom-full z-40 mb-2">
          <div className="card-brutal !p-0 overflow-hidden">
            <EmojiPicker
              theme={Theme.LIGHT}
              emojiStyle={EmojiStyle.NATIVE}
              lazyLoadEmojis
              skinTonesDisabled
              width={320}
              height={380}
              onEmojiClick={(d) => {
                onReact(d.emoji);
                setOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function QueuePanel({
  queue,
  currentId,
  onAdd,
  onRemove,
}: {
  queue: QueueRow[];
  currentId?: string;
  onAdd: (s: string) => void;
  onRemove: (id: string) => void;
}) {
  const [input, setInput] = useState("");
  const upNext = queue.filter((q) => q.id !== currentId);
  const nowPlaying = queue.find((q) => q.id === currentId);
  return (
    <div className="card-brutal !p-0 overflow-hidden">
      <div className="flex items-center justify-between border-b-[1.5px] border-ink px-5 py-4">
        <div>
          <h3 className="text-xl leading-none">Queue</h3>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {upNext.length} up next {nowPlaying ? "· 1 playing" : ""}
          </p>
        </div>
        <span className="pill-outline px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
          shared
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          onAdd(input);
          setInput("");
        }}
        className="flex items-center gap-2 border-b-[1.5px] border-ink bg-muted/40 px-4 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste a YouTube link"
          className="flex-1 rounded-full border-[1.5px] border-ink bg-card px-4 py-2 text-sm outline-none focus:bg-marker/20"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="shadow-brutal-sm flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-lime px-4 py-2 text-sm font-bold text-ink disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </form>

      <div className="max-h-[360px] overflow-y-auto p-3">
        {upNext.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-muted">
              <Plus className="h-4 w-4" />
            </div>
            <p className="text-sm font-medium">Nothing lined up</p>
            <p className="mt-1 text-xs text-muted-foreground">Drop a link and set the mood.</p>
          </div>
        ) : (
          <ol className="space-y-2">
            {upNext.map((q, i) => (
              <li
                key={q.id}
                className="group flex items-center gap-3 rounded-2xl border-[1.5px] border-ink bg-card p-2 transition hover:-translate-y-0.5 hover:shadow-brutal-sm"
              >
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-paper">
                  {i + 1}
                </span>
                {q.thumbnail ? (
                  <img
                    src={q.thumbnail}
                    alt=""
                    className="h-12 w-20 flex-shrink-0 rounded-lg border-[1.5px] border-ink object-cover"
                  />
                ) : (
                  <div className="h-12 w-20 flex-shrink-0 rounded-lg border-[1.5px] border-ink bg-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold leading-tight">{q.title}</div>
                  <div className="mt-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">
                    up next
                  </div>
                </div>
                <button
                  onClick={() => onRemove(q.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function ChatPanel({
  timeline,
  members,
  me,
  onSend,
  onTyping,
  otherTyping,
  otherName,
}: {
  timeline: TimelineItem[];
  members: ProfileRow[];
  me: string;
  onSend: (t: string) => void;
  onTyping: (t: boolean) => void;
  otherTyping: boolean;
  otherName?: string;
}) {
  const [input, setInput] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickerWrapRef = useRef<HTMLDivElement | null>(null);

  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    members.forEach((m) => map.set(m.id, m.display_name));
    return map;
  }, [members]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [timeline.length, otherTyping]);

  useEffect(() => {
    if (!pickerOpen) return;
    function onDown(e: MouseEvent) {
      if (pickerWrapRef.current && !pickerWrapRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPickerOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  return (
    <aside className="card-brutal flex h-[calc(100vh-180px)] min-h-[500px] flex-col overflow-hidden !p-0">
      <div className="border-b-[1.5px] border-ink px-5 py-4">
        <h3 className="text-xl">Whispers</h3>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          only they will read this
        </p>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {timeline.length === 0 ? (
          <p className="mt-8 text-center text-xs text-muted-foreground">
            Say something. Only they will read it.
          </p>
        ) : (
          timeline.map((item) => {
            if (item.kind === "activity") {
              return <ActivityLine key={item.id} event={item.event} nameById={nameById} me={me} />;
            }
            const m = item.msg;
            const mine = m.sender_id === me;
            const readArr = Array.isArray(m.read_by) ? (m.read_by as string[]) : [];
            const seenByOther =
              mine && members.some((mem) => mem.id !== me && readArr.includes(mem.id));
            return (
              <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                {!mine && (
                  <span className="mb-0.5 px-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {nameById.get(m.sender_id) ?? "them"}
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl border-[1.5px] border-ink px-4 py-2 text-sm leading-relaxed ${
                    mine ? "bg-lime text-ink" : "bg-card text-ink"
                  }`}
                >
                  {m.message}
                </div>
                {mine && (
                  <span className="mt-0.5 flex items-center gap-1 px-1 text-[10px] text-muted-foreground">
                    {seenByOther ? (
                      <CheckCheck className="h-3 w-3 text-ink" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    {seenByOther ? "seen" : "sent"}
                  </span>
                )}
              </div>
            );
          })
        )}
        {otherTyping && (
          <div className="my-1 flex items-center gap-2 px-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {otherName ?? "they"} typing
            </span>
            <span className="flex items-center gap-0.5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink" />
            </span>
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          onSend(input);
          setInput("");
          onTyping(false);
        }}
        className="relative flex items-center gap-2 border-t-[1.5px] border-ink p-3"
      >
        <div ref={pickerWrapRef} className="relative flex">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="pill-outline flex h-10 w-10 items-center justify-center"
            title="Emoji"
          >
            <Smile className="h-4 w-4" />
          </button>
          {pickerOpen && (
            <div className="absolute bottom-full left-0 z-40 mb-2">
              <div className="card-brutal !p-0 overflow-hidden">
                <EmojiPicker
                  theme={Theme.LIGHT}
                  emojiStyle={EmojiStyle.NATIVE}
                  lazyLoadEmojis
                  skinTonesDisabled
                  width={320}
                  height={380}
                  onEmojiClick={(d) => {
                    setInput((v) => v + d.emoji);
                    setPickerOpen(false);
                  }}
                />
              </div>
            </div>
          )}
        </div>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            onTyping(true);
            if (typingTimer.current) clearTimeout(typingTimer.current);
            typingTimer.current = setTimeout(() => onTyping(false), 1200);
          }}
          placeholder="Type a whisper"
          className="flex-1 rounded-2xl border-[1.5px] border-ink bg-card px-3 py-2.5 text-sm outline-none focus:bg-marker/20"
        />
        <button
          type="submit"
          className="shadow-brutal-sm flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-lime text-ink"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}

function ActivityLine({
  event,
  nameById,
  me,
}: {
  event: ActivityEvent;
  nameById: Map<string, string>;
  me: string;
}) {
  if (
    event.from === me &&
    (event.kind === "play" || event.kind === "pause" || event.kind === "seek")
  ) {
    return null;
  }
  const who = event.from === me ? "you" : (nameById.get(event.from) ?? "they");
  let label = "";
  switch (event.kind) {
    case "play":
      label = `${who} pressed play`;
      break;
    case "pause":
      label = `${who} paused`;
      break;
    case "seek":
      label = `${who} scrubbed`;
      break;
    case "joined":
      label = `${who} slipped in`;
      break;
    case "left":
      label = `${who} stepped out`;
      break;
    case "queued":
      label = `${who} queued "${event.label ?? "a video"}"`;
      break;
    case "skipped":
      label = `${who} skipped "${event.label ?? "the video"}"`;
      break;
  }
  return (
    <div className="my-2 flex items-center gap-2" aria-hidden="false">
      <span className="h-px flex-1 bg-ink/20" />
      <span className="rounded-full border-[1.5px] border-ink/20 bg-background px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      <span className="h-px flex-1 bg-ink/20" />
    </div>
  );
}

/* ---------- Voice ---------- */

type VoiceState = {
  active: boolean;
  muted: boolean;
  connecting: boolean;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  start: () => Promise<void>;
  stop: () => void;
  toggleMute: () => void;
};

function useVoiceCall({
  channelRef,
  userId,
  otherId,
  otherPresent,
}: {
  channelRef: React.RefObject<RealtimeChannel | null>;
  userId?: string;
  otherId?: string;
  otherPresent: boolean;
}): VoiceState {
  const [active, setActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const initiatorRef = useRef(false);

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setActive(false);
    setMuted(false);
    setConnecting(false);
  }, []);

  const createPc = useCallback(async () => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    pcRef.current = pc;
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        channelRef.current?.send({
          type: "broadcast",
          event: "voice-ice",
          payload: { from: userId, candidate: e.candidate.toJSON() },
        });
      }
    };
    pc.ontrack = (e) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = e.streams[0];
        remoteAudioRef.current.play().catch(() => {
          /* autoplay policy */
        });
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        cleanup();
      } else if (pc.connectionState === "connected") {
        setConnecting(false);
      }
    };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    localStreamRef.current = stream;
    stream.getAudioTracks().forEach((t) => pc.addTrack(t, stream));
    return pc;
  }, [channelRef, userId, cleanup]);

  const start = useCallback(async () => {
    if (!userId || !otherId) {
      toast.error("No one to call yet");
      return;
    }
    if (!otherPresent) {
      toast.error(`They aren't here right now`);
      return;
    }
    try {
      setConnecting(true);
      setActive(true);
      initiatorRef.current = userId < otherId;
      const pc = await createPc();
      if (initiatorRef.current) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        channelRef.current?.send({
          type: "broadcast",
          event: "voice-offer",
          payload: { from: userId, to: otherId, sdp: offer },
        });
      } else {
        channelRef.current?.send({
          type: "broadcast",
          event: "voice-ready",
          payload: { from: userId, to: otherId },
        });
      }
    } catch (err) {
      console.error(err);
      toast.error("Mic permission denied");
      cleanup();
    }
  }, [userId, otherId, otherPresent, createPc, channelRef, cleanup]);

  const stop = useCallback(() => {
    if (userId) {
      channelRef.current?.send({
        type: "broadcast",
        event: "voice-bye",
        payload: { from: userId },
      });
    }
    cleanup();
  }, [cleanup, channelRef, userId]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
      return next;
    });
  }, []);

  // signaling listeners
  useEffect(() => {
    const ch = channelRef.current;
    if (!ch || !userId) return;

    const handleOffer = async ({ payload }: { payload: unknown }) => {
      const p = payload as { from: string; to: string; sdp: RTCSessionDescriptionInit };
      if (p.to !== userId) return;
      try {
        setActive(true);
        setConnecting(true);
        initiatorRef.current = false;
        const pc = pcRef.current ?? (await createPc());
        await pc.setRemoteDescription(p.sdp);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        ch.send({
          type: "broadcast",
          event: "voice-answer",
          payload: { from: userId, to: p.from, sdp: answer },
        });
      } catch (err) {
        console.error(err);
        cleanup();
      }
    };
    const handleAnswer = async ({ payload }: { payload: unknown }) => {
      const p = payload as { from: string; to: string; sdp: RTCSessionDescriptionInit };
      if (p.to !== userId) return;
      try {
        await pcRef.current?.setRemoteDescription(p.sdp);
      } catch (err) {
        console.error(err);
      }
    };
    const handleIce = async ({ payload }: { payload: unknown }) => {
      const p = payload as { from: string; candidate: RTCIceCandidateInit };
      if (p.from === userId) return;
      try {
        await pcRef.current?.addIceCandidate(p.candidate);
      } catch (err) {
        console.error(err);
      }
    };
    const handleBye = ({ payload }: { payload: unknown }) => {
      const p = payload as { from: string };
      if (p.from === userId) return;
      cleanup();
    };
    const handleReady = async ({ payload }: { payload: unknown }) => {
      const p = payload as { from: string; to: string };
      if (p.to !== userId) return;
      // Peer wants to join our call; if we're already active, send a fresh offer.
      if (pcRef.current) {
        try {
          const offer = await pcRef.current.createOffer();
          await pcRef.current.setLocalDescription(offer);
          channelRef.current?.send({
            type: "broadcast",
            event: "voice-offer",
            payload: { from: userId, to: p.from, sdp: offer },
          });
        } catch (err) {
          console.error(err);
        }
      }
    };

    ch.on("broadcast", { event: "voice-offer" }, handleOffer);
    ch.on("broadcast", { event: "voice-answer" }, handleAnswer);
    ch.on("broadcast", { event: "voice-ice" }, handleIce);
    ch.on("broadcast", { event: "voice-bye" }, handleBye);
    ch.on("broadcast", { event: "voice-ready" }, handleReady);
    // no explicit off; channel is torn down on unmount
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, channelRef.current]);

  return { active, muted, connecting, remoteAudioRef, start, stop, toggleMute };
}

function VoiceControls({ voice, otherPresent }: { voice: VoiceState; otherPresent: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <audio ref={voice.remoteAudioRef} autoPlay playsInline className="hidden" />
      {!voice.active ? (
        <button
          onClick={voice.start}
          disabled={!otherPresent}
          className="pill-outline flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest transition hover:bg-lime disabled:opacity-40"
          title={otherPresent ? "Start voice" : "They're not here yet"}
        >
          <Phone className="h-3.5 w-3.5" /> call
        </button>
      ) : (
        <>
          <button
            onClick={voice.toggleMute}
            className={`pill-outline flex h-8 w-8 items-center justify-center ${voice.muted ? "bg-destructive text-destructive-foreground" : "bg-lime"}`}
            title={voice.muted ? "Unmute" : "Mute"}
          >
            {voice.muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={voice.stop}
            className="pill-outline flex items-center gap-1.5 bg-destructive px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-destructive-foreground"
            title="Hang up"
          >
            <PhoneOff className="h-3.5 w-3.5" />
            {voice.connecting ? "…" : "end"}
          </button>
        </>
      )}
    </div>
  );
}

/* Minimal YT typing */
/* eslint-disable-next-line @typescript-eslint/no-namespace */
declare namespace YT {
  interface Player {
    playVideo?: () => void;
    pauseVideo?: () => void;
    seekTo?: (t: number, allowSeekAhead?: boolean) => void;
    getCurrentTime?: () => number;
    getPlayerState?: () => number;
    loadVideoById?: (id: string) => void;
    destroy?: () => void;
  }
}
