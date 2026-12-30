import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Trash2, ArrowRight } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { formatConfidence, formatDuration } from '../utils/ocrAnalysis';

export const HistoryPage: React.FC = () => {
  const {
    history,
    loadHistoryRecord,
    deleteHistoryRecord,
  } = useApp();
  const navigate = useNavigate();
  const [filterText, setFilterText] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.editedText || item.extractedText || '').toLowerCase().includes(q) ||
        item.originalFilename.toLowerCase().includes(q)
    );
  }, [history, filterText]);

  const handleOpen = async (id: number, target: '/studio' | '/search') => {
    const rec = await loadHistoryRecord(id);
    if (rec) navigate(target);
  };

  const confirmDelete = async (id: number) => {
    const ok = await deleteHistoryRecord(id);
    if (ok) setPendingDeleteId(null);
  };

  return (
    <WorkspaceLayout
      title="Recognition History"
      breadcrumb="History"
    >
      <div className="space-y-6">
          {/* Search filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter history by title or extracted text..."
                aria-label="Filter recognition history"
                className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {filtered.length} of {history.length} records
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
              <p className="text-sm text-slate-600">
                {history.length === 0
                  ? 'Scans from this visit will appear here. Results are cleared when you refresh or close the page.'
                  : 'No history records match your filter.'}
              </p>
              <Link
                to="/studio"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-blue-700"
              >
                Scan Handwriting
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden border-b border-slate-100">
                    <img
                      src={item.originalImageData}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="font-display text-base font-semibold text-slate-950 truncate">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {new Date(item.createdAt).toLocaleDateString()} ·{' '}
                        {formatConfidence(item.confidence)} ·{' '}
                        {formatDuration(item.processingTimeMs)}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-3 font-mono bg-slate-50 rounded-md p-2.5 border border-slate-100">
                        {(item.editedText || item.extractedText || '').trim() || '(No text found)'}
                      </p>
                    </div>

                    {pendingDeleteId === item.id ? (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-xs font-medium text-red-700">Delete record?</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2.5 py-1 rounded text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void confirmDelete(item.id)}
                            className="px-2.5 py-1 rounded text-xs font-semibold text-white bg-red-600 hover:bg-red-700"
                          >
                            Confirm
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleOpen(item.id, '/studio')}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-blue-700 transition-colors"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOpen(item.id, '/search')}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors"
                          >
                            Find Text
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
      </div>
    </WorkspaceLayout>
  );
};
