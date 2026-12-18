// Fonction Vercel : toutes les routes /api/* passent par le même gestionnaire que le serveur Node.
import { handler } from '../server/index.js'

export default handler
