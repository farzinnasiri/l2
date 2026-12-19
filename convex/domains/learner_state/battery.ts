export type ActivityCredit = {
  date: string;
  credits: number;
  immersionMinutes?: number;
};

function heatmapLevel(score: number) {
  if (score <= 0) return 0;
  if (score <= 1) return 1;
  if (score <= 3) return 2;
  if (score <= 6) return 3;
  return 4;
}

export const DAILY_CREDIT_CEILING = 8;

export function languageBatteryLevel(dailyCredits: number[], todayLifeMinutes: number) {
  const weightedActivity = dailyCredits.reduce((sum, score, index) => {
    const recencyWeight = 0.5 + (index / Math.max(1, dailyCredits.length - 1)) * 0.5;
    return sum + score * recencyWeight;
  }, 0);
  const activeDays = dailyCredits.filter((score) => score > 0).length;
  const todayScore = dailyCredits[dailyCredits.length - 1] ?? 0;
  return Math.round(Math.min(100,
    Math.min(1, weightedActivity / 28) * 55
      + Math.min(1, activeDays / 10) * 30
      + Math.min(1, todayScore / 3) * 15
      + Math.min(1, todayLifeMinutes / 30) * 16.5,
  ));
}

export function calculateLanguageBattery(activities: ActivityCredit[], dates: string[]) {
  const creditsByDate = new Map<string, number>();
  for (const activity of activities) {
    creditsByDate.set(activity.date, Math.min(DAILY_CREDIT_CEILING, (creditsByDate.get(activity.date) ?? 0) + activity.credits));
  }
  const allDailyCredits = dates.map((date) => creditsByDate.get(date) ?? 0);
  const dailyCredits = allDailyCredits.slice(-14);
  const activeDays = dailyCredits.filter((score) => score > 0).length;
  const todayLifeMinutes = activities.reduce((minutes, activity) =>
    activity.date === dates.at(-1) ? minutes + (activity.immersionMinutes ?? 0) : minutes, 0);
  const languageBattery = languageBatteryLevel(dailyCredits, todayLifeMinutes);
  let daysSinceActivity: number | null = null;
  for (let index = dailyCredits.length - 1; index >= 0; index -= 1) {
    if (dailyCredits[index] > 0) {
      daysSinceActivity = dailyCredits.length - 1 - index;
      break;
    }
  }
  return {
    languageBattery,
    dailyCredits,
    todayLifeMinutes,
    heatmap: allDailyCredits.map(heatmapLevel),
    activeDays,
    daysSinceActivity,
  };
}
