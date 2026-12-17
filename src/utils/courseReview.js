import { collection, getDocFromServer, getDocsFromServer, serverTimestamp, writeBatch } from 'firebase/firestore';
import { courseStatus } from './adminOverview.js';
import { prepareAssessment } from './assessment.js';

const kinds = ['videos', 'pdfs', 'achievements'];
const approved = item => item.approvalStatus === 'approved' || ['Approved', 'active'].includes(item.status);

export function needsReview(course) {
  if (['Pending Review', 'Pending'].includes(course.status)) return true;
  return course.status === 'Approved' && kinds.some(kind =>
    (course[kind] || []).some(item => !approved(item) && item.approvalStatus !== 'rejected' &&
      !['Rejected', 'rejected', 'upload_failed'].includes(item.status)));
}

export async function saveReview(ref, course, decision, commission) {
  if (!course || !['pending', 'approved', 'rejected'].includes(decision)) throw Error('Invalid course review.');
  const submit = decision === 'pending';
  if (!submit && courseStatus(course) === 'Draft') throw Error('The trainer must submit this draft first.');
  const publish = decision === 'approved';
  const batch = writeBatch(ref.firestore);
  const parent = {
    approvalStatus: decision, isApproved: publish, updatedAt: serverTimestamp(),
    contentApprovalStatus: decision, hasPendingContent: submit
  };
  if (!submit) parent.approvedAt = publish ? serverTimestamp() : null;
  if (publish && commission !== undefined) parent.commission = commission;
  if (!submit && decision === 'rejected' && course.status === 'Approved') parent.status = 'Rejected';
  const media = {
    approvalStatus: decision, status: publish ? 'active' : decision,
    approvedAt: publish ? serverTimestamp() : null, isApproved: publish
  };
  const [current, ...snapshots] = await Promise.all([getDocFromServer(ref),
    ...kinds.map(kind => getDocsFromServer(collection(ref, kind)))]);
  const data = current.data();
  if (decision !== 'rejected') prepareAssessment(data?.assessment);
  if (!data || data.approvalStatus !== course.approvalStatus ||
      data.updatedAt?.seconds !== course.updatedAt?.seconds ||
      data.updatedAt?.nanoseconds !== course.updatedAt?.nanoseconds) {
    throw Error('Course changed. Reload the course before reviewing.');
  }
  for (const [index, snapshot] of snapshots.entries()) {
    const kind = kinds[index];
    const displayed = course[kind] || [];
    const ids = new Set(displayed.map(item => item.id));
    if (snapshot.docs.some(d => !ids.has(d.id)) || (!snapshot.empty && displayed.length !== snapshot.size)) {
      throw Error('Course materials changed. Reload and review the latest files.');
    }
    for (const d of snapshot.docs) {
      const item = d.data();
      if (submit && approved(item)) continue;
      if (item.status === 'upload_failed' && decision !== 'rejected') throw Error('Replace failed uploads before submitting or publishing.');
      batch.update(d.ref, media);
    }
    if (snapshot.empty && displayed.length) {
      // Legacy embedded files have no subcollection. Never recreate a deleted file.
      if (data[kind]?.length !== displayed.length) throw Error('Materials changed. Reload the course.');
      parent[kind] = data[kind].map(item => submit && approved(item) ? item : {
        ...item, ...media, approvedAt: publish ? new Date() : null
      });
    }
  }
  batch.update(ref, parent);
  await batch.commit();
}
