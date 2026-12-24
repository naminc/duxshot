export const modes = ["studio", "screenshot", "code", "mockup", "browser-mockup", "social", "showcase"] as const;
export type Mode = typeof modes[number];
