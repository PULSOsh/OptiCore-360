import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { RequirePermission } from './auth/RequirePermission';
import { Layout } from './components/Layout';
import { CustomerDossier } from './customer/CustomerDossier';
import { CustomerRegistrationPage } from './customer/CustomerRegistrationPage';
import { Calendar } from './pages/Calendar';
import { CRM } from './pages/CRM';
import { Dashboard } from './pages/Dashboard';
import { OSValidator } from './pages/OSValidator';
import { NewRepairOrder } from './pages/NewRepairOrder';
import { Catalog } from './pages/Catalog';
import { Inventory } from './pages/Inventory';
import { Professionals } from './pages/Professionals';
import { ProfessionalRegistrationPage } from './pages/ProfessionalRegistrationPage';
import { NewLens } from './pages/NewLens';
import { Pupilometry } from './pages/Pupilometry';
import { Sales } from './pages/Sales';
import { SaleComposerPage } from './sales/SaleComposerPage';
import { SaleReceipt } from './sales/SaleReceipt';
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';
import { TeamMemberRegistrationPage } from './pages/TeamMemberRegistrationPage';
import { Campaigns } from './pages/Campaigns';
import { MyPerformance } from './pages/MyPerformance';
import { Profile } from './pages/Profile';
import { Login } from './pages/Login';
import { FinanceDashboard } from './pages/finance/FinanceDashboard';

function App() {
  return (
    <AuthProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="crm" element={<RequirePermission permissions={['CUSTOMERS_READ']}><CRM /></RequirePermission>} />
          <Route path="crm/new" element={<RequirePermission permissions={['CUSTOMERS_WRITE']}><CustomerRegistrationPage /></RequirePermission>} />
          <Route path="crm/:customerId/edit" element={<RequirePermission permissions={['CUSTOMERS_WRITE']}><CustomerRegistrationPage /></RequirePermission>} />
          <Route path="crm/:customerId" element={<RequirePermission permissions={['CUSTOMERS_READ']}><CustomerDossier /></RequirePermission>} />
          <Route path="sales" element={<RequirePermission permissions={['SALES_CREATE']}><Sales /></RequirePermission>} />
          <Route path="sales/new" element={<RequirePermission permissions={['SALES_CREATE']}><SaleComposerPage /></RequirePermission>} />
          <Route path="sales/:saleId/edit" element={<RequirePermission permissions={['SALES_CREATE']}><SaleComposerPage /></RequirePermission>} />
          <Route path="sales/:saleId/receipt" element={<RequirePermission permissions={['SALES_CREATE']}><SaleReceipt /></RequirePermission>} />
          <Route path="financeiro" element={<FinanceDashboard />} />
          <Route path="calendar" element={<RequirePermission permissions={['SCHEDULE_READ']}><Calendar /></RequirePermission>} />
          <Route path="os" element={<RequirePermission permissions={['OS_READ']}><OSValidator /></RequirePermission>} />
          <Route path="os/new" element={<RequirePermission permissions={['OS_WRITE']}><NewRepairOrder /></RequirePermission>} />
          <Route path="inventory" element={<RequirePermission permissions={['INVENTORY_READ']}><Inventory /></RequirePermission>} />
          <Route path="professionals" element={<RequirePermission permissions={['CUSTOMERS_READ', 'SALES_CREATE']}><Professionals /></RequirePermission>} />
          <Route path="professionals/new" element={<RequirePermission permissions={['CUSTOMERS_WRITE', 'SALES_CREATE']}><ProfessionalRegistrationPage /></RequirePermission>} />
          <Route path="professionals/:id/edit" element={<RequirePermission permissions={['CUSTOMERS_WRITE', 'SALES_CREATE']}><ProfessionalRegistrationPage /></RequirePermission>} />
          <Route path="catalog" element={<RequirePermission permissions={['SETTINGS_WRITE', 'SALES_CREATE']}><Catalog /></RequirePermission>} />
          <Route path="catalog/new" element={<RequirePermission permissions={['SETTINGS_WRITE']}><NewLens /></RequirePermission>} />
          <Route path="pupilometry" element={<RequirePermission permissions={['OS_WRITE', 'SALES_CREATE']}><Pupilometry /></RequirePermission>} />
          <Route path="settings" element={<RequirePermission permissions={['SETTINGS_WRITE']}><Settings /></RequirePermission>} />
          <Route path="team" element={<RequirePermission permissions={['TEAM_READ']}><Team /></RequirePermission>} />
          <Route path="team/new" element={<RequirePermission permissions={['TEAM_WRITE']}><TeamMemberRegistrationPage /></RequirePermission>} />
          <Route path="team/:memberId/edit" element={<RequirePermission permissions={['TEAM_WRITE']}><TeamMemberRegistrationPage /></RequirePermission>} />
          <Route path="campaigns" element={<RequirePermission permissions={['SETTINGS_WRITE']}><Campaigns /></RequirePermission>} />
          <Route path="performance" element={<MyPerformance />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
        </Route>
      </Routes>
    </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
