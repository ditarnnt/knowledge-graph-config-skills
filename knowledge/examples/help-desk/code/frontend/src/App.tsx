/**
 * Route table. Every authenticated route is wrapped in <ProtectedRoute roles=[...]>,
 * mirroring the backend's requireRole(...) rules.
 */
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Layout } from './components/Layout';
import { AgentQueuePage } from './pages/AgentQueuePage';
import { AllTicketsPage } from './pages/AllTicketsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { CategoriesPage } from './pages/admin/CategoriesPage';
import { ParametersPage } from './pages/admin/ParametersPage';
import { UsersPage } from './pages/admin/UsersPage';
import { DashboardPage } from './pages/DashboardPage';
import { HomeRedirect } from './pages/HomeRedirect';
import { LoginPage } from './pages/LoginPage';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { NewTicketPage } from './pages/NewTicketPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TicketDetailPage } from './pages/TicketDetailPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="tickets/mine" element={<ProtectedRoute roles={['REQUESTER']}><MyTicketsPage /></ProtectedRoute>} />
        <Route path="tickets/new" element={<ProtectedRoute roles={['REQUESTER']}><NewTicketPage /></ProtectedRoute>} />
        <Route path="tickets/:id" element={<ProtectedRoute><TicketDetailPage /></ProtectedRoute>} />
        <Route path="tickets" element={<ProtectedRoute roles={['SUPERVISOR', 'ADMIN']}><AllTicketsPage /></ProtectedRoute>} />
        <Route path="queue" element={<ProtectedRoute roles={['AGENT']}><AgentQueuePage /></ProtectedRoute>} />
        <Route path="dashboard" element={<ProtectedRoute roles={['SUPERVISOR', 'ADMIN']}><DashboardPage /></ProtectedRoute>} />
        <Route path="audit" element={<ProtectedRoute roles={['SUPERVISOR', 'ADMIN']}><AuditLogPage /></ProtectedRoute>} />
        <Route path="admin/categories" element={<ProtectedRoute roles={['ADMIN']}><CategoriesPage /></ProtectedRoute>} />
        <Route path="admin/parameters" element={<ProtectedRoute roles={['ADMIN']}><ParametersPage /></ProtectedRoute>} />
        <Route path="admin/users" element={<ProtectedRoute roles={['ADMIN']}><UsersPage /></ProtectedRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
