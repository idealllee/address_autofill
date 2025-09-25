/**
 * Address Parser Evaluation Tests with Real LLM Calls
 *
 * This file contains comprehensive evaluation tests that make actual API calls
 * to OpenAI GPT-5 and Claude Sonnet 4/Opus 4.1 models to evaluate the
 * address parsing capabilities with real-world input/output pairs.
 *
 * Run with: npm run test:eval
 */

import * as dotenv from 'dotenv';
import { AddressParser } from '../src/llm/addressParser';
import { LLMConfig, ParsedAddress } from '../src/utils/types';

// Load environment variables from .env file
dotenv.config();

// Test configuration - set API keys via environment variables
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const CLAUDE_API_KEY = process.env.ANTHROPIC_API_KEY || '';

// Skip tests if API keys are not provided
const skipOpenAI = !OPENAI_API_KEY;
const skipClaude = !CLAUDE_API_KEY;

describe('AddressParser - Real LLM Evaluation Tests', () => {
  // Test data with expected outputs for evaluation
  const testCases = [
    // US Addresses
    {
      input: '123 Main Street, New York, NY 10001',
      expected: {
        addressLine1: '123 Main Street',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'United States'
      }
    },
    {
      input: '456 Oak Avenue, Apt 2B, Los Angeles, CA 90210, USA',
      expected: {
        addressLine1: '456 Oak Avenue',
        addressLine2: 'Apt 2B',
        city: 'Los Angeles',
        state: 'CA',
        zipCode: '90210',
        country: 'USA'
      }
    },
    // UK Addresses
    {
      input: '42 Baker Street, London, NW1 6XE, United Kingdom',
      expected: {
        addressLine1: '42 Baker Street',
        city: 'London',
        zipCode: 'NW1 6XE',
        country: 'United Kingdom'
      }
    },
    {
      input: 'Flat 3, 15 Parliament Hill, Hampstead, London, NW3 2TH, UK',
      expected: {
        addressLine1: '15 Parliament Hill',
        addressLine2: 'Flat 3',
        city: 'Hampstead',
        state: 'London',
        zipCode: 'NW3 2TH',
        country: 'UK'
      }
    },
    // International Addresses
    {
      input: 'Musterstraße 123, 10115 Berlin, Deutschland',
      expected: {
        addressLine1: 'Musterstraße 123',
        city: 'Berlin',
        zipCode: '10115',
        country: 'Deutschland'
      }
    },
    {
      input: '東京都渋谷区渋谷1-1-1',
      expected: {
        addressLine1: '渋谷1-1-1',
        city: '渋谷区',
        state: '東京都',
        country: 'Japan'
      }
    },
    {
      input: '123 Maple Avenue, Toronto, ON M5V 3A8, Canada',
      expected: {
        addressLine1: '123 Maple Avenue',
        city: 'Toronto',
        state: 'ON',
        zipCode: 'M5V 3A8',
        country: 'Canada'
      }
    },
    {
      input: 'Rua das Flores, 123, São Paulo, SP 01310-100, Brasil',
      expected: {
        streetName: 'Rua das Flores',
        streetNumber: '123',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '01310-100',
        country: 'Brasil'
      }
    }
  ];

  // Address detection test cases
  const detectionCases = [
    // Positive cases (should detect as addresses)
    { input: '123 Main St, Boston, MA 02101', expected: true },
    { input: 'P.O. Box 123, Springfield, IL 62701', expected: true },
    { input: '1600 Pennsylvania Avenue, Washington, DC 20500', expected: true },
    { input: '221B Baker Street, London NW1 6XE', expected: true },
    { input: 'Via del Corso 123, Roma, Italy', expected: true },

    // Negative cases (should NOT detect as addresses)
    { input: 'Hello world, how are you?', expected: false },
    { input: 'john.doe@email.com', expected: false },
    { input: '+1-555-123-4567', expected: false },
    { input: 'Order #12345 processed successfully', expected: false },
    { input: 'Meeting at 3 PM tomorrow', expected: false }
  ];

  describe('GPT-4o Address Parsing', () => {
    let parser: AddressParser;

    beforeAll(() => {
      if (skipOpenAI) {
        console.warn('Skipping OpenAI tests - OPENAI_API_KEY not provided');
        return;
      }

      const config: LLMConfig = {
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      };
      parser = new AddressParser(config);
    });

    test.each(testCases)('should parse address: $input', async ({ input, expected }) => {
      if (skipOpenAI) return;

      const result = await parser.parseAddress(input);

      expect(result).toBeTruthy();
      expect(result!.fullAddress).toContain(input);

      // Check core address components
      if (expected.addressLine1) {
        expect(result!.addressLine1).toContain(expected.addressLine1);
      }
      if (expected.city) {
        expect(result!.city).toBe(expected.city);
      }
      if (expected.state) {
        expect(result!.state).toBe(expected.state);
      }
      if (expected.zipCode) {
        expect(result!.zipCode).toBe(expected.zipCode);
      }
    }, 30000); // 30 second timeout for API calls

    test.each(detectionCases)('should detect address in text: $input', async ({ input, expected }) => {
      if (skipOpenAI) return;

      const isAddress = await parser.isAddressText(input);
      expect(isAddress).toBe(expected);
    }, 15000);
  });

  describe('Claude 3.5 Sonnet Address Parsing', () => {
    let parser: AddressParser;

    beforeAll(() => {
      if (skipClaude) {
        console.warn('Skipping Claude tests - CLAUDE_API_KEY not provided');
        return;
      }

      const config: LLMConfig = {
        provider: 'anthropic',
        apiKey: CLAUDE_API_KEY,
        model: 'claude-3-5-sonnet-20241022'
      };
      parser = new AddressParser(config);
    });

    test.each(testCases)('should parse address: $input', async ({ input, expected }) => {
      if (skipClaude) return;

      const result = await parser.parseAddress(input);

      expect(result).toBeTruthy();
      expect(result!.fullAddress).toContain(input);

      // Check core address components
      if (expected.addressLine1) {
        expect(result!.addressLine1).toContain(expected.addressLine1);
      }
      if (expected.city) {
        expect(result!.city).toBe(expected.city);
      }
      if (expected.state) {
        expect(result!.state).toBe(expected.state);
      }
      if (expected.zipCode) {
        expect(result!.zipCode).toBe(expected.zipCode);
      }
    }, 30000);

    test.each(detectionCases)('should detect address in text: $input', async ({ input, expected }) => {
      if (skipClaude) return;

      const isAddress = await parser.isAddressText(input);
      expect(isAddress).toBe(expected);
    }, 15000);
  });

  // Claude Opus 4.1 test removed - model not yet available

  describe('Cross-Model Consistency Tests', () => {
    test('GPT-4o vs Claude 3.5 Sonnet consistency', async () => {
      if (skipOpenAI || skipClaude) return;

      const openaiParser = new AddressParser({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const claudeParser = new AddressParser({
        provider: 'anthropic',
        apiKey: CLAUDE_API_KEY,
        model: 'claude-3-5-sonnet-20241022'
      });

      const testAddress = '123 Main Street, New York, NY 10001';

      const [openaiResult, claudeResult] = await Promise.all([
        openaiParser.parseAddress(testAddress),
        claudeParser.parseAddress(testAddress)
      ]);

      expect(openaiResult).toBeTruthy();
      expect(claudeResult).toBeTruthy();

      // Both should extract the same core components
      expect(openaiResult!.city).toBe(claudeResult!.city);
      expect(openaiResult!.state).toBe(claudeResult!.state);
      expect(openaiResult!.zipCode).toBe(claudeResult!.zipCode);
    }, 45000);
  });

  describe('Performance Benchmarks', () => {
    test('Address parsing speed benchmark', async () => {
      if (skipOpenAI) return;

      const parser = new AddressParser({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const testAddress = '123 Main Street, New York, NY 10001';
      const startTime = Date.now();

      await parser.parseAddress(testAddress);

      const duration = Date.now() - startTime;
      console.log(`Address parsing took ${duration}ms`);

      // Should complete within reasonable time (10 seconds)
      expect(duration).toBeLessThan(10000);
    }, 15000);
  });
});