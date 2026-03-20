'use client';

import { useCallback, useRef, useState } from 'react';
import type { FmeaReport } from '@/lib/fmea';
import { formatReportForClipboard } from '@/lib/fmea';

const EXAMPLE_PLACEHOLDER = `Example: A mobile app matching freelance designers with small SaaS founders — $19/mo subscription, 20% take on project fees, growth via Instagram + cold email to founders, target 500 paying users in year one.`;

function severityTone(sev: number): string {
  if (!Number.isFinite(sev)) return 'border-white/10 bg-white/5';
  if (sev <= 3) return 'border-cyan-500/30 bg-cyan-500/10';
  if (sev <= 6) return 'border-amber-400/35 bg-amber-400/10';
  return 'border-rose-500/35 bg-rose-500/10';
}

function overallRiskTone(score: number): string {
  if (!Number.isFinite(score)) return 'border-white/15 bg-white/5';
  if (score <= 33) return 'border-emerald-400/40 bg-emerald-500/10';
  if (score <= 66) return 'border-amber-400/40 bg-amber-500/10';
  return 'border-rose-500/45 bg-rose-500/10';
}

export default function HomePage() {
  const [text, setText] = useState('');
  const [lastSubmittedText, setLastSubmittedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<FmeaReport | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'err'>('idle');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const analyze = useCallback(async () => {
    setError('');
    setCopyState('idle');
    const trimmed = text.trim();
    if (trimmed.length < 10) {
      setError('Add at least 10 characters describing your idea or plan.');
      return;
    }

    setLoading(true);
    setReport(null);
    try {
      const res = await fetch('/api/fmea', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
            ? (data as { error: string }).error
            : `Request failed (${res.status})`;
        throw new Error(msg);
      }
      if (
        !data ||
        typeof data !== 'object' ||
        !('report' in data) ||
        !(data as { report: unknown }).report
      ) {
        throw new Error('Invalid response');
      }
      const nextReport = (data as { report: FmeaReport }).report;
      setReport(nextReport);
      setLastSubmittedText(trimmed);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }, [text]);

  const runAnotherVariation = useCallback(() => {
    if (!lastSubmittedText) return;
    setText(lastSubmittedText);
    setReport(null);
    setError('');
    setCopyState('idle');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(
        lastSubmittedText.length,
        lastSubmittedText.length
      );
    });
  }, [lastSubmittedText]);

  const copyFullReport = useCallback(async () => {
    if (!report) return;
    const body = formatReportForClipboard(report, text);
    try {
      await navigator.clipboard.writeText(body);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('err');
    }
  }, [report, text]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-10 border-b border-white/10 pb-8">
        <p className="text-sm font-medium uppercase tracking-wide text-white/50">
          FMEA for ideas
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Stress-test your plan in 30 seconds
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/70">
          Paste any business idea, trade, or plan. You get the top{' '}
          <span className="font-semibold text-white">5 failure modes</span>, severity (1–10),
          what triggers each, and concrete prevention — ready to copy.
        </p>
      </header>

      <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
        <label htmlFor="idea" className="block text-sm font-semibold text-white/90">
          Your idea / plan
        </label>
        <textarea
          ref={textareaRef}
          id="idea"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE_PLACEHOLDER}
          className="mt-2 w-full resize-y rounded-lg border border-white/12 bg-black/30 px-3 py-2 text-[15px] text-white placeholder:text-white/35 focus:border-cyan-400/50 focus:outline-none focus:ring-1 focus:ring-cyan-400/40"
          disabled={loading}
        />
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={analyze}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-lg bg-cyan-500/90 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'Analyzing…' : 'Analyze'}
            </button>
            {lastSubmittedText ? (
              <button
                type="button"
                onClick={runAnotherVariation}
                disabled={loading}
                className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Run another variation
              </button>
            ) : null}
          </div>
          <p className="text-xs text-white/45">
            Powered by Claude. Rate limits apply per IP.
          </p>
        </div>
      </section>

      {error ? (
        <div
          className="mt-6 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {report ? (
        <section className="mt-10">
          <div
            className={`mb-6 rounded-2xl border px-5 py-6 sm:px-8 sm:py-8 ${overallRiskTone(
              report.overall_risk_score
            )}`}
          >
            <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
              Overall risk score
            </p>
            <p className="mt-2 text-center text-5xl font-black tabular-nums tracking-tight text-white sm:text-6xl">
              {report.overall_risk_score}
              <span className="text-2xl font-bold text-white/50">/100</span>
            </p>
            <p className="mx-auto mt-3 max-w-md text-center text-sm text-white/70">
              Holistic risk for the idea as stated — higher means more ways things can go wrong or hurt you.
            </p>
          </div>

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold">FMEA report</h2>
            <button
              type="button"
              onClick={copyFullReport}
              className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
            >
              {copyState === 'copied'
                ? 'Copied!'
                : copyState === 'err'
                  ? 'Copy failed — select & copy manually'
                  : 'Copy full report'}
            </button>
          </div>

          <ul className="grid gap-4 sm:grid-cols-1">
            {report.failure_modes.map((fm, i) => (
              <li
                key={`${fm.failure_mode}-${i}`}
                className={`rounded-xl border p-4 sm:p-5 ${severityTone(fm.severity)}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-base font-bold leading-snug text-white">
                    {i + 1}. {fm.failure_mode}
                  </h3>
                  <span className="shrink-0 rounded-full border border-black/20 bg-black/25 px-3 py-1 text-xs font-bold">
                    Severity {fm.severity}/10
                  </span>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="font-semibold text-white/80">Trigger</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-white/85">{fm.trigger}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white/80">Second-order failure</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-white/85">
                      {fm.second_order_failure}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white/80">Prevention</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-white/85">{fm.prevention}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex items-center justify-center gap-3 rounded-xl border border-dashed border-white/20 bg-black/25 px-4 py-5 text-center">
            <span className="select-none text-lg opacity-80" aria-hidden>
              🔒
            </span>
            <p className="text-sm font-semibold text-white/85">
              Unlock deeper analysis (coming soon)
            </p>
          </div>
        </section>
      ) : null}
    </main>
  );
}
