/**
 * Avatar picking and preparation — the mobile version of faaps-fe
 * `useAvatarUpload` + `resizeAvatarFile`.
 *
 * Same rules as web: PNG/JPG/WebP/GIF up to 5 MB, centre-cropped to a
 * 256×256 WebP (quality 0.88). A GIF is sent untouched so it keeps its
 * animation. Where the device cannot encode WebP the file becomes a JPEG.
 */
import { ImageManipulator, SaveFormat, type ImageRef } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

export const AVATAR_SIZE = 256;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const QUALITY = 0.88;

/** What the backend accepts, plus iPhone HEIC/HEIF which we convert first. */
const PICKABLE = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

export interface AvatarFile {
  uri: string;
  name: string;
  type: string;
}

/** A problem with the chosen picture; the message is ready to show. */
export class AvatarError extends Error {}

/**
 * Opens the photo library. Resolves to `null` when the user cancels.
 *
 * The system photo picker needs no library permission on current Android and
 * iOS, so none is requested up front; a device that still blocks access
 * (parental controls, a management profile) lands in the catch below.
 */
export async function pickAvatar(): Promise<ImagePicker.ImagePickerAsset | null> {
  let result: ImagePicker.ImagePickerResult;
  try {
    result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
  } catch {
    throw new AvatarError(
      "FAAPS cannot open your photos. Allow photo access in your device settings and try again.",
    );
  }
  return result.canceled ? null : (result.assets[0] ?? null);
}

function mimeOf(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) return asset.mimeType.toLowerCase();
  const ext = /\.(\w+)(?:\?.*)?$/.exec(asset.fileName ?? asset.uri)?.[1]?.toLowerCase();
  return ext ? `image/${ext === "jpg" ? "jpeg" : ext}` : "";
}

async function save(image: ImageRef, format: SaveFormat.WEBP | SaveFormat.JPEG): Promise<AvatarFile> {
  const { uri } = await image.saveAsync({ format, compress: QUALITY });
  return format === SaveFormat.WEBP
    ? { uri, name: "avatar.webp", type: "image/webp" }
    : { uri, name: "avatar.jpg", type: "image/jpeg" };
}

/** Validates, then crops and resizes. Throws `AvatarError` with a readable reason. */
export async function prepareAvatar(asset: ImagePicker.ImagePickerAsset): Promise<AvatarFile> {
  const type = mimeOf(asset);
  if (!PICKABLE.has(type)) throw new AvatarError("Please choose a PNG, JPG, WebP, or GIF image.");
  if (asset.fileSize != null && asset.fileSize > MAX_AVATAR_BYTES) {
    throw new AvatarError("Image must be 5 MB or smaller.");
  }
  if (type === "image/gif") return { uri: asset.uri, name: "avatar.gif", type };

  let square: ImageRef;
  try {
    // Decode first: the picker's width/height can be swapped for a photo
    // whose rotation is stored in EXIF.
    const source = await ImageManipulator.manipulate(asset.uri).renderAsync();
    const side = Math.min(source.width, source.height);
    square = await ImageManipulator.manipulate(source)
      .crop({
        originX: Math.floor((source.width - side) / 2),
        originY: Math.floor((source.height - side) / 2),
        width: side,
        height: side,
      })
      .resize({ width: AVATAR_SIZE, height: AVATAR_SIZE })
      .renderAsync();
  } catch {
    throw new AvatarError("This image could not be read. Please choose another one.");
  }
  try {
    return await save(square, SaveFormat.WEBP);
  } catch {
    return save(square, SaveFormat.JPEG);
  }
}
