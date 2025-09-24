// app.js
// Front-end logic: fetch cards, show card, flip, create, and fallback to localStorage.
// Keep functions small and commented for easy reading.

(() => {
  const API = "http://localhost:8000/flashcards";
  const LS_KEY = "flashcards_fallback_v1";

  // DOM references
  const loader = document.getElementById("loader");
  const cardEl = document.getElementById("card");
  const cardFront = document.getElementById("cardFront");
  const cardBack = document.getElementById("cardBack");
  const wordText = document.getElementById("wordText");
  const meaningText = document.getElementById("meaningText");
  const exampleText = document.getElementById("exampleText");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const addForm = document.getElementById("addForm");
  const formFeedback = document.getElementById("formFeedback");
  const statusBar = document.getElementById("statusBar");
  const cardIndexEl = document.getElementById("cardIndex");
  const cardCreatedEl = document.getElementById("cardCreated");
  const cardInfo = document.getElementById("cardInfo");
  const clearLocalBtn = document.getElementById("clearLocal");
  const themeToggle = document.getElementById("themeToggle");

  // App state
  let cards = [];
  let idx = 0;

  // Utility: escape and set text safely (prevents XSS)
  function setTextSafe(el, text){
    // use textContent rather than innerHTML
    el.textContent = text ?? "";
  }

  // Utility: friendly formatted date
  function fmtDate(iso){
    if(!iso) return "";
    try{
      const d = new Date(iso);
      return d.toLocaleString();
    }catch(e){ return iso; }
  }

  // Show/hide loader
  function showLoader(show){
    loader.hidden = !show;
    cardInfo.hidden = show;
  }

  // Load cards from API, fall back to localStorage if necessary.
  async function loadCards(){
    showLoader(true);
    statusBar.textContent = "Buscando flashcards...";
    try{
      const res = await fetch(API);
      if(!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      // If API returned empty array, try localStorage fallback or provide mock data
      if(Array.isArray(data) && data.length > 0){
        // Normalize shape: ensure keys exist
        cards = data.map(normalizeCard);
        // Persist a copy to local fallback (useful if API later goes down)
        saveLocalFallback(cards);
      } else {
        // API returned empty - check local storage or inject mock
        const local = readLocalFallback();
        if(local.length) {
          cards = local;
        } else {
          cards = getMockCards();
        }
      }
      idx = 0;
      showCard(idx);
      statusBar.textContent = `Carregados ${cards.length} card(s).`;
    } catch (err) {
      // Network or CORS or server error: use localStorage or mock
      console.warn("Erro ao buscar API:", err);
      const local = readLocalFallback();
      if(local.length){
        cards = local;
        idx = 0;
        showCard(idx);
        statusBar.textContent = "Usando fallback local (offline).";
      } else {
        cards = getMockCards();
        idx = 0;
        showCard(idx);
        statusBar.textContent = "API indisponível — mostrando cards de exemplo.";
      }
    } finally {
      showLoader(false);
    }
  }

  // Normalize card object to predictable keys
  function normalizeCard(raw){
    return {
      id: raw.id ?? null,
      word: String(raw.word ?? "").trim(),
      meaning: String(raw.meaning ?? "").trim(),
      example: raw.example ? String(raw.example).trim() : "",
      created_at: raw.created_at ?? new Date().toISOString()
    };
  }

  // Show card at index i
  function showCard(i){
    if(!cards.length){
      setTextSafe(wordText, "Sem cards");
      setTextSafe(meaningText, "");
      setTextSafe(exampleText, "");
      cardIndexEl.textContent = "Card 0 de 0";
      cardCreatedEl.textContent = "";
      return;
    }
    idx = ((i % cards.length) + cards.length) % cards.length; // safe mod
    const c = cards[idx];
    // Fill content safely
    setTextSafe(wordText, c.word || "—");
    setTextSafe(meaningText, c.meaning || "");
    setTextSafe(exampleText, c.example ? `Exemplo: ${c.example}` : "");
    cardIndexEl.textContent = `Card ${idx + 1} de ${cards.length}`;
    cardCreatedEl.textContent = c.created_at ? `Criado: ${fmtDate(c.created_at)}` : "";
    // ensure front is visible
    cardEl.classList.remove("flipped");
    cardEl.setAttribute("aria-pressed", "false");
    cardFront.setAttribute("aria-hidden", "false");
    cardBack.setAttribute("aria-hidden", "true");
  }

  // Flip card UI
  function toggleFlip(){
    const flipped = cardEl.classList.toggle("flipped");
    cardEl.setAttribute("aria-pressed", String(flipped));
    cardFront.setAttribute("aria-hidden", String(flipped));
    cardBack.setAttribute("aria-hidden", String(!flipped));
  }

  // Create card via API; fallback to localStorage if POST fails
  async function createCard(payload){
    // minimal shape validation client-side
    if(!payload.word || !payload.meaning) throw new Error("Campos obrigatórios faltando");

    // optimistic: try API first
    try{
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if(!res.ok){
        const text = await res.text().catch(()=>"");
        throw new Error(`HTTP ${res.status} ${text}`);
      }
      const created = await res.json();
      const c = normalizeCard(created);
      // append to in-memory and local fallback
      cards.push(c);
      saveLocalFallback(cards);
      return c;
    } catch (err) {
      // if API fails, save locally and return a generated card
      console.warn("POST falhou, salvando no fallback local:", err);
      const local = readLocalFallback();
      const gen = {
        id: `local-${Date.now()}`,
        word: payload.word,
        meaning: payload.meaning,
        example: payload.example || "",
        created_at: new Date().toISOString()
      };
      local.push(gen);
      writeLocalFallback(local);
      // update in-memory
      cards.push(gen);
      return gen;
    }
  }

  // localStorage helpers
  function readLocalFallback(){
    try{
      const raw = localStorage.getItem(LS_KEY);
      if(!raw) return [];
      const arr = JSON.parse(raw);
      if(!Array.isArray(arr)) return [];
      return arr.map(normalizeCard);
    }catch(e){ console.warn("Erro lendo localStorage", e); return []; }
  }
  function writeLocalFallback(arr){
    try{
      localStorage.setItem(LS_KEY, JSON.stringify(arr));
    }catch(e){ console.warn("Erro escrevendo localStorage", e); }
  }
  function saveLocalFallback(arr){
    // store a sanitized minimal copy
    const copy = arr.map(c => ({
      id: c.id, word: c.word, meaning: c.meaning, example: c.example, created_at: c.created_at
    }));
    writeLocalFallback(copy);
  }

  // Provide 2-3 mock cards if no data available
  function getMockCards(){
    return [
      { id: "mock-1", word: "serendipity", meaning: "Acontecimento feliz inesperado.", example: "Finding that book was pure serendipity.", created_at: new Date().toISOString() },
      { id: "mock-2", word: "alleviate", meaning: "Reduzir ou aliviar (dor, problema).", example: "This pill will help alleviate the pain.", created_at: new Date().toISOString() }
    ];
  }

  // Form submit handler
  addForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    formFeedback.hidden = true;

    const word = addForm.word.value?.trim();
    const meaning = addForm.meaning.value?.trim();
    const example = addForm.example.value?.trim();

    if(!word || !meaning){
      showFormFeedback("Preencha os campos obrigatórios (palavra e significado).", "error");
      return;
    }

    // disable submit while saving
    const submitBtn = addForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = "Salvando...";

    try{
      const newCard = await createCard({ word, meaning, example });
      showFormFeedback("Salvo com sucesso!", "success");
      // clear form
      addForm.reset();
      // show the newly added card (last index)
      showCard(cards.length - 1);
      statusBar.textContent = "Card salvo.";
    } catch (err) {
      console.error(err);
      showFormFeedback("Erro ao salvar o card.", "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Salvar";
    }
  });

  function showFormFeedback(msg, type="success"){
    formFeedback.hidden = false;
    formFeedback.textContent = msg;
    formFeedback.className = `feedback ${type === "error" ? "error" : "success"}`;
  }

  // Prev/Next handlers
  prevBtn.addEventListener("click", () => showCard(idx - 1));
  nextBtn.addEventListener("click", () => showCard(idx + 1));

  // Card click/keyboard to flip
  cardEl.addEventListener("click", toggleFlip);
  cardEl.addEventListener("keydown", (ev) => {
    if(ev.key === "Enter" || ev.key === " "){
      ev.preventDefault();
      toggleFlip();
    }
    if(ev.key === "ArrowLeft") showCard(idx - 1);
    if(ev.key === "ArrowRight") showCard(idx + 1);
  });

  // Clear fallback local storage
  clearLocalBtn.addEventListener("click", () => {
    if(confirm("Deseja realmente limpar os dados salvos localmente?")) {
      localStorage.removeItem(LS_KEY);
      statusBar.textContent = "Fallback local limpo.";
      alert("Fallback local limpo. Recarregue para buscar da API.");
    }
  });

  // Theme toggle (light/dark)
  function loadTheme(){
    const saved = localStorage.getItem("theme_pref");
    if(saved === "dark"){
      document.body.classList.add("dark");
      themeToggle.textContent = "☀️";
      themeToggle.setAttribute("aria-pressed", "true");
    } else {
      document.body.classList.remove("dark");
      themeToggle.textContent = "🌙";
      themeToggle.setAttribute("aria-pressed", "false");
    }
  }
  themeToggle.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark");
    localStorage.setItem("theme_pref", isDark ? "dark" : "light");
    themeToggle.textContent = isDark ? "☀️" : "🌙";
    themeToggle.setAttribute("aria-pressed", String(isDark));
  });
  loadTheme();

  // Initialize app
  loadCards();

  // Expose some helpers to console for debugging (optional)
  window.__fc = {
    loadCards, showCard, readLocalFallback, writeLocalFallback, getMockCards
  };

})();
