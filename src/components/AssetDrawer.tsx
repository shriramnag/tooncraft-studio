import React, { useRef } from 'react';
import { CloudRain, ImagePlus, MessageSquare, Sparkles, Trees, UserPlus, Palette } from 'lucide-react';
import type {
  AspectRatio,
  BackgroundPresetId,
  PropPresetId,
  SceneBackground,
  StickerPresetId,
  StudioLayer,
  WeatherEffectId,
} from '../types/studio';
import { getCanvasDimensions } from '../engine/animation';
import {
  BACKGROUND_CATALOG,
  CHARACTER_CATALOG,
  type CharacterCatalogItem,
  createCharacterLayer,
  createImageLayer,
  createPropLayer,
  createStickerLayer,
  createTextLayer,
  PROP_CATALOG,
  STICKER_CATALOG,
  WEATHER_CATALOG,
} from '../engine/library';

interface AssetDrawerProps {
  aspectRatio: AspectRatio;
  background: SceneBackground;
  weather: WeatherEffectId;
  onAddLayer: (layer: StudioLayer) => void;
  onChangeBackground: (bg: SceneBackground) => void;
  onChangeWeather: (weather: WeatherEffectId) => void;
  onNotify: (msg: string) => void;
}

export const AssetDrawer: React.FC<AssetDrawerProps> = ({
  aspectRatio,
  background,
  weather,
  onAddLayer,
  onChangeBackground,
  onChangeWeather,
  onNotify,
}) => {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const { width, height } = getCanvasDimensions(aspectRatio);
  const centerX = Math.round(width / 2);
  const centerY = Math.round(height / 2);

  const handleAddCharacter = (preset: CharacterCatalogItem) => {
    onAddLayer(createCharacterLayer(preset, centerX, Math.round(height * 0.62)));
    onNotify(`Added character ${preset.name}`);
  };

  const handleAddProp = (id: PropPresetId, name: string, tint: string) => {
    onAddLayer(createPropLayer(id, name, tint, centerX, centerY));
    onNotify(`Added prop ${name}`);
  };

  const handleAddSticker = (id: StickerPresetId, label: string, accent: string) => {
    onAddLayer(createStickerLayer(id, label, accent, centerX, Math.round(height * 0.32)));
    onNotify(`Added sticker ${label}`);
  };

  const handleAddText = () => {
    onAddLayer(createTextLayer('Hello ToonCraft!', centerX, Math.round(height * 0.25)));
    onNotify('Added speech bubble');
  };

  const readFileAsImage = (file: File, onReady: (src: string, w: number, h: number) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => onReady(src, img.naturalWidth, img.naturalHeight);
      img.onerror = () => onNotify('Could not decode selected image file.');
      img.src = src;
    };
    reader.onerror = () => onNotify('Failed to read image file.');
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    readFileAsImage(file, (src, nw, nh) => {
      onAddLayer(createImageLayer(file.name.replace(/\.[^.]+$/, ''), src, nw, nh, centerX, centerY));
      onNotify(`Added image ${file.name}`);
    });
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    readFileAsImage(file, (src) => {
      onChangeBackground({ ...background, customImageSrc: src });
      onNotify('Updated custom background image');
    });
  };

  const selectBgPreset = (presetId: BackgroundPresetId) => {
    onChangeBackground({
      presetId,
      solidColor: background.solidColor,
      customImageSrc: undefined,
    });
  };

  return (
    <div className="panel-scroll">
      <section className="tool-section">
        <div className="section-title">
          <UserPlus size={16} /> <span>2D Characters</span>
        </div>
        <div className="asset-grid">
          {CHARACTER_CATALOG.map((char) => (
            <button
              key={char.id}
              type="button"
              className="asset-card"
              onClick={() => handleAddCharacter(char)}
            >
              <span
                className="swatch-dot"
                style={{ background: `linear-gradient(135deg, ${char.primaryColor}, ${char.secondaryColor})` }}
              />
              <span className="asset-name">{char.name}</span>
              <span className="asset-sub">{char.tagline}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <MessageSquare size={16} /> <span>Text, Bubbles &amp; Stickers</span>
        </div>
        <div className="chip-row">
          <button type="button" className="btn btn-primary" onClick={handleAddText}>
            + Speech Bubble / Text
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => imageInputRef.current?.click()}
          >
            <ImagePlus size={15} /> Upload Image
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleImageUpload}
          />
        </div>
        <div className="asset-grid compact">
          {STICKER_CATALOG.map((st) => (
            <button
              key={st.id}
              type="button"
              className="asset-card compact"
              onClick={() => handleAddSticker(st.id, st.label, st.accentColor)}
            >
              <Sparkles size={14} style={{ color: st.accentColor }} />
              <span className="asset-name">{st.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <Trees size={16} /> <span>Scene Props</span>
        </div>
        <div className="asset-grid compact">
          {PROP_CATALOG.map((prop) => (
            <button
              key={prop.id}
              type="button"
              className="asset-card compact"
              onClick={() => handleAddProp(prop.id, prop.name, prop.defaultTint)}
            >
              <span className="swatch-dot small" style={{ background: prop.defaultTint }} />
              <span className="asset-name">{prop.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <Palette size={16} /> <span>Scene Background</span>
        </div>
        <div className="asset-grid compact">
          {BACKGROUND_CATALOG.map((bg) => (
            <button
              key={bg.id}
              type="button"
              className={`asset-card compact ${background.presetId === bg.id && !background.customImageSrc ? 'active' : ''}`}
              onClick={() => selectBgPreset(bg.id)}
            >
              <span className="bg-preview" style={{ background: bg.previewGradient }} />
              <span className="asset-name">{bg.name}</span>
            </button>
          ))}
        </div>
        <div className="chip-row" style={{ marginTop: 8 }}>
          {background.presetId === 'solid' && (
            <label className="inline-control">
              <span>Color</span>
              <input
                type="color"
                value={background.solidColor}
                onChange={(e) =>
                  onChangeBackground({
                    ...background,
                    customImageSrc: undefined,
                    solidColor: e.target.value,
                  })
                }
              />
            </label>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => bgInputRef.current?.click()}
          >
            <ImagePlus size={15} /> Custom BG Image
          </button>
          <input
            ref={bgInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleBgUpload}
          />
          {background.customImageSrc && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onChangeBackground({ ...background, customImageSrc: undefined })}
            >
              Clear Custom BG
            </button>
          )}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <CloudRain size={16} /> <span>Weather &amp; Atmosphere FX</span>
        </div>
        <div className="chip-row">
          {WEATHER_CATALOG.map((fx) => (
            <button
              key={fx.id}
              type="button"
              className={`btn small ${weather === fx.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                onChangeWeather(fx.id);
                onNotify(`Scene weather: ${fx.name}`);
              }}
            >
              {fx.name}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
