import { asset } from '$app/paths';

/** The address of a file in static/ whose name is put together as we go. */
export const file = (path: string) => asset(path as Parameters<typeof asset>[0]);
