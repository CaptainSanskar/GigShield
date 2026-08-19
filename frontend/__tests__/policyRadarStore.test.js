/**
 * Policy Radar local store: seed docs, latest-two-versions lookup,
 * alert add/dedupe/dismiss.
 */
const storageMap = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async k => (k in storageMap ? storageMap[k] : null)),
    setItem: jest.fn(async (k, v) => {
      storageMap[k] = v;
    }),
    removeItem: jest.fn(async k => {
      delete storageMap[k];
    }),
  },
}));

const {
  seedDocsIfEmpty,
  getLatestTwoVersions,
  getAlerts,
  addAlert,
  dismissAlert,
  clearAllPolicyRadarData,
} = require('../src/local/policyRadarStore.js');

const SEED_DOCS = [
  {
    id: 's1',
    platform: 'Swiggy',
    doc_name: 'Cancellation Policy',
    version: 1,
    text: 'old text',
    created_at: '2025-01-01T00:00:00.000Z',
  },
  {
    id: 's2',
    platform: 'Swiggy',
    doc_name: 'Cancellation Policy',
    version: 2,
    text: 'new text',
    created_at: '2025-06-01T00:00:00.000Z',
  },
  {
    id: 'z1',
    platform: 'Zomato',
    doc_name: 'Incentive Policy',
    version: 1,
    text: 'z old',
    created_at: '2025-02-01T00:00:00.000Z',
  },
  {
    id: 'z2',
    platform: 'Zomato',
    doc_name: 'Incentive Policy',
    version: 2,
    text: 'z new',
    created_at: '2025-07-01T00:00:00.000Z',
  },
];

describe('policyRadarStore', () => {
  beforeEach(() => {
    for (const k of Object.keys(storageMap)) delete storageMap[k];
  });

  describe('seedDocsIfEmpty', () => {
    test('seeds from POLICY_DOCS when empty', async () => {
      await seedDocsIfEmpty(SEED_DOCS);
      const raw = JSON.parse(storageMap['@gigapp_policy_docs']);
      expect(raw.Swiggy).toBeDefined();
      expect(raw.Swiggy['Cancellation Policy']).toHaveLength(2);
      expect(raw.Zomato).toBeDefined();
      expect(raw.Zomato['Incentive Policy']).toHaveLength(2);
    });

    test('does not overwrite existing docs', async () => {
      storageMap['@gigapp_policy_docs'] = JSON.stringify({
        Uber: {
          'Fee Terms': [{ id: 'u1', version: 1, text: 'already here', created_at: '2025-01-01' }],
        },
      });
      await seedDocsIfEmpty(SEED_DOCS);
      const raw = JSON.parse(storageMap['@gigapp_policy_docs']);
      // Should still have the pre-existing Uber data, not overwritten
      expect(raw.Uber).toBeDefined();
      expect(raw.Swiggy).toBeUndefined();
    });
  });

  describe('getLatestTwoVersions', () => {
    test('returns [oldest, newest] for a platform+doc', async () => {
      await seedDocsIfEmpty(SEED_DOCS);
      const [old, neo] = await getLatestTwoVersions('Swiggy', 'Cancellation Policy');
      expect(old.version).toBe(1);
      expect(old.text).toBe('old text');
      expect(neo.version).toBe(2);
      expect(neo.text).toBe('new text');
    });

    test('returns null for unknown platform/doc', async () => {
      await seedDocsIfEmpty(SEED_DOCS);
      expect(await getLatestTwoVersions('Uber', 'Unknown')).toBeNull();
    });

    test('returns null when only one version exists', async () => {
      // Seed only one version
      await seedDocsIfEmpty([SEED_DOCS[0]]);
      expect(await getLatestTwoVersions('Swiggy', 'Cancellation Policy')).toBeNull();
    });
  });

  describe('alerts', () => {
    test('addAlert stores and dedupes by pairKey', async () => {
      const rec1 = {
        id: 'a1',
        platform: 'Zomato',
        pairKey: 'Zomato|Incentive Policy',
        summary: 's',
      };
      const rec2 = {
        id: 'a2',
        platform: 'Zomato',
        pairKey: 'Zomato|Incentive Policy',
        summary: 's2',
      };

      let list = await addAlert(rec1);
      expect(list).toHaveLength(1);

      // Same pairKey → dedupe, not added
      list = await addAlert(rec2);
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe('a1');
    });

    test('addAlert allows different pairKeys', async () => {
      await addAlert({ id: 'a1', platform: 'Zomato', pairKey: 'Zomato|A', summary: 's' });
      await addAlert({ id: 'a2', platform: 'Swiggy', pairKey: 'Swiggy|B', summary: 's' });

      const list = await getAlerts();
      expect(list).toHaveLength(2);
      // Newest first
      expect(list[0].id).toBe('a2');
    });

    test('dismissAlert removes by id', async () => {
      await addAlert({ id: 'a1', pairKey: 'P|A', summary: 's' });
      await addAlert({ id: 'a2', pairKey: 'P|B', summary: 's' });
      await addAlert({ id: 'a3', pairKey: 'P|C', summary: 's' });

      let list = await dismissAlert('a2');
      expect(list.map(a => a.id)).toEqual(['a3', 'a1']);
    });

    test('getAlerts returns empty array when nothing stored', async () => {
      expect(await getAlerts()).toEqual([]);
    });
  });

  describe('clearAllPolicyRadarData', () => {
    test('removes both keys', async () => {
      await seedDocsIfEmpty(SEED_DOCS);
      await addAlert({ id: 'a1', pairKey: 'X|Y', summary: 's' });
      expect(storageMap['@gigapp_policy_docs']).toBeDefined();
      expect(storageMap['@gigapp_policy_alerts']).toBeDefined();

      await clearAllPolicyRadarData();
      expect(storageMap['@gigapp_policy_docs']).toBeUndefined();
      expect(storageMap['@gigapp_policy_alerts']).toBeUndefined();
    });
  });
});
