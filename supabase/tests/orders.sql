-- Orders schema tests (P11-1 slice B, SN-ORD-001 §4 / §7 S1–S12).
-- Runs after static_page_cms.sql, whose fixtures and helpers (accounts 0001–0004, course c1) it reuses.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/orders.sql

-- ---------------------------------------------------------------- fixtures
-- Course c1 (`paid-course`, price 100000) belongs to the approved instructor (account 2). The courses
-- below are separate so no earlier suite's counts or fixtures move.

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, lifecycle_state, moderation_state, published_at, deleted_at)
select '00000000-0000-0000-0000-0000000000d2', 'orders-free-course', 'Orders Free Course',
       c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'free', 0, 'published', 'approved', now(), null
from catalogue.categories c where c.slug = 'web-development';

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, owner_account_id, instructor_profile_id,
   access_type, price_minor, lifecycle_state, moderation_state, published_at, deleted_at)
select v.id, v.slug, v.title, c.id, 'instructor', '00000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-0000000000a2', 'paid', v.price, v.lifecycle, v.moderation,
       v.published_at, v.deleted_at
from catalogue.categories c
cross join (values
  ('00000000-0000-0000-0000-0000000000d3'::uuid, 'orders-draft-course', 'Orders Draft Course',
   200000, 'draft'::catalogue.course_lifecycle, 'none'::catalogue.moderation_state,
   null::timestamptz, null::timestamptz),
  ('00000000-0000-0000-0000-0000000000d4'::uuid, 'orders-deleted-course', 'Orders Deleted Course',
   200000, 'published'::catalogue.course_lifecycle, 'approved'::catalogue.moderation_state,
   now(), now()),
  ('00000000-0000-0000-0000-0000000000d5'::uuid, 'orders-entitled-course', 'Orders Entitled Course',
   200000, 'published'::catalogue.course_lifecycle, 'approved'::catalogue.moderation_state,
   now(), null),
  ('00000000-0000-0000-0000-0000000000d6'::uuid, 'orders-cheap-course', 'Orders Cheap Course',
   50000, 'published'::catalogue.course_lifecycle, 'approved'::catalogue.moderation_state,
   now(), null),
  -- The course the orders are actually made on: c1 already carries an entitlement for the learner,
  -- left by an earlier suite, so it is only used for S10 from here.
  ('00000000-0000-0000-0000-0000000000d8'::uuid, 'orders-paid-course', 'Orders Paid Course',
   100000, 'published'::catalogue.course_lifecycle, 'approved'::catalogue.moderation_state,
   now(), null)
) as v(id, slug, title, price, lifecycle, moderation, published_at, deleted_at)
where c.slug = 'web-development';

-- A learner who already holds a purchase entitlement, and nobody else.
insert into enrolment.entitlements (account_id, course_id, source)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d5', 'purchase');

-- ---------------------------------------------------------------- S1: the server sets the amount
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select orders.create_order('00000000-0000-0000-0000-0000000000d8',
                           'orders-key-one', 'test-correlation');

select public.assert_true(
  (select amount_minor = 100000 and currency = 'NGN' and commission_bps = 2500
          and state = 'created' and expires_at between now() + interval '29 minutes'
                                                 and now() + interval '31 minutes'
     from orders.orders
     where idempotency_key = 'orders-key-one'),
  'the order copies the catalogue price, its currency and the commission setting');

-- The signature itself is the guarantee: there is no parameter a browser could send an amount in.
select public.assert_true(
  (select pg_get_function_identity_arguments(p.oid) = 'p_course uuid, p_idempotency_key text, p_correlation text'
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'orders' and p.proname = 'create_order'),
  'create_order takes a course and a key, never an amount or a commission rate');

-- The same key returns the same order (no second row), which is what makes a double click harmless.
select public.assert_true(
  (select (orders.create_order('00000000-0000-0000-0000-0000000000d8', 'orders-key-one')).id
        = (select id from orders.orders where idempotency_key = 'orders-key-one')),
  'the same idempotency key returns the existing order');

