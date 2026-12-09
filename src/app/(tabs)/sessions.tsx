// SPDX-License-Identifier: Elastic-2.0

import { useLanguage } from '@/i18n/language';

import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { SessionCard } from '@/components/session-card';
import { SessionSearchPanel } from '@/components/session-search-panel';
import type { SessionSummary } from '@/core/types';
import { useMobile } from '@/providers/mobile-provider';
import { usePalette } from '@/theme/palette';

type SessionFilter = 'all' | 'active' | 'waiting' | 'completed';

function matchesFilter(
  session: SessionSummary,
  filter: SessionFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'completed') {
    return session.state === 'completed' || session.state === 'lost';
  }
  return session.state === filter;
}

function matchesQuery(session: SessionSummary, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length === 0) return true;
  return (
    session.title.toLowerCase().includes(trimmed) ||
    session.target.coordinate.id.toLowerCase().includes(trimmed) ||
    session.state.toLowerCase().includes(trimmed)
  );
}

export default function SessionsScreen() {
  const { t } = useLanguage();

  const { snapshot } = useMobile();
  const palette = usePalette();
  const [filter, setFilter] = useState<SessionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const filtered = snapshot.sessions.filter(
    (session) =>
      matchesFilter(session, filter) && matchesQuery(session, searchQuery),
  );

  return (
    <Screen>
      <View style={styles.heading}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.text }]}
        >
          {t('Sessions')}
        </Text>
        <Text style={[styles.subtitle, { color: palette.textMuted }]}>
          {snapshot.sessions.length} {' ' + t('authorized ·') + ' '}
          {filtered.length} {' ' + t('shown')}
        </Text>
      </View>

      <Link href="/task" asChild>
        <Pressable
          accessibilityRole="button"
          style={StyleSheet.flatten([
            styles.filter,
            { backgroundColor: palette.accent },
          ])}
        >
          <Text style={{ color: palette.accentText, fontWeight: '800' }}>
            {t('Run a task')}
          </Text>
        </Pressable>
      </Link>
      <SessionSearchPanel onQueryChange={setSearchQuery} query={searchQuery} />

      <View accessibilityRole="tablist" style={styles.filters}>
        {(['all', 'active', 'waiting', 'completed'] as const).map((value) => (
          <Pressable
            key={t(value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === value }}
            onPress={() => setFilter(value)}
            style={[
              styles.filter,
              {
                backgroundColor:
                  filter === value ? palette.accent : palette.surface,
                borderColor: filter === value ? palette.accent : palette.border,
              },
            ]}
          >
            <Text
              style={{
                color:
                  filter === value ? palette.accentText : palette.textMuted,
                fontSize: 12,
                fontWeight: '800',
                textTransform: 'capitalize',
              }}
            >
              {t(value)}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.list}>
        {filtered.map((session) => (
          <SessionCard key={session.target.coordinate.id} session={session} />
        ))}
        {filtered.length === 0 && (
          <View
            style={[
              styles.empty,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {t('No') + ' '}
              {filter === 'all' ? '' : `${t(filter)} `}
              {t('sessions')}
            </Text>
            <Text style={[styles.subtitle, { color: palette.textMuted }]}>
              {t(
                'The server only returns sessions authorized for this device.',
              )}
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 3 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800' },
  subtitle: { fontSize: 13, lineHeight: 19 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: {
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: 12 },
  empty: { borderWidth: 1, borderRadius: 18, padding: 18, gap: 6 },
  emptyTitle: { fontSize: 17, fontWeight: '800' },
});
