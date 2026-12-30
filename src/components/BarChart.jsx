import { Icon } from './Icon';

export function BarChart({ icon, title, bars, height = 180, legend = [] }) {
  return (
    <div className="chart">
      <h3>
        <Icon name={icon} />
        {title}
      </h3>
      <div className="bars" style={{ height: `${height}px` }}>
        {bars.map((bar) => (
          <div className="bar-col" key={bar.label}>
            <div
              className={`bar${bar.variant ? ` ${bar.variant}` : ''}`}
              style={{ height: `${bar.height}%` }}
            >
              <span className="val">{bar.value}</span>
            </div>
            <span className="day">{bar.label}</span>
          </div>
        ))}
      </div>
      {legend.length > 0 && (
        <div className="legend">
          {legend.map((item) => (
            <span key={item.label}>
              <span className={`dot dot-${item.variant}`} aria-hidden="true" />
              {item.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
