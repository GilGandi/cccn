// Reduz a foto no navegador (máx. 1800px, JPEG) para ficar leve e caber no limite de envio.
export async function reduzirImagem(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const escala = Math.min(1, 1800 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('falha')), 'image/jpeg', 0.85))
}
