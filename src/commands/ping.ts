import { SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types.js';

export const pingCommand: SlashCommand = {
  data: new SlashCommandBuilder().setName('ping').setDescription("Shows the bot's latency"),
  async execute(interaction) {
    const sentAt = Date.now();
    await interaction.reply('Pinging...');
    const latency = Date.now() - sentAt;
    await interaction.editReply(`Pong! Latency: ${latency}ms`);
  },
};
