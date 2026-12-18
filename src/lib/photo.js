function render(file, max, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const ratio = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * ratio)
      canvas.height = Math.round(img.height * ratio)
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')) }
    img.src = url
  })
}

/**
 * Deux versions de la photo : une miniature légère pour l'arbre et les listes,
 * et une version haute définition (1280 px) affichée à l'agrandissement.
 */
export async function preparePhoto(file) {
  const [photo, photoHD] = await Promise.all([render(file, 320, 0.88), render(file, 1280, 0.88)])
  return { photo, photoHD }
}
