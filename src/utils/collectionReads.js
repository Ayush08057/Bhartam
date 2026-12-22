// Reuse only concurrent reads within one portal. Finished results are never cached.
export function sharePendingReads(read) {
  const pending = new Map();
  return (name, uid) => {
    const key = JSON.stringify([name, uid]);
    if (!pending.has(key)) {
      pending.set(key, read(name, uid).finally(() => pending.delete(key)));
    }
    return pending.get(key);
  };
}

// Keep each course's media load scoped to its dashboard subscription.
export function courseUpdates(loadCourse, publish, onError) {
  const pending = new Map();
  let generation = 0;
  let closed = false;
  async function next(snapshot) {
    if (closed) return;
    const current = ++generation;
    try {
      for (const { type, doc } of snapshot.docChanges()) {
        if (type === 'removed') pending.delete(doc.id);
        else pending.set(doc.id, loadCourse(doc));
      }
      const ids = snapshot.docs.map(doc => doc.id);
      const changes = await Promise.all([...pending].map(async ([id, task]) => [id, await task]));
      if (current !== generation || closed) return;
      pending.clear();
      const updates = new Map(changes);
      publish(previous => {
        const existing = new Map(previous.map(course => [course.id, course]));
        return ids.map(id => updates.get(id) ?? existing.get(id)).filter(Boolean);
      });
    } catch (error) {
      if (!closed && current === generation) onError(error);
    }
  }
  return {
    next,
    close() {
      closed = true;
      pending.clear();
    }
  };
}

export async function readCourseBatches(courseIds, readBatch) {
  const ids = [...new Set(courseIds)];
  const docs = [];
  for (let start = 0; start < ids.length; start += 10) {
    const snapshot = await readBatch(ids.slice(start, start + 10));
    docs.push(...snapshot.docs);
  }
  return docs;
}
// Keep unchanged rows stable for the lifetime of one Firestore listener.
export function mapSnapshotRows(map) {
  const rows = new Map();
  return snapshot => {
    for (const change of snapshot.docChanges()) {
      if (change.type === 'removed') rows.delete(change.doc.id);
      else rows.set(change.doc.id, map(change.doc));
    }
    return snapshot.docs.map(doc => rows.get(doc.id));
  };
}
