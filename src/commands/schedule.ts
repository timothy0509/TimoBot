import { ChannelType, SlashCommandBuilder, channelMention } from 'discord.js';
import type { SlashCommand } from '../types.js';
import { requireGuild } from '../utils/permissions.js';
import { formatTimestamp, parseRelativeMs } from '../utils/time.js';

export const scheduleCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('schedule')
    .setDescription('Schedule announcements')
    .addSubcommand((sc) =>
      sc
        .setName('add')
        .setDescription('Schedule a message to be sent later')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Target channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('time')
            .setDescription('Relative time like 10m, 2h, 1d')
            .setRequired(true)
        )
        .addStringOption((opt) => opt.setName('message').setDescription('Message to send').setRequired(true))
    )
    .addSubcommand((sc) =>
      sc.setName('list').setDescription('List pending scheduled announcements')
    )
    .addSubcommand((sc) =>
      sc
        .setName('remove')
        .setDescription('Remove a scheduled announcement')
        .addIntegerOption((opt) => opt.setName('id').setDescription('Announcement ID').setRequired(true))
    ),

  async execute(interaction, ctx) {
    requireGuild(interaction);
    const sub = interaction.options.getSubcommand(true);

    if (sub === 'add') {
      const channel = interaction.options.getChannel('channel', true);
      const time = interaction.options.getString('time', true);
      const message = interaction.options.getString('message', true);

      if (channel.type !== ChannelType.GuildText || !('send' in channel)) {
        await interaction.reply({ content: 'Please choose a server text channel.', ephemeral: true });
        return;
      }

      const rel = parseRelativeMs(time);
      if (!rel) {
        await interaction.reply({ content: 'Invalid time. Use formats like 10m, 2h, 1d.', ephemeral: true });
        return;
      }

      const runAt = Date.now() + rel;
      const id = ctx.repos.scheduled.create({
        guild_id: interaction.guildId!,
        channel_id: channel.id,
        creator_id: interaction.user.id,
        message,
        run_at: runAt,
        created_at: Date.now(),
      });

      ctx.scheduler?.scheduleAnnouncement(id, runAt);
      await interaction.reply(
        `Scheduled announcement #${id} in ${channelMention(channel.id)} at ${formatTimestamp(runAt)}.`
      );
      return;
    }

    if (sub === 'list') {
      const rows = ctx.repos.scheduled.listByGuild(interaction.guildId!);
      if (rows.length === 0) {
        await interaction.reply({ content: 'No pending announcements.', ephemeral: true });
        return;
      }
      const lines = rows.map(
        (r) => `#${r.id} → <#${r.channel_id}> at ${formatTimestamp(r.run_at)} (by <@${r.creator_id}>)`
      );
      await interaction.reply({ content: lines.join('\n'), ephemeral: true });
      return;
    }

    if (sub === 'remove') {
      const id = interaction.options.getInteger('id', true);
      const ok = ctx.repos.scheduled.deleteById(id);
      ctx.scheduler?.cancelAnnouncement(id);
      await interaction.reply({ content: ok ? `Removed announcement #${id}.` : `No announcement found for #${id}.`, ephemeral: true });
    }
  },
};
