import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import jwt from 'jsonwebtoken';
import { withTenantTx } from './utils/tenantTx.js';
import { createRedisConnection } from './config/redis.js';
import { createCorsOptionsDelegate } from './config/cors.js';
import { assertStrongProductionSecret } from './config/env.js';
import { AuthUserClaims, EXTERNAL_CLIENT_ROLE } from './types/auth.js';

const JWT_SECRET_PLACEHOLDER = 'super_secret_jwt_key_change_in_production_32chars_min';
assertStrongProductionSecret('JWT_SECRET', process.env.JWT_SECRET, [JWT_SECRET_PLACEHOLDER]);

const JWT_SECRET = process.env.JWT_SECRET || JWT_SECRET_PLACEHOLDER;

export interface AuthenticatedSocket extends Socket {
  user?: AuthUserClaims;
}

let io: SocketIOServer | null = null;

/**
 * Initialize Socket.io real-time event gateway with Redis Pub/Sub adapter
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  if (io) {
    return io;
  }

  console.log('⚡ [Socket.io Gateway] Initializing Real-Time WebSocket Server...');

  io = new SocketIOServer(httpServer, {
    cors: createCorsOptionsDelegate(process.env),
    transports: ['websocket', 'polling'],
  });

  // Attach Redis adapter for horizontal scaling if Redis is explicitly configured
  if (process.env.REDIS_URL || process.env.ENABLE_REDIS === 'true') {
    try {
      const pubClient = createRedisConnection();
      const subClient = createRedisConnection();
      io.adapter(createAdapter(pubClient, subClient));
      console.log('🔗 [Socket.io Gateway] Redis Pub/Sub Adapter attached successfully.');
    } catch (err: any) {
      console.warn('[Socket.io Gateway] Running without Redis adapter (in-memory fallback):', err.message);
    }
  } else {
    console.log('⚡ [Socket.io Gateway] Running in standalone in-memory mode.');
  }

  // Socket Authentication Middleware
  io.use((socket: AuthenticatedSocket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization?.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.substring(7).trim()
        : null);

    if (!token) {
      console.warn('[Socket.io Auth] Connection rejected: Missing token.');
      return next(new Error('Authentication token required'));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as AuthUserClaims;
      if (!decoded || !decoded.tenantId || !decoded.userId) {
        return next(new Error('Invalid token payload'));
      }

      if (decoded.role === EXTERNAL_CLIENT_ROLE || decoded.scope === 'EXTERNAL_CLIENT_PORTAL') {
        console.warn(`[Socket.io Auth] Connection rejected: External client portal token denied for user ${decoded.email || decoded.userId}.`);
        return next(new Error('Forbidden: External client portal tokens cannot access internal workspace sockets'));
      }

      socket.user = decoded;
      next();
    } catch (err: any) {
      console.warn('[Socket.io Auth] Verification failed:', err.message);
      next(new Error('Unauthorized'));
    }
  });

  // Socket Connection Handlers
  io.on('connection', (socket: AuthenticatedSocket) => {
    const user = socket.user!;
    const tenantRoom = `tenant:${user.tenantId}`;

    // Join tenant-isolated room by default
    socket.join(tenantRoom);
    console.log(`🔌 [Socket.io] User ${user.email} (${user.userId}) connected to ${tenantRoom}`);

    // Join specific project room for live collaborative Kanban & Gantt
    socket.on('join_project_room', async (projectId: string) => {
      if (!projectId) return;
      try {
        const project = await withTenantTx(user.tenantId, async (tx, tenantId) =>
          tx.project.findFirst({
            where: { id: projectId, tenantId },
            select: { id: true },
          })
        );
        if (!project) {
          console.warn(`⚠️ [Socket.io] User ${user.email} denied access to project room ${projectId}`);
          return;
        }
        const projectRoom = `tenant:${user.tenantId}:project:${projectId}`;
        socket.join(projectRoom);
        console.log(`📍 [Socket.io] User ${user.email} joined project room: ${projectRoom}`);
      } catch (err: any) {
        console.error('[Socket.io] Failed to verify project room ownership:', err.message);
      }
    });

    // Leave project room
    socket.on('leave_project_room', (projectId: string) => {
      if (!projectId) return;
      const projectRoom = `tenant:${user.tenantId}:project:${projectId}`;
      socket.leave(projectRoom);
      console.log(`🚪 [Socket.io] User ${user.email} left project room: ${projectRoom}`);
    });

    // Client-initiated collaborative events (only allowed if socket is verified member of projectRoom)
    socket.on('kanban:task_moved', (data: { projectId: string; taskId: string; newStatus: string; position?: number }) => {
      if (!data?.projectId) return;
      const projectRoom = `tenant:${user.tenantId}:project:${data.projectId}`;
      if (!socket.rooms.has(projectRoom)) {
        console.warn(`⚠️ [Socket.io] Blocked unjoined kanban:task_moved emit from ${user.email} targeting ${projectRoom}`);
        return;
      }
      socket.to(projectRoom).emit('kanban:task_moved', {
        ...data,
        movedBy: { userId: user.userId, email: user.email },
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('gantt:task_rescheduled', (data: { projectId: string; taskId: string; startDate: string; dueDate: string }) => {
      if (!data?.projectId) return;
      const projectRoom = `tenant:${user.tenantId}:project:${data.projectId}`;
      if (!socket.rooms.has(projectRoom)) {
        console.warn(`⚠️ [Socket.io] Blocked unjoined gantt:task_rescheduled emit from ${user.email} targeting ${projectRoom}`);
        return;
      }
      socket.to(projectRoom).emit('gantt:task_rescheduled', {
        ...data,
        rescheduledBy: { userId: user.userId, email: user.email },
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('disconnect', (reason) => {
      console.log(`🔌 [Socket.io] User ${user.email} disconnected (${reason})`);
    });
  });

  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return io;
}

export async function closeSocketServer(): Promise<void> {
  if (!io) return;
  const current = io;
  io = null;
  await new Promise<void>((resolve) => {
    current.close(() => resolve());
  });
}

// ============================================================================
// SERVER-SIDE BROADCAST HELPERS
// ============================================================================

export function broadcastToTenant(tenantId: string, event: string, data: any): void {
  if (!io) return;
  const room = `tenant:${tenantId}`;
  io.to(room).emit(event, data);
}

export function broadcastToProject(tenantId: string, projectId: string, event: string, data: any): void {
  if (!io) return;
  const room = `tenant:${tenantId}:project:${projectId}`;
  io.to(room).emit(event, data);
}

export function broadcastKanbanUpdate(tenantId: string, projectId: string, payload: {
  taskId: string;
  status: string;
  progress?: number;
  userId?: string;
}): void {
  broadcastToProject(tenantId, projectId, 'kanban:task_updated', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

export function broadcastGanttUpdate(tenantId: string, projectId: string, payload: {
  taskId: string;
  milestoneId?: string;
  completionPercentage?: number;
  status?: string;
}): void {
  broadcastToProject(tenantId, projectId, 'gantt:progress_synced', {
    ...payload,
    timestamp: new Date().toISOString(),
  });
}

export default initSocketServer;
