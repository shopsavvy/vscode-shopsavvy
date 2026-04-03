import * as vscode from "vscode"
import { initClient, getClient, clearClient } from "./api"
import { ShopSavvyHoverProvider } from "./hover-provider"

interface SearchHistoryItem {
  query: string
  resultCount: number
  timestamp: number
}

class RecentSearchesProvider implements vscode.TreeDataProvider<SearchHistoryItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<SearchHistoryItem | undefined | null | void>()
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event

  private searches: SearchHistoryItem[] = []

  addSearch(query: string, resultCount: number): void {
    this.searches.unshift({ query, resultCount, timestamp: Date.now() })
    if (this.searches.length > 20) {
      this.searches = this.searches.slice(0, 20)
    }
    this._onDidChangeTreeData.fire()
  }

  getTreeItem(element: SearchHistoryItem): vscode.TreeItem {
    const item = new vscode.TreeItem(element.query, vscode.TreeItemCollapsibleState.None)
    item.description = `${element.resultCount} results`
    item.tooltip = `Searched at ${new Date(element.timestamp).toLocaleString()}`
    item.iconPath = new vscode.ThemeIcon("search")
    item.command = {
      command: "shopsavvy.searchProducts",
      title: "Re-search",
      arguments: [element.query],
    }
    return item
  }

  getChildren(_element?: SearchHistoryItem): SearchHistoryItem[] {
    return this.searches
  }

  clear(): void {
    this.searches = []
    this._onDidChangeTreeData.fire()
  }
}

