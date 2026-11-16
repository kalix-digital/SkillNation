# Definition of Ready and Definition of Done — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-DOD-001 |
| Title | Definition of Ready and Definition of Done |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Technical Lead / Product Owner |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-IMP-001, SN-QG-001, SN-TDD-001, SN-RTM-001 |

---

## 1. PURPOSE

These definitions prevent two common failures: starting work that is not understood, and declaring work finished
that is not actually complete.

They apply to every work item: feature, defect fix, migration, documentation change or configuration change.

---

## 2. DEFINITION OF READY (DoR)

A work item may enter a cycle only when **all** of the following are true.

### 2.1 Requirement clarity

1. The item references a requirement ID (SN-FR, SN-SEC, SN-NFR) or a defect ID.
2. The behaviour is described in the owning module specification.
3. Acceptance criteria are written and testable.
4. Out-of-scope boundaries are explicit.

### 2.2 Design clarity

5. Affected modules, tables and endpoints are identified.
6. Permission and entitlement implications are stated.
7. Error states and empty states are described.
8. UI behaviour is specified for mobile and desktop where user-facing.

### 2.3 Dependencies

9. Required ADRs are accepted (no unresolved architecture choice blocks the item).
10. External dependencies (provider sandbox, credentials, content) are available.
11. Migration approach is defined if schema changes.

### 2.4 Testability

12. Test approach identified: unit, integration, API, E2E, security matrix.
13. Test data requirements known.

### 2.5 Sizing

14. Item fits within one cycle, or is split.
15. If split, the first slice delivers user or system value independently.

---

## 3. DEFINITION OF DONE (DoD)

A work item is done only when **all** of the following are true.

### 3.1 Implementation

1. Code implements the specified behaviour and nothing beyond it.
2. Domain rules are expressed in domain code, not scattered in handlers or components.
3. Input validation exists at the boundary; errors are typed and user-safe.
4. Idempotency considered for any mutation that could be retried.
5. No secrets, credentials or privileged keys in client code or logs.

### 3.2 Testing

6. Unit tests cover domain rules and boundary cases.
7. Integration tests cover the use case against a real database.
8. API tests cover success, validation failure, unauthenticated and forbidden.
9. Security/permission tests cover allowed and denied paths for the change.
10. Regression tests added for any fixed defect.
11. All tests pass in CI; coverage thresholds met for changed modules.

### 3.3 Quality and review

12. Code reviewed and approved by someone other than the author.
13. Lint and type checks clean.
14. Error, loading, empty and partial states handled in UI.
15. Accessibility checked: labels, focus, keyboard, contrast.

### 3.4 Documentation

16. Owning specification updated if behaviour differs from the document.
17. Traceability matrix updated for new or changed requirements.
18. API specification updated for new or changed endpoints.
19. Database design updated for schema changes.
20. Runbook or operations note updated for new operational behaviour.

### 3.5 Deployment readiness

21. Migrations written, reviewed and reversible or forward-fixable.
22. Feature flag added for risky capability.
23. Monitoring or alerting added where new failure modes exist.
24. Deployed to staging and verified there.

### 3.6 Acceptance

25. Acceptance criteria demonstrated to the Product Owner.
26. Product Owner accepts.

---

## 4. SPECIAL CASES

### 4.1 Financial changes (R3+)

Additional requirements:

- Ledger entry types and reversal behaviour specified and tested.
- Idempotency tested with replay and concurrency.
- Reconciliation impact considered and documented.
- Finance Controller reviews and signs off.

### 4.2 Security changes

Additional requirements:

- Threat-model entry updated if a new attack surface exists.
- Access matrix test added for every new protected resource.
- RLS policy added and tested for every new user-data table.

### 4.3 Content and CMS changes

Additional requirements:

- Sanitisation verified.
- Preview and rollback available.
- SEO implications checked for public pages.

### 4.4 Documentation-only changes

Done when: content accurate, cross-references valid, version incremented, register updated, reviewed by a second
person.

---

## 5. ANTI-PATTERNS (NOT DONE)

The following do not satisfy DoD:

- "Works on my machine."
- Tests written after the release instead of with the change.
- Permission checks "to be added later".
- Silent error handling or swallowed exceptions.
- Feature enabled in production without a flag and gate.
- Documentation "to follow".
- A visual change nobody has looked at.

---

## 6. ENFORCEMENT

| Stage | Check |
|---|---|
| Planning | Product Owner rejects items not meeting DoR |
| Pull request | Reviewer verifies DoD checklist in the PR template |
| Staging | QA verifies behaviour and states |
| Release gate | Quality gates confirm aggregate compliance |

---

## 7. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Product Owner | | |
| | Technical Lead | | |
| | QA Lead | | |
