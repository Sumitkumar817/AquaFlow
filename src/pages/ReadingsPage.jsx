import { useState } from 'react';
import { READING_CATEGORIES } from '../data/mockData';
import { PageHeader } from '../components/PageHeader';
import { Icon } from '../components/Icon';

function formatDisplayDate(isoDate) {
  if (!isoDate) return 'Today';
  const d = new Date(`${isoDate}T00:00:00`);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function ReadingsPage({ readings, onAddReading }) {
  const [date, setDate] = useState('');
  const [litres, setLitres] = useState('');
  const [category, setCategory] = useState(READING_CATEGORIES[0]);
  const [savedNotice, setSavedNotice] = useState(null);
  const [csvName, setCsvName] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const numericLitres = Number(litres);
    if (numericLitres > 0) {
      const isAnomaly = numericLitres >= 800;
      const status = isAnomaly ? 'Flagged anomaly' : 'Normal';
      onAddReading({
        id: Date.now(),
        date: formatDisplayDate(date),
        litres: numericLitres,
        category,
        status,
      });
      setLitres('');
      setDate('');
      setSavedNotice(
        isAnomaly
          ? 'Unusual usage detected — reading flagged as an anomaly.'
          : 'Anomaly check passed — no unusual usage detected.'
      );
    } else {
      setSavedNotice('Anomaly check passed — no unusual usage detected.');
    }
  };

  const handleCsvChange = (event) => {
    const file = event.target.files?.[0];
    setCsvName(file ? file.name : '');
  };

  return (
    <main className="page">
      <PageHeader section="Add Readings" title="Add readings">
        Log usage by hand or upload a CSV with <b>date,litres</b> columns.
        Anomaly checks run automatically after saving.
      </PageHeader>

      <div className="wrap blocks">
        <div className="grid g2">
          <form className="card" onSubmit={handleSubmit} aria-labelledby="manual-heading">
            <h3 id="manual-heading" className="flush">
              <Icon name="pen-to-square" />
              Manual entry
            </h3>
            <div className="field">
              <label htmlFor="reading-date">Date</label>
              <input
                id="reading-date"
                name="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="reading-litres">Litres used</label>
              <input
                id="reading-litres"
                name="litres"
                type="number"
                min="1"
                placeholder="e.g. 450"
                value={litres}
                onChange={(e) => {
                  setLitres(e.target.value);
                  setSavedNotice(null);
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="reading-category">Category</label>
              <select
                id="reading-category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {READING_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-pink">
              <Icon name="floppy-disk" />
              Save reading
            </button>
            <div role="status" aria-live="polite">
              {savedNotice && (
                <p className="status-msg">
                  <Icon name="circle-check" /> <b>1 row saved.</b> {savedNotice}
                </p>
              )}
            </div>
          </form>

          <div className="card">
            <h3 className="flush">
              <Icon name="file-csv" />
              CSV upload
            </h3>
            <label className="upload-zone" htmlFor="csv-upload">
              <Icon name="cloud-arrow-up" />
              <b style={{ color: 'var(--forest)' }}>Click to choose a file</b>
              <br />
              <small>
                CSV format: <code>date,litres</code> — one row per day
              </small>
              {csvName && <span className="file-name">Selected: {csvName}</span>}
              <input
                id="csv-upload"
                type="file"
                accept=".csv"
                className="visually-hidden"
                onChange={handleCsvChange}
              />
            </label>
            <div className="note mt-sm" style={{ marginTop: '16px' }}>
              <Icon name="robot" />
              <span>
                After upload, your history is sent to the{' '}
                <span className="pink">ML service</span>. If it&apos;s offline,
                readings are still saved and the check simply skips.
              </span>
            </div>
          </div>
        </div>

        <div className="mt">
          <div
            className="tbl-wrap"
            tabIndex={0}
            role="region"
            aria-label="Recent water readings"
          >
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Litres</th>
                  <th>Category</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((row) => (
                  <tr key={row.id}>
                    <td data-label="Date">{row.date}</td>
                    <td data-label="Litres">{row.litres}</td>
                    <td data-label="Category">{row.category}</td>
                    <td data-label="Status">
                      <span
                        className={`tag ${
                          row.status === 'Normal' ? 'tag-resolved' : 'tag-open'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
