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
| Recruitment | A recruiter profile contains companyId. The matching bharatam_partner_companies document links back with authUid. Recruiter application queries match bharatam_job_applications.companyId exactly. |
| Other content | bharatam_webinars, bharatam_subscriptions, bharatam_career_guidance, bharatam_reviews, advertisements, bharatam_faqs and bharatam_support_queries feed the portals. Admin activity uses bharatam_audit_logs. |

The checked-in rules deny access by default. The backup utility covers only part of this inventory. Never treat the source snapshot as a Firestore export.

## Recovery and review

Use `git diff a497cfe -- src server firestore.rules` to inspect runtime changes. Extract an independent baseline with `git archive --format=zip --output=../bharatam-baseline.zip a497cfe` using a fresh destination. Environment files are excluded from Git. The private local snapshot includes them and has a SHA-256 manifest. Restore only into a separate folder and compare files before replacing anything.

## Step 2B · Trainer phone access

- The existing signup form now requests a Firebase phone code before creating the trainer profile. A repeat signup for an already linked UID opens that profile without replacing its name, role or block status. Sign-in only reads the verified UID's profile. A first phone verification can create an Auth identity even when no Firestore profile exists.
- The app expects a verified Indian phone number and a trainer or staff record in bharatam_users with the same document ID and phone. Refresh rechecks that record. The former client-generated codes, SMS gateway calls, anonymous sign-in and fabricated trainer profiles have been removed from this flow.
- Run `npm run test:baseline` for local registration, wrong code, repeat signup, course ownership, blocked user, session and role checks. The isolated browser run also reached signup and returned through login with the same UID. Local portal reads reported course, subscription and transaction permission errors around logout. Recheck those reads while signed in and during sign-out in Step 3.
- Before rollout, verify real SMS delivery, regional policy and billing with an authorized test number. Existing trainers created with email-only or synthetic identities need phone linking to the original Auth UID before they use phone login. Review ownership and duplicate phone records first. A new signup under another UID cannot recover existing course ownership. Do not use signup to migrate trainers. No production linkage or migration has run.

## Step 2C · Company access

1. A super admin opens Career Guidance and selects Add Company. Save the initial password securely before submitting. The app creates the recruiter in Firebase Authentication through a separate in-memory session, then writes the linked profile and partner record together. The original admin stays signed in.
2. A recruiter uses Admin & Company Login. The portal checks the Firebase identity, matching user profile, company email and active partner link. Refresh repeats these checks. Only UID and role are saved in the portal session.
3. The recruiter can view and submit applications for that company and update hiring stages. Removing the partner record revokes portal access. It leaves the Firebase login and historical applications intact. The company Back button signs out a direct login. An admin preview returns to the verified administrator.

### Rollout checks

- Local tests use demo accounts. Review the full rules file against live rules before any deployment. Company access requires matching rules on the target project.
- For existing partner documents without authUid, verify the owner and edit the original record to provision an unused login email. The edit preserves the company ID and removes the legacy password field when linking succeeds. Existing Auth emails need separate ownership verification and account linking. Never assign access by company name alone.
- Review any browser-only records, old stored passwords, and applications missing companyId separately before rollout. Existing data has not been migrated. A failed or interrupted setup can require checking for an unlinked Auth account before retrying.

## Step 3 · Dashboard access in the local Firestore rules

| Workflow | Access |
| --- | --- |
| Admin overview | Active super admins can read learners, history, reviews, settings, wallets and requests. Audit events support creation and reading. |
| Trainer history | The dashboard filters by trainerId. Enrollment lookups can also use IDs of courses the trainer owns. Individual customers can read their own history by userId. |
| Withdrawals | Trainers submit positive pending requests under their own UID. Approval and settlement writes require a super admin or trusted backend. Rules do not calculate available balances. |
| Courses and media | Trainers can submit their own drafts and pending media. Admins handle approval. The chatbot uses approved courses and instructor names from those courses. |
| Support | Trainers can open and track their own tickets, mark answered tickets solved, and reply to reviews addressed to them. Admins handle answers and moderation. |
| Recruitment | Company access stays limited to the linked active partner and its applications. |

Run `npm run test:baseline` against the local emulators. The dashboard cases are in `tests/dashboardAccess.js`. They exercise allowed queries and expected denials. The browser check used synthetic admin and trainer accounts with the chatbot open. No collection names, index definitions or record IDs changed.

