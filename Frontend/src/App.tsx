import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Layout } from './components/Layout';
import { AtsPage } from './pages/AtsPage';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { LoginPage } from './pages/LoginPage';
import { MyJobsPage } from './pages/MyJobsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPages';
import { PortfolioEditorPage } from './pages/PortfolioEditorPage';
import { PricingPage } from './pages/PricingPage';
import { PublicPortfolioPage } from './pages/PublicPortfolioPage';
import { FeatureGate } from './plans/FeatureGate';
import { RegisterPage } from './pages/RegisterPage';
import { ResumeEditorPage } from './pages/ResumeEditorPage';
import { ResumesPage } from './pages/ResumesPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { RoadmapsPage } from './pages/RoadmapsPage';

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
