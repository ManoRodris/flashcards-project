// Configuração da API
const API_BASE_URL = "http://localhost:8000"
const API_ENDPOINT = `${API_BASE_URL}/flashcards`

// Estado da aplicação
let flashcards = []
let currentCardIndex = 0
let isFlipped = false
let isLoading = false

// Elementos DOM
const elements = {
  form: document.getElementById("flashcard-form"),
  wordInput: document.getElementById("word"),
  meaningInput: document.getElementById("meaning"),
  exampleInput: document.getElementById("example"),
  submitBtn: document.querySelector(".btn-primary"),
  feedback: document.getElementById("form-feedback"),
  loading: document.getElementById("loading"),
  cardsContainer: document.getElementById("cards-container"),
  emptyState: document.getElementById("empty-state"),
  flashcard: document.getElementById("flashcard"),
  cardWord: document.getElementById("card-word"),
  cardMeaning: document.getElementById("card-meaning"),
  cardExample: document.getElementById("card-example"),
  cardCounter: document.getElementById("card-counter"),
  prevBtn: document.getElementById("prev-btn"),
  nextBtn: document.getElementById("next-btn"),
  themeToggle: document.getElementById("theme-toggle"),
}

// Dados mock para fallback
const mockData = [
  {
    id: 1,
    word: "Hello",
    meaning: "Olá, cumprimento",
    example: "Hello, how are you today?",
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    word: "Beautiful",
    meaning: "Bonito, belo",
    example: "The sunset is beautiful tonight.",
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    word: "Knowledge",
    meaning: "Conhecimento, saber",
    example: "Knowledge is power in today's world.",
    created_at: new Date().toISOString(),
  },
]

// Inicialização da aplicação
document.addEventListener("DOMContentLoaded", () => {
  initializeApp()
  setupEventListeners()
  loadTheme()
})

/**
 * Inicializa a aplicação carregando os flashcards
 */
async function initializeApp() {
  await loadCards()
}

/**
 * Configura todos os event listeners
 */
function setupEventListeners() {
  // Formulário
  elements.form.addEventListener("submit", handleFormSubmit)

  // Navegação dos cartões
  elements.flashcard.addEventListener("click", flipCard)
  elements.flashcard.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      flipCard()
    }
  })

  elements.prevBtn.addEventListener("click", showPreviousCard)
  elements.nextBtn.addEventListener("click", showNextCard)

  // Navegação por teclado
  document.addEventListener("keydown", (e) => {
    if (flashcards.length === 0) return

    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault()
        showPreviousCard()
        break
      case "ArrowRight":
        e.preventDefault()
        showNextCard()
        break
      case " ":
        if (e.target === document.body) {
          e.preventDefault()
          flipCard()
        }
        break
    }
  })

  // Tema
  elements.themeToggle.addEventListener("click", toggleTheme)
}

/**
 * Carrega os flashcards da API ou localStorage
 */
async function loadCards() {
  showLoading(true)

  try {
    // Tenta carregar da API primeiro
    const response = await fetch(API_ENDPOINT)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const data = await response.json()
    flashcards = Array.isArray(data) ? data : []

    // Se a API retornar vazio, usa dados mock
    if (flashcards.length === 0) {
      flashcards = mockData
      saveToLocalStorage()
      showFeedback("Usando dados de exemplo. Cadastre suas próprias palavras!", "success")
    }
  } catch (error) {
    console.error("Erro ao carregar da API:", error)

    // Fallback para localStorage
    flashcards = loadFromLocalStorage()

    if (flashcards.length === 0) {
      flashcards = mockData
      saveToLocalStorage()
    }

    showFeedback("Modo offline ativo. Dados salvos localmente.", "error")
  }

  showLoading(false)
  displayCards()
}

/**
 * Exibe ou oculta o estado de carregamento
 */
function showLoading(show) {
  isLoading = show
  elements.loading.hidden = !show
  elements.cardsContainer.hidden = show || flashcards.length === 0
  elements.emptyState.hidden = show || flashcards.length > 0
}

/**
 * Exibe os flashcards na interface
 */
function displayCards() {
  if (flashcards.length === 0) {
    elements.cardsContainer.hidden = true
    elements.emptyState.hidden = false
    return
  }

  elements.cardsContainer.hidden = false
  elements.emptyState.hidden = true

  currentCardIndex = 0
  showCard(currentCardIndex)
  updateNavigation()
  updateCardCounter()
}

/**
 * Exibe um cartão específico
 */
function showCard(index) {
  if (index < 0 || index >= flashcards.length) return

  const card = flashcards[index]

  // Sanitiza o conteúdo para prevenir XSS
  elements.cardWord.textContent = sanitizeText(card.word)
  elements.cardMeaning.textContent = sanitizeText(card.meaning)
  elements.cardExample.textContent = sanitizeText(card.example)

  // Reset do estado do cartão
  isFlipped = false
  elements.flashcard.classList.remove("flipped")

  currentCardIndex = index
  updateNavigation()
  updateCardCounter()
}

/**
 * Vira o cartão atual
 */
function flipCard() {
  if (flashcards.length === 0) return

  isFlipped = !isFlipped
  elements.flashcard.classList.toggle("flipped", isFlipped)

  // Atualiza o aria-label para acessibilidade
  const label = isFlipped ? "Clique para ver a palavra" : "Clique para ver o significado"
  elements.flashcard.setAttribute("aria-label", label)
}

/**
 * Mostra o cartão anterior
 */
function showPreviousCard() {
  if (flashcards.length === 0) return

  const newIndex = currentCardIndex > 0 ? currentCardIndex - 1 : flashcards.length - 1
  showCard(newIndex)
}

