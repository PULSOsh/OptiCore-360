import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { Layout } from './components/Layout';
import { CustomerDossier } from './customer/CustomerDossier';
import { CustomerRegistrationPage } from './customer/CustomerRegistrationPage';
import { Calendar } from './pages/Calendar';
import { CRM } from './pages/CRM';
import { Dashboard } from './pages/Dashboard';
import { OSValidator } from './pages/OSValidator';
import { NewRepairOrder } from './pages/NewRepairOrder';
import { Catalog } from './pages/Catalog';
import { NewLens } from './pages/NewLens';
import { Pupilometry } from './pages/Pupilometry';
import { Sales } from './pages/Sales';
import { SaleComposerPage } from './sales/SaleComposerPage';
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';
import { MyPerformance } from './pages/MyPerformance';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="crm" element={<CRM />} />
          <Route path="crm/new" element={<CustomerRegistrationPage />} />
          <Route path="crm/:customerId/edit" element={<CustomerRegistrationPage />} />
          <Route path="crm/:customerId" element={<CustomerDossier />} />
          <Route path="sales" element={<Sales />} />
          <Route path="sales/new" element={<SaleComposerPage />} />
          <Route path="sales/:saleId/edit" element={<SaleComposerPage />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="os" element={<OSValidator />} />`r`n          <Route path="os/new" element={<NewRepairOrder />} />
          <Route path="catalog" element={<Catalog />} />`r`n          <Route path="catalog/new" element={<NewLens />} />
          <Route path="pupilometry" element={<Pupilometry />} />
          <Route path="settings" element={<Settings />} />`r`n          <Route path="team" element={<Team />} />`r`n          <Route path="performance" element={<MyPerformance />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;