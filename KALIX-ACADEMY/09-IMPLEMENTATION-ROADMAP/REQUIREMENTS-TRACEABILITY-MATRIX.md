# Requirements Traceability Matrix (RTM) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-RTM-001 |
| Title | Requirements Traceability Matrix |
| Version | 1.0 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Documentation Lead |
| Classification | Internal — Confidential |
| Date | 15 November 2026 |
| Related | SN-SRS-001, SN-PRD-001, SN-BRD-001, SN-TC-001 |

---

## 1. PURPOSE

Prove that every requirement traces **up** to a business need and **down** to a verification test, and that no test
verifies nothing. The matrix is a gate artefact: Gate G-10 requires zero orphan requirements and zero uncovered
baseline requirements.

---

## 2. COLUMN KEY

| Column | Meaning |
|---|---|
| Req | Requirement ID from the SRS/PRD |
| Need | Originating business need (BRD) or objective |
| Module | Owning platform module |
| Release | Target release |
| Spec | Module specification holding detail |
| Test | Verifying test case(s) |

---

## 3. BUSINESS OBJECTIVES → REQUIREMENTS

| Business objective | Requirements |
|---|---|
| BR-OBJ-01 Brand and platform | SN-FR-001…007, SN-NFR-017 |
| BR-OBJ-02 Platform-owned sales | SN-FR-040…046, SN-FR-070…078 |
| BR-OBJ-03 Commissions | SN-FR-080…086, SN-FR-050…058 |
| BR-OBJ-04 Instructor supply | SN-FR-050…058, SN-FR-060…068 |
| BR-OBJ-05 Financial correctness | SN-FR-080…086, SN-FR-090…095, SN-FR-072…075 |
| BR-OBJ-06 Data protection | SN-SEC-001…020, SN-FR-140…143 |
| BR-OBJ-07 Extensibility | SN-ADR-001, SN-ADR-015, SN-ADR-023 |
| BR-OBJ-08 Free-to-paid funnel | SN-FR-041, 044, 100…108, 110…113 |

---

## 4. REQUIREMENT TRACE (CORE)

### 4.1 Public website and catalogue

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-001 | BN-01 | SN-MOD-001 | R1 | MARKETPLACE | SN-TEST-020 |
| SN-FR-002 | BN-20 | SN-MOD-005 | R1 | MARKETPLACE | SN-TEST-021, 023, 024 |
| SN-FR-003 | BN-21 | SN-MOD-005 | R1 | MARKETPLACE | SN-TEST-026, 027 |
| SN-FR-004 | BN-11 | SN-MOD-018 | R1 | OTHER-MODULES | SN-TEST-029 |
| SN-FR-005 | BN-01 | SN-MOD-001 | R1 | MARKETPLACE | SN-TEST-020 |
| SN-FR-006 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-154 |
| SN-FR-007 | BN-06 | SN-MOD-012 | R4 | OTHER-MODULES | SN-TEST-158 |
| SN-FR-040 | BN-03 | SN-MOD-005 | R1 | MARKETPLACE | SN-TEST-020, 028 |
| SN-FR-041 | BN-20 | SN-MOD-005 | R1 | COURSE-MANAGEMENT | SN-TEST-062 |
| SN-FR-042 | BN-04 | SN-MOD-004 | R1 | COURSE-MANAGEMENT | SN-TEST-040…046 |
| SN-FR-043 | BN-10 | SN-MOD-005 | R1 | COURSE-MANAGEMENT | SN-TEST-101 |
| SN-FR-044 | BN-20 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-047, 048 |
| SN-FR-045 | BN-20 | SN-MOD-005 | R1 | MARKETPLACE | SN-TEST-021, 022 |
| SN-FR-046 | BN-20 | SN-MOD-003 | R1 | STUDENT-MANAGEMENT | SN-TEST-060, 061 |

