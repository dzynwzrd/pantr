// Server-only route: the API key never ships inside the app.
// The phone sends the receipt photo here; this calls Claude and returns items.

const MODEL = process.env.CLAUDE_MODEL ?? 'claude-sonnet-5-5';
const MAX_BASE64_BYTES = 9 * 1024 * 1024; // the API's per-image limit is 10 MB base64

const SYSTEM = `You read grocery receipts and online cart screenshots for PanTree, a pantry app.
Return every purchased product line. Skip totals, tax, discounts, bag fees, loyalty lines and payment lines.
For each product:
- name: a clean, human product name ("UNEXP CHED" -> "Unexpected Cheddar"). Expand store shorthand when you can.
- rawText: the line exactly as printed.
- quantity: a short amount like "6 ct", "32 oz", "1.2 lb", "1". Use what's printed; otherwise your best short guess.
- category: "perishable" (fresh food that spoils within weeks: produce, dairy, meat, bread),
  "pantry" (shelf-stable food and drinks), or "household" (non-food: cleaning, paper goods, toiletries).
- restockDays: your estimate of how many days a typical 1–2 person household takes to use it up.
- confidence: "low" if the line is abbreviated or ambiguous enough that the name could be wrong, else "high".
- price: the line price as a number, if printed.
- conflicts: names from the user's dietary preferences that this product likely conflicts with. Empty if none.
If the image isn't a receipt or cart, return an empty items list.`;

const TOOL = {
  name: 'record_receipt',
  description: 'Record the parsed receipt.',
  input_schema: {
    type: 'object',
    properties: {
      store: { type: ['string', 'null'], description: 'Store name, if visible.' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            rawText: { type: 'string' },
            quantity: { type: 'string' },
            category: { type: 'string', enum: ['perishable', 'pantry', 'household'] },
            restockDays: { type: 'integer', minimum: 1, maximum: 365 },
            confidence: { type: 'string', enum: ['high', 'low'] },
            price: { type: 'number' },
            conflicts: { type: 'array', items: { type: 'string' } },
          },
          required: ['name', 'rawText', 'quantity', 'category', 'restockDays', 'confidence'],
        },
      },
    },
    required: ['store', 'items'],
  },
};

function friendlyError(status: number): string {
  if (status === 401 || status === 403) return 'The API key isn’t valid. Check ANTHROPIC_API_KEY in .env.';
  if (status === 400) return 'The AI couldn’t read that image. Try a clearer photo.';
  if (status === 402) return 'The API account is out of credit. Add credit in the Anthropic Console.';
  if (status === 413) return 'Image too large. Try a closer or smaller photo.';
  if (status === 429) return 'Too many scans at once. Wait a moment and try again.';
  if (status >= 500) return 'The AI is busy right now. Try again in a moment.';
  return `The AI request failed (${status}).`;
}

type Body = {
  imageBase64?: string;
  mimeType?: string;
  /** A long receipt swept in several overlapping frames, top to bottom. */
  images?: { base64: string; mimeType?: string }[];
  preferences?: string[];
};

/** Most frames one sweep may send. */
const MAX_FRAMES = 8;

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function POST(request: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return Response.json(
      { error: 'Missing ANTHROPIC_API_KEY. Add it to the .env file and restart Expo.' },
      { status: 500 }
    );
  }

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const raw = body.images?.length
    ? body.images.slice(0, MAX_FRAMES)
    : body.imageBase64
      ? [{ base64: body.imageBase64, mimeType: body.mimeType }]
      : [];
  const frames = raw
    .filter((f) => typeof f?.base64 === 'string')
    .map((f) => ({
      data: f.base64.replace(/^data:[^;]+;base64,/, ''),
      mediaType: ALLOWED_TYPES.includes(f.mimeType ?? '') ? f.mimeType! : 'image/jpeg',
    }));
  if (!frames.length) return Response.json({ error: 'No image sent.' }, { status: 400 });
  if (frames.reduce((n, f) => n + f.data.length, 0) > MAX_BASE64_BYTES * 2 || frames.some((f) => f.data.length > MAX_BASE64_BYTES)) {
    return Response.json({ error: 'Image too large. Try a closer or smaller photo.' }, { status: 413 });
  }
  const prefs = (body.preferences ?? []).filter((p) => typeof p === 'string').slice(0, 20);

  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      signal: AbortSignal.timeout(55_000),
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        system: SYSTEM,
        tools: [TOOL],
        tool_choice: { type: 'tool', name: 'record_receipt' },
        messages: [
          {
            role: 'user',
            content: [
              ...frames.map((f) => ({ type: 'image', source: { type: 'base64', media_type: f.mediaType, data: f.data } })),
              ...(frames.length > 1
                ? [
                    {
                      type: 'text',
                      text: `These ${frames.length} photos are one long receipt, swept from top to bottom. Neighbouring photos overlap: read them as one receipt and list each product line once, in order.`,
                    },
                  ]
                : []),
              {
                type: 'text',
                text: prefs.length
                  ? `The user's dietary preferences: ${prefs.join(', ')}.`
                  : 'The user has set no dietary preferences.',
              },
            ],
          },
        ],
      }),
    });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return Response.json(
      { error: timedOut ? 'The AI took too long. Try again.' : 'Couldn’t reach the AI. Check the internet connection.' },
      { status: 504 }
    );
  }

  if (!res.ok) {
    const detail = await res.text();
    console.error('Claude API error', res.status, detail);
    return Response.json({ error: friendlyError(res.status) }, { status: 502 });
  }

  const data = await res.json();
  const block = (data.content ?? []).find((c: { type: string }) => c.type === 'tool_use');
  if (!block?.input) {
    return Response.json({ error: 'The AI returned no items.' }, { status: 502 });
  }
  return Response.json(block.input);
}
