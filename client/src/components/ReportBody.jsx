import useApiGet from '../hooks/useApiGet';
import { formatLong, formatMonth, formatRange } from '../utils/dates';
import EmptyState from './EmptyState';
import Loading from './Loading';
import FieldError from './FieldError';
import MonthChart from './MonthChart';
import DayTable from './DayTable';
import { Legend } from './Glucose';

function SummaryCard({ title, subtitle, summary }) {
  return (
    <section className="panel summary">
      <h2>{title}</h2>
      <p className="summary-range">{subtitle}</p>
      {summary.count > 0 ? (
        <>
          <p className="stat">
            {summary.avg.toFixed(1)} <small>avg mg/dl</small>
          </p>
          <p className="stat-details">
            <span>
              {summary.count} {summary.count === 1 ? 'reading' : 'readings'}
            </span>
            <span>min {summary.min}</span>
            <span>max {summary.max}</span>
          </p>
        </>
      ) : (
        <>
          <p className="stat stat-empty" aria-hidden="true">
            —
          </p>
          <p className="stat-details">No readings in this period.</p>
        </>
      )}
    </section>
  );
}

// The report for one date: the three summary cards, the month graph and grid, and that day's
// readings. Used by the patient's Reports page and, read-only, by the doctor's view of a patient.
//   apiBase       '' for the patient's own data, '/doctor/patients/7' for a doctor
//   readingsLink  date → where the graph's "Open in Readings →" goes
//   emptyHint     the line under "No readings for this date yet." (none for doctors)
export default function ReportBody({ date, today, apiBase = '', readingsLink, emptyHint }) {
  const { data: report, error, loading } = useApiGet(`${apiBase}/reports?date=${date}`);

  if (loading) return <Loading />;
  if (error) {
    return (
      <div className="panel">
        <FieldError id="report-error" message={error} />
      </div>
    );
  }

  return (
    <>
      <div className="summary-grid">
        <SummaryCard title={date === today ? 'Today' : formatLong(date)} summary={report.daily} />
        <SummaryCard
          title="Month so far"
          subtitle={formatRange(report.monthToDate.from, report.monthToDate.to)}
          summary={report.monthToDate}
        />
        <SummaryCard
          title="Last month"
          subtitle={formatMonth(report.previousMonth.from)}
          summary={report.previousMonth}
        />
      </div>

      <MonthChart
        key={date}
        date={date}
        today={today}
        apiBase={apiBase}
        readingsLink={readingsLink}
      />

      <section className="panel" aria-labelledby="report-day-title">
        <h2 id="report-day-title">Readings on {formatLong(date)}</h2>
        {report.readings.length === 0 ? (
          <EmptyState hint={emptyHint} />
        ) : (
          <>
            <DayTable readings={report.readings} />
            <Legend />
          </>
        )}
      </section>
    </>
  );
}