export function activate(context: vscode.ExtensionContext) {
  const recentSearches = new RecentSearchesProvider()

  vscode.window.registerTreeDataProvider("shopsavvy.recentSearches", recentSearches)

  // Try to load API key from secrets on activation
  context.secrets.get("shopsavvy.apiKey").then((apiKey) => {
    if (apiKey) {
      try {
        initClient(apiKey)
      } catch {
        // Invalid key stored, ignore
      }
    }
  })

  // Command: Set API Key
  const setApiKeyCmd = vscode.commands.registerCommand("shopsavvy.setApiKey", async () => {
    const apiKey = await vscode.window.showInputBox({
      prompt: "Enter your ShopSavvy Data API key",
      placeHolder: "ss_live_...",
      password: true,
      validateInput: (value) => {
        if (!value) return "API key is required"
        if (!value.match(/^ss_(live|test)_[a-zA-Z0-9]+$/)) {
          return "Invalid format. API keys start with ss_live_ or ss_test_"
        }
        return null
      },
    })

    if (apiKey) {
      await context.secrets.store("shopsavvy.apiKey", apiKey)
      try {
        initClient(apiKey)
        vscode.window.showInformationMessage("ShopSavvy API key saved successfully.")
      } catch (err) {
        vscode.window.showErrorMessage(`Invalid API key: ${(err as Error).message}`)
      }
    }
  })

  // Command: Search Products
  const searchCmd = vscode.commands.registerCommand("shopsavvy.searchProducts", async (prefill?: string) => {
    const client = getClient()
    if (!client) {
      const action = await vscode.window.showWarningMessage(
        "ShopSavvy API key not configured.",
        "Set API Key"
      )
      if (action === "Set API Key") {
        vscode.commands.executeCommand("shopsavvy.setApiKey")
      }
      return
    }

    const query = prefill || await vscode.window.showInputBox({
      prompt: "Search for products",
      placeHolder: "e.g. iPhone 15 Pro, Samsung TV, Sony headphones",
    })

    if (!query) return

    try {
      const results = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `ShopSavvy: Searching for "${query}"...`,
          cancellable: false,
        },
        async () => {
          return await client.searchProducts(query, { limit: 10 })
        }
      )

      const products = results.data || []
      recentSearches.addSearch(query, products.length)

      if (products.length === 0) {
        vscode.window.showInformationMessage(`No products found for "${query}".`)
        return
      }

      const items = products.map((p) => ({
        label: p.title || "Unknown Product",
        description: p.brand || "",
        detail: p.barcode || p.amazon || "",
        product: p,
      }))

      const selected = await vscode.window.showQuickPick(items, {
        placeHolder: "Select a product to view details",
        matchOnDescription: true,
        matchOnDetail: true,
      })

      if (selected) {
        const identifier = selected.product.amazon || selected.product.barcode || selected.product.shopsavvy
        if (identifier) {
          vscode.commands.executeCommand("shopsavvy.checkPrice", identifier)
        }
      }
    } catch (err) {
      vscode.window.showErrorMessage(`ShopSavvy search failed: ${(err as Error).message}`)
    }
  })

  // Command: Check Price
  const checkPriceCmd = vscode.commands.registerCommand("shopsavvy.checkPrice", async (prefillIdentifier?: string) => {
    const client = getClient()
    if (!client) {
      const action = await vscode.window.showWarningMessage(
        "ShopSavvy API key not configured.",
        "Set API Key"
      )
      if (action === "Set API Key") {
        vscode.commands.executeCommand("shopsavvy.setApiKey")
      }
      return
    }

    const identifier = prefillIdentifier || await vscode.window.showInputBox({
      prompt: "Enter a product identifier",
      placeHolder: "Barcode, ASIN, URL, model number, or product name",
    })

    if (!identifier) return

    try {
      const result = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: "ShopSavvy: Looking up product...",
          cancellable: false,
        },
        async () => {
          return await client.getProductOffers(identifier)
        }
      )

      const product = result.data as any
      if (!product || !product.title) {
        vscode.window.showInformationMessage(`No product found for "${identifier}".`)
        return
      }

      const offers = (product.offers || []).slice(0, 10)
      const panel = vscode.window.createWebviewPanel(
        "shopsavvyPrice",
        `ShopSavvy: ${product.title}`,
        vscode.ViewColumn.Beside,
        { enableScripts: false }
      )

      const offerRows = offers.map((o: any) => {
        const price = o.price != null ? `${o.currency || "$"}${Number(o.price).toFixed(2)}` : "N/A"
        const link = o.URL ? `<a href="${o.URL}">${o.retailer || "Unknown"}</a>` : (o.retailer || "Unknown")
        return `<tr><td>${link}</td><td style="text-align:right;font-weight:bold">${price}</td><td>${o.availability || "Unknown"}</td></tr>`
      }).join("")

      panel.webview.html = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: var(--vscode-font-family, sans-serif); padding: 16px; color: var(--vscode-foreground); background: var(--vscode-editor-background); }
    h2 { margin-top: 0; }
    .brand { color: var(--vscode-descriptionForeground); margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid var(--vscode-panel-border); }
    th { font-weight: bold; }
    a { color: var(--vscode-textLink-foreground); }
    .footer { margin-top: 16px; font-size: 0.85em; color: var(--vscode-descriptionForeground); }
  </style>
</head>
<body>
  <h2>${product.title}</h2>
  ${product.brand ? `<div class="brand">${product.brand}</div>` : ""}
  ${offers.length > 0 ? `
  <table>
    <thead><tr><th>Retailer</th><th style="text-align:right">Price</th><th>Availability</th></tr></thead>
    <tbody>${offerRows}</tbody>
  </table>` : "<p>No offers currently available.</p>"}
  <div class="footer">Powered by <a href="https://shopsavvy.com">ShopSavvy</a></div>
</body>
</html>`
    } catch (err) {
      vscode.window.showErrorMessage(`ShopSavvy price check failed: ${(err as Error).message}`)
    }
  })

  // Register hover provider for all file types
  const hoverProvider = vscode.languages.registerHoverProvider(
    { scheme: "file" },
    new ShopSavvyHoverProvider()
  )

  context.subscriptions.push(setApiKeyCmd, searchCmd, checkPriceCmd, hoverProvider)
}

export function deactivate() {
  clearClient()
}
