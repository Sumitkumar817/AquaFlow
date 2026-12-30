import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { Tabs } from '../components/Tabs';
import { Icon } from '../components/Icon';

const ALERT_TABS = [
  { id: 'all', tabId: 'tab-alerts-all', label: 'All' },
  { id: 'unread', tabId: 'tab-alerts-unread', label: 'Unread' },
];

export function AlertsPage({ alerts, onMarkRead, onNavigate }) {
  const [filter, setFilter] = useState('all');
  const unreadCount = alerts.filter((a) => a.unread).length;
  const visibleAlerts =
    filter === 'unread' ? alerts.filter((a) => a.unread) : alerts;

  return (
    <main className="page">
      <PageHeader section="Alerts" title="Alerts">
        Unusual usage days detected by the anomaly model.{' '}
        <span className="pink" role="status" aria-live="polite">
          {unreadCount} unread
        </span>
      </PageHeader>

      <div className="wrap blocks">
        <Tabs
          ariaLabel="Filter alerts"
          tabs={ALERT_TABS}
          activeId={filter}
          onChange={setFilter}
        />

        <div
          role="tabpanel"
          aria-labelledby={
            filter === 'all' ? 'tab-alerts-all' : 'tab-alerts-unread'
          }
        >
          {visibleAlerts.length === 0 ? (
            <div className="card">
              <p>You&apos;re all caught up — no unread alerts.</p>
            </div>
          ) : (
            visibleAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`alert-item${alert.unread ? ' unread' : ''}`}
              >
                <div
                  className={`alert-ico${alert.type === 'ok' ? ' ok' : ''}`}
                >
                  <Icon
                    name={alert.type === 'ok' ? 'check' : 'droplet-slash'}
                  />
                </div>
                <div className="alert-body">
                  <h4>{alert.title}</h4>
                  <p>
                    {alert.before}
                    {alert.bold && <b>{alert.bold}</b>}
                    {alert.pink && (
                      <button
                        type="button"
                        className="inline-btn pink"
                        onClick={() => onNavigate('complaints')}
                      >
                        {alert.pink}
                      </button>
                    )}
                    {alert.after}
                  </p>
                  <span className="when">{alert.when}</span>
                </div>
                {alert.type !== 'ok' &&
                  (alert.unread ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onMarkRead(alert.id)}
                    >
                      Mark as seen
                    </button>
                  ) : (
                    <span className="tag tag-resolved">Seen</span>
                  ))}
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
