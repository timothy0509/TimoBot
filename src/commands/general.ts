import {
  EmbedBuilder,
  SlashCommandBuilder,
  userMention,
} from 'discord.js';
import type { SlashCommand } from '../types.js';
import { requireGuild } from '../utils/permissions.js';
import { parseRelativeMs, formatTimestamp } from '../utils/time.js';
import { request } from 'undici';

const eightBallAnswers = [
  'It is certain.',
  'It is decidedly so.',
  'Without a doubt.',
  'Yes — definitely.',
  'You may rely on it.',
  'As I see it, yes.',
  'Most likely.',
  'Outlook good.',
  'Yes.',
  'Signs point to yes.',
  'Reply hazy, try again.',
  'Ask again later.',
  'Better not tell you now.',
  'Cannot predict now.',
  'Concentrate and ask again.',
  "Don't count on it.",
  'My reply is no.',
  'My sources say no.',
  'Outlook not so good.',
  'Very doubtful.',
];

export const generalCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('general')
    .setDescription('General utility commands')
    .addSubcommand((sc) => sc.setName('coinflip').setDescription('Flip a coin'))
    .addSubcommand((sc) => sc.setName('roll').setDescription('Roll a 6-sided die'))
    .addSubcommand((sc) =>
      sc
        .setName('8ball')
        .setDescription('Ask the Magic 8-Ball a question')
        .addStringOption((opt) => opt.setName('question').setDescription('Your question').setRequired(true))
    )
    .addSubcommand((sc) =>
      sc
        .setName('say')
        .setDescription('Repeat the provided message')
        .addStringOption((opt) => opt.setName('message').setDescription('Message').setRequired(true))
    )
    .addSubcommand((sc) =>
      sc
        .setName('send_embed')
        .setDescription('Send an embed with title and description')
        .addStringOption((opt) => opt.setName('title').setDescription('Title').setRequired(true))
        .addStringOption((opt) => opt.setName('description').setDescription('Description').setRequired(true))
    )
    .addSubcommand((sc) =>
      sc
        .setName('avatar')
        .setDescription('Show a user avatar')
        .addUserOption((opt) => opt.setName('user').setDescription('User').setRequired(false))
    )
    .addSubcommand((sc) =>
      sc
        .setName('userinfo')
        .setDescription('Show info about a user')
        .addUserOption((opt) => opt.setName('user').setDescription('User').setRequired(false))
    )
    .addSubcommand((sc) => sc.setName('serverinfo').setDescription('Show info about this server'))
    .addSubcommand((sc) =>
      sc
        .setName('poll')
        .setDescription('Create a simple yes/no poll')
        .addStringOption((opt) => opt.setName('title').setDescription('Poll title').setRequired(true))
        .addStringOption((opt) => opt.setName('description').setDescription('Poll description').setRequired(true))
    )
    .addSubcommand((sc) =>
      sc
        .setName('dadjoke')
        .setDescription('Tell a random dad joke')
    )
    .addSubcommand((sc) =>
      sc
        .setName('alarm')
        .setDescription('Set an alarm in the future')
        .addStringOption((opt) =>
          opt
            .setName('time')
            .setDescription('Relative time like 10m, 2h, 1d')
            .setRequired(true)
        )
    )
    .addSubcommand((sc) => sc.setName('help').setDescription('Show available commands')),

  async execute(interaction, ctx) {
    const sub = interaction.options.getSubcommand(true);

    if (sub === 'coinflip') {
      const result = Math.random() < 0.5 ? 'Heads' : 'Tails';
      await interaction.reply(`🪙 ${result}`);
      return;
    }

    if (sub === 'roll') {
      const value = Math.floor(Math.random() * 6) + 1;
      await interaction.reply(`🎲 You rolled a ${value}.`);
      return;
    }

    if (sub === '8ball') {
      const question = interaction.options.getString('question', true);
      const answer = eightBallAnswers[Math.floor(Math.random() * eightBallAnswers.length)];
      await interaction.reply(`🎱 **Q:** ${question}\n**A:** ${answer}`);
      return;
    }

    if (sub === 'say') {
      const message = interaction.options.getString('message', true);
      await interaction.reply({ content: 'Sent.', ephemeral: true });
      if (interaction.channel && interaction.channel.isTextBased() && 'send' in interaction.channel) {
        await interaction.channel.send({ content: message, allowedMentions: { parse: [] } });
      }
      return;
    }

    if (sub === 'send_embed') {
      const title = interaction.options.getString('title', true);
      const description = interaction.options.getString('description', true);
      const embed = new EmbedBuilder().setTitle(title).setDescription(description).setColor(0x00aaff);
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (sub === 'avatar') {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const embed = new EmbedBuilder()
        .setTitle(`${user.username}'s avatar`)
        .setImage(user.displayAvatarURL({ size: 512 }))
        .setColor(0x00aaff);
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (sub === 'userinfo') {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const member = interaction.inGuild() ? await interaction.guild?.members.fetch(user.id).catch(() => null) : null;
      const embed = new EmbedBuilder()
        .setTitle('User Info')
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'User', value: `${userMention(user.id)} (${user.id})`, inline: false },
          { name: 'Created', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: true },
          member?.joinedTimestamp
            ? { name: 'Joined', value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`, inline: true }
            : { name: 'Joined', value: 'N/A', inline: true }
        )
        .setColor(0x00aaff);
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (sub === 'serverinfo') {
      requireGuild(interaction);
      const guild = interaction.guild;
      const embed = new EmbedBuilder()
        .setTitle('Server Info')
        .setThumbnail(guild.iconURL({ size: 256 }) ?? null)
        .addFields(
          { name: 'Name', value: guild.name, inline: true },
          { name: 'ID', value: guild.id, inline: true },
          { name: 'Members', value: String(guild.memberCount), inline: true },
          { name: 'Created', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:F>`, inline: false }
        )
        .setColor(0x00aaff);
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (sub === 'poll') {
      const title = interaction.options.getString('title', true);
      const description = interaction.options.getString('description', true);
      const embed = new EmbedBuilder().setTitle(title).setDescription(description).setColor(0x00aaff);
      await interaction.reply({ embeds: [embed] });
      const msg = await interaction.fetchReply();
      if ('react' in msg) {
        await msg.react('👍').catch(() => undefined);
        await msg.react('👎').catch(() => undefined);
      }
      return;
    }

    if (sub === 'dadjoke') {
      const res = await request('https://icanhazdadjoke.com/', {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'TimoBot (discord bot)',
        },
      });
      const json = (await res.body.json()) as { joke?: string };
      await interaction.reply(json.joke ?? 'No joke found.');
      return;
    }

    if (sub === 'alarm') {
      requireGuild(interaction);
      const time = interaction.options.getString('time', true);
      const rel = parseRelativeMs(time);
      if (!rel) {
        await interaction.reply({ content: 'Invalid time. Use formats like 10m, 2h, 1d.', ephemeral: true });
        return;
      }
      const runAt = Date.now() + rel;
      const id = ctx.repos.alarms.create({
        guild_id: interaction.guildId,
        channel_id: interaction.channelId,
        user_id: interaction.user.id,
        run_at: runAt,
        created_at: Date.now(),
      });
      ctx.scheduler?.scheduleAlarm(id, runAt);
      await interaction.reply({ content: `Alarm #${id} set for ${formatTimestamp(runAt)}. Will DM you and ping in channel.`, ephemeral: true });
      return;
    }

    if (sub === 'help') {
      await interaction.reply({
        ephemeral: true,
        content:
          'Commands:\n' +
          '- /hello\n' +
          '- /ping\n' +
          '- /admin ban|kick|unban|clear|send_dm\n' +
          '- /schedule add|list|remove\n' +
          '- /autoresponder add|list|remove\n' +
          '- /level daily|level|rank|leaderboard\n' +
          '- /general coinflip|roll|8ball|say|send_embed|avatar|userinfo|serverinfo|poll|dadjoke|alarm|help',
      });
    }
  },
};
