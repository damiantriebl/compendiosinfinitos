import type { ExecFileSyncOptions } from "node:child_process";

export function runPython(args: string[], options?: ExecFileSyncOptions): string;
export function hasPypdf(): boolean;
