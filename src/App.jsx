import { useEffect, useState } from 'react';
import {
  INITIAL_ADMIN_COMPLAINTS,
  INITIAL_ALERTS,
  INITIAL_COMPLAINTS,
  INITIAL_READINGS,
} from './data/mockData';
import { fetchCurrentUser, logoutUser } from './api/auth';
import {
  advanceComplaintStatus,
  createComplaint,
  createReading,
  fetchAlerts,
  fetchComplaints,
  fetchReadings,
  markAlertRead,
} from './api/data';
import { useHashRoute } from './hooks/useHashRoute';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReadingsPage } from './pages/ReadingsPage';
import { AlertsPage } from './pages/AlertsPage';
import { ForecastPage } from './pages/ForecastPage';
import { ComplaintsPage } from './pages/ComplaintsPage';
import { AdminPage } from './pages/AdminPage';

const PUBLIC_PAGES = new Set(['home', 'login']);

export function App() {
  const [activePage, navigate] = useHashRoute();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [pendingPage, setPendingPage] = useState(null);
  const [readings, setReadings] = useState(INITIAL_READINGS);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [complaints, setComplaints] = useState(INITIAL_COMPLAINTS);
  const [adminComplaints, setAdminComplaints] = useState(
    INITIAL_ADMIN_COMPLAINTS
  );

  // Restore session from HttpOnly cookie on initial load
  useEffect(() => {
    let active = true;
    fetchCurrentUser()
      .then((data) => {
        if (active && data?.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        // Stay signed out if unauthenticated or backend is offline
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Redirect direct URL access to protected tabs to Login when signed out
  useEffect(() => {
    if (authChecked && !user && !PUBLIC_PAGES.has(activePage)) {
      setPendingPage(activePage);
      navigate('login');
    }
  }, [authChecked, user, activePage, navigate]);

  // Load user's MongoDB records whenever authenticated user changes
  useEffect(() => {
    if (!user) {
      setReadings(INITIAL_READINGS);
      setAlerts(INITIAL_ALERTS);
      setComplaints(INITIAL_COMPLAINTS);
      setAdminComplaints(INITIAL_ADMIN_COMPLAINTS);
      return;
    }

    let active = true;
    Promise.all([fetchReadings(), fetchAlerts(), fetchComplaints()])
      .then(([rData, aData, cData]) => {
        if (!active) return;
        setReadings(rData.readings ?? []);
        setAlerts(aData.alerts ?? []);
        setComplaints(cData.complaints ?? []);
        setAdminComplaints(cData.complaints ?? []);
      })
      .catch(() => {
        // Keep current view state if fetch fails
      });

    return () => {
      active = false;
    };
  }, [user]);

  const unreadCount = alerts.filter((alert) => alert.unread).length;
  const userName = user?.fullName?.trim().split(/\s+/)[0] || 'Asha';

  const safeNavigate = (target) => {
    if (!PUBLIC_PAGES.has(target) && !user) {
      setPendingPage(target);
      navigate('login');
      return;
    }
    if (target === 'login') {
      setPendingPage(null);
    }
    navigate(target);
  };

  const handleAuthSuccess = (authenticatedUser) => {
    const destination = pendingPage || 'dashboard';
    setUser(authenticatedUser);
    setPendingPage(null);
    navigate(destination);
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session state even if network request fails
    }
    setUser(null);
    setPendingPage(null);
    navigate('login');
  };

  const handleAddReading = async (reading) => {
    if (!user) {
      setReadings((prev) => [reading, ...prev]);
      return;
    }
    try {
      const data = await createReading({
        date: reading.date,
        litres: reading.litres,
        category: reading.category,
      });
      if (data.reading) {
        setReadings((prev) => [data.reading, ...prev]);
      }
      if (data.alert) {
        setAlerts((prev) => [data.alert, ...prev]);
      }
    } catch {
      setReadings((prev) => [reading, ...prev]);
    }
  };

  const handleMarkAlertRead = async (alertId) => {
    setAlerts((prev) =>
      prev.map((alert) =>
        alert.id === alertId ? { ...alert, unread: false } : alert
      )
    );
    if (user && typeof alertId === 'string') {
      try {
        await markAlertRead(alertId);
      } catch {
        // Already updated optimistically
      }
    }
  };

  const handleAddComplaint = async (complaint) => {
    if (!user) {
      setComplaints((prev) => [complaint, ...prev]);
      return;
    }
    try {
      const data = await createComplaint({
        description: complaint.description,
        date: complaint.date,
      });
      if (data.complaint) {
        setComplaints((prev) => [data.complaint, ...prev]);
        setAdminComplaints((prev) => [data.complaint, ...prev]);
      }
    } catch {
      setComplaints((prev) => [complaint, ...prev]);
    }
  };

  const handleAdvanceComplaintStatus = async (complaintId) => {
    if (user && typeof complaintId === 'string') {
      try {
        const data = await advanceComplaintStatus(complaintId);
        if (data.complaint) {
          setAdminComplaints((prev) =>
            prev.map((item) =>
              item.id === complaintId ? data.complaint : item
            )
          );
          setComplaints((prev) =>
            prev.map((item) =>
              item.id === complaintId ? data.complaint : item
            )
          );
          return;
        }
      } catch {
        // Fall back to local transition below
      }
    }

    setAdminComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== complaintId) return item;
        if (item.status === 'Open') return { ...item, status: 'In progress' };
        if (item.status === 'In progress') return { ...item, status: 'Resolved' };
        return item;
      })
    );
  };

  const redirectMessage = pendingPage
    ? 'Please log in to access this page.'
    : '';

  const renderPage = () => {
    if (!PUBLIC_PAGES.has(activePage) && !user) {
      if (!authChecked) {
        return (
          <main className="page">
            <div className="wrap page-top login-wrap">
              <div className="card" role="status">
                <p>Checking session…</p>
              </div>
            </div>
          </main>
        );
      }
      return (
        <LoginPage
          user={user}
          redirectMessage={redirectMessage}
          onNavigate={safeNavigate}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
        />
      );
    }

    switch (activePage) {
      case 'login':
        return (
          <LoginPage
            user={user}
            redirectMessage={redirectMessage}
            onNavigate={safeNavigate}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
          />
        );
      case 'dashboard':
        return (
          <DashboardPage
            userName={userName}
            unreadCount={unreadCount}
            onNavigate={safeNavigate}
          />
        );
      case 'readings':
        return (
          <ReadingsPage readings={readings} onAddReading={handleAddReading} />
        );
      case 'alerts':
        return (
          <AlertsPage
            alerts={alerts}
            onMarkRead={handleMarkAlertRead}
            onNavigate={safeNavigate}
          />
        );
      case 'forecast':
        return <ForecastPage onNavigate={safeNavigate} />;
      case 'complaints':
        return (
          <ComplaintsPage
            complaints={complaints}
            onAddComplaint={handleAddComplaint}
          />
        );
      case 'admin':
        return (
          <AdminPage
            complaints={adminComplaints}
            onAdvanceStatus={handleAdvanceComplaintStatus}
          />
        );
      case 'home':
      default:
        return <HomePage onNavigate={safeNavigate} />;
    }
  };

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        user={user}
        onNavigate={safeNavigate}
        onLogout={handleLogout}
      />
      {renderPage()}
      <Footer />
    </div>
  );
}

export default App;
