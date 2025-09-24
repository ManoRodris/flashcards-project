/**
 * ===== FLASHCARDS APP - JAVASCRIPT =====
 * Aplicação para criar e estudar flashcards de vocabulário
 * Funcionalidades: CRUD, navegação, animações, fallback offline
 */

// ===== CONFIGURAÇÕES E CONSTANTES =====
const API_BASE_URL = 'https://localhost:5173';
const API_ENDPOINTS = {
    flashcards: `${API_BASE_URL}/flashcards`
};

const STORAGE_KEY = 'flashcards_local';
const THEME_KEY = 'flashcards_theme';

// ===== ESTADO GLOBAL DA APLICAÇÃO =====
let currentCards = [];
let currentCardIndex = 0;
let isCardFlipped = false;
let isUsingFallback = false;

// ===== ELEMENTOS DO DOM =====
const elements = {
    // Formulário
    form: document.getElementById('flashcardForm'),
    wordInput: document.getElementById('word'),
    meaningInput: document.getElementById('meaning'),
    exampleInput: document.getElementById('example'),
    submitBtn: document.querySelector('.btn-primary'),
    feedback: document.getElementById('feedback'),
    
    // Cards
    mainLoader: document.getElementById('mainLoader'),
    emptyState: document.getElementById('emptyState'),
    cardsContainer: document.getElementById('cardsContainer'),
    flashcard: document.getElementById('flashcard'),
    cardCounter: document.getElementById('cardCounter'),
    cardWord: document.getElementById('cardWord'),
    cardMeaning: document.getElementById('cardMeaning'),
    cardExample: document.getElementById('cardExample'),
    
    // Navegação
    prevBtn: document.getElementById('prevCard'),
    nextBtn: document.getElementById('nextCard'),
    
    // Outros
    themeToggle: document.getElementById('themeToggle'),
    apiStatus: document.getElementById('apiStatus')
};

// ===== INICIALIZAÇÃO DA APLICAÇÃO =====
document.addEventListener('DOMContentLoaded', initializeApp);

async function initializeApp() {
    console.log('🚀 Inicializando aplicação Flashcards...');
    
    // Configurar tema
    initializeTheme();
    
    // Configurar event listeners
    setupEventListeners();
    
    // Carregar flashcards
    await loadFlashcards();
    
    console.log('✅ Aplicação inicializada com sucesso!');
}

// ===== GERENCIAMENTO DE TEMA =====
function initializeTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(savedTheme);
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    elements.themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    localStorage.setItem(THEME_KEY, theme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
    // Formulário
    elements.form.addEventListener('submit', handleFormSubmit);
    
    // Flashcard flip
    elements.flashcard.addEventListener('click', flipCard);
    elements.flashcard.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            flipCard();
        }
    });
    
    // Navegação
    elements.prevBtn.addEventListener('click', showPreviousCard);
    elements.nextBtn.addEventListener('click', showNextCard);
    
    // Tema
    elements.themeToggle.addEventListener('click', toggleTheme);
    
    // Atalhos de teclado
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

function handleKeyboardShortcuts(e) {
    // Evitar atalhos quando focado em inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
    }
    
    switch(e.key) {
        case 'ArrowLeft':
            e.preventDefault();
            showPreviousCard();
            break;
        case 'ArrowRight':
            e.preventDefault();
            showNextCard();
            break;
        case ' ':
            e.preventDefault();
            flipCard();
            break;
    }
}

// ===== MANIPULAÇÃO DO FORMULÁRIO =====
async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Validar campos
    if (!validateForm()) {
        return;
    }
    
    // Mostrar loading no botão
    setButtonLoading(true);
    
    // Preparar dados
    const formData = getFormData();
    
    try {
        // Tentar criar via API
        const newCard = await createFlashcard(formData);
        
        if (newCard) {
            // Sucesso - adicionar à lista e mostrar
            currentCards.unshift(newCard); // Adicionar no início
            currentCardIndex = 0;
            updateCardsDisplay();
            clearForm();
            showFeedback('Flashcard criado com sucesso! 🎉', 'success');
        }
        
    } catch (error) {
        console.error('Erro ao criar flashcard:', error);
        
        // Fallback: salvar localmente
        const localCard = createLocalCard(formData);
        currentCards.unshift(localCard);
        currentCardIndex = 0;
        updateCardsDisplay();
        clearForm();
        
        showFeedback('Flashcard salvo localmente (API indisponível)', 'error');
        showApiStatus('Usando armazenamento local - API indisponível');
        isUsingFallback = true;
        
        // Salvar no localStorage
        saveToLocalStorage();
    } finally {
        setButtonLoading(false);
    }
}

