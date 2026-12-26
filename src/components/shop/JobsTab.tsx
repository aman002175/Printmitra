'use client';

import { inr, fmtTime, timeAgo } from '@/lib/format';
import type { PublicJob } from './types';

type Props = {
  jobs: PublicJob[];
  doneJobs: PublicJob[];
  busyId: number | null;
  now: number;
  onAction: (id: number, action: string, extra?: Record<string, unknown>) => void;
  onOpenFile: (id: number) => void;
};

function StatusTag({ job }: { job: PublicJob }) {
  if (job.problem) return <span className="tag tag-red">Problem</span>;
  if (job.status === 'printing') return <span className="tag tag-ink">Printing</span>;
  if (job.status === 'printed') return <span className="tag" style={{ background: 'var(--butter-soft)' }}>Printed</span>;
  if (job.status === 'done') return <span className="tag tag-soft">Done</span>;
  return <span className="tag tag-yellow">New</span>;
}

function JobCard({ job, busy, now, onAction, onOpenFile }: { job: PublicJob; busy: boolean; now: number; onAction: Props['onAction']; onOpenFile: Props['onOpenFile'] }) {
  const isNew = job.status === 'new';
  const isPrinting = job.status === 'printing';
  const isPrinted = job.status === 'printed';
  const printMins = isPrinting && job.printing_at ? Math.floor((now - new Date(job.printing_at).getTime()) / 60000) : 0;
  const stuck = isPrinting && printMins >= 10;

  let cleanupText = '';
  if (job.problem) cleanupText = 'Cleanup paused';
  else if (job.cleanup_at) {
    const ms = new Date(job.cleanup_at).getTime() - now;
    if (ms <= 0) cleanupText = 'Cleanup soon';
    else {
      const mins = Math.ceil(ms / 60000);
      cleanupText = `Auto-deletes at ${fmtTime(job.cleanup_at)}${mins <= 120 ? ` (in ${mins} min)` : ''}`;
    }
  }

  return (
    <article className={`job ${job.problem ? 'job-problem' : isNew ? 'job-new' : isPrinting ? 'job-printing' : ''}`}>
      <div className="job-head">
        <div>
          <div className="eyebrow" style={{ fontSize: 10 }}>
            Print ID
          </div>
          <div className="job-pid">{job.print_id}</div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {job.parent_job_id ? <span className="tag tag-soft">Re-print</span> : null}
          <StatusTag job={job} />
        </div>
      </div>

      {stuck && (
        <div className="job-warn">
          In printing for {printMins} min. Printer stuck? Flag it as a problem or mark it printed.
        </div>
      )}
      {job.problem ? (
        <div className="job-warn">Problem: {job.problem_note || 'Flagged by shop'}. Cleanup is paused.</div>
      ) : null}

      <div className="job-body">
        <div className="job-file">{job.file_name}</div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{job.service_name}</div>
        <div className="job-specs">
          <span className="tag tag-soft">{job.pages} {job.pages === 1 ? 'page' : 'pages'}</span>
          <span className="tag tag-soft">× {job.copies} {job.copies === 1 ? 'copy' : 'copies'}</span>
          <span className="tag tag-soft">{job.color === 'color' ? 'Colour' : 'B/W'}</span>
          <span className="tag tag-soft">{job.sides === 'both' ? 'Both sides' : '1 side'}</span>
          {job.price_estimate > 0 && <span className="tag tag-yellow">Est. {inr(job.price_estimate)}</span>}
          {job.paid_amount > 0 ? <span className="tag tag-green">Paid {inr(job.paid_amount)}</span> : null}
        </div>
        {job.note && <div className="job-note">Note: {job.note}</div>}
        <div className="job-meta">
          {timeAgo(job.created_at, now)}
          {cleanupText ? ` · ${cleanupText}` : ''}
        </div>
      </div>

      <div className="job-actions">
        {isNew && (
          <button className="btn btn-sm btn-ink" disabled={busy} onClick={() => onAction(job.id, 'print')}>
            Print
          </button>
        )}
        {isPrinting && (
          <button className="btn btn-sm btn-ink" disabled={busy} onClick={() => onAction(job.id, 'printed')}>
            Printed
          </button>
        )}
        {isPrinted && (
          <button className="btn btn-sm btn-ink" disabled={busy} onClick={() => onAction(job.id, 'done')}>
            Done{job.price_estimate > 0 ? ` · ${inr(job.price_estimate)}` : ''}
          </button>
        )}
        <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => onOpenFile(job.id)}>
          Open file
        </button>
        <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => onAction(job.id, 'reprint')}>
          Re-print
        </button>
        {job.problem ? (
          <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => onAction(job.id, 'unproblem')}>
            Resolve
          </button>
        ) : (
          <button
            className="btn btn-sm btn-ghost"
            disabled={busy}
            onClick={() => {
              const note = window.prompt('What is the problem? (optional)', '');
              if (note === null) return;
              onAction(job.id, 'problem', { note });
            }}
          >
            Problem
          </button>
        )}
        <button
          className="btn btn-sm btn-ghost"
          style={{ color: 'var(--red)', marginLeft: 'auto' }}
          disabled={busy}
          onClick={() => {
            if (window.confirm(`Delete job ${job.print_id} and its file?`)) onAction(job.id, 'delete');
          }}
        >
          Delete
        </button>
      </div>
    </article>
  );
}

