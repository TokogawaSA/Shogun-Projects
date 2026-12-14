import { lazy } from 'react';
import { Route } from 'react-router-dom';

const ProjectWorkspace = lazy(() =>
  import('../modules/projects/ProjectWorkspace').then((m) => ({ default: m.ProjectWorkspace }))
);

export const renderPmRoutes = () => [
  <Route key="pm-hub" path="/pm" element={<ProjectWorkspace />} />,
  <Route key="pm-hub-id" path="/pm/:id" element={<ProjectWorkspace />} />,
  <Route key="pm-hub-domain" path="/pm/*" element={<ProjectWorkspace />} />,
];

export default renderPmRoutes;
