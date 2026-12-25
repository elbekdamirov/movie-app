/** December to February, by the visitor's own clock. */
export const isWinter = (now = new Date()) => [11, 0, 1].includes(now.getMonth());
