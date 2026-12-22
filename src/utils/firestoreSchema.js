// Shared by the browser and the Node API. These are paths, never seed data.
// Each entry names one top-level collection. See DATABASE.md for document IDs.
export const dbNodes = Object.freeze({
  users: 'bharatam_users',
  learners: 'learners',

  courses: 'bharatam_courses',
  categories: 'bharatam_categories',
  tags: 'bharatam_tags',
  reviews: 'bharatam_reviews',
  enrollments: 'enrollments',
  progress: 'learning_progress',
  exams: 'certificate_exams',
  results: 'certificate_results',
  certificates: 'course_certificates',

  checkoutSessions: 'checkout_sessions',
  checkoutOrders: 'checkout_orders',
  purchases: 'purchases',
  wallets: 'trainer_wallets',
  withdrawals: 'bharatam_withdrawal_requests',
  withdrawalReferences: 'withdrawal_references',
  payouts: 'payouts',

  companies: 'bharatam_partner_companies',
  applications: 'bharatam_job_applications',
  guidance: 'bharatam_career_guidance',
  careerApplications: 'careerGuidance',
  webinars: 'bharatam_webinars',
  subscriptions: 'bharatam_subscriptions',
  advertisements: 'advertisements',

  faqs: 'bharatam_faqs',
  tickets: 'bharatam_support_queries',
  notifications: 'notification_state',
  settings: 'bharatam_settings',
  audit: 'bharatam_audit_logs',

  // Historical billing sources. New checkout writes to checkoutOrders and purchases.
  legacyPayments: 'payments',
  legacyOrders: 'orders'
});

export const billingSources = Object.freeze([
  dbNodes.purchases, dbNodes.legacyPayments, dbNodes.legacyOrders
]);
export const saleSources = Object.freeze([...billingSources, dbNodes.enrollments]);

// One document per uploaded file below bharatam_courses/{courseId}.
export const courseMedia = Object.freeze({
  video: 'videos', pdf: 'pdfs', achievement: 'achievements', image: 'images'
});

export const reviewKinds = Object.freeze([courseMedia.video, courseMedia.pdf, courseMedia.achievement]);

// Explicit allowlist for the existing dashboard export. Backend-only checkout,
// certificate and per-user state must not be read by a browser backup.
export const adminBackup = Object.freeze([
  dbNodes.users, dbNodes.learners, dbNodes.categories, dbNodes.tags, dbNodes.courses,
  dbNodes.reviews, ...saleSources, dbNodes.wallets, dbNodes.withdrawals, dbNodes.payouts,
  dbNodes.companies, dbNodes.applications, dbNodes.guidance, dbNodes.webinars,
  dbNodes.subscriptions, dbNodes.advertisements, dbNodes.faqs, dbNodes.tickets,
  dbNodes.settings, dbNodes.audit
]);

// New courses start with no material collections. Older documents without
// this hint still use all original reads. Approval checks always re-read the files.
export function hasMediaKind(course, kind) {
  return !Array.isArray(course.mediaKinds) || course.mediaKinds.includes(kind);
}
