import type { Shift } from "@prisma/client";
import { prisma } from "../../config/database.js";
import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { createAndSendNotification } from "../notifications/notification.service.js";
import { getEffectiveShiftTimings } from "./shift-timing.js";
import type { AuthScope } from "../auth/scope.js";
import { farmModelScopedWhere } from "../auth/scope.js";

// Shifts subject to automatic absent cutoffs (OVERTIME and NIGHT_SHIFT are never auto-marked absent)
const OPERATIONAL_SHIFTS: Shift[] = [
  "MORNING_SHIFT",
  "AFTERNOON_SHIFT",
];

// Grace period after shift ends before auto-marking absent (5 minutes)
const AUTO_ABSENT_GRACE_MINUTES = 5;

// How long before a shift's end the "you haven't marked attendance" reminder is
// sent to employees with login who have not yet recorded attendance for that
// shift. This gives them a window to still mark before auto-absent runs.
const AUTO_ABSENT_REMINDER_LEAD_MINUTES = 30;

export interface AutoAbsentExecutionSummary {
  farmsEvaluated: number;
  shiftsChecked: number;
  totalMarkedAbsent: number;
  details: Array<{
    farmId: string;
    farmName: string;
    shift: Shift;
    date: string;
    markedCount: number;
  }>;
}

function getZonedTimeParts(date: Date, timeZone: string) {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    const parts = formatter.formatToParts(date);
    const getPart = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
    const year = getPart("year");
    const month = getPart("month");
    const day = getPart("day");
    const rawHour = parseInt(getPart("hour"), 10);
    const hours = rawHour === 24 ? 0 : rawHour;
    const minutes = parseInt(getPart("minute"), 10);
    return {
      dateStr: `${year}-${month}-${day}`,
      hours,
      minutes,
      totalMinutes: hours * 60 + minutes,
    };
  } catch {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    return {
      dateStr: date.toISOString().slice(0, 10),
      hours,
      minutes,
      totalMinutes: hours * 60 + minutes,
    };
  }
}

/**
 * Checks all active farms and evaluates whether any regular shifts have concluded
 * (shift end time + 5 minutes grace buffer) on the current day.
 * For any expired shift, any active employee or worker without an attendance record
 * on that date/shift is recorded as ABSENT.
 *
 * Submissions that are waiting for approval (e.g. out-of-geofence or IP fallback)
 * already have an Attendance row in the database, so they are NEVER marked absent.
 */
