# Bharatam readiness · Step 1

Local baseline recorded 15 December 2026. The original tracked source is in commit `a497cfe`. Keep this repository private. The original client and documentation contain embedded configuration and credentials. Review and rotate credentials before any public release.

## Repeat the checks

Run from the repository root in PowerShell. The verified environment used Node 24, Firebase CLI 15.33, Java 24 and the Firestore emulator. For a fresh checkout, install dependencies with `npm ci` and `npm ci --prefix server`.

| Command | Checks |
| --- | --- |
| `npm test` | Four collection tests, an in-memory Vite build, a Vite entry request and an Express health request |
| `npm run test:firebase` | Synthetic trainer, company and admin accounts against the local rules |
| `npm run test:baseline` | Both suites in sequence |
| `node_modules\.bin\eslint.cmd tests` | Tests only |
| `node_modules\.bin\eslint.cmd src` | Existing application lint baseline |

The test suite needs local loopback access. It starts and stops temporary servers, leaves dist unchanged and does not call SMS, payment or media services. Auth uses port 19099 and Firestore uses 18080. The emulator test checks both hosts and the demo project before creating accounts. It exercises the Firebase SDK directly. **Normal npm run dev still uses the configured Firebase project.** Do not enter synthetic records there.

## What passed and what remains

- The trainer can create and read a draft. Signed-out users and the company account cannot read it. The admin can read it. These checks use synthetic profiles provisioned locally, so they do not verify signup, OTP delivery or browser role routing.
- Source lint has 99 errors and 4 warnings. The largest groups are 77 unused variables and 8 state updates inside effects. The build warns about outdated browser compatibility data. Tests pass lint.
- Before release, review client-side role selection, privileged profile writes, blocked accounts, session restoration and logout. Confirm storage and upload permissions separately. No live permissions or production deployment were tested.

## Existing data relationships

| Area | Data and dependencies |
| --- | --- |
| Identity | Firebase Auth UID links to bharatam_users. The admin student list also reads learners. These collections have different responsibilities. |
| Courses | bharatam_courses.trainerId links to a trainer UID. Course documents own videos, pdfs and achievements subcollections. Approval displays also read legacy embedded arrays. Categories and tags use bharatam_categories and bharatam_tags. |
| Enrollment and revenue | purchases is the primary dashboard source. enrollments relates courseId and userId. orders and payments provide fallback records. Preserve the fallback order and avoid counting the same transaction twice. |
| Payouts | bharatam_withdrawal_requests and payouts reference trainers. The wallet update uses trainer_wallets keyed by trainer UID. Commission settings come from bharatam_settings. |
| Recruitment | bharatam_partner_companies and bharatam_job_applications connect by companyId with legacy name matching and local browser records. |
| Other content | bharatam_webinars, bharatam_subscriptions, bharatam_career_guidance, bharatam_reviews, advertisements, bharatam_faqs and bharatam_support_queries feed the portals. Admin activity uses bharatam_audit_logs. |

The checked-in rules default to deny and omit several collections including learners, purchases, trainer_wallets, achievements and recruitment data. Compare role-specific requirements with deployed rules during Step 3. The backup utility covers only part of this inventory. Never treat the source snapshot as a Firestore export.

## Recovery and review

Use `git diff a497cfe -- src server firestore.rules` to inspect runtime changes. Extract an independent baseline with `git archive --format=zip --output=../bharatam-baseline.zip a497cfe` using a fresh destination. Environment files are excluded from Git. The private local snapshot includes them and has a SHA-256 manifest. Restore only into a separate folder and compare files before replacing anything.

## Step 2B · Trainer phone access

- The existing signup form now requests a Firebase phone code before creating the trainer profile. A repeat signup for an already linked UID opens that profile without replacing its name, role or block status. Sign-in only reads the verified UID's profile. A first phone verification can create an Auth identity even when no Firestore profile exists.
- The app expects a verified Indian phone number and a trainer or staff record in bharatam_users with the same document ID and phone. Refresh rechecks that record. The former client-generated codes, SMS gateway calls, anonymous sign-in and fabricated trainer profiles have been removed from this flow.
- Run `npm run test:baseline` for local registration, wrong code, repeat signup, course ownership, blocked user, session and role checks. The isolated browser run also reached signup and returned through login with the same UID. Local portal reads reported course, subscription and transaction permission errors around logout. Recheck those reads while signed in and during sign-out in Step 3.
- Before rollout, verify real SMS delivery, regional policy and billing with an authorized test number. Existing trainers created with email-only or synthetic identities need phone linking to the original Auth UID before they use phone login. Review ownership and duplicate phone records first. A new signup under another UID cannot recover existing course ownership. Do not use signup to migrate trainers. No production linkage or migration has run.
