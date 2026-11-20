import { redirect } from "next/navigation";

// Requesters no longer need an account; the request form is on the landing page.
export default function RegisterPage() {
  redirect("/#request");
}
