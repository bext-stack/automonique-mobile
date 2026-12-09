// SPDX-License-Identifier: Elastic-2.0

import {
  decodeShareAnswerReceipt,
  encodeShareAnswerRequest,
  type InteractiveShareRecord,
  type MetricTone,
  type ReviewWidget,
  type ShareAnswerReceipt,
  type ShareAnswerRequest,
  type WidgetAnswer,
} from '@automonique/sdk';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useLanguage } from '@/i18n/language';
import { usePalette, type Palette } from '@/theme/palette';

export interface InteractiveShareCardProps {
  readonly share: InteractiveShareRecord;
  readonly idempotencyKey: string;
  readonly onSubmitAnswer: (
    payload: Record<string, unknown>,
    request: ShareAnswerRequest,
  ) => Promise<unknown>;
  readonly onOpenDiff?: (
    path: string,
    baseSha: string,
    headSha: string,
  ) => void;
}

function toneColor(tone: MetricTone, palette: Palette): string {
  switch (tone) {
    case 'positive':
      return palette.success;
    case 'warning':
      return palette.warning;
    case 'negative':
      return palette.danger;
    default:
      return palette.text;
  }
}

export function InteractiveShareCard({
  share,
  idempotencyKey,
  onSubmitAnswer,
  onOpenDiff,
}: InteractiveShareCardProps) {
  const { t } = useLanguage();
  const palette = usePalette();
  const [answers, setAnswers] = useState<Record<string, WidgetAnswer>>({});
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ShareAnswerReceipt | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const requiredWidgetIds = share.widgets
    .filter(
      (w): w is Extract<ReviewWidget, { id: string }> =>
        w.widget === 'yes_no' ||
        w.widget === 'single_select' ||
        w.widget === 'multi_select',
    )
    .map((w) => w.id);

  const canSubmit =
    !submitting &&
    receipt === null &&
    requiredWidgetIds.every((id) => {
      const answer = answers[id];
      if (!answer) return false;
      if (answer.type === 'multi_select') return answer.options.length > 0;
      return true;
    });

  function setYesNo(widgetId: string, choice: boolean) {
    setAnswers((prev) => ({
      ...prev,
      [widgetId]: { type: 'yes_no', choice },
    }));
  }

  function setSingleSelect(widgetId: string, option: string) {
    setAnswers((prev) => ({
      ...prev,
      [widgetId]: { type: 'single_select', option },
    }));
  }

  function toggleMultiSelect(widgetId: string, option: string) {
    setAnswers((prev) => {
      const existing = prev[widgetId];
      const current =
        existing && existing.type === 'multi_select'
          ? [...existing.options]
          : [];
      const next = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];
      return {
        ...prev,
        [widgetId]: { type: 'multi_select', options: next },
      };
    });
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setErrorText(null);
    try {
      const trimmedNote = note.trim();
      const request: ShareAnswerRequest = {
        share_id: share.share_id,
        expected_content_sha256: share.content_sha256,
        idempotency_key: idempotencyKey,
        answers,
        ...(trimmedNote.length > 0 ? { note: trimmedNote } : {}),
      };
      const encoded = encodeShareAnswerRequest(request);
      const rawReceipt = await onSubmitAnswer(encoded, request);
      const verified = decodeShareAnswerReceipt(rawReceipt, request);
      setReceipt(verified);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : t('Share submission failed'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View
      accessibilityRole="summary"
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.text }]}
        >
          {share.title}
        </Text>
        <Text style={[styles.badge, { color: palette.accent }]}>
          {share.kind}
        </Text>
      </View>

      {share.body_markdown.trim().length > 0 && (
        <Text style={[styles.body, { color: palette.textMuted }]}>
          {share.body_markdown}
        </Text>
      )}

      {share.widgets.map((widget, idx) => {
        if (widget.widget === 'metric_grid') {
          return (
            <View
              key={`metrics-${idx}`}
              style={[
                styles.metricGrid,
                {
                  borderColor: palette.border,
                  backgroundColor: palette.surfaceMuted,
                },
              ]}
            >
              {widget.metrics.map((item) => (
                <View key={item.label} style={styles.metricCell}>
                  <Text
                    style={[styles.metricLabel, { color: palette.textMuted }]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      styles.metricValue,
                      { color: toneColor(item.tone, palette) },
                    ]}
                  >
                    {item.value}
                  </Text>
                  {item.delta ? (
                    <Text
                      style={[styles.metricDelta, { color: palette.textMuted }]}
                    >
                      {item.delta}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          );
        }

        if (widget.widget === 'yes_no') {
          const current = answers[widget.id];
          const chosen =
            current && current.type === 'yes_no' ? current.choice : null;
          return (
            <View key={widget.id} style={styles.widgetBlock}>
              <Text style={[styles.prompt, { color: palette.text }]}>
                {widget.prompt}
              </Text>
              <View accessibilityRole="radiogroup" style={styles.choiceRow}>
                {[
                  { label: widget.yes_label, value: true },
                  { label: widget.no_label, value: false },
                ].map((opt) => {
                  const selected = chosen === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      disabled={receipt !== null}
                      onPress={() => setYesNo(widget.id, opt.value)}
                      style={[
                        styles.choiceButton,
                        {
                          backgroundColor: selected
                            ? palette.accent
                            : palette.surfaceMuted,
                          borderColor: selected
                            ? palette.accent
                            : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? palette.accentText : palette.text,
                          fontWeight: '700',
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        }

        if (widget.widget === 'single_select') {
          const current = answers[widget.id];
          const selectedOption =
            current && current.type === 'single_select' ? current.option : null;
          return (
            <View key={widget.id} style={styles.widgetBlock}>
              <Text style={[styles.prompt, { color: palette.text }]}>
                {widget.prompt}
              </Text>
              <View accessibilityRole="radiogroup" style={styles.choiceRow}>
                {widget.options.map((option) => {
                  const selected = selectedOption === option;
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      disabled={receipt !== null}
                      onPress={() => setSingleSelect(widget.id, option)}
                      style={[
                        styles.choiceButton,
                        {
                          backgroundColor: selected
                            ? palette.accent
                            : palette.surfaceMuted,
                          borderColor: selected
                            ? palette.accent
                            : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? palette.accentText : palette.text,
                          fontWeight: '700',
                        }}
                      >
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        }

        if (widget.widget === 'multi_select') {
          const current = answers[widget.id];
          const chosen =
            current && current.type === 'multi_select' ? current.options : [];
          return (
            <View key={widget.id} style={styles.widgetBlock}>
              <Text style={[styles.prompt, { color: palette.text }]}>
                {widget.prompt}
              </Text>
              <View style={styles.choiceRow}>
                {widget.options.map((option) => {
                  const checked = chosen.includes(option);
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      disabled={receipt !== null}
                      onPress={() => toggleMultiSelect(widget.id, option)}
                      style={[
                        styles.choiceButton,
                        {
                          backgroundColor: checked
                            ? palette.accent
                            : palette.surfaceMuted,
                          borderColor: checked
                            ? palette.accent
                            : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: checked ? palette.accentText : palette.text,
                          fontWeight: '700',
                        }}
                      >
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        }

        return (
          <Pressable
            key={widget.id}
            accessibilityRole="button"
            disabled={!onOpenDiff}
            onPress={() =>
              onOpenDiff?.(widget.path, widget.base_sha, widget.head_sha)
            }
            style={[
              styles.diffCard,
              {
                borderColor: palette.border,
                backgroundColor: palette.surfaceMuted,
              },
            ]}
          >
            <Text style={[styles.diffPath, { color: palette.text }]}>
              {widget.path}
            </Text>
            <Text style={[styles.meta, { color: palette.textMuted }]}>
              {widget.base_sha.slice(0, 8)} → {widget.head_sha.slice(0, 8)}
            </Text>
          </Pressable>
        );
      })}

      {requiredWidgetIds.length > 0 && receipt === null && (
        <View style={styles.footer}>
          <TextInput
            accessibilityLabel={t('Optional review note')}
            editable={!submitting}
            onChangeText={setNote}
            placeholder={t('Optional review note')}
            placeholderTextColor={palette.textMuted}
            style={[
              styles.noteInput,
              {
                color: palette.text,
                borderColor: palette.border,
                backgroundColor: palette.background,
              },
            ]}
            value={note}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
            disabled={!canSubmit}
            onPress={() => {
              void handleSubmit();
            }}
            style={[
              styles.submitButton,
              {
                backgroundColor: canSubmit
                  ? palette.accent
                  : palette.surfaceMuted,
              },
            ]}
          >
            <Text
              style={{
                color: canSubmit ? palette.accentText : palette.textMuted,
                fontWeight: '800',
              }}
            >
              {submitting ? t('Submitting…') : t('Submit decision')}
            </Text>
          </Pressable>
        </View>
      )}

      {errorText !== null && (
        <Text
          accessibilityRole="alert"
          style={[styles.error, { color: palette.danger }]}
        >
          {errorText}
        </Text>
      )}

      {receipt !== null && (
        <View
          style={[
            styles.receiptBanner,
            {
              borderColor: palette.success,
              backgroundColor: palette.surfaceMuted,
            },
          ]}
        >
          <Text style={[styles.receiptTitle, { color: palette.success }]}>
            {receipt.replayed
              ? t('Decision already recorded')
              : t('Decision recorded')}
          </Text>
          <Text style={[styles.meta, { color: palette.textMuted }]}>
            sha256:{receipt.content_sha256.slice(0, 12)} · {receipt.actor_id}
          </Text>
        </View>
      )}

      <Text style={[styles.meta, { color: palette.textMuted }]}>
        {share.origin_node_id} · sha256:{share.content_sha256.slice(0, 12)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontSize: 16, fontWeight: '800', flex: 1 },
  badge: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  body: { fontSize: 13, lineHeight: 19 },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 12,
  },
  metricCell: { minWidth: 96, gap: 2 },
  metricLabel: { fontSize: 11, fontWeight: '600' },
  metricValue: { fontSize: 16, fontWeight: '800' },
  metricDelta: { fontSize: 11 },
  widgetBlock: { gap: 8 },
  prompt: { fontSize: 14, fontWeight: '700' },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  diffCard: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 2 },
  diffPath: { fontSize: 13, fontWeight: '700' },
  footer: { gap: 8 },
  noteInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  submitButton: {
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  receiptBanner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  receiptTitle: { fontSize: 13, fontWeight: '800' },
  error: { fontSize: 12, fontWeight: '700' },
  meta: { fontSize: 11 },
});
