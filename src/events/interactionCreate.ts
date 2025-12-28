import type { Client } from 'discord.js';
import { Events } from 'discord.js';
import { getCommandByName } from '../commands/index.js';
import type { CommandContext } from '../types.js';
import { logger } from '../utils/logger.js';

export function registerInteractionCreate(
  client: Client,
  deps: Pick<CommandContext, 'db' | 'repos' | 'scheduler'>
): void {
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const command = getCommandByName(interaction.commandName);
    if (!command) {
      await interaction.reply({ content: 'Unknown command.', ephemeral: true });
      return;
    }

    try {
      await command.execute(interaction, { client, ...deps });
    } catch (error) {
      logger.error('Command error', interaction.commandName, error);
      const message = 'Something went wrong while executing that command.';
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message, ephemeral: true }).catch(() => undefined);
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => undefined);
      }
    }
  });
}
