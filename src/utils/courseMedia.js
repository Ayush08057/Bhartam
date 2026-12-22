import { arrayUnion, collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { courseMedia, hasMediaKind } from './firestoreSchema.js';
import { materialStatus } from './courseReview.js';

function displayFile(snapshot, type) {
  const data = snapshot.data();
  const status = materialStatus(data);
  return {
    title: data.fileName || data.title || '',
    url: (type === 'video' ? data.bunnyVideoId : data.storageUrl) || data.url || data.bunnyVideoId || '',
    contentType: type,
    accessType: data.isFree ? 'free' : (data.accessType || 'paid'),
    status,
    approvalStatus: data.approvalStatus || status.toLowerCase(),
    addedAt: data.createdAt?.toDate?.().toISOString() || data.createdAt || '',
    ...data,
    id: snapshot.id
  };
}

// Dashboard reads only. Review, enrollment and access checks use their own
// authoritative reads, never these hints or the locally displayed arrays.
export async function readCourseMedia(ref, course, read = kind => getDocs(collection(ref, kind))) {
  const files = {};
  await Promise.all(Object.entries(courseMedia).map(async ([type, kind]) => {
    files[kind] = course[kind] || [];
    if (!hasMediaKind(course, kind)) return;
    if (type === 'image' && !Array.isArray(course.mediaKinds)) return;
    try {
      const snapshot = await read(kind);
      if (snapshot.docs.length) files[kind] = snapshot.docs.map(item => displayFile(item, type));
    } catch (error) {
      console.warn('Could not load course ' + kind, error);
    }
  }));
  return files;
}

function materialCollection(courseRef, type) {
  if (!Object.hasOwn(courseMedia, type)) throw Error('Unknown course material type.');
  return collection(courseRef, courseMedia[type]);
}

// Stage the whole submission before writing. The dashboard observes the parent
// only after the new files and the parent status have been committed together.
export function courseUpload(courseRef, course, type) {
  const source = materialCollection(courseRef, type);
  const batch = writeBatch(courseRef.firestore);
  return {
    add(data) {
      const ref = doc(source);
      batch.set(ref, data);
      return ref.id;
    },
    commit(changes = {}) {
      const parent = { ...changes, updatedAt: serverTimestamp() };
      // An old course may have other media without a complete list of kinds.
      if (Array.isArray(course.mediaKinds)) parent.mediaKinds = arrayUnion(source.id);
      batch.update(courseRef, parent);
      return batch.commit();
    }
  };
}

export function removeCourseFile(courseRef, type, id) {
  const batch = writeBatch(courseRef.firestore);
  batch.delete(doc(materialCollection(courseRef, type), id));
  // Keep the kind marked even when this might be the last file. A concurrent
  // upload must never disappear from the list, and no count query is needed.
  batch.update(courseRef, { updatedAt: serverTimestamp() });
  return batch.commit();
}
