"use client";

import { createContext, useContext } from "react";
import type { CityTheme } from "../../world";

export const CityThemeContext = createContext<CityTheme | null>(null);
export function useCityTheme() {
  const city = useContext(CityThemeContext);
  if (!city) throw new Error("World pieces need a city pack");
  return city;
}
