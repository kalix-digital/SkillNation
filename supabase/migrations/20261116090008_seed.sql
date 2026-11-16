-- 0008 seed: categories and platform settings (idempotent, SN-DBD-001 s14.4)

insert into catalogue.categories (slug, name, description, icon_key, accent_colour, position)
values
  ('ui-ux-design', 'UI/UX Design', 'Interfaces, design systems and product thinking.', 'palette', 'category.design', 1),
  ('web-development', 'Web Development', 'Front-end, back-end and everything that ships.', 'code', 'category.code', 2),
  ('digital-marketing', 'Digital Marketing', 'Reach, funnels and measurable growth.', 'trend', 'category.growth', 3),
  ('practical-learning', 'Practical Learning', 'Hands-on projects with real feedback.', 'spark', 'category.practical', 4)
on conflict (slug) do nothing;

insert into admin.settings (key, value)
values
  -- 25% commission (SN-DEC-A4, ADR-025 amendment of 16 Nov 2026).
  ('commission_rate_bps', '2500'::jsonb),
  ('min_price_minor', '100000'::jsonb),
  ('max_price_minor', '50000000'::jsonb),
  ('referral_threshold', '5'::jsonb),
  ('referral_preview_chapters', '2'::jsonb),
  ('settlement_days', '7'::jsonb),
  ('min_withdrawal_minor', '500000'::jsonb),
  ('refund_window_days', '7'::jsonb),
  ('refund_max_progress_percent', '30'::jsonb),
  ('feature_payments', 'false'::jsonb),
  ('feature_referrals', 'false'::jsonb),
  ('feature_ads', 'false'::jsonb),
  ('feature_certificates', 'false'::jsonb)
on conflict (key) do nothing;
