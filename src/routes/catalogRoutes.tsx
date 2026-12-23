import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';

const CatalogListView = lazy(() =>
  import('../modules/catalog/CatalogListView').then((m) => ({ default: m.CatalogListView }))
);
const QuoteBuilder = lazy(() =>
  import('../modules/catalog/QuoteBuilder').then((m) => ({ default: m.QuoteBuilder }))
);
const InvoiceSystemView = lazy(() =>
  import('../modules/catalog/invoices/InvoiceSystemView').then((m) => ({
    default: m.InvoiceSystemView,
  }))
);

export const renderCatalogRoutes = () => (
  <>
    <Route path="/catalog" element={<CatalogListView />} />
    <Route path="/catalog/price-books" element={<Navigate to="/catalog" replace />} />
    <Route path="/catalog/quotes" element={<QuoteBuilder />} />
    <Route path="/catalog/quotes/new" element={<QuoteBuilder />} />
    <Route path="/catalog/quotes/:id" element={<QuoteBuilder />} />
    <Route path="/catalog/invoices" element={<InvoiceSystemView />} />
    <Route path="/catalog/invoices/new" element={<InvoiceSystemView />} />
    <Route path="/catalog/invoices/:id" element={<InvoiceSystemView />} />
  </>
);

export default renderCatalogRoutes;
