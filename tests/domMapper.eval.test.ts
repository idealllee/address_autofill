/**
 * DOM Mapper Evaluation Tests with Real LLM Calls
 *
 * This file contains comprehensive evaluation tests that make actual API calls
 * to OpenAI GPT-4o and Claude 3.5 Sonnet models to evaluate the
 * DOM field mapping capabilities with real-world HTML forms.
 *
 * Run with: npm run test:eval
 */

import { DOMMapper } from '../src/llm/domMapper';
import { LLMConfig, AddressFieldType } from '../src/utils/types';
import { JSDOM } from 'jsdom';

// Load environment variables from .env file
require('dotenv').config();

// Test configuration - API keys from environment
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const CLAUDE_API_KEY = process.env.ANTHROPIC_API_KEY || '';

// Skip tests if API keys are not provided
const skipOpenAI = !OPENAI_API_KEY;
const skipClaude = !CLAUDE_API_KEY;

describe('DOMMapper - Real LLM Evaluation Tests', () => {
  // Test HTML forms with expected field mappings
  const formTestCases = [
    {
      name: 'US E-commerce Checkout Form',
      html: `
        <form>
          <input type="text" id="street" name="address1" placeholder="Street Address">
          <input type="text" id="apt" name="address2" placeholder="Apt, Suite, etc.">
          <input type="text" id="city" name="city" placeholder="City">
          <select id="state" name="state">
            <option value="">Select State</option>
            <option value="NY">New York</option>
            <option value="CA">California</option>
          </select>
          <input type="text" id="zip" name="zip" placeholder="ZIP Code">
        </form>
      `,
      expectedMappings: {
        'street': AddressFieldType.ADDRESS_LINE_1,
        'apt': AddressFieldType.ADDRESS_LINE_2,
        'city': AddressFieldType.CITY,
        'state': AddressFieldType.STATE,
        'zip': AddressFieldType.ZIP_CODE
      }
    },
    {
      name: 'UK Shipping Form',
      html: `
        <form>
          <label for="addr1">Address Line 1</label>
          <input type="text" id="addr1" name="address_line_1">
          <label for="addr2">Address Line 2</label>
          <input type="text" id="addr2" name="address_line_2">
          <label for="town">Town/City</label>
          <input type="text" id="town" name="town">
          <label for="county">County</label>
          <input type="text" id="county" name="county">
          <label for="postcode">Postcode</label>
          <input type="text" id="postcode" name="postcode" placeholder="SW1A 1AA">
          <label for="country">Country</label>
          <select id="country" name="country">
            <option value="UK">United Kingdom</option>
          </select>
        </form>
      `,
      expectedMappings: {
        'addr1': AddressFieldType.ADDRESS_LINE_1,
        'addr2': AddressFieldType.ADDRESS_LINE_2,
        'town': AddressFieldType.CITY,
        'county': AddressFieldType.STATE,
        'postcode': AddressFieldType.ZIP_CODE,
        'country': AddressFieldType.COUNTRY
      }
    },
    {
      name: 'Split Address Fields Form',
      html: `
        <form>
          <input type="text" name="street_number" id="streetNum" placeholder="Street Number">
          <input type="text" name="street_name" id="streetName" placeholder="Street Name">
          <input type="text" name="unit_type" placeholder="Unit Type (Apt, Suite)">
          <input type="text" name="unit_number" placeholder="Unit Number">
          <input type="text" name="city" placeholder="City">
          <input type="text" name="state" placeholder="State">
          <input type="text" name="zip_code" placeholder="ZIP Code">
          <input type="text" name="zip_plus_four" placeholder="ZIP+4">
        </form>
      `,
      expectedMappings: {
        'streetNum': AddressFieldType.STREET_NUMBER,
        'streetName': AddressFieldType.STREET_NAME,
        'city': AddressFieldType.CITY,
        'state': AddressFieldType.STATE,
        'zip_code': AddressFieldType.ZIP_CODE
      }
    },
    {
      name: 'International Multi-country Form',
      html: `
        <form>
          <input type="text" name="address_line1" placeholder="Address Line 1">
          <input type="text" name="address_line2" placeholder="Address Line 2">
          <input type="text" name="locality" placeholder="City/Town">
          <input type="text" name="administrative_area" placeholder="State/Province/Region">
          <input type="text" name="postal_code" placeholder="Postal Code">
          <select name="country_code">
            <option value="US">United States</option>
            <option value="CA">Canada</option>
            <option value="GB">United Kingdom</option>
          </select>
        </form>
      `,
      expectedMappings: {
        'address_line1': AddressFieldType.ADDRESS_LINE_1,
        'address_line2': AddressFieldType.ADDRESS_LINE_2,
        'locality': AddressFieldType.CITY,
        'administrative_area': AddressFieldType.STATE,
        'postal_code': AddressFieldType.ZIP_CODE,
        'country_code': AddressFieldType.COUNTRY
      }
    },
    {
      name: 'Single Full Address Field',
      html: `
        <form>
          <label for="fullAddr">Complete Address</label>
          <textarea id="fullAddr" name="full_address"
                    placeholder="Enter your complete address"></textarea>
          <input type="text" name="phone" placeholder="Phone Number">
          <input type="email" name="email" placeholder="Email Address">
        </form>
      `,
      expectedMappings: {
        'fullAddr': AddressFieldType.FULL_ADDRESS
      }
    }
  ];

  // Address form detection test cases
  const detectionCases = [
    {
      name: 'E-commerce checkout form',
      html: `
        <form>
          <input name="street" placeholder="Street Address">
          <input name="city" placeholder="City">
          <input name="zip" placeholder="ZIP Code">
          <input name="cardNumber" placeholder="Credit Card Number">
        </form>
      `,
      expected: true
    },
    {
      name: 'Contact form without address',
      html: `
        <form>
          <input name="name" placeholder="Your Name">
          <input name="email" placeholder="Email">
          <textarea name="message" placeholder="Message"></textarea>
        </form>
      `,
      expected: false
    },
    {
      name: 'Login form',
      html: `
        <form>
          <input type="email" name="username" placeholder="Email">
          <input type="password" name="password" placeholder="Password">
          <button type="submit">Login</button>
        </form>
      `,
      expected: false
    },
    {
      name: 'Registration with address',
      html: `
        <form>
          <input name="firstName" placeholder="First Name">
          <input name="lastName" placeholder="Last Name">
          <input name="email" placeholder="Email">
          <input name="address" placeholder="Street Address">
          <input name="city" placeholder="City">
          <input name="state" placeholder="State">
        </form>
      `,
      expected: true
    }
  ];

  // Helper function to create DOM from HTML with proper browser APIs
  function createDOMFromHTML(html: string): Document {
    const dom = new JSDOM(html, {
      pretendToBeVisual: true,
      resources: "usable"
    });

    // Set up global window for DOMMapper
    global.window = dom.window as any;
    global.document = dom.window.document;

    // Mock getComputedStyle for visibility checks
    dom.window.getComputedStyle = (element: Element) => {
      return {
        display: 'block',
        visibility: 'visible',
        opacity: '1'
      } as CSSStyleDeclaration;
    };

    // Mock offsetWidth and offsetHeight
    Object.defineProperty(dom.window.HTMLElement.prototype, 'offsetWidth', {
      get() { return 100; }
    });
    Object.defineProperty(dom.window.HTMLElement.prototype, 'offsetHeight', {
      get() { return 20; }
    });

    return dom.window.document;
  }

  describe('GPT-4o DOM Field Mapping', () => {
    let mapper: DOMMapper;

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
      mapper = new DOMMapper(config);
    });

    test.each(formTestCases)('should map fields in $name', async ({ html, expectedMappings }) => {
      if (skipOpenAI) return;

      const document = createDOMFromHTML(html);
      const fields = await mapper.findAddressFields(document);

      expect(fields.length).toBeGreaterThan(0);

      // Check that expected field types are found
      const foundTypes = fields.map(field => field.fieldType);
      const expectedTypes = Object.values(expectedMappings);

      for (const expectedType of expectedTypes) {
        expect(foundTypes).toContain(expectedType);
      }

      // Check confidence scores
      fields.forEach(field => {
        expect(field.confidence).toBeGreaterThan(0);
        expect(field.confidence).toBeLessThanOrEqual(1);
      });
    }, 30000);

    test.each(detectionCases)('should detect address form: $name', async ({ html, expected }) => {
      if (skipOpenAI) return;

      const document = createDOMFromHTML(html);
      const hasAddressForm = await mapper.hasAddressForm(document);

      expect(hasAddressForm).toBe(expected);
    }, 15000);
  });

  describe('Claude 3.5 Sonnet DOM Field Mapping', () => {
    let mapper: DOMMapper;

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
      mapper = new DOMMapper(config);
    });

    test.each(formTestCases)('should map fields in $name', async ({ html, expectedMappings }) => {
      if (skipClaude) return;

      const document = createDOMFromHTML(html);
      const fields = await mapper.findAddressFields(document);

      expect(fields.length).toBeGreaterThan(0);

      // Check that expected field types are found
      const foundTypes = fields.map(field => field.fieldType);
      const expectedTypes = Object.values(expectedMappings);

      for (const expectedType of expectedTypes) {
        expect(foundTypes).toContain(expectedType);
      }

      // Check confidence scores
      fields.forEach(field => {
        expect(field.confidence).toBeGreaterThan(0);
        expect(field.confidence).toBeLessThanOrEqual(1);
      });
    }, 30000);

    test.each(detectionCases)('should detect address form: $name', async ({ html, expected }) => {
      if (skipClaude) return;

      const document = createDOMFromHTML(html);
      const hasAddressForm = await mapper.hasAddressForm(document);

      expect(hasAddressForm).toBe(expected);
    }, 15000);
  });

  describe('Claude 3.5 Haiku DOM Field Mapping', () => {
    let mapper: DOMMapper;

    beforeAll(() => {
      if (skipClaude) {
        console.warn('Skipping Claude tests - CLAUDE_API_KEY not provided');
        return;
      }

      const config: LLMConfig = {
        provider: 'anthropic',
        apiKey: CLAUDE_API_KEY,
        model: 'claude-3-5-haiku-20241022'
      };
      mapper = new DOMMapper(config);
    });

    test.each(formTestCases.slice(0, 2))('should accurately map fields in $name', async ({ html, expectedMappings }) => {
      if (skipClaude) return;

      const document = createDOMFromHTML(html);
      const fields = await mapper.findAddressFields(document);

      expect(fields.length).toBeGreaterThan(0);

      // Haiku should be fast and accurate - check exact mappings where possible
      const foundTypes = fields.map(field => field.fieldType);
      const expectedTypes = Object.values(expectedMappings);

      for (const expectedType of expectedTypes) {
        expect(foundTypes).toContain(expectedType);
      }
    }, 30000);
  });

  describe('Complex Form Mapping Tests', () => {
    test('Business registration form with multiple address sections', async () => {
      if (skipOpenAI) return;

      const mapper = new DOMMapper({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const html = `
        <form>
          <h3>Business Address</h3>
          <input name="business_street" placeholder="Business Street Address">
          <input name="business_city" placeholder="Business City">
          <input name="business_state" placeholder="Business State">
          <input name="business_zip" placeholder="Business ZIP">

          <h3>Mailing Address</h3>
          <input name="mailing_street" placeholder="Mailing Street Address">
          <input name="mailing_city" placeholder="Mailing City">
          <input name="mailing_state" placeholder="Mailing State">
          <input name="mailing_zip" placeholder="Mailing ZIP">
        </form>
      `;

      const document = createDOMFromHTML(html);
      const fields = await mapper.findAddressFields(document);

      expect(fields.length).toBeGreaterThanOrEqual(6); // At least 6 address fields

      // Should find multiple instances of each field type
      const fieldTypes = fields.map(f => f.fieldType);
      const streetFields = fieldTypes.filter(t => t === AddressFieldType.ADDRESS_LINE_1);
      const cityFields = fieldTypes.filter(t => t === AddressFieldType.CITY);

      expect(streetFields.length).toBeGreaterThanOrEqual(2);
      expect(cityFields.length).toBeGreaterThanOrEqual(2);
    }, 30000);
  });

  describe('Cross-Model Consistency Tests', () => {
    test('GPT-4o vs Claude 3.5 Sonnet field mapping consistency', async () => {
      if (skipOpenAI || skipClaude) return;

      const openaiMapper = new DOMMapper({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const claudeMapper = new DOMMapper({
        provider: 'anthropic',
        apiKey: CLAUDE_API_KEY,
        model: 'claude-3-5-sonnet-20241022'
      });

      const html = `
        <form>
          <input type="text" id="street" name="address1" placeholder="Street Address">
          <input type="text" id="city" name="city" placeholder="City">
          <input type="text" id="zip" name="zip" placeholder="ZIP Code">
        </form>
      `;

      const document = createDOMFromHTML(html);

      const [openaiFields, claudeFields] = await Promise.all([
        openaiMapper.findAddressFields(document),
        claudeMapper.findAddressFields(document)
      ]);

      expect(openaiFields.length).toBeGreaterThan(0);
      expect(claudeFields.length).toBeGreaterThan(0);

      // Both should identify similar core field types
      const openaiTypes = openaiFields.map(f => f.fieldType).sort();
      const claudeTypes = claudeFields.map(f => f.fieldType).sort();

      // At least 80% overlap in field types identified
      const commonTypes = openaiTypes.filter(type => claudeTypes.includes(type));
      const overlapRatio = commonTypes.length / Math.max(openaiTypes.length, claudeTypes.length);

      expect(overlapRatio).toBeGreaterThanOrEqual(0.8);
    }, 45000);
  });

  describe('Performance and Edge Cases', () => {
    test('DOM mapping speed benchmark', async () => {
      if (skipOpenAI) return;

      const mapper = new DOMMapper({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const html = `
        <form>
          <input name="street" placeholder="Street Address">
          <input name="city" placeholder="City">
          <input name="zip" placeholder="ZIP Code">
        </form>
      `;

      const document = createDOMFromHTML(html);
      const startTime = Date.now();

      await mapper.findAddressFields(document);

      const duration = Date.now() - startTime;
      console.log(`DOM mapping took ${duration}ms`);

      // Should complete within reasonable time (15 seconds)
      expect(duration).toBeLessThan(15000);
    }, 20000);

    test('Empty form handling', async () => {
      if (skipOpenAI) return;

      const mapper = new DOMMapper({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const html = '<form></form>';
      const document = createDOMFromHTML(html);

      const fields = await mapper.findAddressFields(document);
      expect(fields).toEqual([]);
    }, 10000);

    test('Form with no address fields', async () => {
      if (skipOpenAI) return;

      const mapper = new DOMMapper({
        provider: 'openai',
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o'
      });

      const html = `
        <form>
          <input name="username" placeholder="Username">
          <input type="password" name="password" placeholder="Password">
          <input type="checkbox" name="remember"> Remember me
        </form>
      `;

      const document = createDOMFromHTML(html);

      const hasAddress = await mapper.hasAddressForm(document);
      expect(hasAddress).toBe(false);

      const fields = await mapper.findAddressFields(document);
      expect(fields.length).toBe(0);
    }, 15000);
  });
});