export async function processAutoAbsentCutoffs(
  referenceDate: Date = new Date(),
  scope?: AuthScope,
): Promise<AutoAbsentExecutionSummary> {
  const summary: AutoAbsentExecutionSummary = {
    farmsEvaluated: 0,
    shiftsChecked: 0,
    totalMarkedAbsent: 0,
    details: [],
  };

  const scopeWhere = scope ? farmModelScopedWhere(scope) : undefined;
  const activeFarms = await prisma.farm.findMany({
    where: { 
      status: "ACTIVE",
      autoAbsentEnabled: true,
      ...(scopeWhere ?? {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
      companyId: true,
      latitude: true,
      longitude: true,
      autoAbsentEnabled: true,
      autoAbsentGraceMinutes: true,
    },
  });

  summary.farmsEvaluated = activeFarms.length;

  const targetTimezone = env.APP_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  const zonedNow = getZonedTimeParts(referenceDate, targetTimezone);
  const currentTotalMinutes = zonedNow.totalMinutes;

  // Build calendar date strings (YYYY-MM-DD) pinned to UTC midnight
  const todayStr = zonedNow.dateStr;
  const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

  // Compute yesterday in the target timezone
  const yesterdayRef = new Date(referenceDate.getTime() - 24 * 60 * 60 * 1000);
  const zonedYesterday = getZonedTimeParts(yesterdayRef, targetTimezone);
  const yesterdayStr = zonedYesterday.dateStr;
  const yesterdayDate = new Date(`${yesterdayStr}T00:00:00.000Z`);

  for (const farm of activeFarms) {
    const effectiveTimings = await getEffectiveShiftTimings(
      farm.id,
      farm.companyId,
    );

    for (const shift of OPERATIONAL_SHIFTS) {
      summary.shiftsChecked++;
      const rule = effectiveTimings[shift];
      if (!rule || rule.isEnabled === false) {
        continue;
      }

      // Calculate shift cutoff time in minutes using farm-customized grace buffer
      const graceMinutes = farm.autoAbsentGraceMinutes ?? AUTO_ABSENT_GRACE_MINUTES;
      const endTotalMinutes = rule.endHour * 60 + rule.endMinute;
      const cutoffTotalMinutes = endTotalMinutes + graceMinutes;

      let shouldProcess = false;
      let targetDate: Date = todayDate;
      let targetDateStr: string = todayStr;

      if (!rule.crossesMidnight) {
        // Normal shift ending same day (e.g., Morning ends at 13:00 -> cutoff 13:05)
        if (currentTotalMinutes >= cutoffTotalMinutes) {
          shouldProcess = true;
          targetDate = todayDate;
          targetDateStr = todayStr;
        }
      } else {
        // Shift crosses midnight (e.g. Night Shift 19:00 -> 04:00)
        // At 04:05 AM today, the 5-minute grace period has elapsed for YESTERDAY's Night Shift
        if (
          currentTotalMinutes >= cutoffTotalMinutes &&
          currentTotalMinutes < 12 * 60
        ) {
          shouldProcess = true;
          targetDate = yesterdayDate;
          targetDateStr = yesterdayStr;
        }
      }

      if (!shouldProcess) {
        continue;
      }

      // 1. Fetch all people already recorded for this farm, date, and shift.
      // NOTE: Records waiting for approval (e.g. location offset / IP fallback)
      // are already in this table, so they will NEVER be marked absent!
      const markedRecords = await prisma.attendance.findMany({
        where: {
          farmId: farm.id,
          date: targetDate,
          shift,
        },
        select: {
          employeeId: true,
          workerId: true,
        },
      });

      const markedEmpIds = new Set(
        markedRecords.map((r) => r.employeeId).filter(Boolean),
      );
      const markedWkrIds = new Set(
        markedRecords.map((r) => r.workerId).filter(Boolean),
      );

      // 2. Fetch active workforce on this farm
      const [activeEmployees, activeWorkers] = await Promise.all([
        prisma.employee.findMany({
          where: { farmId: farm.id, status: "ACTIVE" },
          select: { id: true, name: true },
        }),
        prisma.worker.findMany({
          where: { farmId: farm.id, status: "ACTIVE" },
          select: { id: true, name: true },
        }),
      ]);

      const unmarkedEmployees = activeEmployees.filter(
        (e) => !markedEmpIds.has(e.id),
      );
      const unmarkedWorkers = activeWorkers.filter(
        (w) => !markedWkrIds.has(w.id),
      );

      const toMarkCount =
        unmarkedEmployees.length + unmarkedWorkers.length;

      if (toMarkCount === 0) {
        continue;
      }

      // Auto-marked absent records are system-generated at the farm site, so they
      // always carry the farm's registered location (never a live GPS reading).
      const defaultLat = farm.latitude ?? 0;
      const defaultLon = farm.longitude ?? 0;
      const locationSource = "FARM_DEFAULT";
      const now = new Date();

      const absentData = [
        ...unmarkedEmployees.map((e) => ({
          date: targetDate,
          farmId: farm.id,
          employeeId: e.id,
          workerId: null,
          shift,
          status: "ABSENT" as const,
          latitude: defaultLat,
          longitude: defaultLon,
          locationSource,
          notes: `Auto-marked absent (Shift cutoff + ${graceMinutes}m grace)`,
          recordedById: null,
          approvedById: null,
          approvedAt: now,
        })),
        ...unmarkedWorkers.map((w) => ({
          date: targetDate,
          farmId: farm.id,
          employeeId: null,
          workerId: w.id,
          shift,
          status: "ABSENT" as const,
          latitude: defaultLat,
          longitude: defaultLon,
          locationSource,
          notes: `Auto-marked absent (Shift cutoff + ${graceMinutes}m grace)`,
          recordedById: null,
          approvedById: null,
          approvedAt: now,
        })),
      ];

      await prisma.attendance.createMany({
        data: absentData,
        skipDuplicates: true,
      });

      summary.totalMarkedAbsent += toMarkCount;
      summary.details.push({
        farmId: farm.id,
        farmName: farm.name,
        shift,
        date: targetDateStr,
        markedCount: toMarkCount,
      });

      logger.info(
        `[AutoAbsent] Automatically marked ${toMarkCount} unmarked personnel as ABSENT on ${farm.name} for ${shift} on ${targetDateStr}`,
      );
    }
  }

  return summary;
}

const REMINDER_METADATA_TYPE = "auto_absent_reminder";

const SHIFT_LABELS: Record<Shift, string> = {
  MORNING_SHIFT: "morning",
  AFTERNOON_SHIFT: "afternoon",
  NIGHT_SHIFT: "night",
  OVERTIME: "overtime",
};

export interface AutoAbsentReminderSummary {
  farmsEvaluated: number;
  remindersSent: number;
}

/**
 * Sends a pre-cutoff reminder to employees who have a login but have not yet
 * recorded attendance for an operational shift (morning/afternoon) that is about
 * to end. This fires inside the window between (shift end − lead minutes) and
 * the auto-absent cutoff, so the employee still has time to mark attendance and
 * avoid being auto-marked absent.
 *
 * Workers are never notified — they have no login. Reminders are sent at most
 * once per employee per farm/shift/date.
 */
export async function processAutoAbsentReminders(
  referenceDate: Date = new Date(),
  scope?: AuthScope,
): Promise<AutoAbsentReminderSummary> {
  const summary: AutoAbsentReminderSummary = {
    farmsEvaluated: 0,
    remindersSent: 0,
  };

  const scopeWhere = scope ? farmModelScopedWhere(scope) : undefined;
  const activeFarms = await prisma.farm.findMany({
    where: {
      status: "ACTIVE",
      autoAbsentEnabled: true,
      ...(scopeWhere ?? {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
      companyId: true,
      autoAbsentGraceMinutes: true,
    },
  });

  summary.farmsEvaluated = activeFarms.length;

  const targetTimezone = env.APP_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  const zonedNow = getZonedTimeParts(referenceDate, targetTimezone);
  const currentTotalMinutes = zonedNow.totalMinutes;
  const todayStr = zonedNow.dateStr;
  const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

  for (const farm of activeFarms) {
    const effectiveTimings = await getEffectiveShiftTimings(farm.id, farm.companyId);

    for (const shift of OPERATIONAL_SHIFTS) {
      const rule = effectiveTimings[shift];
      if (!rule || rule.isEnabled === false) continue;

      // Reminder window: from (end − lead) up to (but not including) the cutoff,
      // so there is still time to mark attendance before auto-absent runs.
      const endTotalMinutes = rule.endHour * 60 + rule.endMinute;
      const graceMinutes = farm.autoAbsentGraceMinutes ?? AUTO_ABSENT_GRACE_MINUTES;
      const cutoffTotalMinutes = endTotalMinutes + graceMinutes;
      const reminderStart = endTotalMinutes - AUTO_ABSENT_REMINDER_LEAD_MINUTES;

      if (currentTotalMinutes < reminderStart || currentTotalMinutes >= cutoffTotalMinutes) {
        continue;
      }

      // Reminders only target same-day operational shifts (morning/afternoon).
      if (rule.crossesMidnight) continue;

      // Employees who already recorded attendance for this farm/date/shift.
      const markedRecords = await prisma.attendance.findMany({
        where: { farmId: farm.id, date: todayDate, shift },
        select: { employeeId: true },
      });
      const markedEmpIds = new Set(markedRecords.map((r) => r.employeeId).filter(Boolean));

      // Active employees WITH a login (User relation), not yet marked.
      const loginEmployees = await prisma.employee.findMany({
        where: {
          farmId: farm.id,
          status: "ACTIVE",
          user: { isActive: true },
        },
        select: {
          id: true,
          name: true,
          user: { select: { id: true } },
        },
      });

      const toNotify = loginEmployees.filter((e) => !markedEmpIds.has(e.id));
      if (toNotify.length === 0) continue;

      // Dedupe: skip employees already reminded for this farm/shift/date.
      const metadata = {
        type: REMINDER_METADATA_TYPE,
        farmId: farm.id,
        shift,
        date: todayStr,
      };
      const userIds = toNotify.map((e) => e.user!.id);
      const existing = await prisma.notification.findMany({
        where: {
          userId: { in: userIds },
          category: "SYSTEM_ALERT",
          metadata: { equals: metadata },
        },
        select: { userId: true },
      });
      const remindedSet = new Set(existing.map((n) => n.userId));

      for (const emp of toNotify) {
        const uid = emp.user!.id;
        if (remindedSet.has(uid)) continue;

        await createAndSendNotification({
          userId: uid,
          category: "SYSTEM_ALERT",
          priority: "HIGH",
          // English text is the fallback for push/service-worker display. The
          // in-app renderer translates via metadata.i18nKey when present, so a
          // Telugu/Hindi user sees the reminder in their own language.
          title: "Attendance reminder",
          body: `You haven't marked ${SHIFT_LABELS[shift]} attendance yet on ${farm.name}. Please record it before the shift ends to avoid being auto-marked absent.`,
          linkUrl: "/attendance/face",
          metadata: {
            ...metadata,
            i18nKey: "notifications.autoAbsentReminder",
            i18nParams: { shift: SHIFT_LABELS[shift], farm: farm.name },
          },
        });
        summary.remindersSent++;
      }
    }
  }

  return summary;
}

let schedulerTimer: NodeJS.Timeout | null = null;

/**
 * Starts the periodic background worker running every 5 minutes.
 */
export function startAutoAbsentScheduler(): void {
  if (schedulerTimer) return;

  const runOnce = () => {
    void processAutoAbsentCutoffs().catch((error) => {
      logger.error({ error }, "[AutoAbsent] Cutoff check error");
    });
    void processAutoAbsentReminders().catch((error) => {
      logger.error({ error }, "[AutoAbsent] Reminder check error");
    });
  };

  // Run initial check 10 seconds after server startup
  setTimeout(runOnce, 10_000);

  // Run recurring check every 5 minutes
  schedulerTimer = setInterval(runOnce, 5 * 60_000);

  logger.info("⏱️  Auto-absent background scheduler initialized (runs every 5m)");
}

/**
 * Stops the periodic background worker gracefully.
 */
export function stopAutoAbsentScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
    logger.info("⏹️  Auto-absent background scheduler stopped");
  }
}