select public.assert_true(
  (select count(*) = 1 from orders.orders where idempotency_key = 'orders-key-one'),
  'the repeat created no second order row');

-- S12: creation wrote its audit row with the actor and the correlation id. The audit log is
-- staff-read only, so this read is made as the superuser, not as the learner.
reset role;
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'order.created'
      and target_type = 'orders.order'
      and actor_account_id = '00000000-0000-0000-0000-000000000001'
      and correlation_id = 'test-correlation'
      and after ->> 'amountMinor' = '100000'),
  'creation writes an audit row with the actor, correlation id and amount');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

-- S5: the unique index, not a read-then-write, is what refuses a duplicate live order.
reset role;
select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, course_id, amount_minor, currency, commission_bps,
       idempotency_key, expires_at)
    values ('ord_duplicate000000000000000000000001',
            '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d8',
            100000, 'NGN', 2500, 'orders-key-one', now() + interval '30 minutes')$$,
  '23505',
  'a second live order with the same key is refused by the unique index');

-- S2: an account that already holds access never gets an order for it.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises_detail(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000d5', 'orders-key-two', null)$$,
  '23505',
  'purchase',
  'an already-entitled learner is refused with the entitlement source in DETAIL');

-- S3: a free course, a price below the floor, and the table's own checks.
select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000d2', 'orders-key-three', null)$$,
  '22023',
  'a free course cannot be ordered');

select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000d6', 'orders-key-four', null)$$,
  '22023',
  'a price below min_price_minor is not purchasable');

reset role;
select public.assert_raises(
  $$insert into catalogue.courses
      (id, slug, title, category_id, owner_type, owner_account_id, access_type, price_minor,
       lifecycle_state, moderation_state)
    select '00000000-0000-0000-0000-0000000000d7', 'orders-zero-price', 'Orders Zero Price',
           c.id, 'instructor', '00000000-0000-0000-0000-000000000002', 'paid', 0,
           'published', 'approved'
    from catalogue.categories c where c.slug = 'web-development'$$,
  '23514',
  'a paid course with no price is refused by the catalogue constraint');

select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, course_id, amount_minor, currency, commission_bps,
       idempotency_key, expires_at)
    values ('ord_zeroprice000000000000000000000001',
            '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d8',
            0, 'NGN', 2500, 'orders-key-five', now() + interval '30 minutes')$$,
  '23514',
  'an order with no amount is refused by its own check');

-- S4: a draft, a deleted course and an unknown id are not_found, never a different code, so an
-- order cannot be used to probe the lifecycle.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000d3', 'orders-key-six', null)$$,
  'P0002',
  'a draft course is not orderable');

select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000d4', 'orders-key-seven', null)$$,
  'P0002',
  'a deleted course is not orderable');

select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-00000000ffff', 'orders-key-eight', null)$$,
  'P0002',
  'an unknown course is not orderable');

-- S10: an instructor cannot buy its own course.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000c1', 'orders-key-nine', null)$$,
  '42501',
  'an instructor cannot buy their own course');

-- S6: another learner reads nothing of it — not the row, not the read, not the history.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select public.assert_true(
  (select count(*) = 0 from orders.orders),
  'another learner reads no order rows');

select public.assert_raises(
  $$select orders.read_order('ord_' || lower(replace(gen_random_uuid()::text, '-', '')))$$,
  'P0002',
  'an unknown reference is not_found for its own account');

select public.assert_true(
  (select count(*) = 0 from orders.list_orders()),
  'another learner has an empty purchase history');

-- S7/S9: the table is closed to direct writes, and no client can move an order to paid.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises(
  $$insert into orders.orders
      (reference, account_id, course_id, amount_minor, currency, commission_bps,
       idempotency_key, expires_at)
    values ('ord_directwrite00000000000000000001',
            '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d8',
            100000, 'NGN', 2500, 'orders-key-ten', now() + interval '30 minutes')$$,
  '42501',
  'a client cannot insert an order row directly');

