import { SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types.js';
import { requireGuild } from '../utils/permissions.js';

export const autoresponderCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('autoresponder')
    .setDescription('Manage auto-responders')
    .addSubcommand((sc) =>
      sc
        .setName('add')
        .setDescription('Add or update an auto-responder')
        .addStringOption((opt) => opt.setName('trigger').setDescription('Trigger phrase').setRequired(true))
        .addStringOption((opt) => opt.setName('response').setDescription('Response message').setRequired(true))
    )
    .addSubcommand((sc) => sc.setName('list').setDescription('List auto-responders'))
    .addSubcommand((sc) =>
      sc
        .setName('remove')
        .setDescription('Remove an auto-responder')
        .addStringOption((opt) => opt.setName('trigger').setDescription('Trigger phrase').setRequired(true))
    ),

  async execute(interaction, ctx) {
    requireGuild(interaction);
    const sub = interaction.options.getSubcommand(true);

    if (sub === 'add') {
      const trigger = interaction.options.getString('trigger', true).trim();
      const response = interaction.options.getString('response', true);

      if (!trigger) {
        await interaction.reply({ content: 'Trigger cannot be empty.', ephemeral: true });
        return;
      }

      ctx.repos.autoresponders.upsert({
        guild_id: interaction.guildId!,
        trigger,
        response,
        created_by: interaction.user.id,
        created_at: Date.now(),
      });

      await interaction.reply({ content: `Saved auto-responder for trigger: "${trigger}"`, ephemeral: true });
      return;
    }

    if (sub === 'list') {
      const rows = ctx.repos.autoresponders.listByGuild(interaction.guildId!);
      if (rows.length === 0) {
        await interaction.reply({ content: 'No auto-responders set.', ephemeral: true });
        return;
      }
      const lines = rows.map((r) => `- "${r.trigger}" → ${r.response}`);
      await interaction.reply({ content: lines.join('\n'), ephemeral: true });
      return;
    }

    if (sub === 'remove') {
      const trigger = interaction.options.getString('trigger', true).trim();
      const ok = ctx.repos.autoresponders.delete(interaction.guildId!, trigger);
      await interaction.reply({ content: ok ? `Removed trigger: "${trigger}"` : `No responder found for "${trigger}"`, ephemeral: true });
    }
  },
};
