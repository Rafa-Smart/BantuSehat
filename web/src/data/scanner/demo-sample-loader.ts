/** Ambil berkas contoh sebagai File agar melewati jalur validasi dan analisis yang sama dengan berkas lokal. */
export async function loadDemoSampleFile(url: string, fileName: string, mime: string): Promise<File> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Contoh belum dapat dimuat. Coba lagi.');
  const blob = await response.blob();
  return new File([blob], fileName, { type: mime });
}
