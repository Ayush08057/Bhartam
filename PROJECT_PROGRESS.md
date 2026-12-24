# Bharatam website project progress

This handoff covers the website in [Ayush08057/Bhartam](https://github.com/Ayush08057/Bhartam) on `main`. The previous website checkpoint was `055fd73`. The mobile application is a separate project. Keep its source, repository and deployment separate.

**Next step** — Verify the hosted website against the checks below, then start Phase 6. Phases 1–5 are implemented in the website source. Live acceptance testing is still outstanding. Phases 6–8 are the proposed remaining roadmap.

## Completed website work

| Phase | What changed | Main files under `src/` |
| --- | --- | --- |
| 1 · Login and feedback | Inline sign-in errors, loading states, session retry, duplicate-save protection and confirmations after successful saves. Browser-only job saves are labeled. | `App.jsx`, `components/signIn.jsx`, `components/useTrainerPhone.js`, `components/PortalFeedback.jsx`, `utils/portalSession.js`, `utils/feedback.js` |
| 2 · Super Admin navigation | Overview search opens admin pages. Summary cards explain their destination or chart action and support keyboard navigation. | `components/OverviewSearch.jsx`, `components/SuperAdminDashboard.jsx` |
| 3 · Admin tables | Scoped search, status filtering, pagination, mobile scrolling and loading or empty states across approvals, people, enrollments, transactions, withdrawals and trainer wallets. | `components/AdminTableControls.jsx`, `components/StudentEnrollments.jsx`, `utils/adminTable.js` |
| 4 · Trainer courses | Create a draft, edit an eligible owned draft, add content and submit for review. Stale edits are rejected. File transfers show progress separately from saving. | `components/StaffPortal.jsx`, `utils/trainerCourse.js` |
| 5 · Career Guidance and Placement | Search and paginate applications, identify resubmissions, retry resume previews, request changes, verify the current submission and follow chat. Placement information is displayed when present. Notes are grouped by type. | `components/SuperAdminDashboard.jsx`, `components/ResumeViewer.jsx`, `components/ResumeChangeRequest.jsx`, `components/CareerMessages.jsx`, `utils/careerApplications.js`, `utils/requestResumeChange.js` |

The checkpoint also includes the existing website card icon styles in `src/index.css`. Preserve the approved colours, permissions, data model, business rules and unrelated workflows in future phases.

## Remaining phases

| Phase | Scope | Acceptance checks |
| --- | --- | --- |
| 6 · Content and companies | Review webinars, subscriptions, advertisements and company management. Reuse the existing webinar synchronization and playback work. Clarify draft, saved and published states. | Check webinar scheduling and playback, editing plans and ads, company creation and job visibility. Confirm failures preserve inputs. Verify browser-only jobs stay clearly identified until publishing is separately approved. |
| 7 · Finance and notifications | Review payments, withdrawals, trainer wallets, reports, exports and notifications. | Reconcile totals with test records. Verify filters, duplicate prevention, access by role and notification destinations. Use test data and avoid real financial actions. |
| 8 · Release readiness | Measure performance, check permissions and mobile layouts, run regressions and verify the production deployment. | Confirm the deployed commit and compare hosted flows with local results. Test on narrow and wide screens. Document unresolved service dependencies and rollback steps before accepting the release. |

## Outstanding dependencies and limits

- Trainer SMS remains paused on the hosted pilot. Keep it paused until private OTP storage and the SMS setup are approved and verified. Do not hardcode codes or bypass verification. Student sign-in stays in the mobile app.
- Verify the hosted upload service, Bunny Stream library and storage credentials privately. Upload progress alone does not confirm successful processing or playback.
- Check Firebase Storage availability and billing before relying on hosted resume links. A missing file needs a valid replacement. Base64 and HTTPS resume handling are supported.
- Career applications use `careerGuidance`. Chat uses `careerGuidance/{studentId}/messages`. Verify matching application and student IDs, authenticated account ownership and live delivery with authorized test accounts. Never infer ownership from an editable profile.
- New placement notes are private to the current session and disappear on reload or sign-out. Persistent notes would require a separate permissions and storage decision. Existing saved updates remain visible.
- Existing lint findings and the production bundle size warning remain. Do not publish credentials, local artifacts, student documents or environment files.

## Verification and release checklist

The checkpoint build passed. The standard website suite passed 43 checks and the additional command below passed 23. The Phase 5 Firebase emulator run passed 26 checks. These results cover local behavior, not live SMS, external uploads or authenticated production sessions.

```sh
npm run build
npm test
node --test tests/adminTable.test.js tests/careerExperience.test.js tests/feedback.test.js tests/trainerCourse.test.js tests/hostedTrainerOtp.test.js tests/webinars.test.js
npm run test:firebase
```

1. Check Git status and confirm the website remote before making changes. Keep work scoped to one phase at a time.
2. Confirm Vercel serves the intended Git commit. A GitHub push alone does not establish production readiness.
3. Use authorized test accounts to verify sign-in, admin navigation, filtered lists, trainer draft editing and review. Check that failed saves retain input.
4. With test documents, verify resume preview, modification, resubmission and verification. Check that a stale review is rejected. Confirm chat delivery in both directions without modifying the mobile repository.
5. Record results and remaining blockers here after each phase. Keep secrets and personal information out of this file.
