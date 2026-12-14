// Display name for an uploaded file: the original name without its extension.
const formatFileName = (filename: string | undefined | null): string => {
  if (!filename) return "Document";
  return filename.replace(/\.[^/.]+$/, "") || "Document";
};

export default formatFileName;
