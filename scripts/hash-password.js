// Usage : npm run hash-password -- "mon mot de passe"
// Affiche la valeur à placer dans la variable d'environnement ADMIN_PASS_HASH.
import crypto from 'node:crypto'

const password = process.argv[2]
if (!password || password.length < 10) {
  console.error('Usage : npm run hash-password -- "<mot de passe de 10 caractères minimum>"')
  process.exit(1)
}
const salt = crypto.randomBytes(16)
const hash = crypto.scryptSync(password, salt, 64)
console.log(`scrypt$${salt.toString('hex')}$${hash.toString('hex')}`)
console.log('\nSecret de signature des sessions (SESSION_SECRET) :')
console.log(crypto.randomBytes(32).toString('hex'))
