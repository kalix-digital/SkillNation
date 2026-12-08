"""P11-8 slice C: the concurrency harness (SN-FIN-001 §4.4, §7 S7–S9, §6 D3).

`verify_local.py` runs each suite through one `psql`, so a suite cannot produce a race: the second
call always starts after the first has committed. This harness opens three real connections and makes
the race deterministic with a blocker:

  1. the blocker takes the row lock the act needs and holds it in an open transaction;
  2. two callers issue the same act against different deliveries / requests, in their own
     transactions, and both stop on that lock;
  3. the blocker commits, the two callers unblock and race;
  4. the harness reads the database back and requires exactly one financial outcome.

Three acts are raced, because they are the three places a double spend could appear:

  * fulfilment — two deliveries of one order            (S7; F3's "replay and concurrency")
  * the reservation — two withdrawals against one balance (S8; F5)
  * the refund — two `process_refund` calls on one approved refund (S9; F6)

What is claimed is only that the outcome is one ledger set and that neither caller saw an unexpected
error. The order in which the callers proceed is the scheduler's and is not asserted; nothing here
measures contention, latency or lock waits.

Usage: python supabase/tests/concurrent_fulfilment.py <database-uri> [psql-path]
"""

import os
import subprocess
import sys
import threading
import time

PSQL = sys.argv[2] if len(sys.argv) > 2 else os.environ.get("PSQL", "psql")
URI = sys.argv[1]

# The rows this harness builds. They are its own: no earlier suite writes these ids, and the harness
# deletes nothing, so a failure leaves the database readable for a second look.
LEARNER = "00000000-0000-0000-0000-000000000051"
REFUND_LEARNER = "00000000-0000-0000-0000-000000000052"
INSTRUCTOR_ACCOUNT = "00000000-0000-0000-0000-000000000053"
FINANCE = "00000000-0000-0000-0000-000000000011"
COURSE = "00000000-0000-0000-0000-0000000000c1"
INSTRUCTOR_PROFILE = "00000000-0000-0000-0000-0000000000b1"
BANK_ACCOUNT = "00000000-0000-0000-0000-0000000000bd"
ORDER_RACE = "ord_concurrent0000000000000001"
ORDER_REFUND = "ord_concurrent0000000000000002"
REFUND_ROW = "00000000-0000-0000-0000-0000000000e1"

failures = []


def check(condition, message):
    if condition:
        print(f"  ok    {message}")
    else:
        failures.append(message)
        print(f"  FAIL  {message}")


