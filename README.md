# Address AutoFill Chrome Extension

An AI-powered Chrome extension that automatically detects address forms and fills them using parsed clipboard content. Works across different languages, formats, and locales using Large Language Models (LLMs).

## Features

- **Smart Address Detection**: Uses LLM to identify address text in clipboard regardless of format or language
- **Universal Form Mapping**: AI identifies and maps form fields to address components across different websites
- **One-Click Auto-Fill**: Shows a convenient "Fill Address" button when both address forms and clipboard address are detected
- **Multi-Language Support**: Works with addresses in various languages and formats
- **Privacy-First**: Processes addresses securely through configured API

## Installation

### For Development

1. Clone this repository:
   ```bash
   git clone <repository-url>
   cd address-autofill-extension
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the extension:
   ```bash
   npm run build
   ```

4. Load the extension in Chrome:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the project directory

### For Production

1. Download the latest release from the releases page
2. Extract the ZIP file
3. Load the extension in Chrome as described above

## Setup

1. Click the extension icon in Chrome toolbar
2. Configure your LLM provider:
   - **Provider**: Currently supports OpenAI (Anthropic coming soon)
   - **API Key**: Enter your OpenAI API key
   - **Model**: Choose from GPT-3.5 Turbo, GPT-4, or GPT-4 Turbo

3. Configure extension behavior:
   - **Enable extension**: Toggle extension on/off
   - **Auto-detect address forms**: Automatically scan pages for address forms
   - **Show auto-fill icon**: Display the fill button when conditions are met

## Usage

1. Copy an address to your clipboard (from any source)
2. Navigate to a page with an address form
3. When both conditions are met, a blue "Fill Address" button appears
4. Click the button to auto-fill all detected address fields

### Supported Address Formats

The extension works with various address formats:

- **US**: `123 Main Street, Apt 4B, New York, NY 10001`
- **UK**: `42 Baker Street, London, NW1 6XE, United Kingdom`
- **International**: `Musterstraße 123, 10115 Berlin, Deutschland`
- **Asian**: `東京都渋谷区渋谷1-1-1`
- **Minimal**: `Paris, France`

### Supported Form Fields

The AI can identify and map various field types:

- Street number and name (separate or combined)
- Address line 1 and 2
- City/locality
- State/province/region
- ZIP/postal code
- Country
- Apartment/suite/unit numbers

## Development

### Architecture

```
src/
├── background/     # Service worker for clipboard monitoring and LLM calls
├── content/        # Content script for DOM interaction and UI
├── popup/          # Extension settings popup
├── llm/           # LLM integration modules
└── utils/         # Shared types and utilities
```

### Key Components

1. **AddressParser** (`src/llm/addressParser.ts`)
   - Detects if text contains address information
   - Parses address text into structured components

2. **DOMMapper** (`src/llm/domMapper.ts`)
   - Identifies address forms in web pages
   - Maps form fields to address components

3. **Content Script** (`src/content/index.ts`)
   - Monitors DOM for address forms
   - Shows auto-fill UI and handles user interactions

4. **Background Service** (`src/background/index.ts`)
   - Monitors clipboard for address content
   - Handles LLM API calls and settings storage

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run type checking
npm run typecheck
```

### Building

```bash
# Development build with watch mode
npm run dev

# Production build
npm run build
```

## API Requirements

### OpenAI

- Sign up at [OpenAI](https://openai.com)
- Generate an API key from your dashboard
- The extension uses GPT models for address parsing and DOM analysis

### Privacy & Security

- API keys are stored locally in Chrome's sync storage
- Address text is sent to configured LLM provider for parsing
- No address data is stored permanently by the extension
- All network requests are made over HTTPS

## Testing & Evaluation

The extension includes comprehensive test suites:

### Address Parser Tests (`tests/addressParser.test.ts`)
- Tests parsing of addresses in multiple languages and formats
- Validates detection of address vs non-address text
- Handles edge cases and malformed responses

### DOM Mapper Tests (`tests/domMapper.test.ts`)
- Tests identification of various address form types
- Validates field mapping across different website patterns
- Tests robustness with different HTML structures

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes with tests
4. Ensure all tests pass: `npm test`
5. Build successfully: `npm run build`
6. Submit a pull request

## License

MIT License - see LICENSE file for details

## Troubleshooting

### Common Issues

1. **Extension not working**
   - Ensure you have configured a valid API key
   - Check that the extension is enabled in settings
   - Verify the website allows content scripts

2. **Address not detected**
   - Try copying the address again
   - Ensure the text contains clear address information
   - Check that auto-detect is enabled

3. **Fields not filled correctly**
   - The AI may need better field mapping for specific sites
   - Try manually adjusting filled values
   - Report issues with specific website patterns

### Debug Mode

Open Chrome DevTools and check:
- Console logs for error messages
- Network tab for API call failures
- Extension popup for configuration issues

### Reporting Issues

Please report issues with:
- Website URL where the issue occurred
- Address text that failed to parse
- Screenshot of the form that wasn't detected
- Browser console logs if available