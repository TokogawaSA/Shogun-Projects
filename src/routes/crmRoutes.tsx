import { lazy } from 'react';
import { Route } from 'react-router-dom';

const EntityListView = lazy(() =>
  import('../modules/crm/pages/EntityListView').then((m) => ({ default: m.EntityListView }))
);
const EntityDetailView = lazy(() =>
  import('../modules/crm/pages/EntityDetailView').then((m) => ({ default: m.EntityDetailView }))
);
const EntityEditView = lazy(() =>
  import('../modules/crm/pages/EntityEditView').then((m) => ({ default: m.EntityEditView }))
);
const DocumentationListView = lazy(() =>
  import('../modules/crm/pages/DocumentationListView').then((m) => ({
    default: m.DocumentationListView,
  }))
);

export const renderCrmRoutes = () => (
  <>
    <Route path="/crm/documentation" element={<DocumentationListView />} />
    <Route path="/crm/:module/new" element={<EntityEditView />} />
    <Route path="/crm/:module/:id/edit" element={<EntityEditView />} />
    <Route path="/crm/:module/:id" element={<EntityDetailView />} />
    <Route path="/crm/:module" element={<EntityListView />} />
    <Route path="/crm" element={<EntityListView />} />
  </>
);

export default renderCrmRoutes;
