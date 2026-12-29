// AI assistant kit: take or choose a photo for the AI, resized to a JPEG under about 1 MB (base64 without a prefix).
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

export type Picked = { uri: string; base64: string };
/** photo is null when there is none; reason says why. One shape (apps build without strictNullChecks). */
export type PickResult = { photo: Picked | null; reason: 'ok' | 'cancelled' | 'denied' | 'failed' };

const IMAGE_MAX = 1024;
const BASE64_MAX = 1_200_000;
/** The picker's own copy (no resize possible) may be larger; still well under the providers' image limits. */
const FALLBACK_MAX = 3_500_000;

type Saved = { uri: string; width: number; height: number; base64?: string };

/** Resize and save as JPEG with whatever expo-image-manipulator offers: the namespace (manipulateAsync) or, when
 * the runtime hands over the native module itself (Snapp's Android preview), its manipulate() API. null when
 * neither exists. Never reads SaveFormat directly (it is missing on the native module). */
async function manipulate(uri: string, size: { width?: number; height?: number } | null, compress: number): Promise<Saved | null> {
  const m: any = ImageManipulator;
  const save = { compress, format: m?.SaveFormat?.JPEG ?? 'jpeg', base64: true };
  if (typeof m?.manipulateAsync === 'function') return m.manipulateAsync(uri, size ? [{ resize: size }] : [], save);
  const native: any = typeof m?.manipulate === 'function' ? m : m?.ImageManipulator;
  if (!native || typeof native.manipulate !== 'function') return null;
  const ctx = native.manipulate(uri);
  if (size) ctx.resize(size);
  const image = await ctx.renderAsync();
  const out = await image.saveAsync(save);
  try { ctx.release?.(); image.release?.(); } catch { /* freed later */ }
  return out;
}

async function preparePhoto(asset: ImagePicker.ImagePickerAsset): Promise<Picked | null> {
  const w = asset.width || 0;
  const h = asset.height || 0;
  const size = Math.max(w, h) > IMAGE_MAX ? (w >= h ? { width: IMAGE_MAX } : { height: IMAGE_MAX }) : null;
  try {
    for (const compress of [0.7, 0.5]) {
      const out = await manipulate(asset.uri, size, compress);
      if (!out) break;
      if (out.base64 && out.base64.length < BASE64_MAX) return { uri: out.uri, base64: out.base64 };
    }
  } catch {
    /* no resize here: use the picker's own copy below */
  }
  const own = String(asset.base64 || '').replace(/^data:[^,]*,/, '');
  return own && own.length < FALLBACK_MAX ? { uri: asset.uri, base64: own } : null;
}

/** Ask for access, open the camera or the library, and prepare the photo. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<PickResult> {
  try {
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return { photo: null, reason: 'denied' };
    // base64 from the picker too: the fallback when the photo cannot be resized on this phone.
    const res = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] as any, quality: 0.6, base64: true });
    if (res.canceled || !res.assets?.[0]) return { photo: null, reason: 'cancelled' };
    const p = await preparePhoto(res.assets[0]);
    return p ? { photo: p, reason: 'ok' } : { photo: null, reason: 'failed' };
  } catch {
    return { photo: null, reason: 'failed' };
  }
}
