const fs = require("fs");
const path = require("path");
const express = require("express");

// Citim fisierul .env fara pachetul dotenv
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  const continut = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  for (const linie of continut.split(/\r?\n/)) {
    const text = linie.trim();
    if (!text || text.startsWith("#")) continue;
    const sep = text.indexOf("=");
    if (sep === -1) continue;
    const cheie = text.slice(0, sep).trim();
    let valoare = text.slice(sep + 1).trim();
    if (
      valoare.length >= 2 &&
      ((valoare.startsWith('"') && valoare.endsWith('"')) ||
        (valoare.startsWith("'") && valoare.endsWith("'")))
    ) {
      valoare = valoare.slice(1, -1);
    }
    if (!process.env[cheie]) process.env[cheie] = valoare;
  }
}

const app = express();

// Permitem primirea datelor JSON
app.use(express.json());

// Servim fisierele HTML, CSS si JavaScript
app.use(express.static(path.join(__dirname, "public")));

// Testam daca serverul functioneaza
app.get("/test", (req, res) => {
  res.send("The server works fine!");
});

// Ruta pentru optimizarea prompturilor cu AI
app.post("/optimizeaza", async (req, res) => {
  try {
    // Verificam configurarea Groq din .env
    const apiKey = process.env.GROQ_API_KEY?.trim();
    const model = process.env.GROQ_MODEL?.trim();

    if (!apiKey || !model) {
      console.error("Lipsesc GROQ_API_KEY sau GROQ_MODEL din fisierul .env.");
      return res.status(500).json({
        eroare: "Server configuration error."
      });
    }

    // Preluam datele utilizatorului
    const { cerinta, rol, detaliu, format } = req.body || {};

    // Verificam cerinta
    if (
      typeof cerinta !== "string" ||
      !cerinta.trim() ||
      cerinta.length > 1000
    ) {
      return res.status(400).json({
        eroare: "Insert a valid request!"
      });
    }

    // Instructiunile de sistem pentru modelul AI
    const instructiuniSistem = `
You are an expert in Prompt Engineering.

Transform the user's request into a clear,
detailed and well-structured prompt.

The prompt must contain:
1. The role
2. The objective
3. Instructions adapted to the request
4. The requested format

Return only the optimized prompt.
Do not answer the user's request directly.
`.trim();

    // Datele trimise de utilizator
    const mesajUtilizator = `
AI role: ${rol || "Not specified"}
Level of detail: ${detaliu || "Not specified"}
Answer format: ${format || "Not specified"}

User request:
${cerinta.trim()}
`.trim();

    // Trimitem cererea catre Groq
    const raspuns = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: instructiuniSistem },
            { role: "user", content: mesajUtilizator }
          ],
          temperature: 0.7
        })
      }
    );

    // Citim raspunsul JSON
    const date = await raspuns.json().catch(() => ({}));

    // Verificam raspunsul modelului
    if (!raspuns.ok) {
      console.error("Eroare Groq:", raspuns.status, date);

      if (raspuns.status === 401) {
        return res.status(500).json({
          eroare: "Invalid API key configuration."
        });
      }

      if (raspuns.status === 429) {
        return res.status(429).json({
          eroare: "Rate limit reached. Please try again in a few seconds."
        });
      }

      return res.status(raspuns.status).json({
        eroare: date.error?.message || "Groq hasn't responded correctly."
      });
    }

    const promptOptimizat = date.choices?.[0]?.message?.content?.trim();

    if (!promptOptimizat) {
      throw new Error("Groq returned an empty response.");
    }

    // Trimitem promptul optimizat catre site
    res.json({
      prompt: promptOptimizat
    });
  } catch (eroare) {
    console.error("Eroare server:", eroare);

    res.status(500).json({
      eroare: "Couldn't connect to Groq."
    });
  }
});

// Pornim serverul - ACEASTA PARTE RAMANE LA FINAL
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server pornit: http://localhost:${PORT}`);
});
