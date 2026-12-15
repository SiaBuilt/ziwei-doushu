// OpenNext Cloudflare 配置。
// 这个应用没有 ISR / next/image，所以不需要 R2 incremental cache 或 images binding。
import { defineCloudflareConfig } from '@opennextjs/cloudflare';

export default defineCloudflareConfig();
