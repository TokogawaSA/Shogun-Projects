import { lazy } from 'react';
import { Route, Navigate } from 'react-router-dom';

const ProjectWorkspace = lazy(() =>
  import('../modules/projects/ProjectWorkspace').then((m) => ({ default: m.ProjectWorkspace }))
);
const ProjectsPage = lazy(() =>
  import('../pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);

export const renderPpmRoutes = () => (
  <>
    <Route path="/ppm" element={<ProjectWorkspace />} />
    <Route path="/ppm/studio" element={<ProjectWorkspace />} />
    <Route path="/ppm/studio/*" element={<ProjectWorkspace />} />
    <Route path="/ppm/portfolio" element={<ProjectsPage />} />
    <Route path="/ppm/portfolio/*" element={<ProjectsPage />} />
    <Route path="/ppm/resources" element={<Navigate to="/pm" replace />} />
    <Route path="/ppm/resources/*" element={<Navigate to="/pm" replace />} />
    <Route path="/ppm/financials" element={<Navigate to="/pm" replace />} />
    <Route path="/ppm/financials/*" element={<Navigate to="/pm" replace />} />
    <Route path="/ppm/risks" element={<Navigate to="/pm" replace />} />
    <Route path="/ppm/risks/*" element={<Navigate to="/pm" replace />} />
  </>
);

export default renderPpmRoutes;
