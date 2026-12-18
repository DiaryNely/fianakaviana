import { useEffect } from 'react'
import { useSession, watchSession } from '../lib/session'
import Loader from '../components/Loader'
import Login from './Login'
import AdminFamilies from './AdminFamilies'

export default function AdminPage() {
  const { ready, isAdmin } = useSession()
  useEffect(() => { watchSession() }, [])
  if (!ready) return <Loader full label="Vérification de la session" />
  return isAdmin ? <AdminFamilies /> : <Login />
}
