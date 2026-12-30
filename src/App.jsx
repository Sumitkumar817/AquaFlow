import { useState } from 'react';
import {
  INITIAL_ADMIN_COMPLAINTS,
  INITIAL_ALERTS,
  INITIAL_COMPLAINTS,
  INITIAL_READINGS,
} from './data/mockData';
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

export function App() {
  const [activePage, navigate] = useHashRoute();
  const [userName, setUserName] = useState('Asha');
  const [readings, setReadings] = useState(INITIAL_READINGS);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [complaints, setComplaints] = useState(INITIAL_COMPLAINTS);
  const [adminComplaints, setAdminComplaints] = useState(
    INITIAL_ADMIN_COMPLAINTS
  );

  const unreadCount = alerts.filter((alert) => alert.unread).length;

  const handleAddReading = (reading) => {
    setReadings((prev) => [reading, ...prev]);
  };

  const handleMarkAlertRead = (alertId) => {
    setAlerts((prev) =>
      prev.map((alert) =>
        alert.id === alertId ? { ...alert, unread: false } : alert
      )
    );
  };

  const handleAddComplaint = (complaint) => {
    setComplaints((prev) => [complaint, ...prev]);
  };

  const handleAdvanceComplaintStatus = (complaintId) => {
    setAdminComplaints((prev) =>
      prev.map((item) => {
        if (item.id !== complaintId) return item;
        if (item.status === 'Open') return { ...item, status: 'In progress' };
        if (item.status === 'In progress') return { ...item, status: 'Resolved' };
        return item;
      })
    );
  };

  const renderPage = () => {
    switch (activePage) {
      case 'login':
        return (
          <LoginPage onNavigate={navigate} onAuthSuccess={setUserName} />
        );
      case 'dashboard':
        return (
          <DashboardPage
            userName={userName}
            unreadCount={unreadCount}
            onNavigate={navigate}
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
            onNavigate={navigate}
          />
        );
      case 'forecast':
        return <ForecastPage onNavigate={navigate} />;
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
        return <HomePage onNavigate={navigate} />;
    }
  };

  return (
    <div className="app-shell">
      <Navbar activePage={activePage} onNavigate={navigate} />
      {renderPage()}
      <Footer />
    </div>
  );
}

export default App;
