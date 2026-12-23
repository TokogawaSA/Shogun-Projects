import { lazy } from 'react';
import { Route } from 'react-router-dom';

const SettingsLayout = lazy(() =>
  import('../modules/settings/SettingsLayout').then((m) => ({ default: m.SettingsLayout }))
);
const SettingsHub = lazy(() =>
  import('../modules/settings/SettingsHub').then((m) => ({ default: m.SettingsHub }))
);

// 1. Access Control Modules
const UserManagementView = lazy(() =>
  import('../modules/settings/access/UserManagementView').then((m) => ({
    default: m.UserManagementView,
  }))
);
const RoleHierarchyTree = lazy(() =>
  import('../modules/settings/access/RoleHierarchyTree').then((m) => ({
    default: m.RoleHierarchyTree,
  }))
);
const ProfileMatrixTable = lazy(() =>
  import('../modules/settings/access/ProfileMatrixTable').then((m) => ({
    default: m.ProfileMatrixTable,
  }))
);
const DataSharingRulesView = lazy(() =>
  import('../modules/settings/views/AccessViews').then((m) => ({
    default: m.DataSharingRulesView,
  }))
);

// 2. Module Customization Modules
const ModuleManagerView = lazy(() =>
  import('../modules/settings/customization/ModuleManagerView').then((m) => ({
    default: m.ModuleManagerView,
  }))
);
const LayoutEditor = lazy(() =>
  import('../modules/settings/customization/LayoutEditor').then((m) => ({
    default: m.LayoutEditor,
  }))
);
const PicklistManagerView = lazy(() =>
  import('../modules/settings/views/CustomizationViews').then((m) => ({
    default: m.PicklistManagerView,
  }))
);
const AutoNumberingConfigView = lazy(() =>
  import('../modules/settings/customization/AutoNumberingConfig').then((m) => ({
    default: m.AutoNumberingConfigView,
  }))
);

// 3. Automation Engine Modules
const WorkflowListView = lazy(() =>
  import('../modules/settings/automation/WorkflowListView').then((m) => ({
    default: m.WorkflowListView,
  }))
);
const WebFormsManagementView = lazy(() =>
  import('../modules/settings/forms/WebFormsManagementView').then((m) => ({
    default: m.WebFormsManagementView,
  }))
);
const ScheduledCronView = lazy(() =>
  import('../modules/settings/views/AutomationViews').then((m) => ({
    default: m.ScheduledCronView,
  }))
);
const WebhooksGatewayView = lazy(() =>
  import('../modules/settings/views/AutomationViews').then((m) => ({
    default: m.WebhooksGatewayView,
  }))
);

// 4. Communication Gateway Modules
const OutgoingEmailConfig = lazy(() =>
  import('../modules/settings/communication/OutgoingEmailConfig').then((m) => ({
    default: m.OutgoingEmailConfig,
  }))
);
const EmailTemplateEditor = lazy(() =>
  import('../modules/settings/communication/EmailTemplateEditor').then((m) => ({
    default: m.EmailTemplateEditor,
  }))
);
const SocialPlatformsConfig = lazy(() =>
  import('../modules/settings/communication/SocialPlatformsConfig').then((m) => ({
    default: m.SocialPlatformsConfig,
  }))
);
const NotificationDispatcherView = lazy(() =>
  import('../modules/settings/views/CommunicationViews').then((m) => ({
    default: m.NotificationDispatcherView,
  }))
);

// 5. System Configuration Modules
const CompanyBrandingView = lazy(() =>
  import('../modules/settings/views/SystemViews').then((m) => ({
    default: m.CompanyBrandingView,
  }))
);
const AppearanceView = lazy(() =>
  import('../modules/settings/views/AppearanceView').then((m) => ({
    default: m.AppearanceView,
  }))
);
const CurrencyFiscalView = lazy(() =>
  import('../modules/settings/views/SystemViews').then((m) => ({
    default: m.CurrencyFiscalView,
  }))
);
const AuditTrailView = lazy(() =>
  import('../modules/settings/views/SystemViews').then((m) => ({
    default: m.AuditTrailView,
  }))
);
const PopiaGovernanceView = lazy(() =>
  import('../modules/settings/PopiaGovernanceView').then((m) => ({
    default: m.PopiaGovernanceView,
  }))
);
const AccountingIntegrationsView = lazy(() =>
  import('../modules/settings/AccountingIntegrationsView').then((m) => ({
    default: m.AccountingIntegrationsView,
  }))
);
const WorkingCalendarView = lazy(() =>
  import('../modules/settings/WorkingCalendarView').then((m) => ({
    default: m.WorkingCalendarView,
  }))
);
const AiGovernanceView = lazy(() =>
  import('../modules/settings/AiGovernanceView').then((m) => ({
    default: m.AiGovernanceView,
  }))
);

export const renderSettingsRoutes = () => (
  <Route path="/settings" element={<SettingsLayout />}>
    <Route index element={<SettingsHub />} />

    <Route path="access/users" element={<UserManagementView />} />
    <Route path="access/roles" element={<RoleHierarchyTree />} />
    <Route path="access/profiles" element={<ProfileMatrixTable />} />
    <Route path="access/sharing" element={<DataSharingRulesView />} />
    <Route path="access" element={<UserManagementView />} />
    <Route path="access/*" element={<UserManagementView />} />

    <Route path="customization/modules" element={<ModuleManagerView />} />
    <Route path="customization/layouts" element={<LayoutEditor />} />
    <Route path="customization/picklists" element={<PicklistManagerView />} />
    <Route path="customization/numbering" element={<AutoNumberingConfigView />} />
    <Route path="customization" element={<ModuleManagerView />} />
    <Route path="customization/*" element={<ModuleManagerView />} />

    <Route path="automation/workflows" element={<WorkflowListView />} />
    <Route path="automation/forms" element={<WebFormsManagementView />} />
    <Route path="automation/cron" element={<ScheduledCronView />} />
    <Route path="automation/webhooks" element={<WebhooksGatewayView />} />
    <Route path="automation" element={<WorkflowListView />} />
    <Route path="automation/*" element={<WorkflowListView />} />

    <Route path="communication/email" element={<OutgoingEmailConfig />} />
    <Route path="communication/templates" element={<EmailTemplateEditor />} />
    <Route path="communication/notifications" element={<NotificationDispatcherView />} />
    <Route path="communication/social" element={<SocialPlatformsConfig />} />
    <Route path="communication" element={<OutgoingEmailConfig />} />
    <Route path="communication/*" element={<OutgoingEmailConfig />} />

    <Route path="system/company" element={<CompanyBrandingView />} />
    <Route path="system/appearance" element={<AppearanceView />} />
    <Route path="system/fiscal" element={<CurrencyFiscalView />} />
    <Route path="system/audit" element={<AuditTrailView />} />
    <Route path="system/popia" element={<PopiaGovernanceView />} />
    <Route path="system/accounting" element={<AccountingIntegrationsView />} />
    <Route path="system/calendars" element={<WorkingCalendarView />} />
    <Route path="system/ai-governance" element={<AiGovernanceView />} />
    <Route path="system" element={<CompanyBrandingView />} />
    <Route path="system/*" element={<CompanyBrandingView />} />

    <Route path="*" element={<SettingsHub />} />
  </Route>
);
