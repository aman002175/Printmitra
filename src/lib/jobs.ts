import type { Job } from './db';

export type PublicJob = {
  id: number;
  print_id: string;
  service_key: string | null;
  service_name: string;
  file_name: string;
  mime: string;
  size: number;
  pages: number;
  copies: number;
  color: 'bw' | 'color';
  sides: 'one' | 'both';
  note: string | null;
  status: Job['status'];
  problem: number;
  problem_note: string | null;
  price_estimate: number;
  paid_amount: number;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  printing_at: string | null;
  cleanup_at: string | null;
  parent_job_id: number | null;
};

export function stripJob(j: Job): PublicJob {
  return {
    id: j.id,
    print_id: j.print_id,
    service_key: j.service_key,
    service_name: j.service_name,
    file_name: j.file_name,
    mime: j.mime,
    size: j.size,
    pages: j.pages,
    copies: j.copies,
    color: j.color,
    sides: j.sides,
    note: j.note,
    status: j.status,
    problem: j.problem,
    problem_note: j.problem_note,
    price_estimate: j.price_estimate,
    paid_amount: j.paid_amount ?? 0,
    paid_at: j.paid_at ?? null,
    created_at: j.created_at,
    updated_at: j.updated_at,
    printing_at: j.printing_at,
    cleanup_at: j.cleanup_at,
    parent_job_id: j.parent_job_id,
  };
}
