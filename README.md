# ShopSavvy for VS Code

Product price comparison and ASIN detection right inside VS Code. Search products, check prices, and get instant price tooltips when hovering over Amazon ASINs in your code.

## Features

### ASIN Hover Tooltips

Hover over any Amazon ASIN (e.g., `B0CHX3QBCH`) in your code to see a tooltip with the product name, current prices, and availability across retailers.

Works in any file type — great for e-commerce codebases, product databases, and configuration files.

### Command Palette

- **ShopSavvy: Search Products** — Search by keyword, browse results in a quick pick, and drill into price details
- **ShopSavvy: Check Price** — Look up any product by barcode, ASIN, URL, or model number and see a full price comparison panel
- **ShopSavvy: Set API Key** — Securely store your API key using VS Code's built-in secret storage

### Sidebar: Recent Searches

The ShopSavvy activity bar icon gives you quick access to your recent product searches. Click any past search to re-run it.

## Setup

1. Install the extension
2. Open the command palette (`Cmd/Ctrl + Shift + P`)
3. Run **ShopSavvy: Set API Key**
4. Enter your API key (get one at [shopsavvy.com/data](https://shopsavvy.com/data))

Your API key is stored securely using VS Code's `SecretStorage` API — it is never written to settings files.

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `shopsavvy.enableHoverProvider` | `true` | Show price tooltips when hovering over ASINs |

## Development

```bash
bun install
bun run compile   # Build once
bun run watch     # Watch mode
```

## License

MIT
