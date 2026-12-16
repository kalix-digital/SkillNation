-- P14-2 (SN-FS-ACA-001, SN-SEC-003 §4.1, SN-DEC-032): add the Content Manager staff role.
--
-- Kept in its own migration because PostgreSQL will not let a new enum value be used in the same
-- transaction that adds it. The next migration uses 'content_manager' in the guarded functions and
-- RLS policies for academies and the categories taxonomy.

alter type identity.staff_role add value if not exists 'content_manager';
