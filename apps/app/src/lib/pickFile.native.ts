import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

/** Android: system file picker, then read the file as text. */
export async function pickTextFile(): Promise<{ name: string; text: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const text = await new File(asset.uri).text();
  return { name: asset.name ?? 'import.csv', text };
}
