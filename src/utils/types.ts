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
  { id: 'gpt-4o', name: 'GPT-4o (Latest)', description: 'Most capable multimodal model' },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini', description: 'Cost-effective smart model' }
] as const;

export const CLAUDE_MODELS = [
  { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', description: 'Most capable model for complex tasks' },
  { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', description: 'Fast and cost-effective' }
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