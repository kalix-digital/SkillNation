# Requirements Traceability Matrix (RTM) — SkillNation

| Field | Value |
|---|---|
| Document ID | SN-RTM-001 |
| Title | Requirements Traceability Matrix |
| Version | 1.8 |
| Status | Draft — Awaiting Stakeholder Approval |
| Owner | Documentation Lead |
| Classification | Internal — Confidential |
| Date | 25 December 2026 |
| Related | SN-SRS-001, SN-PRD-001, SN-BRD-001, SN-TC-001, SN-FS-ACA-001, SN-FS-TOOLS-001, SN-FS-LIB-001, SN-FS-CH-001, SN-FS-AI-001, SN-FS-AIC-001 |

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

### 4.9 R5 Productivity (SN-MOD-021, 022, 026, 018, 001)

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-200 | BR-OBJ-01 | SN-MOD-021 | R5 | ACADEMIES | SN-TEST-202, 204, 205 |
| SN-FR-201 | BR-OBJ-01 | SN-MOD-021 | R5 | ACADEMIES | SN-TEST-202 |
| SN-FR-202 | BN-01 | SN-MOD-021 | R5 | ACADEMIES | SN-TEST-200 |
| SN-FR-203 | BN-20 | SN-MOD-021 | R5 | ACADEMIES | SN-TEST-201 |
| SN-FR-204 | BN-01 | SN-MOD-021 | R5 | ACADEMIES | SN-TEST-203 |
| SN-FR-205 | BR-OBJ-01 | SN-MOD-021 | R5 | ACADEMIES | SN-TEST-206 |
| SN-FR-210 | BN-01 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-209 |
| SN-FR-211 | BN-01 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-210, 221 |
| SN-FR-212 | BN-01 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-213…220 |
| SN-FR-213 | BN-22 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-210 |
| SN-FR-214 | BN-12 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-211, 222 |
| SN-FR-215 | BN-01 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-223 |
| SN-FR-216 | BR-OBJ-01 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-211 |
| SN-FR-217 | BN-12 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-212 |
| SN-FR-218 | BN-22 | SN-MOD-022 | R5 | FREE-TOOLS | SN-TEST-223 |
| SN-FR-037 | BN-09 | SN-MOD-004 | R5 | COURSE-MANAGEMENT | SN-TEST-224 |
| SN-FR-225 | BN-20 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-231 |
| SN-FR-226 | BN-01 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-236 |
| SN-FR-227 | BN-21 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-239 |
| SN-FR-228 | BN-06 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-235, 238 |
| SN-FR-229 | BN-11 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-230 |
| SN-FR-230 | BN-09 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-232, 233 |
| SN-FR-231 | BN-01 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-234 |
| SN-FR-232 | BN-11 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-237 |
| SN-FR-233 | BN-01 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-239 |
| SN-FR-234 | BR-OBJ-01 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-240 |
| SN-FR-235 | BN-10 | SN-MOD-026 | R5 | KNOWLEDGE-LIBRARY | SN-TEST-238 |
| SN-FR-240 | BN-06 | SN-MOD-018 | R5 | CONTENT-AND-HOME | SN-TEST-245, 246 |
| SN-FR-241 | BN-06 | SN-MOD-018 | R5 | CONTENT-AND-HOME | SN-TEST-245, 248 |
| SN-FR-242 | BN-12 | SN-MOD-018 | R5 | CONTENT-AND-HOME | SN-TEST-247 |
| SN-FR-243 | BN-01 | SN-MOD-018 | R5 | CONTENT-AND-HOME | SN-TEST-248 |
| SN-FR-244 | BN-01 | SN-MOD-018 | R5 | CONTENT-AND-HOME | SN-TEST-249 |
| SN-FR-245 | BN-10 | SN-MOD-018 | R5 | CONTENT-AND-HOME | SN-TEST-250 |
| SN-FR-246 | BN-01 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-251 |
| SN-FR-247 | BR-OBJ-08 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-255, 256 |
| SN-FR-248 | BN-10 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-255 |
| SN-FR-249 | BN-11 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-252 |
| SN-FR-250 | BN-11 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-252 |
| SN-FR-251 | BN-01 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-253 |
| SN-FR-252 | BN-01 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-254 |
| SN-FR-253 | BR-OBJ-01 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-257 |
| SN-FR-254 | BN-20 | SN-MOD-001 | R5 | CONTENT-AND-HOME | SN-TEST-251 |

**R5 verification evidence:** SN-ACC-003 records the hosted seed-free check, live route checks and acceptance-criteria assessment for R5. SN-QG-001 §3.10 records the R5 release-gate rows; the gate is not signed. Tests SN-TEST-200…257 remain mapped above; the evidence file names which cases have automated, local-database and live HTTP evidence and which browser or hosted gaps remain.