Before rollout, compare these rules with the deployed rules and check all clients that create orders, payments, enrollments or payouts. The local rules reserve these writes for trusted services and administrators. Verify any separate learner app and its paid media entitlement checks before deployment. Published media metadata can still be read when both the course and media are approved. The emulator does not validate production index availability.

## Step 4 — Super Admin overview

The overview watches purchases first, then payments, orders and enrollments in that order when earlier collections are empty or unavailable. Only one source contributes at a time. Total Earnings, Revenue Breakdown and the unfiltered Transactions report use the same amount fields. Categories beyond the first three are grouped when there are more than four. The charts cover five rolling weeks. Undated records still contribute to all-time totals.

Active Courses opens approved courses. Total Enrollments and View All open the full course list. Enrollment totals use course counters and fall back to the transaction record count when the sum is zero. This fallback is an estimate. Confirm which production records represent completed sales and actual enrollments before relying on these figures for financial reporting. Commission, settlement and payout formulas are unchanged.

Run `npm run test:baseline` for the overview helpers, build, startup and emulator tests. The local browser check used a synthetic admin, an unsold course, two successive payment amounts and a higher-priority purchase. It verified the switch in the chart and navigation to Transactions.

## Step 5 — Trainer Dashboard

The trainer signs in and sees their own courses, approvals, earnings and learners. Total Courses opens My Courses. My Students includes legacy enrollments linked by course ID. Learners are grouped by user ID, then email, then individual record when neither is present. Course-only enrollment records do not add money to the wallet.

Revenue uses the first nonempty trainer history source in the same order as Step 4. Completed credits use the transaction commission, then the course rate, then the global rate. Missing sale status keeps the legacy completed default. Pending requests reserve funds and rejected requests release them. A completed payout linked through withdrawalRequestId or requestId replaces its matching request in the history. The dashboard no longer adds sample balances.

Before rollout, verify that sales collections are alternatives, confirm payment status values, and reconcile payouts with requests. Independent sales split across collections could be omitted. Unlinked payouts could duplicate an approved request. Step 12 adds server-side reservations.

## Step 8 — Optional Razorpay checkout

Checkout is disabled by default. The integration covers one-time INR course purchases. Use a separate Firebase test project, server-side Application Default Credentials and Razorpay test credentials for staging. Set PAYMENTS_ENABLED=true, FIREBASE_PROJECT_ID, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET on the server. Keep all secrets out of Vite. Set VITE_PAYMENTS_ENABLED=true only for a build pointed at that server. Route /api/payments to the server and configure the matching payment.captured webhook at /api/payments/webhook over HTTPS.

The signed-in course recommender sends a course ID to /api/payments/orders. The server reads identity, price and commission and reserves a private checkout_sessions record and checkout_orders record. Private totals are in paise. The webhook verifies the raw signed body and matches the payment against the order. One Firestore transaction marks checkout paid, creates purchases and enrollments records in rupees and updates the course count. Duplicate delivery of the same captured payment is acknowledged. Check My Account Hub, trainer revenue and admin revenue against the same payment ID.

Run npm run test:baseline after installing dependencies at the root and in server. The payment test stubs the provider and authentication boundary and uses real local Firestore transactions. No merchant account is required.

Before production, reconcile historical sales sources and enrollment IDs. Existing enrollments block repeat purchases, including renewals. A changed price or trainer can require checkout session reconciliation. Monitor non-success webhook responses, especially when a course is withdrawn during checkout. Refunds, disputes, subscription renewals, automatic reconciliation and backend protection of paid media remain outside this flow. Verify provider test-mode delivery, trusted media authorization and settlement controls before enabling live charges.

## Step 9 — Learner access and progress (local rules)

My Account Hub → My Enrolled Courses → View materials links the active enrollment to learning_progress/{uid}/courses/{courseId}. This private pointer does not grant access by itself. Firestore checks the enrollment owner, course, dates, status and account on protected video and PDF reads. The trainer and admin paths remain available. Public previews require isFree set to true. The client tracks the last opened lesson and manual completion, independent of playback time. Removing a lesson removes it from the displayed total.

Before publishing the local rules, check any other learner clients for the same enrollment pointer and convert enrollment date strings to Firestore timestamps or epoch milliseconds. Verify that course documents do not include embedded paid URLs. Restrict the storage origin and issue short-lived playback URLs before relying on revocation for media already shared. These rules protect Firestore reads, not external CDN links. Completion is learner-reported and is unsuitable as independent evidence for certification.

## Step 10 — Practice quizzes

Trainers use Assessment Questions on the existing course form. Empty placeholders are skipped. Each populated question needs four distinct options and one correct choice. The passing percentage defaults to 70 and zero minutes means untimed.

