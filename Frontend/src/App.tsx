import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { FeatureGate } from './plans/FeatureGate';
import { RegisterPage } from './pages/RegisterPage';

// Pages load their code when first opened (Phase 30): the first visit downloads
// the shell, the home and the login pages only. Layout shows a fallback meanwhile.
const AtsPage = lazy(() => import('./pages/AtsPage').then((m) => ({ default: m.AtsPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const JobsPage = lazy(() => import('./pages/JobsPage').then((m) => ({ default: m.JobsPage })));
const MyJobsPage = lazy(() => import('./pages/MyJobsPage').then((m) => ({ default: m.MyJobsPage })));
const ForgotPasswordPage = lazy(() => import('./pages/PasswordResetPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/PasswordResetPages').then((m) => ({ default: m.ResetPasswordPage })));
const PortfolioEditorPage = lazy(() => import('./pages/PortfolioEditorPage').then((m) => ({ default: m.PortfolioEditorPage })));
const PricingPage = lazy(() => import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })));
const PublicPortfolioPage = lazy(() => import('./pages/PublicPortfolioPage').then((m) => ({ default: m.PublicPortfolioPage })));
const ResumeEditorPage = lazy(() => import('./pages/ResumeEditorPage').then((m) => ({ default: m.ResumeEditorPage })));
const ResumesPage = lazy(() => import('./pages/ResumesPage').then((m) => ({ default: m.ResumesPage })));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage })));
const RoadmapsPage = lazy(() => import('./pages/RoadmapsPage').then((m) => ({ default: m.RoadmapsPage })));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route
          path="saved"
          element={
            <ProtectedRoute>
              <MyJobsPage kind="saved" />
            </ProtectedRoute>
          }
        />
        <Route
          path="applied"
          element={
            <ProtectedRoute>
              <MyJobsPage kind="applied" />
            </ProtectedRoute>
          }
        />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="pricing" element={<PricingPage />} />
        {/* Public: no login (FRD PORT-02). */}
        <Route path="p/:slug" element={<PublicPortfolioPage />} />
        <Route
          path="resumes"
          element={
            <ProtectedRoute>
              <ResumesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="resumes/:id"
          element={
            <ProtectedRoute>
              <ResumeEditorPage />
            </ProtectedRoute>
          }
        />
        {/* Paid tools: locked for Free users (the server checks too). */}
        <Route
          path="ats"
          element={
            <ProtectedRoute>
              <FeatureGate feature="ats">
                <AtsPage />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="portfolio"
          element={
            <ProtectedRoute>
              <FeatureGate feature="portfolio">
                <PortfolioEditorPage />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="roadmaps"
          element={
            <ProtectedRoute>
              <FeatureGate feature="roadmaps">
                <RoadmapsPage />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="roadmaps/:slug"
          element={
            <ProtectedRoute>
              <FeatureGate feature="roadmaps">
                <RoadmapPage />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
