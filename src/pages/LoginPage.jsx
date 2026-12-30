import { useState } from 'react';
import { INDIAN_STATES, UNION_TERRITORIES } from '../data/mockData';
import { loginUser, signupUser } from '../api/auth';
import { Icon } from '../components/Icon';
import { Tabs } from '../components/Tabs';

const AUTH_TABS = [
  { id: 'login', tabId: 'tab-login', label: 'Login' },
  { id: 'register', tabId: 'tab-register', label: 'Sign Up' },
];

export function LoginPage({
  user,
  redirectMessage = '',
  onNavigate,
  onAuthSuccess,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('login');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [state, setState] = useState('');
  const [regError, setRegError] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setLoginError('');
    setRegError('');
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);
    try {
      const { user: signedInUser } = await loginUser({
        email: loginEmail,
        password: loginPassword,
      });
      onAuthSuccess(signedInUser);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    setRegError('');
    setRegSubmitting(true);
    try {
      const { user: newUser } = await signupUser({
        fullName,
        email: regEmail,
        password: regPassword,
        state,
      });
      onAuthSuccess(newUser);
    } catch (err) {
      setRegError(err.message);
    } finally {
      setRegSubmitting(false);
    }
  };

  if (user) {
    return (
      <main className="page">
        <div className="wrap page-top login-wrap">
          <div className="card">
            <h3 className="flush">
              <Icon name="circle-check" />
              You&apos;re signed in
            </h3>
            <p className="mt-sm">
              Signed in as <b>{user.fullName}</b> ({user.email})
              {user.state ? ` · ${user.state}` : ''}.
            </p>
            <div className="row mt">
              <button
                type="button"
                className="btn btn-pink btn-sm"
                onClick={() => onNavigate('dashboard')}
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="wrap page-top login-wrap">
        {redirectMessage && (
          <div className="note mb" role="status">
            <Icon name="circle-info" />
            <span>{redirectMessage}</span>
          </div>
        )}
        <Tabs
          ariaLabel="Authentication options"
          tabs={AUTH_TABS}
          activeId={activeTab}
          onChange={handleTabChange}
        />

        <div
          role="tabpanel"
          aria-labelledby="tab-login"
          hidden={activeTab !== 'login'}
        >
          <form
            className="card"
            onSubmit={handleLoginSubmit}
            aria-labelledby="login-heading"
          >
            <h3 id="login-heading" className="flush">
              <Icon name="right-to-bracket" />
              Welcome back
            </h3>
            <p className="mb">
              Login with your email and password to reach your dashboard.
            </p>
            {loginError && (
              <div className="form-error" role="alert">
                {loginError}
              </div>
            )}
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="you@example.com"
                value={loginEmail}
                onChange={(e) => {
                  setLoginEmail(e.target.value);
                  setLoginError('');
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="pw-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showLoginPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setLoginError('');
                  }}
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
            <button
              type="submit"
              className="btn btn-pink btn-full"
              disabled={loginSubmitting}
            >
              {loginSubmitting ? 'Logging in…' : 'Login'}
              {!loginSubmitting && <Icon name="arrow-right" />}
            </button>
            <p className="mt-sm" style={{ fontSize: '.8rem', textAlign: 'center' }}>
              New here?{' '}
              <button
                type="button"
                className="inline-btn pink"
                onClick={() => handleTabChange('register')}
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
          <form
            className="card"
            onSubmit={handleRegisterSubmit}
            aria-labelledby="register-heading"
          >
            <h3 id="register-heading" className="flush">
              <Icon name="user-plus" />
              Create your account
            </h3>
            <p className="mb">
              Registration is for residents. Admin accounts are created with a
              seed script.
            </p>
            {regError && (
              <div className="form-error" role="alert">
                {regError}
              </div>
            )}
            <div className="field">
              <label htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                name="fullName"
                type="text"
                required
                autoComplete="name"
                placeholder="Asha Verma"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setRegError('');
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="you@example.com"
                value={regEmail}
                onChange={(e) => {
                  setRegEmail(e.target.value);
                  setRegError('');
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="reg-password">Password</label>
              <div className="pw-wrap">
                <input
                  id="reg-password"
                  name="password"
                  type={showRegPw ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={8}
                  aria-describedby="reg-pw-help"
                  placeholder="Minimum 8 characters"
                  value={regPassword}
                  onChange={(e) => {
                    setRegPassword(e.target.value);
                    setRegError('');
                  }}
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
              <label htmlFor="reg-state">State / Union Territory</label>
              <select
                id="reg-state"
                name="state"
                required
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setRegError('');
                }}
              >
                <option value="" disabled>
                  Select your state or union territory
                </option>
                <optgroup label="States (28)">
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Union Territories (8)">
                  {UNION_TERRITORIES.map((ut) => (
                    <option key={ut} value={ut}>
                      {ut}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <button
              type="submit"
              className="btn btn-pink btn-full"
              disabled={regSubmitting}
            >
              {regSubmitting ? 'Creating account…' : 'Create account'}
              {!regSubmitting && <Icon name="arrow-right" />}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
