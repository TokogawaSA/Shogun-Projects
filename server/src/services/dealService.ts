import { withTenantTx } from '../utils/tenantTx.js';
import { enqueueWorkflowEvent } from '../queues/index.js';
import { dispatchModuleWorkflowEvent } from '../workflows/workflowRunner.js';

export interface UpdateDealInput {
  dealName?: string;
  accountId?: string | null;
  contactId?: string | null;
  amount?: number;
  currency?: string;
  closingDate?: Date | null;
  stage?: string;
  probability?: number;
  dealType?: string | null;
  leadSource?: string | null;
  linkedProjectId?: string | null;
  lostReason?: string | null;
  description?: string | null;
  assignedUserId?: string | null;
  customFields?: any;
}

/**
 * Recomputes Deal.linkedProjectId to point to another remaining project linked to
 * the deal (excluding an unlinked/deleted projectId), or null if none remain.
 */
export async function recomputeDealLinkedProjectId(
  tx: any,
  canonicalTenantId: string,
  dealId: string,
  excludeProjectId?: string
): Promise<string | null> {
  const deal = await tx.deal.findFirst({
    where: { id: dealId, tenantId: canonicalTenantId },
    select: { id: true, linkedProjectId: true },
  });
  if (!deal) return null;

  if (excludeProjectId && deal.linkedProjectId !== excludeProjectId) {
    return deal.linkedProjectId;
  }

  const fallbackProject = await tx.project.findFirst({
    where: {
      tenantId: canonicalTenantId,
      dealId,
      ...(excludeProjectId ? { id: { not: excludeProjectId } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  const nextLinkedProjectId = fallbackProject?.id ?? null;
  await tx.deal.update({
    where: { id: dealId },
    data: { linkedProjectId: nextLinkedProjectId },
  });
  return nextLinkedProjectId;
}

/**
 * Keeps Deal.linkedProjectId in sync when a Project's dealId is created,
 * changed, unlinked, or when the Project is deleted (1-to-many cardinality).
 */
export async function syncDealLinkOnProjectChange(
  tx: any,
  canonicalTenantId: string,
  params: {
    projectId: string;
    previousDealId?: string | null;
    nextDealId?: string | null;
    isDeleting?: boolean;
  }
): Promise<void> {
  const { projectId, previousDealId = null, nextDealId = null, isDeleting = false } = params;

  if (!isDeleting && nextDealId) {
    const targetDeal = await tx.deal.findFirst({
      where: { id: nextDealId, tenantId: canonicalTenantId },
      select: { id: true, linkedProjectId: true },
    });
    if (!targetDeal) {
      throw new Error('Associated deal not found in active tenant.');
    }
    if (!targetDeal.linkedProjectId) {
      await tx.deal.update({
        where: { id: targetDeal.id },
        data: { linkedProjectId: projectId },
      });
    }
  }

  if (previousDealId && (isDeleting || previousDealId !== nextDealId)) {
    await recomputeDealLinkedProjectId(tx, canonicalTenantId, previousDealId, projectId);
  }
}

/**
 * Keeps Project.dealId in sync when a Deal's linkedProjectId is set,
 * changed, or cleared (1-to-many cardinality).
 */
export async function syncProjectLinkOnDealChange(
  tx: any,
  canonicalTenantId: string,
  params: {
    dealId: string;
    previousLinkedProjectId?: string | null;
    nextLinkedProjectId?: string | null;
  }
): Promise<void> {
  const { dealId, previousLinkedProjectId = null, nextLinkedProjectId = null } = params;

  if (nextLinkedProjectId) {
    const targetProject = await tx.project.findFirst({
      where: { id: nextLinkedProjectId, tenantId: canonicalTenantId },
      select: { id: true, dealId: true },
    });
    if (!targetProject) {
      throw new Error('Associated project not found in active tenant.');
    }

    if (targetProject.dealId !== dealId) {
      const oldDealId = targetProject.dealId;
      await tx.project.update({
        where: { id: targetProject.id },
        data: { dealId },
      });

      if (oldDealId && oldDealId !== dealId) {
        await recomputeDealLinkedProjectId(tx, canonicalTenantId, oldDealId, targetProject.id);
      }
    }
    return;
  }

  if (nextLinkedProjectId === null && previousLinkedProjectId) {
    const prevProject = await tx.project.findFirst({
      where: { id: previousLinkedProjectId, tenantId: canonicalTenantId },
      select: { id: true, dealId: true },
    });
    if (prevProject && prevProject.dealId === dealId) {
      await tx.project.update({
        where: { id: prevProject.id },
        data: { dealId: null },
      });
    }
  }
}

export async function updateDealWithEvents(
  tenantId: string,
  dealId: string,
  input: UpdateDealInput,
  userId?: string
) {
  return withTenantTx(tenantId, async (tx, canonicalTenantId) => {
    // 1. Fetch current deal state
    const existing = await tx.deal.findFirst({
      where: { id: dealId, tenantId: canonicalTenantId },
    });

    if (!existing) {
      throw new Error(`Deal ${dealId} not found.`);
    }

    const prevStage = existing.stage;
    const isStageChanging = input.stage && input.stage !== prevStage;
    const normalizedLinkedProjectId =
      input.linkedProjectId !== undefined ? input.linkedProjectId || null : undefined;

    // 2. Sync bidirectional link with Project.dealId when linkedProjectId is provided
    if (normalizedLinkedProjectId !== undefined) {
      await syncProjectLinkOnDealChange(tx, canonicalTenantId, {
        dealId,
        previousLinkedProjectId: existing.linkedProjectId,
        nextLinkedProjectId: normalizedLinkedProjectId,
      });
    }

    // 3. Perform Deal update
    const updateData: any = {
      ...(input.dealName !== undefined && { dealName: input.dealName }),
      ...(input.accountId !== undefined && { accountId: input.accountId }),
      ...(input.contactId !== undefined && { contactId: input.contactId }),
      ...(input.amount !== undefined && { amount: input.amount }),
      ...(input.currency !== undefined && { currency: input.currency }),
      ...(input.closingDate !== undefined && { closingDate: input.closingDate }),
      ...(input.stage !== undefined && { stage: input.stage }),
      ...(input.probability !== undefined && { probability: input.probability }),
      ...(input.dealType !== undefined && { dealType: input.dealType }),
      ...(input.leadSource !== undefined && { leadSource: input.leadSource }),
      ...(normalizedLinkedProjectId !== undefined && { linkedProjectId: normalizedLinkedProjectId }),
      ...(input.lostReason !== undefined && { lostReason: input.lostReason }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.assignedUserId !== undefined && { assignedUserId: input.assignedUserId }),
      ...(input.customFields !== undefined && { customFields: input.customFields }),
    };

    const updated = await tx.deal.update({
      where: { id: dealId },
      data: updateData,
    });

    // 3. Dispatch workflow events (BullMQ when workers + Redis enabled, inline fallback otherwise)
    if (isStageChanging && input.stage) {
      if (process.env.ENABLE_WORKERS === 'true' && process.env.REDIS_URL) {
        try {
          await enqueueWorkflowEvent(
            'deal.stage_updated',
            {
              tenantId,
              dealId,
              previousStage: prevStage,
              newStage: input.stage,
              userId,
            },
            `workflow-deal-${dealId}-${input.stage}-${Date.now()}`
          );
        } catch (err: any) {
          console.warn(`[dealService] Could not enqueue deal.stage_updated event to Redis:`, err.message);
          dispatchModuleWorkflowEvent(tenantId, 'deals', 'on_stage_change', {
            ...updated,
            entityId: dealId,
            previousStage: prevStage,
            newStage: input.stage,
            userId,
          });
        }
      } else {
        dispatchModuleWorkflowEvent(tenantId, 'deals', 'on_stage_change', {
          ...updated,
          entityId: dealId,
          previousStage: prevStage,
          newStage: input.stage,
          userId,
        });
      }
    } else {
      dispatchModuleWorkflowEvent(tenantId, 'deals', 'on_update', {
        ...updated,
        entityId: dealId,
        userId,
      });
    }

    return updated;
  });
}
