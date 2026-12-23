# URL Detector

![Lifecycle Incubating](https://img.shields.io/badge/Lifecycle-Incubating-yellow)
[![npm](https://img.shields.io/npm/v/@morgan-stanley/url-detector)](https://www.npmjs.com/package/@morgan-stanley/url-detector)
[![CI](https://github.com/morganstanley/url-detector/actions/workflows/continuous-integration.yml/badge.svg)](https://github.com/morganstanley/url-detector/actions/workflows/continuous-integration.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/morganstanley/url-detector/badge)](https://securityscorecards.dev/viewer/?uri=github.com/morganstanley/url-detector)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

A URL detection tool that scans files using Tree-sitter parsers for accurate URL discovery across 20+ programming languages. Instead of simple regex matching, this tool performs AST (Abstract Syntax Tree) parsing to precisely locate URLs in strings, comments, and other appropriate contexts.

## The SBOM Gap

Software Bill of Materials (SBOM) generation has become critical for security and compliance, but traditional SBOM tools miss a significant category of external dependencies: URLs embedded directly in source code.

Modern package managers and dependency scanners excel at tracking managed dependencies (npm packages, Maven artifacts, etc.), but they can't detect legacy patterns like:

```html
<script src="https://cdn.jsdelivr.net/npm/lodash@4.17.21/lodash.min.js"></script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto">
```

```javascript
const API_ENDPOINT = "https://api.thirdparty.com/v1";
fetch("https://analytics.example.com/track", { ... });
```

These URLs represent real external dependencies that can impact security, availability, and compliance - but they won't appear in any SBOM generated from package metadata. URL Detector fills this gap by providing comprehensive URL inventory that complements traditional dependency tracking tools.

## Features

- **🌐 Common Language Support**: JavaScript, TypeScript, Java, C/C++, C#, HTML, CSS, Python, PHP, Ruby, Go, Scala, JSON, XML, TOML, Bash, Kotlin, and more
- **🌳 AST-Based Parsing**: Uses Tree-sitter for accurate tokenization and context-aware URL detection
- **🚀 High Performance**: Concurrent file processing with configurable concurrency limits
- **📊 Multiple Output Formats**: Table, JSON, CSV, CycloneDX, and SARIF for code scanning
- **🎯 Advanced Filtering**: Domain allowlists/blocklists with wildcard support, protocol filtering, and regex fallback
- **📍 Precise Location Tracking**: Line numbers, columns, and character positions for each URL
- **🔍 Context Detection**: Finds URLs in string literals, comments, and appropriate language constructs
- **🛡️ False Positive Filtering**: Automatically excludes common schema patterns (//W3C//DTD, //EN, etc.)
- **⚙️ Highly Configurable**: Extensive CLI options and programmatic API
- **📦 Zero Config**: Easy setup without complex configuration

## Installation

**Requires Node.js 22.12.0 or later.**

To suppress warnings from tree-sitter transitive dependencies, all these commands can be run optionally with --loglevel=error flag.

### Global Installation (Recommended)

```bash
npm install -g @morgan-stanley/url-detector
```

### Local Installation

```bash
npm install @morgan-stanley/url-detector
```

### NPX Usage (No Installation)

```bash
npx @morgan-stanley/url-detector --scan "src/**/*.js" --format table
```

## Quick Start

### Command Line Interface

```bash
# Scan all files in current directory
url-detector

# Scan specific files/patterns
url-detector --scan "src/**/*.{js,ts}" --format table

# Exclude directories and ignore domains
url-detector --scan "**/*" --exclude "**/node_modules" --ignore-domains "*example.com"

# Export results to CSV
url-detector --scan "src/**/*" --format csv --output urls.csv

# Run in CI/CD (fail if URLs found)
url-detector --scan "**/*.js" --fail-on-error --results-only
```

### Programmatic Usage

```typescript
import { URLDetector, LanguageManager } from '@morgan-stanley/url-detector';

// Basic usage
const detector = new URLDetector();
const sourceCode = `
const apiUrl = "https://api.example.com/v1/users";
// Documentation: https://docs.example.com
`;

const urls = await detector.detectURLs(sourceCode, 'javascript', 'app.js');
console.log(urls);

// Advanced usage with custom options
const detector = new URLDetector({
    includeComments: true,
    ignoreDomains: ['*.example.com', 'localhost'],
    protocol: ['https'],
    unique: true,
    logger: new ConsoleLogger()
});

// Custom language configurations
const customLanguageManager = new LanguageManager(undefined, [
    { name: 'mylang', module: 'tree-sitter-mylang', extensions: ['.ml'] }
]);
```

## CLI Options

| Option | Description | Default |
|--------|-------------|---------|
| `-s, --scan <patterns...>` | Glob patterns for files to scan | `["**/*"]` |
| `-e, --exclude <patterns...>` | Glob patterns for files to exclude | `[]` |
| `-i, --ignore-domains <domains...>` | Additional domains to ignore (supports wildcards, always includes `www.w3.org`) | `[]` |
| `--include-comments` | Also scan commented-out lines for URLs | `false` |
| `--include-non-fqdn` | Include non-fully qualified domain names like "localhost" | `false` |
| `-f, --format <format>` | Output format: `table`, `json`, `csv`, `cyclonedx`, or `sarif` | `"table"` |
| `-o, --output <file>` | Output file path (stdout if not specified) | `null` |
| `-q, --quiet` | Run in quiet mode with no console output | `false` |
| `--results-only` | Show only results, suppressing progress and info messages | `false` |
| `--fail-on-error` | Exit with non-zero code if any URLs are found | `false` |
| `--concurrency <number>` | Maximum number of files to scan concurrently | `10` |
| `--scan-file <file>` | File containing glob patterns to scan (one per line) | `null` |
| `--exclude-file <file>` | File containing glob patterns to exclude (one per line) | `null` |
| `--config <path>` | Path to a configuration file (JSON). If omitted, discovered automatically as `.url-detector.json` or `.url-detectorrc` | `null` |
| `--stdin-language <language>` | Language for stdin input (e.g., `javascript`). When set, reads content from stdin instead of scanning files | `null` |
| `--ignore-domains-file <file>` | File containing domain patterns to ignore (one per line; `#` starts a comment, either on its own line or after the pattern) | `null` |

## Configuration file

You can keep your settings in a configuration file instead of repeating them on the command line. The tool
looks for a file named `.url-detector.json` or `.url-detectorrc`, starting in the current directory and walking
up to the filesystem root, and uses the first one it finds. You can also point directly at a file with
`--config <path>`.

The configuration file is a JSON object whose keys are the same options used on the command line:

```json
{
    "scan": ["**/*.{js,ts}"],
    "exclude": ["node_modules", "dist"],
    "ignoreDomains": ["example.com", "*.internal"],
    "format": "json",
    "failOnError": true,
    "concurrency": 5
}
```

Options can be set in three places, and they apply in this order of precedence (later wins):

1. Built-in defaults
2. The configuration file
3. Command-line flags

So a flag you pass on the command line always overrides the same key from the configuration file, and the
configuration file overrides the built-in default. Keys the tool does not recognize are reported as a warning and
ignored, which keeps configuration files forward-compatible. Values with the wrong type are an error, because
silently accepting them would change what gets detected.

For now the configuration file must be JSON. Support for other formats (such as YAML) is a possible follow-up.

## Supported Languages

| Language | Extensions | Tree-sitter Parser |
|----------|------------|-------------------|
| JavaScript | `.js`, `.mjs` | [`tree-sitter-javascript`](https://npmjs.com/package/tree-sitter-javascript) |
| TypeScript | `.ts`, `.tsx` | [`tree-sitter-typescript`](https://npmjs.com/package/tree-sitter-typescript) |
| Java | `.java` | [`tree-sitter-java`](https://npmjs.com/package/tree-sitter-java) |
| C | `.c`, `.h` | [`tree-sitter-c`](https://npmjs.com/package/tree-sitter-c) |
| C++ | `.cpp`, `.cc`, `.cxx`, `.hpp`, `.hh`, `.hxx` | [`tree-sitter-cpp`](https://npmjs.com/package/tree-sitter-cpp) |
| C# | `.cs` | [`tree-sitter-c-sharp`](https://npmjs.com/package/tree-sitter-c-sharp) |
| Python | `.py`, `.pyw` | [`tree-sitter-python`](https://npmjs.com/package/tree-sitter-python) |
| PHP | `.php`, `.phtml` | [`tree-sitter-php`](https://npmjs.com/package/tree-sitter-php) |
| Ruby | `.rb`, `.rake`, `.gemspec` | [`tree-sitter-ruby`](https://npmjs.com/package/tree-sitter-ruby) |
| Go | `.go` | [`tree-sitter-go`](https://npmjs.com/package/tree-sitter-go) |
| Kotlin | `.kt`, `.kts` | [`@tree-sitter-grammars/tree-sitter-kotlin`](https://npmjs.com/package/@tree-sitter-grammars/tree-sitter-kotlin) |
| Scala | `.scala`, `.sc` | [`tree-sitter-scala`](https://npmjs.com/package/tree-sitter-scala) |
| HTML | `.html`, `.htm` | [`tree-sitter-html`](https://npmjs.com/package/tree-sitter-html) |
| CSS | `.css` | [`tree-sitter-css`](https://npmjs.com/package/tree-sitter-css) |
| JSON | `.json`, `.jsonc` | [`tree-sitter-json`](https://npmjs.com/package/tree-sitter-json) |
| XML | `.xml`, `.xsd`, `.xsl`, `.xslt` | [`@tree-sitter-grammars/tree-sitter-xml`](https://npmjs.com/package/@tree-sitter-grammars/tree-sitter-xml) |
| TOML | `.toml` | [`@tree-sitter-grammars/tree-sitter-toml`](https://npmjs.com/package/@tree-sitter-grammars/tree-sitter-toml) |
| Bash | `.sh`, `.bash`, `.zsh`, `.fish` | [`tree-sitter-bash`](https://npmjs.com/package/tree-sitter-bash) |
| YAML | `.yaml`, `.yml` | [`@tree-sitter-grammars/tree-sitter-yaml`](https://npmjs.com/package/@tree-sitter-grammars/tree-sitter-yaml) |

> **Note**: For unsupported file types, the tool automatically falls back to regex-based detection.

## Examples

### Basic File Scanning

```bash
# Scan all JavaScript and TypeScript files
url-detector --scan "**/*.{js,ts}" --format table

# Scan source code only, exclude build artifacts
url-detector --scan "src/**/*" --exclude "build/**" "dist/**" "**/node_modules"
```

### Scanning from stdin (piped content)

Pass `--stdin-language` to read content from stdin instead of scanning files. This is handy for
ad-hoc checks, pipelines, and scanning output like a git diff:

```bash
# Pipe content and specify its language
echo 'const url = "https://example.com/api"' | url-detector --stdin-language javascript

# Scan a git diff for URLs (unsupported languages fall back to regex detection)
git diff | url-detector --stdin-language diff --format json
```

### Domain Filtering

The tool automatically ignores common non-meaningful domains found in code (like `www.w3.org` in XML namespaces). You can add additional domains to ignore:

```bash
# Ignore all example.com subdomains
url-detector --ignore-domains "*.example.com"

# Ignore multiple domain patterns
url-detector --ignore-domains "*.example.com" "localhost" "*.local"

# Ignore domains listed in a file (one pattern per line; # comments are skipped)
url-detector --ignore-domains-file ignored-domains.txt
```

### Output Formats

```bash
# Table output (default)
url-detector --scan "src/**/*" --format table

# JSON output for programmatic processing
url-detector --scan "src/**/*" --format json --output results.json

# CSV output for spreadsheet analysis
url-detector --scan "src/**/*" --format csv --output urls.csv

# SARIF 2.1.0 output for GitHub code scanning (run from the repository root)
url-detector --scan "src/**/*" --format sarif --output scan-results.sarif
```

SARIF reports each URL occurrence with its file, line, and column. Scans with no findings produce an empty SARIF report so GitHub can close alerts from earlier scans.

### CI/CD Integration

```bash
# Fail build if any URLs are found
url-detector --scan "**/*" --exclude "**/node_modules" --fail-on-error

# Quiet mode for CI logs
url-detector --scan "src/**/*" --quiet --format json --output scan-results.json

# Results-only mode (no progress messages)
url-detector --scan "**/*" --results-only --format table
```

## API Reference

### URLDetector Class

```typescript
class URLDetector {
    constructor(options?: DetectorOptionsConfig, logger?: Logger);
    detectURLs(sourceCode: string, language: string, filePath?: string): Promise<URLMatch[]>;
    process(): Promise<FileResult[]>;
}
```

### DetectorOptionsConfig Interface

```typescript
interface DetectorOptionsConfig {
    // File scanning options
    scan?: string[];                  // Glob patterns for files to scan (default: ["**/*"])
    exclude?: string[];               // Glob patterns to exclude (default: [])
    
    // Filtering options
    ignoreDomains?: string[];         // Additional domains to ignore (default: [], always includes `www.w3.org`)
    includeComments?: boolean;        // Include URLs from comments (default: false)
    includeNonFqdn?: boolean;         // Include non-FQDN domains like "localhost" (default: false)
    
    // Output options  
    format?: 'table' | 'json' | 'csv' | 'cyclonedx' | 'sarif'; // Output format (default: "table")
    output?: string | null;           // Output file path (default: null)
    
    // Control options
    resultsOnly?: boolean;            // Results only mode (default: false)
    failOnError?: boolean;            // Exit with error if URLs found (default: false)
    
    // Performance options
    concurrency?: number;             // Max concurrent files (default: 10)
    
    // Advanced options (programmatic only)
    fallbackRegex?: boolean;          // Use regex fallback when tree-sitter fails (default: true)
    context?: number;                 // Lines of context to include (default: 0)
    maxDepth?: number;                // Max directory depth (default: Infinity)
    quiet?: boolean;                  // Suppress informational output (default: false)
}
```

### URLMatch Structure

```typescript
interface URLMatch {
    url: string;                      // The detected URL
    start: number;                    // Start character position
    end: number;                      // End character position
    line: number;                     // Line number (1-based)
    column: number;                   // Column number (1-based)
    sourceType: 'string' | 'comment' | 'unknown';  // Context type
    context?: string[];               // Surrounding lines (if requested)
}
```

### Language Customization

```typescript
import { LanguageManager, LanguageConfig } from '@morgan-stanley/url-detector';

// Add custom language support
const customLanguages: LanguageConfig[] = [
    {
        name: 'mylang',
        module: 'tree-sitter-mylang',
        extensions: ['.ml', '.mylang'],
        filenames: ['Mylangfile'] 
    }
];

const languageManager = new LanguageManager(undefined, customLanguages);
```

`module` must be the package name of an installed Tree-sitter grammar, following the
standard naming convention: an unscoped `tree-sitter-<name>` package, or a scoped
`@<scope>/tree-sitter-<name>` package (e.g. `@tree-sitter-grammars/tree-sitter-toml`).
`LanguageManager` validates `module` against this convention before loading it; any
other value (a file path, a non-grammar package name, etc.) is skipped with a warning
instead of being loaded.

## How It Works

1. **Language Detection**: Automatically detects programming language from file extension or filename
2. **AST Parsing**: Uses Tree-sitter to parse source code into an Abstract Syntax Tree
3. **Node Traversal**: Recursively walks through AST to find string literals and comment nodes
4. **URL Extraction**: Applies URL regex patterns to content of relevant nodes
5. **Context Analysis**: Determines if URLs are in strings, comments, or other contexts
6. **Filtering**: Applies domain filters and other criteria
7. **Position Tracking**: Calculates precise line/column positions for each URL
8. **Fallback Support**: Falls back to regex scanning for unsupported languages

## Performance

- **Concurrent Processing**: Processes multiple files simultaneously (configurable concurrency)
- **Memory Efficient**: Streams large files and processes incrementally
- **Fast Parsing**: Tree-sitter provides high-performance parsing
- **Smart Caching**: Reuses parser instances where possible

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run with coverage
npm run test:coverage
```

## Development

### Project Structure

```text
src/
├── index.ts              # Main library entry point
├── cli.ts               # Command-line interface
├── urlDetector.ts       # Core URL detection logic
├── languageManager.ts   # Language/parser management
├── urlFilter.ts         # URL filtering and validation
├── outputFormatter.ts   # Output formatting (table, JSON, CSV, CycloneDX, SARIF)
├── options.ts          # Configuration options
└── logger.ts           # Logging interfaces

tests/
├── urlDetector.test.ts
├── languageManager.test.ts
└── integration.test.ts
```

### Local Development Setup

```bash
# Clone the repository
git clone https://github.com/morgan-stanley/url-detector.git
cd url-detector

# Install dependencies
npm install
```

### Building

```bash
# Build TypeScript to JavaScript
npm run build

# Build and watch for changes
npm run dev

# Clean build artifacts
npm run clean
```

### Linting

```bash
# Check code style
npm run lint

# Fix auto-fixable issues
npm run lint:fix
```

### Creating Self-Contained Executables

The project supports creating standalone single-file executables for distribution using [Bun](https://bun.sh)'s `bun build --compile`:

```bash
# Create executables for all platforms
npm run build:exe:all

# Create platform-specific executables
npm run build:exe:linux    # Creates url-detector-linux
npm run build:exe:macos    # Creates url-detector-macos
npm run build:exe:win      # Creates url-detector-win.exe
```

Each binary is a self-contained executable that bundles:
- The compiled TypeScript code
- The Bun runtime
- Only the Tree-sitter native prebuilds for the target platform

**Note**: You need [Bun](https://bun.sh) installed (`bun --version`). The build compiles directly from `src/`, so a separate `npm run build` step is not required.

The release workflow publishes artifacts for release tags on commits in `main`'s history. Each executable includes a CycloneDX SBOM that records its target, SHA-256, Bun runtime, and npm dependencies. A shared `SHA256SUMS` file covers all executables and their SBOMs.

`npm run bump:version` accepts an npm version increment or an exact version. It updates the package, lockfile, Action image tag, and current README examples, then leaves the changes unstaged for review.

```bash
npm run bump:version -- prerelease --preid beta
npm run bump:version -- prerelease --preid rc
npm run bump:version -- 0.1.0
```

## GitHub Action

The release workflow builds the standalone Linux x64 CLI from the tagged source and copies it into a prebuilt image. The Action pulls the matching image from GitHub Container Registry. The published image has an image SBOM and includes the executable’s CycloneDX SBOM at `/usr/share/doc/url-detector/sbom.cdx.json`.

```yaml
name: URL Detection Scan

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  scan-code:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: Checkout code
        uses: actions/checkout@v7

      - name: Run URL Detector
        uses: morganstanley/url-detector@v0.1.0-beta.7
        with:
          scan-patterns: "src/**/*"
          exclude-patterns: "node_modules/**"
          format: "json"
          output-file: "scan-results.json"
          fail-on-error: true
```

Pin the Action ref to select the CLI release. Set `with.version` to install an explicit version or dist-tag of `@morgan-stanley/url-detector` from npm at runtime. Set `NPM_CONFIG_REGISTRY` in the Action step's `env` if that install uses an npm mirror. [npm package](https://www.npmjs.com/package/@morgan-stanley/url-detector)

For the first release, make the GHCR package public so other repositories can pull the image. The Action test workflow builds the candidate image from its checkout so it can run before publication.

### Upload findings to GitHub code scanning

On pushes to `main`, this workflow uploads URL findings to the repository's **Security → Code scanning** page. See [GitHub's code scanning availability requirements](https://docs.github.com/en/code-security/code-scanning/introduction-to-code-scanning/about-code-scanning).

```yaml
name: URL code scanning

on:
  push:
    branches: [ main ]

jobs:
  scan-urls:
    runs-on: ubuntu-latest
    permissions:
      actions: read
      contents: read
      security-events: write
    steps:
      - name: Checkout code
        uses: actions/checkout@v7

      - name: Generate SARIF report
        uses: morganstanley/url-detector@v0.1.0-beta.7
        with:
          scan-patterns: "src/**/*"
          format: sarif
          output-file: scan-results.sarif

      # Uncomment to save a downloadable copy of the report with the workflow run.
      # - name: Save the SARIF report
      #   uses: actions/upload-artifact@v7
      #   with:
      #     name: url-detector-sarif
      #     path: scan-results.sarif
      #     retention-days: 5
      #     if-no-files-found: error

      - name: Upload SARIF report
        uses: github/codeql-action/upload-sarif@v4
        with:
          sarif_file: scan-results.sarif
          category: url-detector
```

### Action Inputs

| Input | Description | Default |
|--------|-------------|---------|
| `version` | Optional npm version or dist-tag of `@morgan-stanley/url-detector` to install at runtime | Bundled CLI |
| `scan-patterns` | Glob patterns for files to scan (space-separated) | `**/*` |
| `exclude-patterns` | Glob patterns for files to exclude (space-separated) | `''` |
| `scan-file` | File containing glob patterns to scan (one per line) | `''` |
| `exclude-file` | File containing glob patterns to exclude (one per line) | `''` |
| `ignore-domains` | Domains to ignore (space-separated, supports wildcards) | `''` |
| `include-comments` | Also scan commented-out lines for URLs | `false` |
| `include-non-fqdn` | Include non-fully qualified domain names like "localhost" | `false` |
| `format` | Output format: `table`, `json`, `csv`, or `sarif` | `table` |
| `output-file` | Output file path | `''` |
| `fail-on-error` | Exit with non-zero code if any URLs are found | `false` |
| `concurrency` | Maximum number of files to scan concurrently | `10` |
| `results-only` | Show only results, suppressing progress and info messages | `false` |
| `quiet` | Run in quiet mode with no console output | `false` |

## License

Apache License 2.0 - see [LICENSE](LICENSE) file for details.
