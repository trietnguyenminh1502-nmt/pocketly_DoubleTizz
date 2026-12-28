import React, { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { photoScenes, photoUrl } from '@/assets/login/photos';
import { christmasPalette, validPalette } from './appearance';
import { HolidayDecor } from '@/components/HolidayDecor';
import { deleteWorkspacePhoto, loadWorkspacePhotos, saveWorkspacePhoto } from '@/utils/workspacePhotos';

const ThemeContext = createContext();
const defaultWorkspacePhoto = 'bay';

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('pocketly_theme') === 'dark' ? 'dark' : 'light';
  });
  const [palette, setPalette] = useState(() => validPalette(localStorage.getItem('pocketly_palette')));
  const [customPhotos, setCustomPhotos] = useState([]);
  const [hiddenPhotos, setHiddenPhotos] = useState([]);
  const [photosReady, setPhotosReady] = useState(false);
  const [photoStorageError, setPhotoStorageError] = useState('');
  const [requestedPhoto, setWorkspacePhoto] = useState(() => {
    const saved = localStorage.getItem('pocketly_workspace_photo');
    return photoScenes.some(({ key }) => key === saved) || saved?.startsWith('custom-') ? saved : defaultWorkspacePhoto;
  });
  const workspacePhotos = [...photoScenes.filter(({ key }) => !hiddenPhotos.includes(key)), ...customPhotos];
  const fallbackPhoto = workspacePhotos.find(({ key }) => key === defaultWorkspacePhoto) || workspacePhotos[0];
  const workspacePhoto = workspacePhotos.some(({ key }) => key === requestedPhoto) ? requestedPhoto : fallbackPhoto?.key;
  const [requestedPublicPhoto, setPublicPhoto] = useState(() => localStorage.getItem('pocketly_public_photo') || defaultWorkspacePhoto);
  const publicPhoto = workspacePhotos.some(({ key }) => key === requestedPublicPhoto) ? requestedPublicPhoto : fallbackPhoto?.key;
  const [effects, setEffects] = useState(() => localStorage.getItem('pocketly_effects') === 'on');
  const [standardSnow, setStandardSnow] = useState(() => localStorage.getItem('pocketly_snow') === 'on');
  const [christmasSnow, setChristmasSnow] = useState(() => localStorage.getItem('pocketly_christmas_snow') !== 'off');
  const isChristmas = palette === christmasPalette;
  const snow = isChristmas ? christmasSnow : standardSnow;
  const setSnow = isChristmas ? setChristmasSnow : setStandardSnow;

  useEffect(() => {
    let active = true;
    loadWorkspacePhotos().then(photos => {
      if (active) {
        setCustomPhotos(photos.filter(photo => !photo.hidden));
        setHiddenPhotos(photos.filter(photo => photo.hidden).map(photo => photo.key));
      }
    }).catch(error => {
      if (active) setPhotoStorageError(error.message);
    }).finally(() => {
      if (active) setPhotosReady(true);
    });
    return () => { active = false; };
  }, []);

  useLayoutEffect(() => {
    if (!photosReady && requestedPhoto !== workspacePhoto) return;
    const photo = [...photoScenes, ...customPhotos].find(({ key }) => key === workspacePhoto);
    const { style } = document.documentElement;
    style.setProperty('--workspace-photo', photo ? `url(${JSON.stringify(photo.src || photoUrl(workspacePhoto, 2048))})` : 'none');
    style.setProperty('--workspace-photo-compact', photo ? `url(${JSON.stringify(photo.src || photoUrl(workspacePhoto, 960))})` : 'none');
    style.setProperty('--workspace-photo-position', photo?.position || 'center');
    localStorage.setItem('pocketly_workspace_photo', workspacePhoto || '');
  }, [workspacePhoto, requestedPhoto, customPhotos, photosReady]);

  const addWorkspacePhoto = async ({ name, src }) => {
    const photo = { key: `custom-${crypto.randomUUID()}`, name, src, position: 'center' };
    await saveWorkspacePhoto(photo);
    setCustomPhotos(photos => [...photos, photo]);
    setWorkspacePhoto(photo.key);
  };

  useEffect(() => {
    if (!photosReady && requestedPublicPhoto !== publicPhoto) return;
    localStorage.setItem('pocketly_public_photo', publicPhoto || '');
  }, [publicPhoto, requestedPublicPhoto, photosReady]);

  const removeWorkspacePhoto = async key => {
    const builtIn = photoScenes.some(photo => photo.key === key);
    await deleteWorkspacePhoto(key, builtIn);
    if (builtIn) setHiddenPhotos(keys => [...keys, key]);
    else setCustomPhotos(photos => photos.filter(photo => photo.key !== key));
  };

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
    <ThemeContext.Provider value={{
      theme, toggleTheme, palette, setPalette, workspacePhoto, setWorkspacePhoto,
      workspacePhotos, publicPhoto, setPublicPhoto, photosReady, photoStorageError, addWorkspacePhoto, removeWorkspacePhoto, effects, setEffects, snow, setSnow
    }}>
      {children}
      {(isChristmas || snow) && <HolidayDecor snow={snow} festive={isChristmas} />}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
