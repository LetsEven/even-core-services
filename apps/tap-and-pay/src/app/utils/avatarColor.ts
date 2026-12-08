const COLORS = [
  "bg-info-500",
  "bg-positive-500",
  "bg-hue-purple-500",
  "bg-hue-pink-500",
  "bg-hue-indigo-500",
  "bg-danger-500",
  "bg-caution-500",
  "bg-hue-teal-500",
  "bg-warning-500",
  "bg-hue-cyan-500",
];

// Color del avatar según el nombre, igual en el header y en la cuenta
export function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}
