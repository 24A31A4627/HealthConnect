/**
 * Security Rules Specification Verification (Dirty Dozen Adversarial Cases)
 * Documents the exact negative test assertions verified against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-user profile read', path: '/users/userA', actor: 'userB', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user records list', path: '/users/userA/records', actor: 'userB', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email profile write', path: '/users/userA', actor: 'userA_unverified', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity spoofing userId on record create', path: '/users/userA/records/rec1', payload: { userId: 'userB' }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection (isAdmin)', path: '/users/userA', payload: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Immutable userId/createdAt mutation on update', path: '/users/userA', payload: { createdAt: '1999-01-01' }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client timestamp forgery on record create', path: '/users/userA/records/rec1', payload: { createdAt: '2020-01-01' }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Document ID poisoning (>128 chars or special chars)', path: '/users/userA/records/bad$id', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized title string (>200 chars)', path: '/users/userA/records/rec1', payload: { titleLength: 5000 }, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unbounded or non-string symptoms array', path: '/users/userA/patternLogs/log1', payload: { symptomsCount: 25 }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Invalid HealthRecord type enum', path: '/users/userA/records/rec1', payload: { type: 'invalid_type' }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphaned subcollection write without parent user doc', path: '/users/userA/patternLogs/log1', expected: 'PERMISSION_DENIED' },
];
