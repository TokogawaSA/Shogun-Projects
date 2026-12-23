const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|authorization|cookie|apikey|api_key|privatekey|private_key/i;

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(process.env.NODE_ENV === 'development' && value.stack ? { stack: value.stack } : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactValue(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

type LogLevel = 'info' | 'warn' | 'error';

function emit(level: LogLevel, scope: string, message: string, meta?: Record<string, unknown>): void {
  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    scope,
    message,
    ...(meta ? (redactValue(meta) as Record<string, unknown>) : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function logInfo(scope: string, message: string, meta?: Record<string, unknown>): void {
  emit('info', scope, message, meta);
}

export function logWarn(scope: string, message: string, meta?: Record<string, unknown>): void {
  emit('warn', scope, message, meta);
}

export function logError(scope: string, message: string, meta?: Record<string, unknown>): void {
  emit('error', scope, message, meta);
}
