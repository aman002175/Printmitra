'use client';

import { useCallback, useEffect, useState } from 'react';
import { inr, fmtHour } from '@/lib/format';
import { api } from './types';

type ReportData = {
  month: string;
  totalJobs: number;
  totalPages: number;
  revenue: number;
  peakHour: number | null;
  peakCount: number;
  byService: Array<{ name: string; count: number; pages: number; revenue: number }>;
  byHour: number[];
  byDay: Array<{ date: string; jobs: number; revenue: number }>;
  today: { amount: number; count: number };
  last7: Array<{ date: string; amount: number; count: number }>;
  collectionMonth: number;
};

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function ReportsTab({ enabled, toast }: { enabled: boolean; toast: (m: string) => void }) {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (m: string) => {
      setLoading(true);
      try {
        const res = await api(`/api/shop/reports?month=${encodeURIComponent(m)}`);
        setData(res as unknown as ReportData);
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Could not load reports.');
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (enabled) load(month);
  }, [enabled, month, load]);

  if (!enabled) {
    return (
      <div className="empty">
        <div className="big">Reports are switched off.</div>
        <p>The Print Mitra admin has turned reports off for now. Contact support if you need them.</p>
      </div>
    );
  }

  const maxSvc = data ? Math.max(1, ...data.byService.map((s) => s.count)) : 1;
  const maxHour = data ? Math.max(1, ...data.byHour) : 1;
  const max7 = data ? Math.max(1, ...data.last7.map((x) => x.amount)) : 1;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="spread">
        <div>
          <h2 className="h3">Monthly report</h2>
          <p className="hint">Based on jobs received in the month. Revenue is an estimate from your prices at the time of the job.</p>
        </div>
        <div className="field" style={{ minWidth: 190 }}>
          <label htmlFor="report-month">Month</label>
          <input id="report-month" type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value || currentMonth())} />
        </div>
      </div>

      {loading && !data ? (
        <div className="empty">Loading report…</div>
      ) : data ? (
        <>
          <section className="panel collection-panel">
            <div className="panel-title">
              <div>
                <h3 className="h3">Today&apos;s collection</h3>
                <p className="hint">Money marked as received from customers today. Done jobs add their estimate to this total.</p>
              </div>
              <a className="btn btn-sm" href={`/api/shop/reports?month=${encodeURIComponent(month)}&format=csv`}>
                Download CSV
              </a>
            </div>
            <div className="collection-top">
              <div className="collection-today">
                <div className="k">Today</div>
                <div className="collection-big">{inr(data.today.amount)}</div>
                <div className="hint">
                  {data.today.count} paid {data.today.count === 1 ? 'job' : 'jobs'} · selected month: {inr(data.collectionMonth)}
                </div>
              </div>
              <div className="collection-week">
                {data.last7.map((d) => {
                  const dd = new Date(`${d.date}T00:00:00`);
                  return (
                    <div className="cw-row" key={d.date}>
                      <span className="cw-day">
                        {dd.toLocaleDateString('en-IN', { weekday: 'short' })} <span className="hint">{d.date.slice(8)}/{d.date.slice(5, 7)}</span>
                      </span>
                      <span className="bar-track">
                        <span className="bar-fill" style={{ display: 'block', width: `${d.amount > 0 ? Math.max(4, (d.amount / max7) * 100) : 0}%` }} />
                      </span>
                      <span className="cw-amt mono">{inr(d.amount)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="stats">
            <div className="stat stat-yellow">
              <div className="k">Total jobs</div>
              <div className="v">{data.totalJobs}</div>
              <div className="s">{month}</div>
            </div>
            <div className="stat">
              <div className="k">Pages printed</div>
              <div className="v">{data.totalPages}</div>
              <div className="s">pages × copies</div>
            </div>
            <div className="stat">
              <div className="k">Revenue estimate</div>
              <div className="v">{inr(data.revenue)}</div>
              <div className="s">from customer estimates</div>
            </div>
            <div className="stat">
              <div className="k">Peak time</div>
              <div className="v" style={{ fontSize: 24 }}>{fmtHour(data.peakHour)}</div>
              <div className="s">{data.peakCount > 0 ? `${data.peakCount} jobs in that hour` : 'No jobs yet'}</div>
            </div>
          </div>

          <div className="grid-2">
            <section className="panel">
              <h3 className="h3" style={{ marginBottom: 12 }}>Jobs by type</h3>
              {data.byService.length === 0 ? (
                <p className="hint">No jobs in this month.</p>
              ) : (
                data.byService.map((s) => (
                  <div className="bar-row" key={s.name}>
                    <span className="truncate" title={s.name}>{s.name}</span>
                    <span className="bar-track">
                      <span className="bar-fill" style={{ display: 'block', width: `${Math.max(3, (s.count / maxSvc) * 100)}%` }} />
                    </span>
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, textAlign: 'right' }}>
                      {s.count} · {inr(s.revenue)}
                    </span>
                  </div>
                ))
              )}
            </section>

            <section className="panel">
              <h3 className="h3" style={{ marginBottom: 12 }}>Busiest hours</h3>
              <div className="hours" role="img" aria-label="Jobs by hour of day">
                {data.byHour.map((c, h) => (
                  <div key={h} title={`${fmtHour(h)}: ${c} jobs`}>
                    <div className={`hbar ${data.peakHour === h ? 'peak' : ''}`} style={{ height: `${Math.max(c > 0 ? 6 : 0, (c / maxHour) * 100)}%` }} />
                    {h % 3 === 0 ? <span>{h}</span> : <span>&nbsp;</span>}
                  </div>
                ))}
              </div>
              <p className="hint" style={{ marginTop: 8 }}>Hour of day (0–23). Yellow bar = peak hour.</p>
            </section>
          </div>

          <section className="panel">
            <h3 className="h3" style={{ marginBottom: 12 }}>Day by day</h3>
            {data.byDay.length === 0 ? (
              <p className="hint">No jobs in this month.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Jobs</th>
                      <th>Revenue estimate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byDay.map((d) => (
                      <tr key={d.date}>
                        <td className="mono">{d.date}</td>
                        <td>{d.jobs}</td>
                        <td>{inr(d.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
