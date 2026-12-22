import { collection, getDocsFromServer, runTransaction, serverTimestamp } from 'firebase/firestore';
import { courseStatus } from './adminOverview.js';
import { prepareAssessment } from './assessment.js';

import { reviewKinds as kinds } from './firestoreSchema.js';
const materialsChanged = 'Course materials changed. Reload and review the latest files.';

export function materialStatus(item) {
  if (item.status === 'upload_failed') return 'Upload failed';
  const state = String(item.approvalStatus || item.status || '').trim().toLowerCase();
  if (state === 'rejected') return 'Rejected';
  if (['approved', 'active'].includes(state)) return 'Approved';
  return 'Pending';
}

export function reviewSummary(course) {
  const status = courseStatus(course);
  let total = 0, pending = 0, failed = false, rejected = false;
  for (const kind of kinds) {
    for (const item of course[kind] || []) {
      total++;
      const state = materialStatus(item);
      if (state === 'Pending') pending++;
      if (state === 'Upload failed') failed = true;
      if (state === 'Rejected') rejected = true;
    }
  }
  const submitted = ['Pending Review', 'Pending'].includes(status);
  const updates = status === 'Approved' && pending > 0;
  return { status, total, pending, submitted, updates, failed, rejected };
}

export function needsReview(course) {
  const { submitted, updates } = reviewSummary(course);
  return submitted || updates;
}

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function reviewPrice(price, zeroLabel = 'Free') {
  if (price === 'Free' || Number(price) === 0) return zeroLabel;
  return Number.isFinite(Number(price)) ? '₹' + rupees.format(Number(price)) : '—';
}

export function validCommission(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
}

function sameTime(a, b) {
  if (a?.seconds != null) return a.seconds === b?.seconds && a.nanoseconds === b?.nanoseconds;
  return a === b;
}

// Both the list and the material view use the parent as the review version.
// An individual decision is scoped by collection as well as document ID.
export async function saveReview(ref, course, decision, commission, target) {
  if (!course || (course.id && course.id !== ref.id) || !['pending', 'approved', 'rejected'].includes(decision)) {
    throw Error('Invalid course review.');
  }
  const submit = decision === 'pending';
  const publish = decision === 'approved';
  const summary = reviewSummary(course);
  if (!submit && !summary.submitted && !summary.updates) throw Error('This course is not awaiting review.');
  if (target && (submit || !target.id || !kinds.includes(target.kind))) throw Error('Invalid material.');
  if (publish && commission != null && !validCommission(commission)) throw Error('Enter a commission from 0% to 100%.');

  // The web SDK queries collection membership outside a transaction. Re-read
  // the parent and every listed document inside it before making any writes.
  const lists = await Promise.all(kinds.map(kind => getDocsFromServer(collection(ref, kind))));
  return runTransaction(ref.firestore, async transaction => {
    const data = (await transaction.get(ref)).data();
    if (!data || data.approvalStatus !== course.approvalStatus || courseStatus(data) !== summary.status ||
        (!submit && data.commission !== course.commission) ||
        (!submit && course.price != null && reviewPrice(data.oneTimePrice ?? data.price ?? 0) !== reviewPrice(course.price)) ||
        !sameTime(data.updatedAt, course.updatedAt)) {
      throw Error('Course changed. Reload the course before reviewing.');
    }
    if (!target && decision !== 'rejected') prepareAssessment(data.assessment);

    const groups = await Promise.all(kinds.map(async (kind, index) => {
      const displayed = course[kind] || [];
      const snapshot = lists[index];
      const embedded = snapshot.empty;
      const docs = await Promise.all(snapshot.docs.map(d => transaction.get(d.ref)));
      const items = embedded ? (data[kind] || []) : docs.map(d => d.data());
      if (items.length !== displayed.length) throw Error(materialsChanged);
      const byId = new Map(displayed.map(item => [item.id, item]));
      return { kind, embedded, items: items.map((item, i) => {
        const id = embedded ? item?.id : docs[i].id;
        const seen = embedded ? displayed[i] : byId.get(id);
        if (!item || !seen || seen.id !== id ||
            (seen.updatedAt != null && !sameTime(item.updatedAt, seen.updatedAt)) ||
            (item.url != null && seen.url !== item.url) ||
            item.storageUrl !== seen.storageUrl || item.bunnyVideoId !== seen.bunnyVideoId ||
            ((seen.approvalStatus || seen.status) && materialStatus(item) !== materialStatus(seen))) {
          throw Error(materialsChanged);
        }
        return { id, item, ref: docs[i]?.ref };
      }) };
    }));

    const parent = { updatedAt: serverTimestamp() };
    const media = {
      approvalStatus: decision, isApproved: publish, status: publish ? 'active' : decision,
      approvedAt: publish ? serverTimestamp() : null
    };
    let changed = 0;
    const remaining = [];
    for (const { kind, embedded, items } of groups) {
      let edited = false;
      const next = items.map(({ id, item, ref: mediaRef }) => {
        const state = materialStatus(item);
        const selected = !target || (target.kind === kind && target.id === id);
        if (!summary.updates && selected && state === 'Upload failed' && decision !== 'rejected') {
          throw Error('Replace failed uploads before submitting or publishing.');
        }
        if (publish && summary.submitted && !target && state === 'Rejected') {
          throw Error('A material was rejected. Reject the course so the trainer can resubmit it.');
        }
        // Published courses keep their existing files and commercial terms.
        if (!selected || (submit && state === 'Approved') ||
            ((target || summary.updates) && state !== 'Pending')) {
          remaining.push(state);
          return item;
        }
        edited = true;
        changed++;
        if (mediaRef) transaction.update(mediaRef, media);
        else return { ...item, ...media, approvedAt: publish ? new Date() : null };
        return item;
      });
      if (embedded && edited) parent[kind] = next;
    }
    if (target && changed !== 1) throw Error(materialsChanged);
    if (summary.updates && !changed) throw Error(materialsChanged);

    if (target || summary.updates) {
      parent.hasPendingContent = remaining.includes('Pending');
      parent.contentApprovalStatus = parent.hasPendingContent ? 'pending'
        : (!publish || remaining.includes('Rejected') ? 'rejected' : 'approved');
    } else {
      Object.assign(parent, { approvalStatus: decision, isApproved: publish,
        contentApprovalStatus: decision, hasPendingContent: submit });
      // Trainer submissions cannot change admin-owned status or approval dates.
      if (!submit) {
        parent.status = publish ? 'Approved' : 'Rejected';
        parent.approvedAt = publish ? serverTimestamp() : null;
      }
      if (publish && commission !== undefined) parent.commission = commission;
    }
    transaction.update(ref, parent);
  });
}
