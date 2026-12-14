import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '../../../context/AuthContext';
import { useSettings } from '../../../context/SettingsContext';
import { TOKEN_STORAGE_KEY } from '../../../services/api';
import { socialApi, SocialFilterParams } from '../services/socialApi';
import { SocialInteraction, SocialFeedResponse } from '../../../types/social';

function matchesSocialFilters(
  interaction: SocialInteraction,
  filters?: SocialFilterParams
): boolean {
  if (!filters) return true;
  if (filters.platform && filters.platform !== 'all') {
    if ((interaction.platform || '').toLowerCase() !== filters.platform.toLowerCase()) {
      return false;
    }
  }
  if (filters.sentiment && filters.sentiment !== 'all' && interaction.sentiment !== filters.sentiment) {
    return false;
  }
  if (filters.intent && filters.intent !== 'all' && interaction.intent !== filters.intent) {
    return false;
  }
  if (filters.status && filters.status !== 'all' && interaction.status !== filters.status) {
    return false;
  }
  if (filters.urgency && filters.urgency !== 'all' && interaction.urgency !== filters.urgency) {
    return false;
  }
  if (filters.contactId && interaction.linkedContactId !== filters.contactId) {
    return false;
  }
  if (filters.accountId && interaction.linkedAccountId !== filters.accountId) {
    return false;
  }
  if (filters.search && filters.search.trim() !== '') {
    const q = filters.search.trim().toLowerCase();
    const hay = `${interaction.content || ''} ${interaction.authorHandle || ''} ${interaction.authorName || ''}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

export function useSocialStream(filters: SocialFilterParams = {}) {
  const { user, token } = useAuth();
  const { systemConfig } = useSettings();
  const queryClient = useQueryClient();
  const [newMentionsCount, setNewMentionsCount] = useState<number>(0);
  const socketRef = useRef<Socket | null>(null);

  const queryKey = useMemo(() => ['social-interactions', filters] as const, [filters]);

  const brandHandle = useMemo(() => {
    const rawName = systemConfig.companyDetails?.name || 'Support';
    const slug = rawName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18) || 'Support';
    return `@${slug}`;
  }, [systemConfig.companyDetails?.name]);

  // 1. TanStack Query for Paginated Feed
  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery<SocialFeedResponse>({
    queryKey,
    queryFn: () => socialApi.getInteractions(filters),
    staleTime: 1000 * 30, // 30 seconds
    refetchOnWindowFocus: false,
  });

  // 2. Real-time Socket.io Stream Integration
  useEffect(() => {
    const currentToken = token || localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!currentToken || !user?.tenantId) {
      return;
    }

    const socketUrl = import.meta.env.VITE_WS_URL || window.location.origin;

    const socket = io(socketUrl, {
      auth: { token: currentToken },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log(`📡 [Social Stream] Connected to tenant gateway (tenant: ${user.tenantId})`);
    });

    // Inbound Mention Received — only prepend to cached queries whose filters match
    socket.on('social:new_interaction', (newInteraction: SocialInteraction) => {
      setNewMentionsCount((prev) => prev + 1);

      const cachedQueries = queryClient.getQueriesData<SocialFeedResponse>({
        queryKey: ['social-interactions'],
      });

      for (const [qKey, oldData] of cachedQueries) {
        if (!oldData) continue;
        const qFilters = Array.isArray(qKey) ? (qKey[1] as SocialFilterParams | undefined) : undefined;
        if (!matchesSocialFilters(newInteraction, qFilters)) continue;

        const exists = oldData.data.some((item) => item.id === newInteraction.id);
        if (exists) continue;

        const isFirstPage = !qFilters?.page || qFilters.page === 1;
        const pageLimit = oldData.limit || qFilters?.limit || 20;

        queryClient.setQueryData<SocialFeedResponse>(qKey, {
          ...oldData,
          total: oldData.total + 1,
          totalPages: Math.max(1, Math.ceil((oldData.total + 1) / pageLimit)),
          data: isFirstPage
            ? [newInteraction, ...oldData.data].slice(0, pageLimit)
            : oldData.data,
        });
      }
    });

    // In-thread reply or status update
    socket.on('social:interaction_updated', (updated: SocialInteraction) => {
      queryClient.setQueriesData<SocialFeedResponse>(
        { queryKey: ['social-interactions'] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            data: oldData.data.map((item) => (item.id === updated.id ? updated : item)),
          };
        }
      );
    });

    socket.on('disconnect', (reason) => {
      console.log(`🔌 [Social Stream] Socket disconnected (${reason})`);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user?.tenantId, token, queryClient]);

  const clearNewMentionsCount = useCallback(() => {
    setNewMentionsCount(0);
  }, []);

  // 3. Optimistic Reply Mutation
  const replyMutation = useMutation({
    mutationFn: ({ id, replyText }: { id: string; replyText: string }) =>
      socialApi.replyToInteraction(id, replyText),
    onMutate: async ({ id, replyText }) => {
      await queryClient.cancelQueries({ queryKey });

      const previousData = queryClient.getQueryData<SocialFeedResponse>(queryKey);

      if (previousData) {
        queryClient.setQueryData<SocialFeedResponse>(queryKey, {
          ...previousData,
          data: previousData.data.map((item) => {
            if (item.id === id) {
              const currentHistory = item.threadHistory || [];
              const configuredPlatform = (systemConfig.socialPlatforms || []).find(
                (sp) => sp.id.toLowerCase() === (item.platform || '').toLowerCase()
              );
              const replyHandle = configuredPlatform?.handle?.trim() || brandHandle;
              const optimisticMsg = {
                id: `temp-${Date.now()}`,
                author: user?.displayName || 'Support Agent',
                handle: replyHandle,
                content: replyText,
                timestamp: new Date().toISOString(),
                isOutbound: true,
              };
              return {
                ...item,
                // Match backend transition: only move 'new' -> 'replied'
                status: item.status === 'new' ? 'replied' : item.status,
                threadHistory: [...currentHistory, optimisticMsg],
              };
            }
            return item;
          }),
        });
      }

      return { previousData };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['social-interactions'] });
    },
  });

  // 4. Update Interaction Mutation (status, urgency, sentiment, intent, customFields)
  const updateInteractionMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        status?: string;
        urgency?: string;
        sentiment?: string;
        intent?: string;
        customFields?: Record<string, any>;
      };
    }) => socialApi.updateInteraction(id, payload),
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousData = queryClient.getQueryData<SocialFeedResponse>(queryKey);

      if (previousData) {
        queryClient.setQueryData<SocialFeedResponse>(queryKey, {
          ...previousData,
          data: previousData.data.map((item) =>
            item.id === id
              ? {
                  ...item,
                  ...(payload.status ? { status: payload.status as any } : {}),
                  ...(payload.urgency ? { urgency: payload.urgency as any } : {}),
                  ...(payload.sentiment ? { sentiment: payload.sentiment as any } : {}),
                  ...(payload.intent ? { intent: payload.intent as any } : {}),
                  ...(payload.customFields ? { customFields: payload.customFields } : {}),
                }
              : item
          ),
        });
      }

      return { previousData };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueriesData<SocialFeedResponse>(
        { queryKey: ['social-interactions'] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            data: oldData.data.map((item) => (item.id === updated.id ? updated : item)),
          };
        }
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['social-interactions'] });
    },
  });

  // 5. Escalate to Task Mutation
  const escalateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { projectId: string; title?: string; priority?: string; description?: string };
    }) => socialApi.escalateToTask(id, payload),
    onSuccess: (response) => {
      queryClient.setQueriesData<SocialFeedResponse>(
        { queryKey: ['social-interactions'] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            data: oldData.data.map((item) =>
              item.id === response.interaction.id ? response.interaction : item
            ),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  // 6. Link Contact Mutation
  const linkContactMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        contactId?: string;
        newContact?: { firstName: string; lastName: string; email: string; accountId?: string; phone?: string };
      };
    }) => socialApi.linkContact(id, payload),
    onSuccess: (response) => {
      queryClient.setQueriesData<SocialFeedResponse>(
        { queryKey: ['social-interactions'] },
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            data: oldData.data.map((item) =>
              item.id === response.interaction.id ? response.interaction : item
            ),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts'] });
    },
  });

  return {
    interactions: data?.data || [],
    total: data?.total || 0,
    page: data?.page || 1,
    limit: data?.limit || 20,
    totalPages: data?.totalPages || 1,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    newMentionsCount,
    clearNewMentionsCount,
    replyMutation,
    updateInteractionMutation,
    escalateMutation,
    linkContactMutation,
  };
}

export default useSocialStream;
