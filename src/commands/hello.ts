import { SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types.js';

export const helloCommand: SlashCommand = {
  data: new SlashCommandBuilder().setName('hello').setDescription('The bot says Hello World!'),
  async execute(interaction) {
    await interaction.reply('Hello World!');
  },
};
