<script setup lang="ts">
import { authClient } from "~~/lib/auth-client";

const email = ref("");
const error = ref("");
const sent = ref(false);
const busy = ref(false);

async function submit() {
  busy.value = true;
  error.value = "";
  const { error: err } = await authClient.requestPasswordReset({
    email: email.value,
    redirectTo: "/reset-password",
  });
  busy.value = false;
  if (err) {
    error.value = err.message ?? "Could not send the reset email";
    return;
  }
  sent.value = true;
}
</script>

<template>
  <main class="login">
    <form class="card" @submit.prevent="submit">
      <h1>Reset password</h1>
      <template v-if="sent">
        <p>If an account exists for {{ email }}, a reset link is on its way. It expires in an hour.</p>
      </template>
      <template v-else>
        <div class="field">
          <label for="email">Email</label>
          <input id="email" v-model="email" type="email" autocomplete="username" required />
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <button type="submit" class="primary block" :disabled="busy">
          {{ busy ? "Sending…" : "Send reset link" }}
        </button>
      </template>
      <p class="muted"><NuxtLink to="/login">Back to sign in</NuxtLink></p>
    </form>
  </main>
</template>
