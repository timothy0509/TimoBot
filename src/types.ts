import type { ChatInputCommandInteraction, Client, SharedSlashCommand } from 'discord.js';
import type { Db } from './db/database.js';
import type { createRepositories } from './db/repositories.js';

export type Repositories = ReturnType<typeof createRepositories>;

export type CommandContext = {
  client: Client;
  db: Db;
  repos: Repositories;
  scheduler?: import('./services/scheduler.js').Scheduler;
};

export type SlashCommand = {
  data: SharedSlashCommand;
  execute: (interaction: ChatInputCommandInteraction, ctx: CommandContext) => Promise<void>;
};
