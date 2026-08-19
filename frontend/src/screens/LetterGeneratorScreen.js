import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { SHADOWS } from '../constants/theme';
import { getItems, COLLECTIONS } from '../local/database';
import { getLocalEvidence } from '../local/localStore';
import { generatePDF, sharePDF, buildLetterHtml, printLetterPdf } from '../utils/pdf';
import { chatComplete } from '../config/api';
import { sanitizeInput } from '../utils/sanitize';
import { layoutTransition } from '../utils/animations';
import { showAlert, confirmAsync } from '../utils/alert';
import PressableScale from '../components/ui/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const COL = {
  bg: '#090909',
  cardBg: '#131313',
  cardBorder: 'rgba(255, 255, 255, 0.06)',
  textPrimary: '#f5f5f5',
  textSecondary: '#8f8f95',
  orange: '#ff7a1a',
  green: '#2fd66b',
  red: '#ff4d5e',
  purple: '#8b6bf0',
  blue: '#3d8bff',
};

// --- prompts: two tones for two options ---
const PROMPT_FORMAL = `Draft a formal complaint/letter on behalf of a gig worker.
Use these facts only, in this order, do not invent additional facts.
Tone: formal, respectful, legalistic. No threats. No legal claims you cannot support from the facts given.
Keep it under 300 words. End with a clear requested action/resolution and a response deadline of 7 days.`;

const PROMPT_DIRECT = `Draft a direct, persuasive complaint/letter on behalf of a gig worker.
Use these facts only, in this order, do not invent additional facts.
Tone: firm, direct, assertive but respectful. No threats. No legal claims you cannot support from the facts given.
Keep it under 300 words. End with a clear requested action/resolution and a response deadline of 7 days.`;

const LETTER_TYPES = [
  {
    key: 'appeal',
    label: 'Account Suspension Appeal',
    desc: 'Appeal against unjust account suspension or deactivation.',
    color: COL.orange,
    icon: 'person-outline',
    iconBg: 'rgba(255, 122, 26, 0.14)',
  },
  {
    key: 'payment_dispute',
    label: 'Payment Dispute',
    desc: 'Raise a dispute for withheld or incorrect payments.',
    color: COL.green,
    icon: 'card-outline',
    iconBg: 'rgba(47, 214, 107, 0.14)',
  },
  {
    key: 'termination',
    label: 'Termination Complaint',
    desc: 'Report wrongful termination or unfair removal.',
    color: COL.red,
    icon: 'document-text-outline',
    iconBg: 'rgba(255, 77, 94, 0.14)',
  },
  {
    key: 'labour_complaint',
    label: 'Labour Department Complaint',
    desc: 'File a complaint with the Labour Department.',
    color: COL.purple,
    icon: 'business-outline',
    iconBg: 'rgba(139, 107, 240, 0.14)',
  },
  {
    key: 'custom',
    label: 'Custom Letter',
    desc: 'Draft a letter for any other legal requirement.',
    color: COL.blue,
    icon: 'create-outline',
    iconBg: 'rgba(61, 139, 255, 0.14)',
  },
];

const RECIPIENTS = {
  appeal: {
    swiggy: 'partner@swiggy.in',
    zomato: 'delivery-partner@zomato.com',
    uber: 'support@uber.com',
    default: '[Recipient email]',
  },
  payment_dispute: {
    swiggy: 'partner@swiggy.in',
    zomato: 'delivery-partner@zomato.com',
    uber: 'support@uber.com',
    default: '[Recipient email]',
  },
  termination: {
    swiggy: 'partner@swiggy.in',
    zomato: 'delivery-partner@zomato.com',
    uber: 'support@uber.com',
    default: '[Recipient email]',
  },
  labour_complaint: { default: 'District Labour Commissioner' },
  custom: { default: '[Recipient]' },
};

