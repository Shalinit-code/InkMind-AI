import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BrainCircuit, ScanText, Search, Sparkles } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { HERO_IMAGE_URL } from '../utils/samples';

const WORKFLOWS = [
  {
    to: '/studio',
    icon: ScanText,
    eyebrow: '01 / RECOGNIZE',
    title: 'AI Recognition Studio',
    description: 'Upload handwriting, improve image clarity, edit the transcript, and export your result.',
  },
  {
    to: '/search',
    icon: Search,
    eyebrow: '02 / FIND',
    title: 'Character Search',
    description: 'Locate letters, digits, words, and symbols with matching regions highlighted on the page.',
  },
];

export const LandingPage: React.FC = () => {
  return (
    <PublicLayout>
      <section className="relative isolate min-h-[470px] sm:min-h-[500px] flex items-center overflow-hidden bg-slate-950 text-white">
        <img
          src={HERO_IMAGE_URL}
          alt="Handwritten notes ready for AI recognition"
          className="absolute inset-0 -z-20 w-full h-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-slate-950/70" />
        <div className="max-w-7xl mx-auto w-full px-6 py-16 sm:py-20">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-blue-200">
              <BrainCircuit className="w-4 h-4" /> AI handwriting workspace
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight text-balance mt-5">
              Read handwriting. Find it instantly.
            </h1>
            <p className="max-w-2xl text-base sm:text-lg text-slate-200 leading-relaxed mt-5">
              Turn handwritten pages into editable text with Gemini-powered OCR, image enhancement,
              and precise character search.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-7">
              <Link
                to="/studio"
                className="inline-flex items-center justify-center gap-2 min-h-12 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-blue-950/20 hover:bg-blue-500 hover:-translate-y-px transition-all"
              >
                Start Recognizing <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/how-to-use"
                className="inline-flex items-center justify-center min-h-12 rounded-lg border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                How to Use
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-7 text-xs font-medium text-slate-200">
              <span>JPG, JPEG, PNG, WEBP</span>
              <span className="inline-flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-indigo-300" /> Enhancement for difficult scans</span>
              <span>Search with image highlights</span>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-10 lg:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase text-blue-700">Choose a workflow</p>
            <h2 className="font-display text-2xl font-bold text-slate-950 mt-1.5">Start with what you need</h2>
          </div>
          <Link to="/about" className="text-sm font-medium text-slate-600 hover:text-blue-800 transition-colors">
            About InkMind AI <ArrowRight className="inline w-3.5 h-3.5 ml-1" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {WORKFLOWS.map((workflow) => {
            const Icon = workflow.icon;
            return (
              <Link
                key={workflow.to}
                to={workflow.to}
                className="interactive-lift group rounded-lg border border-slate-200 bg-white p-5 sm:p-6 flex items-center justify-between gap-5"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <span className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-lg bg-blue-50 text-blue-700 group-hover:bg-blue-100 transition-colors">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-wide text-blue-700">{workflow.eyebrow}</p>
                    <h3 className="font-display text-lg font-semibold text-slate-950 mt-1">{workflow.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed mt-1.5">{workflow.description}</p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 shrink-0 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-1 transition-all" />
              </Link>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
};
