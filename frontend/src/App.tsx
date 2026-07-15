import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { RequirePermission } from './auth/RequirePermission';
import { Layout } from './components/Layout';
import { PageLoader } from './components/PageLoader';
import { Login } from './pages/Login';

// Lazy loading the page components
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const CRM = lazy(() => import('./pages/CRM').then(m => ({ default: m.CRM })));
const CustomerRegistrationPage = lazy(() => import('./customer/CustomerRegistrationPage').then(m => ({ default: m.CustomerRegistrationPage })));
const CustomerDossier = lazy(() => import('./customer/CustomerDossier').then(m => ({ default: m.CustomerDossier })));
const Sales = lazy(() => import('./pages/Sales').then(m => ({ default: m.Sales })));
const SaleComposerPage = lazy(() => import('./sales/SaleComposerPage').then(m => ({ default: m.SaleComposerPage })));
const SaleReceipt = lazy(() => import('./sales/SaleReceipt').then(m => ({ default: m.SaleReceipt })));
const FinanceDashboard = lazy(() => import('./pages/finance/FinanceDashboard').then(m => ({ default: m.FinanceDashboard })));
const Calendar = lazy(() => import('./pages/Calendar').then(m => ({ default: m.Calendar })));
const OSValidator = lazy(() => import('./pages/OSValidator').then(m => ({ default: m.OSValidator })));
const NewRepairOrder = lazy(() => import('./pages/NewRepairOrder').then(m => ({ default: m.NewRepairOrder })));
const Inventory = lazy(() => import('./pages/Inventory').then(m => ({ default: m.Inventory })));
const Professionals = lazy(() => import('./pages/Professionals').then(m => ({ default: m.Professionals })));
const ProfessionalRegistrationPage = lazy(() => import('./pages/ProfessionalRegistrationPage').then(m => ({ default: m.ProfessionalRegistrationPage })));
const Catalog = lazy(() => import('./pages/Catalog').then(m => ({ default: m.Catalog })));
const NewLens = lazy(() => import('./pages/NewLens').then(m => ({ default: m.NewLens })));
const Pupilometry = lazy(() => import('./pages/Pupilometry').then(m => ({ default: m.Pupilometry })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const Team = lazy(() => import('./pages/Team').then(m => ({ default: m.Team })));
const TeamMemberRegistrationPage = lazy(() => import('./pages/TeamMemberRegistrationPage').then(m => ({ default: m.TeamMemberRegistrationPage })));
const Campaigns = lazy(() => import('./pages/Campaigns').then(m => ({ default: m.Campaigns })));
const MyPerformance = lazy(() => import('./pages/MyPerformance').then(m => ({ default: m.MyPerformance })));
const Profile = lazy(() => import('./pages/Profile').then(m => ({ default: m.Profile })));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<Layout />}>
              <Route index element={
                <Suspense fallback={<PageLoader />}>
                  <Dashboard />
                </Suspense>
              } />
              
              <Route path="crm" element={
                <RequirePermission permissions={['CUSTOMERS_READ']}>
                  <Suspense fallback={<PageLoader />}>
                    <CRM />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="crm/new" element={
                <RequirePermission permissions={['CUSTOMERS_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <CustomerRegistrationPage />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="crm/:customerId/edit" element={
                <RequirePermission permissions={['CUSTOMERS_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <CustomerRegistrationPage />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="crm/:customerId" element={
                <RequirePermission permissions={['CUSTOMERS_READ']}>
                  <Suspense fallback={<PageLoader />}>
                    <CustomerDossier />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="sales" element={
                <RequirePermission permissions={['SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <Sales />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="sales/new" element={
                <RequirePermission permissions={['SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <SaleComposerPage />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="sales/:saleId/edit" element={
                <RequirePermission permissions={['SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <SaleComposerPage />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="sales/:saleId/receipt" element={
                <RequirePermission permissions={['SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <SaleReceipt />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="financeiro" element={
                <Suspense fallback={<PageLoader />}>
                  <FinanceDashboard />
                </Suspense>
              } />

              <Route path="calendar" element={
                <RequirePermission permissions={['SCHEDULE_READ']}>
                  <Suspense fallback={<PageLoader />}>
                    <Calendar />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="os" element={
                <RequirePermission permissions={['OS_READ']}>
                  <Suspense fallback={<PageLoader />}>
                    <OSValidator />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="os/new" element={
                <RequirePermission permissions={['OS_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <NewRepairOrder />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="inventory" element={
                <RequirePermission permissions={['INVENTORY_READ']}>
                  <Suspense fallback={<PageLoader />}>
                    <Inventory />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="professionals" element={
                <RequirePermission permissions={['CUSTOMERS_READ', 'SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <Professionals />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="professionals/new" element={
                <RequirePermission permissions={['CUSTOMERS_WRITE', 'SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <ProfessionalRegistrationPage />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="professionals/:id/edit" element={
                <RequirePermission permissions={['CUSTOMERS_WRITE', 'SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <ProfessionalRegistrationPage />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="catalog" element={
                <RequirePermission permissions={['SETTINGS_WRITE', 'SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <Catalog />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="catalog/new" element={
                <RequirePermission permissions={['SETTINGS_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <NewLens />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="pupilometry" element={
                <RequirePermission permissions={['OS_WRITE', 'SALES_CREATE']}>
                  <Suspense fallback={<PageLoader />}>
                    <Pupilometry />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="settings" element={
                <RequirePermission permissions={['SETTINGS_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <Settings />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="team" element={
                <RequirePermission permissions={['TEAM_READ']}>
                  <Suspense fallback={<PageLoader />}>
                    <Team />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="team/new" element={
                <RequirePermission permissions={['TEAM_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <TeamMemberRegistrationPage />
                  </Suspense>
                </RequirePermission>
              } />
              <Route path="team/:memberId/edit" element={
                <RequirePermission permissions={['TEAM_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <TeamMemberRegistrationPage />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="campaigns" element={
                <RequirePermission permissions={['SETTINGS_WRITE']}>
                  <Suspense fallback={<PageLoader />}>
                    <Campaigns />
                  </Suspense>
                </RequirePermission>
              } />

              <Route path="performance" element={
                <Suspense fallback={<PageLoader />}>
                  <MyPerformance />
                </Suspense>
              } />
              <Route path="profile" element={
                <Suspense fallback={<PageLoader />}>
                  <Profile />
                </Suspense>
              } />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
