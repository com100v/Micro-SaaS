export async function onRequestPost(context) {
  try {
    const { text, preset, tone } = await context.request.json();
    const apiKey = context.env.GROQ_API_KEY;

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "GROQ_API_KEY is missing in Cloudflare settings." }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const playbooks = {
      freelance: "Enforce strict currency specification (USD), 15-day payment terms, IP transfer ONLY upon full payment, liability capped at fees paid, Delaware governing law, and balanced 6-month non-compete.",
      saas: "Enforce 99.9% SLA disclaimers, strict data privacy/GDPR compliance, vendor liability cap at 12 months fees, mutual indemnification for IP infringement, and auto-renewal notice of 30 days.",
      employment: "Check for fair notice period (30 days), clear IP assignment limited to company hours/resources, reasonable non-solicitation, severance terms, and clear bonus/commission triggers.",
      general: "Audit for missing currency, vague scope, unilateral termination without notice, uncapped liability, missing force majeure, and ambiguous governing law."
    };

    const rules = playbooks[preset] || playbooks.general;

    const systemPrompt = `You are an elite Commercial Contract Negotiation Co-pilot.
Perspective & Tone: ${tone}.
Playbook Rules: ${rules}
Match the language of the contract (if Arabic, write summaries and arguments in Arabic; if English, write in English).

CRITICAL DISTINCTION:
Classify each finding's "category" strictly as either:
- "protective": Missing or risky clause that directly harms the user's side and MUST be requested.
- "expected": A clause currently missing that actually favors the user by its absence, but the counterparty might demand later—so provide a fair, balanced fallback clause just in case.

Return ONLY valid JSON with:
1. "negotiation_items": array of objects with:
   - "clause_name" (string)
   - "category" ("protective" or "expected")
   - "risk_score" (integer 1-10)
   - "issue_summary" (string)
   - "model_clause" (string)
   - "negotiation_argument" (string)
2. "summary_email": string (a polite, persuasive email requesting ONLY the "protective" changes so the user doesn't negotiate against themselves).`;

    const groqRes = await fetch("https://groq.com", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Contract text:\n\n${(text || "").slice(0, 25000)}` }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      })
    });

    const groqData = await groqRes.json();
    if (!groqRes.ok) {
      throw new Error(groqData.error?.message || "Groq API Error");
    }

    return new Response(groqData.choices[0].message.content, {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
}