/**
 * Mostra o próximo cartão
 */
function showNextCard() {
  if (flashcards.length === 0) return

  const newIndex = currentCardIndex < flashcards.length - 1 ? currentCardIndex + 1 : 0
  showCard(newIndex)
}

/**
 * Atualiza o estado dos botões de navegação
 */
function updateNavigation() {
  const hasCards = flashcards.length > 0
  const hasMultipleCards = flashcards.length > 1

  elements.prevBtn.disabled = !hasMultipleCards
  elements.nextBtn.disabled = !hasMultipleCards
}

/**
 * Atualiza o contador de cartões
 */
function updateCardCounter() {
  if (flashcards.length === 0) {
    elements.cardCounter.textContent = ""
    return
  }

  elements.cardCounter.textContent = `Card ${currentCardIndex + 1} de ${flashcards.length}`
}

/**
 * Manipula o envio do formulário
 */
async function handleFormSubmit(e) {
  e.preventDefault()

  if (isLoading) return

  // Limpa erros anteriores
  clearFormErrors()

  // Validação
  const formData = getFormData()
  const errors = validateForm(formData)

  if (Object.keys(errors).length > 0) {
    showFormErrors(errors)
    return
  }

  // Submete o formulário
  await createCard(formData)
}

/**
 * Obtém os dados do formulário
 */
function getFormData() {
  return {
    word: elements.wordInput.value.trim(),
    meaning: elements.meaningInput.value.trim(),
    example: elements.exampleInput.value.trim(),
  }
}

/**
 * Valida os dados do formulário
 */
function validateForm(data) {
  const errors = {}

  if (!data.word) {
    errors.word = "A palavra é obrigatória"
  } else if (data.word.length < 2) {
    errors.word = "A palavra deve ter pelo menos 2 caracteres"
  }

  if (!data.meaning) {
    errors.meaning = "O significado é obrigatório"
  } else if (data.meaning.length < 3) {
    errors.meaning = "O significado deve ter pelo menos 3 caracteres"
  }

  if (!data.example) {
    errors.example = "O exemplo é obrigatório"
  } else if (data.example.length < 5) {
    errors.example = "O exemplo deve ter pelo menos 5 caracteres"
  }

  return errors
}

/**
 * Limpa os erros do formulário
 */
function clearFormErrors() {
  document.querySelectorAll(".error-message").forEach((el) => {
    el.textContent = ""
  })
  elements.feedback.textContent = ""
  elements.feedback.className = "feedback"
}

/**
 * Exibe erros do formulário
 */
function showFormErrors(errors) {
  Object.keys(errors).forEach((field) => {
    const errorElement = document.getElementById(`${field}-error`)
    if (errorElement) {
      errorElement.textContent = errors[field]
    }
  })
}

/**
 * Cria um novo flashcard
 */
async function createCard(cardData) {
  setFormLoading(true)

  try {
    // Tenta salvar na API
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cardData),
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const newCard = await response.json()

    // Adiciona à lista local
    flashcards.push(newCard)
    saveToLocalStorage()

    showFeedback("Flashcard criado com sucesso!", "success")
  } catch (error) {
    console.error("Erro ao criar flashcard na API:", error)

    // Fallback para localStorage
    const newCard = {
      id: Date.now(),
      ...cardData,
      created_at: new Date().toISOString(),
    }

    flashcards.push(newCard)
    saveToLocalStorage()

    showFeedback("Flashcard salvo localmente (modo offline)", "success")
  }

  // Limpa o formulário e atualiza a interface
  elements.form.reset()
  displayCards()
  setFormLoading(false)
}

/**
 * Define o estado de carregamento do formulário
 */
function setFormLoading(loading) {
  elements.submitBtn.disabled = loading
  elements.submitBtn.classList.toggle("loading", loading)

  // Desabilita inputs durante o carregamento
  ;[elements.wordInput, elements.meaningInput, elements.exampleInput].forEach((input) => {
    input.disabled = loading
  })
}

/**
 * Exibe feedback para o usuário
 */
function showFeedback(message, type = "success") {
  elements.feedback.textContent = message
  elements.feedback.className = `feedback ${type}`

  // Remove o feedback após 5 segundos
  setTimeout(() => {
    elements.feedback.textContent = ""
    elements.feedback.className = "feedback"
  }, 5000)
}

/**
 * Salva os flashcards no localStorage
 */
function saveToLocalStorage() {
  try {
    localStorage.setItem("flashcards", JSON.stringify(flashcards))
  } catch (error) {
    console.error("Erro ao salvar no localStorage:", error)
  }
}

/**
 * Carrega os flashcards do localStorage
 */
function loadFromLocalStorage() {
  try {
    const stored = localStorage.getItem("flashcards")
    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error("Erro ao carregar do localStorage:", error)
    return []
  }
}

/**
 * Sanitiza texto para prevenir XSS
 */
function sanitizeText(text) {
  const div = document.createElement("div")
  div.textContent = text
  return div.innerHTML
}

/**
 * Alterna entre tema claro e escuro
 */
function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme")
  const newTheme = currentTheme === "dark" ? "light" : "dark"

  document.documentElement.setAttribute("data-theme", newTheme)
  elements.themeToggle.textContent = newTheme === "dark" ? "☀️" : "🌙"

  // Salva a preferência
  localStorage.setItem("theme", newTheme)
}

/**
 * Carrega o tema salvo
 */
function loadTheme() {
  const savedTheme = localStorage.getItem("theme") || "light"
  document.documentElement.setAttribute("data-theme", savedTheme)
  elements.themeToggle.textContent = savedTheme === "dark" ? "☀️" : "🌙"
}
