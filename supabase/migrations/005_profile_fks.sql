-- ============================================================
-- NestMind V2 — Migration 005: Add foreign‑key constraints
-- Re‑adds the foreign‑key relationships to public.profiles
-- ============================================================

-- FAVORITES
ALTER TABLE public.favorites
  ADD CONSTRAINT fk_favorites_target_user
    FOREIGN KEY (target_user)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

-- CONNECTION REQUESTS
ALTER TABLE public.connection_requests
  ADD CONSTRAINT fk_connection_requests_from_user
    FOREIGN KEY (from_user)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

ALTER TABLE public.connection_requests
  ADD CONSTRAINT fk_connection_requests_to_user
    FOREIGN KEY (to_user)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

-- CONVERSATIONS
ALTER TABLE public.conversations
  ADD CONSTRAINT fk_conversations_participant_a
    FOREIGN KEY (participant_a)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

ALTER TABLE public.conversations
  ADD CONSTRAINT fk_conversations_participant_b
    FOREIGN KEY (participant_b)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

-- MESSAGES
ALTER TABLE public.messages
  ADD CONSTRAINT fk_messages_sender_id
    FOREIGN KEY (sender_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

-- NOTIFICATIONS
ALTER TABLE public.notifications
  ADD CONSTRAINT fk_notifications_user_id
    FOREIGN KEY (user_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

-- REPORTS
ALTER TABLE public.reports
  ADD CONSTRAINT fk_reports_reporter_id
    FOREIGN KEY (reporter_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

ALTER TABLE public.reports
  ADD CONSTRAINT fk_reports_reported_user
    FOREIGN KEY (reported_user)
    REFERENCES public.profiles(id)
    ON DELETE SET NULL;

-- ADMIN ROLES
ALTER TABLE public.admin_roles
  ADD CONSTRAINT fk_admin_roles_user_id
    FOREIGN KEY (user_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

ALTER TABLE public.admin_roles
  ADD CONSTRAINT fk_admin_roles_granted_by
    FOREIGN KEY (granted_by)
    REFERENCES public.profiles(id);

-- BLOCKED USERS
ALTER TABLE public.blocked_users
  ADD CONSTRAINT fk_blocked_users_blocker_id
    FOREIGN KEY (blocker_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;

ALTER TABLE public.blocked_users
  ADD CONSTRAINT fk_blocked_users_blocked_id
    FOREIGN KEY (blocked_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;
