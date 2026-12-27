import LegacyFrontendAppEntry from "@/components/legacy/LegacyFrontendAppEntry";
import { createMetadata } from "@/lib/seo";

export const metadata = createMetadata({
	title: "Reset Your Password",
	description: "Request a secure Serene Jannat password reset link.",
	pathname: "/forgot-password",
	noindex: true,
});

export default function ForgotPasswordPage() {
	return <LegacyFrontendAppEntry />;
}
