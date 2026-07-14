import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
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
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';
import { TeamMemberRegistrationPage } from './pages/TeamMemberRegistrationPage';
import { Campaigns } from './pages/Campaigns';
import { MyPerformance } from './pages/MyPerformance';
import { Profile } from './pages/Profile';
import { Login } from './pages/Login';

function App() {
  return (
    <AuthProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="crm" element={<CRM />} />
          <Route path="crm/new" element={<CustomerRegistrationPage />} />
          <Route path="crm/:customerId/edit" element={<CustomerRegistrationPage />} />
          <Route path="crm/:customerId" element={<CustomerDossier />} />
          <Route path="sales" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><Sales /></RequireRole>} />
          <Route path="sales/new" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><SaleComposerPage /></RequireRole>} />
          <Route path="sales/:saleId/edit" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><SaleComposerPage /></RequireRole>} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="os" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><OSValidator /></RequireRole>} />
          <Route path="os/new" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><NewRepairOrder /></RequireRole>} />
          <Route path="inventory" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><Inventory /></RequireRole>} />
          <Route path="professionals" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><Professionals /></RequireRole>} />
          <Route path="professionals/new" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><ProfessionalRegistrationPage /></RequireRole>} />
          <Route path="professionals/:id/edit" element={<RequireRole roles={['ADMIN', 'CONSULTANT']}><ProfessionalRegistrationPage /></RequireRole>} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="catalog/new" element={<NewLens />} />
          <Route path="pupilometry" element={<Pupilometry />} />
          <Route path="settings" element={<RequireRole roles={['ADMIN']}><Settings /></RequireRole>} />
          <Route path="team" element={<RequireRole roles={['ADMIN']}><Team /></RequireRole>} />
          <Route path="team/new" element={<RequireRole roles={['ADMIN']}><TeamMemberRegistrationPage /></RequireRole>} />
          <Route path="team/:memberId/edit" element={<RequireRole roles={['ADMIN']}><TeamMemberRegistrationPage /></RequireRole>} />
          <Route path="campaigns" element={<RequireRole roles={['ADMIN', 'MARKETING']}><Campaigns /></RequireRole>} />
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