function validateForm() {
    const { word, meaning, example } = getFormData();
    
    // Remover feedback anterior
    hideFeedback();
    
    // Validações básicas
    if (!word.trim()) {
        showFeedback('Por favor, digite uma palavra.', 'error');
        elements.wordInput.focus();
        return false;
    }
    
    if (!meaning.trim()) {
        showFeedback('Por favor, digite o significado.', 'error');
        elements.meaningInput.focus();
        return false;
    }
    
    if (!example.trim()) {
        showFeedback('Por favor, digite um exemplo de uso.', 'error');
        elements.exampleInput.focus();
        return false;
    }
    
    // Validação de comprimento
    if (word.length > 50) {
        showFeedback('A palavra deve ter no máximo 50 caracteres.', 'error');
        return false;
    }
    
    if (meaning.length > 200) {
        showFeedback('O significado deve ter no máximo 200 caracteres.', 'error');
        return false;
    }
    
    if (example.length > 300) {
        showFeedback('O exemplo deve ter no máximo 300 caracteres.', 'error');
        return false;
    }
    
    return true;
}

function getFormData() {
    return {
        word: sanitizeInput(elements.wordInput.value.trim()),
        meaning: sanitizeInput(elements.meaningInput.value.trim()),
        example: sanitizeInput(elements.exampleInput.value.trim())
    };
}

// Proteção básica contra XSS
function sanitizeInput(input) {
    const div = document.createElement('div');
    div.textContent = input;
    return div.innerHTML;
}

function clearForm() {
    elements.form.reset();
    elements.wordInput.focus();
}

function setButtonLoading(loading) {
    const btn = elements.submitBtn;
    if (loading) {
        btn.classList.add('loading');
        btn.disabled = true;
    } else {
        btn.classList.remove('loading');
        btn.disabled = false;
    }
}

// ===== GERENCIAMENTO DE FLASHCARDS =====
async function loadFlashcards() {
    console.log('📥 Carregando flashcards...');
    
    showMainLoader(true);
    
    try {
        // Tentar carregar da API
        const cards = await fetchFlashcards();
        
        if (cards && cards.length > 0) {
            currentCards = cards;
            console.log(`✅ ${cards.length} flashcards carregados da API`);
        } else {
            // API retornou vazio - tentar localStorage ou usar dados mock
            const localCards = getFromLocalStorage();
            
            if (localCards.length > 0) {
                currentCards = localCards;
                isUsingFallback = true;
                showApiStatus('Usando dados salvos localmente');
                console.log(`📱 ${localCards.length} flashcards carregados do localStorage`);
            } else {
                // Usar dados mock para demonstração
                currentCards = getMockData();
                console.log('🎭 Usando dados mock para demonstração');
            }
        }
        
    } catch (error) {
        console.error('❌ Erro ao carregar flashcards:', error);
        
        // Fallback completo: localStorage + mock data
        const localCards = getFromLocalStorage();
        
        if (localCards.length > 0) {
            currentCards = localCards;
            console.log(`📱 ${localCards.length} flashcards carregados do localStorage (fallback)`);
        } else {
            currentCards = getMockData();
            console.log('🎭 Usando dados mock (fallback completo)');
        }
        
        isUsingFallback = true;
        showApiStatus('API indisponível - usando armazenamento local');
    }
    
    // Sempre resetar índice e atualizar display
    currentCardIndex = 0;
    updateCardsDisplay();
    showMainLoader(false);
}

async function fetchFlashcards() {
    const response = await fetch(API_ENDPOINTS.flashcards, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
        },
    });
    
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
}

async function createFlashcard(data) {
    const response = await fetch(API_ENDPOINTS.flashcards, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });
    
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
}

// ===== FALLBACK LOCAL STORAGE =====
function createLocalCard(data) {
    return {
        id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        word: data.word,
        meaning: data.meaning,
        example: data.example,
        created_at: new Date().toISOString()
    };
}

function saveToLocalStorage() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(currentCards));
        console.log('💾 Dados salvos no localStorage');
    } catch (error) {
        console.error('❌ Erro ao salvar no localStorage:', error);
    }
}

function getFromLocalStorage() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('❌ Erro ao ler do localStorage:', error);
        return [];
    }
}

function getMockData() {
    return [
        {
            id: 'mock_1',
            word: 'serendipity',
            meaning: 'descoberta feliz por acaso',
            example: 'Finding that book was pure serendipity.',
            created_at: new Date().toISOString()
        },
        {
            id: 'mock_2',
            word: 'resilient',
            meaning: 'resistente, que se recupera rapidamente',
            example: 'She is very resilient and always bounces back from setbacks.',
            created_at: new Date().toISOString()
        },
        {
            id: 'mock_3',
            word: 'ubiquitous',
            meaning: 'onipresente, que está em toda parte',
            example: 'Smartphones have become ubiquitous in modern society.',
            created_at: new Date().toISOString()
        }
    ];
}