select public.assert_raises(
  $$update orders.orders set state = 'paid' where idempotency_key = 'orders-key-one'$$,
  '42501',
  'a client cannot set an order to paid');

-- S11: staff read the row through their own policy, and hold no learner write path.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select public.assert_true(
  (select count(*) = 1 from orders.orders where idempotency_key = 'orders-key-one'),
  'an administrator reads the order through the staff policy');

-- S8: an order past its expiry reads as expired, writes its audit row, and a verify says so.
reset role;
update orders.orders set expires_at = now() - interval '1 minute'
where idempotency_key = 'orders-key-one';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_true(
  (select state = 'expired'
     from orders.read_order((select reference from orders.orders
                              where idempotency_key = 'orders-key-one'))),
  'a read stores expired for an order past its expiry');

reset role;
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'order.expired'
      and target_id = (select reference from orders.orders where idempotency_key = 'orders-key-one')),
  'the lazy expiry writes its audit row');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises_detail(
  $$select orders.order_for_verify((select reference from orders.orders
                                     where idempotency_key = 'orders-key-one'))$$,
  '22023',
  (select expires_at::text from orders.orders where idempotency_key = 'orders-key-one'),
  'a verify on an expired order answers order_expired with the instant');

select public.assert_true(
  (select count(*) = 1 from orders.list_orders()),
  'the purchase history still lists the expired order');

-- S7: an anonymous caller holds no order path at all.
set role anon;
set request.jwt.claim.sub = '';
select public.assert_raises(
  $$select orders.create_order('00000000-0000-0000-0000-0000000000d8', 'orders-key-eleven', null)$$,
  '42501',
  'an anonymous caller cannot create an order');

reset role;

-- ---------------------------------------------------------------- slice C: handoff and verify
-- The order above is expired, so slice C creates its own: an expired order's key is free again (§4.2).
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select orders.create_order('00000000-0000-0000-0000-0000000000d8', 'orders-key-twelve', null);

-- S: initialise stores the provider's transaction and moves the order to pending, never paid.
select public.assert_true(
  (select state = 'pending'
          and provider_reference = 'prov-one'
          and checkout_url = 'https://pay.test/one'
     from orders.record_initialised(
       (select reference from orders.orders where idempotency_key = 'orders-key-twelve'),
       'prov-one', 'https://pay.test/one')),
  'initialising stores the provider reference and moves the order to pending');

-- S8: an order past its expiry is refused with the instant, and stays expired.
reset role;
update orders.orders set expires_at = now() - interval '1 minute'
where idempotency_key = 'orders-key-twelve';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises(
  $$select orders.record_initialised(
      (select reference from orders.orders where idempotency_key = 'orders-key-twelve'),
      'prov-two', 'https://pay.test/two')$$,
  '22023',
  'an initialise on an expired order is refused');

-- S: a success answer is recorded, the audit row is written, and the state stays pending (D10).
reset role;
update orders.orders set expires_at = now() + interval '30 minutes'
where idempotency_key = 'orders-key-twelve';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_true(
  (select state = 'pending'
     from orders.record_verification(
       (select reference from orders.orders where idempotency_key = 'orders-key-twelve'),
       'prov-one', 'success', 100000, 'NGN', 'card', now(), 'test-verify-correlation')),
  'verification records the provider answer without settling');

reset role;
select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'order.verification_recorded'
      and correlation_id = 'test-verify-correlation'
      and after ->> 'providerStatus' = 'success'),
  'verification writes its audit row with the answer and the correlation id');
select public.assert_true(
  (select state = 'pending' from orders.orders where idempotency_key = 'orders-key-twelve'),
  'the order is still pending after a successful verification');

