import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { AddressField, AddressFieldType, LLMConfig } from '../utils/types';

export class DOMMapper {
  private config: LLMConfig;
  private openai: OpenAI | null = null;
  private anthropic: Anthropic | null = null;

  constructor(config: LLMConfig) {
    this.config = config;
    this.initializeClient();
  }

  private initializeClient() {
    if (this.config.provider === 'openai') {
      this.openai = new OpenAI({
        apiKey: this.config.apiKey,
        dangerouslyAllowBrowser: true
      });
    } else if (this.config.provider === 'anthropic') {
      this.anthropic = new Anthropic({
        apiKey: this.config.apiKey,
        dangerouslyAllowBrowser: true
      });
    }
  }

  async findAddressFields(document: Document): Promise<AddressField[]> {
    const formFields = this.extractFormFields(document);
    if (formFields.length === 0) return [];

    try {
      const mappings = await this.classifyFields(formFields);
      return this.createAddressFields(mappings, document);
    } catch (error) {
      console.error('DOM mapping failed:', error);
      return [];
    }
  }

  async hasAddressForm(document: Document): Promise<boolean> {
    const formFields = this.extractFormFields(document);
    if (formFields.length < 2) return false;

    try {
      const response = await this.callLLM(this.createDetectionPrompt(formFields));
      return this.parseDetectionResponse(response);
    } catch (error) {
      console.error('Address form detection failed:', error);
      return false;
    }
  }

  private extractFormFields(document: Document): Array<{selector: string, attributes: any}> {
    const inputs = Array.from(document.querySelectorAll('input[type="text"], input[type="email"], input:not([type]), select, textarea'));

    return inputs
      .filter(el => this.isVisible(el as HTMLElement))
      .map(el => ({
        selector: this.generateSelector(el as HTMLElement),
        attributes: {
          id: el.id || '',
          name: (el as HTMLInputElement).name || '',
          className: el.className || '',
          placeholder: (el as HTMLInputElement).placeholder || '',
          type: (el as HTMLInputElement).type || 'text',
          tagName: el.tagName.toLowerCase(),
          labels: this.getLabels(el as HTMLElement),
          autocomplete: (el as HTMLInputElement).autocomplete || ''
        }
      }));
  }

  private isVisible(element: HTMLElement): boolean {
    const style = window.getComputedStyle(element);
    return style.display !== 'none' &&
           style.visibility !== 'hidden' &&
           style.opacity !== '0' &&
           element.offsetWidth > 0 &&
           element.offsetHeight > 0;
  }

  private generateSelector(element: HTMLElement): string {
    if (element.id) return `#${element.id}`;

    let selector = element.tagName.toLowerCase();
    if (element.className) {
      const classes = element.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        selector += '.' + classes.join('.');
      }
    }

