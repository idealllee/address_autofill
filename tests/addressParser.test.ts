import { AddressParser } from '../src/llm/addressParser';
import { LLMConfig, ParsedAddress } from '../src/utils/types';

const mockConfig: LLMConfig = {
  provider: 'openai',
  apiKey: 'test-key',
  model: 'gpt-3.5-turbo'
};

class MockAddressParser extends AddressParser {
  private mockResponses: { [key: string]: string } = {};

  setMockResponse(input: string, response: string) {
    this.mockResponses[input] = response;
  }

  protected async callLLM(prompt: string): Promise<string> {
    for (const [input, response] of Object.entries(this.mockResponses)) {
      if (prompt.includes(input)) {
        return response;
      }
    }
    throw new Error('No mock response found for prompt');
  }
}

describe('AddressParser', () => {
  let parser: MockAddressParser;

  beforeEach(() => {
    parser = new MockAddressParser(mockConfig);
  });

  describe('parseAddress', () => {
    const testCases = [
      {
        name: 'US address with apartment',
        input: '123 Main Street, Apt 4B, New York, NY 10001',
        mockResponse: `{
          "streetNumber": "123",
          "streetName": "Main Street",
          "addressLine1": "123 Main Street",
          "addressLine2": "Apt 4B",
          "city": "New York",
          "state": "NY",
          "zipCode": "10001",
          "country": "USA"
        }`,
        expected: {
          streetNumber: '123',
          streetName: 'Main Street',
          addressLine1: '123 Main Street',
          addressLine2: 'Apt 4B',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
          country: 'USA',
          fullAddress: '123 Main Street, Apt 4B, New York, NY 10001'
        }
      },
      {
        name: 'UK address',
        input: '42 Baker Street, London, NW1 6XE, United Kingdom',
        mockResponse: `{
          "addressLine1": "42 Baker Street",
          "city": "London",
          "zipCode": "NW1 6XE",
          "country": "United Kingdom"
        }`,
        expected: {
          addressLine1: '42 Baker Street',
          city: 'London',
          zipCode: 'NW1 6XE',
          country: 'United Kingdom',
          fullAddress: '42 Baker Street, London, NW1 6XE, United Kingdom'
        }
      },
      {
        name: 'German address',
        input: 'Musterstraße 123, 10115 Berlin, Deutschland',
        mockResponse: `{
          "addressLine1": "Musterstraße 123",
          "city": "Berlin",
          "zipCode": "10115",
          "country": "Deutschland"
        }`,
        expected: {
          addressLine1: 'Musterstraße 123',
          city: 'Berlin',
          zipCode: '10115',
          country: 'Deutschland',
          fullAddress: 'Musterstraße 123, 10115 Berlin, Deutschland'
        }
      },
      {
        name: 'Japanese address',
        input: '東京都渋谷区渋谷1-1-1',
        mockResponse: `{
          "addressLine1": "渋谷区渋谷1-1-1",
          "city": "渋谷区",
          "state": "東京都",
          "country": "Japan"
        }`,
        expected: {
          addressLine1: '渋谷区渋谷1-1-1',
          city: '渋谷区',
          state: '東京都',
          country: 'Japan',
          fullAddress: '東京都渋谷区渋谷1-1-1'
        }
      },
      {
        name: 'Canadian address',
        input: '123 Maple Ave, Toronto, ON M5V 3A8, Canada',
        mockResponse: `{
          "streetNumber": "123",
          "streetName": "Maple Ave",
          "addressLine1": "123 Maple Ave",
          "city": "Toronto",
          "state": "ON",
          "zipCode": "M5V 3A8",
          "country": "Canada"
        }`,
        expected: {
          streetNumber: '123',
          streetName: 'Maple Ave',
          addressLine1: '123 Maple Ave',
          city: 'Toronto',
          state: 'ON',
          zipCode: 'M5V 3A8',
          country: 'Canada',
          fullAddress: '123 Maple Ave, Toronto, ON M5V 3A8, Canada'
        }
      },
      {
        name: 'Minimal address',
        input: 'Paris, France',
        mockResponse: `{
          "city": "Paris",
          "country": "France"
        }`,
        expected: {
          city: 'Paris',
          country: 'France',
          fullAddress: 'Paris, France'
        }
      },
      {
        name: 'No address found',
        input: 'This is just random text',
        mockResponse: '{}',
        expected: null
      }
    ];

    testCases.forEach(({ name, input, mockResponse, expected }) => {
      it(`should parse ${name}`, async () => {
        parser.setMockResponse(input, mockResponse);

        const result = await parser.parseAddress(input);

        if (expected === null) {
          expect(result).toBeNull();
        } else {
          expect(result).toEqual(expected);
        }
      });
    });

    it('should handle JSON parsing errors gracefully', async () => {
      parser.setMockResponse('test', 'invalid json');

      const result = await parser.parseAddress('test');

      expect(result).toBeNull();
    });

    it('should handle API errors gracefully', async () => {
      // Don't set up any mock response to simulate API error
      const result = await parser.parseAddress('no mock response for this text');

      expect(result).toBeNull();
    });
  });

  describe('isAddressText', () => {
    const testCases = [
      {
        name: 'valid US address',
        input: '123 Main Street, New York, NY 10001',
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'valid UK address',
        input: '42 Baker Street, London, NW1 6XE',
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'city and country only',
        input: 'Tokyo, Japan',
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'just a ZIP code with context',
        input: 'ZIP: 90210, Beverly Hills',
        mockResponse: 'true',
        expected: true
      },
      {
        name: 'email address',
        input: 'user@example.com',
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'phone number',
        input: '+1 555 123 4567',
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'random text',
        input: 'Hello world this is random text',
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'single word',
        input: 'Hello',
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'person name',
        input: 'John Smith',
        mockResponse: 'false',
        expected: false
      },
      {
        name: 'URL',
        input: 'https://www.example.com',
        mockResponse: 'false',
        expected: false
      }
    ];

    testCases.forEach(({ name, input, mockResponse, expected }) => {
      it(`should detect ${name} correctly`, async () => {
        parser.setMockResponse(input, mockResponse);

        const result = await parser.isAddressText(input);

        expect(result).toBe(expected);
      });
    });

    it('should reject text that is too short', async () => {
      const result = await parser.isAddressText('short');
      expect(result).toBe(false);
    });

    it('should reject text that is too long', async () => {
      const longText = 'a'.repeat(501);
      const result = await parser.isAddressText(longText);
      expect(result).toBe(false);
    });

    it('should handle API errors gracefully', async () => {
      // Don't set up any mock response to simulate API error
      const result = await parser.isAddressText('unique text with no mock response');
      expect(result).toBe(false);
    });
  });

  describe('edge cases and robustness', () => {
    it('should handle responses with code blocks', async () => {
      const input = '123 Test St';
      parser.setMockResponse(input, '```json\n{"city": "Test City"}\n```');

      const result = await parser.parseAddress(input);

      expect(result).toEqual({
        city: 'Test City',
        fullAddress: input
      });
    });

    it('should handle responses with extra whitespace', async () => {
      const input = '123 Test St';
      parser.setMockResponse(input, '  \n  {"city": "Test City"}  \n  ');

      const result = await parser.parseAddress(input);

      expect(result).toEqual({
        city: 'Test City',
        fullAddress: input
      });
    });

    it('should preserve original text as fullAddress', async () => {
      const input = 'Original address text with typos';
      parser.setMockResponse(input, '{"city": "Corrected City"}');

      const result = await parser.parseAddress(input);

      expect(result?.fullAddress).toBe(input);
    });
  });
});