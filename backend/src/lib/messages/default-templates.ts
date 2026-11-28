import type { MessageTemplates } from "@splithouse/shared";

/** The built-in English wording, used until the first template save and by Restore to original. */
export const DEFAULT_MESSAGE_TEMPLATES: MessageTemplates = {
  monthly: "Hi {name}! Here's your breakdown for {month} 😊\n\n{lines}\n\n*Total:* {total}\nPlease send by {dueDate}. Thank you!",
  nudge: "Hi {name}! A quick reminder that these are overdue:\n\n{lines}\n\n*Total:* {total}\nThank you! 🙏",
  overrides: [],
  lineLabels: {},
  sectionTitles: {},
};
