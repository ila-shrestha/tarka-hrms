export function readTaskDetails(value?: string | null) {
  if (!value) return { projectName: null, description: null, guidelines: null };
  try {
    const parsed = JSON.parse(value);
    if (parsed?.format === "manager-task-details-v1") {
      return {
        projectName: typeof parsed.projectName === "string" ? parsed.projectName : null,
        description: typeof parsed.description === "string" ? parsed.description : null,
        guidelines: typeof parsed.guidelines === "string" ? parsed.guidelines : null,
      };
    }
  } catch { /* Existing tasks store plain text descriptions. */ }
  return { projectName: null, description: value, guidelines: null };
}
