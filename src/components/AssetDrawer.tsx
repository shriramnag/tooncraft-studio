import React, { useRef, useState } from 'react';
import {
  Bird,
  BookOpen,
  CloudRain,
  Crown,
  ImagePlus,
  MessageSquare,
  Moon,
  Palette,
  PawPrint,
  Skull,
  Sparkles,
  Sun,
  Trees,
  User,
  Users,
} from 'lucide-react';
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
  CC0_SPRITE_CATALOG,
  type Cc0SpriteCatalogItem,
  CHARACTER_CATALOG,
  type CharacterCatalogItem,
  createCharacterLayer,
  createDefaultPuppetAutoRig,
  createImageLayer,
  createPropLayer,
  createStickerLayer,
  createTextLayer,
  PROP_CATALOG,
  STICKER_CATALOG,
  toggleDayNightBackgroundPreset,
  WEATHER_CATALOG,
} from '../engine/library';

type GalleryCategory =
  | 'men'
  | 'women'
  | 'animals'
  | 'birds'
  | 'horror'
  | 'mythology'
  | 'story'
  | 'props'
  | 'scenes';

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
  const [category, setCategory] = useState<GalleryCategory>('men');
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const autoRigInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const { width, height } = getCanvasDimensions(aspectRatio);
  const centerX = Math.round(width / 2);
  const centerY = Math.round(height / 2);

  const handleAddCharacter = (preset: CharacterCatalogItem) => {
    const y = preset.category === 'animals' ? Math.round(height * 0.7) : Math.round(height * 0.64);
    onAddLayer(createCharacterLayer(preset, centerX, y));
    onNotify(`Added ${preset.name}`);
  };

  const handleAddCc0Sprite = (item: Cc0SpriteCatalogItem) => {
    const img = new Image();
    img.onload = () => {
      const y =
        item.category === 'birds'
          ? Math.round(height * 0.28)
          : item.category === 'animals'
            ? Math.round(height * 0.68)
            : Math.round(height * 0.62);
      onAddLayer(
        createImageLayer(
          item.name,
          item.src,
          img.naturalWidth || 160,
          img.naturalHeight || 160,
          centerX,
          y,
          item.motion,
          item.category,
        ),
      );
      onNotify(`Added ${item.name} (CC0 PNG)`);
    };
    img.onerror = () => {
      onAddLayer(
        createImageLayer(item.name, item.src, 160, 160, centerX, centerY, item.motion, item.category),
      );
      onNotify(`Added ${item.name}`);
    };
    img.src = item.src;
  };

  const handleAddProp = (id: PropPresetId, name: string, tint: string, isBird = false) => {
    onAddLayer(createPropLayer(id, name, tint, centerX, isBird ? Math.round(height * 0.25) : centerY));
    onNotify(`Added ${name}`);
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

  const handleAutoRigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    readFileAsImage(file, (src, nw, nh) => {
      onAddLayer(
        createImageLayer(
          `${file.name.replace(/\.[^.]+$/, '')} (Auto-Rig)`,
          src,
          nw,
          nh,
          centerX,
          centerY,
          'none',
          'story',
          createDefaultPuppetAutoRig(),
        ),
      );
      onNotify('Auto-Rigged PNG/SVG Puppet — drag cyan joints on canvas!');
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

  const vectorCharsForCat = CHARACTER_CATALOG.filter((c) => c.category === category);
  const cc0SpritesForCat = CC0_SPRITE_CATALOG.filter((c) => c.category === category);
  const birdProps = PROP_CATALOG.filter((p) => p.category === 'birds');
  const generalProps = PROP_CATALOG.filter((p) => p.category === 'props');

  return (
    <div className="panel-scroll">
      <div className="gallery-cat-bar" role="tablist" aria-label="Asset categories">
        <button
          type="button"
          className={`cat-pill ${category === 'men' ? 'active' : ''}`}
          onClick={() => setCategory('men')}
        >
          <User size={13} /> Men
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'women' ? 'active' : ''}`}
          onClick={() => setCategory('women')}
        >
          <Users size={13} /> Women
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'animals' ? 'active' : ''}`}
          onClick={() => setCategory('animals')}
        >
          <PawPrint size={13} /> Animals
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'birds' ? 'active' : ''}`}
          onClick={() => setCategory('birds')}
        >
          <Bird size={13} /> Birds
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'story' ? 'active' : ''}`}
          onClick={() => setCategory('story')}
        >
          <BookOpen size={13} /> Gaon Story
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'horror' ? 'active' : ''}`}
          onClick={() => setCategory('horror')}
        >
          <Skull size={13} /> Horror
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'mythology' ? 'active' : ''}`}
          onClick={() => setCategory('mythology')}
        >
          <Crown size={13} /> Mythology
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'props' ? 'active' : ''}`}
          onClick={() => setCategory('props')}
        >
          <Trees size={13} /> Props
        </button>
        <button
          type="button"
          className={`cat-pill ${category === 'scenes' ? 'active' : ''}`}
          onClick={() => setCategory('scenes')}
        >
          <Palette size={13} /> Scenes
        </button>
      </div>

      {(category === 'men' ||
        category === 'women' ||
        category === 'animals' ||
        category === 'horror' ||
        category === 'mythology' ||
        category === 'story') && (
        <>
          <section className="tool-section">
            <div className="section-title">
              <span>
                {category === 'horror'
                  ? 'Spooky & Horror Characters (Audio-Reactive & 9-Layer)'
                  : category === 'story'
                    ? 'CineCode-AI Gaon Story Characters (9-Layer Modular)'
                    : category === 'mythology'
                      ? 'Mythology Characters (Lip-Sync & Hand-Track Ready)'
                      : `Animated Lip-Sync Characters (${category.toUpperCase()})`}
              </span>
            </div>
            <div className="chip-row" style={{ marginBottom: 8 }}>
              <button
                type="button"
                className="btn btn-primary small"
                onClick={() => autoRigInputRef.current?.click()}
              >
                <Sparkles size={14} /> Custom Image-to-Puppet Auto-Rig (PNG/SVG)
              </button>
            </div>
            <div className="asset-grid">
              {vectorCharsForCat.map((char) => (
                <button
                  key={char.id}
                  type="button"
                  className="asset-card"
                  onClick={() => handleAddCharacter(char)}
                >
                  <span
                    className="swatch-dot"
                    style={{
                      background: `linear-gradient(135deg, ${char.primaryColor}, ${char.secondaryColor})`,
                    }}
                  />
                  <span className="asset-name">{char.name}</span>
                  <span className="asset-sub">{char.tagline}</span>
                </button>
              ))}
            </div>
          </section>

          {cc0SpritesForCat.length > 0 && (
            <section className="tool-section">
              <div className="section-title">
                <span>Open-Source CC0 PNG Pack (Kenney)</span>
              </div>
              <div className="asset-grid">
                {cc0SpritesForCat.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="asset-card sprite-card"
                    onClick={() => handleAddCc0Sprite(item)}
                  >
                    <img src={item.src} alt={item.name} className="sprite-thumb" />
                    <div>
                      <span className="asset-name">{item.name}</span>
                      <span className="asset-sub">{item.tagline}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(category === 'horror' || category === 'mythology') && (
            <section className="tool-section">
              <div className="section-title">
                {category === 'horror' ? <Skull size={16} /> : <Crown size={16} />}
                <span>
                  {category === 'horror'
                    ? 'Horror Backgrounds & Fog FX'
                    : 'Mythology Backgrounds & Divine FX'}
                </span>
              </div>
              <div className="asset-grid">
                {BACKGROUND_CATALOG.filter((b) => b.category === category).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    className={`asset-card ${
                      background.presetId === bg.id && !background.customImageSrc ? 'active' : ''
                    }`}
                    onClick={() => {
                      selectBgPreset(bg.id);
                      onNotify(`Applied ${category} scene: ${bg.name}`);
                    }}
                  >
                    <span className="bg-preview wide" style={{ background: bg.previewGradient }} />
                    <span className="asset-name">{bg.name}</span>
                  </button>
                ))}
              </div>
              <div className="chip-row">
                {(() => {
                  const targetWeather = category === 'horror' ? 'haunted-fog' : 'divine-aura';
                  const active = weather === targetWeather;
                  const label = category === 'horror' ? 'Haunted Fog FX' : 'Divine Gold Sparkles FX';
                  return (
                    <button
                      type="button"
                      className={`btn small ${active ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        onChangeWeather(active ? 'none' : targetWeather);
                        onNotify(active ? `Cleared ${label}` : `Enabled ${label}`);
                      }}
                    >
                      {active ? `✓ ${label} Active` : `+ Enable ${label}`}
                    </button>
                  );
                })()}
              </div>
            </section>
          )}
        </>
      )}

      {category === 'birds' && (
        <>
          <section className="tool-section">
            <div className="section-title">
              <Bird size={16} /> <span>Animated Flying Birds</span>
            </div>
            <div className="asset-grid compact">
              {birdProps.map((prop) => (
                <button
                  key={prop.id}
                  type="button"
                  className="asset-card compact"
                  onClick={() => handleAddProp(prop.id, prop.name, prop.defaultTint, true)}
                >
                  <span className="swatch-dot small" style={{ background: prop.defaultTint }} />
                  <span className="asset-name">{prop.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="tool-section">
            <div className="section-title">
              <span>Open-Source CC0 Bird PNGs (Kenney)</span>
            </div>
            <div className="asset-grid">
              {cc0SpritesForCat.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="asset-card sprite-card"
                  onClick={() => handleAddCc0Sprite(item)}
                >
                  <img src={item.src} alt={item.name} className="sprite-thumb" />
                  <div>
                    <span className="asset-name">{item.name}</span>
                    <span className="asset-sub">{item.tagline}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {category === 'props' && (
        <>
          <section className="tool-section">
            <div className="section-title">
              <MessageSquare size={16} /> <span>Text, Bubbles &amp; Custom PNG</span>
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
                <ImagePlus size={15} /> Upload PNG/Image
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => autoRigInputRef.current?.click()}
              >
                <Sparkles size={15} /> Auto-Rig PNG/SVG Puppet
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
              <Trees size={16} /> <span>Village Vehicles, Farm Tools &amp; Story Props</span>
            </div>
            <div className="asset-grid compact">
              {generalProps.map((prop) => (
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
        </>
      )}

      {category === 'scenes' && (
        <>
          <section className="tool-section">
            <div className="chip-row">
              <button
                type="button"
                className="btn btn-primary small"
                onClick={() => {
                  const nextId = toggleDayNightBackgroundPreset(background.presetId);
                  selectBgPreset(nextId);
                  onNotify(
                    nextId.includes('night')
                      ? 'Switched Scene to Haunted Night'
                      : 'Switched Scene to Daylight',
                  );
                }}
              >
                {background.presetId.includes('night') ||
                background.presetId === 'haunted-mansion' ||
                background.presetId === 'spooky-forest' ? (
                  <>
                    <Sun size={14} /> 1-Click Switch: Daylight Village
                  </>
                ) : (
                  <>
                    <Moon size={14} /> 1-Click Switch: Haunted Night
                  </>
                )}
              </button>
            </div>
          </section>
          {(['village', 'interior', 'mythology', 'horror', 'city', 'nature'] as const).map((bgCat) => (
            <section key={bgCat} className="tool-section">
              <div className="section-title">
                <Palette size={16} />
                <span>
                  {bgCat === 'village'
                    ? 'Village, Farming & Gaon Backgrounds'
                    : bgCat === 'interior'
                      ? 'Vehicle Interiors (In-Car / Tractor Cab POV)'
                      : bgCat === 'mythology'
                        ? 'Mythology & Divine Backgrounds'
                        : bgCat === 'horror'
                          ? 'Horror / Haunted Backgrounds'
                          : bgCat === 'city'
                            ? 'City & Indoor Backgrounds'
                            : 'Nature & Studio Backgrounds'}
                </span>
              </div>
              <div className="asset-grid">
                {BACKGROUND_CATALOG.filter((b) => b.category === bgCat).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    className={`asset-card ${
                      background.presetId === bg.id && !background.customImageSrc ? 'active' : ''
                    }`}
                    onClick={() => selectBgPreset(bg.id)}
                  >
                    {bg.previewImage ? (
                      <img src={bg.previewImage} alt={bg.name} className="bg-thumb-img" />
                    ) : (
                      <span className="bg-preview wide" style={{ background: bg.previewGradient }} />
                    )}
                    <span className="asset-name">{bg.name}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}

          <section className="tool-section">
            <div className="chip-row">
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
        </>
      )}
      <input
        ref={autoRigInputRef}
        type="file"
        accept="image/png,image/svg+xml,image/webp,image/*"
        hidden
        onChange={handleAutoRigUpload}
      />
    </div>
  );
};
