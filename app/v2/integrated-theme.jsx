"use client";
import {createContext, useContext} from "react";
import {useSalesTheme} from "../../lib/use-sales-theme";

const ThemeContext = createContext(null);

// Share the same preference across the sign-in steps and the authenticated application.
export function IntegratedTheme({children}) {
  const theme = useSalesTheme();
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useIntegratedTheme() {
  return useContext(ThemeContext);
}
