import { HOME_FEATURES, HOW_IT_WORKS_STEPS } from '../data/mockData';
import { Icon } from '../components/Icon';

export function HomePage({ onNavigate }) {
  return (
    <main className="page">
      <div className="wrap hero">
        <span className="badge">
          <Icon name="droplet" />
          Hackathon Project · MERN + ML
        </span>
        <h1>
          Track every drop.
          <br />
          Catch leaks <span className="pink">before</span> they cost you.
        </h1>
        <p className="lead">
          AquaFlow lets residents log daily water usage, spot anomalies with
          machine learning, and report problems in seconds — while admins
          monitor and resolve everything from one console.
        </p>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-pink"
            onClick={() => onNavigate('login')}
          >
            Get Started <Icon name="arrow-right" />
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onNavigate('dashboard')}
          >
            Live Dashboard
          </button>
        </div>
      </div>

      <div className="wrap blocks">
        <div className="grid g3">
          {HOME_FEATURES.map((feature) => (
            <div
              key={feature.title}
              className={`card${feature.forest ? ' card-forest' : ''}`}
            >
              <h3>
                <Icon name={feature.icon} />
                {feature.title}
              </h3>
              <p>
                {feature.description ?? (
                  <>
                    {feature.before}
                    <span className="pink">{feature.highlight}</span>
                    {feature.after}
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="wrap blocks">
        <div className="sec-head">
          <h2>How it works</h2>
          <p>Three simple steps from meter to peace of mind.</p>
        </div>
        <div className="grid g3">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div key={step.icon} className="card">
              <h3>
                <Icon name={step.icon} />
                {step.title}
              </h3>
              <p>{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
