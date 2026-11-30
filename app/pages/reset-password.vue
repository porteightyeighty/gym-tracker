<script setup lang="ts">
import { authClient } from "~~/lib/auth-client";

const route = useRoute();
// Better Auth redirects here with ?token=… or, for a bad or expired link, ?error=INVALID_TOKEN.
const token = typeof route.query.token === "string" ? route.query.token : "";
const password = ref("");
const error = ref(token ? "" : "This reset link is invalid or has expired.");
const busy = ref(false);

async function submit() {
  busy.value = true;
  error.value = "";
  const { error: err } = await authClient.resetPassword({ newPassword: password.value, token });
  busy.value = false;
  if (err) {
    error.value = err.message ?? "Could not reset the password";
    return;
  }
  await navigateTo("/login");
}
</script>

<template>
  <main class="login">
    <form class="card" @submit.prevent="submit">
      <h1>New password</h1>
      <template v-if="token">
        <div class="field">
          <label for="password">New password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="new-password"
            minlength="8"
            required
          />
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <button type="submit" class="primary block" :disabled="busy">
          {{ busy ? "Saving…" : "Set password" }}
        </button>
      </template>
      <p v-else class="error">{{ error }}</p>
      <p class="muted">
        <NuxtLink :to="token ? '/login' : '/forgot-password'">
          {{ token ? "Back to sign in" : "Request a new link" }}
        </NuxtLink>
      </p>
    </form>
  </main>
</template>
