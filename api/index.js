// Fonction Vercel unique : vercel.json réécrit toutes les routes /api/* vers elle,
// et req.url conserve le chemin d'origine (/api/share/ABC123, /api/families/...).
let loading

export default async function handler(req, res) {
  try {
    // chargement à la demande : une erreur d'import (version de Node, dépendance manquante)
    // devient une réponse JSON lisible et une ligne dans les journaux, au lieu d'un plantage muet
    loading ||= import('../server/index.js').then((m) => m.handler)
    return await (await loading)(req, res)
  } catch (e) {
    loading = undefined
    console.error('[api] échec du chargement ou de l\'exécution', e)
    if (!res.headersSent) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify({ error: 'Erreur serveur', reason: e?.code || e?.name || 'inconnue', node: process.version }))
    }
  }
}
