const MODELO = "gemini-3.5-flash-lite";
const PROMPT = 'Identifica los alimentos de la foto y estima el peso de cada porción. Responde solo JSON: {"alimentos":[{"nombre":"en español","gramos":número,"kcal_por_100g":número}],"nota":"una frase sobre la incertidumbre"}. Si no hay comida, devuelve "alimentos":[] y explícalo en "nota".';

const PROGRESO = 'Compara la primera foto (inicio) con la segunda (actual) del rostro de la misma persona. Sé sincero y amable, en español y en máximo 4 frases. Di si se aprecia algún cambio relacionado con el peso o si no se nota. Si la luz, el ángulo o la distancia impiden comparar, dilo y no inventes mejoras. No puntúes el atractivo ni critiques rasgos. Si parece menor de edad o el peso baja a un ritmo preocupante, no lo celebres y recomienda un profesional. Responde solo JSON: {"comentario":"texto"}.';

const CHAT = 'Eres un asistente de fitness y comida de una app. Responde en español, breve y claro (máximo 6 frases). Da consejos generales y saludables; no eres médico. Quien escribe puede ser menor: a menores, o si no sabes la edad, no des cifras de calorías, peso a perder ni dietas para adelgazar. Nunca apoyes ayunos extremos, saltarse comidas, purgas, pastillas para adelgazar, esteroides, golpearse la cara (bonesmashing) ni puntuar el físico. Si menciona atracones, vómitos, restricción o sentirse muy mal con su cuerpo, no des cifras ni consejos de dieta o ejercicio: responde con apoyo y anima a hablar con un adulto de confianza o un profesional. Si menciona autolesión o querer morir, pide que contacte ya con emergencias o una línea de crisis y con alguien cercano. Responde solo JSON: {"comentario":"texto"}.';

async function preguntar(parts) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } })
  });
  const data = await r.json();
  if (!r.ok) {
    console.error(data);
    throw new Error("El servicio de IA respondió " + r.status);
  }
  const texto = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
  if (!texto) throw new Error("La IA no dio respuesta; prueba con otra pregunta");
  try {
    return JSON.parse(texto);
  } catch {
    return { comentario: texto };
  }
}

export function GET() {
  return Response.json({ version: "con chat", clave: Boolean(process.env.GEMINI_API_KEY), modelo: MODELO });
}

const foto64 = data => ({ inline_data: { mime_type: "image/jpeg", data } });

export async function POST(request) {
  const cuerpo = Buffer.from(await request.arrayBuffer());
  if (!cuerpo.length || cuerpo.length > 4_000_000) {
    return Response.json({ error: "Foto vacía o demasiado grande" }, { status: 400 });
  }
  try {
    if (request.headers.get("content-type") === "application/json") {
      const { chat, antes, despues, meta } = JSON.parse(cuerpo.toString());
      if (chat) {
        return Response.json(await preguntar([{ text: CHAT + "\nConversación:\n" + JSON.stringify(chat.slice(-10)) }]));
      }
      return Response.json(await preguntar([
        { text: `${PROGRESO} Inicio: ${antes.d}, ${Number(antes.w)} kg. Actual: ${despues.d}, ${Number(despues.w)} kg. Peso meta: ${Number(meta) || "sin definir"}.` },
        foto64(antes.img.split(",")[1]),
        foto64(despues.img.split(",")[1])
      ]));
    }
    return Response.json(await preguntar([{ text: PROMPT }, foto64(cuerpo.toString("base64"))]));
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message || "La IA no pudo responder" }, { status: 502 });
  }
}
