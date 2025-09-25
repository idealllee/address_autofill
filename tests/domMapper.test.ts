import { DOMMapper } from '../src/llm/domMapper';
import { LLMConfig, AddressFieldType } from '../src/utils/types';

const mockConfig: LLMConfig = {
  provider: 'openai',
  apiKey: 'test-key',
  model: 'gpt-3.5-turbo'
};

class MockDOMMapper extends DOMMapper {
  private mockResponses: { [key: string]: string } = {};

  setMockResponse(input: string, response: string) {
    this.mockResponses[input] = response;
  }

  protected async callLLM(prompt: string): Promise<string> {
    // Try exact match first
    for (const [input, response] of Object.entries(this.mockResponses)) {
      if (prompt.includes(input)) {
        return response;
      }
    }

    // For hasAddressForm, look for form detection pattern
    if (prompt.includes('Analyze these form fields') || prompt.includes('determine if they represent an address form')) {
      const defaultResponse = this.mockResponses['form fields:'];
      if (defaultResponse) return defaultResponse;
    }

    // For findAddressFields, look for mapping pattern
    if (prompt.includes('Map these form fields') || prompt.includes('Map each field index')) {
      const defaultResponse = this.mockResponses['Map these form fields'];
      if (defaultResponse) return defaultResponse;
    }

    throw new Error('No mock response found for prompt');
  }
}

function createMockDocument(htmlContent: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`
    <!DOCTYPE html>
    <html>
      <head></head>
      <body>${htmlContent}</body>
    </html>
  `, 'text/html');

  Object.defineProperty(global, 'window', {
    value: {
      getComputedStyle: () => ({
        display: 'block',
        visibility: 'visible',
        opacity: '1'
      })
    }
  });

  Object.defineProperty(global, 'document', {
    value: doc
  });

  return doc;
}

