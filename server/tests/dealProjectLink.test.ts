import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockTx = {
  deal: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  project: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
};

vi.mock('../src/utils/tenantTx.js', () => ({
  withTenantTx: vi.fn(async (tenantId: string, fn: any) => fn(mockTx, tenantId)),
}));

vi.mock('../src/workflows/workflowRunner.js', () => ({
  dispatchModuleWorkflowEvent: vi.fn(),
}));

vi.mock('../src/queues/index.js', () => ({
  enqueueWorkflowEvent: vi.fn(),
}));

import {
  updateDealWithEvents,
  syncDealLinkOnProjectChange,
} from '../src/services/dealService.js';

describe('Bidirectional Deal <-> Project Link Synchronization', () => {
  const tenantId = 'tenant-alpha';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets Project.dealId and reassigns old deal linkedProjectId when Deal.linkedProjectId is updated (1-to-many)', async () => {
    mockTx.deal.findFirst
      .mockResolvedValueOnce({ id: 'deal-2', stage: 'proposal', linkedProjectId: 'proj-1' })
      .mockResolvedValueOnce({ id: 'deal-1', linkedProjectId: 'proj-2' });

    mockTx.project.findFirst
      .mockResolvedValueOnce({ id: 'proj-2', dealId: 'deal-1' })
      .mockResolvedValueOnce({ id: 'proj-3' }); // fallback remaining project on deal-1

    mockTx.deal.update.mockImplementation(async ({ where, data }: any) => ({
      id: where.id,
      ...data,
    }));

    const updated = await updateDealWithEvents(tenantId, 'deal-2', {
      linkedProjectId: 'proj-2',
    });

    // proj-2 reassigned to deal-2 (proj-1 under deal-2 is NOT unlinked)
    expect(mockTx.project.update).toHaveBeenCalledTimes(1);
    expect(mockTx.project.update).toHaveBeenCalledWith({
      where: { id: 'proj-2' },
      data: { dealId: 'deal-2' },
    });

    // Old deal-1 recomputes linkedProjectId to fallback proj-3
    expect(mockTx.deal.update).toHaveBeenCalledWith({
      where: { id: 'deal-1' },
      data: { linkedProjectId: 'proj-3' },
    });

    // deal-2 updates its primary linkedProjectId to proj-2
    expect(updated.linkedProjectId).toBe('proj-2');
  });

  it('clears previous primary project dealId when Deal.linkedProjectId is explicitly set to null', async () => {
    mockTx.deal.findFirst.mockResolvedValueOnce({
      id: 'deal-1',
      stage: 'negotiation',
      linkedProjectId: 'proj-1',
    });
    mockTx.project.findFirst.mockResolvedValueOnce({
      id: 'proj-1',
      dealId: 'deal-1',
    });
    mockTx.deal.update.mockResolvedValueOnce({
      id: 'deal-1',
      linkedProjectId: null,
    });

    const updated = await updateDealWithEvents(tenantId, 'deal-1', {
      linkedProjectId: null,
    });

    expect(mockTx.project.update).toHaveBeenCalledWith({
      where: { id: 'proj-1' },
      data: { dealId: null },
    });
    expect(updated.linkedProjectId).toBeNull();
  });

  it('rejects cross-tenant linkedProjectId in updateDealWithEvents', async () => {
    mockTx.deal.findFirst.mockResolvedValueOnce({
      id: 'deal-1',
      stage: 'prospecting',
      linkedProjectId: null,
    });
    mockTx.project.findFirst.mockResolvedValueOnce(null);

    await expect(
      updateDealWithEvents(tenantId, 'deal-1', { linkedProjectId: 'proj-other-tenant' })
    ).rejects.toThrow('Associated project not found in active tenant.');

    expect(mockTx.deal.update).not.toHaveBeenCalled();
  });

  it('syncs Deal.linkedProjectId on project link, and falls back to remaining project or null on unlink/delete', async () => {
    // 1. Linking project to a deal with no linkedProjectId sets Deal.linkedProjectId
    mockTx.deal.findFirst.mockResolvedValueOnce({ id: 'deal-1', linkedProjectId: null });

    await syncDealLinkOnProjectChange(mockTx, tenantId, {
      projectId: 'proj-1',
      previousDealId: null,
      nextDealId: 'deal-1',
    });

    expect(mockTx.deal.update).toHaveBeenCalledWith({
      where: { id: 'deal-1' },
      data: { linkedProjectId: 'proj-1' },
    });

    // 2. Deleting proj-1 recomputes deal-1.linkedProjectId to null when no other projects remain
    vi.clearAllMocks();
    mockTx.deal.findFirst.mockResolvedValueOnce({ id: 'deal-1', linkedProjectId: 'proj-1' });
    mockTx.project.findFirst.mockResolvedValueOnce(null);

    await syncDealLinkOnProjectChange(mockTx, tenantId, {
      projectId: 'proj-1',
      previousDealId: 'deal-1',
      nextDealId: null,
      isDeleting: true,
    });

    expect(mockTx.deal.update).toHaveBeenCalledWith({
      where: { id: 'deal-1' },
      data: { linkedProjectId: null },
    });
  });
});
