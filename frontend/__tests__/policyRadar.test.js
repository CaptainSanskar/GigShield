/**
 * Policy Radar LLM orchestration: detectPolicyChange, buildAdvisorQuestion,
 * formatChangeBrief, parseJsonLoose — with a mocked chatComplete.
 */
jest.mock('../src/config/api.js', () => ({
  chatComplete: jest.fn(),
}));

const { chatComplete } = require('../src/config/api.js');
const {
  parseJsonLoose,
  detectPolicyChange,
  buildAdvisorQuestion,
  formatChangeBrief,
} = require('../src/policy/policyRadar.js');

function jsonReply(obj) {
  return { success: true, content: JSON.stringify(obj) };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('parseJsonLoose', () => {
  test('parses plain JSON', () => {
    expect(parseJsonLoose('{"a":1}')).toEqual({ a: 1 });
  });

  test('parses JSON inside markdown fences and prose', () => {
    expect(parseJsonLoose('```json\n{"a": 2}\n```')).toEqual({ a: 2 });
    expect(parseJsonLoose('Here you go: {"a": 3} — hope it helps')).toEqual({ a: 3 });
  });

  test('returns null for non-JSON', () => {
    expect(parseJsonLoose('no json here')).toBeNull();
  });
});

describe('detectPolicyChange', () => {
  const OLD = 'Line 1\nLine 2\nLine 3';
  const NEW = 'Line 1\nLine 2 changed\nLine 3';

  const RELEVANT_REPLY = {
    worker_relevant: true,
    category: 'pay',
    severity: 'high',
    summary: 'The weekly incentive was reduced from ₹1,200 to ₹800.',
    suggested_action: 'Review the updated incentive thresholds and plan accordingly.',
  };

  const IRRELEVANT_REPLY = {
    worker_relevant: false,
    category: 'other',
    severity: 'low',
    summary: 'Only formatting and typo fixes — no rule changed.',
    suggested_action: null,
  };

  test('identical texts → null, zero LLM calls', async () => {
    const result = await detectPolicyChange(OLD, OLD, 'Zomato', 'Incentive Policy');
    expect(result).toBeNull();
    expect(chatComplete).not.toHaveBeenCalled();
  });

  test('changed texts → calls chatComplete with the real diff in the prompt', async () => {
    chatComplete.mockResolvedValueOnce(jsonReply(RELEVANT_REPLY));

    await detectPolicyChange(OLD, NEW, 'Zomato', 'Incentive Policy');

    expect(chatComplete).toHaveBeenCalledTimes(1);
    const callArgs = chatComplete.mock.calls[0];
    const userMsg = callArgs[0].find(m => m.role === 'user').content;
    expect(userMsg).toContain('Zomato');
    expect(userMsg).toContain('Incentive Policy');
    expect(userMsg).toContain('UNIFIED DIFF');
    expect(userMsg).toContain('-Line 2');
    expect(userMsg).toContain('+Line 2 changed');
    expect(userMsg).not.toContain('[object Object]');
    const systemMsg = callArgs[0].find(m => m.role === 'system').content;
    expect(systemMsg).toContain('Policy Radar module inside GigShield AI');
  });

  test('worker_relevant=true returns alert record with correct fields', async () => {
    chatComplete.mockResolvedValueOnce(jsonReply(RELEVANT_REPLY));

    const result = await detectPolicyChange(OLD, NEW, 'Zomato', 'Incentive Policy');

    expect(result).not.toBeNull();
    expect(result.worker_relevant).toBe(true);
    expect(result.platform).toBe('Zomato');
    expect(result.doc_name).toBe('Incentive Policy');
    expect(result.category).toBe('pay');
    expect(result.severity).toBe('high');
    expect(result.summary).toContain('₹1,200');
    expect(result.suggested_action).toContain('updated incentive thresholds');
    expect(result.pairKey).toBe('Zomato|Incentive Policy');
    expect(result.detected_at).toBeDefined();
    expect(result.diff).toContain('-Line 2');
  });

  test('worker_relevant=false returns the record with summary (per spec)', async () => {
    chatComplete.mockResolvedValueOnce(jsonReply(IRRELEVANT_REPLY));

    const result = await detectPolicyChange(OLD, NEW, 'Zomato', 'Terms');

    expect(result).not.toBeNull();
    expect(result.worker_relevant).toBe(false);
    expect(result.category).toBe('other');
    expect(result.severity).toBe('low');
    expect(result.summary).toContain('formatting');
    expect(result.suggested_action).toBeNull();
  });

  test('missing summary/action fall back to safe defaults', async () => {
    chatComplete.mockResolvedValueOnce(
      jsonReply({ worker_relevant: true, category: 'cancellation', severity: 'medium' })
    );

    const result = await detectPolicyChange(OLD, NEW, 'Swiggy', 'Cancellation Policy');

    expect(result.category).toBe('cancellation');
    expect(result.severity).toBe('medium');
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.suggested_action).toBeNull();
  });

  test('non-JSON reply throws', async () => {
    chatComplete.mockResolvedValueOnce({ success: true, content: 'Sorry, I cannot help.' });

    await expect(detectPolicyChange(OLD, NEW, 'Zomato', 'Terms')).rejects.toThrow('unreadable');
  });

  test('LLM failure throws the original error', async () => {
    chatComplete.mockResolvedValueOnce({ success: false, error: 'AI busy', retryable: false });

    await expect(detectPolicyChange(OLD, NEW, 'Zomato', 'Terms')).rejects.toThrow('AI busy');
  });

  test('retryable failure retries once then throws', async () => {
    jest.useFakeTimers();
    try {
      chatComplete
        .mockResolvedValueOnce({ success: false, error: 'rate limited', retryable: true })
        .mockResolvedValueOnce({ success: false, error: 'still rate limited', retryable: false });

      const promise = detectPolicyChange(OLD, NEW, 'Zomato', 'Terms');
      const assertion = expect(promise).rejects.toThrow('still rate limited');
      await jest.advanceTimersByTimeAsync(6000);
      await assertion;
      expect(chatComplete).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('buildAdvisorQuestion', () => {
  test('produces the expected question string', () => {
    const record = {
      platform: 'Swiggy',
      doc_name: 'Cancellation Policy',
      summary: 'Late cancellation fee increased from ₹20 to ₹50.',
    };
    const q = buildAdvisorQuestion(record);
    expect(q).toBe(
      'Swiggy changed its Cancellation Policy: Late cancellation fee increased from ₹20 to ₹50. — how does this affect me and what should I do?'
    );
  });
});

describe('formatChangeBrief', () => {
  test('contains summary, category, severity, action, and diff', () => {
    const record = {
      platform: 'Zomato',
      doc_name: 'Incentive Policy',
      category: 'pay',
      severity: 'high',
      summary: 'Incentive reduced.',
      suggested_action: 'Review thresholds.',
      diff: '- old\n+ new',
      detected_at: '2025-06-15T00:00:00.000Z',
    };
    const brief = formatChangeBrief(record);
    expect(brief).toContain('Zomato');
    expect(brief).toContain('pay');
    expect(brief).toContain('high');
    expect(brief).toContain('Incentive reduced.');
    expect(brief).toContain('Review thresholds.');
    expect(brief).toContain('- old');
  });

  test('omits the action block when suggested_action is null', () => {
    const record = {
      platform: 'Uber',
      doc_name: 'Fee Terms',
      category: 'pay',
      severity: 'low',
      summary: 'Cosmetic only.',
      suggested_action: null,
      diff: '- x\n+ y',
      detected_at: '2025-06-15T00:00:00.000Z',
    };
    const brief = formatChangeBrief(record);
    expect(brief).not.toContain('Suggested action');
    expect(brief).not.toContain('null');
    expect(brief).toContain('- x');
  });
});
