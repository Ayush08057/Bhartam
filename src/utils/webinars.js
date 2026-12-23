import { dbNodes } from './firestoreSchema.js';

export const sharedWebinars = 'webinars';
export const legacyWebinars = dbNodes.webinars;
export const recordingService = 'Recorded webinar (MP4)';
const platforms = {
  'Zoom Meeting': 'zoom', 'Google Meet': 'googleMeet',
  'In-App Stream (Bunny.net)': 'bunnyStream', 'Microsoft Teams': 'teams'
};
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
});
export const webinarToday = () => dateFormat.format(new Date());

export function httpsLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function recordingLink(value) {
  const url = httpsLink(value);
  return /^https:\/\/bhartam\.vercel\.app\/webinar-samples\/[a-z0-9-]+\.mp4$/.test(url) ? url : '';
}

export function checkRecording(url) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const timer = setTimeout(() => finish(false), 15000);
    function finish(ok) {
      clearTimeout(timer);
      const duration = video.duration;
      video.onloadedmetadata = video.onerror = null;
      video.removeAttribute('src');
      video.load();
      if (ok && Number.isFinite(duration) && duration > 0) resolve(Math.max(1, Math.round(duration / 60)));
      else reject(new Error('The video could not be opened. Check the MP4 link before publishing.'));
    }
    video.onloadedmetadata = () => finish(true);
    video.onerror = () => finish(false);
    video.preload = 'metadata';
    video.src = url;
  });
}

function minutes(value) {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(String(value).trim());
  if (!m || +m[2] > 59 || (m[3] ? +m[1] < 1 || +m[1] > 12 : +m[1] > 23)) return NaN;
  return 60 * (m[3] ? +m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0) : +m[1]) + +m[2];
}

function startOfDay(label) {
  const match = /^(?:\w+,\s*)?(\d{1,2}) (\w+) (\d{4})$/.exec(label);
  if (!match) return NaN;
  const month = 'January February March April May June July August September October November December'.split(' ').indexOf(match[2]);
  return month < 0 ? NaN : Date.UTC(+match[3], month, +match[1]) - 330 * 60000;
}

export function sharedSession(item, uid, now = Date.now()) {
  const recording = item.streamService === recordingService;
  const link = recording ? recordingLink(item.joinUrl) : httpsLink(item.joinUrl);
  if (!link) throw new Error(recording ? 'Enter a hosted Bhartam webinar MP4 link.' : 'Enter a valid HTTPS meeting link.');
  if (recording && !item.isFree) throw new Error('Public recordings must be free.');
  const day = startOfDay(item.launchDate);
  const start = minutes(item.startTime);
  const duration = recording ? item.recordingMinutes : (minutes(item.endTime) - start + 1440) % 1440;
  if (!Number.isFinite(day) || !duration) throw new Error('Select a valid date and different start and end times.');
  if (!Number.isSafeInteger(item.totalSeats) || item.totalSeats < 1 ||
      !Number.isFinite(item.price) || item.price < 0) throw new Error('Check the price and seat count.');
  const startAt = recording ? now - duration * 60000 : day + start * 60000;
  const clock = ms => new Date(ms).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
  if (!recording && startAt + duration * 60000 <= now) throw new Error('Choose a future end time for this session.');
  return {
    title: item.title, subtitle: item.subtitle, description: item.description,
    speakerName: item.speakerName, speakerDesignation: item.speakerRole,
    speakerPhoto: 'https://bhartam.vercel.app/webinar-samples/avatar.png',
    language: item.language, difficultyLevel: item.difficulty,
    createdBy: uid, creatorRole: 'Admin', createdAt: new Date(now),
    visibility: 'public', approvalStatus: 'approved',
    isFree: item.isFree, price: item.price, maxSeats: item.totalSeats,
    remainingSeats: item.totalSeats, totalRegistrations: 0,
    thumbnail: item.bannerUrl, banner: item.bannerUrl,
    webinarDate: new Date(startAt), startTime: recording ? clock(startAt) : item.startTime,
    endTime: recording ? clock(now) : item.endTime,
    durationMinutes: duration, duration: duration + ' min',
    status: recording ? 'completed' : 'upcoming', hostStatus: recording ? 'ended' : 'notStarted',
    platform: platforms[item.streamService] || 'other', streamService: item.streamService,
    meetingUrl: recording ? '' : link, meetingId: recording ? '' : item.meetingId,
    meetingPasscode: recording ? '' : item.passcode, recordingEnabled: recording || item.enableRecording,
    autoSeatConfirm: item.autoSeatConfirm,
    ...(recording ? { recordingUrl: link, actualEndTime: new Date(now) } : {})
  };
}

export function webinarRow(source, id, data, now = Date.now()) {
  const shared = source === sharedWebinars;
  const raw = data.webinarDate?.toDate?.() ?? data.webinarDate;
  const date = raw instanceof Date && Number.isFinite(+raw) ? dateFormat.format(raw) : data.dateStr || data.launchDate;
  const start = startOfDay(date) + minutes(data.startTime) * 60000;
  let status = String(data.status || 'upcoming').toUpperCase();
  if (data.visibility === 'draft') status = 'DRAFT';
  else if (shared && data.approvalStatus && data.approvalStatus !== 'approved') status = String(data.approvalStatus).toUpperCase();
  else if (!['DRAFT', 'CANCELLED'].includes(status)) {
    if (data.hostStatus === 'ended' || status === 'COMPLETED') status = 'ENDED';
    else if (data.hostStatus === 'live') status = 'LIVE';
    else if (shared && status === 'UPCOMING' && now >= start) {
      status = now >= start + (data.durationMinutes || 60) * 60000 ? 'ENDED' : 'LIVE';
    }
  }
  const recording = status === 'ENDED' && data.recordingEnabled !== false &&
    data.visibility === 'public' && data.approvalStatus === 'approved' &&
    data.isFree === true && !data.price ? recordingLink(data.recordingUrl) : '';
  const meeting = httpsLink(shared ? data.meetingUrl : data.joinUrl);
  return {
    ...data, id, source, key: source + '/' + id, status, recording,
    creatorType: data.creatorRole || data.creatorType || 'Admin',
    bannerUrl: data.banner || data.thumbnail || data.bannerUrl,
    speakerRole: data.speakerDesignation || data.speakerRole,
    difficulty: data.difficultyLevel || data.difficulty,
    streamService: recording ? recordingService : data.streamService || data.platform,
    joinUrl: recording || meeting, hostConsoleUrl: recording || httpsLink(data.hostConsoleUrl) || meeting,
    passcode: data.meetingPasscode ?? data.passcode,
    enableRecording: data.recordingEnabled ?? data.enableRecording,
    totalSeats: data.maxSeats ?? data.totalSeats, enrolledSeats: data.totalRegistrations ?? data.enrolledSeats,
    dateStr: date, timeStr: data.timeStr || [data.startTime, data.endTime].filter(Boolean).join(' - ')
  };
}

export function seatPatch(source, data, totalSeats) {
  const count = Number(data.totalRegistrations ?? data.enrolledSeats ?? 0);
  if (!Number.isSafeInteger(totalSeats) || totalSeats < 1 || totalSeats < count) {
    throw new Error('Seats must be a positive whole number covering all registrations.');
  }
  return source === sharedWebinars ? { maxSeats: totalSeats, remainingSeats: totalSeats - count } : { totalSeats };
}
