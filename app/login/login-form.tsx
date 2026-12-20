"use client";

import { useActionState } from "react";
import { Button, Card, CardBody, CardHeader, Input } from "@heroui/react";
import { loginAction } from "./actions";

export default function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(loginAction, {});

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-2xl font-bold">🎄 Dreh am Rad</CardHeader>
      <CardBody>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <Input
            name="password"
            type="password"
            label="Passwort"
            autoFocus
            isRequired
            validationBehavior="aria"
            isInvalid={Boolean(state.error)}
            errorMessage={state.error}
          />
          <Button type="submit" color="primary" isLoading={pending}>
            Anmelden
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
