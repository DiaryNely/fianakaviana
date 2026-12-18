<template>
  <div class="login-page">
    <div class="login-brand-panel">
      <div>
        <h2>Chaque famille, son arbre. Une seule source&nbsp;: vos données.</h2>
        <p>
          Espace réservé à l'administrateur. Les membres d'une famille consultent
          leur arbre généalogique par le lien qui leur a été transmis.
        </p>
      </div>
    </div>

    <div class="login-form-panel">
      <div class="login-card">
        <h1 style="margin-bottom: 4px">Connexion</h1>
        <p class="muted" style="font-size: 13.5px; margin-bottom: 24px">
          Identifiez-vous pour gérer les familles et leurs arbres.
        </p>

        <form @submit.prevent="submit">
          <div v-if="route.query.expired && !error" class="alert alert-danger" role="alert">Votre session a expiré. Reconnectez-vous.</div>
          <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
          <div class="field">
            <label for="login-user">Identifiant <span class="required">*</span></label>
            <input id="login-user" ref="userInput" v-model="username" class="input" type="text" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="login-pass">Mot de passe <span class="required">*</span></label>
            <input id="login-pass" v-model="password" class="input" type="password" autocomplete="current-password" required />
          </div>
          <button type="submit" class="btn btn-primary" style="width: 100%" :disabled="loading">
            <AppIcon name="log-in" />
            {{ loading ? 'Connexion en cours' : 'Se connecter' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { useAppStore } from '../stores/appStore'

const store = useAppStore()
const route = useRoute()
const router = useRouter()

const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const userInput = ref(null)

onMounted(() => userInput.value?.focus())

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await store.login(username.value, password.value)
    router.push(typeof route.query.next === 'string' ? route.query.next : '/familles')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>
