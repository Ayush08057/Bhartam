import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedSession, webinarRow, seatPatch, sharedWebinars, legacyWebinars, recordingService } from '../src/utils/webinars.js';

const item = {
  title: 'Session', launchDate: 'Thursday, 05 November 2026', startTime: '11:45 PM', endTime: '12:15 AM',
  joinUrl: 'https://meet.google.com/example', streamService: 'Google Meet', price: 0,
  isFree: true, totalSeats: 20, speakerName: 'Host', speakerRole: 'Speaker', bannerUrl: 'poster'
};
const start = Date.parse('2026-11-05T23:45:00+05:30');
const video = 'https://bhartam.vercel.app/webinar-samples/banking.mp4';

test('shared schedule matches mobile boundaries in India including overnight sessions', () => {
  const data = sharedSession(item, 'admin', start - 1);
  assert.equal(data.webinarDate.getTime(), start);
  assert.equal(data.durationMinutes, 30);
  assert.equal(data.platform, 'googleMeet');
  assert.equal(data.meetingUrl, item.joinUrl);
  assert.equal(data.remainingSeats, 20);
  const status = time => webinarRow(sharedWebinars, 'x', data, time).status;
  assert.equal(status(start - 1), 'UPCOMING');
  assert.equal(status(start), 'LIVE');
  assert.equal(status(start + 1800000), 'ENDED');
  assert.throws(() => sharedSession(item, 'admin', start + 1800000));
  assert.throws(() => sharedSession({ ...item, joinUrl: 'https://' }, 'admin', 0));
});

test('recordings round trip and protected or invalid links never become playable', () => {
  const data = sharedSession({ ...item, streamService: recordingService, joinUrl: video, recordingMinutes: 1 }, 'admin', start);
  const row = patch => webinarRow(sharedWebinars, 'sample-replay-x', { ...data, ...patch });
  assert.equal(row().status, 'ENDED');
  assert.equal(row().recording, video);
  assert.equal(row().bannerUrl, 'poster');
  assert.equal(row().creatorType, 'Admin');
  assert.equal(row().duration, '1 min');
  for (const patch of [{ isFree: false }, { visibility: 'private' }, { recordingEnabled: false },
    { approvalStatus: 'pending' }, { status: 'cancelled' }, { recordingUrl: 'javascript:alert(1)' },
    { recordingUrl: video.replace('app/', 'app.invalid/') }]) assert.ok(!row(patch).recording);
});

test('independent legacy and mobile IDs, registration counts and seat writes', () => {
  const legacy = webinarRow(legacyWebinars, 'same', { ...item, status: 'LIVE', enrolledSeats: 2 });
  const mobile = webinarRow(sharedWebinars, 'same', { creatorRole: 'Trainer', totalRegistrations: 8, maxSeats: 10 });
  assert.notEqual(legacy.key, mobile.key);
  assert.equal(legacy.status, 'LIVE');
  assert.equal(mobile.creatorType, 'Trainer');
  assert.equal(mobile.enrolledSeats, 8);
  assert.deepEqual(seatPatch(mobile.source, mobile, 12), { maxSeats: 12, remainingSeats: 4 });
  assert.deepEqual(seatPatch(legacy.source, legacy, 12), { totalSeats: 12 });
  assert.throws(() => seatPatch(mobile.source, mobile, 7));
});