-- S1: an amount the provider reports that differs from the order is refused, not stored.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises(
  $$select orders.record_verification(
      (select reference from orders.orders where idempotency_key = 'orders-key-twelve'),
      'prov-one', 'success', 1, 'NGN', 'card', now(), null)$$,
  '22023',
  'a provider amount that differs from the order is refused');

-- S6: another learner cannot initialise or verify it.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select public.assert_raises(
  $$select orders.record_initialised(
      (select reference from orders.orders where idempotency_key = 'orders-key-twelve'),
      'prov-three', 'https://pay.test/three')$$,
  'P0002',
  'another learner cannot initialise the order');

-- S9: a settled order cannot be handed off again.
reset role;
update orders.orders set state = 'paid' where idempotency_key = 'orders-key-twelve';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_raises(
  $$select orders.record_initialised(
      (select reference from orders.orders where idempotency_key = 'orders-key-twelve'),
      'prov-four', 'https://pay.test/four')$$,
  '42501',
  'a paid order cannot be sent to the provider again');

reset role;

-- The fixture order count is what the suites before this one left, plus slice C's own order.
select public.assert_true(
  (select count(*) = 2 from orders.orders),
  'the suite leaves exactly two order rows behind');

-- Slice D: the payments flag is readable by an anonymous visitor, because the course page that
-- renders the Buy control is public, and it reads the seeded `false` rather than the fallback.
set role anon;
set request.jwt.claim.sub = '';

select public.assert_true(
  orders.setting_bool('feature_payments', true) = false,
  'the payments flag reads the seeded setting, not the fallback');

reset role;

-- ---------------------------------------------------------------- slice E
-- The provider's answer is stored on the order, so a receipt can name the method and the time
-- after a reload. The suite re-opens the expired fixture order as data first.
reset role;
update orders.orders set state = 'created', expires_at = now() + interval '30 minutes'
where idempotency_key = 'orders-key-one';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

-- The handoff comes first: `record_verification` records the answer but never moves the state (D10).
select orders.record_initialised(
  (select reference from orders.orders where idempotency_key = 'orders-key-one'),
  'prov-five', 'https://pay.test/five');

select public.assert_true(
  (select state = 'pending' and method = 'card' and paid_at is not null
          and provider_status = 'success'
     from orders.record_verification(
       (select reference from orders.orders where idempotency_key = 'orders-key-one'),
       'prov-five', 'success', 100000, 'NGN', 'card', '2026-12-04T12:45:00Z', null)),
  'verification stores the provider answer on the order');

select public.assert_true(
  (select method = 'card' and paid_at = '2026-12-04T12:45:00Z'::timestamptz
     from orders.read_order((select reference from orders.orders
                                where idempotency_key = 'orders-key-one'))),
  'the learner read returns the method and the paid time the receipt names');

reset role;
select public.assert_true(
  (select count(*) >= 1 from admin.audit_log
    where action = 'order.verification_recorded' and after ->> 'method' = 'card'),
  'the audit row still records the answer');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

-- A held purchase entitlement is what opens a paid course. The fixture entitlement is account
-- 0001's on `orders-entitled-course`.
select public.assert_true(
  (select source = 'purchase' and not already_enrolled
     from enrolment.enrol_entitled('00000000-0000-0000-0000-0000000000d5')),
  'an entitled learner enrols in the paid course with the purchase source');

select public.assert_true(
  (select already_enrolled
     from enrolment.enrol_entitled('00000000-0000-0000-0000-0000000000d5')),
  'a second call returns the existing enrolment');

select public.assert_raises(
  $$select enrolment.enrol_entitled('00000000-0000-0000-0000-0000000000d8')$$,
  '42501',
  'a paid course without the entitlement is refused');

select public.assert_raises(
  $$select enrolment.enrol_entitled('00000000-0000-0000-0000-0000000000d2')$$,
  '42501',
  'a free course has no entitlement path');

