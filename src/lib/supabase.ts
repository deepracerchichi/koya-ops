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
