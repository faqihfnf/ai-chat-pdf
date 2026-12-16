const UNITS = ["B", "KB", "MB", "GB"];
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Indonesian style: "2,4 MB". */
export const formatFileSize = (bytes: number): string => {
  if (!bytes || isNaN(bytes) || bytes <= 0) return "0 MB";
  const i = Math.min(UNITS.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${number.format(bytes / 1024 ** i)} ${UNITS[i]}`;
};
