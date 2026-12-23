import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<PlaceholderPage title="Log in" phase={13} />} />
        <Route path="register" element={<PlaceholderPage title="Sign up" phase={13} />} />
        <Route path="jobs" element={<PlaceholderPage title="Jobs" phase={14} />} />
        <Route path="dashboard" element={<PlaceholderPage title="Dashboard" phase={17} />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