### 4.10 R6 SkillNation AI

| Req | Need | Module | Rel | Spec | Test |
|---|---|---|---|---|---|
| SN-FR-260 | BR-OBJ-07 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-261 |
| SN-FR-261 | BN-01 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-260 |
| SN-FR-262 | BN-10 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-262 |
| SN-FR-263 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-263, 264 |
| SN-FR-264 | BN-10 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-261 |
| SN-FR-265 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-270, 271 |
| SN-FR-266 | BR-OBJ-05 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-265, 267 |
| SN-FR-267 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-270 |
| SN-FR-268 | BR-OBJ-05 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-278 |
| SN-FR-269 | BR-OBJ-05 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-266 |
| SN-FR-270 | BN-09 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-268, 269 |
| SN-FR-271 | BN-09 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-268 |
| SN-FR-272 | BN-10 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-274 |
| SN-FR-273 | BN-01 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-272 |
| SN-FR-274 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-275 |
| SN-FR-275 | BR-OBJ-05 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-277 |
| SN-FR-276 | BN-10 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-267, 280 |
| SN-FR-277 | BN-09 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-273 |
| SN-FR-278 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-278 |
| SN-FR-279 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-279 |
| SN-FR-280 | BR-OBJ-05 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-278 |
| SN-FR-281 | BR-OBJ-03 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-281 |
| SN-FR-282 | BR-OBJ-03 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-282, 283 |
| SN-FR-283 | BR-OBJ-05 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-287 |
| SN-FR-284 | BR-OBJ-05 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-284 |
| SN-FR-285 | BR-OBJ-05 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-286 |
| SN-FR-286 | BR-OBJ-03 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-281, 287 |
| SN-FR-287 | BR-OBJ-06 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-288 |
| SN-FR-288 | BN-10 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-282 |
| SN-FR-289 | BR-OBJ-05 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-289 |
| SN-FR-290 | BR-OBJ-06 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-263, 287 |
| SN-FR-291 | BR-OBJ-01 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-280 |
| SN-FR-292 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-289 |
| SN-FR-293 | BR-OBJ-06 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-276 |
| SN-FR-294 | BR-OBJ-05 | SN-MOD-023 | R6 | AI-ASSISTANT | SN-TEST-289 |
| SN-FR-295 | BR-OBJ-05 | SN-MOD-024 | R6 | AI-CREDITS | SN-TEST-289 |

**R6 status:** SN-FR-260…295 are implemented across P15-2…P15-6 and mapped to SN-TEST-260…289 in SN-TC-001 §12. SN-ACC-004 v1.1 records the P15-6 evaluation corpus (70/70), the abuse suite, the cost dashboard, the in-app 70%/90% spend alerts, audited support diagnostics and the acceptance assessment: 23 test cases PASS (automated, controlled sample or live flag-off check), 3 PARTIAL (262, 277, 289), 1 NOT PERFORMED (280); the AI gate is assessed in SN-QG-001 §3.11 and is not signed.

### 4.11 R7 AI Design Studio (SN-MOD-025)

