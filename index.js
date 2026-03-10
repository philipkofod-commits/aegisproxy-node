const http = require('http');
const https = require('https');

const VERSION = '0.1.0';
const DEFAULT_AEGIS_URL = 'https://api.aegisproxy.com';

const PROVIDER_MAP = {
    'openai.com': '/v1/openai',
    'anthropic.com': '/v1/anthropic',
    'googleapis.com': '/v1/google',
    'groq.com': '/v1/groq',
    'mistral.ai': '/v1/mistral',
    'together.xyz': '/v1/together',
    'cohere.com': '/v1/cohere',
    'perplexity.ai': '/v1/perplexity'
};

let _activeProviderMap = { ...PROVIDER_MAP };

function getProviderPath(hostname) {
    if (!hostname) return null;
    for (const [domain, path] of Object.entries(_activeProviderMap)) {
        if (hostname.endsWith(domain)) return path;
    }
    return null;
}

let isProtected = false;
const _originals = {
    httpsRequest: https.request,
    httpRequest: http.request,
    fetch: globalThis.fetch
};

/**
 * Initializes the Aegis SDK, globally monkey-patching HTTP(S) libraries and global fetch.
 * 
 * @param {Object} options - Configuration options
 * @param {string} options.aegisKey - Your AegisProxy API key. Falls back to process.env.AEGIS_API_KEY
 * @param {string} options.proxyUrl - Custom Aegis endpoint (e.g. for self-hosting).
 * @param {boolean} options.debug - Enable verbose logging.
 * @param {Object} options.extraProviders - Additional provider mappings, e.g. {"api.deepseek.com": "/v1/deepseek"}.
 */
function protect(config = {}) {
    if (isProtected) return;

    // Handle legacy signature protect(aegisKey, proxyUrl)
    let key, proxyUrl, debug;
    if (typeof config === 'string') {
        key = config;
        proxyUrl = arguments[1] || DEFAULT_AEGIS_URL;
        debug = false;
    } else {
        key = config.aegisKey || process.env.AEGIS_API_KEY;
        proxyUrl = config.proxyUrl || DEFAULT_AEGIS_URL;
        debug = !!config.debug;
        // Merge extra providers into the active map
        if (config.extraProviders && typeof config.extraProviders === 'object') {
            _activeProviderMap = { ...PROVIDER_MAP, ...config.extraProviders };
        }
    }

    if (!key) {
        throw new Error('Aegis API key is required. Pass it to protect() or set AEGIS_API_KEY environment variable.');
    }

    const _log = (msg) => {
        if (debug) console.log(`🛡️  [Aegis Debug] ${msg}`);
    };

    const parsedProxy = new URL(proxyUrl);

    // 1. Monkey-patch Node.js Native HTTPS
    https.request = function (...args) {
        let options = args[0];

        if (typeof options === 'string') {
            try {
                const parsed = new URL(options);
                options = {
                    protocol: parsed.protocol,
                    hostname: parsed.hostname,
                    path: parsed.pathname + parsed.search,
                    headers: args[1]?.headers || {}
                };
            } catch (e) {
                return _originals.httpsRequest.apply(this, args);
            }
        }

        const hostname = options.hostname || options.host;
        const providerPath = getProviderPath(hostname);

        if (providerPath) {
            _log(`Intercepting HTTPS request to ${hostname}`);
            // Reroute the request to Aegis
            options.hostname = parsedProxy.hostname;
            options.host = parsedProxy.host;
            options.port = parsedProxy.port || (parsedProxy.protocol === 'https:' ? 443 : 80);
            options.path = `${providerPath}${options.path}`;

            // Inject Aegis headers
            options.headers = options.headers || {};
            options.headers['x-aegis-key'] = key;
            options.headers['x-aegis-sdk'] = `node/${VERSION}`;
        }

        return _originals.httpsRequest.apply(this, args);
    };

    // 2. Monkey-patch Global Fetch (Node 18+)
    if (typeof globalThis.fetch === 'function') {
        globalThis.fetch = async function (resource, options = {}) {
            let urlObj;
            try {
                if (typeof resource === 'string') {
                    urlObj = new URL(resource);
                } else if (resource instanceof URL) {
                    urlObj = resource;
                } else if (resource instanceof Request) {
                    urlObj = new URL(resource.url);
                }
            } catch (e) {
                return _originals.fetch(resource, options);
            }

            const providerPath = urlObj ? getProviderPath(urlObj.hostname) : null;

            if (providerPath) {
                _log(`Intercepting fetch call to ${urlObj.hostname}`);
                const newUrlStr = `${proxyUrl.replace(/\/$/, '')}${providerPath}${urlObj.pathname}${urlObj.search}`;

                const headers = new Headers(options.headers || (resource instanceof Request ? resource.headers : {}));
                headers.set('x-aegis-key', key);
                headers.set('x-aegis-sdk', `node/${VERSION}`);

                const newOptions = { ...options, headers };

                if (resource instanceof Request) {
                    const newRequest = new Request(newUrlStr, {
                        ...newOptions,
                        body: resource.body,
                        method: resource.method
                    });
                    return _originals.fetch(newRequest);
                } else {
                    return _originals.fetch(newUrlStr, newOptions);
                }
            }

            return _originals.fetch(resource, options);
        };
    }

    isProtected = true;
    console.log('🛡️  AegisProxy activated: Global network hooks installed.');
}

module.exports = {
    protect
};