const FORM_META = {
  appeal: {
    title: 'Account Suspension Appeal',
    desc: 'Provide details about your suspended account to generate an appeal letter.',
  },
  payment_dispute: {
    title: 'Payment Dispute',
    desc: 'Describe the payment issue in detail to generate a dispute letter.',
  },
  termination: {
    title: 'Termination Complaint',
    desc: 'Provide details about your termination to generate a complaint letter.',
  },
  labour_complaint: {
    title: 'Labour Department Complaint',
    desc: 'Provide details about your workplace issue to file a complaint.',
  },
  custom: {
    title: 'Custom Letter',
    desc: 'Describe your situation to generate a custom legal letter.',
  },
};

const FORM_FIELDS = {
  appeal: [
    { key: 'platform', label: 'Platform / Account Name' },
    { key: 'accountId', label: 'Account ID / Registered Email' },
    { key: 'suspensionDate', label: 'Date of Suspension' },
    { key: 'suspensionReason', label: 'Reason Given for Suspension', multiline: true },
  ],
  payment_dispute: [
    { key: 'platform', label: 'Platform Name' },
    { key: 'disputedAmount', label: 'Disputed Amount' },
    { key: 'expectedPaymentDate', label: 'Expected Payment Date' },
    { key: 'workDescription', label: 'Description of Work Completed', multiline: true },
  ],
  termination: [
    { key: 'platform', label: 'Platform Name' },
    { key: 'terminationDate', label: 'Date of Termination' },
    { key: 'terminationReason', label: 'Reason Given for Termination', multiline: true },
    { key: 'tenure', label: 'Length of Association / Tenure' },
  ],
  labour_complaint: [
    { key: 'companyName', label: 'Company Name' },
    { key: 'companyAddress', label: 'Company Address (if known)' },
    { key: 'violationType', label: 'Type of Violation' },
    { key: 'issueDateRange', label: 'Date Range of Issue' },
    { key: 'otherWorkers', label: 'Are Other Workers Affected?' },
  ],
  custom: [
    { key: 'subject', label: 'Subject / Purpose of Letter' },
    { key: 'requestedAction', label: 'Requested Action / Resolution', multiline: true },
  ],
};

