"""Local verification: start a temporary Postgres, apply the shim and migrations, run RLS tests."""
import glob
import os
import subprocess
import sys

import pgserver

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PSQL = os.path.join(os.path.dirname(pgserver.__file__), "pginstall", "bin", "psql")
PGDATA = os.environ.get("SN_PGDATA", "/tmp/pgdata-verify")

server = pgserver.get_server(PGDATA, cleanup_mode="stop")
uri = server.get_uri()
print("postgres ready:", uri.split("@")[-1])

# The bundled PostgreSQL has no contrib extensions, so these two migrations are skipped locally:
# 0000 creates pgcrypto/citext/pg_trgm (the shim substitutes a citext domain), and 0009 builds
# trigram indexes that require pg_trgm. Everything else runs verbatim.
SKIP = {"20261116090000_extensions.sql", "20261116090009_search_indexes.sql"}

files = ["supabase/tests/local_shim.sql"]
for path in sorted(glob.glob(os.path.join(ROOT, "supabase/migrations/*.sql"))):
    name = os.path.basename(path)
    if name in SKIP:
        print(f"skip {name} (needs contrib extensions; Supabase-only)")
        continue
    files.append(os.path.relpath(path, ROOT))
files.append("supabase/tests/rls_smoke.sql")
# The application workflow reuses rls_smoke's accounts and course fixtures.
files.append("supabase/tests/instructor_application.sql")
# The dashboard ownership suite builds on both, adding its own second instructor.
files.append("supabase/tests/instructor_dashboard.sql")
# The instructor authoring suite builds on the dashboard fixtures (accounts 2, 14, 15).
files.append("supabase/tests/instructor_authoring.sql")
# The review-column guard reuses the authoring fixtures (owned draft c2, second instructor c7).
files.append("supabase/tests/course_review_guard.sql")
# The moderation suite submits its own drafts and adds a moderator to the same fixtures.
files.append("supabase/tests/course_moderation.sql")
# The media upload suite reuses the same approved, revoked and applicant accounts.
files.append("supabase/tests/media_upload_pipeline.sql")
# The PostgREST read path reuses rls_smoke's fixtures, so it runs after them.
files.append("supabase/tests/lesson_read_rpc.sql")
# Re-review runs last: it creates its own published course so no earlier fixture or catalogue count
# moves, and it reads the accounts and moderator the earlier suites leave behind.
files.append("supabase/tests/course_rereview.sql")
# The static page CMS seeds its own six pages and writes only inside the `content` schema, so it
# changes no catalogue or course fixture; it reuses the accounts and roles the earlier suites create.
files.append("supabase/tests/static_page_cms.sql")
# The orders suite reuses the same accounts and courses; it writes only inside the `orders` schema
# and adds its own courses, so no earlier fixture or count moves.
files.append("supabase/tests/orders.sql")
# The ledger balances suite derives from the ledger set the fulfilment wrote, so it runs after the
# orders suite; it reads the accounts and the earning that suite leaves behind.
files.append("supabase/tests/ledger_balances.sql")
# The quiz and certificate suite builds its own accounts, courses and certificate rows, so it
# runs before the financial suites and moves no figure they read.
files.append("supabase/tests/quiz_certificates.sql")
# The bookmarks and reviews suite builds its own accounts and courses, so it runs before the
# financial suites and moves no figure they read.
files.append("supabase/tests/bookmarks_reviews.sql")
# The academies suite uses its own staff accounts (91–94), leaves seven seeded academies and the
# original category mappings behind, and restores feature_academies false, so it moves no figure
# the financial suites read.
files.append("supabase/tests/academies.sql")
# The tools suite uses its own staff accounts (95–98), deletes its test tool and leaves the 20 seeded
# tools inactive with feature_tools false, so it moves no figure the financial suites read.
files.append("supabase/tests/tools.sql")
# The Library suite uses its own staff accounts (111–114), deletes its own Library rows and leaves
# feature_library false, so it moves no figure the financial suites read.
files.append("supabase/tests/library.sql")
# The blog suite uses its own staff accounts (121–125), deletes its own posts and taxonomy and
# leaves the three imported published posts, so it moves no figure the financial suites read.
files.append("supabase/tests/blog_home.sql")
# The settlement suite promotes earnings the balances suite leaves pending or available, so it
# runs after it; it adds its own orders, earnings and entries and moves no earlier figure.
files.append("supabase/tests/settlement.sql")
# The withdrawal requests suite reserves the balance the settlement suite leaves available, so it
# runs after it; it adds its own orders, earnings, entries and bank accounts and moves no earlier row.
files.append("supabase/tests/withdrawal_requests.sql")
# The decisions suite decides and pays the rows the requests suite leaves requested, so it runs
# after it and adds no new fixture account.
files.append("supabase/tests/withdrawal_decisions.sql")
# The reservation suite reads and pays the rows the decisions suite leaves approved or open, so it
# runs after it; it adds one funded sale and deletes its own open request at the end.
files.append("supabase/tests/withdrawal_reservation.sql")
# The reads suite pages over the rows every earlier withdrawal suite leaves on account 2, including
# the failed request the reservation suite writes last.
files.append("supabase/tests/withdrawal_reads.sql")
# The refund requests suite writes only inside `payments`, `orders` and its own fixtures, so it runs
# after every withdrawal row and moves no earlier figure.
files.append("supabase/tests/refund_requests.sql")
# The decisions suite decides and processes the requests suite's own requested refund, so it runs
# after it; it adds two orders and their courses and leaves no refund open.
files.append("supabase/tests/refund_decisions.sql")
# The reversal suite builds its own complete sale for two instructors and processes both refunds, so
# it runs last; it adds nothing an earlier suite reads and leaves no refund open.
files.append("supabase/tests/refund_reversal.sql")
# The reconciliation suite reads periods in March 2025 that no earlier suite writes to, so every figure
# it asserts is its own; it runs last and writes only snapshots and its own fixtures.
files.append("supabase/tests/reconciliation.sql")
# The financial hardening suite reads the ledger set every earlier suite wrote and builds its own
# orders and one refund on top of it, so it runs last; it moves no earlier figure.
files.append("supabase/tests/financial_hardening.sql")
# The referral suite creates its own courses and accounts and writes only inside the `referral` schema,
# so it runs after every financial suite and moves no earlier figure.
files.append("supabase/tests/referral.sql")
# The AI platform suite uses its own accounts (131–139), writes only inside the `ai` schema and
# leaves feature_ai false, so it runs after the financial suites and moves no earlier figure.
files.append("supabase/tests/ai_platform.sql")
# P15-3: AI Assistant conversations, messages, feedback, reports and cancel. Own accounts 141–144;
# leaves feature_ai false.
files.append("supabase/tests/ai_conversations.sql")
# P15-4: the thirteen presets, prompts and role guardrails. Own accounts 146–147; leaves
# feature_ai false and every seeded preset enabled.
files.append("supabase/tests/ai_presets.sql")
# P15-5: credit package checkout, fulfilment, refund reversal and staff ledger view. Own accounts
# 148–149; leaves feature_ai false and the three packages active.
files.append("supabase/tests/ai_credit_checkout.sql")
# P15-6: cost dashboard reads (daily cost, credit revenue and margin; negative-margin runs). Own
# account 151; reuses Admin 134 and Finance 135 and leaves feature_ai false.
files.append("supabase/tests/ai_cost_dashboard.sql")
# P15-6 follow-up: 70%/90% daily spend alerts and guarded support diagnostics with audit. Own
# accounts 152–154; reuses Admin 134 and Finance 135 and leaves feature_ai false.
files.append("supabase/tests/ai_spend_alerts_support.sql")
# P16-2: Studio core (schema, projects, versions, assets, jobs and credit metering). Own accounts
# 161–166; leaves feature_studio false.
files.append("supabase/tests/studio_core.sql")
# P16-3: Studio font registry seed (six approved OFL-1.1 fonts, RLS read-only). Own account 167;
# leaves feature_studio false.
files.append("supabase/tests/studio_fonts.sql")
# P17-2: Community core (schema, RLS, groups, posts, comments, reactions, follows, reports,
# moderation, restrictions, appeals and rate limits). Own accounts 171–181; leaves
# feature_community false.
files.append("supabase/tests/community_core.sql")
# P17-3: Community viewer state (own follow, guideline acceptance and Helpful reactions). Reuses
# the P17-2 fixtures; leaves feature_community false.
files.append("supabase/tests/community_viewer_state.sql")
# P17-4: Opportunities core (schema, RLS, verification, expiry job, reports and click counters).
# Own accounts 201–209; leaves feature_opportunities false.
files.append("supabase/tests/opportunity_core.sql")
# P17-5: R8 abuse tests, rate limits, audit rows and retention purge jobs. Own accounts 221–234;
# leaves feature_community and feature_opportunities false.
files.append("supabase/tests/r8_abuse_audit.sql")
# P20-1: learner country/time zone and one-device account binding. Own accounts 191–194.
files.append("supabase/tests/identity_region_device.sql")
# SN-QZ-001 Phase 1: online quiz core (course quiz authoring, student attempt and scoring).
# Own accounts 241–243; own courses b101–b102.
files.append("supabase/tests/quiz_phase1.sql")
files.append("supabase/tests/quiz_phase2.sql")
# SN-QZ-001 Phase 4: quiz proctoring (consent, photos, events, review, retention, purge).
# Own accounts 247–250; own stand-alone quiz.
files.append("supabase/tests/quiz_phase4.sql")