-- The browser's own insert admits a paid course only when the entitlement is already behind it.
select public.assert_raises(
  $$insert into enrolment.enrolments (account_id, course_id, status, source)
    values ('00000000-0000-0000-0000-000000000003',
            '00000000-0000-0000-0000-0000000000d5', 'active', 'purchase')$$,
  '42501',
  'a learner without the entitlement cannot write itself into a paid course');

reset role;

-- ---------------------------------------------------------------- P11-2 slice B
-- The webhook event store (SN-FS-PAY-001 F04, SN-DBD-001 §7.3): written by the intake on the
-- server connection, read by staff for the timeline, closed to every browser role.
reset role;

insert into payments.provider_events
  (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
values
  ('paystack', 'charge.success',
   (select reference from orders.orders where idempotency_key = 'orders-key-one'),
   '{"event":"charge.success"}'::jsonb, repeat('a', 64), true);

select public.assert_true(
  (select count(*) = 1 from payments.provider_events where payload_hash = repeat('a', 64)),
  'the intake stores one row for a signed delivery');

-- S4: the same body and event name is stored once, whatever its reference, so a replay is a
-- duplicate rather than a second row.
select public.assert_raises(
  $$insert into payments.provider_events
      (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
    values ('paystack', 'charge.success', 'another-reference',
            '{"event":"charge.success"}'::jsonb, repeat('a', 64), true)$$,
  '23505',
  'the same body and event name is stored once, so a redelivery is a duplicate');

-- SN-BR-603: one provider reference maps to at most one order. Slice C carried the column
-- without a constraint; the webhook is the path that would have broken the rule.
update orders.orders set provider_reference = 'prov-shared'
where idempotency_key = 'orders-key-one';

select public.assert_raises(
  $$update orders.orders set provider_reference = 'prov-shared'
    where idempotency_key = 'orders-key-twelve'$$,
  '23505',
  'two orders cannot share a provider reference');

-- S10: no browser role reads or writes the event store.
set role anon;
select public.assert_raises(
  $$select count(*) from payments.provider_events$$,
  '42501',
  'anon cannot read the payment event store');

reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select public.assert_true(
  (select count(*) = 0 from payments.provider_events),
  'a learner reads no payment event');

select public.assert_raises(
  $$insert into payments.provider_events
      (provider, event_type, payload, payload_hash, signature_valid)
    values ('paystack', 'charge.success', '{}'::jsonb, repeat('b', 64), true)$$,
  '42501',
  'no client role writes the payment event store');

select public.assert_raises(
  $$update payments.provider_events set outcome = 'fulfilled'$$,
  '42501',
  'no client role edits an outcome');

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select public.assert_true(
  (select count(*) = 1 from payments.provider_events where payload_hash = repeat('a', 64)),
  'an administrator reads the delivery through the staff policy');

reset role;

-- ---------------------------------------------------------------- P11-2 slice C
-- Fulfilment (SN-FS-PAY-001 F06, §8): the provider is asked, then one transaction moves the
-- order paid→fulfilled, grants the purchase entitlement and appends the ledger set. A replay, a
-- concurrent second delivery, an amount mismatch and a failed answer each write nothing twice.
reset role;

insert into catalogue.courses
  (id, slug, title, category_id, owner_type, access_type, price_minor,
   lifecycle_state, moderation_state, published_at)
select '00000000-0000-0000-0000-0000000000d9', 'orders-platform-course',
       'Orders Platform Course', c.id, 'platform', 'paid', 200000,
       'published', 'approved', now()
from catalogue.categories c
where c.slug = 'web-development';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select orders.create_order('00000000-0000-0000-0000-0000000000d9', 'orders-key-fourteen', null);
select orders.create_order('00000000-0000-0000-0000-0000000000d9', 'orders-key-fifteen', null);
select orders.create_order('00000000-0000-0000-0000-0000000000d9', 'orders-key-sixteen', null);

reset role;

-- Two deliveries for one order (the replay), one for a mismatch and one for a failed answer.
insert into payments.provider_events (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.success', reference, '{"event":"charge.success"}'::jsonb, repeat('b', 64), true
from orders.orders where idempotency_key = 'orders-key-one';

insert into payments.provider_events (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.success', reference, '{"event":"charge.success"}'::jsonb, repeat('c', 64), true
from orders.orders where idempotency_key = 'orders-key-one';

insert into payments.provider_events (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.success', reference, '{"event":"charge.success"}'::jsonb, repeat('d', 64), true
from orders.orders where idempotency_key = 'orders-key-fifteen';

insert into payments.provider_events (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.failed', reference, '{"event":"charge.failed"}'::jsonb, repeat('e', 64), true
from orders.orders where idempotency_key = 'orders-key-sixteen';

insert into payments.provider_events (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.success', reference, '{"event":"charge.success"}'::jsonb, repeat('f', 64), true
from orders.orders where idempotency_key = 'orders-key-fourteen';

-- S1/F06: a matching success fulfils the order, grants one purchase entitlement and writes the
-- balanced set: 2500 bps of 100000 to the platform, the rest to the instructor.
select public.assert_true(
  payments.fulfil_order(
    (select id from payments.provider_events where payload_hash = repeat('b', 64)),
    'success', 100000, 'NGN', 'card', '2026-12-04T12:45:00Z'::timestamptz) = 'fulfilled',
  'a matching success fulfils the order');

select public.assert_true(
  (select state = 'fulfilled' and provider_status = 'success' and method = 'card'
     from orders.orders where idempotency_key = 'orders-key-one'),
  'the order moves to fulfilled with the provider answer recorded');

select public.assert_true(
  (select count(*) = 1 from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000001'
      and course_id = '00000000-0000-0000-0000-0000000000d8'
      and source = 'purchase' and revoked_at is null),
  'one purchase entitlement is granted for the course');

-- SN-BR-606 and SN-FS-PAY-001 §9.1: commission 25000, net 75000, and the two sum to the gross.
select public.assert_true(
  (select count(*) = 1 and bool_and(e.gross_minor = 100000 and e.commission_minor = 25000
                                   and e.net_minor = 75000 and e.state = 'pending')
     from ledger.earnings e
    join orders.orders o on o.id = e.order_id
   where o.idempotency_key = 'orders-key-one'),
  'the earning is pending and 25000 + 75000 = 100000');

select public.assert_true(
  (select count(*) = 2 and bool_and(direction = 'credit')
     from ledger.entries en
    join orders.orders o on o.id = en.order_id
   where o.idempotency_key = 'orders-key-one'),
  'two credit entries — the commission and the instructor share — are appended');

select public.assert_true(
  (select outcome = 'fulfilled' from payments.provider_events where payload_hash = repeat('b', 64)),
  'the delivery records that it was fulfilled');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'order.fulfilled'
      and target_id = (select reference from orders.orders where idempotency_key = 'orders-key-one')),
  'the fulfilment writes its audit row');

-- S4/S5: the same delivery again, and a second delivery of the same order, both answer settled and
-- write no second entitlement, earning or entry.
select public.assert_true(
  payments.fulfil_order(
    (select id from payments.provider_events where payload_hash = repeat('b', 64)),
    'success', 100000, 'NGN', 'card', '2026-12-04T12:45:00Z'::timestamptz) = 'settled',
  'a replay of the same delivery is settled');

select public.assert_true(
  payments.fulfil_order(
    (select id from payments.provider_events where payload_hash = repeat('c', 64)),
    'success', 100000, 'NGN', 'card', '2026-12-04T12:45:00Z'::timestamptz) = 'settled',
  'a second delivery of the same order is settled too');

select public.assert_true(
  (select count(*) = 1 from enrolment.entitlements
    where account_id = '00000000-0000-0000-0000-000000000001'
      and course_id = '00000000-0000-0000-0000-0000000000d8'
      and revoked_at is null),
  'a replay grants no second entitlement');

select public.assert_true(
  (select count(*) = 2 from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.idempotency_key = 'orders-key-one'),
  'a replay appends no second entry');

select public.assert_true(
  (select count(*) = 1 from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'orders-key-one'),
  'a replay writes no second earning');

-- S7: an amount that differs from the order's own snapshot is recorded and fulfils nothing. The
-- provider cannot set the price, and no ledger entry is written for the delivery.
select public.assert_true(
  payments.fulfil_order(
    (select id from payments.provider_events where payload_hash = repeat('d', 64)),
    'success', 199999, 'NGN', 'card', '2026-12-04T12:45:00Z'::timestamptz) = 'amount_mismatch',
  'a mismatched amount does not fulfil the order');

select public.assert_true(
  (select state in ('created', 'pending') and provider_status is null
     from orders.orders where idempotency_key = 'orders-key-fifteen'),
  'the mismatched order stays payable and is not marked paid');

select public.assert_true(
  (select count(*) = 1 from admin.audit_log
    where action = 'order.amount_mismatch'
      and target_id = (select reference from orders.orders where idempotency_key = 'orders-key-fifteen')),
  'the mismatch is alerted through the audit row');

-- S8/SN-BR-613: a failed answer leaves the order payable and writes no ledger entry.
select public.assert_true(
  payments.fulfil_order(
    (select id from payments.provider_events where payload_hash = repeat('e', 64)),
    'failed', null, 'NGN', 'card', null) = 'not_success',
  'a failed answer does not fulfil the order');

select public.assert_true(
  (select state in ('created', 'pending') and provider_status = 'failed'
     from orders.orders where idempotency_key = 'orders-key-sixteen'),
  'the failed order stays payable and records the reason');

select public.assert_true(
  (select count(*) = 0 from ledger.entries en
     join orders.orders o on o.id = en.order_id
    where o.idempotency_key = 'orders-key-sixteen'),
  'a failed answer writes no ledger entry');

-- F21: a platform-owned course earns the platform the whole amount, and writes no earning row.
select public.assert_true(
  payments.fulfil_order(
    (select id from payments.provider_events where payload_hash = repeat('f', 64)),
    'success', 200000, 'NGN', 'card', '2026-12-04T12:45:00Z'::timestamptz) = 'fulfilled',
  'a platform course is fulfilled');

select public.assert_true(
  (select count(*) = 0 from ledger.earnings e
     join orders.orders o on o.id = e.order_id
    where o.idempotency_key = 'orders-key-fourteen'),
  'a platform-owned course writes no instructor earning');

select public.assert_true(
  (select count(*) = 1 and bool_and(en.amount_minor = 200000)
     from ledger.entries en
    join orders.orders o on o.id = en.order_id
   where o.idempotency_key = 'orders-key-fourteen'),
  'the whole amount lands in the platform revenue account');

-- S10: a browser role cannot reach the ledger, and the entries cannot be rewritten.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select public.assert_raises(
  $$select count(*) from ledger.entries$$,
  '42501',
  'no client role reads the ledger');

select public.assert_raises(
  $$select payments.fulfil_order(gen_random_uuid(), 'success', 1, 'NGN', null, null)$$,
  '42501',
  'no client role calls the fulfilment transaction');

reset role;

select public.assert_raises(
  $$update ledger.entries set amount_minor = 1$$,
  '42501',
  'the ledger is append-only');

reset role;

-- ---------------------------------------------------------------- P11-2 slice D
-- The admin order detail (SN-FS-ADM-F41): the staff order read, the F12 timeline and the ledger
-- set beside it, plus the notices §8's closing step writes inside the fulfilment transaction.

-- §8's last step, written for the order key-one fulfilled above: one receipt for the learner and one
-- sale notice for the instructor, whose profile a2 is owned by account 2. The replay wrote neither
-- twice, because it returned before this point.
select public.assert_true(
  (select count(*) = 1 from notify.notifications n
    where n.kind = 'purchase_receipt'
      and n.account_id = '00000000-0000-0000-0000-000000000001'
      and n.link_path = '/dashboard/purchases/'
        || (select reference from orders.orders where idempotency_key = 'orders-key-one')),
  'the fulfilment writes the learner receipt notice once');

select public.assert_true(
  (select count(*) = 1 from notify.notifications n
    where n.kind = 'sale_notice'
      and n.account_id = '00000000-0000-0000-0000-000000000002'
      and n.link_path = '/instructor'),
  'the fulfilment writes the instructor sale notice once');

-- F21: a platform-owned course earns no instructor, so it writes no sale notice either.
select public.assert_true(
  (select count(*) = 1 from notify.notifications n
    where n.kind = 'purchase_receipt'
      and n.link_path = '/dashboard/purchases/'
        || (select reference from orders.orders where idempotency_key = 'orders-key-fourteen')),
  'a platform course still writes the learner receipt');

-- Staff read the order through the console read, which is not `orders.read_order`.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';

select public.assert_true(
  (select (orders.admin_read(o.reference)).state = 'fulfilled'
     from orders.orders o where o.idempotency_key = 'orders-key-one'),
  'an administrator reads one order through the console read');

select public.assert_true(
  (select (orders.admin_read(o.reference)).provider_status = 'success'
     from orders.orders o where o.idempotency_key = 'orders-key-one'),
  'the console read carries the provider answer on the order');

-- F12: both deliveries of the order, with their outcome, through the staff read.
-- Three deliveries carry this reference: slice B stored one and never processed it, and slice C
-- fulfilled the other two.
select public.assert_true(
  (select count(*) = 3
     from payments.order_events(
       (select reference from orders.orders where idempotency_key = 'orders-key-one'))),
  'staff read every delivery of the order');

select public.assert_true(
  (select count(*) = 2
     from payments.order_events(
       (select reference from orders.orders where idempotency_key = 'orders-key-one'))
    where outcome = 'fulfilled'),
  'the two deliveries the fulfilment handled are marked fulfilled');

select public.assert_true(
  (select count(*) = 1
     from payments.order_events(
       (select reference from orders.orders where idempotency_key = 'orders-key-fifteen'))),
  'the mismatched order lists its own delivery');

-- F41: the ledger set beside the timeline, in append order.
select public.assert_true(
  (select count(*) = 2
     from ledger.order_entries(
       (select reference from orders.orders where idempotency_key = 'orders-key-one'))),
  'the two ledger entries are read beside the timeline');

select public.assert_true(
  (select bool_and(account_kind in ('platform_revenue', 'instructor_payable'))
     from ledger.order_entries(
       (select reference from orders.orders where idempotency_key = 'orders-key-one'))),
  'the entries name the platform and the instructor account');

select public.assert_true(
  (select sum(amount_minor) = 100000
     from ledger.order_entries(
       (select reference from orders.orders where idempotency_key = 'orders-key-one'))),
  'the set still sums to the gross the order recorded');

-- S10: a learner and an anonymous caller reach none of the three reads.
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select public.assert_raises(
  $$select count(*) from payments.order_events('orders-unknown')$$,
  '42501',
  'a learner cannot read the provider timeline');

select public.assert_raises(
  $$select count(*) from ledger.order_entries('orders-unknown')$$,
  '42501',
  'a learner cannot read a ledger set');

select public.assert_raises(
  $$select (orders.admin_read('orders-unknown')).state$$,
  '42501',
  'a learner cannot read an order through the console read');

reset role;

set role anon;
set request.jwt.claim.sub = '';

select public.assert_raises(
  $$select count(*) from payments.order_events('orders-unknown')$$,
  '42501',
  'an anonymous caller cannot read the provider timeline');

reset role;

-- An unknown reference is a not-found answer, not an empty page.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select public.assert_raises(
  $$select (orders.admin_read('orders-unknown')).state$$,
  'P0002',
  'an unknown reference answers not_found');

reset role;
