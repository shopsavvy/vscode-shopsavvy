import * as vscode from "vscode"
import { getClient } from "./api"

// Amazon ASIN pattern: B0 followed by 8 alphanumeric characters
const ASIN_PATTERN = /\bB0[A-Z0-9]{8}\b/g

export class ShopSavvyHoverProvider implements vscode.HoverProvider {
  private cache: Map<string, { content: string; timestamp: number }> = new Map()
  private readonly cacheTTL = 5 * 60 * 1000 // 5 minutes

  async provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): Promise<vscode.Hover | null> {
    const enabled = vscode.workspace.getConfiguration("shopsavvy").get<boolean>("enableHoverProvider", true)
    if (!enabled) return null

    const client = getClient()
    if (!client) return null

    const line = document.lineAt(position.line).text
    let match: RegExpExecArray | null

    ASIN_PATTERN.lastIndex = 0
    while ((match = ASIN_PATTERN.exec(line)) !== null) {
      const start = match.index
      const end = start + match[0].length
      const range = new vscode.Range(position.line, start, position.line, end)

      if (!range.contains(position)) continue

      const asin = match[0]

      // Check cache
      const cached = this.cache.get(asin)
      if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
        return new vscode.Hover(new vscode.MarkdownString(cached.content), range)
      }

      try {
        const result = await client.getProductOffers(asin)
        const product = result.data as any

        if (!product || !product.title) {
          const notFound = `**ShopSavvy** | ASIN: \`${asin}\`\n\nProduct not found.`
          this.cache.set(asin, { content: notFound, timestamp: Date.now() })
          return new vscode.Hover(new vscode.MarkdownString(notFound), range)
        }

        const offers = (product.offers || []).slice(0, 5)
        const offerLines = offers.map((o: any) => {
          const price = o.price != null ? `${o.currency || "$"}${Number(o.price).toFixed(2)}` : "N/A"
          return `| ${o.retailer || "Unknown"} | ${price} | ${o.availability || "Unknown"} |`
        })

        const content = [
          `**${product.title}**`,
          product.brand ? `*${product.brand}*` : "",
          "",
          offers.length > 0 ? "| Retailer | Price | Availability |" : "",
          offers.length > 0 ? "|----------|-------|--------------|" : "",
          ...offerLines,
          "",
          `[View on ShopSavvy](https://shopsavvy.com) | ASIN: \`${asin}\``,
        ]
          .filter(Boolean)
          .join("\n")

        this.cache.set(asin, { content, timestamp: Date.now() })

        const md = new vscode.MarkdownString(content)
        md.isTrusted = true
        md.supportHtml = true
        return new vscode.Hover(md, range)
      } catch (err) {
        const errorContent = `**ShopSavvy** | ASIN: \`${asin}\`\n\nFailed to fetch price: ${(err as Error).message}`
        return new vscode.Hover(new vscode.MarkdownString(errorContent), range)
      }
    }

    return null
  }
}
