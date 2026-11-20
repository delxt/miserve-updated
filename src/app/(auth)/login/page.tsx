import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in" };

export default function LoginPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">MIS staff sign in</CardTitle>
        <CardDescription>For MIS technicians and administrators.</CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
      <CardFooter className="flex-col gap-1 text-center text-sm text-muted-foreground">
        <span>Need IT help? You don&apos;t need an account.</span>
        <Link href="/#request" className="font-medium text-primary hover:underline">
          Submit a request
        </Link>
      </CardFooter>
    </Card>
  );
}
