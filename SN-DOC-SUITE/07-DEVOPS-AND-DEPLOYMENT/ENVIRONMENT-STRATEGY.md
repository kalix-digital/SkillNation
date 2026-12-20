# Environment Strategy — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-ENV-001 |
| Title | Environment Strategy |
| Version | 1.2 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead |
| Classification | Internal — Confidential |
| Date | 20 December 2026 |
| Related | SN-SAD-001, SN-CICD-001, SN-DRB-001, SN-SEC-001 |

---

## 1. PURPOSE

Define the environments SkillNation runs in, what each is for, how data and secrets are separated, and the rules
that keep production safe.

---

## 2. ENVIRONMENT MATRIX

| Environment | Purpose | Branch source | Database | Providers | Access |
|---|---|---|---|---|---|
| Local | Development | Feature branches | Local Postgres container | Sandbox or stubs | Developer |
| Preview | Per-PR review | Pull requests | Preview database schema | Sandbox | Team |
| Staging | Release rehearsal and QA | `main` | Staging database | Sandbox | Team + QA |
| Production | Live platform | Tagged release | Production database | Live | Restricted |

Rules:

1. No production data is copied to any other environment. Staging uses generated or anonymised data.
2. Each environment has independent credentials for database, auth, storage, payments, email and video.
3. Provider live mode is enabled only in production, and only behind a feature flag.
4. Preview environments never send real email; messages are captured in a test inbox.

---

## 3. CONFIGURATION MANAGEMENT

| Category | Mechanism | Change process |
|---|---|---|
| Secrets | Platform secret store / environment variables | Technical lead; rotation procedure |
| Non-secret config | Environment variables | Commit to infrastructure config; review |
| Business policy | `admin.settings` table | Administrator via console; audited |
| Feature flags | `admin.settings` | Administrator; audited; per environment |
| Content | CMS records | Content owner |

Naming convention: `SN_{ENV}_{PURPOSE}` for provider resources to prevent cross-environment confusion.

---

## 4. SECRETS INVENTORY

| Secret | Used by | Rotation |
|---|---|---|
| Database connection string (service role) | Server runtime | On incident or 12 months |
| Auth provider keys | Server runtime | On incident |
| Payment provider secret | Server runtime | Per provider guidance, on incident |
| Payment webhook secret | Webhook handler | On incident |
| Media signing key | Signed URL service | 6–12 months, with overlap |
| Email API key | Notification worker | On incident |
| Error monitoring DSN | Server and client (write-only) | On incident |
| Analytics key | Client (write-only) | Rarely |
| AI provider API key (`AI_API_KEY`; `AI_PROVIDER` is non-secret) | Server runtime (`ai` module only) | On incident or provider guidance; separate key per environment |
| Studio worker URL and HMAC secret (`STUDIO_WORKER_URL`, `STUDIO_WORKER_SECRET`; URL is non-secret) | Server runtime (`studio` module) and the Studio worker callback | On incident or 6 months, with overlap; separate values per environment |
| Studio worker host credentials | CI/deployment operator only; never in app runtime or repository | On incident |

Rules: secrets never appear in logs, error payloads, client bundles, screenshots or issue trackers. Secret scanning
runs in CI and on every push.

---

## 5. DATA SEPARATION AND PRIVACY

| Environment | Data policy |
|---|---|
| Local | Synthetic seeds only |
| Preview | Synthetic seeds; reset on demand |
| Staging | Anonymised subset plus generated users; no real bank details |
| Production | Live data with access logging and RLS |

Anonymisation: emails replaced with reserved-domain addresses, names replaced with generated values, phone numbers
and bank details removed or replaced with invalid test values.

---

## 6. DOMAINS AND TLS

| Environment | Domain |
|---|---|
| Production | `skillnation.ng` (primary) and `www` redirect |
| Staging | `staging.skillnation.ng` (basic auth or IP allow-list) |
| Preview | Platform-provided preview hostnames |
| Local | `localhost` |

TLS is enforced everywhere; HSTS enabled in production after domain stabilisation. Staging is protected from
indexing with `noindex` and a robots restriction.

---

## 7. ENVIRONMENT PARITY

| Aspect | Requirement |
|---|---|
| Runtime version | Same Node/Next major version across staging and production |
| Database version | Same major version; migrations applied identically |
| Provider SDK versions | Pinned; same version across environments |
| Feature flags | Explicitly set per environment and recorded |
| Data volume | Staging smaller than production by design; performance tests use generated volume |

---

## 8. ACCESS CONTROL

| Environment | Who | Method |
|---|---|---|
| Production | Technical lead, one backup engineer | SSO/MFA on provider dashboards; deployment via CI |
| Staging | Delivery team | SSO; basic auth at edge |
| Preview | Delivery team | Platform auth |
| Local | Developer | Local machine |
| Database console | Technical lead and finance read-only where applicable | MFA; audited |

No shared accounts. Access reviews occur quarterly and after any team change.

---

## 9. COST AND QUOTA GOVERNANCE

| Resource | Guard |
|---|---|
| Video egress | Monthly budget alert at 70% and 90% of forecast |
| Database size | Alert at 75% of plan limit |
| Storage | Upload quotas per instructor; global alert |
| Email sending | Daily volume alert; bounce-rate alert |
| Compute | Function duration alert; error-rate alert |
| AI provider spend | Monthly provider budget alert at 70% and 90%; application daily spend cap `ai.daily_spend_cap_usd`; prepaid credits only; kill switch `feature_ai` |
| Studio worker compute and storage | Worker CPU/memory and replica quota per environment; private bucket quota and 90-day export purge; `feature_studio` kill switch; weekly Studio cost review (R7) |

Provider plans are reviewed quarterly against actual usage; upgrades require sponsor approval.

---

## 10. ENVIRONMENT LIFECYCLE

1. A preview environment is created per pull request and destroyed on merge or close.
2. Staging is persistent and reseeded before each release cycle.
3. Production is never rebuilt from scratch; it evolves through migrations.
4. Decommissioning an environment requires revoking its credentials and deleting its data per retention policy.

---

## 11. DRIFT PREVENTION

- Infrastructure configuration lives in the repository, not in console clicks, except secrets.
- Console changes to provider settings are recorded in the operations log with reason and date.
- A monthly drift check compares configured settings against documented values for critical items (webhook URLs,
  callback URLs, sending domain, storage policies).

---

## 12. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Technical Lead | | |
