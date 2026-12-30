import { Icon } from './Icon';

export function StatCard({ icon, label, value, trend, highlight = false }) {
  return (
    <div className="stat">
      <div className="lbl">
        <Icon name={icon} />
        {label}
      </div>
      <div className={`num${highlight ? ' pink' : ''}`}>{value}</div>
      <div className="trend">{trend}</div>
    </div>
  );
}
