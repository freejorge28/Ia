import http from "node:http";
import { readFile } from "node:fs/promises";

const PROMPT = 'Identifica los alimentos de la foto y estima el peso de cada porción. Responde solo JSON: {"alimentos":[{"nombre":"en español","gramos":número,"kcal_por_100g":número}],"nota":"una frase sobre la incertidumbre"}. Si no hay comida, devuelve "alimentos":[] y explícalo en "nota".';
const MODELO = process.env.MODELO || "gemma4:e4b";

http.createServer(async (req, res) => {
  const json = (code, body) => res.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  try {
    if (req.method === "POST" && req.url === "/api/analizar") {
      const partes = [];
      let total = 0;
      for await (const p of req) {
        total += p.length;
        if (total > 4_000_000) return json(413, { error: "Foto demasiado grande" });
        partes.push(p);
      }
      const r = await fetch("http://localhost:11434/api/generate", {
        method: "POST",
        body: JSON.stringify({ model: MODELO, prompt: PROMPT, images: [Buffer.concat(partes).toString("base64")], format: "json", stream: false })
      });
      const data = await r.json();
      if (!r.ok) return json(502, { error: data.error });
      return json(200, JSON.parse(data.response));
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(await readFile(new URL("index.html", import.meta.url)));
  } catch (e) {
    console.error(e);
    json(500, { error: "Revisa que Ollama esté abierto" });
  }
}).listen(3000, () => console.log("Abre http://localhost:3000"));
