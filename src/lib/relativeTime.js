export function formatRelativeTime(value, now = Date.now()) {
  if (!value) return "just now";

  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return "just now";

  const elapsed = Math.max(0, now - timestamp);
  const minutes = Math.max(1, Math.floor(elapsed / 60000));
  const formatUnit = (count, unit) => `${count} ${unit}${count === 1 ? "" : "s"} ago`;

  if (minutes < 60) return formatUnit(minutes, "minute");

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatUnit(hours, "hour");

  const days = Math.floor(hours / 24);
  if (days < 7) return formatUnit(days, "day");
  if (days < 30) return formatUnit(Math.floor(days / 7), "week");
  if (days < 360) return formatUnit(Math.floor(days / 30), "month");
  return formatUnit(Math.floor(days / 360), "year");
}
