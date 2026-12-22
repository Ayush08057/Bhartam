# Bharatam database guide

Use [firestoreSchema.js](src/utils/firestoreSchema.js) to find a collection in code. The app and API share the same names. Each table row below describes one Firestore path. Braces stand for an ID.

## Starting from an empty database

Firestore creates a collection when its first document is saved. Leave unused collections empty. There is no setup script to run and no need for sample data.

1. **Recover the first administrator.** The project owner should confirm the intended administrator in Firebase Authentication. A trusted administrator must provision the corresponding `bharatam_users/{uid}` profile using that exact Auth UID. The fields are `uid`, `role` set to `superadmin`, `isBlocked` set to boolean `false`, `fullName` and `email`. Never put a password in Firestore. The website does not promote the first visitor.
2. **Create a category and a course.** The course stores its creator's UID and the selected category name. A trainer can save a draft and submit it for review. The existing admin publish flow still approves an admin-created course.
3. **Add materials.** Each file has its own document under one course. A PDF is saved only in `pdfs`. A successful upload also updates the parent in the same Firestore batch.
4. **Add companies as needed.** Each company has one company ID and a linked Firebase login. Applications point to the company ID.
5. **Let real activity populate the rest.** A purchase records payment. An enrollment grants course access. Learning progress tracks what the learner completed.

If an old Auth login remains after a reset, verify its owner before restoring the matching profile. Deleting Firestore data does not recreate or relink Firebase Auth accounts. Check live security rules before putting private data back.

## Who uses the platform

| Path | What it stores |
| --- | --- |
| `bharatam_users/{uid}` | One portal profile per Firebase Auth UID, including role and block status |
| `learners/{learnerId}` | Existing student directory used for reporting |
| `bharatam_partner_companies/{companyId}` | Company details and the recruiter's `authUid`. The user profile links back with `companyId` |
| `bharatam_job_applications/{applicationId}` | One candidate application, linked by `companyId` |
| `bharatam_career_guidance/{id}` | One career resource |

## Courses and learning

| Path | What it stores |
| --- | --- |
| `bharatam_categories/{id}` | One category |
| `bharatam_tags/{id}` | One tag |
| `bharatam_courses/{courseId}` | Course name, `trainerId`, pricing, approval, thumbnail and optional practice assessment |
| `bharatam_courses/{courseId}/videos/{fileId}` | One video |
| `bharatam_courses/{courseId}/pdfs/{fileId}` | One PDF |
| `bharatam_courses/{courseId}/images/{fileId}` | One image |
| `bharatam_courses/{courseId}/achievements/{fileId}` | One achievement file |
| `bharatam_reviews/{id}` | Review and trainer reply |
| `enrollments/{enrollmentId}` | Course access for `userId` and `courseId` |
| `learning_progress/{uid}/courses/{courseId}` | Linked enrollment, last lesson and completed lessons |
| `learning_progress/{uid}/courses/{courseId}/practice/{version}` | Answers for a practice version |
| `certificate_exams/{courseId}` | Private final assessment |
| `certificate_results/{uid}/courses/{courseId}` | Graded result and certificate reference |
| `course_certificates/{certificateId}` | Issued certificate |

## Payments and payouts

| Path | What it stores |
| --- | --- |
| `checkout_sessions/{enrollmentId}` | Current checkout for a learner and course |
| `checkout_orders/{orderId}` | Gateway order and status |
| `purchases/{paymentId}` | One confirmed payment |
| `trainer_wallets/{trainerId}` | One trainer's wallet state |
| `bharatam_withdrawal_requests/{requestId}` | Withdrawal request and decision |
| `withdrawal_references/{hash}` | Check against reusing a transfer reference |
| `payouts/{requestId}` | Settlement for a withdrawal |

Older `payments` and `orders` collections are still readable. Dashboard totals use one source at a time in this order — purchases, payments, orders, then enrollments. Do not copy new payments into the older collections.

## Communications and settings

| Path | What it stores |
| --- | --- |
| `advertisements/{id}` | Banner |
| `bharatam_webinars/{id}` | Webinar |
| `bharatam_subscriptions/{id}` | Membership plan |
| `bharatam_faqs/{id}` | Question, answer and click count |
| `bharatam_support_queries/{ticketId}` | Support request, reply and resolution |
| `notification_state/{uid}` | Up to 100 seen notification keys |
| `notification_state/{uid}/certificates/{certificateId}` | Certificate notification |
| `bharatam_settings/global` | Commission and promotion settings |
| `bharatam_settings/policies` | Terms, privacy and trainer guidance |
| `bharatam_audit_logs/{id}` | One recorded admin action |

## Read and write behavior

- Dashboard sections subscribe while open. Closing a section stops its listeners. Reopening it fetches current data again. The overview and notifications keep their shared data live.
- New courses start with `mediaKinds: []`. The app adds each uploaded type once. A course with only PDFs needs one dashboard material query. Deleting the last file can leave that type listed so a concurrent upload is never hidden. Older courses without this field retain the original three lookups. Use the app to add files so the parent stays in sync.
- Approval checks still read the actual files. Batching keeps a group of changes together. Firestore still counts each document write.
- [Index configuration](firestore.indexes.json) omits seven fields the app never filters or sorts on. Index changes only take effect after deployment.
- The dashboard backup covers the [admin export list](src/utils/firestoreSchema.js) and course materials. It omits Auth accounts, external file storage, private progress, backend checkout state and certificate records. Use a managed backup for disaster recovery.
- Run `npm run test:baseline` for the local test suite. It uses a separate demo database. Avoid running old seed or migration utilities on a new live database.
