import { DOMMapper } from '../llm/domMapper';
import { AddressField, ParsedAddress, AddressFieldType, LLMConfig } from '../utils/types';

class ContentScript {
  private domMapper: DOMMapper | null = null;
  private addressFields: AddressField[] = [];
  private autoFillIcon: HTMLElement | null = null;
  private isInitialized = false;
  private hasClipboardPermission = false;
  private clipboardCheckInterval: number | null = null;
  private permissionHint: HTMLElement | null = null;
  private startClipboardInterval: (() => void) | null = null;
  private currentClipboardText: string = '';

  constructor() {
    this.initialize();
    this.startClipboardMonitoring();
    this.setupCleanup();
  }

  private async initialize() {
    if (this.isInitialized) return;

    await this.loadLLMConfig();
    this.setupMessageHandlers();
    this.startDOMObserver();
    this.isInitialized = true;

    // Test background connection
    await this.testBackgroundConnection();
    await this.scanForAddressForms();
  }

  private async loadLLMConfig() {
    try {
      const response = await this.sendToBackground({
        type: 'GET_SETTINGS'
      });

      if (response?.llmConfig?.apiKey) {
        this.domMapper = new DOMMapper(response.llmConfig);
        console.log('⚙️ [ContentScript] LLM config loaded successfully');
      } else {
        console.log('⚙️ [ContentScript] No LLM config available - extension may not be configured');
      }
    } catch (error) {
      console.error('⚙️ [ContentScript] Failed to load LLM config:', error);
    }
  }

