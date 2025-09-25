# Address AutoFill Extension - LLM Evaluation Tests

This document describes the comprehensive evaluation test suite for the Address AutoFill Chrome extension's two core LLM-powered components.

## Overview

The evaluation tests make actual API calls to OpenAI GPT-5 and Claude Sonnet 4/Opus 4.1 models to thoroughly test:

1. **AddressParser** - Address detection and parsing from text
2. **DOMMapper** - DOM field identification and mapping for address forms

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure API Keys

Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Edit the `.env` file and add your API keys:

```env
OPENAI_API_KEY=your_openai_api_key_here
CLAUDE_API_KEY=your_claude_api_key_here
```

### 3. Run Evaluation Tests

```bash
# Run all evaluation tests (requires API keys)
npm run test:eval

# Run regular unit tests (mocked, no API keys needed)
npm test
```

## Test Structure

### AddressParser Evaluation Tests (`tests/addressParser.eval.test.ts`)

#### Test Cases Coverage:

**Address Parsing Tests:**
- US addresses (with/without apartments)
- UK addresses (postcodes, flats)
- International addresses (German, Japanese, Canadian, Brazilian)
- Complex address formats with various delimiters

**Address Detection Tests:**
- Positive cases: Street addresses, P.O. boxes, international formats
- Negative cases: Random text, emails, phone numbers, order numbers

**Cross-Model Consistency:**
- GPT-5 vs Claude Sonnet 4 output comparison
- Consistency verification for core address components

**Performance Benchmarks:**
- API response time measurements
- Timeout verification (< 10 seconds)

#### Models Tested:
- OpenAI GPT-5
- Claude Sonnet 4 (claude-sonnet-4-20250514)
- Claude Opus 4.1 (claude-opus-4.1)

### DOMMapper Evaluation Tests (`tests/domMapper.eval.test.ts`)

#### Test Cases Coverage:

**Form Mapping Tests:**
- US E-commerce checkout forms
- UK shipping forms with postcodes
- Split address field forms (separate street number/name)
- International multi-country forms
- Single full address field forms

**Form Detection Tests:**
- Address forms vs non-address forms
- Business registration forms with multiple address sections
- Contact forms without addresses
- Login/registration hybrid forms

**Complex Scenarios:**
- Multiple address sections (business + mailing)
- Mixed form fields (address + payment)
- Dynamic field visibility

**Edge Cases:**
- Empty forms
- Forms with no address fields
- Hidden/invisible fields

#### Expected Outputs:

Each test case defines expected `AddressFieldType` mappings:
- `ADDRESS_LINE_1` / `ADDRESS_LINE_2`
- `STREET_NUMBER` / `STREET_NAME`
- `CITY` / `STATE` / `ZIP_CODE`
- `COUNTRY` / `FULL_ADDRESS`

## Evaluation Metrics

### Success Criteria:

1. **Accuracy**: Core address components correctly identified (>90%)
2. **Consistency**: Cross-model agreement on standard formats (>80%)
3. **Performance**: API response times under reasonable limits
4. **Coverage**: Support for international address formats

### Test Output:

The evaluation tests provide:
- Pass/fail status for each test case
- Confidence scores for field mappings
- Performance timing data
- Cross-model comparison results
- Detailed error logs for debugging

## Running Individual Test Suites

```bash
# Only AddressParser evaluation
jest tests/addressParser.eval.test.ts --testTimeout=60000

# Only DOMMapper evaluation
jest tests/domMapper.eval.test.ts --testTimeout=60000

# Specific test patterns
jest tests/*.eval.test.ts --testNamePattern="GPT-5"
jest tests/*.eval.test.ts --testNamePattern="Claude"
```

## API Key Requirements

### OpenAI API Key
- Required for GPT-5 testing
- Must have access to GPT-5 model
- Set as `OPENAI_API_KEY` in `.env`

### Anthropic API Key
- Required for Claude testing
- Must have access to Claude Sonnet 4 and Opus 4.1
- Set as `CLAUDE_API_KEY` in `.env`

**Note:** If API keys are missing, the relevant tests will be skipped with a warning message.

## Cost Considerations

The evaluation tests make real API calls which incur costs:

- **GPT-5**: ~500-800 tokens per test (varies by model pricing)
- **Claude Sonnet 4/Opus 4.1**: ~500-800 tokens per test

Total test suite: ~50-70 API calls across all models

Estimated cost: $2-5 per full evaluation run (depends on current API pricing)

## Troubleshooting

### Common Issues:

1. **API Key Errors**: Verify keys are correct and have model access
2. **Rate Limiting**: Add delays between tests if needed
3. **Timeout Errors**: Increase `--testTimeout` if needed
4. **Model Availability**: Ensure GPT-5 and Claude 4 models are accessible

### Debug Mode:

```bash
# Run with verbose output
npm run test:eval -- --verbose

# Run single test file
jest tests/addressParser.eval.test.ts --testTimeout=60000 --verbose
```

## Integration with CI/CD

For automated testing:
1. Store API keys as encrypted secrets
2. Run evaluation tests on release branches
3. Set up performance regression detection
4. Configure test result reporting

Example GitHub Actions configuration available in `.github/workflows/eval.yml`.