-- P17-2 (SN-FS-COM-001, SN-SEC-003 §4.4, SN-DEC-032): Community Moderator staff role.
--
-- The role is added in its own migration so the new enum value is committed before the
-- `community` schema migration uses it in guards and policies (PostgreSQL does not allow a new
-- enum value to be used in the same transaction that adds it).

alter type identity.staff_role add value if not exists 'community_moderator';