// ===== EXIBIÇÃO DOS FLASHCARDS =====
function updateCardsDisplay() {
    if (currentCards.length === 0) {
        showEmptyState();
        return;
    }
    
    showCardsContainer();
    updateCardContent();
    updateNavigation();
    updateCounter();
    
    // Reset flip state
    isCardFlipped = false;
    elements.flashcard.classList.remove('flipped');
}

function showEmptyState() {
    elements.cardsContainer.style.display = 'none';
    elements.emptyState.style.display = 'block';
}

function showCardsContainer() {
    elements.emptyState.style.display = 'none';
    elements.cardsContainer.style.display = 'block';
}

function updateCardContent() {
    if (currentCards.length === 0) return;
    
    const card = currentCards[currentCardIndex];
    elements.cardWord.textContent = card.word;
    elements.cardMeaning.textContent = card.meaning;
    elements.cardExample.textContent = card.example;
}

function updateNavigation() {
    elements.prevBtn.disabled = currentCardIndex === 0;
    elements.nextBtn.disabled = currentCardIndex === currentCards.length - 1;
}

function updateCounter() {
    if (currentCards.length === 0) return;
    
    elements.cardCounter.textContent = 
        `Card ${currentCardIndex + 1} de ${currentCards.length}`;
}

// ===== NAVEGAÇÃO E ANIMAÇÕES =====
function showPreviousCard() {
    if (currentCardIndex > 0) {
        currentCardIndex--;
        updateCardsDisplay();
        
        // Anunciar mudança para leitores de tela
        announceCardChange();
    }
}

function showNextCard() {
    if (currentCardIndex < currentCards.length - 1) {
        currentCardIndex++;
        updateCardsDisplay();
        
        // Anunciar mudança para leitores de tela
        announceCardChange();
    }
}

function flipCard() {
    isCardFlipped = !isCardFlipped;
    
    if (isCardFlipped) {
        elements.flashcard.classList.add('flipped');
        elements.flashcard.setAttribute('aria-label', 'Clique para ver a palavra');
    } else {
        elements.flashcard.classList.remove('flipped');
        elements.flashcard.setAttribute('aria-label', 'Clique para ver o significado');
    }
    
    // Feedback tátil (se suportado)
    if (navigator.vibrate) {
        navigator.vibrate(50);
    }
}

function announceCardChange() {
    const announcement = `Card ${currentCardIndex + 1} de ${currentCards.length}`;
    elements.cardCounter.textContent = announcement;
}

// ===== FEEDBACK E STATUS =====
function showFeedback(message, type = 'success') {
    elements.feedback.textContent = message;
    elements.feedback.className = `feedback ${type}`;
    elements.feedback.style.display = 'block';
    
    // Auto-hide após 5 segundos para mensagens de sucesso
    if (type === 'success') {
        setTimeout(hideFeedback, 5000);
    }
}

function hideFeedback() {
    elements.feedback.style.display = 'none';
    elements.feedback.className = 'feedback';
}

function showMainLoader(show) {
    elements.mainLoader.style.display = show ? 'flex' : 'none';
}

function showApiStatus(message) {
    elements.apiStatus.textContent = message;
    elements.apiStatus.classList.add('show');
    
    // Auto-hide após 10 segundos
    setTimeout(() => {
        elements.apiStatus.classList.remove('show');
    }, 10000);
}

// ===== UTILITÁRIOS E DEBUGGING =====
function logAppState() {
    console.log('📊 Estado atual da aplicação:', {
        totalCards: currentCards.length,
        currentIndex: currentCardIndex,
        isFlipped: isCardFlipped,
        usingFallback: isUsingFallback,
        currentCard: currentCards[currentCardIndex] || null
    });
}

// Expor função para debug no console
window.flashcardsDebug = {
    logState: logAppState,
    cards: () => currentCards,
    reload: loadFlashcards,
    clearLocal: () => {
        localStorage.removeItem(STORAGE_KEY);
        console.log('🗑️ Dados locais removidos');
    }
};

// ===== SERVICE WORKER (OPCIONAL) =====
// Registrar service worker para funcionalidade offline (se disponível)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        // Implementar se necessário para funcionalidade offline completa
        console.log('🔧 Service Worker disponível (não implementado)');
    });
}

console.log('📝 Flashcards App carregado - Digite flashcardsDebug no console para debug');