failures = []
for rel in files:
    path = os.path.join(ROOT, rel)
    with open(path, "rb") as handle:
        result = subprocess.run(
            [PSQL, uri, "-v", "ON_ERROR_STOP=1", "-q", "-o", "/dev/null"],
            stdin=handle,
            capture_output=True,
        )
    if result.returncode != 0:
        failures.append((rel, result.stderr.decode().strip()[:1200]))
        print(f"FAIL {rel}")
        print(result.stderr.decode()[:1200])
        break
    print(f"ok   {rel}")

# The concurrency harness needs more than one connection, so it cannot be a suite: it runs after every
# suite, against the same database, and a failure fails the run (P11-8 slice C).
if not failures:
    harness = subprocess.run(
        [sys.executable, "supabase/tests/concurrent_fulfilment.py", uri, PSQL],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    print(harness.stdout, end="")
    if harness.returncode != 0:
        failures.append(("supabase/tests/concurrent_fulfilment.py", harness.stderr[-1200:] or harness.stdout[-1200:]))
        print("FAIL supabase/tests/concurrent_fulfilment.py")
        print((harness.stderr or harness.stdout)[-1200:])

server.cleanup()
for rel, detail in failures:
    flat = detail.replace("\n", " | ")
    print(f"::error title=Database verification failed::{rel}: {flat[:900]}")
sys.exit(1 if failures else 0)
