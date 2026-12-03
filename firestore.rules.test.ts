/**
 * Firestore Security Rules Verification Specification for Arrow Escape.
 * Documents the required allow/deny test matrix aligned with security_spec.md.
 */

export interface RuleTestCase {
  id: string;
  actor: 'guest' | 'playerA' | 'playerB' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'ALLOW' | 'DENY';
  rationale: string;
}

export const FIRESTORE_RULE_TESTS: RuleTestCase[] = [
  {
    id: 'T01',
    actor: 'guest',
    operation: 'get',
    path: '/config/monetization',
    expected: 'ALLOW',
    rationale: 'Guest players read public non-secret pricing & ad rules',
  },
  {
    id: 'T02',
    actor: 'guest',
    operation: 'get',
    path: '/players/playerA',
    expected: 'DENY',
    rationale: 'Unauthenticated clients cannot read private player profiles',
  },
  {
    id: 'T03',
    actor: 'playerA',
    operation: 'list',
    path: '/players',
    expected: 'DENY',
    rationale: 'Non-admin cannot enumerate player PII collection',
  },
  {
    id: 'T04',
    actor: 'playerA',
    operation: 'create',
    path: '/players/playerA',
    expected: 'ALLOW',
    rationale: 'Owner creates own profile with role=player, coins<=50, entitlements=false',
  },
  {
    id: 'T05',
    actor: 'playerA',
    operation: 'create',
    path: '/players/playerA',
    expected: 'DENY',
    rationale: 'Self-assigning role=admin or premiumPack=true on create is blocked',
  },
  {
    id: 'T06',
    actor: 'playerA',
    operation: 'update',
    path: '/players/playerA',
    expected: 'DENY',
    rationale: 'Client minting >500 coins in one update or negative coins is blocked',
  },
  {
    id: 'T07',
    actor: 'playerA',
    operation: 'update',
    path: '/players/playerA',
    expected: 'DENY',
    rationale: 'Granting removeAds/premiumPack without matching verified purchase receipt is blocked',
  },
  {
    id: 'T08',
    actor: 'playerB',
    operation: 'get',
    path: '/transactions/tx_of_playerA',
    expected: 'DENY',
    rationale: 'Cross-user transaction history read is blocked',
  },
  {
    id: 'T09',
    actor: 'playerA',
    operation: 'update',
    path: '/transactions/tx_of_playerA',
    expected: 'DENY',
    rationale: 'Transaction ledger is immutable for non-admins',
  },
  {
    id: 'T10',
    actor: 'playerA',
    operation: 'update',
    path: '/config/monetization',
    expected: 'DENY',
    rationale: 'Only verified admins can edit product prices or ad controls',
  },
  {
    id: 'T11',
    actor: 'admin',
    operation: 'update',
    path: '/config/monetization',
    expected: 'ALLOW',
    rationale: 'Verified admin updates prices and ad frequency configuration',
  },
  {
    id: 'T12',
    actor: 'playerA',
    operation: 'delete',
    path: '/players/playerA',
    expected: 'ALLOW',
    rationale: 'Owner can delete their own player account and data',
  },
];