| Requirement | Specification | Test cases | Status |
|---|---|---|---|
| SN-FR-300…301 (flag, age/auth gate) | SN-FS-STU-001 §2, §9; SN-DSS-001 §10 | SN-TEST-290, 291 | Implemented P16-2/P16-8 (`studio_templates_admin.sql`, `studio_core.sql`); automated evidence in SN-ACC-005, R7 gate not signed |
| SN-FR-302…304 (document, versions, real-text Arabic/RTL renderer) | SN-FS-STU-001 §5; SN-DSS-001 §3–§4 | SN-TEST-292…295 | Implemented P16-3; renderer unit/corpus evidence, no browser view or golden export (SN-ACC-005) |
| SN-FR-305…306 (canvas, exports) | SN-FS-STU-001 §5; SN-DSS-001 §4 | SN-TEST-296…298 | Implemented P16-3 with browser exports; server-side worker exports SN-API-181/182 still planned (SN-ACC-005) |
| SN-FR-307 (Mode 1) | SN-FS-STU-001 §4.1; SN-DSS-001 §6 | SN-TEST-299…301 | Implemented P16-4; `generate.test.ts` and corpus M1-01…05 (SN-ACC-005) |
| SN-FR-308, 313 (Modes 2 and 5) | SN-FS-STU-001 §4.2, §4.5; SN-DSS-001 §6 | SN-TEST-302, 309 | Implemented P16-5; `analyse.test.ts` and corpus M2-01, M5-01…03 (SN-ACC-005) |
| SN-FR-309…311 (Mode 3, protected regions, diff flags) | SN-FS-STU-001 §4.3; SN-DSS-001 §5 | SN-TEST-303…307 | Implemented P16-7 (migration applied hosted, ledger 85); `precision.test.ts`, corpus M3-01…08 and `studio_mode3.sql`; document-level diff only, worker pixel diff not built |
| SN-FR-312 (Mode 4) | SN-FS-STU-001 §4.4; SN-DSS-001 §6 | SN-TEST-308 | Implemented P16-6; `reference.test.ts` and corpus M4-01…04 (SN-ACC-005) |
| SN-FR-314…316 (uploads, rights, fonts) | SN-FS-STU-001 §6; SN-DSS-001 §8 | SN-TEST-310…312 | Implemented P16-2/P16-3/P16-8; upload guards, corpus adverse A-01…03, `studio_fonts.sql` and licence-checked font switch |
| SN-FR-317…320 (credits, AI gates, flags, limits) | SN-FS-STU-001 §7; SN-DSS-001 §10 | SN-TEST-313…315 | Implemented P16-2/P16-4/P16-8; hold/capture/release suites and admin overview; provider cost rows and rate-limit browser proof remain open (SN-ACC-005) |
| SN-FR-321…326 (RLS, retention, audit, label, accessibility, no write path) | SN-FS-STU-001 §5, §8; SN-DSS-001 §9, §12 | SN-TEST-301, 314, 316…318 | Implemented P16-2…P16-8; RLS/audit SQL suites pass; purge worker, browser accessibility pass and human review remain open (SN-ACC-005) |

### 4.12 R8 Community and Opportunities (SN-MOD-027, SN-MOD-028)

| Requirement | Specification | Test cases | Status |
|---|---|---|---|
| SN-FR-330…333 (flags, public read, 18+ writes, no global feed) | SN-FS-COM-001 §1, §2, §3; SN-FS-OPP-001 §1, §2 | SN-TEST-319…322 | PASS automated — P17-2/P17-3/P17-4 (SN-ACC-006 §8) |
| SN-FR-334…338 (groups, posts, comments, reactions, follows) | SN-FS-COM-001 §3, §4; SN-DBD-001 §15.1 | SN-TEST-323…327 | PASS automated — P17-2/P17-3 (SN-ACC-006 §8) |
| SN-FR-339…344 (guidelines, reports, moderation, notifications, appeals, limits) | SN-FS-COM-001 §5–§9; SN-LEG-006 §3–§5 | SN-TEST-328…334 | PASS automated — P17-2/P17-3/P17-5 (SN-ACC-006 §4, §8) |
| SN-FR-345…349 (role, RLS, retention, audit, no write path, accessibility) | SN-FS-COM-001 §8–§10; SN-SEC-003 §4.4; SN-DBD-001 §15 | SN-TEST-335…339 | PARTIAL — automated PASS; account-deletion anonymisation and keyboard/320 px checks OPEN (SN-ACC-006 §7, §8) |
| SN-FR-350…353 (opportunity flags, pages, admin publishing, verification) | SN-FS-OPP-001 §1–§3; SN-DBD-001 §15.2 | SN-TEST-340…342 | PASS automated — P17-4 (SN-ACC-006 §8) |
| SN-FR-354…361 (expiry, links, trust notice, filters, reports, role split, clicks) | SN-FS-OPP-001 §4–§6; SN-LEG-006 §6 | SN-TEST-343…347 | PASS automated — P17-4/P17-5 (SN-ACC-006 §4, §8) |
| SN-FR-362…365 (RLS, retention, no write path, accessibility) | SN-FS-OPP-001 §7–§9; SN-SEC-003 §4.4 | SN-TEST-348 | PARTIAL — automated PASS; keyboard/320 px checks OPEN (SN-ACC-006 §8) |

**R8 status:** R8 requirements SN-FR-330…365 are implemented and traced to SN-TEST-319…348 in SN-TC-001 §14.
P17-2…P17-5 are built; the evidence is in SN-ACC-006 and the R8 gate in SN-QG-001 §5.7 is **NOT SIGNED**.
SN-FS-COM-001 and SN-FS-OPP-001 remain Draft pending Product Owner approval; legal and child-safety review and
the hosted apply of `20261226100000_r8_retention_purge.sql` remain open. Both feature flags stay false.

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
| Requirements without a test | 2 (SN-FR-039, SN-FR-153) | Deferred by decision; must gain tests if scheduled. R5 requirements SN-FR-200…254 have planned tests in SN-TC-001 §11; R6 requirements SN-FR-260…295 have planned tests in SN-TC-001 §12 |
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
