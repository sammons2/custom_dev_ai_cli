# Custom Dev AI CLI

A minimal, extensible AI-powered developer assistant CLI built with [Mastra.ai](https://mastra.ai) and Node.js 24.

## Features

- **Interactive Chat**: Multi-turn conversations with an AI assistant
- **File Operations**: Built-in tools to read and write files (supports text and binary)
- **Session Management**: Save and restore conversations with SQLite
- **Context Injection**: Auto-load context files from configuration directory
- **Dynamic Tool Loading**: Write custom tools in TypeScript, loaded at runtime
- **Fully Configurable**: Easy to fork and customize with configurable app name
- **Local LLM Support**: Works with local LLM servers (compatible with OpenAI API)
- **Node 24 Built-ins**: Uses `node:sqlite`, `node:readline/promises`, and `util.parseArgs`

## Installation

### From npm (once published)

```bash
npm install -g @sammons/custom-dev-ai-cli
```

### From source

```bash
git clone <repository-url>
cd custom_dev_ai_cli
pnpm install
pnpm build
pnpm link --global
```

## Requirements

- Node.js >= 24.0.0 (for `node:sqlite` support)
- A local LLM server compatible with OpenAI API (e.g., LocalAI, Ollama, LM Studio)

## Quick Start

1. **Configure your LLM**

Create `~/.custom_dev_ai_cli/.env`:

```env
LLM_BASE_URL=http://<your-vllm-instance>/v1
LLM_MODEL=open-ai/gpt-oss-20b
LLM_API_KEY=not-needed
```

2. **Run the CLI**

```bash
custom-dev-ai-cli
```

3. **Start chatting!**

```
Welcome to custom_dev_ai_cli!
Type /help for available commands, /exit to quit

> Hello! Can you help me with my code?
```

## Configuration

### Configuration Directory

All user configuration lives in `~/.custom_dev_ai_cli/`:

```
~/.custom_dev_ai_cli/
├── .env                   # LLM configuration
├── sessions.db            # Saved conversations
├── context/               # Auto-injected context files
│   └── project-docs.md
├── tools/                 # Custom TypeScript tools
│   └── my-tool.ts
└── config/
    └── mcp.json          # MCP server config (future)
```

### Environment Variables

Configuration precedence (highest to lowest):

1. **Process environment**: `LLM_BASE_URL=... custom-dev-ai-cli`
2. **User config**: `~/.custom_dev_ai_cli/.env`
3. **Project config**: `./.env` (project root)

Available variables:

- `LLM_BASE_URL`: LLM API endpoint (default: `http://localhost:11434/v1`)
- `LLM_MODEL`: Model name (default: `llama2`)
- `LLM_API_KEY`: API key if required (default: none)
- `APP_NAME`: Custom app name for forking (default: `custom_dev_ai_cli`)

### Context Files

Add files to `~/.custom_dev_ai_cli/context/` to inject context into every conversation:

```bash
mkdir -p ~/.custom_dev_ai_cli/context
echo "# Project Guidelines\n..." > ~/.custom_dev_ai_cli/context/guidelines.md
```

All files are recursively loaded and included in the agent's system prompt.

### Custom Tools

Create custom tools in `~/.custom_dev_ai_cli/tools/`:

```typescript
// ~/.custom_dev_ai_cli/tools/get-weather.ts
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

export const tool = createTool({
  id: 'get-weather',
  description: 'Get weather for a location',
  inputSchema: z.object({
    location: z.string().describe('City name')
  }),
  outputSchema: z.object({
    temperature: z.number(),
    condition: z.string()
  }),
  execute: async ({ context }) => {
    // Your custom logic here
    return {
      temperature: 72,
      condition: 'Sunny'
    };
  }
});
```

Tools are compiled with esbuild and loaded at runtime.

## Interactive Commands

Once in the CLI:

- `/help` - Show available commands
- `/save <name>` - Save current conversation
- `/load <name>` - Load a saved conversation
- `/list` - List all saved sessions
- `/clear` - Clear current conversation history
- `/tools` - List available tools
- `/exit` or `/quit` - Exit the program

## Built-in Tools

### read-file

Read one or more files from the current working directory.

```
> Can you read package.json and README.md?
```

Supports:
- Multiple files in one request
- Text files (UTF-8)
- Binary files (Base64 encoded)
- Path validation (restricted to CWD)

### write-file

Write content to a file in the current working directory.

```
> Create a new file called test.txt with "Hello World"
```

Features:
- Automatic directory creation
- Overwrites existing files
- Supports text and binary (Base64)

## Programmatic Usage

Use as a library in your own projects:

```typescript
import { ConfigLoader, AgentFactory, readFileTool, writeFileTool } from '@sammons/custom-dev-ai-cli';

const config = ConfigLoader.load();
const agentFactory = new AgentFactory(config, [readFileTool, writeFileTool], '');
const agent = agentFactory.create();

const response = await agent.generate('Hello!');
console.log(response);
```

## Development

### Scripts

```bash
pnpm dev          # Run CLI in development mode
pnpm dev:watch    # Watch mode for development
pnpm build        # Build for production
pnpm test         # Run tests
pnpm type-check   # TypeScript type checking
pnpm validate     # Validate package (ATTW + Publint)
```

### Project Structure

```
src/
├── config/           # Configuration layer
├── tools/            # Tool system (read/write/loader)
├── knowledge/        # Context loading
├── session/          # SQLite session management
├── agent/            # Agent factory
├── cli/              # CLI application
├── index.ts          # Library exports
└── cli.ts            # CLI entry point
```

## Forking & Customization

To create your own customized version:

1. Fork this repository
2. Change `APP_NAME` in `src/config/constants.ts`
3. Update `package.json` name and description
4. Build and publish

User config will automatically use `~/.${APP_NAME}/` directory.

## Architecture

- **No Singletons**: All dependencies injected via constructors
- **Lazy Initialization**: DB and agent created only when needed
- **Pure Functions**: ConfigLoader is stateless
- **Repository Pattern**: SessionRepository for persistence
- **Factory Pattern**: AgentFactory for composition
- **Schema Migrations**: Automatic SQLite schema versioning

## License

MIT

## Links

- [Mastra.ai](https://mastra.ai)
- [Node.js 24 Features](https://nodejs.org)
- [GitHub Repository](#)