export default function JobsTab({ jobs, doneJobs, busyId, now, onAction, onOpenFile }: Props) {
  return (
    <div>
      {jobs.length === 0 ? (
        <div className="empty">
          <div className="big">No live jobs right now.</div>
          <p>
            Ask a customer to scan your QR poster. New uploads show up here in seconds.
          </p>
        </div>
      ) : (
        <div className="jobs-grid">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} busy={busyId === j.id} now={now} onAction={onAction} onOpenFile={onOpenFile} />
          ))}
        </div>
      )}

      {doneJobs.length > 0 && (
        <details style={{ marginTop: 28 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 16, padding: '8px 0' }}>
            Recently done ({doneJobs.length}) — files clean up automatically
          </summary>
          <div className="table-wrap stack-wrap" style={{ marginTop: 10 }}>
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Print ID</th>
                  <th>File</th>
                  <th>Service</th>
                  <th>Copies / pages</th>
                  <th>Est.</th>
                  <th>Paid</th>
                  <th>Done</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {doneJobs.map((j) => (
                  <tr key={j.id}>
                    <td className="mono" data-label="Print ID" style={{ fontWeight: 700 }}>{j.print_id}</td>
                    <td className="done-file" data-label="File">{j.file_name}</td>
                    <td data-label="Service">{j.service_name}</td>
                    <td data-label="Copies / pages">
                      {j.copies} × {j.pages} {j.color === 'color' ? 'Colour' : 'B/W'}
                    </td>
                    <td data-label="Est.">{inr(j.price_estimate)}</td>
                    <td data-label="Paid">
                      {j.paid_amount > 0 ? (
                        <span className="tag tag-green">Paid {inr(j.paid_amount)}</span>
                      ) : (
                        <span className="tag tag-soft">Not paid</span>
                      )}
                    </td>
                    <td data-label="Done">{timeAgo(j.updated_at, now)}</td>
                    <td data-label="" className="table-actions">
                      <div className="row row-wrap" style={{ gap: 6 }}>
                        {j.paid_amount > 0 ? (
                          <button className="btn btn-sm btn-ghost" disabled={busyId === j.id} onClick={() => onAction(j.id, 'unpaid')}>
                            Mark unpaid
                          </button>
                        ) : (
                          <button className="btn btn-sm btn-ghost" disabled={busyId === j.id} onClick={() => onAction(j.id, 'paid')}>
                            Mark paid {j.price_estimate > 0 ? inr(j.price_estimate) : ''}
                          </button>
                        )}
                        <button className="btn btn-sm btn-ghost" disabled={busyId === j.id} onClick={() => onAction(j.id, 'reprint')}>
                          Re-print
                        </button>
                        <button
                          className="btn btn-sm btn-ghost"
                          style={{ color: 'var(--red)' }}
                          disabled={busyId === j.id}
                          onClick={() => {
                            if (window.confirm(`Delete job ${j.print_id} and its file?`)) onAction(j.id, 'delete');
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
