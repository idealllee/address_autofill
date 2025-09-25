export interface ParsedAddress {
  streetNumber?: string;
  streetName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city: string;
  state?: string;
  zipCode?: string;
  country?: string;
  fullAddress: string;
}

export interface AddressField {
  element: HTMLInputElement | HTMLSelectElement;
  fieldType: AddressFieldType;
  confidence: number;
  selector: string;
}

export enum AddressFieldType {
  STREET_NUMBER = 'streetNumber',
  STREET_NAME = 'streetName',
  ADDRESS_LINE_1 = 'addressLine1',
  ADDRESS_LINE_2 = 'addressLine2',
  CITY = 'city',
  STATE = 'state',
  ZIP_CODE = 'zipCode',
  COUNTRY = 'country',
  FULL_ADDRESS = 'fullAddress'
}

export interface LLMConfig {
  provider: 'openai' | 'anthropic';
  apiKey: string;
  model: string;
}

export const OPENAI_MODELS = [
  { id: 'gpt-5', name: 'GPT-5 (Latest)', description: 'Most advanced model with 94.6% on AIME 2025' },
  { id: 'gpt-5-mini', name: 'GPT-5 Mini', description: 'Mid-tier model balancing performance and cost' },
  { id: 'gpt-5-nano', name: 'GPT-5 Nano', description: 'Fastest and most affordable GPT-5 model' },
  { id: 'gpt-5-chat-latest', name: 'GPT-5 Chat Latest', description: 'Non-reasoning GPT-5 model for general tasks' }
] as const;

export const CLAUDE_MODELS = [
  { id: 'claude-opus-4-1-20250805', name: 'Claude Opus 4.1 (Latest)', description: 'Most capable model, best for complex analysis' },
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', description: 'High-performance with enhanced reasoning and tool use' }
] as const;

export interface ExtensionSettings {
  enabled: boolean;
  llmConfig: LLMConfig;
  autoDetect: boolean;
  showIcon: boolean;
}

export interface ClipboardContent {
  text: string;
  timestamp: number;
  hasAddress: boolean;
}