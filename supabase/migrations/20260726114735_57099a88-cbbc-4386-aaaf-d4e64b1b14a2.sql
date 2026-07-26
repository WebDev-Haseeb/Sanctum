CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT USAGE ON SCHEMA private TO service_role;

CREATE OR REPLACE FUNCTION private.is_room_member(_room_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.room_members
    WHERE room_id = _room_id
      AND user_id = _user_id
  );
$$;

REVOKE ALL ON FUNCTION private.is_room_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_room_member(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.is_room_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_room_member(uuid, uuid) TO service_role;

ALTER POLICY "members can view their rooms" ON public.rooms
USING (private.is_room_member(id, auth.uid()) OR owner_id = auth.uid());

ALTER POLICY "members can view members of their rooms" ON public.room_members
USING (private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members read messages" ON public.messages
USING (private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members send messages" ON public.messages
WITH CHECK (sender_id = auth.uid() AND private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members update read receipts" ON public.messages
USING (private.is_room_member(room_id, auth.uid()))
WITH CHECK (private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members read queue" ON public.queue
USING (private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members insert queue" ON public.queue
WITH CHECK (added_by = auth.uid() AND private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members update queue" ON public.queue
USING (private.is_room_member(room_id, auth.uid()))
WITH CHECK (private.is_room_member(room_id, auth.uid()));

ALTER POLICY "members delete queue" ON public.queue
USING (private.is_room_member(room_id, auth.uid()));

REVOKE ALL ON FUNCTION public.is_room_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_room_member(uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.is_room_member(uuid, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.is_room_member(uuid, uuid) TO service_role;

DROP FUNCTION public.is_room_member(uuid, uuid);