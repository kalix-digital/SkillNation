-- 0000 extensions (SN-DBD-001 s1)
-- Hosted Supabase provides these. A bare local PostgreSQL used by supabase/tests/verify_local.py
-- substitutes a citext domain and skips the trigram indexes, which need pg_trgm.

create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists pg_trgm;
