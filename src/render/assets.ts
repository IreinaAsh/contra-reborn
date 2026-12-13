export const GAME_IMAGE_PATHS = {
  titleKeyArt: './src/assets/images/contra_reborn_mecha_bg_1796980856066.jpg',
  jungleSkyBg: './src/assets/images/jungle_sky_bg_1796867800947.jpg',
  fortressBg: './src/assets/images/fortress_bg_1796867802398.jpg',
  portraitP1: './src/assets/images/commando_portrait_p1_1796867802323.jpg',
  portraitP2: './src/assets/images/commando_portrait_p2_1796867803698.jpg',
} as const;

export interface LoadedGameImages {
  jungleSkyBg: HTMLImageElement | null;
  fortressBg: HTMLImageElement | null;
}

export function loadBackgroundImages(): LoadedGameImages {
  const result: LoadedGameImages = {
    jungleSkyBg: null,
    fortressBg: null,
  };

  if (typeof Image === 'undefined') return result;

  const loadOne = (src: string, onLoad: (img: HTMLImageElement) => void) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => onLoad(img);
    img.src = src;
  };

  loadOne(GAME_IMAGE_PATHS.jungleSkyBg, (img) => {
    result.jungleSkyBg = img;
  });
  loadOne(GAME_IMAGE_PATHS.fortressBg, (img) => {
    result.fortressBg = img;
  });

  return result;
}
