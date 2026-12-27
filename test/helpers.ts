/**
 * Company time is America/Vancouver. The test dates sit in July, UTC-7, on purpose: the
 * summer offset is the same in every version of the time zone database, the winter one is not.
 * `vancouver(6, …)` is Tuesday 7 July 2026; 9 is a Friday, 10 a Saturday, 12 a Monday.
 */
export const vancouver = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2026, 6, day + 1, hour + 7, minute));
