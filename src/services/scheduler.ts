import type { Client } from 'discord.js';
import { ChannelType } from 'discord.js';
import type { Repositories } from '../types.js';
import { logger } from '../utils/logger.js';

export type Scheduler = {
  start: () => void;
  stop: () => void;
  scheduleAnnouncement: (announcementId: number, runAt: number) => void;
  cancelAnnouncement: (announcementId: number) => void;
  scheduleAlarm: (alarmId: number, runAt: number) => void;
  cancelAlarm: (alarmId: number) => void;
};

type Timer = ReturnType<typeof setTimeout>;

const MAX_TIMEOUT_MS = 2 ** 31 - 1; // setTimeout maximum

export function createScheduler(client: Client, repos: Repositories): Scheduler {
  const announcementTimers = new Map<number, Timer>();
  const alarmTimers = new Map<number, Timer>();
  let interval: ReturnType<typeof setInterval> | null = null;

  function scheduleWithinLimit(set: Map<number, Timer>, id: number, runAt: number, handler: () => void) {
    const delay = Math.max(0, runAt - Date.now());

    if (delay > MAX_TIMEOUT_MS) {
      // Too far in the future, rely on the periodic catch-up.
      return;
    }

    const timer = setTimeout(handler, delay);
    set.set(id, timer);
  }

  async function processDue(): Promise<void> {
    const now = Date.now();

    // Announcements
    const dueAnnouncements = repos.scheduled.listDue(now);
    for (const row of dueAnnouncements) {
      try {
        const channel = await client.channels.fetch(row.channel_id).catch(() => null);
        if (channel && channel.type === ChannelType.GuildText && 'send' in channel) {
          await channel.send(row.message);
        }
      } catch (err) {
        logger.error('Failed to send scheduled announcement', row.id, err);
      } finally {
        repos.scheduled.deleteById(row.id);
        cancelAnnouncement(row.id);
      }
    }

    // Alarms
    const dueAlarms = repos.alarms.listDue(now);
    for (const row of dueAlarms) {
      try {
        const user = await client.users.fetch(row.user_id).catch(() => null);
        const channel = await client.channels.fetch(row.channel_id).catch(() => null);
        const content = `⏰ Alarm! <@${row.user_id}>`;

        if (channel && channel.isTextBased() && 'send' in channel) {
          await channel.send({ content });
        }
        if (user) {
          await user.send({ content: `⏰ Alarm from ${client.user?.username ?? 'bot'}: you set an alarm.` });
        }
      } catch (err) {
        logger.error('Failed to send alarm', row.id, err);
      } finally {
        repos.alarms.deleteById(row.id);
        cancelAlarm(row.id);
      }
    }
  }

  function start(): void {
    if (interval) return;
    // Catch-up loop for reliability across restarts.
    interval = setInterval(() => {
      void processDue();
    }, 30_000);

    void processDue();
  }

  function stop(): void {
    if (interval) clearInterval(interval);
    interval = null;
    for (const t of announcementTimers.values()) clearTimeout(t);
    for (const t of alarmTimers.values()) clearTimeout(t);
    announcementTimers.clear();
    alarmTimers.clear();
  }

  function scheduleAnnouncement(announcementId: number, runAt: number): void {
    cancelAnnouncement(announcementId);
    scheduleWithinLimit(announcementTimers, announcementId, runAt, () => {
      void processDue();
    });
  }

  function cancelAnnouncement(announcementId: number): void {
    const existing = announcementTimers.get(announcementId);
    if (existing) clearTimeout(existing);
    announcementTimers.delete(announcementId);
  }

  function scheduleAlarm(alarmId: number, runAt: number): void {
    cancelAlarm(alarmId);
    scheduleWithinLimit(alarmTimers, alarmId, runAt, () => {
      void processDue();
    });
  }

  function cancelAlarm(alarmId: number): void {
    const existing = alarmTimers.get(alarmId);
    if (existing) clearTimeout(existing);
    alarmTimers.delete(alarmId);
  }

  return {
    start,
    stop,
    scheduleAnnouncement,
    cancelAnnouncement,
    scheduleAlarm,
    cancelAlarm,
  };
}
