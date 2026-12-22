// @vitest-environment jsdom
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { usePcbLiveStateMock, pushMock, refreshMock, loggedFetchMock, emitConsoleEntryMock, resetPcbClientStateMock } =
  vi.hoisted(() => ({
    usePcbLiveStateMock: vi.fn(),
    pushMock: vi.fn(),
    refreshMock: vi.fn(),
    loggedFetchMock: vi.fn(),
    emitConsoleEntryMock: vi.fn(),
    resetPcbClientStateMock: vi.fn(),
  }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock, replace: vi.fn() }),
}));

vi.mock('@/components/pcb/PcbLiveStateProvider', () => ({
  usePcbLiveState: () => usePcbLiveStateMock(),
}));

vi.mock('./workflow-console', () => ({
  loggedFetch: (...args: unknown[]) => loggedFetchMock(...args),
  emitConsoleEntry: (...args: unknown[]) => emitConsoleEntryMock(...args),
}));

vi.mock('@/lib/pcb/client-reset', () => ({
  resetPcbClientState: (...args: unknown[]) => resetPcbClientStateMock(...args),
}));

import { WorkflowSteps } from './workflow-steps';

const PLACEMENT_STATE_PENDING = {
  projectId: 'test-project',
  order: ['U1', 'R1'],
  currentIndex: 0,
  components: [
    { ref: 'U1', status: 'pending' },
    { ref: 'R1', status: 'pending' },
  ],
};

const PLACEMENT_STATE_AFTER = {
  projectId: 'test-project',
  order: ['U1', 'R1'],
  currentIndex: 1,
  components: [
    { ref: 'U1', status: 'fixed', x: 10, y: 10 },
    { ref: 'R1', status: 'pending' },
  ],
};

function jsonResponse(body: unknown, ok = true) {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  } as Response;
}

describe('WorkflowSteps - badge mode dégradé (D-UI-BADGE-DEGRADE-ABSENT)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePcbLiveStateMock.mockReturnValue({
      state: {
        cdcValidated: true,
        allComponentsValidated: true,
        nextActionId: 'place',
        componentsCount: 2,
      },
    });

    // global fetch used for proposals + placement-state GET
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/pcb/flux/proposals')) {
          return jsonResponse({ proposals: [], count: 0 });
        }
        if (url.includes('/api/pcb/flux/place-component?projectId=')) {
          return jsonResponse({ ok: true, state: PLACEMENT_STATE_PENDING });
        }
        return jsonResponse({});
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('affiche le badge degraded quand place-component retourne source=fallback', async () => {
    loggedFetchMock.mockResolvedValue(
      jsonResponse({
        ok: true,
        state: PLACEMENT_STATE_AFTER,
        placed: [{ ref: 'U1', x: 10, y: 10, source: 'fallback' }],
      }),
    );

    render(<WorkflowSteps projectId="test-project" />);

    // wait for initial placement state load to enable the button
    const placeBtn = await screen.findByTestId('workflow-place-next-btn');
    await waitFor(() => expect(placeBtn).not.toBeDisabled());

    // badge absent before placement
    expect(screen.queryByTestId('workflow-placement-degraded-badge')).toBeNull();

    fireEvent.click(placeBtn);

    await waitFor(() =>
      expect(screen.getByTestId('workflow-placement-degraded-badge')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('workflow-placement-degraded-badge')).toHaveTextContent('Mode dégradé');
  });

  it('n affiche pas le badge quand placement source != fallback', async () => {
    loggedFetchMock.mockResolvedValue(
      jsonResponse({
        ok: true,
        state: PLACEMENT_STATE_AFTER,
        placed: [{ ref: 'U1', x: 10, y: 10, source: 'llm' }],
      }),
    );

    render(<WorkflowSteps projectId="test-project" />);

    const placeBtn = await screen.findByTestId('workflow-place-next-btn');
    await waitFor(() => expect(placeBtn).not.toBeDisabled());

    fireEvent.click(placeBtn);

    await waitFor(() => expect(loggedFetchMock).toHaveBeenCalled());
    expect(screen.queryByTestId('workflow-placement-degraded-badge')).toBeNull();
  });
});
