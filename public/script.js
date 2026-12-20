const butonAI = document.getElementById("optimizeaza");
const butonCopiaza = document.getElementById("copiaza");
const inputCerinta = document.getElementById("cerinta");
const selectRol = document.getElementById("rol");
const selectDetaliu = document.getElementById("detaliu");
const selectFormat = document.getElementById("format");
const rezultat = document.getElementById("rezultat");

let resetTimer = null;

function iaTextRezultat() {
  if (!rezultat) return "";
  return (rezultat.value !== undefined ? rezultat.value : rezultat.textContent).trim();
}

async function copiazaInClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback pentru HTTP local (de ex. cand testezi de pe telefon pe Wi-Fi)
  const temp = document.createElement("textarea");
  temp.value = text;
  temp.style.position = "fixed";
  temp.style.left = "-9999px";
  temp.setAttribute("readonly", "");
  document.body.appendChild(temp);
  temp.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(temp);
  if (!ok) {
    throw new Error("Nu am putut copia automat textul.");
  }
}

if (butonCopiaza) {
  butonCopiaza.addEventListener("click", async function () {
    const text = iaTextRezultat();
    if (!text) return;

    clearTimeout(resetTimer);

    try {
      await copiazaInClipboard(text);
      butonCopiaza.textContent = "✓ Copiat!";
      butonCopiaza.classList.add("copied");
    } catch {
      butonCopiaza.textContent = "Selectează și apasă Ctrl+C";
    }

    resetTimer = setTimeout(function () {
      butonCopiaza.textContent = "Copiază promptul";
      butonCopiaza.classList.remove("copied");
    }, 2000);
  });
}

if (butonAI) {
  butonAI.addEventListener("click", async function () {
    const cerinta = inputCerinta.value.trim();
    const rol = selectRol.value;
    const detaliu = selectDetaliu.value;
    const format = selectFormat.value;

    if (cerinta === "") {
      alert("Please enter your request first!");
      inputCerinta.focus();
      return;
    }

    rezultat.textContent = "AI is optimizing the prompt...";
    butonAI.disabled = true;
    if (butonCopiaza) {
      clearTimeout(resetTimer);
      butonCopiaza.disabled = true;
      butonCopiaza.textContent = "Copiază promptul";
      butonCopiaza.classList.remove("copied");
    }

    try {
      const raspuns = await fetch("/optimizeaza", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          cerinta,
          rol,
          detaliu,
          format
        })
      });

      const text = await raspuns.text();
      console.log("Status:", raspuns.status);
      console.log("Raspuns server:", text);

      let date;
      try {
        date = JSON.parse(text);
      } catch {
        throw new Error(
          `Serverul a returnat altceva decat JSON (status ${raspuns.status}).`
        );
      }

      if (!raspuns.ok || !date.prompt) {
        throw new Error(
          date.error || date.eroare || `Eroare server (status ${raspuns.status}).`
        );
      }

      rezultat.textContent = date.prompt;
      if (butonCopiaza) {
        butonCopiaza.disabled = false;
      }
    } catch (eroare) {
      rezultat.textContent = eroare.message;
    } finally {
      butonAI.disabled = false;
    }
  });
} else {
  console.error("Nu am gasit butonul cu id='optimizeaza' in index.html.");
}

// Optional: apasa Ctrl + Enter in caseta de text pentru optimizare rapida
if (inputCerinta && butonAI) {
  inputCerinta.addEventListener("keydown", function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !butonAI.disabled) {
      event.preventDefault();
      butonAI.click();
    }
  });
}
