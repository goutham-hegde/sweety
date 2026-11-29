import { useSearchParams } from 'react-router';
import { dateFromParams, formatLong, today as getToday } from '../utils/dates';
import DatePicker from '../components/DatePicker';
import ReportBody from '../components/ReportBody';

export default function Reports() {
  const [searchParams, setSearchParams] = useSearchParams();
  const date = dateFromParams(searchParams);
  const today = getToday();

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

      <ReportBody
        date={date}
        today={today}
        readingsLink={(d) => `/readings?date=${d}`}
        emptyHint="Add one on the Readings page."
      />
    </>
  );
}
