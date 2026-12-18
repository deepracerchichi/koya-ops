import { createClient } from '@supabase/supabase-js';
import type { Run } from '../types';

// Only the public (anon or publishable) key belongs here.
// The service role key must never be used in this app.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);

const client = configured
  ? createClient(url as string, key as string, { auth: { persistSession: false } })
  : null;

export async function fetchRuns(): Promise<Run[]> {
  if (!client) throw new Error('Supabase settings are missing.');
  const { data, error } = await client
    .from('report_runs')
    .select('id, created_at, period_label, period_start, period_end, metrics, insights, data_quality, model')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Run[];
}

export interface DepartmentExits {
  department: string;
  exits: number;
}

export interface OwnerLoadRow {
  owner: string;
  active_projects: number;
  blocked_projects: number;
}

export type Result<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; rows: T[] };

interface Entry<T> {
  promise: Promise<Result<T>>;
  result?: Result<T>;
}

// Results are kept per view and run, so the print report can show them at once.
const cache = new Map<string, Entry<unknown>>();

function load<T>(view: string, columns: string, runId: string): Entry<T> {
  const key = `${view}:${runId}`;
  const known = cache.get(key) as Entry<T> | undefined;
  if (known && known.result?.status !== 'error') return known;

  const request = async (): Promise<Result<T>> => {
    try {
      if (!client) return { status: 'error' };
      const { data, error } = await client.from(view).select(columns).eq('run_id', runId);
      return error ? { status: 'error' } : { status: 'ready', rows: (data ?? []) as T[] };
    } catch {
      return { status: 'error' };
    }
  };
  // A retry keeps showing the old error until the new answer arrives.
  const entry: Entry<T> = { promise: request(), result: known?.result };
  cache.set(key, entry);
  void entry.promise.then((r) => {
    entry.result = r;
  });
  return entry;
}

export const loadExits = (runId: string) =>
  load<DepartmentExits>('run_exits_by_department', 'department, exits', runId);

export const loadOwnerLoad = (runId: string) =>
  load<OwnerLoadRow>('run_owner_load', 'owner, active_projects, blocked_projects', runId);

/** Fetches both panels ahead of printing. Gives up waiting after a few seconds. */
export function preloadPanels(runId: string): Promise<unknown> {
  return Promise.race([
    Promise.all([loadExits(runId).promise, loadOwnerLoad(runId).promise]),
    new Promise((done) => setTimeout(done, 5000)),
  ]);
}
