import React, { createContext, useContext, useEffect, useState } from 'react';
import { christmasPalette, validPalette } from './appearance';
import { HolidayDecor } from '@/components/HolidayDecor';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('pocketly_theme') === 'dark' ? 'dark' : 'light';
  });
  const [palette, setPalette] = useState(() => validPalette(localStorage.getItem('pocketly_palette')));
  const [effects, setEffects] = useState(() => localStorage.getItem('pocketly_effects') === 'on');
  const [standardSnow, setStandardSnow] = useState(() => localStorage.getItem('pocketly_snow') === 'on');
  const [christmasSnow, setChristmasSnow] = useState(() => localStorage.getItem('pocketly_christmas_snow') !== 'off');
  const isChristmas = palette === christmasPalette;
  const snow = isChristmas ? christmasSnow : standardSnow;
  const setSnow = isChristmas ? setChristmasSnow : setStandardSnow;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.palette = palette;
    root.dataset.effects = effects ? 'on' : 'off';
    localStorage.setItem('pocketly_theme', theme);
    localStorage.setItem('pocketly_palette', palette);
    localStorage.setItem('pocketly_effects', effects ? 'on' : 'off');
    localStorage.setItem('pocketly_snow', standardSnow ? 'on' : 'off');
    localStorage.setItem('pocketly_christmas_snow', christmasSnow ? 'on' : 'off');
  }, [theme, palette, effects, standardSnow, christmasSnow]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, palette, setPalette, effects, setEffects, snow, setSnow }}>
      {children}
      {(isChristmas || snow) && <HolidayDecor snow={snow} festive={isChristmas} />}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
