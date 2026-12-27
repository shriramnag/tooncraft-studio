import React, { useRef, useState } from 'react';
import {
  Bird,
  BookOpen,
  CloudRain,
  Crown,
  FolderOpen,
  ImagePlus,
  MessageSquare,
  Moon,
  Palette,
  PawPrint,
  Plus,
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
  HandPropId,
  PropPresetId,
  SceneBackground,
  SceneLightingPreset,
  SceneStudioEffects,
  StickerPresetId,
  StudioLayer,
  VfxEffectId,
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
  makeId,
  PROP_CATALOG,
  SCENE_LIGHTING_OPTIONS,
  STICKER_CATALOG,
  toggleDayNightBackgroundPreset,
  WEATHER_CATALOG,
} from '../engine/library';
import {
  getStoredHfToken,
  HF_PIPELINE_MODELS,
  runHuggingFacePipeline,
  saveStoredHfToken,
} from '../engine/hfPipeline';
import {
  type CustomAssetKind,
  type CustomGeneratedAsset,
  loadCustomStudioAssets,
  saveCustomStudioAsset,
} from '../engine/sheetSlicer';
import { parseExternalCutOutPack } from '../engine/skeletalRig';
import {
  EXTRA_STUDIO_ASSETS,
  type ExtraAssetEntry,
} from '../engine/extraStudioUpgrades';
import {
  STUDIO_FOLDER_ITEMS,
  STUDIO_SUBFOLDERS,
  type StudioFolderItem,
  type StudioTopFolder,
} from '../engine/studioAssets';

type GalleryCategory =
  | 'studio'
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
  lighting?: SceneLightingPreset;
  weather: WeatherEffectId;
  weatherStack?: WeatherEffectId[];
  vfxStack?: VfxEffectId[];
  studioEffects?: SceneStudioEffects;
  onAddLayer: (layer: StudioLayer) => void;
  onChangeBackground: (bg: SceneBackground) => void;
  onChangeLighting?: (lighting: SceneLightingPreset) => void;
  onChangeWeather: (weather: WeatherEffectId) => void;
  onToggleWeatherStack?: (weather: WeatherEffectId) => void;
  onToggleVfxStack?: (vfx: VfxEffectId) => void;
  onClearParticleStack?: () => void;
  onChangeStudioEffects?: (patch: Partial<SceneStudioEffects>) => void;
  onAttachHandProp?: (propId: HandPropId) => void;
  onNotify: (msg: string) => void;
}

