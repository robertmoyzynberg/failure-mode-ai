import { NextRequest, NextResponse } from 'next/server';
import { assertFmeaReport, extractJsonObject } from '@/lib/fmea';
import { getClientIp } from '@/lib/client-ip';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'edge';

const MODEL =
  process.env.ANTHROPIC_MODEL ?? 'claude-3-5-sonnet-20241022';

function buildPrompt(userText: string): string {
  const t = userText.trim();
  return `You are an expert in Failure Modes and Effects Analysis (FMEA) for business ideas, trades, and plans.

Given the user's idea/plan below, produce exactly 5 failure modes — the most important ones — ranked by practical impact.

You MUST return ONLY one JSON object (no markdown, no code fences, no keys other than those listed, no trailing commentary) that matches this strict schema:

Strict JSON schema (types are exact):
{
  "type": "object",
  "required": ["overall_risk_score", "failure_modes"],
  "properties": {
    "overall_risk_score": { "type": "integer", "minimum": 1, "maximum": 100 },
    "failure_modes": {
      "type": "array",
      "minItems": 5,
      "maxItems": 5,
      "items": {
        "type": "object",
        "required": ["failure_mode", "severity", "trigger", "second_order_failure", "prevention"],
        "properties": {
          "failure_mode": { "type": "string", "minLength": 1 },
          "severity": { "type": "integer", "minimum": 1, "maximum": 10 },
          "trigger": { "type": "string", "minLength": 1 },
          "second_order_failure": { "type": "string", "minLength": 1 },
          "prevention": { "type": "string", "minLength": 1 }
        }
      }
    }
  }
}

Field rules:
- overall_risk_score: single integer 1–100 summarizing holistic risk of the plan as stated (1 = low, 100 = very high).
- failure_modes: exactly 5 objects, in descending order of importance.
- severity: integer 1–10 per failure mode.
- failure_mode: short, concrete title.
- trigger: conditions/events that cause or expose this failure.
- second_order_failure: what additional failure or damage happens next if this failure occurs (cascade / downstream effect).
- prevention: concrete, actionable prevention (not generic advice).

User idea/plan:
${t}`;
}

function getAnthropicText(data: unknown): string {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid Anthropic response');
  }
  const d = data as Record<string, unknown>;
  const content = d.content;
  if (!Array.isArray(content)) {
    throw new Error('Anthropic response missing content');
  }
  const parts: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    const b = block as Record<string, unknown>;
    if (b.type === 'text' && typeof b.text === 'string') {
      parts.push(b.text);
    }
  }
  const joined = parts.join('\n').trim();
  if (!joined) {
    throw new Error('Anthropic response had no text');
  }
  return joined;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Server missing ANTHROPIC_API_KEY' },
      { status: 500 }
    );
  }

  const ip = getClientIp(request);
  const limited = rateLimit(ip);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Try again later.', retryAfterSec: limited.retryAfterSec },
      {
        status: 429,
        headers: {
          'Retry-After': String(limited.retryAfterSec)
        }
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const text =
    body &&
    typeof body === 'object' &&
    'text' in body &&
    typeof (body as { text: unknown }).text === 'string'
      ? (body as { text: string }).text.trim()
      : '';

  if (!text) {
    return NextResponse.json(
      { error: 'Field "text" is required (non-empty string)' },
      { status: 400 }
    );
  }

  if (text.length > 12_000) {
    return NextResponse.json(
      { error: 'Text too long (max 12000 characters)' },
      { status: 400 }
    );
  }

  if (text.length < 10) {
    return NextResponse.json(
      { error: 'Please add a bit more detail (at least 10 characters)' },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        temperature: 0.2,
        system:
          'You output only valid JSON matching the user schema. No markdown, no prose outside JSON.',
        messages: [
          {
            role: 'user',
            content: buildPrompt(text)
          }
        ]
      })
    });

    const raw = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      const msg =
        raw &&
        typeof raw === 'object' &&
        'error' in raw &&
        raw.error &&
        typeof (raw as { error: { message?: string } }).error === 'object'
          ? (raw as { error: { message?: string } }).error.message
          : undefined;
      return NextResponse.json(
        { error: msg || 'Anthropic API error' },
        { status: upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502 }
      );
    }

    const anthropicText = getAnthropicText(raw);
    const parsed = extractJsonObject(anthropicText);
    const report = assertFmeaReport(parsed);

    return NextResponse.json({ report });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Analysis failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