### 4.2 Identity and learning

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-010 | BN-20 | SN-MOD-002 | R1 | OTHER-MODULES | SN-TEST-001, 002 |
| SN-FR-011 | BN-20 | SN-MOD-002 | R1 | OTHER-MODULES | SN-TEST-004, 005, 006 |
| SN-FR-012 | BN-20 | SN-MOD-002 | R1 | OTHER-MODULES | SN-TEST-007, 013, 014 |
| SN-FR-013 | BN-20 | SN-MOD-002 | R1 | OTHER-MODULES | SN-TEST-010, 011 |
| SN-FR-014 | BN-10 | SN-MOD-002 | R1 | OTHER-MODULES | SN-TEST-003, 008, 009 |
| SN-FR-015 | BN-01 | SN-MOD-002 | R1 | ACCESS-CONTROL | SN-TEST-007 |
| SN-FR-016 | BN-20 | SN-MOD-002 | R1 | STUDENT-MANAGEMENT | SN-TEST-013 |
| SN-FR-017 | BN-10 | SN-MOD-002 | R1 | OTHER-MODULES | SN-TEST-012 |
| SN-FR-020 | BN-23 | SN-MOD-003 | R1 | STUDENT-MANAGEMENT | SN-TEST-069 |
| SN-FR-021 | BN-20 | SN-MOD-003 | R1 | STUDENT-MANAGEMENT | SN-TEST-060 |
| SN-FR-022 | BN-23 | SN-MOD-003 | R1 | STUDENT-MANAGEMENT | SN-TEST-069 |
| SN-FR-023 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-153 |
| SN-FR-024 | BN-25 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-102 |
| SN-FR-030 | BN-22 | SN-MOD-004 | R1 | COURSE-MANAGEMENT | SN-TEST-063 |
| SN-FR-031 | BN-22 | SN-MOD-004 | R1 | COURSE-MANAGEMENT | SN-TEST-090 |
| SN-FR-032 | BN-23 | SN-MOD-004 | R1 | STUDENT-MANAGEMENT | SN-TEST-063, 064 |
| SN-FR-033 | BN-23 | SN-MOD-004 | R1 | STUDENT-MANAGEMENT | SN-TEST-065, 068 |
| SN-FR-034 | BN-22 | SN-MOD-004 | R1 | STUDENT-MANAGEMENT | SN-TEST-066 |
| SN-FR-035 | BN-04 | SN-MOD-004 | R1 | COURSE-MANAGEMENT | SN-TEST-040, 041, 042 |
| SN-FR-036 | BN-23 | SN-MOD-004 | R1 | COURSE-MANAGEMENT | SN-TEST-067 |
| SN-FR-037 | BN-22 | SN-MOD-004 | R2 | COURSE-MANAGEMENT | SN-TEST-090 |
| SN-FR-038 | BN-24 | SN-MOD-013 | R4 | OTHER-MODULES | SN-TEST-153 |
| SN-FR-039 | BN-24 | SN-MOD-013 | R4 | OTHER-MODULES | Deferred — no test until scheduled |

### 4.3 Instructor and authoring

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-050 | BN-30 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-080, 081 |
| SN-FR-051 | BN-30 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-080 |
| SN-FR-052 | BN-02 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-082, 083 |
| SN-FR-053 | BN-02 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-082 |
| SN-FR-054 | BN-02 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-084 |
| SN-FR-055 | BN-34 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-082 |
| SN-FR-056 | BN-31 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-086 |
| SN-FR-057 | BN-32 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-049 |
| SN-FR-058 | BN-02 | SN-MOD-006 | R2 | INSTRUCTOR-MANAGEMENT | SN-TEST-091 |
| SN-FR-060 | BN-31 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-085 |
| SN-FR-061 | BN-31 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-089 |
| SN-FR-062 | BN-31 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-090 |
| SN-FR-063 | BN-05 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-085 |
| SN-FR-064 | BN-06 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-086 |
| SN-FR-065 | BN-06 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-085 |
| SN-FR-066 | BN-06 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-083 |
| SN-FR-067 | BN-31 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-088 |
| SN-FR-068 | BN-18 | SN-MOD-007 | R2 | COURSE-MANAGEMENT | SN-TEST-087 |

