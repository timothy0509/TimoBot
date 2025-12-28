import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { config } from './config.js';
import { openDatabase, runMigrations } from './db/database.js';
import { createRepositories } from './db/repositories.js';
import { registerInteractionCreate } from './events/interactionCreate.js';
import { registerMessageCreate } from './events/messageCreate.js';
import { createScheduler } from './services/scheduler.js';
import { logger } from './utils/logger.js';

const db = openDatabase(config.databasePath);
runMigrations(db);
const repos = createRepositories(db);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel],
});

const scheduler = createScheduler(client, repos);
registerInteractionCreate(client, { db, repos, scheduler });
registerMessageCreate(client, { repos });

client.once('ready', () => {
  logger.info(`Logged in as ${client.user?.tag}`);
  scheduler.start();
});

client.login(config.token).catch((err) => {
  logger.error('Failed to login', err);
  process.exitCode = 1;
});
