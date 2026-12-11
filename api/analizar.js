const MODELO = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const PROMPT = 'Identifica los alimentos de la foto y estima el peso de cada porción. Responde solo JSON: {"alimentos":[{"nombre":"en español","gramos":número,"kcal_por_100g":número}],"nota":"una frase sobre la incertidumbre"}. Si no hay comida, devuelve "alimentos":[] y explícalo en "nota".';

export async function POST(request) {
  const foto = Buffer.from(await request.arrayBuffer());
  if (!foto.length || foto.length > 4_000_000) {
    return Response.json({ error: "Foto vacía o demasiado grande" }, { status: 400 });
  }
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: PROMPT },
          { inline_data: { mime_type: "image/jpeg", data: foto.toString("base64") } }
        ] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    const data = await r.json();
    if (!r.ok) {
      console.error(data);
      return Response.json({ error: "El servicio de IA respondió " + r.status }, { status: 502 });
    }
    return Response.json(JSON.parse(data.candidates[0].content.parts.map(p => p.text || "").join("")));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "No se pudo leer la respuesta de la IA" }, { status: 502 });
  }
}
