
-- Public rooms directory: everyone signed-in can see rooms exist, but NOT the PIN.
CREATE OR REPLACE VIEW public.rooms_directory
WITH (security_invoker=off) AS
SELECT
  r.id,
  r.room_name,
  r.owner_id,
  r.created_at,
  (SELECT COUNT(*) FROM public.room_members rm WHERE rm.room_id = r.id)::int AS member_count
FROM public.rooms r;

REVOKE ALL ON public.rooms_directory FROM PUBLIC, anon;
GRANT SELECT ON public.rooms_directory TO authenticated;

-- Join by 6-digit PIN. Verifies PIN, capacity, and inserts membership atomically.
CREATE OR REPLACE FUNCTION public.join_room_by_pin(_pin text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _room_id uuid;
  _uid uuid := auth.uid();
  _count int;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT id INTO _room_id FROM public.rooms WHERE room_pin = _pin;
  IF _room_id IS NULL THEN
    RAISE EXCEPTION 'No room with that PIN' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM public.room_members WHERE room_id = _room_id AND user_id = _uid) THEN
    RETURN _room_id;
  END IF;
  SELECT COUNT(*) INTO _count FROM public.room_members WHERE room_id = _room_id;
  IF _count >= 2 THEN
    RAISE EXCEPTION 'Room is full' USING ERRCODE = 'check_violation';
  END IF;
  INSERT INTO public.room_members (room_id, user_id) VALUES (_room_id, _uid);
  RETURN _room_id;
END;
$$;

REVOKE ALL ON FUNCTION public.join_room_by_pin(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_room_by_pin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_room_by_pin(text) TO service_role;
