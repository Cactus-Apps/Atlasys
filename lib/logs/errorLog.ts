import { Directory, File, Paths } from "expo-file-system";

const LOG_DIR_NAME = "logs";
const LOG_FILE_NAME = "app-errors.log";

function getLogDir(): Directory {
  const dir = new Directory(Paths.document, LOG_DIR_NAME);
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

export function getErrorLogFile(): File {
  return new File(getLogDir(), LOG_FILE_NAME);
}

function formatValue(value: unknown): string {
  if (value instanceof Error) {
    const name = value.name || "Error";
    const message = value.message || String(value);
    const stack = value.stack ? `\n${value.stack}` : "";
    return `${name}: ${message}${stack}`;
  }

  if (typeof value === "string") return value;

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function appendLine(line: string): void {
  try {
    const file = getErrorLogFile();
    if (file.exists) {
      file.write(line, { append: true });
    } else {
      file.create({ intermediates: true, overwrite: true });
      file.write(line);
    }
  } catch {}
}

export function logError(err: unknown, context?: string): void {
  const timestamp = new Date().toISOString();
  const prefix = context ? `[${timestamp}] [${context}]` : `[${timestamp}]`;
  appendLine(`${prefix} ${formatValue(err)}\n`);
}

export function logMessage(
  message: string,
  extra?: unknown,
  context?: string,
): void {
  const timestamp = new Date().toISOString();
  const prefix = context ? `[${timestamp}] [${context}]` : `[${timestamp}]`;
  const suffix = extra === undefined ? "" : ` ${formatValue(extra)}`;
  appendLine(`${prefix} ${message}${suffix}\n`);
}

export async function readErrorLog(): Promise<string> {
  try {
    const file = getErrorLogFile();
    if (!file.exists) return "";
    return await file.text();
  } catch {
    return "";
  }
}

export function clearErrorLog(): void {
  try {
    const file = getErrorLogFile();
    if (file.exists) file.delete();
  } catch {
    // Logging must never crash the app.
  }
}
