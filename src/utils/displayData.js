function recordDate(value) {
  if (value == null || value === '') return null;
  const date = new Date(value.seconds != null ? value.seconds * 1000 : value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function displayDate(value) {
  return recordDate(value)?.toLocaleDateString() ?? 'Unavailable';
}

// Five rolling weeks, oldest first. Undated records still count in all-time totals.
export function weeklySeries(records, valueOf = () => 1, now = new Date()) {
  const weeks = [0, 0, 0, 0, 0];
  for (const record of records) {
    const date = recordDate(record.createdAt ?? record.purchasedAt ?? record.timestamp);
    if (!date) continue;
    const age = Math.floor((now - date) / (7 * 86400000));
    if (age < 0 || age >= weeks.length) continue;
    const value = Number(valueOf(record));
    if (Number.isFinite(value)) weeks[4 - age] += value;
  }
  return weeks;
}

export function webinarAttendees(webinar) {
  return Array.isArray(webinar.attendees)
    ? webinar.attendees.filter(person => person && typeof person === 'object')
    : [];
}

export function capacityLabel({ totalSeats, enrolledSeats }) {
  return totalSeats > 0 && Number.isFinite(Number(enrolledSeats ?? 0))
    ? Math.round(100 * (enrolledSeats ?? 0) / totalSeats) + '%'
    : '—';
}
