import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../auth/AuthContext';
import { MyJobsProvider } from '../jobs/MyJobsContext';
import { SubscriptionProvider } from '../plans/SubscriptionContext';

/** Renders a page inside the app's providers, at `path`, with a marker for every other route. */
export function renderPage(ui: ReactElement, { path = '/', route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <SubscriptionProvider>
          <MyJobsProvider>
            <Routes>
              <Route path={path} element={ui} />
              <Route path="*" element={<p>Went to another page</p>} />
            </Routes>
          </MyJobsProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}
