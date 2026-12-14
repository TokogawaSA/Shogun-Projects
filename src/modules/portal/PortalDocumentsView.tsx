import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  Layers,
  Download,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Loader2,
  FolderOpen,
} from 'lucide-react';
import { portalApi } from './portalApi';
import { toSafeExternalUrl } from '../../utils/urlSecurity';

interface PortalDocumentsViewProps {
  projectId: string | null;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const PortalDocumentsView: React.FC<PortalDocumentsViewProps> = ({ projectId }) => {
  const [expandedSheetId, setExpandedSheetId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['portal', 'documents', projectId],
    queryFn: () => portalApi.getDocuments(projectId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading authorized documents &amp; AEC drawing revisions...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
        Unable to load documents and drawing sheets.
      </div>
    );
  }

  const { documents, drawingSheets } = data;

  return (
    <div className="space-y-6">
      {/* AEC Drawing Sheets */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">AEC Drawing Sheet Revisions</h2>
              <p className="text-xs text-slate-400">
                Current issued sheets, discipline classifications &amp; version history
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {drawingSheets.length} sheet(s)
          </span>
        </div>

        {drawingSheets.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No AEC drawing sheets have been issued for the selected project.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {drawingSheets.map((sheet) => {
              const isExpanded = expandedSheetId === sheet.id;
              const latestVersion = sheet.versions[0];
              return (
                <div key={sheet.id} className="p-4 sm:px-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                          {sheet.sheetNumber}
                        </span>
                        <span className="text-sm font-semibold text-white">{sheet.title}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {sheet.discipline}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 font-semibold">
                          {sheet.currentRevision}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                          {sheet.issueStatus}
                        </span>
                      </div>
                      {sheet.project && (
                        <div className="text-xs text-slate-500">{sheet.project.title}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {toSafeExternalUrl(latestVersion?.fileUrl) && (
                        <a
                          href={toSafeExternalUrl(latestVersion?.fileUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" /> Download Latest
                        </a>
                      )}
                      {sheet.versions.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSheetId(isExpanded ? null : sheet.id)
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1"
                        >
                          {sheet.versions.length} Rev(s)
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && sheet.versions.length > 0 && (
                    <div className="rounded-xl bg-slate-950/80 border border-slate-800 divide-y divide-slate-800/70">
                      {sheet.versions.map((ver) => (
                        <div
                          key={ver.id}
                          className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-white">
                                {ver.revision}
                              </span>
                              <span className="text-slate-500">
                                Issued {new Date(ver.issueDate).toLocaleDateString('en-ZA')}
                              </span>
                            </div>
                            {ver.notes && (
                              <p className="text-slate-400 text-[11px]">{ver.notes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {toSafeExternalUrl(ver.fileUrl) && (
                              <a
                                href={toSafeExternalUrl(ver.fileUrl)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
                              >
                                <Download className="w-3.5 h-3.5" /> PDF/CAD
                              </a>
                            )}
                            {toSafeExternalUrl(ver.markupUrl) && (
                              <a
                                href={toSafeExternalUrl(ver.markupUrl)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium"
                              >
                                <ExternalLink className="w-3.5 h-3.5" /> Markup
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Project Documents */}
      <section className="rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Authorized Project Documents</h2>
              <p className="text-xs text-slate-400">
                Contracts, specifications, progress reports &amp; deliverables
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {documents.length} file(s)
          </span>
        </div>

        {documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No project documents are available for download yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-indigo-400 shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-white truncate">
                      {doc.fileName}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-400">
                      <span className="uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {doc.fileCategory}
                      </span>
                      <span>v{doc.version}</span>
                      <span>· {formatFileSize(doc.fileSize)}</span>
                      {doc.project && <span>· {doc.project.title}</span>}
                    </div>
                  </div>
                </div>

                {toSafeExternalUrl(doc.fileUrl) && (
                  <a
                    href={toSafeExternalUrl(doc.fileUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 self-start sm:self-center shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
