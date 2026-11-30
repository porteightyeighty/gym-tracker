<script setup lang="ts">
import { authClient } from "~~/lib/auth-client";

const mode = ref<"signin" | "signup">("signin");
const name = ref("");
const email = ref("");
const password = ref("");
const inviteCode = ref("");
const error = ref("");
const busy = ref(false);

async function submit() {
  busy.value = true;
  error.value = "";
  const { error: err } =
    mode.value === "signin"
      ? await authClient.signIn.email({ email: email.value, password: password.value })
      : await authClient.signUp.email({
          name: name.value,
          email: email.value,
          password: password.value,
          inviteCode: inviteCode.value,
        } as Parameters<typeof authClient.signUp.email>[0]);
  busy.value = false;
  if (err) {
    error.value = err.message ?? (mode.value === "signin" ? "Sign in failed" : "Sign up failed");
    return;
  }
  await navigateTo("/");
}

function toggle() {
  mode.value = mode.value === "signin" ? "signup" : "signin";
  error.value = "";
}
</script>

<template>
  <main class="login">
    <form class="card" @submit.prevent="submit">
      <h1>Gym tracker</h1>
      <div v-if="mode === 'signup'" class="field">
        <label for="name">Name</label>
        <input id="name" v-model="name" type="text" autocomplete="name" required />
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" v-model="email" type="email" autocomplete="username" required />
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input
          id="password"
          v-model="password"
          type="password"
          :autocomplete="mode === 'signin' ? 'current-password' : 'new-password'"
          :minlength="mode === 'signup' ? 8 : undefined"
          required
        />
      </div>
      <div v-if="mode === 'signup'" class="field">
        <label for="invite">Invite code</label>
        <input id="invite" v-model="inviteCode" type="text" autocomplete="off" required />
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <button type="submit" class="primary block" :disabled="busy">
        <template v-if="mode === 'signin'">{{ busy ? "Signing in…" : "Sign in" }}</template>
        <template v-else>{{ busy ? "Creating account…" : "Create account" }}</template>
      </button>
      <p class="muted">
        <button type="button" class="link" @click="toggle">
          {{ mode === "signin" ? "Create an account" : "I already have an account" }}
        </button>
        <template v-if="mode === 'signin'">
          · <NuxtLink to="/forgot-password">Forgot password?</NuxtLink>
        </template>
      </p>
    </form>
  </main>
</template>
