import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Share, View } from "react-native";

import { SignIn } from "@/components/SignIn";
import {
  Body,
  Button,
  Card,
  Muted,
  Option,
  Screen,
  Steps,
  Title,
} from "@/components/ui";
import { createGroupChallenge, inviteMessage } from "@/lib/groups";
import { useDraft } from "@/onboarding/draft";
import { freeSlots } from "@/lib/navigation";
import {
  createChallenge,
  getState,
  markOnboarded,
  useAppState,
} from "@/store/store";
import { useColors } from "@/theme";

export default function Together() {
  const c = useColors();
  const { draft } = useDraft();
  const userId = useAppState((s) => s.userId);
  const isPro = useAppState((s) => s.settings.isPro);
  // Free: one solo challenge and one group at a time (brief, section 6).
  const [slots] = useState(() => freeSlots());
  const [mode, setMode] = useState<"solo" | "friends">(
    slots.solo || isPro ? "solo" : "friends",
  );
  const locked = (m: "solo" | "friends") =>
    !isPro && !(m === "solo" ? slots.solo : slots.group);
  const paywall = () =>
    router.push({
      pathname: "/paywall",
      params: { reason: mode === "solo" ? "challenges" : "groups" },
    });
  const [busy, setBusy] = useState(false);

  const finish = (firstTime: boolean) => {
    router.dismissAll();
    router.replace("/(tabs)");
    // Soft paywall once, at the end of the first onboarding (brief, section 6).
    if (firstTime)
      router.push({ pathname: "/paywall", params: { reason: "onboarding" } });
  };

  const startSolo = () => {
    if (locked("solo")) return paywall();
    const firstTime = !getState().onboarded;
    createChallenge(draft);
    finish(firstTime);
  };

  const startGroup = async () => {
    if (locked("friends")) return paywall();
    const firstTime = !getState().onboarded;
    setBusy(true);
    try {
      const { id } = await createGroupChallenge(draft);
      markOnboarded();
      const challenge = getState().challenges.find((x) => x.id === id);
      if (challenge)
        await Share.share({ message: inviteMessage(challenge) }).catch(
          () => {},
        );
      finish(firstTime);
    } catch (e) {
      Alert.alert("Couldn’t create the group", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        mode === "solo" ? (
          <Button title="Start my chain" onPress={startSolo} />
        ) : userId ? (
          busy ? (
            <ActivityIndicator color={c.primary} style={{ height: 56 }} />
          ) : (
            <Button
              title="Create group and invite"
              icon="square.and.arrow.up"
              onPress={startGroup}
            />
          )
        ) : (
          <SignIn />
        )
      }
    >
      <View style={{ height: 40 }} />
      <Steps at={6} of={6} />
      <Title>Solo or with friends?</Title>
      <Body>
        Friends make it easier. You&apos;ll see each other&apos;s chains, and a
        group chain grows on days you all stay clean.
      </Body>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        <Option
          title="Just me"
          subtitle={
            locked("solo")
              ? "You already have a solo challenge. More with Pro."
              : "No account needed"
          }
          icon="person"
          selected={mode === "solo"}
          onPress={() => setMode("solo")}
        />
        <Option
          title="With friends"
          subtitle={
            locked("friends")
              ? "You're already in a group. More with Pro."
              : "Sign in, then share a link"
          }
          icon="person.3"
          selected={mode === "friends"}
          onPress={() => setMode("friends")}
        />
      </View>
      {mode === "friends" && (
        <Card style={{ backgroundColor: c.tint }}>
          <Body style={{ fontWeight: "600" }}>
            {userId ? "You’re signed in." : "Why sign in?"}
          </Body>
          <Muted>
            {userId
              ? "Create the group, then send the invite link to your partner or friends."
              : "So your friends can see your chain. We only keep your first name, an emoji and your check-ins."}
          </Muted>
        </Card>
      )}
    </Screen>
  );
}
