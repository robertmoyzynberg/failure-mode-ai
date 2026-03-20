export type FmeaItem = {
  failure_mode: string;
  severity: number;
  trigger: string;
  /** Downstream / cascading failure if the primary failure occurs */
  second_order_failure: string;
  prevention: string;
};

export type FmeaReport = {
  /** Aggregate 1 (lowest perceived risk) to 100 (highest) */
  overall_risk_score: number;
  failure_modes: FmeaItem[];
};

export function extractJsonObject(text: string): unknown {
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first === -1 || last === -1 || last <= first) {
    throw new Error('Could not locate JSON object in model response');
  }
  return JSON.parse(text.slice(first, last + 1));
}

export function assertFmeaReport(payload: unknown): FmeaReport {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid payload');
  }
  const obj = payload as Record<string, unknown>;
  const overallRaw = obj.overall_risk_score;
  const overallNum = Number(overallRaw);
  if (
    !Number.isFinite(overallNum) ||
    !Number.isInteger(overallNum) ||
    overallNum < 1 ||
    overallNum > 100
  ) {
    throw new Error('overall_risk_score must be an integer 1–100');
  }
  const overall = overallNum;

  const modes = obj.failure_modes;
  if (!Array.isArray(modes) || modes.length !== 5) {
    throw new Error('Expected exactly 5 failure_modes');
  }

  const failure_modes: FmeaItem[] = modes.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`failure_modes[${idx}] must be an object`);
    }
    const row = item as Record<string, unknown>;
    const failure_mode = row.failure_mode;
    const severityRaw = row.severity;
    const trigger = row.trigger;
    const second_order_failure = row.second_order_failure;
    const prevention = row.prevention;

    if (typeof failure_mode !== 'string' || !failure_mode.trim()) {
      throw new Error(`failure_modes[${idx}].failure_mode required`);
    }
    const severity = Number.parseInt(String(severityRaw), 10);
    if (!Number.isFinite(severity) || severity < 1 || severity > 10) {
      throw new Error(`failure_modes[${idx}].severity must be 1–10`);
    }
    if (typeof trigger !== 'string' || !trigger.trim()) {
      throw new Error(`failure_modes[${idx}].trigger required`);
    }
    if (typeof second_order_failure !== 'string' || !second_order_failure.trim()) {
      throw new Error(`failure_modes[${idx}].second_order_failure required`);
    }
    if (typeof prevention !== 'string' || !prevention.trim()) {
      throw new Error(`failure_modes[${idx}].prevention required`);
    }

    return {
      failure_mode: failure_mode.trim(),
      severity,
      trigger: trigger.trim(),
      second_order_failure: second_order_failure.trim(),
      prevention: prevention.trim()
    };
  });

  return { overall_risk_score: overall, failure_modes };
}

export function formatReportForClipboard(report: FmeaReport, idea: string): string {
  const lines: string[] = [];
  lines.push('FMEA Report');
  lines.push('===========');
  lines.push('');
  lines.push('Idea / plan:');
  lines.push(idea.trim());
  lines.push('');
  lines.push(`Overall risk score: ${report.overall_risk_score}/100`);
  lines.push('');
  report.failure_modes.forEach((fm, i) => {
    lines.push(`--- Failure mode ${i + 1} ---`);
    lines.push(`Failure: ${fm.failure_mode}`);
    lines.push(`Severity: ${fm.severity}/10`);
    lines.push(`Trigger: ${fm.trigger}`);
    lines.push(`Second-order failure: ${fm.second_order_failure}`);
    lines.push(`Prevention: ${fm.prevention}`);
    lines.push('');
  });
  return lines.join('\n').trimEnd();
}
