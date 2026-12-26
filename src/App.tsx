import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AccountForm } from './modules/finance/pages/AccountForm';
import { ApplePayImport } from './modules/finance/pages/ApplePayImport';
import { FinanceHome } from './modules/finance/pages/FinanceHome';
import { InvestmentForm } from './modules/finance/pages/InvestmentForm';
import { Movements } from './modules/finance/pages/Movements';
import { SubscriptionForm } from './modules/finance/pages/SubscriptionForm';
import { Subscriptions } from './modules/finance/pages/Subscriptions';
import { TransactionForm } from './modules/finance/pages/TransactionForm';
import { Wealth } from './modules/finance/pages/Wealth';
import { ArchivedHabits } from './modules/habits/pages/ArchivedHabits';
import { HabitDetail } from './modules/habits/pages/HabitDetail';
import { HabitForm } from './modules/habits/pages/HabitForm';
import { HabitsPage } from './modules/habits/pages/HabitsPage';
import { TodayPage } from './modules/today/pages/TodayPage';
import { WeekPage } from './modules/week/pages/WeekPage';
import { ExerciseForm } from './modules/training/pages/ExerciseForm';
import { ExerciseProgress } from './modules/training/pages/ExerciseProgress';
import { ExerciseLibrary } from './modules/training/pages/ExerciseLibrary';
import { HistoryPage } from './modules/training/pages/HistoryPage';
import { LiveWorkout } from './modules/training/pages/LiveWorkout';
import { MealForm } from './modules/training/pages/MealForm';
import { MealsPage } from './modules/training/pages/MealsPage';
import { SavedMealForm } from './modules/nutrition/pages/SavedMealForm';
import { SavedMealsPage } from './modules/nutrition/pages/SavedMealsPage';
import { EnergyPage } from './modules/nutrition/pages/EnergyPage';
import { HealthPage } from './modules/health/pages/HealthPage';
import { PhotoCompare } from './modules/training/pages/PhotoCompare';
import { PhotoDetail } from './modules/training/pages/PhotoDetail';
import { ProgressPage } from './modules/training/pages/ProgressPage';
import { RoutineForm } from './modules/training/pages/RoutineForm';
import { TrainingPage } from './modules/training/pages/TrainingPage';
import { WorkoutDetail } from './modules/training/pages/WorkoutDetail';
import { WorkoutEdit } from './modules/training/pages/WorkoutEdit';
import { MorePage } from './shell/MorePage';
import { NavTransitions } from './shell/NavTransitions';
import { RouteBackdrop } from './shell/RouteBackdrop';
import { UndoToast } from './shell/UndoToast';
import { SettingsPage } from './shell/SettingsPage';
import { Sidebar } from './shell/Sidebar';
import { SplitLayout } from './shell/SplitLayout';
import { TabBar } from './shell/TabBar';
import { UpdatePrompt } from './shell/UpdatePrompt';
import { PushSync } from './modules/reminders/hooks/usePush';
import { WidgetSync } from './modules/widget/hooks/useWidgetSync';
import { Loading } from './shared/ui';
import { SyncAgent } from './modules/sync/hooks/SyncAgent';

// Chino loads on first visit (it brings the FSRS scheduler); its files are precached, so it works offline.
const ChinesePage = lazy(() => import('./modules/chinese/pages/ChinesePage').then((m) => ({ default: m.ChinesePage })));
const DeckForm = lazy(() => import('./modules/chinese/pages/DeckForm').then((m) => ({ default: m.DeckForm })));
const DeckPage = lazy(() => import('./modules/chinese/pages/DeckPage').then((m) => ({ default: m.DeckPage })));
const DecksPage = lazy(() => import('./modules/chinese/pages/DecksPage').then((m) => ({ default: m.DecksPage })));
const ImportPage = lazy(() => import('./modules/chinese/pages/ImportPage').then((m) => ({ default: m.ImportPage })));
const NoteForm = lazy(() => import('./modules/chinese/pages/NoteForm').then((m) => ({ default: m.NoteForm })));
const StatsPage = lazy(() => import('./modules/chinese/pages/StatsPage').then((m) => ({ default: m.StatsPage })));
const WritePage = lazy(() => import('./modules/chinese/pages/WritePage').then((m) => ({ default: m.WritePage })));
const StudyPage = lazy(() => import('./modules/chinese/pages/StudyPage').then((m) => ({ default: m.StudyPage })));
const GuitarPage = lazy(() => import('./modules/guitar/pages/GuitarPage').then((m) => ({ default: m.GuitarPage })));
const GuitarPractice = lazy(() => import('./modules/guitar/pages/PracticePage').then((m) => ({ default: m.PracticePage })));
const GuitarChords = lazy(() => import('./modules/guitar/pages/ChordsPage').then((m) => ({ default: m.ChordsPage })));
const GuitarProgress = lazy(() => import('./modules/guitar/pages/ProgressPage').then((m) => ({ default: m.ProgressPage })));
// Inversiones loads on first visit too.
const TradingTrade = lazy(() => import('./modules/trading/pages/TradePage').then((m) => ({ default: m.TradePage })));
const TradingManual = lazy(() => import('./modules/trading/pages/ManualTradePage').then((m) => ({ default: m.ManualTradePage })));
const TradingJournal = lazy(() => import('./modules/trading/pages/JournalPage').then((m) => ({ default: m.JournalPage })));
const TradingStats = lazy(() => import('./modules/trading/pages/StatsPage').then((m) => ({ default: m.StatsPage })));
const TradingImport = lazy(() => import('./modules/trading/pages/ImportPage').then((m) => ({ default: m.ImportPage })));

