// SPDX-License-Identifier: Elastic-2.0

import { SESSION_SEARCH_SCHEMA } from '@automonique/sdk';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { SessionSearchPanel } from './session-search-panel';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn() },
}));

test('decodes FTS5 search hits fail-closed and opens selected session', async () => {
  const onSelectSession = jest.fn();
  const onRemoteSearch = jest.fn(async () => ({
    schema: SESSION_SEARCH_SCHEMA,
    hits: [
      {
        doc_id: 'pty:sess-42:1',
        session_id: 'sess-42',
        kind: 'turn',
        title: 'codex session sess-42',
        snippet: 'Verified [migration] rollback plan',
        created_at_ms: 5000,
      },
    ],
  }));

  const view = await render(
    <SessionSearchPanel
      onQueryChange={() => {}}
      onRemoteSearch={onRemoteSearch}
      onSelectSession={onSelectSession}
      query="migration"
    />,
  );

  await fireEvent.press(view.getByText('Search'));

  await waitFor(() => {
    expect(view.getByText('codex session sess-42')).toBeVisible();
  });
  expect(view.getByText('Verified [migration] rollback plan')).toBeVisible();
  await fireEvent.press(view.getByText('codex session sess-42'));
  expect(onSelectSession).toHaveBeenCalledWith('sess-42');
});

test('refuses malformed FTS5 search envelopes', async () => {
  const onRemoteSearch = jest.fn(async () => ({
    schema: 'wrong.schema/v0',
    hits: [],
  }));

  const view = await render(
    <SessionSearchPanel
      onQueryChange={() => {}}
      onRemoteSearch={onRemoteSearch}
      query="rollback"
    />,
  );

  await fireEvent.press(view.getByText('Search'));

  await waitFor(() => {
    expect(view.getByText('fleet_search_response_invalid')).toBeVisible();
  });
});
