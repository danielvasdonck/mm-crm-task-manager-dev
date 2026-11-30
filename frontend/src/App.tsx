import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import Dashboard from './pages/Dashboard';
import ClientsList from './pages/clients/ClientsList';
import ClientDetail from './pages/clients/ClientDetail';
import DealsPipeline from './pages/deals/DealsPipeline';
import LeadsList from './pages/leads/LeadList';
import LeadDetail from './pages/leads/LeadDetail';
import SalesPage from './pages/Sales';
import Login from './pages/Login';
import UsersPage from './pages/Users';
import TasksPage from './pages/Tasks';
import ReviewQueuePage from './pages/ReviewQueue';
import MorningIntelligencePage from './pages/MorningIntelligence';

import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/clients" element={<ClientsList />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/deals" element={<DealsPipeline />} />
          <Route path="/leads" element={<LeadsList />} />
          <Route path="/leads/:id" element={<LeadDetail />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/review" element={<ReviewQueuePage />} />
          <Route path="/intelligence" element={<MorningIntelligencePage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/sales" element={<SalesPage />} />
        </Route>
      </Route>
    </Routes>
    </ErrorBoundary>
  );
}
