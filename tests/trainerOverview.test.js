import test from 'node:test';
import assert from 'node:assert/strict';
import { trainerHistory, trainerOverview, trainerTransaction } from '../src/utils/trainerOverview.js';

const courses = [{ id: 'a', commission: 10 }, { id: 'b' }];
const sale = (id, data = {}) => trainerTransaction({ courseId: 'a', amount: 100, ...data }, 'purchases', id);
const request = status => trainerTransaction({ amount: 30, status }, 'bharatam_withdrawal_requests', 'one');

test('empty trainer wallet has no sample earnings or fees', () => {
  const view = trainerOverview([], [], 20);
  for (const key of ['availableBalance', 'totalEarnings', 'totalCommissionCut', 'withdrawnAmount', 'pendingPayout']) {
    assert.equal(view[key], 0);
  }
});

test('commissions use transaction, then course, then global rates for completed credits', () => {
  const view = trainerOverview([
    sale('1', { commission: 0 }), sale('2'), sale('3', { courseId: 'b' }),
    sale('4', { status: 'failed' }), sale('5', { status: 'pending' })
  ], courses, 20);
  assert.equal(view.totalEarnings, 270);
  assert.equal(view.totalCommissionCut, 30);
  assert.equal(view.credits.length, 3);
});

test('students without email remain distinct and repeated enrollments do not add earnings', () => {
  const view = trainerOverview([
    sale('1', { userId: 'one' }), sale('2', { userId: 'two' }), sale('3', { userId: 'one', courseId: 'b' })
  ], courses, 20, [
    sale('4', { userId: 'one' }), sale('5', { userId: 'three' }), sale('6', { userId: 'other', courseId: 'x' })
  ]);
  assert.equal(view.students.length, 3);
  assert.equal(view.students[0].purchasedCourses.length, 2);
  assert.equal(view.members.get('a').size, 3);
  assert.equal(view.totalEarnings, 260);
});

test('pending withdrawals reserve funds, rejection releases them and linked settlements count once', () => {
  const wallet = (status, payouts = []) => trainerOverview(trainerHistory([sale('1')], payouts, [request(status)]), courses, 20);
  assert.equal(wallet('pending').availableBalance, 60);
  assert.equal(wallet('rejected').availableBalance, 90);
  const payout = trainerTransaction({ amount: 30, status: 'paid', withdrawalRequestId: 'one' }, 'payouts', 'p');
  const view = wallet('approved', [payout]);
  assert.equal(view.withdrawnAmount, 30);
  assert.equal(view.availableBalance, 60);
});

test('history sorts raw timestamps before formatting dates', () => {
  const history = trainerHistory([sale('1', { createdAt: { seconds: 10 } }), sale('2', { purchasedAt: 20000 })], [], []);
  assert.deepEqual(history.map(t => t.createdAt), [20000, 10000]);
});
