import {
  type EcommercePlatform,
  type EcommercePlatformAdapter,
} from './EcommercePlatformAdapter.js';
import { ShopifyAdapter, type ShopifyAdapterOptions } from './ShopifyAdapter.js';
import { WooCommerceAdapter, type WooCommerceAdapterOptions } from './WooCommerceAdapter.js';

export * from './EcommercePlatformAdapter.js';
export { ShopifyAdapter, type ShopifyAdapterOptions } from './ShopifyAdapter.js';
export {
  WooCommerceAdapter,
  type WooCommerceAdapterOptions,
  type WooBatchInventoryItem,
} from './WooCommerceAdapter.js';

export function createEcommerceAdapter(
  platform: EcommercePlatform | string,
  options?: ShopifyAdapterOptions & WooCommerceAdapterOptions
): EcommercePlatformAdapter {
  const normalized = String(platform || '').toUpperCase();
  if (normalized === 'SHOPIFY') {
    return new ShopifyAdapter(options);
  }
  if (normalized === 'WOOCOMMERCE') {
    return new WooCommerceAdapter(options);
  }
  throw new Error(`Unsupported e-commerce platform: "${platform}".`);
}
