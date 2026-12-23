import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Flag, Columns3, Calendar, Layers, User, Loader2, Building2, Link2, ExternalLink } from 'lucide-react';
import { Task, TaskPriority, TaskStatusColumn, Milestone, ProjectLinkedAccount, TaskLinkedContact } from '../types';
import { ModuleCustomFieldsSection } from '../../../components/common/ModuleCustomFieldsSection';
import { EntityLookupModal } from '../../crm/components/EntityLookupModal';
import { useSettings } from '../../../context/SettingsContext';

const formatAccountName = (account?: ProjectLinkedAccount | null) =>
  account?.accountName || account?.name || account?.accountNumber || 'Linked Account';

const formatContactName = (contact?: TaskLinkedContact | null) =>
  `${contact?.firstName || ''} ${contact?.lastName || ''}`.trim() ||
  contact?.contactNumber ||
  contact?.email ||
  'Linked Contact';

interface CreateTaskModalProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
  columns: TaskStatusColumn[];
  milestones: Milestone[];
  defaultStatus?: string;
  defaultAccount?: ProjectLinkedAccount | null;
  defaultContact?: TaskLinkedContact | null;
  onCreate: (task: Partial<Task>) => Promise<void>;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  projectId,
  isOpen,
  onClose,
  columns,
  milestones,
  defaultStatus,
  defaultAccount = null,
  defaultContact = null,
  onCreate,
}) => {
  const navigate = useNavigate();
  const { getPicklistValues, getStandardField } = useSettings();
  const titleField = getStandardField('tasks', 'title');
  const priorityField = getStandardField('tasks', 'priority');
  const statusField = getStandardField('tasks', 'status');
  const dueDateField = getStandardField('tasks', 'dueDate');
  const estHoursField = getStandardField('tasks', 'estimatedHours');
  const accountField = getStandardField('tasks', 'accountId');
  const contactField = getStandardField('tasks', 'contactId');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState(defaultStatus || (columns[0]?.id ?? 'todo'));
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [issueType, setIssueType] = useState<import('../types').IssueType>('task');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState<number>(0);
  const [assigneeName, setAssigneeName] = useState('');
  const [milestoneId, setMilestoneId] = useState('');
  const [accountId, setAccountId] = useState<string | null>(defaultAccount?.id || null);
  const [account, setAccount] = useState<ProjectLinkedAccount | null>(defaultAccount || null);
  const [contactId, setContactId] = useState<string | null>(defaultContact?.id || null);
  const [contact, setContact] = useState<TaskLinkedContact | null>(defaultContact || null);
  const [lookupModule, setLookupModule] = useState<'accounts' | 'contacts' | null>(null);
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const priorityOptions = getPicklistValues('tasks', 'priority');

  useEffect(() => {
    if (isOpen) {
      setStatus(defaultStatus || (columns[0]?.id ?? 'todo'));
      setAccountId(defaultAccount?.id || null);
      setAccount(defaultAccount || null);
      setContactId(defaultContact?.id || null);
      setContact(defaultContact || null);
      setLookupModule(null);
    }
  }, [isOpen, defaultStatus, defaultAccount, defaultContact, columns]);

  if (!isOpen) return null;

  const missingRequiredAccount = Boolean(accountField?.isRequired && !accountField?.isHidden && !accountId);
  const missingRequiredContact = Boolean(contactField?.isRequired && !contactField?.isHidden && !contactId);

  const handleSelectCrmEntity = (selected: { id: string; name: string; record?: any }) => {
    const activeModule = lookupModule;
    setLookupModule(null);
    if (!activeModule) return;

    if (activeModule === 'accounts') {
      const nextAccount: ProjectLinkedAccount = selected.record || {
        id: selected.id,
        accountName: selected.name,
      };
      setAccountId(selected.id);
      setAccount(nextAccount);
      // Clear Contact only if it belongs to a different Account
      if (contact?.accountId && contact.accountId !== selected.id) {
        setContactId(null);
        setContact(null);
      }
      return;
    }

    if (activeModule === 'contacts') {
      const record = selected.record;
      const nextContact: TaskLinkedContact = record || {
        id: selected.id,
        firstName: selected.name,
      };
      setContactId(selected.id);
      setContact(nextContact);
      // Auto-fill Account if empty and Contact has a parent Account
      if (!accountId && record?.accountId) {
        setAccountId(record.accountId);
        setAccount(
          record.account || {
            id: record.accountId,
            accountName: record.accountName || 'Linked Account',
          }
        );
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || missingRequiredAccount || missingRequiredContact) return;

    setIsSubmitting(true);
    try {
      await onCreate({
        projectId,
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        issueType,
        dueDate: dueDate || undefined,
        estimatedHours: Number(estimatedHours) || 0,
        milestoneId: milestoneId || undefined,
        accountId: accountId || null,
        account: account || null,
        contactId: contactId || null,
        contact: contact || null,
        customFields,
        assignee: assigneeName
          ? {
              id: 'usr-new-assignee',
              displayName: assigneeName.trim(),
              email: `${assigneeName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
            }
          : undefined,
      });
      setTitle('');
      setDescription('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">Create New Task</h3>
              <p className="text-[11px] text-slate-400">Add an action item to this project workspace</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {!titleField?.isHidden && (
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">
                {titleField?.label || 'Task Title'}{' '}
                {(titleField?.isRequired ?? true) && <span className="text-rose-400">*</span>}
              </label>
              <input
                type="text"
                required={titleField?.isRequired ?? true}
                readOnly={titleField?.isReadOnly}
                autoFocus
                placeholder={
                  titleField?.placeholder ||
                  'e.g. Design user authorization flow or Ship release notes'
                }
                title={titleField?.tooltip}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/60"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Type</label>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as any)}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-medium"
              >
                <option value="task">📋 Task</option>
                <option value="bug">🐞 Bug</option>
                <option value="feature">✨ Feature</option>
                <option value="improvement">⚡ Improvement</option>
                <option value="epic">🏛️ Epic</option>
              </select>
            </div>

            {!statusField?.isHidden && (
              <div>
                <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1">
                  <Columns3 className="w-3.5 h-3.5 text-slate-500" />
                  <span>{statusField?.label || 'Column'}</span>
                </label>
                <select
                  value={status}
                  disabled={statusField?.isReadOnly}
                  required={statusField?.isRequired}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  {columns.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!priorityField?.isHidden && (
              <div>
                <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1">
                  <Flag className="w-3.5 h-3.5 text-slate-500" />
                  <span>{priorityField?.label || 'Priority'}</span>
                </label>
                <select
                  value={priority}
                  disabled={priorityField?.isReadOnly}
                  required={priorityField?.isRequired}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  {priorityOptions.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {!dueDateField?.isHidden && (
              <div>
                <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>{dueDateField?.label || 'Due Date'}</span>
                </label>
                <input
                  type="date"
                  required={dueDateField?.isRequired}
                  readOnly={dueDateField?.isReadOnly}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}

            {!estHoursField?.isHidden && (
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">
                  {estHoursField?.label || 'Est. Hours'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  required={estHoursField?.isRequired}
                  readOnly={estHoursField?.isReadOnly}
                  placeholder={estHoursField?.placeholder || '0'}
                  value={estimatedHours || ''}
                  onChange={(e) => setEstimatedHours(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>Milestone</span>
              </label>
              <select
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">(None)</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1">
              <User className="w-3.5 h-3.5 text-slate-500" />
              <span>Assignee</span>
            </label>
            <input
              type="text"
              placeholder="Assignee name (e.g. Alex River)"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {(!accountField?.isHidden || !contactField?.isHidden) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-950/50 rounded-xl border border-slate-800/80">
              {!accountField?.isHidden && (
                <div>
                  <label
                    className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1"
                    title={accountField?.tooltip}
                  >
                    <Building2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      {accountField?.label || 'CRM Account'}{' '}
                      {accountField?.isRequired && <span className="text-rose-400">*</span>}
                    </span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between gap-1.5">
                      {accountId ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate(`/crm/accounts/${accountId}`);
                          }}
                          className="flex items-center gap-1 text-indigo-300 hover:text-indigo-200 truncate text-left"
                          title="Open CRM Account"
                        >
                          <span className="truncate">{formatAccountName(account)}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                        </button>
                      ) : (
                        <span className="text-slate-500 italic truncate">None linked</span>
                      )}
                      {accountId && !accountField?.isReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountId(null);
                            setAccount(null);
                          }}
                          className="text-slate-500 hover:text-rose-400 shrink-0"
                          title="Clear Account"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {!accountField?.isReadOnly && (
                      <button
                        type="button"
                        onClick={() => setLookupModule('accounts')}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium shrink-0 flex items-center gap-1"
                        title="Select CRM Account"
                      >
                        <Link2 className="w-3 h-3 text-indigo-400" />
                        <span>{accountId ? 'Change' : 'Select'}</span>
                      </button>
                    )}
                  </div>
                  {missingRequiredAccount && (
                    <p className="text-[10px] text-rose-400 mt-1">Please select an account.</p>
                  )}
                </div>
              )}

              {!contactField?.isHidden && (
                <div>
                  <label
                    className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mb-1"
                    title={contactField?.tooltip}
                  >
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      {contactField?.label || 'CRM Contact'}{' '}
                      {contactField?.isRequired && <span className="text-rose-400">*</span>}
                    </span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between gap-1.5">
                      {contactId ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate(`/crm/contacts/${contactId}`);
                          }}
                          className="flex items-center gap-1 text-indigo-300 hover:text-indigo-200 truncate text-left"
                          title="Open CRM Contact"
                        >
                          <span className="truncate">{formatContactName(contact)}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                        </button>
                      ) : (
                        <span className="text-slate-500 italic truncate">None linked</span>
                      )}
                      {contactId && !contactField?.isReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setContactId(null);
                            setContact(null);
                          }}
                          className="text-slate-500 hover:text-rose-400 shrink-0"
                          title="Clear Contact"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {!contactField?.isReadOnly && (
                      <button
                        type="button"
                        onClick={() => setLookupModule('contacts')}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-medium shrink-0 flex items-center gap-1"
                        title="Select CRM Contact"
                      >
                        <Link2 className="w-3 h-3 text-indigo-400" />
                        <span>{contactId ? 'Change' : 'Select'}</span>
                      </button>
                    )}
                  </div>
                  {missingRequiredContact && (
                    <p className="text-[10px] text-rose-400 mt-1">Please select a contact.</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">Description</label>
            <textarea
              rows={2}
              placeholder="Brief overview or context..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          <ModuleCustomFieldsSection
            module="tasks"
            values={customFields}
            onChange={setCustomFields}
            compact
          />

          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim() || missingRequiredAccount || missingRequiredContact}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 transition-all"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Task</span>
              )}
            </button>
          </div>
        </form>
      </div>

      <EntityLookupModal
        isOpen={lookupModule !== null}
        onClose={() => setLookupModule(null)}
        targetModule={lookupModule || 'accounts'}
        title={lookupModule === 'contacts' ? 'Link CRM Contact to Task' : 'Link CRM Account to Task'}
        filterAccountId={lookupModule === 'contacts' ? accountId : null}
        filterAccountName={account?.accountName || account?.name}
        onSelect={handleSelectCrmEntity}
      />
    </div>
  );
};
