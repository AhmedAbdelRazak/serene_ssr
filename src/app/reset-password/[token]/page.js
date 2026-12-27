import LegacyFrontendAppEntry from "@/components/legacy/LegacyFrontendAppEntry";
import { createMetadata } from "@/lib/seo";

export async function generateMetadata({ params }) {
	const resolvedParams = await params;
	const token = `${resolvedParams?.token || ""}`.trim();

	return createMetadata({
		title: "Choose a New Password",
		description: "Set a new password for your Serene Jannat account.",
		pathname: token
			? `/reset-password/${encodeURIComponent(token)}`
			: "/reset-password",
		noindex: true,
	});
}

export default function ResetPasswordPage() {
	return <LegacyFrontendAppEntry />;
}
