import { NAV_ITEMS } from '../data/mockData';
import { Icon } from './Icon';

export function Navbar({ activePage, user, onNavigate, onLogout }) {
  const handleNavClick = (event, id) => {
    event.preventDefault();
    onNavigate(id);
  };

  return (
    <nav className="top-nav" aria-label="Main navigation">
      <div className="nav-in">
        <a
          className="logo"
          href="#/home"
          onClick={(e) => handleNavClick(e, 'home')}
        >
          <Icon name="droplet" />
          AquaFlow
        </a>
        <div className="nav-links">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <a
                key={item.id}
                href={`#/${item.id}`}
                className={isActive ? 'active' : undefined}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => handleNavClick(e, item.id)}
              >
                <span className="txt">{item.label}</span>
              </a>
            );
          })}
        </div>
        {user ? (
          <button
            type="button"
            className="nav-cta"
            onClick={onLogout}
            title={`Signed in as ${user.email}`}
          >
            Logout
          </button>
        ) : (
          <a
            href="#/login"
            className={`nav-cta${activePage === 'login' ? ' active' : ''}`}
            aria-current={activePage === 'login' ? 'page' : undefined}
            onClick={(e) => handleNavClick(e, 'login')}
          >
            Login
          </a>
        )}
      </div>
    </nav>
  );
}