  private setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message)
        .then(sendResponse)
        .catch(error => {
          console.error('Content script message error:', error);
          sendResponse({ error: error.message });
        });
      return true;
    });
  }

  private async handleMessage(message: any) {
    const { type, data } = message;
    console.log('📨 [ContentScript] Received message:', { type, data });

    switch (type) {
      case 'SCAN_ADDRESS_FORMS':
        console.log('📨 [ContentScript] Processing address form scan request');
        await this.scanForAddressForms();
        break;

      default:
        console.log('📨 [ContentScript] Unknown message type:', type);
    }
  }

  private async scanForAddressForms() {
    console.log('🔍 [ContentScript] Starting address form scan');
    if (!this.domMapper) {
      console.log('🔍 [ContentScript] No DOM mapper available, skipping form scan');
      return;
    }

    try {
      console.log('🔍 [ContentScript] Checking if page has address forms');
      const hasAddressForm = await this.domMapper.hasAddressForm(document);
      console.log('🔍 [ContentScript] Has address form:', hasAddressForm);

      if (hasAddressForm) {
        console.log('🔍 [ContentScript] Finding specific address fields');
        this.addressFields = await this.domMapper.findAddressFields(document);
        console.log('🔍 [ContentScript] Found address fields:', this.addressFields.length);

        if (this.addressFields.length > 0) {
          console.log('🔍 [ContentScript] Address field details:', this.addressFields.map(f => ({
            type: f.fieldType,
            selector: f.selector,
            confidence: f.confidence
          })));
        }
      } else {
        console.log('🔍 [ContentScript] No address forms detected on this page');
      }
    } catch (error) {
      console.error('🔍 [ContentScript] Address form scanning failed:', error);
    }
  }

  private async processClipboardContent(text: string) {
    console.log('🔍 [ContentScript] Processing clipboard content for address detection');

    // Check if we have address fields on the page
    if (this.addressFields.length === 0) {
      console.log('🔍 [ContentScript] No address fields on page, skipping detection');
      return;
    }

    // Send text to background for address detection
    const hasAddress = await this.sendToBackground({
      type: 'DETECT_ADDRESS',
      data: { text }
    });

    if (hasAddress) {
      console.log('🔍 [ContentScript] Address detected in clipboard - showing auto-fill icon');
      this.currentClipboardText = text;
      await this.showAutoFillIcon();
    } else {
      console.log('🔍 [ContentScript] No address detected in clipboard');
    }
  }

  private async onClipboardAddressDetected(clipboardContent: any) {
    // This method is now deprecated - clipboard processing happens locally
    console.log('📍 [ContentScript] Legacy clipboard detection callback (deprecated)');
  }

  private async showAutoFillIcon() {
    console.log('🎨 [ContentScript] showAutoFillIcon called');

    if (this.autoFillIcon) {
      console.log('🎨 [ContentScript] Icon already exists, skipping');
      return;
    }

    if (this.addressFields.length === 0) {
      console.log('🎨 [ContentScript] No address fields, skipping icon creation');
      return;
    }

    const primaryField = this.findPrimaryAddressField();
    if (!primaryField) {
      console.log('🎨 [ContentScript] No primary address field found, skipping icon creation');
      return;
    }

    console.log('🎨 [ContentScript] Creating auto-fill icon for field:', primaryField.fieldType);
    this.autoFillIcon = this.createAutoFillIcon();
    this.positionIcon(this.autoFillIcon, primaryField.element);
    document.body.appendChild(this.autoFillIcon);
    console.log('🎨 [ContentScript] Auto-fill icon displayed successfully');

    setTimeout(() => {
      console.log('🎨 [ContentScript] Auto-hiding icon after 10 seconds');
      this.hideAutoFillIcon();
    }, 10000);
  }

  private findPrimaryAddressField(): AddressField | null {
    const priority = [
      AddressFieldType.ADDRESS_LINE_1,
      AddressFieldType.FULL_ADDRESS,
      AddressFieldType.STREET_NAME,
      AddressFieldType.CITY
    ];

    for (const type of priority) {
      const field = this.addressFields.find(f => f.fieldType === type);
      if (field) return field;
    }

    return this.addressFields[0] || null;
  }

  private createAutoFillIcon(): HTMLElement {
    const icon = document.createElement('div');
    icon.className = 'address-autofill-icon';
    icon.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="currentColor"/>
      </svg>
      <span>Fill Address</span>
    `;

    icon.style.cssText = `
      position: absolute;
      z-index: 10000;
      background: #4285f4;
      color: white;
      padding: 8px 12px;
      border-radius: 6px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      transition: all 0.2s ease;
    `;

    icon.addEventListener('mouseenter', () => {
      icon.style.background = '#3367d6';
      icon.style.transform = 'scale(1.05)';
    });

    icon.addEventListener('mouseleave', () => {
      icon.style.background = '#4285f4';
      icon.style.transform = 'scale(1)';
    });

    icon.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      await this.performAutoFill();
    });

    return icon;
  }

  private positionIcon(icon: HTMLElement, targetElement: HTMLElement) {
    const rect = targetElement.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

    icon.style.left = `${rect.right + scrollLeft + 8}px`;
    icon.style.top = `${rect.top + scrollTop}px`;
  }

  private hideAutoFillIcon() {
    if (this.autoFillIcon) {
      this.autoFillIcon.remove();
      this.autoFillIcon = null;
    }
  }

  private async performAutoFill() {
    try {
      console.log('🎨 [ContentScript] Starting auto-fill process');

      if (!this.currentClipboardText) {
        this.showError('No address found in clipboard');
        return;
      }

      console.log('🎨 [ContentScript] Parsing address:', this.currentClipboardText.substring(0, 50));
      const parsedAddress = await this.sendToBackground({
        type: 'PARSE_ADDRESS',
        data: { text: this.currentClipboardText }
      });

      if (!parsedAddress) {
        this.showError('Failed to parse address');
        return;
      }

      this.fillAddressFields(parsedAddress);
      this.showSuccess('Address filled successfully!');
      this.hideAutoFillIcon();

    } catch (error) {
      console.error('Auto-fill failed:', error);
      this.showError('Auto-fill failed');
    }
  }

  private fillAddressFields(address: ParsedAddress) {
    const fieldMap: { [key in AddressFieldType]: string | undefined } = {
      [AddressFieldType.STREET_NUMBER]: address.streetNumber,
      [AddressFieldType.STREET_NAME]: address.streetName,
      [AddressFieldType.ADDRESS_LINE_1]: address.addressLine1,
      [AddressFieldType.ADDRESS_LINE_2]: address.addressLine2,
      [AddressFieldType.CITY]: address.city,
      [AddressFieldType.STATE]: address.state,
      [AddressFieldType.ZIP_CODE]: address.zipCode,
      [AddressFieldType.COUNTRY]: address.country,
      [AddressFieldType.FULL_ADDRESS]: address.fullAddress
    };

    for (const field of this.addressFields) {
      const value = fieldMap[field.fieldType];
      if (value && field.element) {
        this.setFieldValue(field.element, value);
      }
    }
  }

  private setFieldValue(element: HTMLInputElement | HTMLSelectElement, value: string) {
    const oldValue = element.value;
    element.value = value;

    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));

    const reactPropertyDescriptor = Object.getOwnPropertyDescriptor(element, 'value') ||
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value');

    if (reactPropertyDescriptor && reactPropertyDescriptor.set) {
      reactPropertyDescriptor.set.call(element, value);
    }

    element.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private showSuccess(message: string) {
    this.showNotification(message, '#4caf50');
  }

  private showError(message: string) {
    this.showNotification(message, '#f44336');
  }

  private showNotification(message: string, color: string) {
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 10001;
      background: ${color};
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  private startDOMObserver() {
    const observer = new MutationObserver((mutations) => {
      let shouldRescan = false;

      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (const node of Array.from(mutation.addedNodes)) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const element = node as Element;
              if (element.matches('input, select, textarea, form') ||
                  element.querySelector('input, select, textarea')) {
                shouldRescan = true;
                break;
              }
            }
          }
        }
      }

      if (shouldRescan) {
        setTimeout(() => this.scanForAddressForms(), 1000);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  private async checkClipboardPermission(): Promise<boolean> {
    try {
      const permissionStatus = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName });
      return permissionStatus.state === 'granted';
    } catch (error) {
      // Fallback: try reading clipboard to test permission
      try {
        await navigator.clipboard.readText();
        return true;
      } catch {
        return false;
      }
    }
  }

  private startClipboardMonitoring() {
    console.log('📋 [ContentScript] Starting clipboard monitoring');
    let lastClipboardText = '';

    const checkClipboard = async () => {

      try {
        const text = await navigator.clipboard.readText();
        console.log(`📋 [ContentScript] Read clipboard: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}" (${text.length} chars)`);

        if (text !== lastClipboardText && text.length > 10) {
          lastClipboardText = text;
          console.log('📋 [ContentScript] New clipboard content detected, processing locally');

          // Process clipboard content locally
          await this.processClipboardContent(text);
        } else if (text === lastClipboardText) {
          console.log('📋 [ContentScript] Clipboard unchanged, skipping');
        } else {
          console.log(`📋 [ContentScript] Clipboard too short (${text.length} chars), skipping`);
        }
      } catch (error) {
        const errorMessage = (error as Error).message;
        console.log('📋 [ContentScript] Clipboard access error:', errorMessage);
        // Continue monitoring - temporary errors shouldn't stop the extension
      }
    };


    // Start regular monitoring immediately - manifest permission should allow this
    this.clipboardCheckInterval = setInterval(checkClipboard, 3000) as unknown as number;
    console.log('📋 [ContentScript] Started regular clipboard monitoring every 3 seconds');

    // Also check on copy/paste events for immediate response
    document.addEventListener('paste', () => {
      console.log('📋 [ContentScript] Paste event detected');
      setTimeout(checkClipboard, 100);
    });

    document.addEventListener('copy', () => {
      console.log('📋 [ContentScript] Copy event detected');
      setTimeout(checkClipboard, 100);
    });

    // Check for permission changes
    if ('permissions' in navigator) {
      navigator.permissions.query({ name: 'clipboard-read' as PermissionName })
        .then(permissionStatus => {
          permissionStatus.addEventListener('change', () => {
            this.hasClipboardPermission = permissionStatus.state === 'granted';
            if (this.hasClipboardPermission && !this.clipboardCheckInterval) {
              // Restart monitoring if permission is granted
              this.clipboardCheckInterval = setInterval(checkClipboard, 5000) as unknown as number;
            }
          });
        })
        .catch(() => {
          // Permissions API not supported, continue with fallback
        });
    }
  }


  private async testBackgroundConnection(): Promise<boolean> {
    return await this.sendToBackground({ type: 'GET_SETTINGS' }) !== null;
  }

  private async sendToBackground(message: any, retries: number = 2): Promise<any> {
    for (let i = 0; i <= retries; i++) {
      try {
        console.log(`🔗 [ContentScript] Sending message to background (attempt ${i + 1}/${retries + 1}):`, message.type);
        const response = await chrome.runtime.sendMessage(message);
        console.log('🔗 [ContentScript] Background response:', response);
        return response;
      } catch (error) {
        console.error(`🔗 [ContentScript] Background communication error (attempt ${i + 1}):`, error);

        if (i === retries) {
          console.error('🔗 [ContentScript] All communication attempts failed');
          console.log('🔗 [ContentScript] Background script may need to be reloaded');
          return null;
        }

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    return null;
  }

  private setupCleanup() {
    // Clean up interval when page is unloaded
    window.addEventListener('beforeunload', () => {
      if (this.clipboardCheckInterval) {
        clearInterval(this.clipboardCheckInterval);
        this.clipboardCheckInterval = null;
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new ContentScript());
} else {
  new ContentScript();
}