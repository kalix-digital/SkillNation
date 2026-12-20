-- P15-6 follow-up (SN-FS-AI-001 F20, SN-FS-AIC-001 F14, SN-DEC-032): add the support_agent
-- staff role. This is a separate migration because a new enum value can only be used after the
-- transaction that added it commits; the next migration grants the guarded support diagnostics
-- read to this role. The role gives no other access: every other staff guard names its roles
-- explicitly.
alter type identity.staff_role add value if not exists 'support_agent';