class Session:
    """One interactive psql process. Each statement is followed by a marker `\\echo`, so the caller
    blocks until the server has answered and the output has been flushed."""

    def __init__(self, name):
        command = [PSQL, URI, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=0"]
        # psql's stdout is block-buffered when it is a pipe, which would deadlock a reader; stdbuf
        # line-buffers it where coreutils provides one.
        if _which("stdbuf"):
            command = ["stdbuf", "-oL", "-eL"] + command
        self.name = name
        self.process = subprocess.Popen(
            command,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        self.count = 0

    def run(self, sql):
        self.count += 1
        marker = f"__END_{self.name}_{self.count}__"
        self.process.stdin.write(sql.strip() + f"\n\\echo {marker}\n")
        self.process.stdin.flush()
        lines = []
        while True:
            line = self.process.stdout.readline()
            if line == "":
                raise RuntimeError(f"{self.name}: psql exited while running: {sql[:120]}")
            if line.strip() == marker:
                return "\n".join(lines)
            lines.append(line.rstrip("\n"))

    def close(self):
        try:
            self.process.stdin.write("\\q\n")
            self.process.stdin.flush()
            self.process.wait(timeout=10)
        except Exception:
            self.process.kill()


def _which(name):
    for directory in os.environ.get("PATH", "").split(os.pathsep):
        candidate = os.path.join(directory, name)
        if os.path.isfile(candidate) and os.access(candidate, os.X_OK):
            return candidate
    return None


def expect_ok(output, label):
    if "ERROR" in output:
        raise RuntimeError(f"{label}: unexpected error\n{output}")
    return output


def scalar(session, sql, label="query"):
    output = expect_ok(session.run(sql), label)
    lines = [line for line in output.splitlines() if line.strip()]
    return lines[-1].strip() if lines else ""


def race(blocker, blocker_sql, callers, wait_pattern, expected_waiters=2, timeout=20):
    """Hold a lock, issue every caller, wait until they are all blocked, then release.

    callers is a list of (name, session, sql). Each caller's SQL is a whole transaction so the
    unblocked statement commits before its marker returns."""
    expect_ok(blocker.run(blocker_sql), f"{blocker.name} blocker")

    results = [None] * len(callers)

    def worker(index, name, session, sql):
        try:
            results[index] = session.run(sql)
        except Exception as error:  # pragma: no cover - a harness failure, not a product one
            results[index] = f"EXCEPTION {error}"

    threads = [
        threading.Thread(target=worker, args=(index, name, session, sql), daemon=True)
        for index, (name, session, sql) in enumerate(callers)
    ]
    for thread in threads:
        thread.start()

    deadline = time.time() + timeout
    waiters = 0
    while time.time() < deadline:
        waiters = int(
            scalar(
                blocker,
                "select count(*) from pg_stat_activity "
                f"where wait_event_type = 'Lock' and query ilike '{wait_pattern}';",
                "wait count",
            )
            or 0
        )
        if waiters >= expected_waiters:
            break
        time.sleep(0.1)
    else:
        raise RuntimeError(f"callers did not block on the lock (saw {waiters} waiting)")

    # The release: both callers are queued on the lock the blocker holds.
    expect_ok(blocker.run("commit;"), f"{blocker.name} release")
    for thread in threads:
        thread.join(timeout=timeout)
        if thread.is_alive():
            raise RuntimeError("a caller never finished after the lock was released")
    return results


def answers(outputs):
    parsed = []
    for output in outputs:
        lines = [line for line in output.splitlines() if line.strip()]
        parsed.append(lines[-1].strip() if lines else "")
    return parsed


def main():
    admin = Session("admin")
    blocker = Session("blocker")
    a = Session("a")
    b = Session("b")
    sessions = [admin, blocker, a, b]

    try:
        # ------------------------------------------------------------ fixtures (as the owner)
        expect_ok(
            admin.run(
                f"""
insert into auth.users (id, email) values
  ('{LEARNER}', 'concurrent-fulfilment@example.test'),
  ('{REFUND_LEARNER}', 'concurrent-refund@example.test'),
  ('{INSTRUCTOR_ACCOUNT}', 'concurrent-instructor@example.test')
on conflict (id) do nothing;

update identity.accounts set email_verified_at = now()
where id in ('{LEARNER}', '{REFUND_LEARNER}', '{INSTRUCTOR_ACCOUNT}');

insert into instructor.instructor_profiles (id, account_id, slug, status, approved_at)
values ('{INSTRUCTOR_PROFILE}', '{INSTRUCTOR_ACCOUNT}', 'concurrent-instructor', 'approved', now())
on conflict (id) do nothing;

insert into instructor.bank_accounts
  (id, instructor_profile_id, bank_code, bank_name, account_number_enc,
   account_number_last4, account_name, verified_at)
values ('{BANK_ACCOUNT}', '{INSTRUCTOR_PROFILE}', '058', 'Guaranty Trust Bank',
        'enc:concurrent', '0053', 'Concurrent Instructor', now())
on conflict (id) do nothing;

insert into orders.orders
  (reference, account_id, course_id, state, amount_minor, currency, commission_bps,
   idempotency_key, expires_at)
values
  ('{ORDER_RACE}',   '{LEARNER}',        '{COURSE}', 'created', 100000, 'NGN', 2500,
   'concurrent-fulfilment', now() + interval '30 minutes'),
  ('{ORDER_REFUND}', '{REFUND_LEARNER}', '{COURSE}', 'created', 100000, 'NGN', 2500,
   'concurrent-refund', now() + interval '30 minutes')
on conflict (reference) do nothing;

insert into payments.provider_events
  (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
select 'paystack', 'charge.success', v.reference, '{{"event":"charge.success"}}'::jsonb,
       md5(v.reference) || md5(v.reference), true
from (values ('{ORDER_RACE}'), ('{ORDER_REFUND}')) as v(reference)
on conflict do nothing;
"""
            ),
            "fixtures",
        )

        # The refund case's sale is fulfilled here, so its reversal has two credits to cancel.
        expect_ok(
            admin.run(
                f"""
select payments.fulfil_order(
  (select id from payments.provider_events where provider_reference = '{ORDER_REFUND}'),
  'success', 100000, 'NGN', 'card', now());
"""
            ),
            "refund sale",
        )

        expect_ok(
            admin.run(
                f"""
insert into payments.refunds
  (id, order_id, amount_minor, currency, reason, requested_by, requested_at, state,
   decided_by, decided_at, decision_reason)
select '{REFUND_ROW}', o.id, o.amount_minor, o.currency, 'Concurrency harness',
       '{REFUND_LEARNER}', now(), 'approved', '{FINANCE}', now(), 'Approved'
from orders.orders o where o.reference = '{ORDER_REFUND}'
on conflict (id) do nothing;
"""
            ),
            "refund row",
        )

        # The withdrawal case's balance: one credit, so the ceiling is known exactly.
        payable = scalar(
            admin,
            f"select ledger.account('instructor_payable', '{INSTRUCTOR_ACCOUNT}', 'NGN');",
            "payable account",
        )
        expect_ok(
            admin.run(
                f"""
insert into ledger.entries
  (account_id, entry_type, direction, amount_minor, currency, description)
values ('{payable}', 'adjustment', 'credit', 1000000, 'NGN',
        'concurrency harness opening balance');
"""
            ),
            "opening balance",
        )

        # ------------------------------------------------------------ S7: fulfilment
        print("fulfilment — two deliveries of one order, released from one lock")
        event_a = scalar(
            admin,
            f"""select id from payments.provider_events
                 where provider_reference = '{ORDER_RACE}'
                 order by payload_hash limit 1;""",
            "event a",
        )
        # A second delivery of the same order, so both callers pass the replay check on the event and
        # meet at the order row.
        expect_ok(
            admin.run(
                f"""
insert into payments.provider_events
  (provider, event_type, provider_reference, payload, payload_hash, signature_valid)
values ('paystack', 'charge.success', '{ORDER_RACE}', '{{"event":"charge.success"}}'::jsonb,
        md5('{ORDER_RACE}-second') || md5('{ORDER_RACE}-second'), true)
on conflict do nothing;"""
            ),
            "second delivery",
        )
        event_b = scalar(
            admin,
            f"""select id from payments.provider_events
                 where provider_reference = '{ORDER_RACE}'
                 order by payload_hash limit 1 offset 1;""",
            "event b",
        )

        call = (
            "begin; select payments.fulfil_order('{event}', 'success', 100000, 'NGN', 'card', now());"
            " commit;"
        )
        results = race(
            blocker,
            f"begin; select 1 from orders.orders where reference = '{ORDER_RACE}' for update;",
            [
                ("a", a, call.format(event=event_a)),
                ("b", b, call.format(event=event_b)),
            ],
            "%fulfil_order%",
        )
        for name, output in zip(("a", "b"), results):
            check(
                "ERROR" not in output,
                f"caller {name} saw no error ({answers([output])[0]})",
            )
        check(
            sorted(answers(results)) == ["fulfilled", "settled"],
            f"exactly one caller fulfils and one answers settled (got {answers(results)})",
        )
        check(
            scalar(
                admin,
                f"select count(*) from ledger.earnings e join orders.orders o on o.id = e.order_id "
                f"where o.reference = '{ORDER_RACE}';",
            )
            == "1",
            "one earning",
        )
        check(
            scalar(
                admin,
                f"select count(*) from ledger.entries e join orders.orders o on o.id = e.order_id "
                f"where o.reference = '{ORDER_RACE}';",
            )
            == "2",
            "two entries",
        )
        check(
            scalar(
                admin,
                f"select count(*) from enrolment.entitlements "
                f"where account_id = '{LEARNER}' and course_id = '{COURSE}' and revoked_at is null;",
            )
            == "1",
            "one purchase entitlement",
        )
        check(
            scalar(
                admin,
                f"select count(*) from admin.audit_log "
                f"where action = 'order.fulfilled' and target_id = '{ORDER_RACE}';",
            )
            == "1",
            "one order.fulfilled audit row",
        )

        # ------------------------------------------------------------ S8: the reservation
        print("withdrawal reservation — two requests against one balance")
        request = (
            "set role authenticated; set request.jwt.claim.sub = '{account}'; begin;"
            " select ledger.request_withdrawal(800000, '{bank}'); commit;"
        ).format(account=INSTRUCTOR_ACCOUNT, bank=BANK_ACCOUNT)
        results = race(
            blocker,
            f"begin; select id from ledger.accounts where id = '{payable}' for update;",
            [("a", a, request), ("b", b, request)],
            "%request_withdrawal%",
        )
        failed = [output for output in results if "ERROR" in output]
        check(len(failed) == 1, f"exactly one request is refused (got {len(failed)})")
        check(
            all("insufficient_balance" in output for output in failed),
            "the refusal is the balance, not an unrelated error",
        )
        check(
            scalar(
                admin,
                f"select count(*) from ledger.withdrawals where instructor_profile_id = '{INSTRUCTOR_PROFILE}';",
            )
            == "1",
            "one withdrawal row",
        )
        check(
            scalar(
                admin,
                f"select coalesce(sum(amount_minor), 0) from ledger.withdrawals "
                f"where instructor_profile_id = '{INSTRUCTOR_PROFILE}' "
                "and state in ('requested', 'approved');",
            )
            == "800000",
            "the reservation is the one request's amount, never the two",
        )
        check(
            scalar(
                admin,
                f"select 1000000 - coalesce(sum(amount_minor), 0) >= 0 from ledger.withdrawals "
                f"where instructor_profile_id = '{INSTRUCTOR_PROFILE}' "
                "and state in ('requested', 'approved');",
            )
            == "t",
            "available money never goes negative",
        )

        # ------------------------------------------------------------ S9: the refund
        print("refund processing — two calls on one approved refund")
        process = (
            "set role authenticated; set request.jwt.claim.sub = '{finance}'; begin;"
            " select payments.process_refund('{refund}', 'PSK-CONCURRENT-1'); commit;"
        ).format(finance=FINANCE, refund=REFUND_ROW)
        results = race(
            blocker,
            f"begin; select id from payments.refunds where id = '{REFUND_ROW}' for update;",
            [("a", a, process), ("b", b, process)],
            "%process_refund%",
        )
        for name, output in zip(("a", "b"), results):
            check("ERROR" not in output, f"caller {name} saw no error")
        check(
            answers(results) == ["processed", "processed"],
            f"both callers answer processed (got {answers(results)})",
        )
        check(
            scalar(
                admin,
                f"select count(*) from ledger.entries where order_id = "
                f"(select id from orders.orders where reference = '{ORDER_REFUND}') "
                "and entry_type = 'reversal';",
            )
            == "2",
            "one reversal set — two debits, not four",
        )
        check(
            scalar(
                admin,
                f"select count(*) from admin.audit_log "
                f"where action = 'refund.processed' and target_id = '{REFUND_ROW}';",
            )
            == "1",
            "one refund.processed audit row",
        )
        check(
            scalar(
                admin,
                f"select state from payments.refunds where id = '{REFUND_ROW}';",
            )
            == "processed",
            "the refund is processed once",
        )
        check(
            scalar(
                admin,
                f"select state from orders.orders where reference = '{ORDER_REFUND}';",
            )
            == "refunded",
            "the order is refunded",
        )

        print(
            "counts: fulfilment one earning / two entries / one entitlement / one audit row; "
            "reservation one row at 800000 of 1000000; refund two reversal debits"
        )
    finally:
        for session in sessions:
            session.close()

    if failures:
        print(f"FAILED — {len(failures)} case(s)")
        return 1
    print("ok    concurrency harness: one ledger set for fulfilment, the reservation and the refund")
    return 0


if __name__ == "__main__":
    sys.exit(main())