export default function LetterGeneratorScreen({ navigation, route }) {
  const [letterType, setLetterType] = useState(null);
  const [recipient, setRecipient] = useState('');
  const [facts, setFacts] = useState('');
  const [extraFields, setExtraFields] = useState({});
  const [editedText, setEditedText] = useState('');
  const [options, setOptions] = useState([]);
  const [genError, setGenError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const insets = useSafeAreaInsets();

  const prefillData = route.params || {};
  const setExtra = (key, value) => setExtraFields(prev => ({ ...prev, [key]: value }));

  // Consume prefill params once and clear them, so re-navigating here with
  // new params works even when this screen instance is reused. Multiple
  // sources are appended instead of overwriting each other.
  useEffect(() => {
    const p = route.params || {};
    const sections = [];
    if (p.documentAnalysis) sections.push(p.documentAnalysis);
    if (p.timelineEntries?.length) {
      sections.push(
        p.timelineEntries
          .map(e => `${new Date(e.timestamp).toLocaleDateString()}: ${e.auto_description}`)
          .join('\n')
      );
    }
    if (sections.length) {
      setFacts(prev => [...(prev?.trim() ? [prev] : []), ...sections].join('\n\n'));
      setStep(1);
    }
    if (p.evidenceIds?.length) {
      loadEvidence(p.evidenceIds);
    }
    if (sections.length || p.evidenceIds?.length) {
      navigation.setParams({
        documentAnalysis: null,
        timelineEntries: null,
        evidenceIds: null,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params]);

  const loadEvidence = async ids => {
    try {
      const localIds = ids.filter(id => id.startsWith('local_'));
      const remoteIds = ids.filter(id => !id.startsWith('local_'));

      const [remote, local] = await Promise.all([
        remoteIds.length ? getItems(COLLECTIONS.EVIDENCE) : Promise.resolve([]),
        localIds.length ? getLocalEvidence() : Promise.resolve([]),
      ]);

      const remoteById = new Map(remote.map(e => [e.id, e]));
      const localById = new Map(local.map(e => [e.id, e]));

      const selected = ids.map(id => remoteById.get(id) || localById.get(id)).filter(Boolean);

      const text = selected
        .map(
          e =>
            `${new Date(e.captured_at || e.created_at).toLocaleDateString()}: ${e.note || e.type || 'Evidence item'}`
        )
        .join('\n');
      setFacts(prev => [...(prev?.trim() ? [prev] : []), text].filter(Boolean).join('\n\n'));
      if (!text.trim()) {
        showAlert(
          'No Evidence Found',
          'Could not load the selected evidence items. Add notes to them first, or type your case details manually.'
        );
      }
    } catch (err) {
      showAlert('Error', err.message || 'Failed to load evidence');
    }
  };

  const buildUserMessage = () => {
    const sanitizedFacts = sanitizeInput(facts);
    const sanitizedRecipient = sanitizeInput(recipient);
    const platformInfo = prefillData.linkedPlatform
      ? `Platform: ${prefillData.linkedPlatform}. `
      : '';
    let extraText = '';
    const fields = FORM_FIELDS[letterType] || [];
    for (const field of fields) {
      const val = extraFields[field.key];
      if (val?.trim()) {
        extraText += `\n${field.label}: ${sanitizeInput(val)}`;
      }
    }
    return `Letter type: ${letterType}\n${platformInfo}Recipient: ${sanitizedRecipient}${extraText}\n\nFacts:\n${sanitizedFacts}`;
  };

  const selectType = type => {
    setLetterType(type);
    setExtraFields({});
    setOptions([]);
    setGenError(null);
    const platform = prefillData.linkedPlatform || null;
    const recipientMap = RECIPIENTS[type] || RECIPIENTS.custom;
    setRecipient(recipientMap[platform] || recipientMap.default);
    layoutTransition();
    setStep(2);
  };

  const generateLetter = async () => {
    if (!facts.trim()) return showAlert('Error', 'Please provide the facts/case details');
    const fields = FORM_FIELDS[letterType] || [];
    for (const field of fields) {
      if (!extraFields[field.key]?.trim()) {
        return showAlert('Error', `Please provide "${field.label}"`);
      }
    }
    const ok = await confirmAsync(
      'Generate Letter?',
      'This will send your case details to an AI service to draft 2 letter options. Continue?'
    );
    if (!ok) return;
    runGeneration();
  };

  const runGeneration = async () => {
    setLoading(true);
    setGenError(null);
    setOptions([]);
    try {
      const userMessage = buildUserMessage();

      const opts = [
        { key: 'formal', prompt: PROMPT_FORMAL, label: 'Option A — Formal', temperature: 0.3 },
        { key: 'direct', prompt: PROMPT_DIRECT, label: 'Option B — Direct', temperature: 0.9 },
      ];

      const results = await Promise.allSettled(
        opts.map(o =>
          chatComplete(
            [
              { role: 'system', content: o.prompt },
              { role: 'user', content: userMessage },
            ],
            { title: 'Gig Shield Letter Generator', temperature: o.temperature, maxTokens: 1024 }
          )
        )
      );

      const nextOptions = results
        .map((r, i) => {
          if (r.status === 'fulfilled' && r.value.success) {
            return { id: opts[i].key, label: opts[i].label, text: r.value.content };
          }
          return { id: opts[i].key, label: opts[i].label, text: null };
        })
        .filter(Boolean);

      const successCount = nextOptions.filter(o => o.text !== null).length;
      const failedCount = nextOptions.length - successCount;

      if (successCount === 0) {
        const firstErr = results.find(r => r.status === 'rejected');
        const errText =
          firstErr?.reason?.message ||
          (results[0]?.status === 'rejected' ? undefined : undefined) ||
          results[0]?.value?.error ||
          results[1]?.value?.error ||
          'No response from AI';
        setGenError(errText);
        setLoading(false);
        return;
      }

      setOptions(nextOptions);
      if (failedCount > 0) {
        setGenError(`One option couldn't be generated. You can retry it or pick the other.`);
      }
      layoutTransition();
      setStep(3);
    } catch (err) {
      setGenError('Network error: ' + err.message);
    }
    setLoading(false);
  };

  const retryOption = async optionId => {
    setGenError(null);
    setLoading(true);
    try {
      const userMessage = buildUserMessage();
      const opts = { formal: PROMPT_FORMAL, direct: PROMPT_DIRECT };
      const temps = { formal: 0.3, direct: 0.9 };
      const result = await chatComplete(
        [
          { role: 'system', content: opts[optionId] },
          { role: 'user', content: userMessage },
        ],
        { title: 'Gig Shield Letter Generator', temperature: temps[optionId], maxTokens: 1024 }
      );
      if (result.success) {
        setOptions(prev => prev.map(o => (o.id === optionId ? { ...o, text: result.content } : o)));
      } else {
        setGenError(`Retry failed for this option: ${result.error || 'No response'}`);
      }
    } catch (err) {
      setGenError('Retry failed: ' + err.message);
    }
    setLoading(false);
  };

  const [selectedOptionText, setSelectedOptionText] = useState('');

  const selectOption = option => {
    setEditedText(option.text);
    setSelectedOptionText(option.text);
    layoutTransition();
    setStep(4);
  };

  const copyToClipboard = async () => {
    await Clipboard.setStringAsync(editedText);
    showAlert('Copied', 'Letter copied to clipboard');
  };

  const downloadPDF = async () => {
    try {
      const letterOpts = {
        title: (FORM_META[letterType] || {}).title || 'Legal Letter',
        recipient,
      };
      if (Platform.OS === 'web') {
        await printLetterPdf(buildLetterHtml(editedText, letterOpts));
        return;
      }
      const uri = await generatePDF(editedText, letterOpts);
      await sharePDF(uri);
    } catch (err) {
      showAlert('Error', 'Failed to generate PDF');
    }
  };

  const regenerate = async () => {
    if (editedText.trim() && editedText !== selectedOptionText) {
      const ok = await confirmAsync(
        'Regenerate Letter?',
        'This will discard your edits and generate new options. Continue?',
        { destructive: true }
      );
      if (!ok) return;
    }
    setEditedText('');
    setSelectedOptionText('');
    layoutTransition();
    setStep(3);
    runGeneration();
  };

  const goToEditDetails = () => {
    layoutTransition();
    setStep(2);
  };

  const { width: SCREEN_W } = useWindowDimensions();
  const isLarge = SCREEN_W > 560;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COL.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { maxWidth: isLarge ? 560 : undefined, alignSelf: isLarge ? 'center' : undefined },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.header, { paddingTop: insets.top + 36 }]}>
          <PressableScale
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={22} color={COL.orange} />
          </PressableScale>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>
            <Text style={styles.titleWhite}>Report </Text>
            <Text style={styles.titleAccent}>Generator</Text>
          </Text>
          <Text style={styles.subtitle}>Create professional letters for your legal needs.</Text>
        </View>

        {/* ---------- STEP 1: SELECT TYPE ---------- */}
        {step === 1 && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Select Letter Type</Text>
              <Text style={styles.sectionDesc}>
                Choose the type of letter you want to generate.
              </Text>
            </View>
            <View style={styles.cardList}>
              {LETTER_TYPES.map(type => (
                <PressableScale
                  key={type.key}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    selectType(type.key);
                  }}
                  accessibilityLabel={`Letter type: ${type.label}`}
                  accessibilityRole="button"
                  accessibilityHint={`Selects ${type.label} as the letter type`}
                >
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.035)', 'rgba(255, 255, 255, 0.015)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={styles.card}
                  >
                    <View
                      style={[
                        styles.accentBar,
                        { backgroundColor: type.color, shadowColor: type.color },
                      ]}
                    />
                    <View style={[styles.iconBox, { backgroundColor: type.iconBg }]}>
                      <Ionicons name={type.icon} size={24} color={type.color} />
                    </View>
                    <View style={styles.cardText}>
                      <Text style={styles.cardLabel}>{type.label}</Text>
                      <Text style={styles.cardDesc}>{type.desc}</Text>
                    </View>
                    <View style={styles.chevronWrap}>
                      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M9 5l7 7-7 7"
                          stroke={type.color}
                          strokeWidth={2.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                  </LinearGradient>
                </PressableScale>
              ))}
            </View>
          </View>
        )}

        {/* ---------- STEP 2: FORM ---------- */}
        {step === 2 && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {(FORM_META[letterType] || {}).title || 'Letter Details'}
              </Text>
              <Text style={styles.sectionDesc}>
                {(FORM_META[letterType] || {}).desc || 'Enter the recipient and case details.'}
              </Text>
            </View>

            <Text style={styles.label}>Recipient</Text>
            <TextInput
              style={styles.input}
              value={recipient}
              onChangeText={setRecipient}
              placeholder="Enter recipient (e.g., Zomato Support)"
              placeholderTextColor={COL.textSecondary}
              accessibilityLabel="Recipient"
              accessibilityRole="text"
            />

            {(FORM_FIELDS[letterType] || []).map(field => (
              <View key={field.key}>
                <Text style={styles.label}>{field.label}</Text>
                <TextInput
                  style={field.multiline ? [styles.input, styles.textArea] : styles.input}
                  value={extraFields[field.key] || ''}
                  onChangeText={v => setExtra(field.key, v)}
                  multiline={!!field.multiline}
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                  placeholderTextColor={COL.textSecondary}
                  accessibilityLabel={field.label}
                  accessibilityRole="text"
                />
              </View>
            ))}

            <Text style={styles.label}>Case Facts / Details</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={facts}
              onChangeText={setFacts}
              multiline
              placeholder="Describe what happened, include dates and details..."
              placeholderTextColor={COL.textSecondary}
              accessibilityLabel="Case facts and details"
              accessibilityRole="text"
            />

            {genError ? (
              <View style={styles.genErrorBanner}>
                <Ionicons name="warning-outline" size={16} color={COL.red} />
                <Text style={styles.genErrorText}>{genError}</Text>
              </View>
            ) : null}

            <View style={styles.generateSection}>
              <PressableScale
                style={[styles.generateBtn, loading && styles.generateBtnDisabled]}
                onPress={generateLetter}
                disabled={loading}
                accessibilityLabel="Generate letter"
                accessibilityRole="button"
              >
                {loading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator color="#fff" size="small" />
                    <Text style={styles.loadingText}>Generating 2 options…</Text>
                  </View>
                ) : (
                  <Text style={styles.generateBtnText}>Generate Letter</Text>
                )}
              </PressableScale>
            </View>
          </View>
        )}

        {/* ---------- STEP 3: CHOOSE BETWEEN 2 OPTIONS ---------- */}
        {step === 3 && (
          <View>
            <PressableScale
              style={styles.editDetailsBtn}
              onPress={goToEditDetails}
              accessibilityLabel="Edit Details"
              accessibilityRole="button"
            >
              <Ionicons name="chevron-back" size={18} color={COL.orange} />
              <Text style={styles.editDetailsBtnText}>Edit Details</Text>
            </PressableScale>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Choose a Letter</Text>
              <Text style={styles.sectionDesc}>
                Pick the version that best fits your situation.
              </Text>
            </View>

            <View style={styles.disclaimer}>
              <Ionicons name="information-circle-outline" size={18} color={COL.orange} />
              <Text style={styles.disclaimerText}>
                AI-generated drafts. Review before sending. Not a substitute for legal advice.
              </Text>
            </View>

            {genError ? (
              <View style={styles.genErrorBanner}>
                <Ionicons name="warning-outline" size={16} color={COL.red} />
                <Text style={styles.genErrorText}>{genError}</Text>
              </View>
            ) : null}

            <View style={styles.optionsList}>
              {options.map(opt => (
                <View key={opt.id} style={styles.optionCard}>
                  <View style={styles.optionHeader}>
                    <Text style={styles.optionLabel}>{opt.label}</Text>
                    {opt.text ? (
                      <Ionicons name="checkmark-circle" size={18} color={COL.green} />
                    ) : (
                      <Ionicons name="close-circle-outline" size={18} color={COL.red} />
                    )}
                  </View>

                  {opt.text ? (
                    <Text style={styles.optionPreview} numberOfLines={4}>
                      {opt.text}
                    </Text>
                  ) : (
                    <View style={styles.failedRow}>
                      <Text style={styles.failedText}>Couldn't generate this option</Text>
                    </View>
                  )}

                  <View style={styles.optionActions}>
                    {opt.text ? (
                      <PressableScale
                        style={[styles.optionBtn, { backgroundColor: 'rgba(255,122,26,0.14)' }]}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          selectOption(opt);
                        }}
                        accessibilityLabel={`Use ${opt.label}`}
                        accessibilityRole="button"
                      >
                        <Ionicons name="checkmark-outline" size={16} color={COL.orange} />
                        <Text style={[styles.optionBtnText, { color: COL.orange }]}>
                          Use this letter
                        </Text>
                      </PressableScale>
                    ) : (
                      <PressableScale
                        style={[styles.optionBtn, { backgroundColor: 'rgba(255,255,255,0.06)' }]}
                        onPress={() => retryOption(opt.id)}
                        disabled={loading}
                        accessibilityLabel={`Retry ${opt.label}`}
                        accessibilityRole="button"
                      >
                        {loading ? (
                          <ActivityIndicator size="small" color={COL.textSecondary} />
                        ) : (
                          <>
                            <Ionicons name="refresh-outline" size={16} color={COL.textSecondary} />
                            <Text style={[styles.optionBtnText, { color: COL.textSecondary }]}>
                              Retry
                            </Text>
                          </>
                        )}
                      </PressableScale>
                    )}
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.generateSection}>
              <PressableScale
                style={[styles.generateBtn, loading && styles.generateBtnDisabled]}
                onPress={() => {
                  runGeneration();
                }}
                disabled={loading}
                accessibilityLabel="Regenerate all options"
                accessibilityRole="button"
              >
                {loading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator color="#fff" size="small" />
                    <Text style={styles.loadingText}>Regenerating…</Text>
                  </View>
                ) : (
                  <Text style={styles.generateBtnText}>Regenerate Options</Text>
                )}
              </PressableScale>
            </View>
          </View>
        )}

        {/* ---------- STEP 4: SELECTED LETTER + ACTIONS ---------- */}
        {step === 4 && (
          <View>
            <PressableScale
              style={styles.editDetailsBtn}
              onPress={() => {
                layoutTransition();
                setStep(3);
              }}
              accessibilityLabel="Back to options"
              accessibilityRole="button"
            >
              <Ionicons name="chevron-back" size={18} color={COL.orange} />
              <Text style={styles.editDetailsBtnText}>Back to options</Text>
            </PressableScale>

            <PressableScale
              style={styles.editDetailsBtn}
              onPress={goToEditDetails}
              accessibilityLabel="Edit Details"
              accessibilityRole="button"
            >
              <Ionicons name="chevron-back" size={18} color={COL.orange} />
              <Text style={styles.editDetailsBtnText}>Edit Details</Text>
            </PressableScale>

            <View style={styles.disclaimer}>
              <Ionicons name="information-circle-outline" size={18} color={COL.orange} />
              <Text style={styles.disclaimerText}>
                AI-generated draft. Review before sending. Not a substitute for legal advice.
              </Text>
            </View>

            <Text style={styles.label}>Letter to: {recipient}</Text>

            <View style={styles.letterCard}>
              <TextInput
                style={styles.letterInput}
                value={editedText}
                onChangeText={setEditedText}
                multiline
                placeholderTextColor={COL.textSecondary}
                accessibilityLabel="Letter text"
                accessibilityRole="text"
              />
            </View>

            <View style={styles.actionsSection}>
              <PressableScale
                style={[styles.actionBtn, { backgroundColor: 'rgba(255,122,26,0.14)' }]}
                onPress={regenerate}
                accessibilityLabel="Regenerate letters"
                accessibilityRole="button"
              >
                <Ionicons name="refresh-outline" size={18} color={COL.orange} />
                <Text style={[styles.actionBtnText, { color: COL.orange }]}>Regenerate</Text>
              </PressableScale>

              <PressableScale
                style={[styles.actionBtn, { backgroundColor: 'rgba(47,214,107,0.14)' }]}
                onPress={copyToClipboard}
                accessibilityLabel="Copy to clipboard"
                accessibilityRole="button"
              >
                <Ionicons name="copy-outline" size={18} color={COL.green} />
                <Text style={[styles.actionBtnText, { color: COL.green }]}>Copy to Clipboard</Text>
              </PressableScale>

              <PressableScale
                style={[styles.actionBtn, { backgroundColor: 'rgba(61,139,255,0.14)' }]}
                onPress={downloadPDF}
                accessibilityLabel="Download PDF"
                accessibilityRole="button"
              >
                <Ionicons name="download-outline" size={18} color={COL.blue} />
                <Text style={[styles.actionBtnText, { color: COL.blue }]}>Download PDF</Text>
              </PressableScale>
            </View>
          </View>
        )}

        <View style={styles.footerDisclaimer}>
          <Ionicons name="shield-checkmark-outline" size={16} color={COL.textSecondary} />
          <Text style={styles.footerText}>
            This is Legal Advice, check the app's policy page or talk to a lawyer
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 60,
    width: '100%',
  },
  header: {
    paddingBottom: 28,
  },
  backBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: COL.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    alignItems: 'center',
    marginBottom: 34,
  },
  title: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 42,
    marginBottom: 10,
  },
  titleWhite: {
    color: '#ffffff',
  },
  titleAccent: {
    color: COL.orange,
  },
  subtitle: {
    color: COL.textSecondary,
    fontSize: 16,
    fontWeight: '400',
    textAlign: 'center',
  },
  sectionHeader: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: COL.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  sectionDesc: {
    fontSize: 15.5,
    color: COL.textSecondary,
    fontWeight: '400',
  },
  cardList: {
    gap: 12,
  },
  card: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COL.cardBorder,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    padding: 14,
    paddingLeft: 18,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 3.5,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 10,
    elevation: 4,
  },
  iconBox: {
    flexShrink: 0,
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronWrap: {
    flexShrink: 0,
    width: 20,
    height: 20,
  },
  cardText: {
    flex: 1,
    minWidth: 0,
  },
  cardLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    color: COL.textSecondary,
    lineHeight: 17,
  },
  label: {
    color: COL.textSecondary,
    fontSize: 13,
    marginTop: 16,
    marginBottom: 6,
    fontWeight: '500',
  },
  input: {
    backgroundColor: COL.cardBg,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COL.textPrimary,
    fontSize: 15,
    borderWidth: 1,
    borderColor: COL.cardBorder,
  },
  textArea: {
    minHeight: 150,
    textAlignVertical: 'top',
  },
  generateSection: {
    marginTop: 24,
  },
  generateBtn: {
    backgroundColor: COL.orange,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateBtnDisabled: {
    opacity: 0.6,
  },
  generateBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  genErrorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255, 77, 94, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 77, 94, 0.2)',
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
  },
  genErrorText: {
    flex: 1,
    fontSize: 13,
    color: COL.red,
    lineHeight: 18,
  },
  editDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingVertical: 6,
  },
  editDetailsBtnText: {
    color: COL.orange,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COL.cardBg,
    borderWidth: 1,
    borderColor: COL.cardBorder,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    color: COL.textSecondary,
    lineHeight: 18,
  },
  optionsList: {
    gap: 14,
  },
  optionCard: {
    backgroundColor: COL.cardBg,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COL.cardBorder,
    ...SHADOWS.md,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  optionLabel: {
    color: COL.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  optionPreview: {
    color: COL.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 14,
  },
  failedRow: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  failedText: {
    color: COL.red,
    fontSize: 13,
    marginBottom: 14,
  },
  optionActions: {
    flexDirection: 'row',
    gap: 10,
  },
  optionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 12,
  },
  optionBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  letterCard: {
    backgroundColor: COL.cardBg,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COL.cardBorder,
    ...SHADOWS.md,
  },
  letterInput: {
    color: COL.textPrimary,
    fontSize: 15,
    lineHeight: 22,
    minHeight: 300,
    textAlignVertical: 'top',
  },
  actionsSection: {
    marginTop: 20,
    gap: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 14,
    marginHorizontal: 0,
  },
  actionBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  footerDisclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 36,
    paddingHorizontal: 4,
  },
  footerText: {
    flex: 1,
    fontSize: 12,
    color: COL.textSecondary,
    lineHeight: 17,
  },
});
