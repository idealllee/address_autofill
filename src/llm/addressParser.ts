import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { ParsedAddress, LLMConfig } from '../utils/types';

export class AddressParser {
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

  async parseAddress(text: string): Promise<ParsedAddress | null> {
    try {
      const response = await this.callLLM(this.createParsingPrompt(text));
      return this.parseResponse(response, text);
    } catch (error) {
      console.error('Address parsing failed:', error);
      return null;
    }
  }

  async isAddressText(text: string): Promise<boolean> {
    if (text.length < 10 || text.length > 500) return false;

    try {
      const response = await this.callLLM(this.createDetectionPrompt(text));
      return this.parseDetectionResponse(response);
    } catch (error) {
      console.error('Address detection failed:', error);
      return false;
    }
  }

  private createParsingPrompt(text: string): string {
    return `Parse the following text and extract address components. Return ONLY valid JSON with no additional text.

Text: "${text}"

Extract these fields if present:
- streetNumber: Street number only
- streetName: Street name without number
- addressLine1: Primary address line (street number + name)
- addressLine2: Secondary address info (apt, suite, etc.)
- city: City name
- state: State/province (full name or abbreviation)
- zipCode: Postal/ZIP code
- country: Country name

Rules:
1. Only include fields that are clearly identifiable
2. Use null for missing fields
3. Ensure addressLine1 combines streetNumber and streetName if both exist
4. Return empty object {} if no address found

Example output:
{
  "streetNumber": "123",
  "streetName": "Main Street",
  "addressLine1": "123 Main Street",
  "addressLine2": "Apt 4B",
  "city": "New York",
  "state": "NY",
  "zipCode": "10001",
  "country": "USA"
}`;
  }

  private createDetectionPrompt(text: string): string {
    return `Analyze if this text contains a postal address. Return ONLY "true" or "false".

Text: "${text}"

Return "true" if the text contains:
- Street address with number and street name
- OR city and state/country
- OR postal/ZIP code with location context

Return "false" for:
- Random numbers and words
- Email addresses or URLs only
- Phone numbers only
- Names without location
- Single words or short phrases`;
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
      ]
    };

    // GPT-5 models require max_completion_tokens and don't support temperature
    if (model.startsWith('gpt-5')) {
      requestParams.max_completion_tokens = 2000; // Increased token limit
      requestParams.reasoning_effort = "low"; // Use low reasoning effort for faster responses
    } else {
      requestParams.max_tokens = 500;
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
      max_tokens: 500,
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

  private parseResponse(response: string, originalText: string): ParsedAddress | null {
    try {
      const cleaned = response.replace(/```json\n?|```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      if (Object.keys(parsed).length === 0) {
        return null;
      }

      return {
        ...parsed,
        fullAddress: originalText
      };
    } catch (error) {
      console.error('Failed to parse LLM response:', error, 'Response:', response);
      return null;
    }
  }

  private parseDetectionResponse(response: string): boolean {
    const cleaned = response.toLowerCase().trim();
    return cleaned === 'true';
  }
}