### 4.4 Payments, ledger, withdrawals

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-070 | BN-03 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-100 |
| SN-FR-071 | BN-03 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-102 |
| SN-FR-072 | BN-03 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-102, 106, 107 |
| SN-FR-073 | BN-03 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-103, 104, 109 |
| SN-FR-074 | BN-04 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-102 |
| SN-FR-075 | BN-03 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-108 |
| SN-FR-076 | BN-25 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-102 |
| SN-FR-077 | BN-11 | SN-MOD-009 | R3 | PAYMENT-SYSTEM | SN-TEST-112, 113 |
| SN-FR-078 | BN-25 | SN-MOD-015 | R3 | PAYMENT-SYSTEM | SN-TEST-102 |
| SN-FR-080 | BN-04 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-110 |
| SN-FR-081 | BN-04 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-115 |
| SN-FR-082 | BN-05 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-110, 111 |
| SN-FR-083 | BN-32 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-110 |
| SN-FR-084 | BN-32 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-115 |
| SN-FR-085 | BN-04 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-115 |
| SN-FR-086 | BN-04 | SN-MOD-010 | R3 | PAYMENT-SYSTEM | SN-TEST-114 |
| SN-FR-090 | BN-33 | SN-MOD-011 | R3 | PAYMENT-SYSTEM | SN-TEST-121 |
| SN-FR-091 | BN-33 | SN-MOD-011 | R3 | PAYMENT-SYSTEM | SN-TEST-120, 125 |
| SN-FR-092 | BN-33 | SN-MOD-011 | R3 | PAYMENT-SYSTEM | SN-TEST-122 |
| SN-FR-093 | BN-04 | SN-MOD-011 | R3 | PAYMENT-SYSTEM | SN-TEST-123, 124 |
| SN-FR-094 | BN-33 | SN-MOD-011 | R3 | PAYMENT-SYSTEM | SN-TEST-126 |
| SN-FR-095 | BN-33 | SN-MOD-011 | R3 | PAYMENT-SYSTEM | SN-TEST-123 |

### 4.5 Referral, reviews, certificates, notifications, admin

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-100 | BN-08 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-130 |
| SN-FR-101 | BN-08 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-130 |
| SN-FR-102 | BN-08 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-131, 135 |
| SN-FR-103 | BN-08 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-132, 133 |
| SN-FR-104 | BN-08 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-136, 137 |
| SN-FR-105 | BN-10 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-134, 135 |
| SN-FR-106 | BN-05 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-140 |
| SN-FR-107 | BN-10 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-139 |
| SN-FR-108 | BN-08 | SN-MOD-008 | R4 | REFERRAL-SYSTEM | SN-TEST-138 |
| SN-FR-110 | BN-21 | SN-MOD-016 | R4 | OTHER-MODULES | SN-TEST-155 |
| SN-FR-111 | BN-21 | SN-MOD-016 | R4 | OTHER-MODULES | SN-TEST-156 |
| SN-FR-112 | BN-21 | SN-MOD-016 | R4 | OTHER-MODULES | SN-TEST-156 |
| SN-FR-113 | BN-06 | SN-MOD-016 | R4 | OTHER-MODULES | SN-TEST-156 |
| SN-FR-120 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-153 |
| SN-FR-121 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-153 |
| SN-FR-122 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-154 |
| SN-FR-123 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-154 |
| SN-FR-124 | BN-24 | SN-MOD-014 | R4 | OTHER-MODULES | SN-TEST-153 |
| SN-FR-130 | BN-30 | SN-MOD-015 | R1 | OTHER-MODULES | SN-TEST-004, 010 |
| SN-FR-131 | BN-30 | SN-MOD-015 | R1 | OTHER-MODULES | SN-TEST-157 |
| SN-FR-133 | BN-30 | SN-MOD-015 | R4 | OTHER-MODULES | SN-TEST-157 |
| SN-FR-134 | BN-30 | SN-MOD-015 | R1 | OTHER-MODULES | SN-TEST-157 |
| SN-FR-140 | BN-12 | SN-MOD-017 | R1 | ADMIN-CONSOLE | SN-TEST-150 |
| SN-FR-141 | BN-12 | SN-MOD-017 | R1 | ADMIN-CONSOLE | SN-TEST-151 |
| SN-FR-142 | BN-06 | SN-MOD-017 | R1 | ADMIN-CONSOLE | SN-TEST-151 |
| SN-FR-143 | BN-12 | SN-MOD-017 | R1 | ADMIN-CONSOLE | SN-TEST-151 |
| SN-FR-144 | BN-05 | SN-MOD-017 | R3 | ADMIN-CONSOLE | SN-TEST-152 |
| SN-FR-145 | BN-02 | SN-MOD-017 | R2 | ADMIN-CONSOLE | SN-TEST-082 |
| SN-FR-146 | BN-04 | SN-MOD-017 | R3 | ADMIN-CONSOLE | SN-TEST-123 |
| SN-FR-147 | BN-06 | SN-MOD-012 | R4 | OTHER-MODULES | SN-TEST-158 |
| SN-FR-148 | BN-12 | SN-MOD-019 | R1 | OTHER-MODULES | SN-TEST-151 |
| SN-FR-150 | BN-01 | SN-MOD-018 | R2 | OTHER-MODULES | SN-TEST-029 |
| SN-FR-151 | BN-12 | SN-MOD-019 | R1 | OTHER-MODULES | SN-TEST-151 |
| SN-FR-152 | BN-04 | SN-MOD-019 | R3 | OTHER-MODULES | SN-TEST-115 |
| SN-FR-153 | BN-12 | SN-MOD-020 | R4 | OTHER-MODULES | Deferred — no test until scheduled |
| SN-FR-154 | BN-12 | SN-MOD-019 | R1 | OTHER-MODULES | SN-TEST-157 |

