/**
 * Live updates for the app (GET /api/events, Server-Sent Events). Anything
 * that changes what the owner should see emits an event, so MicroFind can
 * refresh on its own instead of polling.
 */
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';

export type EventName = 'run_started' | 'run_finished' | 'alert' | 'matches_updated' | 'programs_updated' | 'schedules_updated' | 'hello';

const bus = new EventEmitter();
bus.setMaxListeners(100);

export function emit(event: EventName, data: Record<string, unknown>): void {
  bus.emit('event', { event, data: { ...data, at: new Date().toISOString() } });
}

/** Express handler: keeps the connection open and streams events. */
export function sseHandler(req: Request, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  const send = (e: { event: EventName; data: unknown }) => res.write(`event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`);
  send({ event: 'hello', data: { ok: true, at: new Date().toISOString() } });
  const onEvent = (e: { event: EventName; data: unknown }) => send(e);
  bus.on('event', onEvent);
  // Comment line every 20s so proxies and the browser keep the stream open.
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => {
    clearInterval(ping);
    bus.off('event', onEvent);
  });
}

/** For the CLI: print events as they happen. */
export function onAny(fn: (event: EventName, data: Record<string, unknown>) => void): () => void {
  const h = (e: { event: EventName; data: Record<string, unknown> }) => fn(e.event, e.data);
  bus.on('event', h);
  return () => bus.off('event', h);
}
