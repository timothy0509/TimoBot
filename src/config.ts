import * as dotenv from 'dotenv';

dotenv.config();

export type RuntimeConfig = {
  token: string;
  clientId: string;
  devGuildId?: string;
  databasePath: string;
  developerUserIds: string[];
};

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

export const config: RuntimeConfig = {
  token: requireEnv('DISCORD_TOKEN'),
  clientId: requireEnv('DISCORD_CLIENT_ID'),
  devGuildId: process.env.DISCORD_DEV_GUILD_ID,
  databasePath: process.env.DATABASE_PATH ?? './data/bot.sqlite',
  developerUserIds: (process.env.DEVELOPER_USER_IDS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
};