Learners open My Account Hub → My Enrolled Courses → View materials → Start quiz. Answers save under the learner's course progress, in a practice document keyed by quiz version. The latest attempt resumes when reopened. A retake replaces that version's previous attempt. Time runs from the stored start time even while the panel is closed. When a timed quiz is reopened after expiry, the browser submits the saved answers. Unanswered questions count as incorrect.

Deploy the matching Firestore rules alongside the learner client after staging tests. The answer key is still embedded in published course data and scoring runs in the browser. These are practice results. Keep them separate from official assessments and certification decisions.

## Step 11 — Course completion certificates

Enable the API with CERTIFICATES_ENABLED=true and FIREBASE_PROJECT_ID on the server using Firebase Admin application default credentials. Set VITE_CERTIFICATES_ENABLED=true in the matching client build and route /api/certificates to the server. No payment credentials are needed. Keep certificate_exams, certificate_results and course_certificates inaccessible to browser Firestore clients. The checked-in default-deny rules cover these collections.

In the admin course materials view, choose Configure final assessment. Set a positive pass mark, enter four choices per question, select each correct answer and save. Use original questions separate from public practice content. Final assessments are untimed and allow retries. Only the server grades answers. It checks active enrollment and the completion marks for every published video and PDF with a usable link. These marks are learner-reported. A course without eligible materials cannot issue a certificate.

Learners open My Enrolled Courses → View materials → Final assessment & certificate. A passing submission issues one certificate per learner and course. Open the same control again to retrieve it. The printable verification page at /api/certificates/verify/{certificateId} shows the profile name, course name and issue date to anyone with the random link. It excludes contact details and answers. Set revoked to true on the corresponding course_certificates document to invalidate verification. Course edits do not automatically invalidate issued records. Verification confirms issuance, not learner identity or supervised attendance.

## Step 12 — Trainer withdrawals

Configure FIREBASE_PROJECT_ID and Firebase Admin application default credentials on the server. Route /api/withdrawals to that server. Verify in staging before shipping the new client and rules together. Existing clients that create requests directly in Firestore will be denied by the updated rules. The server uses the existing trainer history source priority, commission calculation and linked payouts. It reserves pending amounts across devices and uses the higher of recorded wallet withdrawals and completed history to avoid spending a legacy withdrawal twice.

Trainers save bank or UPI details under Profile, choose the method in Revenue → Withdraw Funds and enter the amount. The admin rejects the request to release the reservation or confirms the full transfer after paying externally. The reference is unique among confirmations made through this service. Confirmation records a linked payout, updates the request and advances the wallet in one transaction. It does not initiate a payment or verify a bank receipt.

Before live use, reconcile legacy withdrawals, references and wallet balances. Review receipt storage permissions and restrict external transfer access to authorized operators. Run npm run test:baseline for the local concurrent reservation and payment confirmation cases.

## Step 13 — In-app notifications

The dashboard bell shows the 30 most recent dated updates. Admins can open course approvals, transactions and withdrawal requests. Trainers can open My Courses and Revenue. Personal enrollments open My Enrolled Courses and newly issued certificates open their verification page. Paid enrollment records with a payment ID show a combined payment and enrollment notification.

Course, sale and withdrawal entries reflect the latest source record, so an approval replaces the pending entry. Existing records with dates can appear on first use. Opening an item or choosing Mark all read stores up to 100 recent read markers in notification_state/{uid}. Users can access only their own inbox. Certificate issuance creates a private receipt in its certificates subcollection. Earlier certificates are still available through the course.

Deploy the matching rules and certificate API with the client. No email, SMS, browser push or changes to promotional banners are involved.

## Step 14 — Support tickets

Signed-in learners submit questions through Talk to a Human and revisit them through Track My Queries. Ticket access follows the authenticated user ID. Contact details are for follow-up only. The bell opens the matching ticket. A learner can mark an answered ticket solved. The support list, filters and pending count use the same status, including for older tickets without an explicit status.

In Support & FAQs, admins can search by reference, name, contact or question and reply, update a reply, solve or reopen a ticket. Reopening puts the question back in Pending and labels the previous answer. Editing a reply replaces the answer. A transaction checks the last displayed state before saving to prevent an old browser tab from resolving a newer reply.

Deploy the updated client with the corresponding Firestore rules. New tickets use Firestore server timestamps. Existing ISO date strings remain readable. The inbox tracks the latest status per ticket and stores no message text in read markers.