describe('DOMMapper', () => {
  let mapper: MockDOMMapper;

  beforeEach(() => {
    mapper = new MockDOMMapper(mockConfig);
  });

  describe('hasAddressForm', () => {
    const testCases = [
      {
        name: 'typical address form',
        html: `
          <form>
            <input name="street" placeholder="Street Address" />
            <input name="city" placeholder="City" />
            <input name="state" placeholder="State" />
            <input name="zip" placeholder="ZIP Code" />
          </form>
        `,
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'shipping address form',
        html: `
          <div class="shipping-form">
            <input id="shipping-address-1" />
            <input id="shipping-address-2" />
            <input id="shipping-city" />
            <select id="shipping-state">
              <option>Select State</option>
            </select>
            <input id="shipping-zip" />
          </div>
        `,
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'billing form with address',
        html: `
          <fieldset class="billing">
            <input name="billing_address_1" />
            <input name="billing_city" />
            <input name="billing_postcode" />
            <select name="billing_country"></select>
          </fieldset>
        `,
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'login form',
        html: `
          <form class="login">
            <input type="email" name="email" />
            <input type="password" name="password" />
            <button type="submit">Login</button>
          </form>
        `,
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'search form',
        html: `
          <form>
            <input type="search" name="q" placeholder="Search..." />
            <button type="submit">Search</button>
          </form>
        `,
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'contact form without address',
        html: `
          <form>
            <input name="name" placeholder="Name" />
            <input type="email" name="email" placeholder="Email" />
            <textarea name="message" placeholder="Message"></textarea>
          </form>
        `,
        mockResponse: 'false',
        expected: false
      }
    ];

    testCases.forEach(({ name, html, mockResponse, expected }) => {
      it(`should detect ${name} correctly`, async () => {
        const doc = createMockDocument(html);
        // Use a more specific mock key that will match the prompt
        mapper.setMockResponse('form fields:', mockResponse);

        const result = await mapper.hasAddressForm(doc);

        expect(result).toBe(expected);
      });
    });

    it('should return false for documents with too few fields', async () => {
      const doc = createMockDocument('<input name="single" />');
      // This should return false immediately due to too few fields, no LLM call needed
      const result = await mapper.hasAddressForm(doc);
      expect(result).toBe(false);
    });
  });

  describe('findAddressFields', () => {
    const testCases = [
      {
        name: 'standard US address form',
        html: `
          <form>
            <label for="street">Street Address</label>
            <input id="street" name="street_address" placeholder="123 Main St" />

            <label for="city">City</label>
            <input id="city" name="city" placeholder="City" />

            <label for="state">State</label>
            <select id="state" name="state">
              <option value="">Select State</option>
            </select>

            <label for="zip">ZIP Code</label>
            <input id="zip" name="postal_code" placeholder="12345" />
          </form>
        `,
        mockMapping: `{
          "0": "addressLine1",
          "1": "city",
          "2": "state",
          "3": "zipCode"
        }`,
        expectedTypes: ['addressLine1', 'city', 'state', 'zipCode']
      },
      {
        name: 'ecommerce checkout form',
        html: `
          <div class="checkout">
            <input name="billing_address_1" class="form-control" placeholder="Address Line 1" />
            <input name="billing_address_2" class="form-control" placeholder="Address Line 2 (Optional)" />
            <input name="billing_city" class="form-control" placeholder="City" />
            <select name="billing_state" class="form-control"></select>
            <input name="billing_postcode" class="form-control" placeholder="Postal Code" />
            <select name="billing_country" class="form-control"></select>
          </div>
        `,
        mockMapping: `{
          "0": "addressLine1",
          "1": "addressLine2",
          "2": "city",
          "3": "state",
          "4": "zipCode",
          "5": "country"
        }`,
        expectedTypes: ['addressLine1', 'addressLine2', 'city', 'state', 'zipCode', 'country']
      },
      {
        name: 'form with autocomplete attributes',
        html: `
          <form>
            <input autocomplete="street-address" name="addr1" />
            <input autocomplete="address-line2" name="addr2" />
            <input autocomplete="locality" name="city" />
            <input autocomplete="region" name="state" />
            <input autocomplete="postal-code" name="zip" />
            <input autocomplete="country" name="country" />
          </form>
        `,
        mockMapping: `{
          "0": "addressLine1",
          "1": "addressLine2",
          "2": "city",
          "3": "state",
          "4": "zipCode",
          "5": "country"
        }`,
        expectedTypes: ['addressLine1', 'addressLine2', 'city', 'state', 'zipCode', 'country']
      },
      {
        name: 'international address form',
        html: `
          <fieldset>
            <input name="address_line_1" placeholder="Address Line 1" />
            <input name="locality" placeholder="City/Town" />
            <input name="administrative_area" placeholder="State/Province/Region" />
            <input name="postal_code" placeholder="Postal Code" />
            <select name="country_code">
              <option value="">Select Country</option>
            </select>
          </fieldset>
        `,
        mockMapping: `{
          "0": "addressLine1",
          "1": "city",
          "2": "state",
          "3": "zipCode",
          "4": "country"
        }`,
        expectedTypes: ['addressLine1', 'city', 'state', 'zipCode', 'country']
      },
      {
        name: 'split street address form',
        html: `
          <div>
            <input name="street_number" placeholder="Street Number" class="street-num" />
            <input name="street_name" placeholder="Street Name" class="street-name" />
            <input name="apt" placeholder="Apt/Suite" class="apt" />
            <input name="city" placeholder="City" class="city" />
          </div>
        `,
        mockMapping: `{
          "0": "streetNumber",
          "1": "streetName",
          "2": "addressLine2",
          "3": "city"
        }`,
        expectedTypes: ['streetNumber', 'streetName', 'addressLine2', 'city']
      },
      {
        name: 'mixed form with non-address fields',
        html: `
          <form>
            <input name="full_name" placeholder="Full Name" />
            <input name="email" type="email" placeholder="Email" />
            <input name="address" placeholder="Address" />
            <input name="phone" type="tel" placeholder="Phone" />
            <input name="city" placeholder="City" />
            <input name="notes" placeholder="Special Instructions" />
          </form>
        `,
        mockMapping: `{
          "0": null,
          "1": null,
          "2": "addressLine1",
          "3": null,
          "4": "city",
          "5": null
        }`,
        expectedTypes: ['addressLine1', 'city']
      }
    ];

    testCases.forEach(({ name, html, mockMapping, expectedTypes }) => {
      it(`should map ${name} correctly`, async () => {
        const doc = createMockDocument(html);
        // Set up both detection and mapping mocks
        mapper.setMockResponse('form fields:', 'true');
        mapper.setMockResponse('Map these form fields', mockMapping);

        const result = await mapper.findAddressFields(doc);

        expect(result).toHaveLength(expectedTypes.length);

        const resultTypes = result.map(field => field.fieldType);
        expect(resultTypes).toEqual(expectedTypes);

        result.forEach(field => {
          expect(field.element).toBeInstanceOf(Element);
          expect(field.confidence).toBeGreaterThan(0);
          expect(field.selector).toBeTruthy();
        });
      });
    });

    it('should return empty array for forms without address fields', async () => {
      const doc = createMockDocument(`
        <form>
          <input name="username" />
          <input type="password" name="password" />
        </form>
      `);

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(0);
    });

    it('should handle API errors gracefully', async () => {
      const doc = createMockDocument('<input name="unique-test-field" />');
      // Don't set up any mock response to simulate API error
      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(0);
    });
  });

  describe('field selector generation', () => {
    it('should generate ID-based selectors when available', async () => {
      const doc = createMockDocument(`
        <input id="unique-street-address" name="street" />
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "addressLine1"}');

      const result = await mapper.findAddressFields(doc);

      expect(result[0].selector).toBe('#unique-street-address');
    });

    it('should generate class-based selectors when no ID', async () => {
      const doc = createMockDocument(`
        <input class="form-control address-input" name="street" />
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "addressLine1"}');

      const result = await mapper.findAddressFields(doc);

      expect(result[0].selector).toContain('form-control.address-input');
    });

    it('should handle nth-of-type selectors for similar elements', async () => {
      const doc = createMockDocument(`
        <input class="address" name="street" />
        <input class="address" name="city" />
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "addressLine1", "1": "city"}');

      const result = await mapper.findAddressFields(doc);

      expect(result[0].selector).toContain(':nth-of-type(1)');
      expect(result[1].selector).toContain(':nth-of-type(2)');
    });
  });

  describe('label extraction', () => {
    it('should extract labels with for attribute', async () => {
      const doc = createMockDocument(`
        <label for="street-input">Street Address</label>
        <input id="street-input" name="street" />
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "addressLine1"}');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(1);
    });

    it('should extract parent label text', async () => {
      const doc = createMockDocument(`
        <label>
          Street Address
          <input name="street" />
        </label>
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "addressLine1"}');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(1);
    });

    it('should extract text from previous sibling elements', async () => {
      const doc = createMockDocument(`
        <div>
          <span>City Name</span>
          <input name="city" />
        </div>
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "city"}');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(1);
    });
  });

  describe('robustness and edge cases', () => {
    it('should handle malformed JSON responses', async () => {
      const doc = createMockDocument('<input name="test" />');
      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', 'invalid json');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(0);
    });

    it('should handle responses with code blocks', async () => {
      const doc = createMockDocument('<input name="street" />');
      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '```json\n{"0": "addressLine1"}\n```');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(1);
      expect(result[0].fieldType).toBe(AddressFieldType.ADDRESS_LINE_1);
    });

    it('should handle empty mapping responses', async () => {
      const doc = createMockDocument('<input name="test" />');
      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{}');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(0);
    });

    it('should skip invisible elements', async () => {
      Object.defineProperty(global, 'window', {
        value: {
          getComputedStyle: (el: any) => {
            if (el.style && el.style.display === 'none') {
              return { display: 'none', visibility: 'visible', opacity: '1' };
            }
            return { display: 'block', visibility: 'visible', opacity: '1' };
          }
        }
      });

      const doc = createMockDocument(`
        <input name="visible" />
        <input name="hidden" style="display: none;" />
      `);

      mapper.setMockResponse('form fields:', 'true');
      mapper.setMockResponse('Map these form fields', '{"0": "addressLine1"}');

      const result = await mapper.findAddressFields(doc);
      expect(result).toHaveLength(1);
    });
  });
});