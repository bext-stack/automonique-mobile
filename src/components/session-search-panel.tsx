// SPDX-License-Identifier: Elastic-2.0

import {
  decodeSessionSearchResponse,
  type SessionSearchHit,
} from '@automonique/sdk';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useLanguage } from '@/i18n/language';
import { usePalette } from '@/theme/palette';

export interface SessionSearchPanelProps {
  readonly query: string;
  readonly onQueryChange: (next: string) => void;
  readonly onRemoteSearch?: (query: string) => Promise<unknown>;
  readonly onSelectSession?: (sessionId: string) => void;
}

export function SessionSearchPanel({
  query,
  onQueryChange,
  onRemoteSearch,
  onSelectSession,
}: SessionSearchPanelProps) {
  const { t } = useLanguage();
  const palette = usePalette();
  const [searching, setSearching] = useState(false);
  const [remoteHits, setRemoteHits] = useState<readonly SessionSearchHit[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  async function runRemoteSearch() {
    if (!onRemoteSearch) return;
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      setRemoteHits([]);
      setHasSearched(false);
      setSearchError(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const raw = await onRemoteSearch(trimmed);
      const decoded = decodeSessionSearchResponse(raw);
      setRemoteHits(decoded);
      setHasSearched(true);
    } catch (err) {
      setRemoteHits([]);
      setHasSearched(true);
      setSearchError(err instanceof Error ? err.message : t('Search failed'));
    } finally {
      setSearching(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={t('Search sessions')}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={onQueryChange}
          onSubmitEditing={() => {
            void runRemoteSearch();
          }}
          placeholder={t('Search sessions, transcripts, or tasks')}
          placeholderTextColor={palette.textMuted}
          returnKeyType="search"
          style={[
            styles.input,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.text,
            },
          ]}
          value={query}
        />
        {onRemoteSearch ? (
          <Pressable
            accessibilityRole="button"
            disabled={searching || query.trim().length === 0}
            onPress={() => {
              void runRemoteSearch();
            }}
            style={[
              styles.searchButton,
              {
                backgroundColor:
                  query.trim().length > 0
                    ? palette.accent
                    : palette.surfaceMuted,
              },
            ]}
          >
            <Text
              style={{
                color:
                  query.trim().length > 0
                    ? palette.accentText
                    : palette.textMuted,
                fontSize: 12,
                fontWeight: '800',
              }}
            >
              {searching ? t('Searching…') : t('Search')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {searchError !== null ? (
        <Text
          accessibilityRole="alert"
          style={[styles.error, { color: palette.danger }]}
        >
          {searchError}
        </Text>
      ) : null}

      {hasSearched && searchError === null && remoteHits.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textMuted }]}>
          {t('No matching transcript hits')}
        </Text>
      ) : null}

      {remoteHits.length > 0 ? (
        <View style={styles.hitsList}>
          {remoteHits.map((hit) => (
            <Pressable
              key={hit.doc_id}
              accessibilityRole="button"
              onPress={() => onSelectSession?.(hit.session_id)}
              style={[
                styles.hitCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={styles.hitHeader}>
                <Text
                  numberOfLines={1}
                  style={[styles.hitTitle, { color: palette.text }]}
                >
                  {hit.title || hit.session_id}
                </Text>
                <Text style={[styles.hitKind, { color: palette.accent }]}>
                  {hit.kind}
                </Text>
              </View>
              <Text
                numberOfLines={2}
                style={[styles.hitSnippet, { color: palette.textMuted }]}
              >
                {hit.snippet}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  searchButton: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  error: { fontSize: 12, fontWeight: '700' },
  empty: { fontSize: 12 },
  hitsList: { gap: 8 },
  hitCard: { borderWidth: 1, borderRadius: 12, padding: 11, gap: 4 },
  hitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  hitTitle: { fontSize: 13, fontWeight: '700', flex: 1 },
  hitKind: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  hitSnippet: { fontSize: 12, lineHeight: 17 },
});
