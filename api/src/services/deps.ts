import type { AiClient } from '../ai/client';
import type { EmailNotifier } from '../integrations/n8n';
import type { TokenConfig } from '../lib/tokens';
import type { Repository } from '../repo/repository';

export interface ServiceDeps {
  repo: Repository;
  ai: AiClient;
  /** null = n8n not connected: approved emails are marked as sent without really sending. */
  notifier: EmailNotifier | null;
  tokens: TokenConfig;
  publicApiUrl: string;
}
