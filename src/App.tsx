import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ChinesePage } from './modules/chinese/pages/ChinesePage';
import { FinancePage } from './modules/finance/pages/FinancePage';
import { HabitsPage } from './modules/habits/pages/HabitsPage';
import { TodayPage } from './modules/today/pages/TodayPage';
import { TrainingPage } from './modules/training/pages/TrainingPage';
import { MorePage } from './shell/MorePage';
import { SettingsPage } from './shell/SettingsPage';
import { TabBar } from './shell/TabBar';
import { UpdatePrompt } from './shell/UpdatePrompt';

export default function App() {
  return (
    <HashRouter>
      <main className="app with-tabs">
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/habitos" element={<HabitsPage />} />
          <Route path="/entreno" element={<TrainingPage />} />
          <Route path="/finanzas" element={<FinancePage />} />
          <Route path="/mas" element={<MorePage />} />
          <Route path="/chino" element={<ChinesePage />} />
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TabBar />
      <UpdatePrompt />
    </HashRouter>
  );
}
