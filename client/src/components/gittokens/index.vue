<template>
  <v-container>
    <v-alert type="info" variant="tonal" class="mb-4">
      Additional GitHub tokens used alongside the token from the environment.
      All tokens are merged when listing repositories; when a repository is
      accessed, the first token with access to it is used.
    </v-alert>

    <v-data-table
      :headers="headers"
      :items="tokens"
      :loading="loading"
      class="elevation-0 border-0"
      item-key="id"
    >
      <template v-slot:[`item.createdAt`]="{ item }">
        <span v-if="item.createdAt">{{ new Date(item.createdAt).toLocaleString() }}</span>
        <span v-else class="text--secondary">-</span>
      </template>
      <template v-slot:[`item.actions`]="{ item }">
        <v-btn
          elevation="0"
          variant="tonal"
          size="small"
          color="secondary"
          @click="deleteToken(item)"
          :disabled="!writePermission"
        >
          <v-icon color="primary">
            mdi-delete
          </v-icon>
        </v-btn>
      </template>
    </v-data-table>

    <v-card variant="outlined" class="mt-4 pa-4">
      <v-card-title class="text-h6">Add token</v-card-title>
      <v-card-text>
        <v-row>
          <v-col cols="12" md="4">
            <v-text-field
              v-model="newToken.name"
              label="Name"
              hint="For example: class-organization"
              persistent-hint
            ></v-text-field>
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="newToken.token"
              label="GitHub token"
              type="password"
              autocomplete="new-password"
              :append-icon="showToken ? 'mdi-eye' : 'mdi-eye-off'"
              @click:append="showToken = !showToken"
            ></v-text-field>
          </v-col>
        </v-row>
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mt-2"
        >
          {{ error }}
        </v-alert>
        <v-alert
          v-if="message"
          type="success"
          variant="tonal"
          density="compact"
          class="mt-2"
        >
          {{ message }}
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="!writePermission || !newToken.name || !newToken.token"
          @click="addToken"
        >
          Add token
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-container>
</template>

<script lang="ts">
import { defineComponent, ref, onMounted } from 'vue'
import axios from 'axios'
import { useAuthStore } from '../../stores/auth'

interface GitToken {
  id: string;
  provider: string;
  name: string;
  token: string;
  createdAt?: string;
}

export default defineComponent({
  name: 'GitTokens',
  setup() {
    const tokens = ref<GitToken[]>([])
    const loading = ref(false)
    const saving = ref(false)
    const showToken = ref(false)
    const error = ref('')
    const message = ref('')
    const newToken = ref<{ name: string; token: string }>({ name: '', token: '' })

    const authStore = useAuthStore()
    const writePermission = ref(authStore.hasPermission('config:write'))

    const headers = [
      { title: 'Name', value: 'name' },
      { title: 'Provider', value: 'provider' },
      { title: 'Token', value: 'token' },
      { title: 'Created', value: 'createdAt' },
      { title: '', value: 'actions', sortable: false, align: 'end' as const },
    ]

    const loadTokens = async () => {
      loading.value = true
      try {
        const res = await axios.get('/api/git-tokens')
        tokens.value = res.data
      } catch (e) {
        tokens.value = []
      }
      loading.value = false
    }

    const addToken = async () => {
      saving.value = true
      error.value = ''
      message.value = ''
      try {
        await axios.post('/api/git-tokens', {
          provider: 'github',
          name: newToken.value.name,
          token: newToken.value.token,
        })
        newToken.value = { name: '', token: '' }
        message.value = 'Token added.'
        await loadTokens()
      } catch (e: any) {
        error.value =
          e?.response?.data?.message || 'Error adding token.'
      }
      saving.value = false
    }

    const deleteToken = async (token: GitToken) => {
      error.value = ''
      message.value = ''
      try {
        await axios.delete(`/api/git-tokens/${token.id}`)
        message.value = 'Token deleted.'
        await loadTokens()
      } catch (e: any) {
        error.value =
          e?.response?.data?.message || 'Error deleting token.'
      }
    }

    onMounted(() => {
      loadTokens()
    })

    return {
      tokens,
      headers,
      loading,
      saving,
      showToken,
      error,
      message,
      newToken,
      writePermission,
      addToken,
      deleteToken,
    }
  },
})
</script>
