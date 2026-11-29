import { isTauriRuntime } from "./dataClient";

export function useIsTauri(): boolean {
  return isTauriRuntime();
}
