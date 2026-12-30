import { Icon } from './Icon';

export function HeatMapCard({ location, hotspots }) {
  return (
    <div className="card heatmap-card">
      <div className="heatmap-head">
        <h3 className="flush">
          <Icon name="fire" />
          Heat Map
        </h3>
        <span className="heatmap-badge">
          <Icon name="location-dot" />
          {location}
        </span>
      </div>

      <div
        className="heatmap-box"
        role="img"
        aria-label={`Water stress and temperature heat map for ${location}`}
      >
        <div className="heatmap-grid" aria-hidden="true" />
        {hotspots.map((spot, idx) => (
          <span
            key={idx}
            className={`heat-spot heat-${spot.level}`}
            aria-hidden="true"
            style={{
              left: `${spot.x}%`,
              top: `${spot.y}%`,
              width: `${spot.size}px`,
              height: `${spot.size}px`,
            }}
          />
        ))}
        <span className="heatmap-zone" style={{ top: '12%', left: '10%' }} aria-hidden="true">
          Zone A
        </span>
        <span className="heatmap-zone" style={{ top: '12%', right: '10%' }} aria-hidden="true">
          Zone B
        </span>
        <span className="heatmap-zone" style={{ bottom: '12%', left: '10%' }} aria-hidden="true">
          Zone C
        </span>
        <span className="heatmap-zone" style={{ bottom: '12%', right: '10%' }} aria-hidden="true">
          Zone D
        </span>

        <div className="heatmap-pin" aria-hidden="true">
          <Icon name="location-dot" />
          <span>{location}</span>
        </div>
      </div>

      <div className="heatmap-legend">
        <span>Low</span>
        <div className="heatmap-scale" aria-hidden="true" />
        <span>High</span>
      </div>
    </div>
  );
}
