class ChatApp {
    constructor() {
        this.defaultSettings = {
            apiKey: '',
            model: 'gemini-2.5-flash',
            temperature: '0.7'
        };

        this.settings = {
            apiKey: localStorage.getItem('apiKey') || this.defaultSettings.apiKey,
            model: localStorage.getItem('model') || this.defaultSettings.model,
            temperature: localStorage.getItem('temperature') || this.defaultSettings.temperature
        };

        // Old invalid model values ko auto-fix karo
        const invalidModels = ['gemini-pro', 'gemini-1.5-pro', 'gemini-1.5-flash'];
        if (invalidModels.includes(this.settings.model)) {
            this.settings.model = this.defaultSettings.model;
            localStorage.setItem('model', this.settings.model);
        }

        this.chatHistory = [];
        this.initializeElements();
        this.attachEventListeners();
        this.loadSettings();
    }

    initializeElements() {
        this.messagesContainer = document.getElementById('messagesContainer');
        this.messageInput = document.getElementById('messageInput');
        this.chatForm = document.getElementById('chatForm');
        this.sendBtn = document.getElementById('sendBtn');
        this.loadingIndicator = document.getElementById('loadingIndicator');

        this.settingsModal = document.getElementById('settingsModal');
        this.settingsBtn = document.getElementById('settingsBtn');
        this.closeSettingsBtn = document.getElementById('closeSettingsBtn');
        this.saveSettingsBtn = document.getElementById('saveSettingsBtn');
        this.resetSettingsBtn = document.getElementById('resetSettingsBtn');

        this.apiKeyInput = document.getElementById('apiKeyInput');
        this.modelSelect = document.getElementById('modelSelect');
        this.temperatureSlider = document.getElementById('temperatureSlider');
        this.tempValue = document.getElementById('tempValue');

        this.newChatBtn = document.getElementById('newChatBtn');
        this.historyList = document.getElementById('historyList');
    }

    attachEventListeners() {
        this.chatForm.addEventListener('submit', (e) => this.handleSendMessage(e));

        this.settingsBtn?.addEventListener('click', () => this.openSettings());
        this.closeSettingsBtn?.addEventListener('click', () => this.closeSettings());
        this.saveSettingsBtn?.addEventListener('click', () => this.saveSettings());
        this.resetSettingsBtn?.addEventListener('click', () => this.resetSettings());

        this.temperatureSlider?.addEventListener('input', (e) => {
            this.tempValue.textContent = e.target.value;
        });

        this.newChatBtn?.addEventListener('click', () => this.newChat());

        this.attachQuickPromptListeners();
    }

    attachQuickPromptListeners() {
        document.querySelectorAll('.quick-prompt').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                this.messageInput.value = e.target.dataset.prompt;
                this.handleSendMessage({ preventDefault: () => {} });
            });
        });
    }

    loadSettings() {
        if (this.apiKeyInput) this.apiKeyInput.value = this.settings.apiKey;
        if (this.modelSelect) this.modelSelect.value = this.settings.model;
        if (this.temperatureSlider) this.temperatureSlider.value = this.settings.temperature;
        if (this.tempValue) this.tempValue.textContent = this.settings.temperature;
    }

    openSettings() {
        this.settingsModal.style.display = 'flex';
    }

    closeSettings() {
        this.settingsModal.style.display = 'none';
    }

    saveSettings() {
        this.settings.apiKey = this.apiKeyInput.value.trim();
        this.settings.model = this.modelSelect.value;
        this.settings.temperature = this.temperatureSlider.value;

        localStorage.setItem('apiKey', this.settings.apiKey);
        localStorage.setItem('model', this.settings.model);
        localStorage.setItem('temperature', this.settings.temperature);

        alert('Settings saved successfully!');
        this.closeSettings();
    }

    resetSettings() {
        this.settings = { ...this.defaultSettings };

        localStorage.removeItem('apiKey');
        localStorage.removeItem('model');
        localStorage.removeItem('temperature');

        this.loadSettings();
        alert('Settings reset successfully!');
    }

    async handleSendMessage(e) {
        e.preventDefault();

        const message = this.messageInput.value.trim();
        if (!message) return;

        this.messageInput.value = '';

        this.addMessageToChat(message, 'user');
        this.chatHistory.push({ role: 'user', content: message });

        this.loadingIndicator.style.display = 'flex';
        this.sendBtn.disabled = true;

        try {
            const response = await this.sendToAPI(message);
            this.addMessageToChat(response, 'assistant');
            this.chatHistory.push({ role: 'assistant', content: response });
            this.renderHistory();
        } catch (error) {
            this.addMessageToChat(`Error: ${error.message}`, 'error');
            console.error('Error:', error);
        } finally {
            this.loadingIndicator.style.display = 'none';
            this.sendBtn.disabled = false;
            this.messageInput.focus();
        }
    }

    addMessageToChat(message, role) {
        const welcomeMessage = this.messagesContainer.querySelector('.welcome-message');
        if (welcomeMessage) {
            welcomeMessage.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;

        if (role === 'user') {
            messageDiv.innerHTML = `<div class="message-content user-message">${this.escapeHtml(message)}</div>`;
        } else if (role === 'assistant') {
            messageDiv.innerHTML = `<div class="message-content assistant-message">${this.escapeHtml(message)}</div>`;
        } else {
            messageDiv.innerHTML = `<div class="message-content error-message">${this.escapeHtml(message)}</div>`;
        }

        this.messagesContainer.appendChild(messageDiv);
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    async sendToAPI(message) {
        try {
            const apiKey = this.settings.apiKey?.trim();
            const model = this.settings.model || 'gemini-2.5-flash';
            const temperature = parseFloat(this.settings.temperature || '0.7');

            if (!apiKey) {
                throw new Error('Please set your API key in Settings');
            }

            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [{ text: message }]
                            }
                        ],
                        generationConfig: {
                            temperature,
                            maxOutputTokens: 1024
                        }
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                if (response.status === 404) {
                    throw new Error(`Model "${model}" not found or not supported.`);
                }

                if (response.status === 429) {
                    throw new Error('Quota exceeded. Thodi der baad try karo.');
                }

                if (response.status === 400) {
                    throw new Error(data?.error?.message || 'Bad request. API key/model check karo.');
                }

                throw new Error(data?.error?.message || `API Error: ${response.status}`);
            }

            return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response received';
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    renderHistory() {
        if (!this.historyList) return;

        const userMessages = this.chatHistory.filter(item => item.role === 'user');

        if (userMessages.length === 0) {
            this.historyList.innerHTML = `<p class="empty-message">No chats yet</p>`;
            return;
        }

        this.historyList.innerHTML = userMessages
            .map((item, index) => {
                const text = this.escapeHtml(item.content.length > 30
                    ? item.content.slice(0, 30) + '...'
                    : item.content);
                return `<div class="history-item">${index + 1}. ${text}</div>`;
            })
            .join('');
    }

    newChat() {
        this.chatHistory = [];
        this.messagesContainer.innerHTML = `
            <div class="welcome-message">
                <h2>Welcome to Nitin AI 🤖</h2>
                <p>Start chatting with AI to explore amazing possibilities</p>
                <div class="quick-prompts">
                    <button class="quick-prompt" data-prompt="Explain how AI works">Explain AI</button>
                    <button class="quick-prompt" data-prompt="What is machine learning?">Machine Learning</button>
                    <button class="quick-prompt" data-prompt="Tell me a fun fact">Fun Fact</button>
                </div>
            </div>
        `;

        this.renderHistory();
        this.attachQuickPromptListeners();
        this.messageInput.focus();
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.chatApp = new ChatApp();
});