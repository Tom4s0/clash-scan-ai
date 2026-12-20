export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb'
    }
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Usa POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY não configurada na Vercel.' });
  }

  try {
    const { imageBase64, mimeType = 'image/jpeg', thLevel = 'auto', style = 'best' } = req.body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: 'Imagem em falta no pedido.' });
    }

    const prompt = [
      'Analisa esta base do Clash of Clans e devolve um plano de ataque em português de Portugal.',
      `Nível do TH: ${thLevel}. Estilo preferido: ${style}.`,
      'Inclui: 1) Composição de tropas, feitiços, heróis e máquina de cerco; 2) Direção de entrada no relógio (1h-12h); 3) Plano passo a passo para 3 estrelas.'
    ].join(' ');

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: imageBase64 } }
              ]
            }
          ]
        })
      }
    );

    const raw = await geminiRes.text();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return res.status(502).json({ error: 'Resposta inválida da API Gemini.', details: raw.slice(0, 200) });
    }

    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({
        error: parsed?.error?.message || 'Erro ao chamar a API Gemini.'
      });
    }

    const strategy = parsed?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join('\n') || 'Sem resposta textual da IA.';

    return res.status(200).json({ strategy });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Erro interno no servidor.' });
  }
}
