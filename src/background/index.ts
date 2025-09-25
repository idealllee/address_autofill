import { AddressParser } from '../llm/addressParser';
import { ExtensionSettings, LLMConfig, ClipboardContent, ParsedAddress } from '../utils/types.js';

class BackgroundService {
  private addressParser: AddressParser | null = null;

  constructor() {
    console.log('🚀 [Background] Starting background service');
    this.initializeService();
  }

  private async initializeService() {
    console.log('🚀 [Background] Initializing background service');
    await this.loadSettings();
    this.setupMessageHandlers();
    console.log('🚀 [Background] Background service initialized successfully');
  }

  private async loadSettings(): Promise<ExtensionSettings> {
    const result = await chrome.storage.sync.get({
      enabled: true,
      autoDetect: true,
      showIcon: true,
      llmConfig: {
        provider: 'openai' as const,
        apiKey: '',
        model: 'gpt-4o'
      }
    }) as ExtensionSettings;

    if (result.llmConfig?.apiKey) {
      this.addressParser = new AddressParser(result.llmConfig);
    }

    return result;
  }

  private setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender)
        .then(sendResponse)
        .catch(error => {
          console.error('Message handling error:', error);
          sendResponse({ error: error.message });
        });
      return true;
    });
  }

  private async handleMessage(message: any, sender: chrome.runtime.MessageSender) {
    const { type, data } = message;
    console.log(`📨 [Background] Received message: ${type}`, data ? { dataLength: data.text?.length || 'N/A' } : {});

    switch (type) {
      case 'GET_SETTINGS':
        console.log('📨 [Background] Handling GET_SETTINGS');
        return await this.loadSettings();

      case 'UPDATE_SETTINGS':
        console.log('📨 [Background] Handling UPDATE_SETTINGS');
        return await this.updateSettings(data);

      case 'PARSE_ADDRESS':
        console.log('📨 [Background] Handling PARSE_ADDRESS for text:', data.text?.substring(0, 50));
        return await this.parseAddress(data.text);

      case 'DETECT_ADDRESS':
        console.log('📨 [Background] Handling DETECT_ADDRESS for text:', data.text?.substring(0, 50));
        return await this.detectAddress(data.text);

      default:
        console.error('📨 [Background] Unknown message type:', type);
        throw new Error(`Unknown message type: ${type}`);
    }
  }

  private async updateSettings(newSettings: Partial<ExtensionSettings>) {
    try {
      console.log('Background: Updating settings:', newSettings);
      await chrome.storage.sync.set(newSettings);
      console.log('Background: Settings saved to storage');

      if (newSettings.llmConfig?.apiKey) {
        this.addressParser = new AddressParser(newSettings.llmConfig);
        console.log('Background: Address parser updated');
      }

      const updatedSettings = await this.loadSettings();
      console.log('Background: Returning updated settings:', updatedSettings);
      return updatedSettings;
    } catch (error) {
      console.error('Background: Error updating settings:', error);
      throw error;
    }
  }


  private async parseAddress(text: string): Promise<ParsedAddress | null> {
    console.log('🤖 [Background] Starting address parsing for:', text.substring(0, 100));
    if (!this.addressParser) {
      console.error('🤖 [Background] LLM not configured - cannot parse address');
      throw new Error('LLM not configured');
    }

    console.log('🤖 [Background] Calling LLM address parser...');
    const result = await this.addressParser.parseAddress(text);
    console.log('🤖 [Background] Address parsing result:', result ? 'SUCCESS' : 'FAILED', result);
    return result;
  }

  private async detectAddress(text: string): Promise<boolean> {
    console.log('🔍 [Background] Checking if text contains address using LLM...');
    console.log('🔍 [Background] Text preview:', text.substring(0, 100));

    if (!this.addressParser) {
      console.error('🔍 [Background] LLM not configured - cannot detect address');
      return false;
    }

    const hasAddress = await this.addressParser.isAddressText(text);
    console.log('🔍 [Background] Address detection result:', hasAddress);
    return hasAddress;
  }

}

new BackgroundService();