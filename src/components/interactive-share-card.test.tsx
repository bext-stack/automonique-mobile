// SPDX-License-Identifier: Elastic-2.0

import {
  INTERACTIVE_SHARE_SCHEMA,
  type InteractiveShareRecord,
} from '@automonique/sdk';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { InteractiveShareCard } from './interactive-share-card';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn() },
}));

const DIGEST =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

const SAMPLE_SHARE: InteractiveShareRecord = {
  schema: INTERACTIVE_SHARE_SCHEMA,
  share_id: 'share-deploy-1',
  tenant_boundary: 'operator:default',
  session_id: 'sess-99',
  origin_node_id: 'node-alpha',
  kind: 'file',
  title: 'Release candidate verification',
  body_markdown: 'All workspace gates passed.',
  widgets: [
    {
      widget: 'metric_grid',
      columns: 2,
      metrics: [
        { label: 'Tests', value: '95/95', delta: '+4', tone: 'positive' },
        { label: 'Disk', value: '48 GiB', tone: 'neutral' },
      ],
    },
    {
      widget: 'yes_no',
      id: 'approve',
      prompt: 'Deploy this build?',
      yes_label: 'Approve',
      no_label: 'Hold',
    },
    {
      widget: 'single_select',
      id: 'channel',
      prompt: 'Target channel',
      options: ['Canary', 'Production'],
    },
    {
      widget: 'multi_select',
      id: 'checks',
      prompt: 'Verified surfaces',
      options: ['Daemon', 'Web'],
    },
    {
      widget: 'diff_ref',
      id: 'diff-1',
      path: 'rust/crates/automonique/src/main.rs',
      base_sha: '11111111aaaa',
      head_sha: '22222222bbbb',
    },
  ],
  content_sha256: DIGEST,
  created_at_ms: 1000,
};

test('renders all declarative widgets and submits digest-bound answers', async () => {
  const onOpenDiff = jest.fn();
  const onSubmitAnswer = jest.fn(async (_payload, req) => ({
    share_id: req.share_id,
    idempotency_key: req.idempotency_key,
    content_sha256: req.expected_content_sha256,
    actor_id: 'operator:mobile',
    answers: req.answers,
    note: req.note,
    answered_at_ms: 2000,
    replayed: false,
  }));

  const view = await render(
    <InteractiveShareCard
      idempotencyKey="key-submit-1"
      onOpenDiff={onOpenDiff}
      onSubmitAnswer={onSubmitAnswer}
      share={SAMPLE_SHARE}
    />,
  );

  expect(view.getByText('Release candidate verification')).toBeVisible();
  expect(view.getByText('95/95')).toBeVisible();
  expect(view.getByText('rust/crates/automonique/src/main.rs')).toBeVisible();

  await fireEvent.press(view.getByText('rust/crates/automonique/src/main.rs'));
  expect(onOpenDiff).toHaveBeenCalledWith(
    'rust/crates/automonique/src/main.rs',
    '11111111aaaa',
    '22222222bbbb',
  );

  await fireEvent.press(view.getByText('Approve'));
  await fireEvent.press(view.getByText('Production'));
  await fireEvent.press(view.getByText('Daemon'));
  await fireEvent.press(view.getByText('Web'));
  await fireEvent.changeText(
    view.getByPlaceholderText('Optional review note'),
    'Looks good',
  );
  await fireEvent.press(view.getByText('Submit decision'));

  await waitFor(() => {
    expect(view.getByText('Decision recorded')).toBeVisible();
  });
  expect(onSubmitAnswer).toHaveBeenCalledTimes(1);
  const firstCall = onSubmitAnswer.mock.calls[0];
  expect(firstCall).toBeDefined();
  const payload = firstCall![0];
  expect(payload.expected_content_sha256).toBe(DIGEST);
  expect(payload.idempotency_key).toBe('key-submit-1');
  expect(payload.note).toBe('Looks good');
  expect(payload.answers).toEqual({
    approve: { type: 'yes_no', choice: true },
    channel: { type: 'single_select', option: 'Production' },
    checks: { type: 'multi_select', options: ['Daemon', 'Web'] },
  });
});

test('fails closed when server receipt digest does not match', async () => {
  const onSubmitAnswer = jest.fn(async (_payload, req) => ({
    share_id: req.share_id,
    idempotency_key: req.idempotency_key,
    content_sha256: 'f'.repeat(64),
    actor_id: 'operator:mobile',
    answers: req.answers,
    answered_at_ms: 2000,
    replayed: false,
  }));

  const view = await render(
    <InteractiveShareCard
      idempotencyKey="key-submit-2"
      onSubmitAnswer={onSubmitAnswer}
      share={{
        ...SAMPLE_SHARE,
        widgets: [
          {
            widget: 'yes_no',
            id: 'approve',
            prompt: 'Ship?',
            yes_label: 'Yes',
            no_label: 'No',
          },
        ],
      }}
    />,
  );

  await fireEvent.press(view.getByText('Yes'));
  await fireEvent.press(view.getByText('Submit decision'));

  await waitFor(() => {
    expect(view.getByText('fleet_share_receipt_mismatch')).toBeVisible();
  });
  expect(view.queryByText('Decision recorded')).toBeNull();
});
