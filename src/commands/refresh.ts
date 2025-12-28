import { PermissionsBitField, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types.js';
import { config } from '../config.js';

export const refreshCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('refresh')
    .setDescription('Developer: re-register application commands'),

  async execute(interaction) {
    const allowed = config.developerUserIds.includes(interaction.user.id);
    if (!allowed) {
      await interaction.reply({ content: 'Not allowed.', ephemeral: true });
      return;
    }

    // Optional: require admin perms too if in guild.
    if (interaction.inGuild() && interaction.memberPermissions && !interaction.memberPermissions.has(PermissionsBitField.Flags.Administrator)) {
      await interaction.reply({ content: 'Missing permission: Administrator', ephemeral: true });
      return;
    }

    await interaction.reply({
      content: 'Run the local `npm run register` script to refresh commands.',
      ephemeral: true,
    });
  },
};