export default function App() {
  return (
    <HashRouter>
      <main className="app with-tabs">
        <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/semana" element={<WeekPage />} />
          <Route path="/habitos" element={<HabitsPage />} />
          <Route path="/habitos/nuevo" element={<HabitForm />} />
          <Route path="/habitos/archivados" element={<ArchivedHabits />} />
          <Route path="/habitos/:id" element={<HabitDetail />} />
          <Route path="/habitos/:id/editar" element={<HabitForm />} />
          <Route path="/entreno" element={<TrainingPage />} />
          <Route path="/entreno/en-curso" element={<LiveWorkout />} />
          {/* List and detail side by side on a wide iPad (T90). */}
          <Route element={<SplitLayout listPath="/entreno/historial" list={<HistoryPage />} empty="Elige un entreno para verlo aquí." />}>
            <Route path="/entreno/historial" element={null} />
            <Route path="/entreno/historial/:id" element={<WorkoutDetail />} />
            <Route path="/entreno/historial/:id/editar" element={<WorkoutEdit />} />
          </Route>
          <Route path="/entreno/progreso" element={<ProgressPage />} />
          <Route path="/entreno/progreso/:exerciseId" element={<ExerciseProgress />} />
          <Route path="/entreno/fotos/comparar" element={<PhotoCompare />} />
          <Route path="/entreno/fotos/:id" element={<PhotoDetail />} />
          <Route path="/entreno/comidas" element={<MealsPage />} />
          <Route path="/entreno/comida/nueva" element={<MealForm />} />
          <Route path="/entreno/comida/:id" element={<MealForm />} />
          <Route path="/entreno/mis-comidas" element={<SavedMealsPage />} />
          <Route path="/entreno/nutricion" element={<EnergyPage />} />
          <Route path="/entreno/salud" element={<HealthPage />} />
          <Route path="/entreno/mis-comidas/nueva" element={<SavedMealForm />} />
          <Route path="/entreno/mis-comidas/:id" element={<SavedMealForm />} />
          <Route path="/entreno/ejercicios" element={<ExerciseLibrary />} />
          <Route path="/entreno/ejercicio/nuevo" element={<ExerciseForm />} />
          <Route path="/entreno/ejercicio/:id" element={<ExerciseForm />} />
          <Route path="/entreno/rutina/nueva" element={<RoutineForm />} />
          <Route path="/entreno/rutina/:id" element={<RoutineForm />} />
          <Route path="/finanzas" element={<FinanceHome />} />
          <Route element={<SplitLayout listPath="/finanzas/movimientos" list={<Movements />} empty="Elige un movimiento para verlo o editarlo aquí." />}>
            <Route path="/finanzas/movimientos" element={null} />
            <Route path="/finanzas/movimiento/:id" element={<TransactionForm />} />
          </Route>
          <Route path="/finanzas/nuevo" element={<TransactionForm />} />
          <Route path="/finanzas/suscripciones" element={<Subscriptions />} />
          <Route path="/finanzas/suscripcion/nueva" element={<SubscriptionForm />} />
          <Route path="/finanzas/suscripcion/:id" element={<SubscriptionForm />} />
          <Route path="/finanzas/patrimonio" element={<Wealth />} />
          <Route path="/finanzas/cuenta/nueva" element={<AccountForm />} />
          <Route path="/finanzas/cuenta/:id" element={<AccountForm />} />
          <Route path="/finanzas/inversion/nueva" element={<InvestmentForm />} />
          <Route path="/finanzas/inversion/:id" element={<InvestmentForm />} />
          <Route path="/finanzas/apple-pay" element={<ApplePayImport />} />
          <Route path="/mas" element={<MorePage />} />
          <Route path="/chino" element={<ChinesePage />} />
          <Route path="/chino/estudiar" element={<StudyPage />} />
          <Route path="/chino/escribir" element={<WritePage />} />
          <Route path="/chino/escribir/:id" element={<WritePage />} />
          <Route path="/chino/estadisticas" element={<StatsPage />} />
          <Route path="/chino/importar" element={<ImportPage />} />
          <Route element={<SplitLayout listPath="/chino/mazos" list={<DecksPage />} empty="Elige un mazo para ver sus palabras aquí." />}>
            <Route path="/chino/mazos" element={null} />
            <Route path="/chino/mazo/:id" element={<DeckPage />} />
            <Route path="/chino/mazo/:id/editar" element={<DeckForm />} />
          </Route>
          <Route path="/chino/mazo/nuevo" element={<DeckForm />} />
          <Route path="/chino/nota/nueva" element={<NoteForm />} />
          <Route path="/chino/nota/:id" element={<NoteForm />} />
          <Route element={<SplitLayout listPath="/inversiones" list={<TradingJournal />} empty="Elige una operación para verla aquí." />}>
            <Route path="/inversiones" element={null} />
            <Route path="/inversiones/operacion/:id" element={<TradingTrade />} />
          </Route>
          <Route path="/inversiones/estadisticas" element={<TradingStats />} />
          <Route path="/inversiones/importar" element={<TradingImport />} />
          <Route path="/inversiones/nueva" element={<TradingManual />} />
          <Route path="/guitarra" element={<GuitarPage />} />
          <Route path="/guitarra/practicar" element={<GuitarPractice />} />
          <Route path="/guitarra/acordes" element={<GuitarChords />} />
          <Route path="/guitarra/progreso" element={<GuitarProgress />} />
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <TabBar />
      <Sidebar />
      <NavTransitions />
      <RouteBackdrop />
      <UpdatePrompt />
      <UndoToast />
      <PushSync />
      <WidgetSync />
      <SyncAgent />
    </HashRouter>
  );
}
