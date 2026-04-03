import { ShopSavvyDataAPI, type ShopSavvyConfig, type ProductDetails, type Offer } from "@shopsavvy/sdk"

let clientInstance: ShopSavvyDataAPI | null = null

export function initClient(apiKey: string): ShopSavvyDataAPI {
  clientInstance = new ShopSavvyDataAPI({ apiKey })
  return clientInstance
}

export function getClient(): ShopSavvyDataAPI | null {
  return clientInstance
}

export function clearClient(): void {
  clientInstance = null
}

export type { ProductDetails, Offer }
