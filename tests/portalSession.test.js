import test from 'node:test';
import assert from 'node:assert/strict';
import { portalSession } from '../src/utils/portalSession.js';

test('known roles use their own portal', () => {
  for (const [role, page] of [
    [' Trainer ', 'staff_portal'], ['staff', 'staff_portal'],
    ['company', 'company_portal'], ['recruiter', 'company_portal'],
    ['admin', 'admin_dashboard'], ['superadmin', 'admin_dashboard']
  ]) assert.equal(portalSession({ role, uid: 'example' }).page, page);
});

test('reject invalid, blocked or unassigned profiles', () => {
  for (const profile of [null, {}, { uid: 'x', role: 'unknown' },
    { uid: 'x', role: 'student' }, { uid: 'x', role: 'learner' },
    { role: 'admin' }, { uid: 'x', role: 'trainer', isBlocked: true },
    { uid: 'x', role: 'admin', isBlocked: true },
    { uid: 'x', role: 'company', companyData: { isBlocked: true } }
  ]) assert.equal(portalSession(profile), null);
});

test('company session excludes credentials and preserves the source record', () => {
  const companyData = { name: 'Example', password: 'fixture' };
  const session = portalSession({ role: 'company', uid: 'x', companyData, password: 'fixture' });
  assert.equal(session.user.password, undefined);
  assert.deepEqual(session.user.companyData, { name: 'Example' });
  assert.equal(companyData.password, 'fixture');
});
