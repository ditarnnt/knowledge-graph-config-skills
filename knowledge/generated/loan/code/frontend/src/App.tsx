/**
 * Implements: TC-01, LON-F31, SEC-02
 * Route table. Every authenticated route is wrapped in <ProtectedRoute roles=[...]>, mirroring the backend's
 * requireRole(...) rules. /offer/:token is public (SC-10) and has no layout.
 */
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { ALL_ROLES, REPORT_ROLES, WORKING_ROLES } from './auth/roles';
import { Layout } from './components/Layout';
import { ParametersPage } from './pages/admin/ParametersPage';
import { UsersPage } from './pages/admin/UsersPage';
import { ApplicationDetailPage } from './pages/ApplicationDetailPage';
import { ApplicationFormPage } from './pages/ApplicationFormPage';
import { ApprovalPage } from './pages/ApprovalPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { CreditPage } from './pages/CreditPage';
import { DisbursementPage } from './pages/DisbursementPage';
import { HomeRedirect } from './pages/HomeRedirect';
import { LeadsPage } from './pages/LeadsPage';
import { LettersPage } from './pages/LettersPage';
import { LoginPage } from './pages/LoginPage';
import { MyWorkPage } from './pages/MyWorkPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OfferPage } from './pages/OfferPage';
import { RecontestPage } from './pages/RecontestPage';
import { ReportsPage } from './pages/ReportsPage';
import { SearchPage } from './pages/SearchPage';
import { SimulationPage } from './pages/SimulationPage';
import { TasksPage } from './pages/TasksPage';
import { VerificationPage } from './pages/VerificationPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/offer/:token" element={<OfferPage />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<HomeRedirect />} />
        <Route path="work" element={<ProtectedRoute roles={WORKING_ROLES}><MyWorkPage /></ProtectedRoute>} />
        <Route path="leads" element={<ProtectedRoute roles={['SALES_OFFICER', 'SALES_SUPERVISOR']}><LeadsPage /></ProtectedRoute>} />
        <Route path="applications/new" element={<ProtectedRoute roles={['SALES_OFFICER']}><ApplicationFormPage /></ProtectedRoute>} />
        <Route path="applications/:id/edit" element={<ProtectedRoute roles={['SALES_OFFICER']}><ApplicationFormPage /></ProtectedRoute>} />
        <Route path="applications/:id" element={<ProtectedRoute roles={ALL_ROLES}><ApplicationDetailPage /></ProtectedRoute>} />
        <Route path="applications/:id/verification" element={<ProtectedRoute roles={ALL_ROLES}><VerificationPage /></ProtectedRoute>} />
        <Route path="applications/:id/credit" element={<ProtectedRoute roles={ALL_ROLES}><CreditPage /></ProtectedRoute>} />
        <Route path="applications/:id/approval" element={<ProtectedRoute roles={ALL_ROLES}><ApprovalPage /></ProtectedRoute>} />
        <Route path="applications/:id/letters" element={<ProtectedRoute roles={ALL_ROLES}><LettersPage /></ProtectedRoute>} />
        <Route path="applications/:id/disbursement" element={<ProtectedRoute roles={ALL_ROLES}><DisbursementPage /></ProtectedRoute>} />
        <Route path="applications/:id/recontest" element={<ProtectedRoute roles={ALL_ROLES}><RecontestPage /></ProtectedRoute>} />
        <Route path="search" element={<ProtectedRoute roles={ALL_ROLES}><SearchPage /></ProtectedRoute>} />
        <Route path="simulation" element={<ProtectedRoute roles={ALL_ROLES}><SimulationPage /></ProtectedRoute>} />
        <Route path="tasks" element={<ProtectedRoute roles={['SALES_SUPERVISOR']}><TasksPage /></ProtectedRoute>} />
        <Route path="reports" element={<ProtectedRoute roles={REPORT_ROLES}><ReportsPage /></ProtectedRoute>} />
        <Route path="audit" element={<ProtectedRoute roles={['BUSINESS_ADMIN', 'MONITORING_USER']}><AuditLogPage /></ProtectedRoute>} />
        <Route path="admin/parameters" element={<ProtectedRoute roles={['BUSINESS_ADMIN']}><ParametersPage /></ProtectedRoute>} />
        <Route path="admin/users" element={<ProtectedRoute roles={['USER_ADMIN']}><UsersPage /></ProtectedRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
