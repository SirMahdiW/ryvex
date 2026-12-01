import { createContext, useContext } from "react";
import type { Route, View } from "../types";

export interface NavApi {
  route: Route;
  view: View;
  navigate: (view: View, param?: string) => void;
  back: () => void;
  forward: () => void;
  canBack: boolean;
  canForward: boolean;
}

const NavContext = createContext<NavApi | null>(null);

export const NavProvider = NavContext.Provider;

export function useNav(): NavApi {
  const context = useContext(NavContext);
  if (!context) throw new Error("useNav must be used inside NavProvider");
  return context;
}
