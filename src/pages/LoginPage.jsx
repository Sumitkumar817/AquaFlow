import { useState } from 'react';
import { ZONES } from '../data/mockData';
import { Icon } from '../components/Icon';
import { Tabs } from '../components/Tabs';

const AUTH_TABS = [
  { id: 'login', tabId: 'tab-login', label: 'Login' },
  { id: 'register', tabId: 'tab-register', label: 'Register' },
];

export function LoginPage({ onNavigate, onAuthSuccess }) {
  const [activeTab, setActiveTab] = useState('login');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [fullName, setFullName] = useState('');
  const [zone, setZone] = useState(ZONES[0]);

  const handleLoginSubmit = (event) => {
    event.preventDefault();
    onNavigate('dashboard');
  };

  const handleRegisterSubmit = (event) => {
    event.preventDefault();
    const firstName = fullName.trim().split(/\s+/)[0];
    if (firstName) {
      onAuthSuccess(firstName);
    }
    onNavigate('dashboard');
  };

  return (
    <main className="page">
      <div className="wrap page-top login-wrap">
        <Tabs
          ariaLabel="Authentication options"
          tabs={AUTH_TABS}
          activeId={activeTab}
          onChange={setActiveTab}
        />

        <div
          role="tabpanel"
          aria-labelledby="tab-login"
          hidden={activeTab !== 'login'}
        >
          <form className="card" onSubmit={handleLoginSubmit} aria-labelledby="login-heading">
            <h3 id="login-heading" className="flush">
              <Icon name="right-to-bracket" />
              Welcome back
            </h3>
            <p className="mb">
              Login with your email and password to reach your dashboard.
            </p>
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="you@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="pw-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showLoginPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  aria-pressed={showLoginPw}
                  aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowLoginPw((v) => !v)}
                >
                  <Icon name={showLoginPw ? 'eye-slash' : 'eye'} />
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn-pink btn-full">
              Login <Icon name="arrow-right" />
            </button>
            <p className="mt-sm" style={{ fontSize: '.8rem', textAlign: 'center' }}>
              New here?{' '}
              <button
                type="button"
                className="inline-btn pink"
                onClick={() => setActiveTab('register')}
              >
                Create an account
              </button>
            </p>
          </form>
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-register"
          hidden={activeTab !== 'register'}
        >
          <form className="card" onSubmit={handleRegisterSubmit} aria-labelledby="register-heading">
            <h3 id="register-heading" className="flush">
              <Icon name="user-plus" />
              Create your account
            </h3>
            <p className="mb">
              Registration is for residents. Admin accounts are created with a
              seed script.
            </p>
            <div className="field">
              <label htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Asha Verma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="you@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="reg-password">Password</label>
              <div className="pw-wrap">
                <input
                  id="reg-password"
                  name="password"
                  type={showRegPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  aria-describedby="reg-pw-help"
                  placeholder="Minimum 8 characters"
                />
                <button
                  type="button"
                  className="pw-toggle"
                  aria-pressed={showRegPw}
                  aria-label={showRegPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowRegPw((v) => !v)}
                >
                  <Icon name={showRegPw ? 'eye-slash' : 'eye'} />
                </button>
              </div>
              <small id="reg-pw-help">Minimum 8 characters.</small>
            </div>
            <div className="field">
              <label htmlFor="reg-zone">Zone</label>
              <select
                id="reg-zone"
                name="zone"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
              >
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-pink btn-full">
              Create account <Icon name="arrow-right" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