export const AssetDrawer: React.FC<AssetDrawerProps> = ({
  aspectRatio,
  background,
  lighting = 'warm-day',
  weather,
  weatherStack = [],
  vfxStack = [],
  studioEffects,
  onAddLayer,
  onChangeBackground,
  onChangeLighting,
  onChangeWeather,
  onToggleWeatherStack,
  onToggleVfxStack,
  onClearParticleStack,
  onChangeStudioEffects,
  onAttachHandProp,
  onNotify,
}) => {
  const [category, setCategory] = useState<GalleryCategory>('studio');
  const [topFolder, setTopFolder] = useState<StudioTopFolder>('Characters');
  const [subFolder, setSubFolder] = useState<string>('Humans');
  const [customAssets, setCustomAssets] = useState<CustomGeneratedAsset[]>(() =>
    loadCustomStudioAssets(),
  );
  const [showAddNewBox, setShowAddNewBox] = useState(false);
  const [genPrompt, setGenPrompt] = useState('');
  const [hfModelId, setHfModelId] = useState<string>(HF_PIPELINE_MODELS[0].id);
  const [hfToken, setHfToken] = useState<string>(() => getStoredHfToken());
  const [hfBusy, setHfBusy] = useState(false);
  const folderImportRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const autoRigInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const { width, height } = getCanvasDimensions(aspectRatio);
  const centerX = Math.round(width / 2);
  const centerY = Math.round(height / 2);

  const handleAddCharacter = (preset: CharacterCatalogItem) => {
    const y = preset.category === 'animals' ? Math.round(height * 0.78) : Math.round(height * 0.65);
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

  const handleAddExtraImageAsset = (item: ExtraAssetEntry, yRatio = 0.65) => {
    if (item.id === 'spade-fawda' && onAttachHandProp) {
      onAttachHandProp('axe-pickaxe');
      onNotify(`फावड़ा / कुदाल सीधे कैरेक्टर के हाथ में जुड़ गया!`);
      return;
    }
    const img = new Image();
    img.onload = () => {
      onAddLayer(
        createImageLayer(
          item.name,
          item.url,
          img.naturalWidth || 220,
          img.naturalHeight || 180,
          centerX,
          Math.round(height * yRatio),
        ),
      );
      onNotify(`Added ${item.name}`);
    };
    img.onerror = () => {
      onAddLayer(createImageLayer(item.name, item.url, 220, 180, centerX, Math.round(height * yRatio)));
      onNotify(`Added ${item.name}`);
    };
    img.src = item.url;
  };

  const handleAddProp = (id: PropPresetId, name: string, tint: string, isBird = false) => {
    if ((id === 'shovel' || id === 'pickaxe') && onAttachHandProp) {
      onAttachHandProp('axe-pickaxe');
      onNotify(`${name} सीधे कैरेक्टर के हाथ में जुड़ गया!`);
      return;
    }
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

  const activeFolderPath = `${topFolder}/${subFolder}`;
  const supportsAddNew =
    topFolder === 'Characters' || topFolder === 'Props' || activeFolderPath === 'Library/Backgrounds';
  const activeCustomKind: CustomAssetKind =
    activeFolderPath === 'Library/Backgrounds'
      ? 'background'
      : topFolder === 'Props'
        ? 'prop'
        : 'character';

  const handleSelectStudioItem = (item: StudioFolderItem) => {
    if (item.kind === 'sheet-character' && item.sheetSrc && item.sheetCrop) {
      onAddLayer(
        createImageLayer(
          item.name,
          item.sheetSrc,
          item.sheetCrop.w,
          item.sheetCrop.h,
          centerX,
          Math.round(height * 0.62),
          'none',
          'story',
          createDefaultPuppetAutoRig(),
          item.sheetCrop,
        ),
      );
      onNotify(`Added rigged "${item.name}" with transparent Alpha`);
    } else if (item.kind === 'character-preset' && item.characterPresetId) {
      const preset = CHARACTER_CATALOG.find((c) => c.id === item.characterPresetId);
      if (preset) handleAddCharacter(preset);
    } else if (item.kind === 'prop-preset' && item.propPresetId) {
      const prop = PROP_CATALOG.find((p) => p.id === item.propPresetId);
      handleAddProp(item.propPresetId, item.name, prop?.defaultTint ?? '#d97706');
    } else if (item.kind === 'background-preset' && item.backgroundPresetId) {
      selectBgPreset(item.backgroundPresetId);
      onNotify(`Applied Scene: ${item.name}`);
    } else if (item.kind === 'hand-prop' && item.handPropId) {
      if (onAttachHandProp) {
        onAttachHandProp(item.handPropId);
      } else {
        onNotify(`Select a character first or assign "${item.name}" in Animations -> Hand Socket`);
      }
    } else if (item.kind === 'looper-fx' && item.looperEffectId && onChangeStudioEffects) {
      const next = studioEffects?.looper === item.looperEffectId ? 'none' : item.looperEffectId;
      onChangeStudioEffects({ looper: next });
      onNotify(next === 'none' ? 'Cleared Looper FX' : `Enabled Looper: ${item.name}`);
    } else if (item.kind === 'vfx-fx' && item.vfxEffectId && onChangeStudioEffects) {
      const next = studioEffects?.vfx === item.vfxEffectId ? 'none' : item.vfxEffectId;
      onChangeStudioEffects({ vfx: next });
      onNotify(next === 'none' ? 'Cleared VFX' : `Enabled VFX: ${item.name}`);
    } else if (item.kind === 'overlay-fx' && item.overlayEffectId && onChangeStudioEffects) {
      const next = studioEffects?.overlay === item.overlayEffectId ? 'none' : item.overlayEffectId;
      onChangeStudioEffects({ overlay: next });
      onNotify(next === 'none' ? 'Cleared Overlay' : `Enabled Overlay: ${item.name}`);
    } else if (item.kind === 'transition-fx' && item.transitionEffectId && onChangeStudioEffects) {
      const next =
        studioEffects?.transition === item.transitionEffectId ? 'none' : item.transitionEffectId;
      onChangeStudioEffects({ transition: next });
      onNotify(next === 'none' ? 'Cleared Transition' : `Enabled Transition: ${item.name}`);
    }
  };

  const handleUseCustomAsset = (asset: CustomGeneratedAsset) => {
    if (asset.kind === 'background') {
      onChangeBackground({ ...background, customImageSrc: asset.src });
      onNotify(`Applied custom background "${asset.name}"`);
    } else {
      const rig =
        asset.kind === 'character'
          ? {
              ...createDefaultPuppetAutoRig(),
              ...(asset.bones ? { bones: asset.bones } : {}),
              ...(asset.slots ? { slots: asset.slots } : {}),
            }
          : undefined;
      onAddLayer(
        createImageLayer(
          asset.name,
          asset.src,
          asset.naturalWidth,
          asset.naturalHeight,
          centerX,
          centerY,
          'none',
          asset.kind === 'prop' ? 'prop' : 'story',
          rig,
        ),
      );
      onNotify(`Added "${asset.name}" to stage`);
    }
  };

  const handleFolderImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (fileList.length === 0) return;

    const jsonFile = fileList.find((f) => f.name.toLowerCase().endsWith('.json'));
    const imgFiles = fileList.filter((f) => !f.name.toLowerCase().endsWith('.json'));

    const loadImgPart = (file: File) =>
      new Promise<{ name: string; src: string; width: number; height: number }>((resolve, reject) => {
        readFileAsImage(file, (src, nw, nh) =>
          resolve({ name: file.name, src, width: nw, height: nh }),
        );
        setTimeout(() => reject(new Error('Image decode timeout')), 8000);
      });

    if (jsonFile || imgFiles.length > 1) {
      try {
        const jsonText = jsonFile ? await jsonFile.text() : null;
        const loadedParts = await Promise.all(imgFiles.map(loadImgPart));
        const pack = parseExternalCutOutPack(jsonText, loadedParts);
        const saved: CustomGeneratedAsset = {
          id: makeId('pack'),
          folderKey: activeFolderPath,
          kind: activeCustomKind,
          name: pack.name,
          src: pack.previewSrc,
          naturalWidth: pack.width,
          naturalHeight: pack.height,
          autoRig: activeCustomKind === 'character',
          bones: pack.bones,
          slots: pack.slots,
        };
        setCustomAssets(saveCustomStudioAsset(saved));
        handleUseCustomAsset(saved);
        onNotify(
          `Imported Cut-Out Rig "${pack.name}" (${pack.slots.length} textured parts -> 17 bones)`,
        );
        setShowAddNewBox(false);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to import cut-out pack');
      }
      return;
    }

    const single = imgFiles[0];
    if (!single) return;
    readFileAsImage(single, (src, nw, nh) => {
      const cleanName = single.name.replace(/\.[^.]+$/, '');
      const saved: CustomGeneratedAsset = {
        id: makeId('cust'),
        folderKey: activeFolderPath,
        kind: activeCustomKind,
        name: cleanName,
        src,
        naturalWidth: nw,
        naturalHeight: nh,
        autoRig: activeCustomKind === 'character',
      };
      setCustomAssets(saveCustomStudioAsset(saved));
      handleUseCustomAsset(saved);
      setShowAddNewBox(false);
    });
  };

  const handleGenerateHuggingFace = async () => {
    const label = genPrompt.trim() || `AI ${activeCustomKind}`;
    setHfBusy(true);
    try {
      saveStoredHfToken(hfToken);
      const res = await runHuggingFacePipeline({
        kind: activeCustomKind,
        userPrompt: label,
        modelId: hfModelId,
        token: hfToken,
      });
      if (!res.ok || !res.src) {
        onNotify(res.message);
        return;
      }
      const saved: CustomGeneratedAsset = {
        id: makeId('hf'),
        folderKey: activeFolderPath,
        kind: activeCustomKind,
        name: label,
        src: res.src,
        naturalWidth: res.width,
        naturalHeight: res.height,
        autoRig: activeCustomKind === 'character',
      };
      setCustomAssets(saveCustomStudioAsset(saved));
      handleUseCustomAsset(saved);
      onNotify(res.message);
      setGenPrompt('');
      setShowAddNewBox(false);
    } finally {
      setHfBusy(false);
    }
  };

  const vectorCharsForCat = CHARACTER_CATALOG.filter(
    (c) => c.category === category || Boolean(c.tags?.includes(category as never)),
  );
  const cc0SpritesForCat = CC0_SPRITE_CATALOG.filter((c) => c.category === category);
  const birdProps = PROP_CATALOG.filter((p) => p.category === 'birds');
  const generalProps = PROP_CATALOG.filter((p) => p.category === 'props');

  return (
    <div className="panel-scroll">
      <div className="gallery-cat-bar" role="tablist" aria-label="Asset categories">
        <button
          type="button"
          className={`cat-pill ${category === 'studio' ? 'active' : ''}`}
          onClick={() => setCategory('studio')}
        >
          <FolderOpen size={13} /> Studio Folders
        </button>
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

      {category === 'studio' && (
        <>
          <section className="tool-section">
            <div className="section-between">
              <div className="section-title">
                <FolderOpen size={16} />
                <span>ToonCraft Studio Folders ({activeFolderPath})</span>
              </div>
              <div className="chip-row">
                {(['Characters', 'Library', 'Props'] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    className={`cat-pill ${topFolder === tf ? 'active' : ''}`}
                    onClick={() => {
                      setTopFolder(tf);
                      setSubFolder(STUDIO_SUBFOLDERS[tf][0]);
                      setShowAddNewBox(false);
                    }}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
            <div className="scene-strip" style={{ marginTop: 6, marginBottom: 8 }}>
              {STUDIO_SUBFOLDERS[topFolder].map((sf) => (
                <button
                  key={sf}
                  type="button"
                  className={`cat-pill ${subFolder === sf ? 'active' : ''}`}
                  onClick={() => {
                    setSubFolder(sf);
                    setShowAddNewBox(false);
                  }}
                >
                  {sf}
                </button>
              ))}
            </div>

            {showAddNewBox && supportsAddNew && (
              <div
                style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                }}
              >
                <div className="section-between" style={{ marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>
                    + Import / AI Asset into {activeFolderPath}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary small"
                    onClick={() => folderImportRef.current?.click()}
                  >
                    <ImagePlus size={13} /> Import HD Pack (JSON + PNGs)
                  </button>
                </div>
                <div className="chip-row" style={{ marginBottom: 6 }}>
                  <input
                    type="text"
                    placeholder={`Describe 2D HD ${activeCustomKind} (Hugging Face AI)`}
                    value={genPrompt}
                    onChange={(e) => setGenPrompt(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: 150,
                      background: '#1e293b',
                      color: '#f8fafc',
                      border: '1px solid #475569',
                      borderRadius: 6,
                      padding: '6px 8px',
                      fontSize: 12,
                    }}
                  />
                </div>
                <div className="chip-row" style={{ marginBottom: 6 }}>
                  <select
                    value={hfModelId}
                    onChange={(e) => setHfModelId(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: 140,
                      background: '#1e293b',
                      color: '#f8fafc',
                      border: '1px solid #475569',
                      borderRadius: 6,
                      padding: '5px 6px',
                      fontSize: 11,
                    }}
                  >
                    {HF_PIPELINE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    placeholder="Optional HF Token (hf_...)"
                    value={hfToken}
                    onChange={(e) => setHfToken(e.target.value)}
                    style={{
                      width: 145,
                      background: '#1e293b',
                      color: '#f8fafc',
                      border: '1px solid #475569',
                      borderRadius: 6,
                      padding: '5px 8px',
                      fontSize: 11,
                    }}
                  />
                </div>
                <div className="chip-row">
                  <button
                    type="button"
                    className="btn btn-primary small"
                    disabled={hfBusy}
                    onClick={handleGenerateHuggingFace}
                  >
                    <Sparkles size={13} /> {hfBusy ? 'HF Generating...' : 'HF AI Generate HD PNG'}
                  </button>
                </div>
              </div>
            )}

            <div className="asset-grid">
              {supportsAddNew && (
                <button
                  type="button"
                  className="asset-card"
                  style={{ borderStyle: 'dashed', borderColor: '#38bdf8' }}
                  onClick={() => setShowAddNewBox((v) => !v)}
                >
                  <Plus size={22} style={{ color: '#38bdf8' }} />
                  <span className="asset-name">+ Add New</span>
                  <span className="asset-sub">HD Pack / PNG / HF AI</span>
                </button>
              )}

              {customAssets
                .filter((a) => a.folderKey === activeFolderPath)
                .map((ca) => (
                  <button
                    key={ca.id}
                    type="button"
                    className="asset-card sprite-card"
                    onClick={() => handleUseCustomAsset(ca)}
                  >
                    <img src={ca.src} alt={ca.name} className="sprite-thumb" />
                    <div>
                      <span className="asset-name">{ca.name}</span>
                      <span className="asset-sub">Saved Custom</span>
                    </div>
                  </button>
                ))}

              {STUDIO_FOLDER_ITEMS.filter((it) => it.folder === activeFolderPath).map((item) => {
                const isActiveFx =
                  (item.looperEffectId && studioEffects?.looper === item.looperEffectId) ||
                  (item.vfxEffectId && studioEffects?.vfx === item.vfxEffectId) ||
                  (item.overlayEffectId && studioEffects?.overlay === item.overlayEffectId) ||
                  (item.transitionEffectId && studioEffects?.transition === item.transitionEffectId) ||
                  (item.backgroundPresetId &&
                    background.presetId === item.backgroundPresetId &&
                    !background.customImageSrc);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`asset-card sprite-card ${isActiveFx ? 'active' : ''}`}
                    onClick={() => handleSelectStudioItem(item)}
                  >
                    <img src={item.iconPath} alt={item.name} className="sprite-thumb" />
                    <div>
                      <span className="asset-name">{item.name}</span>
                      {item.badge && <span className="asset-sub">{item.badge}</span>}
                    </div>
                  </button>
                );
              })}

              {EXTRA_STUDIO_ASSETS.filter(
                (extra) =>
                  (activeFolderPath === 'Library/Backgrounds' && extra.category === 'room-bg') ||
                  (activeFolderPath === 'Characters/Vehicles' && extra.category === 'vehicle-prop') ||
                  (activeFolderPath === 'Characters/Animals' && extra.category === 'animal-svg') ||
                  (activeFolderPath === 'Characters/Humans' && extra.category === 'hd-character'),
              ).map((extra) => (
                <button
                  key={`folder-${extra.id}`}
                  type="button"
                  className={`asset-card sprite-card ${
                    extra.category === 'room-bg' && background.customImageSrc === extra.url
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => {
                    if (extra.category === 'room-bg') {
                      onChangeBackground({ ...background, customImageSrc: extra.url });
                      onNotify(`Applied Room: ${extra.name}`);
                    } else {
                      handleAddExtraImageAsset(
                        extra,
                        extra.category === 'animal-svg' ? 0.76 : 0.68,
                      );
                    }
                  }}
                >
                  <img src={extra.url} alt={extra.name} className="sprite-thumb" />
                  <div>
                    <span className="asset-name">{extra.name}</span>
                    <span className="asset-sub">
                      {extra.category === 'room-bg'
                        ? 'Indoor Room'
                        : extra.category === 'vehicle-prop'
                          ? 'Vehicle SVG'
                          : 'Animal SVG'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
          <input
            ref={folderImportRef}
            type="file"
            multiple
            accept=".json,application/json,image/png,image/svg+xml,image/webp,image/*"
            hidden
            onChange={handleFolderImportFile}
          />
        </>
      )}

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
                  ? 'Spooky & Horror Characters (1:6.5 3/4 Rig)'
                  : category === 'story'
                    ? 'ToonCraft Studio 3/4 Indian Characters (1:6.5 Rig)'
                    : category === 'mythology'
                      ? 'Mythology Characters (1:6.5 Lip-Sync & Rig)'
                      : `3/4 Indian Characters (${category.toUpperCase()})`}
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
              {category === 'women' &&
                EXTRA_STUDIO_ASSETS.filter((a) => a.category === 'hd-character').map((extra) => (
                  <button
                    key={extra.id}
                    type="button"
                    className="asset-card sprite-card"
                    onClick={() => handleAddExtraImageAsset(extra, 0.56)}
                  >
                    <img src={extra.url} alt={extra.name} className="sprite-thumb" />
                    <div>
                      <span className="asset-name">{extra.name}</span>
                      <span className="asset-sub">HD 2D Rig + Unbaked Visemes</span>
                    </div>
                  </button>
                ))}
              {vectorCharsForCat.map((char) => (
                  <button
                    key={char.id}
                    type="button"
                    className={`asset-card ${char.iconPath ? 'sprite-card' : ''}`}
                    onClick={() => handleAddCharacter(char)}
                  >
                  {char.iconPath ? (
                    <img src={char.iconPath} alt={char.name} className="sprite-thumb" />
                  ) : (
                    <span
                      className="swatch-dot"
                      style={{
                        background: `linear-gradient(135deg, ${char.primaryColor}, ${char.secondaryColor})`,
                      }}
                    />
                  )}
                  <div>
                    <span className="asset-name">{char.name}</span>
                    <span className="asset-sub">{char.tagline}</span>
                  </div>
                </button>
              ))}
              {category === 'animals' &&
                EXTRA_STUDIO_ASSETS.filter((a) => a.category === 'animal-svg').map((extra) => (
                  <button
                    key={extra.id}
                    type="button"
                    className="asset-card sprite-card"
                    onClick={() => handleAddExtraImageAsset(extra, 0.76)}
                  >
                    <img src={extra.url} alt={extra.name} className="sprite-thumb" />
                    <div>
                      <span className="asset-name">{extra.name}</span>
                      <span className="asset-sub">Vector Animal SVG</span>
                    </div>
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
              {EXTRA_STUDIO_ASSETS.filter((a) => a.category === 'vehicle-prop').map((extra) => (
                <button
                  key={extra.id}
                  type="button"
                  className="asset-card sprite-card"
                  onClick={() => handleAddExtraImageAsset(extra, 0.68)}
                >
                  <img src={extra.url} alt={extra.name} className="sprite-thumb" />
                  <div>
                    <span className="asset-name">{extra.name}</span>
                    <span className="asset-sub">External Moving Vehicle</span>
                  </div>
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
              {onChangeLighting &&
                SCENE_LIGHTING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.desc}
                    className={`cat-pill ${lighting === opt.id ? 'active' : ''}`}
                    onClick={() => onChangeLighting(opt.id)}
                  >
                    {opt.name}
                  </button>
                ))}
            </div>
          </section>
          <section className="tool-section">
            <div className="section-title">
              <Palette size={16} />
              <span>Indoor Rooms (घर के अंदर के कमरे)</span>
            </div>
            <div className="asset-grid">
              {EXTRA_STUDIO_ASSETS.filter((a) => a.category === 'room-bg').map((room) => (
                <button
                  key={room.id}
                  type="button"
                  className={`asset-card ${
                    background.customImageSrc === room.url ? 'active' : ''
                  }`}
                  onClick={() => {
                    onChangeBackground({ ...background, customImageSrc: room.url });
                    onNotify(`Applied Room: ${room.name}`);
                  }}
                >
                  <img src={room.url} alt={room.name} className="bg-thumb-img" />
                  <span className="asset-name">{room.name}</span>
                </button>
              ))}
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
            <div className="section-between">
              <div className="section-title">
                <Palette size={16} /> <span>Background Parallax Layers</span>
              </div>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                {(background.parallaxStrength ?? 1).toFixed(1)}x Depth
              </span>
            </div>
            <label className="slider-field" style={{ marginTop: 6 }}>
              <span>Camera Pan Parallax Strength ({Math.round((background.parallaxStrength ?? 1) * 100)}%)</span>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={background.parallaxStrength ?? 1}
                onChange={(e) =>
                  onChangeBackground({
                    ...background,
                    parallaxStrength: parseFloat(e.target.value),
                  })
                }
              />
            </label>
          </section>

          <section className="tool-section">
            <div className="section-between">
              <div className="section-title">
                <CloudRain size={16} /> <span>Weather &amp; VFX Particle Stack</span>
              </div>
              {(weatherStack.length > 0 || vfxStack.length > 0 || weather !== 'none') && onClearParticleStack && (
                <button type="button" className="btn btn-secondary small" onClick={onClearParticleStack}>
                  Clear ({weatherStack.length + vfxStack.length + (weather !== 'none' ? 1 : 0)})
                </button>
              )}
            </div>
            <div className="chip-row" style={{ marginTop: 6 }}>
              {WEATHER_CATALOG.filter((fx) => fx.id !== 'none').map((fx) => {
                const stacked = weatherStack.includes(fx.id) || weather === fx.id;
                return (
                  <button
                    key={fx.id}
                    type="button"
                    className={`cat-pill ${stacked ? 'active' : ''}`}
                    onClick={() => {
                      if (onToggleWeatherStack) {
                        onToggleWeatherStack(fx.id);
                      } else {
                        onChangeWeather(weather === fx.id ? 'none' : fx.id);
                      }
                    }}
                  >
                    {stacked ? `✓ ${fx.name}` : `+ ${fx.name}`}
                  </button>
                );
              })}
              {(
                [
                  { id: 'fire-flame', name: 'Fire Embers' },
                  { id: 'magic-glow', name: 'Magic Glow' },
                  { id: 'smoke-puff', name: 'Ground Smoke' },
                ] as const
              ).map((vfx) => {
                const active = vfxStack.includes(vfx.id) || studioEffects?.vfx === vfx.id;
                return (
                  <button
                    key={vfx.id}
                    type="button"
                    className={`cat-pill ${active ? 'active' : ''}`}
                    onClick={() => onToggleVfxStack?.(vfx.id)}
                  >
                    {active ? `✓ ${vfx.name}` : `+ ${vfx.name}`}
                  </button>
                );
              })}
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
