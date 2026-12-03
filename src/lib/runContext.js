import { createContext, useContext } from "react";

// Context status generasi (dipisah dari provider supaya fast-refresh tetap jalan).
export const RunContext = createContext(null);

export function useRun() {
  return useContext(RunContext);
}
