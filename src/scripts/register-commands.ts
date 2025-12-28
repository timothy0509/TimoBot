import { REST, Routes } from 'discord.js';
import { config } from '../config.js';
import { commands } from '../commands/index.js';
import { logger } from '../utils/logger.js';

async function main(): Promise<void> {
  const rest = new REST({ version: '10' }).setToken(config.token);
  const body = commands.map((cmd) => cmd.data.toJSON());

  if (config.devGuildId) {
    logger.info('Registering commands to dev guild', config.devGuildId);
    await rest.put(Routes.applicationGuildCommands(config.clientId, config.devGuildId), { body });
  } else {
    logger.info('Registering commands globally');
    await rest.put(Routes.applicationCommands(config.clientId), { body });
  }

  logger.info('Done.');
}

main().catch((err) => {
  logger.error('Failed to register commands', err);
  process.exitCode = 1;
});
