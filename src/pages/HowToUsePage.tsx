import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  History,
  ImagePlus,
  LocateFixed,
  Search,
  ScanText,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { HERO_IMAGE_URL, SAMPLE_IMAGES } from '../utils/samples';

const STEPS = [
  {
    number: 1,
    title: 'Open Recognition Studio',
    description:
      'Choose Recognition Studio from the navigation menu or use the button below. You can start right away without an account.',
    icon: ScanText,
    link: { label: 'Open Studio', to: '/studio' },
  },
  {
    number: 2,
    title: 'Upload an image',
    description:
      'Select Browse Files or drag a handwritten image into the upload area. JPG, JPEG, PNG, and WEBP are supported, up to 12 MB.',
    icon: UploadCloud,
    image: SAMPLE_IMAGES[0].url,
    imageAlt: 'Example of a handwritten note that can be uploaded',
  },
  {
    number: 3,
    title: 'Enhance the image',
    description:
      'For blurry, tilted, noisy, or low-contrast pages, try Auto enhance or adjust noise removal, contrast, sharpening, deskew, and rotation. Compare the original and enhanced views.',
    icon: Sparkles,
    image: SAMPLE_IMAGES[1].url,
    imageAlt: 'Tilted handwritten note that can benefit from enhancement',
  },
  {
    number: 4,
    title: 'Recognize handwriting',
    description:
      'Click Recognize Handwriting. The AI reads the page and extracts letters, digits, words, numbers, and special characters.',
    icon: BrainCircuit,
  },
  {
    number: 5,
    title: 'View and edit the results',
    description:
      'Review the text in the Extracted Text panel. Correct anything you need in the editor, then choose Save edits to keep your changes in browser history.',
    icon: FileText,
  },
  {
    number: 6,
    title: 'Find specific characters',
    description:
      'Open Character Search or use the search field in Studio. Search for one character or a longer word. Try A, 7, Computer, or @.',
    icon: Search,
    link: { label: 'Open Character Search', to: '/search' },
  },
  {
    number: 7,
    title: 'View highlighted matches',
    description:
      'Matching locations are highlighted on the original image using OCR coordinates when available. Select a match to inspect its location and line.',
    icon: LocateFixed,
  },
  {
    number: 8,
    title: 'Copy or export results',
    description:
      'Use Copy for a quick paste, or download the transcript as TXT, PDF, or JSON. Choose Image to save the enhanced image when available, otherwise the original.',
    icon: Download,
    formats: true,
  },
  {
    number: 9,
    title: 'Return to your history',
    description:
      'Recognition History holds the scans from your current visit. Open History to filter, revisit, or continue searching; records clear when you refresh or leave.',
    icon: History,
    link: { label: 'View Recognition History', to: '/history' },
  },
];

export const HowToUsePage: React.FC = () => (
  <PublicLayout>
    <section className="bg-slate-950 text-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <BookOpen className="w-4 h-4" /> First-time guide
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight text-balance">
            From handwritten page to useful text.
          </h1>
          <p className="max-w-2xl text-base text-slate-300 leading-relaxed">
            Follow these steps to upload a page, improve its readability, recognize the writing,
            search for details, and save the results you need.
          </p>
          <Link
            to="/studio"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-300"
          >
            Open Recognition Studio <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="lg:col-span-5 relative h-56 sm:h-64 lg:h-72 overflow-hidden rounded-lg border border-white/10">
          <img
            src={HERO_IMAGE_URL}
            alt="A handwritten page ready for recognition"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
            <span className="text-sm font-medium">Upload. Recognize. Find.</span>
            <span className="rounded-md bg-white/15 px-2.5 py-1 text-xs backdrop-blur">9 steps</span>
          </div>
        </div>
      </div>
    </section>

    <section className="max-w-7xl mx-auto px-6 py-10 lg:py-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-sm font-semibold text-blue-700">Quick guide</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 mt-1.5">
            Your first recognition
          </h2>
        </div>
        <p className="max-w-md text-sm text-slate-600 leading-relaxed">
          Each step builds on the previous one. You can revisit this guide whenever you need a
          reminder.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const previousStep = STEPS[index - 1];
          const nextStep = STEPS[index + 1];
          return (
            <article
              id={`step-${step.number}`}
              key={step.number}
              className="scroll-mt-24 rounded-lg border border-slate-200 bg-white p-5 flex flex-col"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-blue-700 text-sm font-bold text-white tabular-nums">
                    {step.number}
                  </span>
                  <h3 className="font-display text-base font-semibold text-slate-950">
                    Step {step.number}: {step.title}
                  </h3>
                </div>
                <Icon className="w-5 h-5 shrink-0 text-emerald-700" />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed mt-4">{step.description}</p>

              {'image' in step && step.image && (
                <figure className="mt-4 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                  <img
                    src={step.image}
                    alt={step.imageAlt}
                    className="aspect-[16/8] w-full object-cover"
                  />
                  <figcaption className="px-3 py-2 text-xs text-slate-500">
                    Sample handwriting image
                  </figcaption>
                </figure>
              )}

              {'formats' in step && step.formats && (
                <div className="flex flex-wrap gap-2 mt-4" aria-label="Available export formats">
                  {[
                    { label: 'Copy', icon: Copy },
                    { label: 'TXT', icon: FileText },
                    { label: 'PDF', icon: Download },
                    { label: 'JSON', icon: FileText },
                    { label: 'Image', icon: ImagePlus },
                  ].map((format) => {
                    const FormatIcon = format.icon;
                    return (
                      <span key={format.label} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700">
                        <FormatIcon className="w-3.5 h-3.5" /> {format.label}
                      </span>
                    );
                  })}
                </div>
              )}

              {'link' in step && step.link && (
                <Link
                  to={step.link.to}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 mt-4"
                >
                  {step.link.label} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}

              <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                {previousStep ? (
                  <a href={`#step-${previousStep.number}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900">
                    <ArrowLeft className="w-3.5 h-3.5" /> Step {previousStep.number}
                  </a>
                ) : <span />}
                {nextStep ? (
                  <a href={`#step-${nextStep.number}`} className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-800">
                    Next: {nextStep.number} <ArrowDown className="w-3.5 h-3.5" />
                  </a>
                ) : <span />}
              </div>
            </article>
          );
        })}
      </div>
    </section>

    <section className="border-t border-slate-200 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6 py-10 lg:py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 mt-0.5 text-emerald-700 shrink-0" />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950">Ready to try it?</h2>
            <p className="text-sm text-slate-600 mt-1">Your first scan is only a few clicks away.</p>
          </div>
        </div>
        <Link
          to="/studio"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Open Recognition Studio <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  </PublicLayout>
);