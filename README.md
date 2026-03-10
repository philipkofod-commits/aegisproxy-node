# AegisProxy Node.js SDK 🛡️

The official Node.js SDK for [AegisProxy](https://aegisproxy.com), the zero-trust firewall for autonomous agents.

## Installation

```bash
npm install aegis-proxy
```

## Quick Start

Initialize Aegis at the very beginning of your application. It globally patches `https` and `fetch` to ensure all LLM traffic is secured.

```javascript
const aegis = require('aegis-proxy');
aegis.protect();

// Now use any LLM SDK (OpenAI, Anthropic, etc.)
const { OpenAI } = require('openai');
const client = new OpenAI();

// This call is automatically routed through AegisProxy
const chat = await client.chat.completions.create({...});
```

## Features

- **Global Interception**: Automatically patches Node.js `https.request` and global `fetch`.
- **Drop-in Compatible**: Works seamlessly with official SDKs from OpenAI, Anthropic, and LangChain.
- **Secure by Default**: Reads `AEGIS_API_KEY` from your environment.

## Supported Providers (built-in)

The following providers are intercepted automatically — no configuration needed:

- **OpenAI** (`api.openai.com`)
- **Anthropic** (`api.anthropic.com`)
- **Google Gemini** (`generativelanguage.googleapis.com`)
- **Groq** (`api.groq.com`)
- **Mistral** (`api.mistral.ai`)
- **Together AI** (`api.together.xyz`)
- **Cohere** (`api.cohere.com`)
- **Perplexity** (`api.perplexity.ai`)

## Advanced Configuration

```javascript
aegis.protect({
    aegisKey: 'your_api_key',
    proxyUrl: 'https://api.aegisproxy.com',
    debug: true, // See interception logs in console
    extraProviders: { // Add providers not yet in the default list
        'api.deepseek.com': '/v1/deepseek'
    }
});
```

## Security Capabilities

Aegis handles the full spectrum of Agentic Security:

- **Prompt Injection Defense**: Blocks malicious system-instruction overrides and indirect injections.
- **RBAC & Privilege Control**: Enforces strict boundaries on what tools and actions an agent can execute.
- **Semantic Loop Detection**: Detects and halts unproductive logic loops that waste tokens and resources.
- **SSRF Protection**: Prevents agents from accessing internal network metadata or local resources.
- **PII Redaction (DLP)**: Automatically identifies and masks sensitive data in both input and output.
- **Supply Chain Firewall**: Validates package installs (npm/pip) against our reputation registry to prevent slopsquatting.

## License

MIT
