import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { DeliveryPage, Overview, PeoplePage, QualityPage, SalesPage } from './pages';
import { fmtDateTime, fmtRange } from './format';
import { ExplainContext } from './ui';
// Every page of the report, stacked, for printing or saving as a PDF.
export function PrintReport({ run }) {
    const noop = () => { };
    return (_jsx(ExplainContext.Provider, { value: false, children: _jsxs("div", { className: "print-report", children: [_jsxs("header", { className: "print-head", children: [_jsx("p", { className: "print-title", children: "Operations report \u00B7 Koya Talent" }), _jsxs("p", { className: "print-sub", children: [run.period_label, ", ", fmtRange(run.period_start, run.period_end)] })] }), _jsx("section", { className: "print-page", children: _jsx(Overview, { run: run, go: noop }) }), _jsx("section", { className: "print-page", children: _jsx(SalesPage, { run: run }) }), _jsx("section", { className: "print-page", children: _jsx(DeliveryPage, { run: run }) }), _jsx("section", { className: "print-page", children: _jsx(PeoplePage, { run: run }) }), _jsx("section", { className: "print-page", children: _jsx(QualityPage, { run: run }) }), _jsxs("footer", { className: "print-foot", children: ["Figures are calculated in the workflow from the source data. The summary, risks and actions were written by", ' ', run.model ?? 'an AI model', ". Report run ", fmtDateTime(run.created_at), "."] })] }) }));
}