    const parent = element.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(el =>
        el.tagName === element.tagName &&
        el.className === element.className
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(element);
        selector += `:nth-of-type(${index + 1})`;
      }
    }

    return selector;
  }

  private getLabels(element: HTMLElement): string[] {
    const labels: string[] = [];

    const associatedLabel = element.id ?
      document.querySelector(`label[for="${element.id}"]`) : null;
    if (associatedLabel) {
      labels.push(associatedLabel.textContent?.trim() || '');
    }

    const parentLabel = element.closest('label');
    if (parentLabel && parentLabel !== associatedLabel) {
      labels.push(parentLabel.textContent?.trim() || '');
    }

    const prevSibling = element.previousElementSibling;
    if (prevSibling && (prevSibling.tagName === 'LABEL' || prevSibling.textContent)) {
      labels.push(prevSibling.textContent?.trim() || '');
    }

    return labels.filter(label => label.length > 0);
  }

  private createDetectionPrompt(fields: Array<{selector: string, attributes: any}>): string {
    const fieldDescriptions = fields.map(field => {
      const attrs = field.attributes;
      return `${field.selector}: id="${attrs.id}" name="${attrs.name}" class="${attrs.className}" placeholder="${attrs.placeholder}" labels=[${attrs.labels.join(', ')}] autocomplete="${attrs.autocomplete}"`;
    }).join('\n');

    return `Analyze these form fields and determine if they represent an address form. Return ONLY "true" or "false".

Form fields:
${fieldDescriptions}

Return "true" if the form contains fields that could collect address information such as:
- Street address fields
- City field
- State/province field
- ZIP/postal code field
- Country field

Return "false" if the form is clearly for:
- Login/signup only
- Search only
- Comments/feedback
- Payment details only (without address)
- Contact info without address`;
  }

  private createMappingPrompt(fields: Array<{selector: string, attributes: any}>): string {
    const fieldDescriptions = fields.map((field, index) => {
      const attrs = field.attributes;
      return `[${index}] ${field.selector}: id="${attrs.id}" name="${attrs.name}" class="${attrs.className}" placeholder="${attrs.placeholder}" labels=[${attrs.labels.join(', ')}] autocomplete="${attrs.autocomplete}"`;
    }).join('\n');

    return `Map these form fields to address components. Return ONLY valid JSON with no additional text.

Form fields:
${fieldDescriptions}

Map each field index to ONE of these types (use null if no match):
- streetNumber: Street number only
- streetName: Street name only
- addressLine1: Full street address (number + name)
- addressLine2: Apartment, suite, unit, etc.
- city: City name
- state: State/province/region
- zipCode: ZIP/postal code
- country: Country
- fullAddress: Complete address in single field

Return format:
{
  "0": "city",
  "1": "state",
  "2": null,
  "3": "zipCode"
}

Rules:
1. Assign most specific type possible
2. Prefer addressLine1 over streetNumber+streetName
3. Use null for non-address fields
4. Each type should only be assigned once (pick best match)`;
  }

  private async classifyFields(fields: Array<{selector: string, attributes: any}>): Promise<{[index: string]: AddressFieldType | null}> {
    const response = await this.callLLM(this.createMappingPrompt(fields));
    return this.parseMappingResponse(response);
  }

  private createAddressFields(mappings: {[index: string]: AddressFieldType | null}, document: Document): AddressField[] {
    const fields: AddressField[] = [];
    const formFields = this.extractFormFields(document);

    for (const [indexStr, fieldType] of Object.entries(mappings)) {
      const index = parseInt(indexStr);
      if (fieldType && formFields[index]) {
        const field = formFields[index];
        const element = document.querySelector(field.selector) as HTMLInputElement | HTMLSelectElement;

        if (element) {
          fields.push({
            element,
            fieldType,
            confidence: 0.8, // Could be enhanced with confidence from LLM
            selector: field.selector
          });
        }
      }
    }

    return fields;
  }

  protected async callLLM(prompt: string): Promise<string> {
    if (this.config.provider === 'openai') {
      return this.callOpenAI(prompt);
    } else if (this.config.provider === 'anthropic') {
      return this.callClaude(prompt);
    }
    throw new Error(`Unsupported LLM provider: ${this.config.provider}`);
  }

  private async callOpenAI(prompt: string): Promise<string> {
    if (!this.openai) {
      throw new Error('OpenAI client not initialized');
    }

    const model = this.config.model || 'gpt-5';
    const requestParams: any = {
      model: model,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      max_completion_tokens: 800
    };

    // GPT-5 only supports default temperature (1)
    if (model !== 'gpt-5') {
      requestParams.temperature = 0.1;
    }

    const response = await this.openai.chat.completions.create(requestParams);

    return response.choices[0].message.content?.trim() || '';
  }

  private async callClaude(prompt: string): Promise<string> {
    if (!this.anthropic) {
      throw new Error('Anthropic client not initialized');
    }

    const response = await this.anthropic.messages.create({
      model: this.config.model || 'claude-sonnet-4-20250514',
      max_tokens: 800,
      temperature: 0.1,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    if (response.content[0].type === 'text') {
      return response.content[0].text.trim();
    }

    throw new Error('Unexpected response format from Claude');
  }

  private parseDetectionResponse(response: string): boolean {
    const cleaned = response.toLowerCase().trim();
    return cleaned === 'true';
  }

  private parseMappingResponse(response: string): {[index: string]: AddressFieldType | null} {
    try {
      const cleaned = response.replace(/```json\n?|```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      const result: {[index: string]: AddressFieldType | null} = {};
      for (const [key, value] of Object.entries(parsed)) {
        result[key] = value as AddressFieldType | null;
      }

      return result;
    } catch (error) {
      console.error('Failed to parse mapping response:', error, response);
      return {};
    }
  }
}