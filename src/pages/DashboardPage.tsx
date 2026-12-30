import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  FileText,
  ImagePlus,
  Search,
  ScanText,
  UploadCloud,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { formatDuration } from '../utils/ocrAnalysis';
import { HERO_IMAGE_URL } from '../utils/samples';

export const DashboardPage: React.FC = () => {
  const { history, recognitionStatus, sessionStats } = useApp();
  const latestScan = history[0];

  return (
    <WorkspaceLayout
      title="Dashboard"
      breadcrumb="Workspace"
    >
      <div className="space-y-7">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-lg bg-slate-950 text-white p-7 sm:p-9 flex flex-col justify-center items-start">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase text-blue-300">
              <BrainCircuit className="w-4 h-4" /> InkMind AI Workspace
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight mt-4 max-w-xl">
              Your AI Recognition Workspace
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mt-3">
              Turn a handwritten page into editable text, enhance difficult images, and find exact
              characters without interrupting your workflow.
            </p>
            <Link
              to="/studio"
              className="inline-flex items-center justify-center gap-2 min-h-12 rounded-lg bg-blue-600 px-5 mt-6 text-sm font-semibold text-white hover:bg-blue-500 hover:-translate-y-px transition-all"
            >
              <UploadCloud className="w-4 h-4" /> New Recognition <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-5 relative min-h-[230px] lg:min-h-0 overflow-hidden rounded-lg bg-slate-200">
            <img
              src={HERO_IMAGE_URL}
              alt="Handwritten notes prepared for AI recognition"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 flex items-center gap-2 text-sm font-medium text-white">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" /> Ready for your next page
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            to="/studio"
            className="group rounded-lg border border-slate-200 bg-white p-5 sm:p-6 hover:border-blue-400 hover:shadow-md transition-all flex items-start justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                <ScanText className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-950">
                AI Recognition Studio
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Upload a page, improve its clarity, recognize handwriting, edit text, and export your result.
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-1 transition-all shrink-0 mt-1" />
          </Link>

          <Link
            to="/search"
            className="group rounded-lg border border-slate-200 bg-white p-5 sm:p-6 hover:border-indigo-300 hover:shadow-md transition-all flex items-start justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center group-hover:bg-indigo-100 transition-colors">
                <Search className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-950">Character Search</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Locate a letter, number, word, or symbol and inspect each match on the source image.
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-700 group-hover:translate-x-1 transition-all shrink-0 mt-1" />
          </Link>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Activity className="w-5 h-5 text-blue-700" />
                <h2 className="font-display text-base font-semibold text-slate-950">Current session</h2>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${recognitionStatus === 'recognizing' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${recognitionStatus === 'recognizing' ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                {recognitionStatus === 'recognizing' ? 'Recognizing' : 'Ready'}
              </span>
            </div>
            {sessionStats.imagesProcessed > 0 ? (
              <>
                <div className="grid grid-cols-3 gap-3 mt-5">
                  {[
                    { label: 'Images processed', value: sessionStats.imagesProcessed },
                    { label: 'Characters', value: sessionStats.charactersRecognized },
                    { label: 'Words', value: sessionStats.wordsExtracted },
                  ].map((stat) => (
                    <div key={stat.label} className="border-l-2 border-blue-200 pl-3">
                      <div className="font-display text-2xl font-bold text-slate-950 tabular-nums">
                        {stat.value.toLocaleString()}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">{stat.label}</div>
                    </div>
                  ))}
                </div>
                {latestScan && (
                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 mt-5 pt-4 text-xs">
                    <span className="min-w-0 truncate text-slate-600">
                      Latest: <strong className="font-medium text-slate-900">{latestScan.title}</strong>
                    </span>
                    <span className="shrink-0 text-slate-500">{formatDuration(latestScan.processingTimeMs)}</span>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-600 mt-4">
                No images processed in this session yet. Your activity will appear here after your first scan.
              </p>
            )}
          </div>

          <div className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <ImagePlus className="w-5 h-5 text-indigo-700" />
              <h2 className="font-display text-base font-semibold text-slate-950">Supported images</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mt-3">
              Upload clear photos or scans of handwriting. Better lighting and a steady, straight-on image help the AI read more accurately.
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              {['JPG', 'JPEG', 'PNG', 'WEBP'].map((format) => (
                <span key={format} className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                  {format}
                </span>
              ))}
              <span className="self-center text-xs text-slate-500">Up to 12 MB</span>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <FileText className="w-5 h-5 text-blue-700" />
            <h2 className="font-display text-base font-semibold text-slate-950">A simple workflow</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              { number: '01', title: 'Upload', text: 'Choose a handwritten image or drop it into the Studio.' },
              { number: '02', title: 'Recognize', text: 'Enhance the image if needed, then run handwriting OCR.' },
              { number: '03', title: 'Find and export', text: 'Search highlighted matches, edit text, and download results.' },
            ].map((step) => (
              <div key={step.number} className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5">{step.number}</span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">{step.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-semibold uppercase text-blue-700">Included tools</p>
              <h2 className="font-display text-xl font-bold text-slate-950 mt-1">Everything for your next scan</h2>
            </div>
            <Link to="/how-to-use" className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900">
              View guide <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: BrainCircuit, title: 'Handwriting OCR', text: 'Read letters, digits, words, numbers, and symbols.' },
              { icon: ImagePlus, title: 'Image enhancement', text: 'Improve blur, noise, contrast, and page alignment.' },
              { icon: Search, title: 'Character detection', text: 'Find text and highlight its location on the image.' },
            ].map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="flex gap-3 rounded-lg bg-slate-100/80 p-4">
                  <Icon className="w-5 h-5 shrink-0 text-blue-700" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{feature.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1">{feature.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </WorkspaceLayout>
  );
};
