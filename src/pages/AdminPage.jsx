import { ZONE_USAGE_BARS } from '../data/mockData';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/BarChart';

function statusTagClass(status) {
  if (status === 'Resolved') return 'tag-resolved';
  if (status === 'In progress') return 'tag-progress';
  return 'tag-open';
}

export function AdminPage({ complaints, onAdvanceStatus }) {
  const unresolvedCount = complaints.filter(
    (item) => item.status !== 'Resolved'
  ).length;

  return (
    <main className="page">
      <PageHeader section="Admin" title="Admin overview">
        Zone-wide health at a glance.{' '}
        <span className="pink" role="status" aria-live="polite">
          {unresolvedCount} complaint{unresolvedCount === 1 ? '' : 's'} need
          attention.
        </span>
      </PageHeader>

      <div className="wrap blocks">
        <div className="stats">
          <StatCard
            icon="users"
            label="Total users"
            value="1,248"
            trend="▲ 32 this week"
          />
          <StatCard
            icon="clipboard"
            label="Open complaints"
            value={unresolvedCount}
            trend="resolve below"
            highlight
          />
          <StatCard
            icon="triangle-exclamation"
            label="Anomalies (7d)"
            value="17"
            trend="across 4 zones"
          />
          <StatCard
            icon="droplet"
            label="City usage (30d)"
            value="182 ML"
            trend="▼ 2% vs Nov"
          />
        </div>

        <div className="grid g-admin">
          <BarChart
            icon="chart-column"
            title="Usage by zone (kL)"
            bars={ZONE_USAGE_BARS}
            height={160}
          />

          <div
            className="tbl-wrap"
            tabIndex={0}
            role="region"
            aria-label="Zone complaints management"
          >
            <table>
              <thead>
                <tr>
                  <th>Complaint</th>
                  <th>Zone</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Complaint">{item.title}</td>
                    <td data-label="Zone">{item.zone}</td>
                    <td data-label="Status">
                      <span className={`tag ${statusTagClass(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                    <td data-label="Action">
                      {item.status === 'Resolved' ? (
                        <span className="done-txt">✓ Done</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-pink btn-sm"
                          onClick={() => onAdvanceStatus(item.id)}
                        >
                          {item.status === 'Open'
                            ? 'Start progress'
                            : 'Mark resolved'}
                        </button>
                      )}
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
