import React from 'react';
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Database,
  ImagePlus,
  Search,
  ScanText,
  Sparkles,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { STUDIO_DESK_URL } from '../utils/samples';

const FEATURES = [
  {
    icon: BrainCircuit,
    title: 'AI-powered handwriting OCR',
    description:
      'Recognize handwritten letters, digits, words, numbers, and special characters with Gemini-powered OCR.',
    color: 'text-blue-700 bg-blue-50',
  },
  {
    icon: ImagePlus,
    title: 'Image enhancement',
    description:
      'Improve blurry, tilted, noisy, or low-contrast images before recognition, then compare the original and enhanced result.',
    color: 'text-emerald-700 bg-emerald-50',
  },
  {
    icon: Search,
    title: 'Character search and highlights',
    description:
      'Find a letter, digit, number, word, or symbol and see matching regions highlighted on the source image.',
    color: 'text-amber-700 bg-amber-50',
  },
  {
    icon: Database,
    title: 'Current-session history',
    description:
      'Reopen scans from this visit, review edits, and continue searching. Session records clear when you leave.',
    color: 'text-rose-700 bg-rose-50',
  },
];

const OBJECTIVES = [
  'Make handwritten notes easier to digitize and reuse.',
  'Help people work with difficult images, not only perfect scans.',
  'Connect every search result back to its place on the original page.',
];

const TECHNOLOGIES = [
  { name: 'Gemini OCR', detail: 'Handwriting recognition', icon: BrainCircuit },
  { name: 'React + TypeScript', detail: 'Responsive web application', icon: ScanText },
  { name: 'Image processing', detail: 'Enhancement and comparison', icon: Sparkles },
  { name: 'Browser preferences', detail: 'Saved locally on this device', icon: Database },
];

export const AboutPage: React.FC = () => (
  <PublicLayout>
    <div className="bg-white">
      <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
            <span className="w-7 h-px bg-blue-600" /> About InkMind AI
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-slate-950 leading-tight text-balance">
            Handwriting, ready to be read and searched.
          </h1>
          <p className="max-w-xl text-base text-slate-600 leading-relaxed">
            InkMind AI turns handwritten pages into editable, searchable text. AI-powered OCR
            recognizes letters, digits, words, numbers, and special characters while keeping each
            result connected to the original image.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/studio"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Open Recognition Studio <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/how-to-use"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              How to Use
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[390px] overflow-hidden rounded-xl bg-slate-100">
          <img
            src={STUDIO_DESK_URL}
            alt="Handwritten notes ready to be digitized"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-5 pt-16 text-sm font-medium text-white">
            From a handwritten page to a searchable record
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:py-14 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-blue-700">
              <Sparkles className="w-5 h-5" />
              <h2 className="font-display text-xl font-bold text-slate-950">Why it was developed</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Handwritten notes hold useful information, but they can be hard to search, share, or
              bring into digital workflows. InkMind AI was developed to make that information
              easier to access without losing the visual context of the original page.
            </p>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <Target className="w-5 h-5" />
              <h2 className="font-display text-xl font-bold text-slate-950">Project objectives</h2>
            </div>
            <ul className="space-y-2.5">
              {OBJECTIVES.map((objective) => (
                <li key={objective} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
                  <span>{objective}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
        <div className="max-w-2xl mb-7">
          <p className="text-sm font-semibold text-blue-700">What you can do</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 mt-2">
            A practical toolkit for handwritten documents
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${feature.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-950 mt-4">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-2">{feature.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="bg-slate-950 text-white">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:py-14">
          <div className="max-w-2xl mb-7">
            <p className="text-sm font-semibold text-blue-300">Built for everyday use</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-2">Useful from the first scan</h2>
            <p className="text-sm text-slate-300 leading-relaxed mt-3">
              Start without an account, review and correct the transcript, keep a local record, and
              export text or images in formats that fit your next step.
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {TECHNOLOGIES.map((technology) => {
              const Icon = technology.icon;
              return (
                <div key={technology.name} className="border-t border-slate-700 pt-4">
                  <Icon className="w-5 h-5 text-emerald-300 mb-3" />
                  <div className="text-sm font-semibold">{technology.name}</div>
                  <div className="text-xs text-slate-400 mt-1">{technology.detail}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  </PublicLayout>
);
