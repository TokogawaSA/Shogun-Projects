import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockTx = {
  task: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  account: {
    findFirst: vi.fn(),
  },
  contact: {
    findFirst: vi.fn(),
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

import { updateTaskWithEvents } from '../src/services/taskService.js';

describe('Task CRM Account & Contact Links (updateTaskWithEvents)', () => {
  const tenantId = 'tenant-alpha';
  const taskId = 'task-1';

  beforeEach(() => {
    vi.clearAllMocks();
    mockTx.task.findFirst.mockResolvedValue({
      id: taskId,
      status: 'todo',
      projectId: 'proj-1',
    });
    mockTx.task.update.mockImplementation(async ({ data }: any) => ({
      id: taskId,
      projectId: 'proj-1',
      status: data.status || 'todo',
      accountId: data.accountId ?? null,
      contactId: data.contactId ?? null,
    }));
  });

  it('validates and persists tenant-scoped accountId and contactId', async () => {
    mockTx.account.findFirst.mockResolvedValue({ id: 'acc-1' });
    mockTx.contact.findFirst.mockResolvedValue({ id: 'con-1' });

    const updated = await updateTaskWithEvents(tenantId, taskId, {
      accountId: 'acc-1',
      contactId: 'con-1',
    });

    expect(mockTx.account.findFirst).toHaveBeenCalledWith({
      where: { id: 'acc-1', tenantId },
      select: { id: true },
    });
    expect(mockTx.contact.findFirst).toHaveBeenCalledWith({
      where: { id: 'con-1', tenantId },
      select: { id: true },
    });
    expect(mockTx.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: taskId },
        data: expect.objectContaining({
          accountId: 'acc-1',
          contactId: 'con-1',
        }),
        include: expect.objectContaining({
          account: expect.any(Object),
          contact: expect.any(Object),
          project: expect.any(Object),
        }),
      })
    );
    expect(updated.accountId).toBe('acc-1');
    expect(updated.contactId).toBe('con-1');
  });

  it('allows explicit null to unlink accountId and contactId without querying CRM tables', async () => {
    const updated = await updateTaskWithEvents(tenantId, taskId, {
      accountId: null,
      contactId: null,
    });

    expect(mockTx.account.findFirst).not.toHaveBeenCalled();
    expect(mockTx.contact.findFirst).not.toHaveBeenCalled();
    expect(mockTx.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          accountId: null,
          contactId: null,
        }),
      })
    );
    expect(updated.accountId).toBeNull();
    expect(updated.contactId).toBeNull();
  });

  it('rejects accountId that does not belong to the active tenant', async () => {
    mockTx.account.findFirst.mockResolvedValue(null);

    await expect(
      updateTaskWithEvents(tenantId, taskId, { accountId: 'acc-other-tenant' })
    ).rejects.toThrow('Associated account not found in active tenant.');

    expect(mockTx.task.update).not.toHaveBeenCalled();
  });

  it('rejects contactId that does not belong to the active tenant', async () => {
    mockTx.contact.findFirst.mockResolvedValue(null);

    await expect(
      updateTaskWithEvents(tenantId, taskId, { contactId: 'con-other-tenant' })
    ).rejects.toThrow('Associated contact not found in active tenant.');

    expect(mockTx.task.update).not.toHaveBeenCalled();
  });
});