---

## 5. SECURITY AND NON-FUNCTIONAL TRACE

| Req | Need | Test |
|---|---|---|
| SN-SEC-001 | BR-OBJ-06 | SN-TEST-050, 150 |
| SN-SEC-002 | BR-OBJ-06 | Bundle inspection (release gate) |
| SN-SEC-003 | BR-OBJ-05 | SN-TEST-105 |
| SN-SEC-004 | BN-09 | SN-TEST-043, 044, 045 |
| SN-SEC-005 | BR-OBJ-06 | SN-TEST-009 |
| SN-SEC-006 | BR-OBJ-06 | SN-TEST-151, 152 |
| SN-SEC-007 | BR-OBJ-06 | Provider configuration review |
| SN-SEC-008 | BR-OBJ-06 | Suite-wide 422 tests |
| SN-SEC-009 | BR-OBJ-06 | Error payload review |
| SN-SEC-010 | BR-OBJ-06 | CI dependency scan |
| SN-SEC-011 | BR-OBJ-06 | RLS matrix (all tables) |
| SN-SEC-012 | BN-09 | SN-TEST-101 |
| SN-SEC-013 | BR-OBJ-05 | SN-TEST-103, 104 |
| SN-SEC-014 | BR-OBJ-06 | Session configuration review |
| SN-SEC-015 | BR-OBJ-06 | Log and schema review |
| SN-SEC-016 | BN-33 | Bank data review |
| SN-SEC-017 | BR-OBJ-06 | SN-TEST-105 |
| SN-SEC-018 | BR-OBJ-06 | SN-TEST-190 |
| SN-SEC-019 | BR-OBJ-06 | Provider review records |
| SN-SEC-020 | BR-OBJ-06 | Incident drill record |
| SN-NFR-001 | BN-22 | SN-TEST-170 |
| SN-NFR-002 | BN-22 | SN-TEST-160 |
| SN-NFR-003 | BR-OBJ-01 | Uptime monitoring |
| SN-NFR-004 | BR-OBJ-01 | SN-TEST-171 |
| SN-NFR-005/006 | BR-OBJ-05 | SN-TEST-190 |
| SN-NFR-007/008 | BR-OBJ-06 | SN-TEST-180, 181, 182 |
| SN-NFR-011 | BR-OBJ-05 | SN-TEST-110, 111 |
| SN-NFR-017 | BR-OBJ-01 | SN-TEST-020 |
| SN-NFR-018 | BN-09 | SN-TEST-043, 044, 045 |

---

## 6. ORPHAN AND GAP ANALYSIS

| Finding | Count | Action |
|---|---|---|
| Requirements without a test | 2 (SN-FR-039, SN-FR-153) | Deferred by decision; must gain tests if scheduled |
| Tests without a requirement | 0 | — |
| Requirements without an owning module | 0 | — |
| Modules without a specification | 0 | — |
| Deferred features referenced in scope | 0 | Scope document marks deferrals explicitly |

Gate G-10 requires this section to show zero orphan requirements for baseline items.

---

## 7. MAINTENANCE

The matrix is updated whenever a requirement, test or release assignment changes, and is verified at Gates G-06,
G-07 and G-10.

---

## 8. APPROVAL

| Name | Role | Signature | Date |
|---|---|---|---|
| | Documentation Lead | | |
| | QA Lead | | |
