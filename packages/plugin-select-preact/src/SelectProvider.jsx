// biome-ignore lint/correctness/noUnusedImports: The classic Preact JSX transform uses h.
import { h, createContext } from 'preact';

export const SelectContext = createContext(null);

export function SelectProvider({ widget, children }) {
  return (
    <SelectContext.Provider value={widget}>{children}</SelectContext.Provider>
  );
}
