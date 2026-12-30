"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/VStack";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { Icon } from "@astryxdesign/core/Icon";
import { LogIn, Lock, Mail } from "lucide-react";
import { Logo } from "@/components/brand";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; notConfigured?: boolean } | null>(null);
  // Until the page is interactive the button stays disabled, so a fast tap never submits the form natively.
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    setReady(true);
    setExpired(new URLSearchParams(window.location.search).get("expired") === "1");
  }, []);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError({ text: "Enter your email and password." });
      return;
    }
    setBusy(true);
    setError(null);
    const res = await login(email, password);
    if (res.ok) {
      router.replace("/admin/dashboard");
      return;
    }
    setBusy(false);
    setError({ text: res.error, notConfigured: res.notConfigured });
  };

  return (
    <Center className="admin-login-page min-h-screen bg-body px-4 py-10">
      <Card padding={6} width="100%" maxWidth={440} elevation="low" className="admin-login-card">
        <form onSubmit={submit} method="post" noValidate>
          <VStack gap={5}>
            <VStack gap={2} hAlign="center">
              <Logo size="lg" priority />
              <Heading level={1} justify="center" className="text-2xl">LK Honey Admin</Heading>
              <Text color="secondary" justify="center">Sign in to manage your store</Text>
            </VStack>

            {expired && !error && (
              <Banner status="info" title="You were signed out" description="Your login details or access changed, so please sign in again." collapsible={false} />
            )}

            {error && (
              <Banner
                status="error"
                title={error.notConfigured ? "Admin login is not set up yet" : error.text}
                description={error.notConfigured ? "Ask your developer to set ADMIN_EMAIL and ADMIN_PASSWORD on the server, then sign in with them." : undefined}
                collapsible={false}
              />
            )}

            <TextInput
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              startIcon={<Icon icon={Mail} />}
              hasAutoFocus
              width="100%"
            />
            <TextInput
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              startIcon={<Icon icon={Lock} />}
              width="100%"
            />
            <Button label="Sign in" type="submit" variant="primary" size="lg" width="100%" isLoading={busy} isDisabled={!ready} icon={<Icon icon={LogIn} />} />
          </VStack>
        </form>
      </Card>
    </Center>
  );
}
