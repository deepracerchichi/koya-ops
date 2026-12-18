import { DeliveryPage, Overview, PeoplePage, QualityPage, SalesPage } from '../pages';
import { fmtDateTime, fmtRange } from '../lib/format';
import { ExplainContext } from './ui';
import type { Run } from '../types';
import type { Compare } from '../lib/compare';

// Every page of the report, stacked, for printing or saving as a PDF.
export function PrintReport({ run, compare }: { run: Run; compare?: Compare }) {
  const noop = () => {};
  return (
    <ExplainContext.Provider value={false}>
      <div className="print-report">
        <header className="print-head">
          <p className="print-title">Operations report · Koya Talent</p>
          <p className="print-sub">
            {run.period_label}, {fmtRange(run.period_start, run.period_end)}
          </p>
        </header>
        <section className="print-page">
          <Overview run={run} go={noop} compare={compare} />
        </section>
        <section className="print-page">
          <SalesPage run={run} compare={compare} />
        </section>
        <section className="print-page">
          <DeliveryPage run={run} />
        </section>
        <section className="print-page">
          <PeoplePage run={run} />
        </section>
        <section className="print-page">
          <QualityPage run={run} />
        </section>
        <footer className="print-foot">
          Figures are calculated in the workflow from the source data. The summary, risks and actions were written by{' '}
          {run.model ?? 'an AI model'}. Report run {fmtDateTime(run.created_at)}.
        </footer>
      </div>
    </ExplainContext.Provider>
  );
}
