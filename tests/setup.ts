import { JSDOM } from 'jsdom';

// Setup JSDOM
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'https://example.com',
  pretendToBeVisual: true,
  resources: 'usable'
});

// Setup globals
global.window = dom.window as any;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.HTMLElement = dom.window.HTMLElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.DOMParser = dom.window.DOMParser;

// Mock chrome API
global.chrome = {
  runtime: {
    onMessage: {
      addListener: jest.fn()
    },
    sendMessage: jest.fn(),
    lastError: null
  },
  storage: {
    sync: {
      get: jest.fn(),
      set: jest.fn()
    }
  },
  tabs: {
    query: jest.fn(),
    sendMessage: jest.fn()
  }
} as any;

// Mock navigator.clipboard
Object.defineProperty(global.navigator, 'clipboard', {
  value: {
    readText: jest.fn()
  },
  configurable: true
});

// Mock window.getComputedStyle
global.window.getComputedStyle = () => ({
  display: 'block',
  visibility: 'visible',
  opacity: '1'
} as any);

// Mock HTMLElement methods
Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
  get() { return 100; }
});

Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
  get() { return 100; }
});

// Suppress console.error during tests for expected error scenarios
const originalError = console.error;
beforeAll(() => {
  console.error = (...args: any[]) => {
    // Only suppress expected error messages from our tests
    const message = args[0];
    if (
      typeof message === 'string' &&
      (message.includes('Address parsing failed:') ||
       message.includes('Address detection failed:') ||
       message.includes('Address form detection failed:') ||
       message.includes('DOM mapping failed:') ||
       message.includes('Failed to parse LLM response:') ||
       message.includes('Failed to parse mapping response:'))
    ) {
      return; // Suppress expected errors
    }
    originalError.apply(console, args); // Show unexpected errors
  };
});

afterAll(() => {
  console.error = originalError;
});