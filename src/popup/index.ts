interface Settings {
  enabled: boolean;
  autoDetect: boolean;
  showIcon: boolean;
  llmConfig: {
    provider: string;
    apiKey: string;
    model: string;
  };
}

class PopupUI {
  private form: HTMLFormElement;
  private statusElement: HTMLElement;
  private saveButton: HTMLButtonElement;

  constructor() {
    this.form = document.getElementById('settingsForm') as HTMLFormElement;
    this.statusElement = document.getElementById('status') as HTMLElement;
    this.saveButton = document.getElementById('saveButton') as HTMLButtonElement;

    this.initialize();
  }

  private async initialize() {
    await this.loadSettings();
    this.setupEventListeners();
  }

  private async loadSettings() {
    try {
      const settings = await this.getSettings();
      console.log('Loaded settings:', settings); // Debug log
      this.populateForm(settings);
    } catch (error) {
      console.error('Failed to load settings:', error);
      this.showStatus('Failed to load settings', 'error');
      // Load defaults if loading fails
      this.populateForm({
        enabled: true,
        autoDetect: true,
        showIcon: true,
        llmConfig: {
          provider: 'openai',
          apiKey: '',
          model: 'gpt-4o'
        }
      });
    }
  }

  private async getSettings(): Promise<Settings> {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (response) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(response);
        }
      });
    });
  }

  private populateForm(settings: Settings) {
    const elements = this.form.elements as any;

    // Ensure we have llmConfig object
    const llmConfig = settings.llmConfig || { provider: 'openai', apiKey: '', model: 'gpt-4o' };

    elements.provider.value = llmConfig.provider || 'openai';
    elements.apiKey.value = llmConfig.apiKey || '';
    elements.model.value = llmConfig.model || 'gpt-4o';
    elements.enabled.checked = settings.enabled !== false; // Default to true
    elements.autoDetect.checked = settings.autoDetect !== false; // Default to true
    elements.showIcon.checked = settings.showIcon !== false; // Default to true

    // Update model options based on provider
    this.updateModelOptions(llmConfig.provider || 'openai');
  }

  private setupEventListeners() {
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveSettings();
    });

    const apiKeyInput = document.getElementById('apiKey') as HTMLInputElement;
    apiKeyInput.addEventListener('input', () => {
      this.validateApiKey(apiKeyInput.value);
    });

    const providerSelect = document.getElementById('apiProvider') as HTMLSelectElement;
    providerSelect.addEventListener('change', () => {
      this.updateModelOptions(providerSelect.value);
    });
  }

  private validateApiKey(apiKey: string): boolean {
    const isValid = apiKey.length > 10 &&
      (apiKey.startsWith('sk-') || apiKey.startsWith('claude-') || apiKey.startsWith('sk_ant'));

    const input = document.getElementById('apiKey') as HTMLInputElement;
    if (apiKey && !isValid) {
      input.style.borderColor = '#d93025';
    } else {
      input.style.borderColor = '#dadce0';
    }

    return isValid;
  }

  private updateModelOptions(provider: string) {
    const openaiGroup = document.getElementById('openai-models') as HTMLOptGroupElement;
    const claudeGroup = document.getElementById('claude-models') as HTMLOptGroupElement;

    if (provider === 'openai') {
      openaiGroup.style.display = '';
      claudeGroup.style.display = 'none';

      // Set default OpenAI model
      const modelSelect = document.getElementById('model') as HTMLSelectElement;
      modelSelect.value = 'gpt-4o';
    } else if (provider === 'anthropic') {
      openaiGroup.style.display = 'none';
      claudeGroup.style.display = '';

      // Set default Claude model
      const modelSelect = document.getElementById('model') as HTMLSelectElement;
      modelSelect.value = 'claude-3-5-sonnet-20241022';
    }
  }

  private async saveSettings() {
    const formData = new FormData(this.form);
    const apiKey = formData.get('apiKey') as string;

    if (apiKey && !this.validateApiKey(apiKey)) {
      this.showStatus('Invalid API key format', 'error');
      return;
    }

    this.saveButton.disabled = true;
    this.saveButton.textContent = 'Saving...';

    try {
      const settings: Partial<Settings> = {
        enabled: formData.get('enabled') === 'on',
        autoDetect: formData.get('autoDetect') === 'on',
        showIcon: formData.get('showIcon') === 'on',
        llmConfig: {
          provider: formData.get('provider') as string,
          apiKey: apiKey,
          model: formData.get('model') as string
        }
      };

      console.log('Saving settings:', settings); // Debug log
      await this.updateSettings(settings);
      console.log('Settings saved successfully'); // Debug log
      this.showStatus('Settings saved successfully!', 'success');

      if (settings.enabled && apiKey) {
        setTimeout(() => {
          this.testConnection();
        }, 500);
      }

    } catch (error) {
      this.showStatus('Failed to save settings', 'error');
    } finally {
      this.saveButton.disabled = false;
      this.saveButton.textContent = 'Save Settings';
    }
  }

  private async updateSettings(settings: Partial<Settings>): Promise<void> {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        type: 'UPDATE_SETTINGS',
        data: settings
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Chrome runtime error:', chrome.runtime.lastError);
          reject(chrome.runtime.lastError);
        } else if (response?.error) {
          console.error('Update settings error:', response.error);
          reject(new Error(response.error));
        } else {
          console.log('Settings update response:', response);
          resolve(response);
        }
      });
    });
  }

  private async testConnection() {
    try {
      await chrome.runtime.sendMessage({
        type: 'PARSE_ADDRESS',
        data: { text: '123 Main St, New York, NY 10001' }
      });
      this.showStatus('Settings saved and API connection verified!', 'success');
    } catch (error) {
      this.showStatus('Settings saved, but API connection failed. Please check your API key.', 'error');
    }
  }

  private showStatus(message: string, type: 'success' | 'error') {
    this.statusElement.textContent = message;
    this.statusElement.className = `status ${type}`;
    this.statusElement.style.display = 'block';

    setTimeout(() => {
      this.statusElement.style.display = 'none';
    }, 4000);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PopupUI();
});