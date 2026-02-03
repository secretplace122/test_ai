class AIChat {
    constructor() {
        this.API_URL = 'http://localhost:8000/chat';
        this.HEALTH_URL = 'http://localhost:8000/health';
        this.chatHistory = document.getElementById('chatHistory');
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendButton');
        this.statusDot = document.getElementById('statusDot');
        this.statusText = document.getElementById('statusText');
        this.clearBtn = document.getElementById('clearBtn');
        this.copyBtn = document.getElementById('copyBtn');
        this.settingsBtn = document.getElementById('settingsBtn');
        
        this.isConnected = false;
        this.isTyping = false;
        
        this.init();
    }
    
    init() {
        this.checkConnection();
        this.setupEventListeners();
        this.autoFocusInput();
        
        // Проверяем соединение каждые 30 секунд
        setInterval(() => this.checkConnection(), 30000);
    }
    
    async checkConnection() {
        try {
            const response = await fetch(this.HEALTH_URL);
            if (response.ok) {
                this.setConnected(true);
            } else {
                this.setConnected(false);
            }
        } catch (error) {
            this.setConnected(false);
        }
    }
    
    setConnected(status) {
        this.isConnected = status;
        this.statusDot.className = status ? 'status-dot connected' : 'status-dot';
        this.statusText.textContent = status ? 'Подключено' : 'Отключено';
        this.sendButton.disabled = !status;
        
        if (!status) {
            this.showNotification('Сервер недоступен. Проверьте запуск Ollama и API.', 'error');
        }
    }
    
    setupEventListeners() {
        // Отправка сообщения
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Кнопки управления
        this.clearBtn.addEventListener('click', () => this.clearChat());
        this.copyBtn.addEventListener('click', () => this.copyChatHistory());
        this.settingsBtn.addEventListener('click', () => this.showSettings());
    }
    
    autoFocusInput() {
        setTimeout(() => {
            this.messageInput.focus();
        }, 100);
    }
    
    async sendMessage() {
        const message = this.messageInput.value.trim();
        
        if (!message) return;
        if (!this.isConnected) {
            this.showNotification('Ошибка подключения к серверу', 'error');
            return;
        }
        if (this.isTyping) {
            this.showNotification('Подождите, ответ генерируется...', 'warning');
            return;
        }
        
        // Добавляем сообщение пользователя
        this.addMessage(message, 'user');
        this.messageInput.value = '';
        this.autoResize(this.messageInput);
        
        // Показываем индикатор "печатает"
        this.showTypingIndicator();
        this.isTyping = true;
        this.sendButton.disabled = true;
        
        try {
            const response = await fetch(this.API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    text: message,
                    model: 'qwen2.5:7b'
                })
            });
            
            if (!response.ok) {
                throw new Error(`Ошибка сервера: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Убираем индикатор "печатает"
            this.removeTypingIndicator();
            
            // Добавляем ответ AI
            if (data.response) {
                this.addMessage(data.response, 'ai');
            } else if (data.error) {
                this.addMessage(`Ошибка: ${data.error}`, 'ai');
            }
            
            this.scrollToBottom();
            
        } catch (error) {
            this.removeTypingIndicator();
            this.addMessage(`Не удалось получить ответ: ${error.message}`, 'ai');
            this.showNotification('Ошибка при отправке запроса', 'error');
        } finally {
            this.isTyping = false;
            this.sendButton.disabled = !this.isConnected;
            this.messageInput.focus();
        }
    }
    
    addMessage(text, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        messageDiv.innerHTML = `
            <div class="avatar">
                <i class="fas fa-${sender === 'user' ? 'user' : 'robot'}"></i>
            </div>
            <div class="content">
                <div class="text">${this.escapeHtml(text)}</div>
                <div class="timestamp">${time}</div>
            </div>
        `;
        
        this.chatHistory.appendChild(messageDiv);
        this.scrollToBottom();
    }
    
    showTypingIndicator() {
        const typingDiv = document.createElement('div');
        typingDiv.id = 'typingIndicator';
        typingDiv.className = 'message ai-message';
        typingDiv.innerHTML = `
            <div class="avatar">
                <i class="fas fa-robot"></i>
            </div>
            <div class="content">
                <div class="typing">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>
        `;
        
        // Стили для индикатора печати
        const style = document.createElement('style');
        style.textContent = `
            .typing {
                display: flex;
                gap: 4px;
                padding: 5px 0;
            }
            .typing span {
                width: 8px;
                height: 8px;
                background: #888;
                border-radius: 50%;
                animation: typing 1.4s infinite both;
            }
            .typing span:nth-child(1) { animation-delay: 0s; }
            .typing span:nth-child(2) { animation-delay: 0.2s; }
            .typing span:nth-child(3) { animation-delay: 0.4s; }
            @keyframes typing {
                0%, 60%, 100% { transform: translateY(0); }
                30% { transform: translateY(-8px); }
            }
        `;
        document.head.appendChild(style);
        
        this.chatHistory.appendChild(typingDiv);
        this.scrollToBottom();
    }
    
    removeTypingIndicator() {
        const indicator = document.getElementById('typingIndicator');
        if (indicator) {
            indicator.remove();
        }
    }
    
    clearChat() {
        if (this.chatHistory.children.length <= 1) return;
        
        if (confirm('Очистить всю историю чата?')) {
            const aiMessage = this.chatHistory.children[0];
            this.chatHistory.innerHTML = '';
            this.chatHistory.appendChild(aiMessage);
            this.showNotification('История чата очищена', 'success');
        }
    }
    
    async copyChatHistory() {
        let text = '';
        const messages = this.chatHistory.querySelectorAll('.message');
        
        messages.forEach(msg => {
            const isAI = msg.classList.contains('ai-message');
            const textElem = msg.querySelector('.text');
            const timeElem = msg.querySelector('.timestamp');
            
            if (textElem && timeElem) {
                text += `${isAI ? 'AI' : 'Вы'} (${timeElem.textContent}): ${textElem.textContent}\n\n`;
            }
        });
        
        try {
            await navigator.clipboard.writeText(text);
            this.showNotification('История скопирована в буфер', 'success');
        } catch (err) {
            this.showNotification('Не удалось скопировать', 'error');
        }
    }
    
    showSettings() {
        const settings = `
API URL: ${this.API_URL}
Модель: qwen2.5:7b
Статус: ${this.isConnected ? 'Подключено' : 'Отключено'}
        `.trim();
        
        alert(settings);
    }
    
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification show ${type}`;
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }
    
    scrollToBottom() {
        this.chatHistory.scrollTop = this.chatHistory.scrollHeight;
    }
    
    autoResize(textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = (textarea.scrollHeight) + 'px';
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Автоматическое изменение высоты textarea
window.autoResize = function(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = (textarea.scrollHeight) + 'px';
};

// Инициализация чата после загрузки страницы
document.addEventListener('DOMContentLoaded', () => {
    window.chatApp = new AIChat();
});