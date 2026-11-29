import { useSearchParams } from 'react-router';
import useApiGet from '../hooks/useApiGet';
import {
  dateFromParams,
  formatLong,
  formatMonth,
  formatRange,
  today as getToday,
} from '../utils/dates';
import { SLOT_LABELS } from '../constants';
import DatePicker from '../components/DatePicker';
import EmptyState from '../components/EmptyState';
import Loading from '../components/Loading';
import FieldError from '../components/FieldError';
import MonthChart from '../components/MonthChart';
import { Legend, ValuePill } from '../components/Glucose';

function SummaryCard({ title, subtitle, summary }) {
  return (
    <section className="card summary">
      <h2>{title}</h2>
      {subtitle && <p className="summary-range">{subtitle}</p>}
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

export default function Reports() {
  const [searchParams, setSearchParams] = useSearchParams();
  const date = dateFromParams(searchParams);
  const today = getToday();
  const { data: report, error, loading } = useApiGet(`/reports?date=${date}`);

  return (
    <>
      <header className="page-header">
        <h1>Reports · {formatLong(date)}</h1>
        <DatePicker
          label="Report for"
          value={date}
          max={today}
          onChange={(d) => setSearchParams({ date: d })}
        />
      </header>

      {loading ? (
        <Loading />
      ) : error ? (
        <div className="card">
          <FieldError id="report-error" message={error} />
        </div>
      ) : (
        <>
          <div className="summary-grid">
            <SummaryCard
              title={date === today ? 'Today' : formatLong(date)}
              summary={report.daily}
            />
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

          <MonthChart key={date} date={date} today={today} />

          <section className="card">
            <h2>Readings on {formatLong(date)}</h2>
            {report.readings.length === 0 ? (
              <EmptyState hint="Add one on the Readings page." />
            ) : (
              <>
                <ul className="reading-list">
                  {report.readings.map((r) => (
                    <li key={r.id} className="reading">
                      <div className="reading-line">
                        <span className="reading-slot">{SLOT_LABELS[r.slot]}</span>
                        <ValuePill value={r.value} />
                      </div>
                    </li>
                  ))}
                </ul>
                <Legend />
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
